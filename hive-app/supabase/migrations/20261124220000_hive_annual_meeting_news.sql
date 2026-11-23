-- Admin-authored news belongs to one annual meeting, visible to its HIVE.
create table public.hive_vintage_meeting_news (
 event_id uuid primary key references public.hive_vintage_event_links(event_id),
 community_id uuid not null,vintage integer not null,content text not null default '',version integer not null default 0,updated_at timestamptz not null default now()
);
alter table public.hive_vintage_meeting_news enable row level security;
revoke all on public.hive_vintage_meeting_news from public,anon,authenticated;
grant select on public.hive_vintage_meeting_news to authenticated;
create policy hive_annual_news_read on public.hive_vintage_meeting_news for select to authenticated
 using(public.hive_vintage_selected_area(vintage,community_id) is not null and exists(select 1 from public.hive_vintage_event_links l join public.events e on e.id=l.event_id where l.event_id=hive_vintage_meeting_news.event_id and l.community_id=hive_vintage_meeting_news.community_id and l.vintage=hive_vintage_meeting_news.vintage and e.event_type='meeting'));
create table hive_private.hive_meeting_news_receipts(operation_id uuid primary key,actor_id uuid not null,event_id uuid not null,content text not null,version integer not null);
revoke all on hive_private.hive_meeting_news_receipts from public,anon,authenticated,service_role;
create function public.hive_save_meeting_news(p_community uuid,p_vintage integer,p_event uuid,p_operation uuid,p_expected integer,p_content text)
returns integer language plpgsql security definer set search_path='' as $$
declare receipt hive_private.hive_meeting_news_receipts%rowtype;current_version integer;result_version integer;
begin
 if auth.uid() is null or p_vintage is distinct from 2027 or p_operation is null or p_expected is null or p_expected<0 or p_content is null or length(p_content)>8000 then raise exception 'Invalid news'; end if;
 perform 1 from public.hive_vintage_memberships where community_id=p_community and user_id=auth.uid() and vintage=p_vintage for update;
 if not found then raise exception 'Annual admin required'; end if;
 -- Hold the grant while saving so a concurrent revocation cannot race the write.
 perform 1 from public.hive_vintage_administrators g join public.hive_vintage_memberships m on m.id=g.membership_id where m.community_id=p_community and m.user_id=auth.uid() and m.vintage=p_vintage for key share of g;
 if not found or not public.hive_vintage_is_admin(p_community,p_vintage) then raise exception 'Annual admin required'; end if;
 if not exists(select 1 from public.hive_vintage_event_links l join public.events e on e.id=l.event_id where l.event_id=p_event and l.community_id=p_community and l.vintage=p_vintage and e.event_type='meeting' and e.community_id=p_community and extract(year from e.event_date)=p_vintage) then raise exception 'Meeting unavailable'; end if;
 select * into receipt from hive_private.hive_meeting_news_receipts where operation_id=p_operation;
 if found then if (receipt.actor_id,receipt.event_id,receipt.content) is distinct from (auth.uid(),p_event,p_content) then raise exception 'Operation identity mismatch'; end if;return receipt.version;end if;
 insert into public.hive_vintage_meeting_news(event_id,community_id,vintage) values(p_event,p_community,p_vintage) on conflict(event_id) do nothing;
 select version into current_version from public.hive_vintage_meeting_news where event_id=p_event for update;
 if current_version<>p_expected then raise exception 'News conflict' using errcode='40001'; end if;
 update public.hive_vintage_meeting_news set content=p_content,version=version+1,updated_at=now() where event_id=p_event returning version into result_version;
 insert into hive_private.hive_meeting_news_receipts values(p_operation,auth.uid(),p_event,p_content,result_version);
 return result_version;
end $$;
revoke all on function public.hive_save_meeting_news(uuid,integer,uuid,uuid,integer,text) from public,anon,authenticated;
grant execute on function public.hive_save_meeting_news(uuid,integer,uuid,uuid,integer,text) to authenticated;
