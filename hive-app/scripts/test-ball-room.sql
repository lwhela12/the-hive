-- Run with psql against an empty local test_hive_* database. Everything rolls back.
\set ON_ERROR_STOP on
begin;
do $$ begin
  if current_database() !~ '^test_hive_' or to_regnamespace('auth') is not null then
    raise exception 'Only run on a disposable, empty test_hive_* database';
  end if;
  if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated; end if;
  if not exists (select 1 from pg_roles where rolname='anon') then create role anon; end if;
end $$;
set local plpgsql.check_asserts = on;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('lab.actor',true),'')::uuid $$;
create table public.communities(id uuid primary key,slug text);
create table public.profiles(id uuid primary key,is_owner boolean);
create table public.community_memberships(user_id uuid,community_id uuid,created_at timestamptz default '2026-04-01');
create table public.deck_sessions(community_id uuid primary key,presenter_id uuid,slide_key text,updated_at timestamptz default now(),slide_state jsonb default '{"private":"branch-only data"}');
insert into public.communities values ('00000000-0000-4000-8000-000000000002','default'),('00000000-0000-4000-8000-000000000003','tech'),('00000000-0000-4000-8000-000000000004','other');
insert into public.profiles values ('00000000-0000-4000-8000-000000000001',true),('00000000-0000-4000-8000-000000000005',false),('00000000-0000-4000-8000-000000000006',false);
insert into public.community_memberships(user_id,community_id)
values ('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002'),
       ('00000000-0000-4000-8000-000000000005','00000000-0000-4000-8000-000000000003'),
       ('00000000-0000-4000-8000-000000000006','00000000-0000-4000-8000-000000000004');
insert into public.community_memberships values ('00000000-0000-4000-8000-000000000007','00000000-0000-4000-8000-000000000003','2027-01-01 12:00Z');

\ir ../supabase/migrations/20261212232453_shared_ball_slide_only.sql
insert into public.deck_sessions(community_id,presenter_id,slide_key) values ('00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000001','ball-2026-award-1');
set local role authenticated;
do $$
declare
legacy uuid:='00000000-0000-4000-8000-000000000002';
tech uuid:='00000000-0000-4000-8000-000000000003';
begin
assert not has_function_privilege('anon','public.hive_ball_2026_live(uuid)','execute');
assert not has_table_privilege('authenticated','public.deck_sessions','select');
assert public.hive_ball_2026_live(tech) is null;
perform set_config('lab.actor','00000000-0000-4000-8000-000000000001',true);
assert public.hive_ball_2026_live(legacy)='{"key":"ball-2026-award-1","mine":true}'::jsonb;
assert public.hive_ball_2026_live(tech) is null;
perform set_config('lab.actor','00000000-0000-4000-8000-000000000005',true);
assert public.hive_ball_2026_live(tech)='{"key":"ball-2026-award-1","mine":false}'::jsonb;
assert public.hive_ball_2026_live(legacy) is null;
perform set_config('lab.actor','00000000-0000-4000-8000-000000000006',true);
assert public.hive_ball_2026_live(tech) is null;
assert public.hive_ball_2026_live('00000000-0000-4000-8000-000000000004') is null;
perform set_config('lab.actor','00000000-0000-4000-8000-000000000007',true);
assert public.hive_ball_2026_live(tech) is null;
end $$;
reset role;
set local lab.actor='00000000-0000-4000-8000-000000000005';
do $$
declare t uuid:='00000000-0000-4000-8000-000000000003';
begin
update public.deck_sessions set slide_key='check-in';
assert public.hive_ball_2026_live(t) is null;
update public.deck_sessions set slide_key='ball-2026-secret';
assert public.hive_ball_2026_live(t) is null;
update public.deck_sessions set slide_key='ball-2026-8', updated_at=now()-interval '31 minutes';
assert public.hive_ball_2026_live(t) is null;
update public.deck_sessions set updated_at=now(),presenter_id='00000000-0000-4000-8000-000000000005';
assert public.hive_ball_2026_live(t) is null;
end $$;
rollback;
