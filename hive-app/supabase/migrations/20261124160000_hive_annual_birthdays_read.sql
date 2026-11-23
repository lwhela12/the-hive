-- Optional month/day is visible only to current members of the same annual HIVE.
create function public.hive_vintage_birthdays(p_community uuid,p_vintage integer)
returns table(user_id uuid,birthday_month_day text)
language plpgsql stable security definer set search_path='' as $$
begin
 if not hive_private.has_active_vintage(p_community,p_vintage) then raise exception 'Annual membership required'; end if;
 return query select p.user_id,p.birthday_month_day from public.hive_vintage_profiles p
 where p.community_id=p_community and p.vintage=p_vintage and p.birthday_month_day<>''
 and hive_private.vintage_profile_owner_active(p.community_id,p.vintage,p.user_id);
end $$;
revoke all on function public.hive_vintage_birthdays(uuid,integer) from public,anon,authenticated;
grant execute on function public.hive_vintage_birthdays(uuid,integer) to authenticated;
