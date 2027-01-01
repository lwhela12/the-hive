-- 2026 Ball only. The 2027 Ball, including presenter notes, is on the separate Studio project.
set local lock_timeout='4s';
do $guard$ begin
 if to_regclass('public.community_memberships') is null or to_regclass('public.galaxy_tasks') is not null
 or to_regnamespace('hive_ball_2026') is null or to_regnamespace('hive_annual') is not null
 or (select array_agg(slug::text order by slug) from public.communities) is distinct from array['default','tech']::text[]
 then raise exception 'Not the separate OG and Tech HIVE 2026 project'; end if;
end $guard$;
revoke execute on function hive_ball_2026.on_air(uuid),public.hive_ball_2026_live(uuid) from public, anon, authenticated;
revoke usage on schema hive_ball_2026 from public, anon, authenticated;
create policy retired_2026_ball_delivery on public.ball_check_in_delivery as restrictive for all to anon,authenticated using (false) with check (false);
notify pgrst,'reload schema';
