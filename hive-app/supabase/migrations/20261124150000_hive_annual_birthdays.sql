-- A birthday is optional and does not require a birth year.
alter table public.hive_vintage_profiles add column birthday_month_day text not null default ''
 check (birthday_month_day = '' or birthday_month_day ~ '^(0[13578]|1[02])-(0[1-9]|[12][0-9]|3[01])$|^(0[469]|11)-(0[1-9]|[12][0-9]|30)$|^02-(0[1-9]|1[0-9]|2[0-9])$');
grant update (birthday_month_day) on public.hive_vintage_profiles to authenticated;
