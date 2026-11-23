-- Each selected HIVE sees only its own current annual members. Do not use the
-- community's older roster or infer access from historical membership.
create function public.hive_vintage_member_directory(p_community uuid,p_vintage integer)
returns table(user_id uuid,display_name text,avatar_url text,introduction text,focus text,help_needed text,ask_me_about text)
language plpgsql stable security definer set search_path='' as $$
begin
 if not hive_private.has_active_vintage(p_community,p_vintage) then raise exception 'Annual membership required'; end if;
 return query select membership.user_id,coalesce(nullif(btrim(person.name),''),'HIVE member'),person.avatar_url,
   coalesce(profile.introduction,''),coalesce(profile.focus,''),coalesce(profile.help_needed,''),coalesce(profile.ask_me_about,'')
 from public.hive_vintage_memberships membership
 join public.profiles person on person.id=membership.user_id
 left join public.hive_vintage_profiles profile on profile.community_id=membership.community_id and profile.vintage=membership.vintage and profile.user_id=membership.user_id
 where membership.community_id=p_community and membership.vintage=p_vintage
   and hive_private.vintage_profile_owner_active(membership.community_id,membership.vintage,membership.user_id)
 order by lower(coalesce(person.name,'')),membership.user_id;
end $$;
revoke all on function public.hive_vintage_member_directory(uuid,integer) from public,anon,authenticated;
grant execute on function public.hive_vintage_member_directory(uuid,integer) to authenticated;
