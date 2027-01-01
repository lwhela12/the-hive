-- A former participant may have left the room but still hold an old private chat seat.
-- Check the same two retired room IDs and no unrelated user. Limit pre-2027 in-app
-- notices to active members, so disconnected accounts cannot load them either.
set local lock_timeout='4s';
do $guard$ begin
 if to_regclass('public.community_memberships') is null or to_regclass('public.galaxy_tasks') is not null
 or to_regnamespace('hive_ball_2026') is null or to_regnamespace('hive_annual') is not null
 or (select array_agg(slug::text order by slug) from public.communities) is distinct from array['default','tech']::text[]
 then raise exception 'Not the separate OG and Tech HIVE 2026 project'; end if;
end $guard$;
create or replace function public.retired_hive_2026_session() returns boolean
language sql stable security definer set search_path='' as $$
 select exists (select from public.community_memberships m where m.user_id=auth.uid()
   and m.community_id=any(array['e38d99a8-3aa8-4ace-8381-e56bb9991cf9','28eb2bad-567c-4dda-b5a0-fd0b08961234']::uuid[]))
 or exists (select from public.chat_room_members c join public.chat_rooms r on r.id=c.room_id
   where c.user_id=auth.uid() and r.community_id=any(array['e38d99a8-3aa8-4ace-8381-e56bb9991cf9','28eb2bad-567c-4dda-b5a0-fd0b08961234']::uuid[]));
$$;
create policy closed_2026_app_notices on public.app_news as restrictive for select to authenticated
 using (created_at >= timestamptz '2027-01-01 00:00:00-08' or (select public.is_any_community_member()));
notify pgrst,'reload schema';
