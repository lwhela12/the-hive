-- Current 2027 members may find historical packet links for their own HIVE.
-- This does not grant Drive access or expose another HIVE's packets.
create or replace function public.hive_vintage_packet_page(p_community uuid,p_vintage integer,p_before_date date default null,p_before_id uuid default null)
returns table(meeting_id uuid,meeting_date date,packet_url text)
language sql stable security definer set search_path='' as $$
 select eligible.meeting_id,eligible.meeting_date,eligible.packet_url
 from (
  select distinct on (m.id) m.id as meeting_id,m.date as meeting_date,p.packet_url
  from public.hive_vintage_meeting_packets p
  join public.meetings m on m.id=p.meeting_id and m.community_id=p.community_id
  where p.community_id=p_community
    and (p.vintage=p_vintage or (p_vintage=2027 and p.vintage<p_vintage))
    and hive_private.can_edit_vintage_profile(p_community,p_vintage,auth.uid())
    and ((p_before_date is null and p_before_id is null) or
         (p_before_date is not null and p_before_id is not null and (m.date,m.id)<(p_before_date,p_before_id)))
  order by m.id,p.vintage desc
 ) eligible
 order by eligible.meeting_date desc,eligible.meeting_id desc limit 20;
$$;
