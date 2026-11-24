-- Let an annual admin explicitly resolve an occurrence whose stored meeting
-- date differs from its source packet date. No Drive permissions are changed.
create function public.hive_find_annual_packet_meetings(p_community uuid,p_vintage integer,p_date date)
returns table(meeting_id uuid,meeting_date date)
language plpgsql stable security definer set search_path='' as $$
begin
 if to_regprocedure('hive_private.hive_packet_source_date_ready()') is null then raise exception 'Packet matching is not ready';end if;
 if p_vintage is distinct from 2027 or p_date is null or not public.hive_vintage_is_admin(p_community,p_vintage) or public.hive_vintage_selected_area(p_vintage,p_community) is null then raise exception 'Annual admin required';end if;
 return query select m.id,m.date from public.meetings m where m.community_id=p_community and m.archived_at is null and m.date between p_date-1 and p_date+1 order by m.date,m.id limit 20;
end $$;
revoke all on function public.hive_find_annual_packet_meetings(uuid,integer,date) from public,anon,authenticated;
grant execute on function public.hive_find_annual_packet_meetings(uuid,integer,date) to authenticated;

create function public.hive_link_annual_packet_match(p_community uuid,p_vintage integer,p_date date,p_meeting uuid,p_url text)
returns uuid language plpgsql security definer set search_path='' as $$
declare existing text;
begin
 if to_regprocedure('hive_private.hive_packet_source_date_ready()') is null then raise exception 'Packet matching is not ready';end if;
 if p_vintage is distinct from 2027 or auth.uid() is null or p_date is null or p_meeting is null or p_url is null or length(p_url)>2000 or p_url !~ '^https://drive[.]google[.]com/drive/folders/[A-Za-z0-9_-]+$' then raise exception 'Invalid meeting packet';end if;
 perform 1 from public.hive_vintage_memberships where community_id=p_community and vintage=p_vintage and user_id=auth.uid() for update;
 if not found or not public.hive_vintage_is_admin(p_community,p_vintage) or public.hive_vintage_selected_area(p_vintage,p_community) is null then raise exception 'Annual admin required';end if;
 perform 1 from public.meetings where id=p_meeting and community_id=p_community and archived_at is null and date between p_date-1 and p_date+1 for share;
 if not found then raise exception 'Meeting needs review';end if;
 insert into public.hive_vintage_meeting_packets(community_id,vintage,meeting_id,packet_url) values(p_community,p_vintage,p_meeting,p_url) on conflict do nothing;
 select packet_url into existing from public.hive_vintage_meeting_packets where community_id=p_community and vintage=p_vintage and meeting_id=p_meeting;
 if existing is distinct from p_url then raise exception 'Meeting already has a different packet';end if;
 return p_meeting;
end $$;
revoke all on function public.hive_link_annual_packet_match(uuid,integer,date,uuid,text) from public,anon,authenticated;
grant execute on function public.hive_link_annual_packet_match(uuid,integer,date,uuid,text) to authenticated;
