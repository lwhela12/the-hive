-- Keep the reviewed source date without changing the imported meeting record.
alter table public.hive_vintage_meeting_packets add column source_date date;
create or replace function public.hive_vintage_packet_page(p_community uuid,p_vintage integer,p_before_date date default null,p_before_id uuid default null)
returns table(meeting_id uuid,meeting_date date,packet_url text)
language sql stable security definer set search_path='' as $$
 select e.meeting_id,e.meeting_date,e.packet_url from (
  select distinct on (m.id) m.id as meeting_id,
   case when p_vintage=2027 then coalesce(p.source_date,m.date) else m.date end as meeting_date,p.packet_url
  from public.hive_vintage_meeting_packets p join public.meetings m on m.id=p.meeting_id and m.community_id=p.community_id
  where p.community_id=p_community and (p.vintage=p_vintage or (p_vintage=2027 and p.vintage<p_vintage))
   and hive_private.can_edit_vintage_profile(p_community,p_vintage,auth.uid())
  order by m.id,p.vintage desc
 ) e
 where (p_before_date is null and p_before_id is null) or
       (p_before_date is not null and p_before_id is not null and (e.meeting_date,e.meeting_id)<(p_before_date,p_before_id))
 order by e.meeting_date desc,e.meeting_id desc limit 20;
$$;
create or replace function public.hive_link_annual_packet_match(p_community uuid,p_vintage integer,p_date date,p_meeting uuid,p_url text)
returns uuid language plpgsql security definer set search_path='' as $$
declare existing_url text;existing_date date;
begin
 if to_regprocedure('hive_private.hive_packet_source_date_ready()') is null then raise exception 'Packet matching is not ready';end if;
 if p_vintage is distinct from 2027 or auth.uid() is null or p_date is null or p_meeting is null or p_url is null or length(p_url)>2000 or p_url !~ '^https://drive[.]google[.]com/drive/folders/[A-Za-z0-9_-]+$' then raise exception 'Invalid meeting packet';end if;
 perform 1 from public.hive_vintage_memberships where community_id=p_community and vintage=p_vintage and user_id=auth.uid() for update;
 if not found or not public.hive_vintage_is_admin(p_community,p_vintage) or public.hive_vintage_selected_area(p_vintage,p_community) is null then raise exception 'Annual admin required';end if;
 perform 1 from public.meetings where id=p_meeting and community_id=p_community and archived_at is null and date between p_date-1 and p_date+1 for share;
 if not found then raise exception 'Meeting needs review';end if;
 insert into public.hive_vintage_meeting_packets(community_id,vintage,meeting_id,packet_url,source_date) values(p_community,p_vintage,p_meeting,p_url,p_date) on conflict do nothing;
 select packet_url,source_date into existing_url,existing_date from public.hive_vintage_meeting_packets where community_id=p_community and vintage=p_vintage and meeting_id=p_meeting for update;
 if existing_url is distinct from p_url or (existing_date is not null and existing_date is distinct from p_date) then raise exception 'Meeting already has a different packet or date';end if;
 if existing_date is null then update public.hive_vintage_meeting_packets set source_date=p_date where community_id=p_community and vintage=p_vintage and meeting_id=p_meeting;end if;
 return p_meeting;
end $$;

-- Install marker last so an interrupted migration never enables the match path.
create function hive_private.hive_packet_source_date_ready() returns boolean language sql immutable set search_path='' as $$ select true $$;
revoke all on function hive_private.hive_packet_source_date_ready() from public,anon,authenticated;
