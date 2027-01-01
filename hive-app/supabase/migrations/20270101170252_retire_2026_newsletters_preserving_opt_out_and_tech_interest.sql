-- Nat confirmed that HIVE newsletters retired with 2026. Only newsletter features
-- are retired here. Keep opt-out, the Tech interest list, public events and public site.
-- No rows or published originals are removed or altered.
set local lock_timeout='4s';
do $guard$ begin
 if to_regclass('public.community_memberships') is null or to_regclass('public.galaxy_tasks') is not null
 or to_regnamespace('hive_ball_2026') is null or to_regnamespace('hive_annual') is not null
 or (select array_agg(slug::text order by slug) from public.communities) is distinct from array['default','tech']::text[]
 then raise exception 'Not the separate OG and Tech HIVE 2026 project'; end if;
end $guard$;
revoke execute on function public.subscribe_to_newsletter(text,text) from public,anon,authenticated;
revoke select on table public.public_newsletters from public,anon,authenticated;
revoke select,insert,update,delete on table public.newsletter_sends, public.newsletter_subscribers,
 public.newsletter_thoughts, public.newsletter_issues, public.newsletter_legacy_contributions from public,anon,authenticated;
revoke usage,select,update on sequence public.newsletter_thoughts_id_seq from public,anon,authenticated;
do $public_services$ begin
 if not has_function_privilege('anon','public.unsubscribe_from_newsletter(text)','execute')
 or not has_function_privilege('anon','public.join_waitlist(text,text,text,text,text)','execute')
 or not has_table_privilege('anon','public.public_events','select') then raise exception 'Site, interest or opt-out unavailable'; end if;
end $public_services$;
notify pgrst,'reload schema';
