-- Annual, member-authored meeting updates. No 2026 meeting data is changed.
create table public.hive_vintage_meeting_updates (
 event_id uuid not null references public.hive_vintage_event_links(event_id),
 community_id uuid not null, vintage integer not null, user_id uuid not null,
 progress text not null default '', obstacles text not null default '', priorities text not null default '', help text not null default '',
 version integer not null default 0, updated_at timestamptz not null default now(),
 primary key(event_id,user_id),
 foreign key(community_id,user_id,vintage) references public.hive_vintage_memberships(community_id,user_id,vintage)
);
alter table public.hive_vintage_meeting_updates enable row level security;
revoke all on public.hive_vintage_meeting_updates from public,anon,authenticated;
grant select on public.hive_vintage_meeting_updates to authenticated;
create policy hive_annual_meeting_updates_read on public.hive_vintage_meeting_updates for select to authenticated
 using(public.hive_vintage_selected_area(vintage,community_id) is not null and exists(select 1 from public.hive_vintage_event_links l join public.events e on e.id=l.event_id where l.event_id=hive_vintage_meeting_updates.event_id and l.community_id=hive_vintage_meeting_updates.community_id and l.vintage=hive_vintage_meeting_updates.vintage and e.event_type='meeting'));
create table hive_private.hive_meeting_update_receipts (
 operation_id uuid primary key, actor_id uuid not null,event_id uuid not null,payload jsonb not null,version integer not null
);
revoke all on hive_private.hive_meeting_update_receipts from public,anon,authenticated,service_role;
create function public.hive_save_meeting_update(p_community uuid,p_vintage integer,p_event uuid,p_operation uuid,p_expected integer,p_payload jsonb)
returns integer language plpgsql security definer set search_path='' as $$
declare existing hive_private.hive_meeting_update_receipts%rowtype; current_version integer; result_version integer;
begin
 if auth.uid() is null or p_vintage<>2027 or p_operation is null or p_expected is null or p_expected<0 then raise exception 'Invalid update'; end if;
 perform 1 from public.hive_vintage_memberships where community_id=p_community and user_id=auth.uid() and vintage=p_vintage for update;
 if not found or public.hive_vintage_selected_area(p_vintage,p_community) is null then raise exception 'Annual membership required'; end if;
 if not exists(select 1 from public.hive_vintage_event_links l join public.events e on e.id=l.event_id where l.event_id=p_event and l.community_id=p_community and l.vintage=p_vintage and e.event_type='meeting' and e.community_id=p_community and extract(year from e.event_date)=p_vintage) then raise exception 'Meeting unavailable'; end if;
 if jsonb_typeof(p_payload) is distinct from 'object' or (select count(*) from jsonb_object_keys(p_payload))<>4 or exists(select 1 from jsonb_each(p_payload) x where x.key not in ('progress','obstacles','priorities','help') or jsonb_typeof(x.value)<>'string' or length(x.value#>>'{}')>4000) then raise exception 'Invalid update'; end if;
 select * into existing from hive_private.hive_meeting_update_receipts where operation_id=p_operation;
 if found then
  if (existing.actor_id,existing.event_id,existing.payload) is distinct from (auth.uid(),p_event,p_payload) then raise exception 'Operation identity mismatch'; end if;
  return existing.version;
 end if;
 insert into public.hive_vintage_meeting_updates(event_id,community_id,vintage,user_id) values(p_event,p_community,p_vintage,auth.uid()) on conflict(event_id,user_id) do nothing;
 select version into current_version from public.hive_vintage_meeting_updates where event_id=p_event and user_id=auth.uid() for update;
 if current_version<>p_expected then raise exception 'Update conflict' using errcode='40001'; end if;
 update public.hive_vintage_meeting_updates set progress=p_payload->>'progress',obstacles=p_payload->>'obstacles',priorities=p_payload->>'priorities',help=p_payload->>'help',version=version+1,updated_at=now() where event_id=p_event and user_id=auth.uid() returning version into result_version;
 insert into hive_private.hive_meeting_update_receipts values(p_operation,auth.uid(),p_event,p_payload,result_version);
 return result_version;
end $$;
revoke all on function public.hive_save_meeting_update(uuid,integer,uuid,uuid,integer,jsonb) from public,anon,authenticated;
grant execute on function public.hive_save_meeting_update(uuid,integer,uuid,uuid,integer,jsonb) to authenticated;
