-- Cover the old app's calendar surfaces. Match only the two known 2026 room IDs.
-- The server-owned public_events, public_hives and public_help_focus views continue to work.
set local lock_timeout='4s';
do $guard$ begin
 if to_regclass('public.community_memberships') is null or to_regclass('public.galaxy_tasks') is not null
 or to_regnamespace('hive_ball_2026') is null or to_regnamespace('hive_annual') is not null
 or (select array_agg(slug::text order by slug) from public.communities) is distinct from array['default','tech']::text[]
 then raise exception 'Not the separate OG and Tech HIVE 2026 project'; end if;
end $guard$;
create policy retired_2026_calendar_rooms on public.communities as restrictive for all to authenticated,anon
 using (id <> all(array['e38d99a8-3aa8-4ace-8381-e56bb9991cf9','28eb2bad-567c-4dda-b5a0-fd0b08961234']::uuid[])) with check (id <> all(array['e38d99a8-3aa8-4ace-8381-e56bb9991cf9','28eb2bad-567c-4dda-b5a0-fd0b08961234']::uuid[]));
create policy retired_2026_calendar_rooms on public.events as restrictive for all to authenticated,anon
 using (community_id <> all(array['e38d99a8-3aa8-4ace-8381-e56bb9991cf9','28eb2bad-567c-4dda-b5a0-fd0b08961234']::uuid[])) with check (community_id <> all(array['e38d99a8-3aa8-4ace-8381-e56bb9991cf9','28eb2bad-567c-4dda-b5a0-fd0b08961234']::uuid[]));
create policy retired_2026_calendar_rooms on public.monthly_focus as restrictive for all to authenticated,anon
 using (community_id <> all(array['e38d99a8-3aa8-4ace-8381-e56bb9991cf9','28eb2bad-567c-4dda-b5a0-fd0b08961234']::uuid[])) with check (community_id <> all(array['e38d99a8-3aa8-4ace-8381-e56bb9991cf9','28eb2bad-567c-4dda-b5a0-fd0b08961234']::uuid[]));
create policy retired_2026_calendar_rooms on public.agent_action_requests as restrictive for all to authenticated,anon
 using (community_id <> all(array['e38d99a8-3aa8-4ace-8381-e56bb9991cf9','28eb2bad-567c-4dda-b5a0-fd0b08961234']::uuid[])) with check (community_id <> all(array['e38d99a8-3aa8-4ace-8381-e56bb9991cf9','28eb2bad-567c-4dda-b5a0-fd0b08961234']::uuid[]));
