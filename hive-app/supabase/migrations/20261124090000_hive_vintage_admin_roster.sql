-- Lists one explicitly selected vintage; only its active annual admins may read.
create function public.hive_vintage_admin_roster(p_community uuid,p_vintage integer)
returns table(user_id uuid,display_name text,membership_state text,role text)
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.hive_vintage_is_admin(p_community,p_vintage) then raise exception 'Annual administrator access required'; end if;
 return query select membership.user_id,coalesce(nullif(btrim(profile.name),''),'Member'),membership.state,
  case when grant_row.membership_id is not null then 'admin' else 'member' end
 from public.hive_vintage_memberships membership
 join public.profiles profile on profile.id=membership.user_id
 left join public.hive_vintage_administrators grant_row on grant_row.membership_id=membership.id
 where membership.community_id=p_community and membership.vintage=p_vintage
 order by lower(coalesce(profile.name,'')),membership.user_id;
end $$;
revoke all on function public.hive_vintage_admin_roster(uuid,integer) from public,anon,authenticated;
grant execute on function public.hive_vintage_admin_roster(uuid,integer) to authenticated;
