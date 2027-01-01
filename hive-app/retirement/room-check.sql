-- Synthetic legacy rooms only. Use an empty local test database with the API roles installed.
\set ON_ERROR_STOP on
begin;
do $$ begin
  if current_database() not like 'test_hive_retirement_%' or inet_server_addr() is not null
    or to_regnamespace('auth') is not null or to_regnamespace('hive_annual') is not null
    then raise exception 'Use an empty local retirement fixture'; end if;
end $$;
create schema auth;
create schema storage;
create schema hive_ball_2026;
create function auth.uid() returns uuid language sql stable as $$ select current_setting('probe.actor')::uuid $$;
create function auth.email() returns text language sql stable as $$ select 'owner@example.invalid'::text $$;
create function public.is_hive_owner() returns boolean language sql stable as $$ select current_setting('probe.owner')::boolean $$;
create table public.communities(id uuid primary key,slug text);
insert into public.communities values
  ('e38d99a8-3aa8-4ace-8381-e56bb9991cf9','default'), ('28eb2bad-567c-4dda-b5a0-fd0b08961234','tech');
create table public.community_memberships(community_id uuid,user_id uuid,role text);
create table public.community_invites(community_id uuid,email text,accepted_at timestamptz,expires_at timestamptz);
create table public.chat_rooms(id uuid, community_id uuid);
create table public.profiles(id uuid);
create table public.chat_room_members(user_id uuid, room_id uuid);
create table public.typing_indicators(user_id uuid);
create table public.message_reactions(user_id uuid);
create table public.skill_flowers(giver_id uuid);
create table public.app_news(id uuid,created_at timestamptz);
insert into public.app_news values(gen_random_uuid(), '2026-12-01 09:00-08');
create table public.ball_check_in_delivery(id uuid);
create table storage.buckets (id text, public boolean);
create table storage.objects (bucket_id text);
create table storage.s3_multipart_uploads (bucket_id text);
create table storage.s3_multipart_uploads_parts (bucket_id text);
insert into storage.buckets values ('avatars',false),('attachments',false),('meeting-recordings',false),('public-fixture',true);
insert into storage.objects select id from storage.buckets;
create function public.hive_ball_2026_live(uuid) returns boolean language sql as $$ select true $$;
create function hive_ball_2026.on_air(uuid) returns boolean language sql as $$ select true $$;
grant usage on schema auth, public, storage, hive_ball_2026 to authenticated, anon;
select set_config('probe.actor','00000000-0000-4000-8000-000000000001',true);
set local probe.owner='on';
insert into public.community_memberships select id,auth.uid(),'admin' from public.communities;
insert into public.community_invites select id,auth.email(),null,null from public.communities;
insert into public.chat_rooms select gen_random_uuid(),id from public.communities;
insert into public.profiles values(auth.uid());
insert into public.chat_room_members select auth.uid(),id from public.chat_rooms limit 1;
do $setup$ declare tbl text; rec record; begin
  foreach tbl in array array[
    'action_items','app_feedback','assistant_usage','board_categories','board_category_member_tags','board_posts','board_reactions','board_replies','chat_messages','check_in_answer_history','check_in_completions','context_summaries','conversation_projects','conversations','daily_question_answers','deck_sessions','hive_cards','honey_pot','honey_pot_transactions','meet_transcript_imports','meeting_attendance_reports','meeting_member_reflections','meeting_transcription_jobs','meetings','nat_check_in_feedback','notifications','room_messages','skills','skills_graveyard','survey_responses','surveys','tour_marks','user_insights','agent_action_requests','events','monthly_focus'
  ] loop
    execute format('create table public.%I (community_id uuid)',tbl);
    execute format('insert into public.%I select id from public.communities',tbl);
  end loop;
  -- Give the test login a deliberately permissive starting policy to catch gaps.
  for rec in select schemaname,tablename from pg_tables where schemaname in ('public','storage') loop
    execute format('alter table %I.%I enable row level security',rec.schemaname, rec.tablename);
    execute format('grant select,insert,update,delete on %I.%I to authenticated,anon',rec.schemaname,rec.tablename);
    execute format('create policy preexisting on %I.%I for all using(true) with check(true)',rec.schemaname,rec.tablename);
  end loop;
end $setup$;
create view public.public_events with (security_invoker=false) as select 'public event' as label from public.events;
grant select on public.public_events to anon;
set local role authenticated;
do $$begin assert public.is_hive_owner() and (select count(*) from public.board_posts)=2;
  assert (select count(*) from storage.objects)=4;
  assert (select count(*) from public.chat_room_members)=1;
