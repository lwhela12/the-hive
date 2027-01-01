-- Scope exclusively to the callers in the specified OG HIVE and Tech HIVE 2026 memberships.
-- No profile dates or roles are used. Other users, owners without a retired seat,
-- public publication paths and all service clients are outside the rule.
set local lock_timeout='4s';
do $guard$ begin
 if to_regclass('public.community_memberships') is null or to_regclass('public.galaxy_tasks') is not null
 or to_regnamespace('hive_ball_2026') is null or to_regnamespace('hive_annual') is not null
 or (select array_agg(slug::text order by slug) from public.communities) is distinct from array['default','tech']::text[]
 then raise exception 'Not the separate OG and Tech HIVE 2026 project'; end if;
end $guard$;
create function public.retired_hive_2026_session() returns boolean
language sql stable security definer set search_path='' as $$
 select exists (select from public.community_memberships m where m.user_id=auth.uid()
   and m.community_id=any(array['e38d99a8-3aa8-4ace-8381-e56bb9991cf9','28eb2bad-567c-4dda-b5a0-fd0b08961234']::uuid[]));
$$;
revoke execute on function public.retired_hive_2026_session() from public,anon;
grant execute on function public.retired_hive_2026_session() to authenticated;
create policy closed_2026_session on public.profiles as restrictive for all to authenticated
 using (not (select public.retired_hive_2026_session())) with check (not (select public.retired_hive_2026_session()));
create policy closed_2026_session on public.chat_room_members as restrictive for all to authenticated
 using (not (select public.retired_hive_2026_session())) with check (not (select public.retired_hive_2026_session()));
create policy closed_2026_session on public.message_reactions as restrictive for all to authenticated
 using (not (select public.retired_hive_2026_session())) with check (not (select public.retired_hive_2026_session()));
create policy closed_2026_session on public.typing_indicators as restrictive for all to authenticated
 using (not (select public.retired_hive_2026_session())) with check (not (select public.retired_hive_2026_session()));
create policy closed_2026_session on public.skill_flowers as restrictive for all to authenticated
 using (not (select public.retired_hive_2026_session())) with check (not (select public.retired_hive_2026_session()));
create policy closed_2026_session on public.app_news as restrictive for all to authenticated
 using (not (select public.retired_hive_2026_session())) with check (not (select public.retired_hive_2026_session()));
notify pgrst,'reload schema';
