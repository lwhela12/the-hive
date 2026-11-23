-- This verifies only annual membership and the requested preference.
-- It does not establish contact details, SMS consent, costs, or delivery.
-- It is for a trusted future sender; no trigger, sender, or schedule is enabled.
create function public.hive_annual_notice_preference_allows(p_user uuid,p_community uuid,p_vintage integer,p_activity text,p_channel text)
returns boolean language sql stable security definer set search_path='' as $$
 select p_vintage=2027 and p_activity in ('meeting','task','board','event') and p_channel in ('email','sms') and exists(
  select 1 from public.hive_vintage_memberships m
  join public.hive_vintage_config c on c.community_id=m.community_id and c.vintage=m.vintage
  join public.hive_vintage_notification_preferences pref on pref.community_id=m.community_id and pref.vintage=m.vintage and pref.user_id=m.user_id and pref.activity=p_activity
  where m.user_id=p_user and m.community_id=p_community and m.vintage=p_vintage and m.state='active'
   and case p_channel when 'email' then pref.email_enabled when 'sms' then pref.sms_enabled else false end
   and ((m.starts_at<=statement_timestamp() and statement_timestamp()<m.ends_at) or (statement_timestamp()<m.starts_at and exists(
    select 1 from public.hive_vintage_preview_grants g where g.community_id=m.community_id and g.user_id=m.user_id and g.vintage=m.vintage and g.starts_at<=statement_timestamp() and statement_timestamp()<g.expires_at
   )))
 );
$$;
revoke all on function public.hive_annual_notice_preference_allows(uuid,uuid,integer,text,text) from public,anon,authenticated,service_role;
grant execute on function public.hive_annual_notice_preference_allows(uuid,uuid,integer,text,text) to service_role;
