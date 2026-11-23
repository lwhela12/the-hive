-- Link existing packets without changing Drive permissions or rewriting meetings.
-- Repeating the same request is safe; a conflicting link requires review.
create function public.hive_link_annual_packet(p_community uuid,p_vintage integer,p_date date,p_url text)
returns uuid language plpgsql security definer set search_path='' as $$
declare target uuid;existing text;
begin
 if p_vintage is distinct from 2027 or auth.uid() is null or p_date is null or p_url is null
   or length(p_url)>2000 or p_url !~ '^https://drive[.]google[.]com/drive/folders/[A-Za-z0-9_-]+$' then
  raise exception 'Invalid meeting packet';
 end if;
 perform 1 from public.hive_vintage_memberships where community_id=p_community and vintage=p_vintage and user_id=auth.uid() for update;
 if not found or not public.hive_vintage_is_admin(p_community,p_vintage) or public.hive_vintage_selected_area(p_vintage,p_community) is null then raise exception 'Annual admin required';end if;
 if (select count(*) from public.meetings where community_id=p_community and date=p_date) <> 1 then
  raise exception 'Meeting date needs review';
 end if;
 select id into target from public.meetings where community_id=p_community and date=p_date;
 insert into public.hive_vintage_meeting_packets(community_id,vintage,meeting_id,packet_url)
 values(p_community,p_vintage,target,p_url) on conflict do nothing;
 select packet_url into existing from public.hive_vintage_meeting_packets where community_id=p_community and vintage=p_vintage and meeting_id=target;
 if existing is distinct from p_url then raise exception 'Meeting already has a different packet';end if;
 return target;
end $$;
revoke all on function public.hive_link_annual_packet(uuid,integer,date,text) from public,anon,authenticated;
grant execute on function public.hive_link_annual_packet(uuid,integer,date,text) to authenticated;