end$$;
reset role;
\ir ../supabase/migrations/20270101164526_close_three_private_2026_member_buckets.sql
\ir ../supabase/migrations/20270101164635_retire_old_hive_ball_2026_only.sql
\ir ../supabase/migrations/20270101164714_restrict_private_rows_by_retired_og_and_tech_2026_room_id.sql
\ir ../supabase/migrations/20270101164959_restrict_private_chat_and_profiles_only_for_retired_room_members.sql
\ir ../supabase/migrations/20270101165134_restrict_the_two_retired_2026_calendar_room_ids_only.sql
\ir ../supabase/migrations/20270101165417_expire_2026_room_member_admin_and_invite_checks.sql
\ir ../supabase/migrations/20270101171027_close_2026_chat_access_after_leaving_a_retired_room.sql
insert into public.chat_room_members select '00000000-0000-4000-8000-000000000002',id from public.chat_rooms limit 1;
-- A third unrelated room proves the rule has not globally disabled the project.
insert into public.communities values ('00000000-0000-4000-8000-000000000003','other');
insert into public.board_posts values ('00000000-0000-4000-8000-000000000003');
set local role authenticated;
do $verify$ declare target uuid; tbl text; visible int; is_host text; n int; begin
  foreach is_host in array array['on','off'] loop
    perform set_config('probe.owner',is_host,true);
    assert public.retired_hive_2026_session();
    assert not public.is_any_community_member();
    assert not has_function_privilege(current_user,'public.hive_ball_2026_live(uuid)','execute');
    assert not has_schema_privilege(current_user,'hive_ball_2026','usage');
    foreach target in array array['e38d99a8-3aa8-4ace-8381-e56bb9991cf9','28eb2bad-567c-4dda-b5a0-fd0b08961234']::uuid[] loop
      assert not public.is_community_admin(target);
      assert not public.is_community_member(target);
      assert not public.is_community_treasurer(target);
      assert not public.has_pending_invite(target);
      foreach tbl in array array['action_items','app_feedback','assistant_usage','board_categories','board_category_member_tags','board_posts','board_reactions','board_replies','chat_messages','chat_rooms','check_in_answer_history','check_in_completions','community_invites','community_memberships','context_summaries','conversation_projects','conversations','daily_question_answers','deck_sessions','hive_cards','honey_pot','honey_pot_transactions','meet_transcript_imports','meeting_attendance_reports','meeting_member_reflections','meeting_transcription_jobs','meetings','nat_check_in_feedback','notifications','room_messages','skills','skills_graveyard','survey_responses','surveys','tour_marks','user_insights','events','agent_action_requests','monthly_focus'] loop
        execute format('select count(*) from public.%I where community_id=$1',tbl) into visible using target;
        assert visible=0,tbl;
        begin
          execute format('insert into public.%I(community_id) values ($1)',tbl) using target;
          raise exception 'Retired write succeeded on %',tbl;
        exception when insufficient_privilege then null; end;
        execute format('update public.%I set community_id=$1 where community_id=$1',tbl) using target;
        get diagnostics n=row_count; assert n=0,tbl;
      end loop;
    end loop;
    assert (select count(*) from public.board_posts)=1;
    assert (select count(*) from public.chat_room_members)=0;
    assert (select count(*) from public.profiles)=0;
    assert (select count(*) from storage.objects)=1;
    assert (select count(*) from storage.buckets)=1;
    begin insert into storage.objects values ('attachments'); raise exception 'private storage write allowed';
      exception when insufficient_privilege then null; end;
  end loop;
  raise notice 'PASS open administrator and regular sessions, expired IDs, old role checks, private files, unrelated scope';
end $verify$;
set local probe.actor='00000000-0000-4000-8000-000000000002';
do $$begin
  assert public.retired_hive_2026_session();
  assert (select count(*) from public.chat_room_members)=0;
  assert (select count(*) from public.app_news)=0;
  raise notice 'PASS former participant has no active membership but a remaining chat seat';
end$$;
set local probe.actor='00000000-0000-4000-8000-000000000019';
do $$begin
  assert not public.retired_hive_2026_session();
  assert (select count(*) from public.app_news)=0;
end$$;
reset role;
set local role anon;
do $$begin
  assert (select count(*) from public.public_events)=2;
  assert (select count(*) from public.events)=0;
  assert (select count(*) from storage.objects)=1;
  raise notice 'PASS public projection, no private calendar or storage access';
end$$;
reset role;
rollback;
