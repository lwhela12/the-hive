-- A member writes one profile per HIVE and vintage. This does not alter the
-- existing 2026 profile or copy any personal details into a new year.
create table public.hive_vintage_profiles (
  community_id uuid not null,
  vintage integer not null,
  user_id uuid not null,
  introduction text not null default '' check (length(introduction)<=2000),
  focus text not null default '' check (length(focus)<=2000),
  help_needed text not null default '' check (length(help_needed)<=2000),
  ask_me_about text not null default '' check (length(ask_me_about)<=500),
  updated_at timestamptz not null default now(),
  primary key(community_id,vintage,user_id),
  foreign key (community_id,user_id,vintage) references public.hive_vintage_memberships(community_id,user_id,vintage)
);
alter table public.hive_vintage_profiles enable row level security;
revoke all on public.hive_vintage_profiles from public,anon,authenticated;
grant select,insert on public.hive_vintage_profiles to authenticated;
grant update (introduction,focus,help_needed,ask_me_about) on public.hive_vintage_profiles to authenticated;

-- Timestamp is server-owned; clients use it for optimistic edit checks.
create function hive_private.stamp_vintage_profile()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end $$;
revoke all on function hive_private.stamp_vintage_profile() from public,anon,authenticated;
create trigger hive_vintage_profile_stamp before insert or update on public.hive_vintage_profiles
  for each row execute function hive_private.stamp_vintage_profile();

-- The profile owner's access is checked as well as the viewer's. Preview grants
-- have the same time bounds as other 2027 resources.
create function hive_private.vintage_profile_owner_active(p_community uuid,p_vintage integer,p_owner uuid)
returns boolean language sql stable security definer set search_path = '' as $$
 select exists (select 1 from public.hive_vintage_memberships m
  where m.community_id=p_community and m.vintage=p_vintage and m.user_id=p_owner and m.state='active'
    and ((m.starts_at<=statement_timestamp() and statement_timestamp()<m.ends_at)
      or (statement_timestamp()<m.starts_at and exists (select 1 from public.hive_vintage_preview_grants g
        where g.community_id=m.community_id and g.user_id=m.user_id and g.vintage=m.vintage
        and g.starts_at<=statement_timestamp() and statement_timestamp()<g.expires_at))));
$$;
revoke all on function hive_private.vintage_profile_owner_active(uuid,integer,uuid) from public,anon,authenticated;
create function hive_private.can_read_vintage_profile(p_community uuid,p_vintage integer,p_owner uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select hive_private.vintage_profile_owner_active(p_community,p_vintage,p_owner)
    and (hive_private.has_active_vintage(p_community,p_vintage) or exists (
      select 1 from public.profiles profile
      join public.hive_vintage_board_groups g on g.vintage=p_vintage
      where profile.id=p_owner and profile.profile_scope='all_hives'
        and p_community in (g.legacy_community_id,g.tech_community_id)
        and (hive_private.has_active_vintage(g.legacy_community_id,p_vintage)
          or hive_private.has_active_vintage(g.tech_community_id,p_vintage))
    ));
$$;
create function hive_private.can_edit_vintage_profile(p_community uuid,p_vintage integer,p_owner uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_owner=auth.uid() and hive_private.has_active_vintage(p_community,p_vintage);
$$;
revoke all on function hive_private.can_read_vintage_profile(uuid,integer,uuid),hive_private.can_edit_vintage_profile(uuid,integer,uuid) from public,anon,authenticated;
grant execute on function hive_private.can_read_vintage_profile(uuid,integer,uuid),hive_private.can_edit_vintage_profile(uuid,integer,uuid) to authenticated;
create policy hive_vintage_profile_read on public.hive_vintage_profiles for select to authenticated
 using (hive_private.can_read_vintage_profile(community_id,vintage,user_id));
create policy hive_vintage_profile_insert on public.hive_vintage_profiles for insert to authenticated
 with check (hive_private.can_edit_vintage_profile(community_id,vintage,user_id));
create policy hive_vintage_profile_update on public.hive_vintage_profiles for update to authenticated
 using (hive_private.can_edit_vintage_profile(community_id,vintage,user_id))
 with check (hive_private.can_edit_vintage_profile(community_id,vintage,user_id));
