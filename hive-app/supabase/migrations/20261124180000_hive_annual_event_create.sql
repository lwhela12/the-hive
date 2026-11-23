-- Creates an in-app HIVE-only event and annual link atomically. This does not
-- send email, create a Google event, or schedule a meeting.
create table hive_private.hive_annual_event_receipts (
 operation_id uuid primary key,actor_id uuid not null,community_id uuid not null,vintage integer not null,
 payload jsonb not null,event_id uuid not null unique,created_at timestamptz not null default now()
);
revoke all on hive_private.hive_annual_event_receipts from public,anon,authenticated,service_role;
create function public.hive_create_annual_event(p_community uuid,p_vintage integer,p_operation uuid,p_payload jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare receipt hive_private.hive_annual_event_receipts%rowtype; new_id uuid:=gen_random_uuid(); inserted uuid; event_day date; end_day date; start_time time; end_time_value time; help_post uuid;
begin
 if auth.uid() is null or p_operation is null or p_vintage is distinct from 2027 then raise exception 'Annual membership required'; end if;
 -- Serialize membership revocation and event creation on the member row.
 perform 1 from public.hive_vintage_memberships where user_id=auth.uid() and community_id=p_community and vintage=p_vintage for update;
 if not found or not hive_private.has_active_vintage(p_community,p_vintage) then raise exception 'Annual membership required'; end if;
 if jsonb_typeof(p_payload) is distinct from 'object' or exists(select 1 from jsonb_object_keys(p_payload) k where k not in ('title','event_date','end_date','event_time','end_time','description','location','help')) or length(btrim(coalesce(p_payload->>'title',''))) not between 1 and 200 or length(coalesce(p_payload->>'description',''))>4000 or length(coalesce(p_payload->>'location',''))>500 then raise exception 'Invalid event'; end if;
 if p_payload ? 'help' and p_payload->>'help' is distinct from 'true' then raise exception 'Invalid HIVE Help selection'; end if;
 event_day:=(p_payload->>'event_date')::date;end_day:=nullif(p_payload->>'end_date','')::date;
 start_time:=nullif(p_payload->>'event_time','')::time;end_time_value:=nullif(p_payload->>'end_time','')::time;
 if event_day is null or extract(year from event_day)<>p_vintage or (end_day is not null and (end_day<event_day or extract(year from end_day)<>p_vintage)) or (end_time_value is not null and (start_time is null or (coalesce(end_day,event_day)=event_day and end_time_value<=start_time))) then raise exception 'Invalid event date or time'; end if;
 insert into hive_private.hive_annual_event_receipts(operation_id,actor_id,community_id,vintage,payload,event_id) values(p_operation,auth.uid(),p_community,p_vintage,p_payload,new_id)
 on conflict(operation_id) do nothing returning event_id into inserted;
 if inserted is null then
  select * into receipt from hive_private.hive_annual_event_receipts where operation_id=p_operation;
  if (receipt.actor_id,receipt.community_id,receipt.vintage,receipt.payload) is distinct from (auth.uid(),p_community,p_vintage,p_payload) then raise exception 'Operation identity mismatch'; end if;
  return receipt.event_id;
 end if;
 if p_payload->>'help' = 'true' then
  select post.id into help_post from public.hive_vintage_board_posts post join public.hive_vintage_boards board on board.id=post.board_id
   where board.vintage=p_vintage and board.board_key='help' and post.help_month=extract(month from event_day) and post.archived_at is null and post.audience in (public.hive_vintage_selected_area(p_vintage,p_community),'both') and hive_private.can_read_vintage_post(post.id);
  if help_post is null then raise exception 'HIVE Help discussion unavailable'; end if;
 end if;
 insert into public.events(id,title,description,event_date,end_date,event_time,end_time,event_type,location,visibility,invited_scope,created_by,community_id)
 values(inserted,btrim(p_payload->>'title'),nullif(btrim(p_payload->>'description'),''),event_day,end_day,start_time,end_time_value,'custom',nullif(btrim(p_payload->>'location'),''),'members','members',auth.uid(),p_community);
 insert into public.hive_vintage_event_links(event_id,community_id,vintage) values(inserted,p_community,p_vintage);
 if help_post is not null then perform hive_private.link_2027_help_event(inserted,help_post); end if;
 return inserted;
end $$;
revoke all on function public.hive_create_annual_event(uuid,integer,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.hive_create_annual_event(uuid,integer,uuid,jsonb) to authenticated;
