-- Store a member's desired per-activity channel without enabling delivery.
create function public.hive_set_annual_notification_preference(p_community uuid,p_vintage integer,p_activity text,p_channel text,p_enabled boolean)
returns table(email_enabled boolean,sms_enabled boolean) language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or p_vintage is distinct from 2027 or p_activity is null or p_channel is null or p_activity not in ('meeting','task','board','event') or p_channel not in ('email','sms') or p_enabled is null then raise exception 'Invalid preference';end if;
 perform 1 from public.hive_vintage_memberships where community_id=p_community and user_id=auth.uid() and vintage=p_vintage for update;
 if not found or public.hive_vintage_selected_area(p_vintage,p_community) is null then raise exception 'Annual membership required';end if;
 insert into public.hive_vintage_notification_preferences as prefs(community_id,vintage,user_id,activity,email_enabled,sms_enabled)
 values(p_community,p_vintage,auth.uid(),p_activity,case when p_channel='email' then p_enabled else false end,case when p_channel='sms' then p_enabled else false end)
 on conflict(community_id,vintage,user_id,activity) do update set
 email_enabled=case when p_channel='email' then p_enabled else prefs.email_enabled end,
 sms_enabled=case when p_channel='sms' then p_enabled else prefs.sms_enabled end;
 return query select prefs.email_enabled,prefs.sms_enabled from public.hive_vintage_notification_preferences prefs where prefs.community_id=p_community and prefs.vintage=p_vintage and prefs.user_id=auth.uid() and prefs.activity=p_activity;
end $$;
revoke all on function public.hive_set_annual_notification_preference(uuid,integer,text,text,boolean) from public,anon,authenticated;
grant execute on function public.hive_set_annual_notification_preference(uuid,integer,text,text,boolean) to authenticated;

-- This is a choice for the signed-in member, not proof of SMS enrollment or
-- delivery. No one else's settings are changed.
create function public.hive_set_all_annual_preferences(p_community uuid,p_vintage integer,p_enabled boolean)
returns table(activity text,email_enabled boolean,sms_enabled boolean)
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or p_vintage is distinct from 2027 or p_enabled is null then raise exception 'Annual membership required';end if;
 perform 1 from public.hive_vintage_memberships where community_id=p_community and user_id=auth.uid() and vintage=p_vintage for update;
 if not found or public.hive_vintage_selected_area(p_vintage,p_community) is null then raise exception 'Annual membership required';end if;
 insert into public.hive_vintage_notification_preferences as prefs(community_id,vintage,user_id,activity,email_enabled,sms_enabled)
 select p_community,p_vintage,auth.uid(),a.activity,p_enabled,p_enabled from (values ('meeting'),('task'),('board'),('event')) a(activity)
 on conflict on constraint hive_vintage_notification_preferences_pkey do update set email_enabled=p_enabled,sms_enabled=p_enabled;
 return query select prefs.activity,prefs.email_enabled,prefs.sms_enabled from public.hive_vintage_notification_preferences prefs
 where prefs.community_id=p_community and prefs.vintage=p_vintage and prefs.user_id=auth.uid();
end $$;
revoke all on function public.hive_set_all_annual_preferences(uuid,integer,boolean) from public,anon,authenticated;
grant execute on function public.hive_set_all_annual_preferences(uuid,integer,boolean) to authenticated;
