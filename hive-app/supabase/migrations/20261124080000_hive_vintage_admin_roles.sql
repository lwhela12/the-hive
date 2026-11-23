-- An administrator grant is specific to one actual annual membership.
-- No legacy role, person, or membership is copied by this migration.
create table public.hive_vintage_administrators (
  membership_id uuid primary key references public.hive_vintage_memberships(id) on delete cascade,
  granted_at timestamptz not null default now()
);
alter table public.hive_vintage_administrators enable row level security;
revoke all on public.hive_vintage_administrators from public,anon,authenticated,service_role;

create function public.hive_vintage_is_admin(p_community uuid,p_vintage integer)
returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null
   and hive_private.has_active_vintage(p_community,p_vintage)
   and exists (select 1 from public.hive_vintage_memberships membership
     join public.hive_vintage_administrators grant_row on grant_row.membership_id=membership.id
     where membership.community_id=p_community and membership.vintage=p_vintage
       and membership.user_id=auth.uid() and membership.state='active');
$$;
revoke all on function public.hive_vintage_is_admin(uuid,integer) from public,anon,authenticated;
grant execute on function public.hive_vintage_is_admin(uuid,integer) to authenticated;
