-- Only the retired wish feature, including privileged creation and related alert payloads.
set local lock_timeout='3s';
do $guard$ begin
 if to_regclass('public.wishes') is null or to_regclass('public.community_memberships') is null or to_regclass('public.galaxy_tasks') is not null then raise exception 'Not the legacy member database'; end if;
end $guard$;
create or replace function public.closed_legacy_wish() returns trigger
language plpgsql set search_path='' as $$begin
 raise exception 'Wish service retired' using errcode='42501';
end;$$;
revoke all on function public.closed_legacy_wish() from public,anon,authenticated,service_role;
create trigger legacy_wish_closed before insert or update or delete on public.wishes
 for each statement execute function public.closed_legacy_wish();
create policy retired_wish_notices on public.notifications as restrictive for all to anon,authenticated
 using (related_wish_id is null and notification_type::text not ilike '%wish%' and coalesce(metadata::text,'') not ilike '%wish%');
create trigger legacy_wish_alert_closed before insert or update on public.notifications
 for each row when (new.related_wish_id is not null or new.notification_type::text ilike '%wish%' or coalesce(new.metadata::text,'') ilike '%wish%')
 execute function public.closed_legacy_wish();
do $patch$ declare spec text;
begin
 select pg_get_functiondef(oid) into strict spec from pg_proc where pronamespace='public'::regnamespace and proname='capture_meeting_jot';
 if position('if p_create_wish and v_capture_mode' in spec)=0 then raise exception 'Meeting definition changed'; end if;
 execute replace(spec, 'if p_create_wish and v_capture_mode',
 $new$if p_create_wish or p_related_wish_id is not null then raise exception 'Wish service retired' using errcode='42501'; end if;
  if p_create_wish and v_capture_mode$new$);
end $patch$;
notify pgrst,'reload schema';
