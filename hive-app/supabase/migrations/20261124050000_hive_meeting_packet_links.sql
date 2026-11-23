-- Links refer to existing canonical packets. This table does not create,
-- move, share, or alter any Drive folder or file.
create table public.hive_vintage_meeting_packets (
 community_id uuid not null,
 vintage integer not null,
 meeting_id uuid not null references public.meetings(id),
 packet_url text not null check(packet_url ~ '^https://drive[.]google[.]com/drive/folders/[A-Za-z0-9_-]+$'),
 primary key(community_id,vintage,meeting_id),
 foreign key(community_id,vintage) references public.hive_vintage_config(community_id,vintage)
);
alter table public.hive_vintage_meeting_packets enable row level security;
revoke all on public.hive_vintage_meeting_packets from public,anon,authenticated;
grant select on public.hive_vintage_meeting_packets to authenticated;
create function hive_private.valid_vintage_meeting_packet() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.meetings m where m.id=new.meeting_id and m.community_id=new.community_id) then raise exception 'Meeting does not belong to this HIVE'; end if;
 return new;
end $$;
revoke all on function hive_private.valid_vintage_meeting_packet() from public,anon,authenticated;
create trigger hive_vintage_meeting_packet_guard before insert or update on public.hive_vintage_meeting_packets for each row execute function hive_private.valid_vintage_meeting_packet();
create policy hive_vintage_meeting_packets_read on public.hive_vintage_meeting_packets for select to authenticated
 using (hive_private.can_edit_vintage_profile(community_id,vintage,auth.uid()));

-- Page canonical packet references independently of legacy meeting-summary RLS.
-- Current vintage membership, not historic attendance, controls access.
create function public.hive_vintage_packet_page(p_community uuid,p_vintage integer,p_before_date date default null,p_before_id uuid default null)
returns table(meeting_id uuid,meeting_date date,packet_url text)
language sql stable security definer set search_path='' as $$
 select m.id,m.date,p.packet_url
 from public.hive_vintage_meeting_packets p join public.meetings m on m.id=p.meeting_id and m.community_id=p.community_id
 where p.community_id=p_community and p.vintage=p_vintage
   and hive_private.can_edit_vintage_profile(p_community,p_vintage,auth.uid())
   and ((p_before_date is null and p_before_id is null) or
        (p_before_date is not null and p_before_id is not null and (m.date,m.id)<(p_before_date,p_before_id)))
 order by m.date desc,m.id desc limit 20;
$$;
revoke all on function public.hive_vintage_packet_page(uuid,integer,date,uuid) from public,anon,authenticated;
grant execute on function public.hive_vintage_packet_page(uuid,integer,date,uuid) to authenticated;
