-- Restrict only records from the two named 2026 rooms on the old HIVE project.
-- No grants change. Existing permissions, the SQL service role, other community IDs,
-- public site views, subscription, interest, public events and newsletter RPCs are preserved.
set local lock_timeout='4s';
do $guard$ begin
 if to_regclass('public.community_memberships') is null or to_regclass('public.galaxy_tasks') is not null
 or to_regnamespace('hive_ball_2026') is null or to_regnamespace('hive_annual') is not null
 or (select array_agg(slug::text order by slug) from public.communities) is distinct from array['default','tech']::text[]
 then raise exception 'Not the separate OG and Tech HIVE 2026 project'; end if;
end $guard$;
do $only_old_rooms$
declare tbl text; retired_rooms constant uuid[] := array['e38d99a8-3aa8-4ace-8381-e56bb9991cf9','28eb2bad-567c-4dda-b5a0-fd0b08961234']::uuid[];
begin
 if (select count(*) from public.communities where id=any(retired_rooms) and slug in ('default','tech'))<>2 then raise exception '2026 scope moved';end if;
 foreach tbl in array array[
  'action_items','app_feedback','assistant_usage','board_categories','board_category_member_tags','board_posts','board_reactions','board_replies','chat_messages','chat_rooms','check_in_answer_history','check_in_completions','community_invites','community_memberships','context_summaries','conversation_projects','conversations','daily_question_answers','deck_sessions','hive_cards','honey_pot','honey_pot_transactions','meet_transcript_imports','meeting_attendance_reports','meeting_member_reflections','meeting_transcription_jobs','meetings','nat_check_in_feedback','notifications','room_messages','skills','skills_graveyard','survey_responses','surveys','tour_marks','user_insights'
 ] loop
   -- SQL null cannot satisfy the test. A record without an attributable room stays private.
   execute format('create policy closed_og_tech_2026_rows on public.%I as restrictive for all to authenticated,anon using (community_id <> all (%L::uuid[])) with check (community_id <> all (%L::uuid[]))',tbl,retired_rooms,retired_rooms);
 end loop;
end $only_old_rooms$;
