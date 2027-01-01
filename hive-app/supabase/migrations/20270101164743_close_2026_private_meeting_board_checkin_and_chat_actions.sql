-- Only callable private 2026 member actions, owner-run meeting view and definer RPCs
-- that could otherwise ignore room-level policies. No publication, subscriber, service or general grants.
set local lock_timeout='4s';
do $guard$ begin
 if to_regclass('public.community_memberships') is null or to_regclass('public.galaxy_tasks') is not null
 or to_regnamespace('hive_ball_2026') is null or to_regnamespace('hive_annual') is not null
 or (select array_agg(slug::text order by slug) from public.communities) is distinct from array['default','tech']::text[]
 then raise exception 'Not the separate OG and Tech HIVE 2026 project'; end if;
end $guard$;
revoke select on public.member_meetings from authenticated;
revoke execute on function
  public.archive_meeting_summary(uuid),
  public.capture_meeting_jot(uuid,uuid,text,uuid[],uuid,boolean,text,text),
  public.ensure_member_hd_board(uuid,uuid),
  public.file_check_in_wish(uuid,text,uuid,text),
  public.get_chat_rooms_with_data(uuid,uuid),
  public.get_or_create_dm_room(uuid,uuid,uuid),
  public.get_or_create_group_dm_room(uuid,uuid[]),
  public.hive_wide_meeting_days(date,date),
  public.profile_travels(uuid),
  public.quarter_pulse_summary(uuid,text),
  public.record_honey_pot_transaction(uuid,numeric,text,text,text,text,uuid,integer,integer,integer),
  public.resolve_meeting_summary_conflict(uuid,text,text,uuid,text,jsonb),
  public.save_check_in_occurrence(uuid,uuid,text,jsonb),
  public.set_board_post_archived_state(uuid,uuid,boolean),
  public.set_meeting_duty_owners(uuid,uuid[],uuid[]),
  public.survey_submission_counts(uuid,uuid,text)
from public,anon,authenticated;
notify pgrst,'reload schema';
