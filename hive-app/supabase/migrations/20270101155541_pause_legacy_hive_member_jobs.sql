-- Applying to the old, dedicated HIVE database only. Preserve history and schedules.
do $pause$ declare j record;
begin
  if to_regclass('public.community_memberships') is null or to_regclass('public.galaxy_tasks') is not null then
    raise exception 'Expected retired HIVE project';
  end if;
  if to_regclass('cron.job') is not null then
    for j in select jobid from cron.job where active and jobname in (
      'distil-answers-nightly','seal-meeting-nightly','import-meet-transcripts-after-a-meeting',
      'check-in-reminder-daily','check-in-preview-daily')
    loop perform cron.alter_job(j.jobid, active:=false); end loop;
  end if;
end $pause$;
