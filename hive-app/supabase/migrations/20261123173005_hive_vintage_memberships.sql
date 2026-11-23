-- Foundation only: not connected to 2026 predicates or any live board.
-- Membership grants are managed by a future audited admission flow.
create table public.hive_vintage_memberships (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id),
  user_id uuid not null references public.profiles(id),
  vintage integer not null check (vintage between 2026 and 9999),
  state text not null check (state in ('pending', 'active', 'revoked')),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  check (starts_at >= make_timestamptz(vintage, 1, 1, 0, 0, 0, 'America/Los_Angeles')
     and ends_at <= make_timestamptz(vintage + 1, 1, 1, 0, 0, 0, 'America/Los_Angeles')),
  unique (community_id, user_id, vintage)
);
create index hive_vintage_memberships_member_lookup
  on public.hive_vintage_memberships (user_id, community_id, vintage)
  where state = 'active';
alter table public.hive_vintage_memberships enable row level security;
revoke all on public.hive_vintage_memberships from public, anon, authenticated;
-- Deliberately no member-facing policy or grants until all access paths and
-- administration have been audited. Existing 2026 policies are unchanged.

-- A future 2027 policy can call this in an unexposed schema after its role
-- permissions are reviewed. It deliberately checks the caller, not a user ID
-- supplied by the client. Time is evaluated by the database on each request.
create schema if not exists hive_private;
revoke all on schema hive_private from public, anon, authenticated;
create function hive_private.has_active_vintage(p_community uuid, p_vintage integer)
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists (
    select 1 from public.hive_vintage_memberships membership
    where membership.user_id = auth.uid()
      and membership.community_id = p_community
      and membership.vintage = p_vintage
      and membership.state = 'active'
      and membership.starts_at <= statement_timestamp()
      and statement_timestamp() < membership.ends_at
  );
$$;
revoke all on function hive_private.has_active_vintage(uuid, integer) from public, anon, authenticated;
-- No execution grants until the consuming 2027 policies are installed together.

-- Explicit yearly configuration; no existing community is classified or
-- activated by this migration. A null cap permits Tech's rolling membership.
create table public.hive_vintage_config (
  community_id uuid not null references public.communities(id),
  vintage integer not null check (vintage between 2026 and 9999),
  lifetime_member_cap integer check (lifetime_member_cap > 0),
  primary key (community_id, vintage)
);
alter table public.hive_vintage_config enable row level security;
revoke all on public.hive_vintage_config from public, anon, authenticated;
alter table public.hive_vintage_memberships add column first_activated_at timestamptz;
alter table public.hive_vintage_memberships add constraint vintage_membership_config_fk
  foreign key (community_id, vintage) references public.hive_vintage_config(community_id, vintage);

-- Retain every activated seat for the vintage, including after revocation.
-- Lock the configuration row so concurrent admissions cannot exceed the cap.
create function hive_private.enforce_vintage_capacity()
returns trigger language plpgsql security definer set search_path = '' as $$
declare cap integer; used_seats integer;
begin
  if tg_op = 'DELETE' then
    raise exception 'Vintage memberships are retained for the annual record';
  end if;
  if tg_op = 'UPDATE' then
    if (new.community_id, new.vintage, new.user_id) is distinct from (old.community_id, old.vintage, old.user_id)
       or old.first_activated_at is not null and new.first_activated_at is distinct from old.first_activated_at then
      raise exception 'Vintage membership identity and seat history are immutable';
    end if;
  end if;
  if tg_op = 'INSERT' and new.first_activated_at is not null then
    raise exception 'Seat history cannot be supplied on a new membership';
  end if;
  if tg_op = 'UPDATE' and old.first_activated_at is null and new.first_activated_at is not null then
    raise exception 'Seat history is assigned by the system';
  end if;
  if new.state = 'active' and new.first_activated_at is null then
    select lifetime_member_cap into cap from public.hive_vintage_config
      where community_id = new.community_id and vintage = new.vintage for update;
    if not found then raise exception 'Vintage is not configured'; end if;
    select count(*) into used_seats from public.hive_vintage_memberships
      where community_id = new.community_id and vintage = new.vintage and first_activated_at is not null;
    if cap is not null and used_seats >= cap then raise exception 'Vintage membership capacity reached'; end if;
    new.first_activated_at := statement_timestamp();
  end if;
  return new;
end;
$$;
revoke all on function hive_private.enforce_vintage_capacity() from public, anon, authenticated;
create trigger hive_vintage_capacity_guard
  before insert or update or delete on public.hive_vintage_memberships
  for each row execute function hive_private.enforce_vintage_capacity();

-- Do not allow an administrator to lower a cap beneath seats already used.
-- The row update holds the same lock used by admission, serializing both paths.
create function hive_private.guard_vintage_capacity_config()
returns trigger language plpgsql security definer set search_path = '' as $$
declare used_seats bigint;
begin
  if (new.community_id, new.vintage) is distinct from (old.community_id, old.vintage) then
    raise exception 'Vintage configuration identity is immutable';
  end if;
  if new.lifetime_member_cap is not null then
    select count(*) into used_seats from public.hive_vintage_memberships
      where community_id = old.community_id and vintage = old.vintage and first_activated_at is not null;
    if new.lifetime_member_cap < used_seats then
      raise exception 'Vintage capacity cannot be lower than allocated seats';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function hive_private.guard_vintage_capacity_config() from public, anon, authenticated;
create trigger hive_vintage_capacity_config_guard
  before update on public.hive_vintage_config
  for each row execute function hive_private.guard_vintage_capacity_config();

-- Explicit, time-bounded prelaunch access for selected active members. Grants
-- are never client-managed and never extend access beyond the regular start.
create table public.hive_vintage_preview_grants (
  community_id uuid not null,
  user_id uuid not null,
  vintage integer not null,
  starts_at timestamptz not null,
  expires_at timestamptz not null,
  primary key (community_id,user_id,vintage),
  foreign key (community_id,user_id,vintage) references public.hive_vintage_memberships(community_id,user_id,vintage),
  check (expires_at > starts_at)
);
alter table public.hive_vintage_preview_grants enable row level security;
revoke all on public.hive_vintage_preview_grants from public,anon,authenticated;
create or replace function hive_private.has_active_vintage(p_community uuid, p_vintage integer)
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists (
    select 1 from public.hive_vintage_memberships membership
    where membership.user_id = auth.uid() and membership.community_id = p_community
      and membership.vintage = p_vintage and membership.state = 'active'
      and ((membership.starts_at <= statement_timestamp() and statement_timestamp() < membership.ends_at)
        or (statement_timestamp() < membership.starts_at and exists (
          select 1 from public.hive_vintage_preview_grants preview
          where preview.community_id = membership.community_id and preview.user_id = membership.user_id
            and preview.vintage = membership.vintage and preview.starts_at <= statement_timestamp()
            and statement_timestamp() < preview.expires_at
        )))
  );
$$;
revoke all on function hive_private.has_active_vintage(uuid,integer) from public,anon,authenticated;
