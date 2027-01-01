-- This dedicated legacy project has no wish surface in the new annual workspace.
set local lock_timeout='3s';
do $guard$ begin
 if to_regclass('public.wishes') is null or to_regclass('public.community_memberships') is null or to_regclass('public.galaxy_tasks') is not null then raise exception 'Not the legacy member database'; end if;
end $guard$;
revoke all on table public.wishes,public.wish_comment_reactions,public.wish_granters,public.wish_comments from anon,authenticated,public,service_role;
do $cutoff$ declare obj record;
begin
 for obj in select oid::regprocedure as signature from pg_proc where pronamespace='public'::regnamespace and proname in ('deleted_wishes','soft_delete_wish','restore_wish')
 loop execute format('revoke execute on function %s from public,anon,authenticated,service_role',obj.signature); end loop;
end $cutoff$;
notify pgrst, 'reload schema';
