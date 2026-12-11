-- Per-HIVE returning-member consent: join with explicitly selected eligible
-- prior-vintage fields, join fresh, or decline while leaving 2026 untouched.
-- Never copies a profile, activates membership, or deletes 2026 data by default.

create table hive_private.hive_annual_invite_declines (
  invite_token uuid primary key references hive_private.hive_annual_invites(token),
  user_id uuid not null,
  community_id uuid not null,
  vintage integer not null check (vintage = 2027),
  declined_at timestamptz not null default now()
);
revoke all on hive_private.hive_annual_invite_declines from public, anon, authenticated, service_role;

create table hive_private.hive_annual_renewal_choices (
  invite_token uuid primary key references hive_private.hive_annual_invites(token),
  user_id uuid not null,
  community_id uuid not null,
  vintage integer not null check (vintage = 2027),
  mode text not null check (mode in ('fresh', 'carry_selected')),
  copied_fields text[] not null default '{}',
  decided_at timestamptz not null default now()
);
revoke all on hive_private.hive_annual_renewal_choices from public, anon, authenticated, service_role;

-- Read-only lookup of a caller's own prior-vintage eligible fields for one HIVE.
-- Reads 2026 hive_vintage_profiles first, then 2026 hive_cards / profiles when
-- the caller holds a 2026 membership in that HIVE. Never writes or copies.
create function hive_private.prior_vintage_eligible_fields(p_community uuid, p_user uuid, p_vintage integer)
returns table(
  is_returning boolean,
  prior_vintage integer,
  introduction text,
  focus text,
  help_needed text,
  ask_me_about text,
  birthday_month_day text
) language plpgsql stable security definer set search_path = '' as $$
declare
  prev_row public.hive_vintage_profiles%rowtype;
  has_legacy_membership boolean := false;
  card_bio text := '';
  card_focus text := '';
  card_help text := '';
  card_ask text := '';
  prof_bday text := '';
begin
  -- First check an explicit prior vintage profile row (e.g. 2026 -> 2027).
  select * into prev_row
  from public.hive_vintage_profiles vp
  where vp.community_id = p_community
    and vp.user_id = p_user
    and vp.vintage = p_vintage - 1;
  if found then
    return query select
      true,
      p_vintage - 1,
      coalesce(prev_row.introduction, ''),
      coalesce(prev_row.focus, ''),
      coalesce(prev_row.help_needed, ''),
      coalesce(prev_row.ask_me_about, ''),
      coalesce(prev_row.birthday_month_day, '');
    return;
  end if;

  -- Also check prior-vintage membership in hive_vintage_memberships (without profile row yet).
  if exists (
    select 1 from public.hive_vintage_memberships m
    where m.community_id = p_community and m.user_id = p_user and m.vintage = p_vintage - 1
  ) then
    return query select true, p_vintage - 1, ''::text, ''::text, ''::text, ''::text, ''::text;
    return;
  end if;

  -- Fallback: check live 2026 community_memberships if present in schema.
  if p_vintage = 2027 and to_regclass('public.community_memberships') is not null then
    execute 'select exists(select 1 from public.community_memberships where community_id = $1 and user_id = $2)'
      into has_legacy_membership using p_community, p_user;
    if has_legacy_membership then
      if to_regclass('public.hive_cards') is not null then
        execute 'select coalesce(bio, ''''), coalesce(ask_me_about, '''') from public.hive_cards where community_id = $1 and user_id = $2'
          into card_bio, card_ask using p_community, p_user;
      end if;
      if to_regclass('public.profiles') is not null then
        execute 'select coalesce(case when $2 = '''' then bio else $2 end, ''''), coalesce(birthday, '''') from public.profiles where id = $1'
          into card_bio, prof_bday using p_user, coalesce(card_bio, '');
        if prof_bday ~ '^\d{4}-\d{2}-\d{2}$' then
          prof_bday := substring(prof_bday from 6 for 5);
        elsif prof_bday !~ '^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$' then
          prof_bday := '';
        end if;
      end if;
      return query select
        true,
        2026,
        left(coalesce(card_bio, ''), 2000),
        left(coalesce(card_focus, ''), 2000),
        left(coalesce(card_help, ''), 2000),
        left(coalesce(card_ask, ''), 500),
        coalesce(prof_bday, '');
      return;
    end if;
  end if;

  return query select false, null::integer, ''::text, ''::text, ''::text, ''::text, ''::text;
end $$;
revoke all on function hive_private.prior_vintage_eligible_fields(uuid, uuid, integer) from public, anon, authenticated, service_role;

-- Preview eligible prior-vintage fields for a pending 2027 invitation.
-- Never writes or copies anything; fails closed if declined or unauthorized.
create function public.hive_annual_renewal_profile_preview(p_token uuid)
returns table(
  community_id uuid,
  is_returning boolean,
  prior_vintage integer,
  introduction text,
  focus text,
  help_needed text,
  ask_me_about text,
  birthday_month_day text
) language plpgsql stable security definer set search_path = '' as $$
declare
  invite hive_private.hive_annual_invites%rowtype;
  user_email text;
  prior record;
begin
  if auth.uid() is null or p_token is null then raise exception 'Invitation unavailable'; end if;
  if to_regprocedure('hive_private.hive_invitation_setup_ready()') is null then raise exception '2027 invitation setup incomplete'; end if;
  select lower(btrim(u.email)) into user_email from auth.users u where u.id = auth.uid() and u.email_confirmed_at is not null;
  select * into invite from hive_private.hive_annual_invites where token = p_token;
  if user_email is null or not found or invite.email <> user_email or invite.cancelled_at is not null or invite.vintage <> 2027
     or (invite.accepted_by is not null and invite.accepted_by <> auth.uid())
     or (invite.accepted_by is null and invite.expires_at <= now()) then
    raise exception 'Invitation unavailable';
  end if;
  if exists (select 1 from hive_private.hive_annual_invite_declines d where d.invite_token = p_token) then
    raise exception 'Invitation declined';
  end if;
  select * into prior from hive_private.prior_vintage_eligible_fields(invite.community_id, auth.uid(), invite.vintage);
  return query select
    invite.community_id,
    coalesce(prior.is_returning, false),
    prior.prior_vintage,
    coalesce(prior.introduction, ''),
    coalesce(prior.focus, ''),
    coalesce(prior.help_needed, ''),
    coalesce(prior.ask_me_about, ''),
    coalesce(prior.birthday_month_day, '');
end $$;
revoke all on function public.hive_annual_renewal_profile_preview(uuid) from public, anon, authenticated, service_role;
grant execute on function public.hive_annual_renewal_profile_preview(uuid) to authenticated;

-- Decline a 2027 invitation. Never activates 2027 access and leaves 2026 untouched.
create function public.hive_decline_annual_invite(p_token uuid)
returns table(community_id uuid, vintage integer, declined boolean)
language plpgsql security definer set search_path = '' as $$
declare
  invite hive_private.hive_annual_invites%rowtype;
  user_email text;
  existing hive_private.hive_annual_invite_declines%rowtype;
begin
  if auth.uid() is null or p_token is null then raise exception 'Invitation unavailable'; end if;
  if to_regprocedure('hive_private.hive_invitation_setup_ready()') is null then raise exception '2027 invitation setup incomplete'; end if;
  select lower(btrim(u.email)) into user_email from auth.users u where u.id = auth.uid() and u.email_confirmed_at is not null;
  if user_email is null then raise exception 'Verified email required'; end if;
  select * into invite from hive_private.hive_annual_invites where token = p_token for update;
  if not found or invite.cancelled_at is not null or invite.email <> user_email or invite.vintage <> 2027 then
    raise exception 'Invitation unavailable';
  end if;
  if invite.accepted_at is not null then raise exception 'Invitation already accepted'; end if;
  select * into existing from hive_private.hive_annual_invite_declines d where d.invite_token = p_token;
  if found then
    if existing.user_id <> auth.uid() then raise exception 'Invitation unavailable'; end if;
    return query select invite.community_id, invite.vintage, true;
    return;
  end if;
  if invite.expires_at <= now() then raise exception 'Invitation expired'; end if;
  insert into hive_private.hive_annual_invite_declines(invite_token, user_id, community_id, vintage)
  values (p_token, auth.uid(), invite.community_id, invite.vintage);
  return query select invite.community_id, invite.vintage, true;
end $$;
revoke all on function public.hive_decline_annual_invite(uuid) from public, anon, authenticated, service_role;
grant execute on function public.hive_decline_annual_invite(uuid) to authenticated;

-- Prevent declined invitations from ever accepting later.
create function hive_private.fence_declined_annual_invite()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.accepted_at is null and new.accepted_at is not null
     and exists (select 1 from hive_private.hive_annual_invite_declines d where d.invite_token = new.token) then
    raise exception 'Invitation was declined';
  end if;
  return new;
end $$;
revoke all on function hive_private.fence_declined_annual_invite() from public, anon, authenticated, service_role;
create trigger hive_fence_declined_annual_invite
  before update of accepted_at on hive_private.hive_annual_invites
  for each row execute function hive_private.fence_declined_annual_invite();

-- Accept a 2027 invitation with explicit profile choice ('fresh' or 'carry_selected').
-- Only explicitly selected allowlisted fields are copied from the caller's own prior
-- HIVE profile; unselected fields remain blank and prior vintage records are untouched.
create function public.hive_accept_annual_invite_with_choice(
  p_token uuid,
  p_creed_hash text,
  p_mode text,
  p_selected_fields text[] default '{}'
)
returns table(
  community_id uuid,
  vintage integer,
  access_starts timestamptz,
  preview boolean,
  mode text,
  copied_fields text[]
) language plpgsql security definer set search_path = '' as $$
declare
  allowed constant text[] := array['introduction', 'focus', 'help_needed', 'ask_me_about', 'birthday_month_day'];
  clean_fields text[] := '{}';
  field_name text;
  existing_choice hive_private.hive_annual_renewal_choices%rowtype;
  accepted record;
  prior record;
  v_intro text := '';
  v_focus text := '';
  v_help text := '';
  v_ask text := '';
  v_bday text := '';
begin
  if p_mode is null or p_mode not in ('fresh', 'carry_selected') then
    raise exception 'Invalid profile choice';
  end if;
  if exists (select 1 from hive_private.hive_annual_invite_declines d where d.invite_token = p_token) then
    raise exception 'Invitation was declined';
  end if;

  if p_selected_fields is not null then
    foreach field_name in array p_selected_fields loop
      if not (field_name = any(allowed)) then
        raise exception 'Ineligible profile field';
      end if;
      if not (field_name = any(clean_fields)) then
        clean_fields := array_append(clean_fields, field_name);
      end if;
    end loop;
  end if;

  if p_mode = 'fresh' and coalesce(array_length(clean_fields, 1), 0) > 0 then
    raise exception 'Fresh join cannot carry prior fields';
  end if;
  if p_mode = 'carry_selected' and coalesce(array_length(clean_fields, 1), 0) = 0 then
    raise exception 'Select at least one eligible field or choose Join fresh';
  end if;

  -- Check if already accepted with a recorded choice (idempotent retry).
  select * into existing_choice
  from hive_private.hive_annual_renewal_choices c
  where c.invite_token = p_token and c.user_id = auth.uid();
  if found then
    if existing_choice.mode <> p_mode or existing_choice.copied_fields <> clean_fields then
      raise exception 'Renewal choice already recorded';
    end if;
    select * into accepted from public.hive_accept_annual_invite(p_token, p_creed_hash);
    return query select accepted.community_id, accepted.vintage, accepted.access_starts, accepted.preview, existing_choice.mode, existing_choice.copied_fields;
    return;
  end if;

  -- Verify returning status before accepting when carry_selected is requested.
  select * into accepted from public.hive_accept_annual_invite(p_token, p_creed_hash);

  if p_mode = 'carry_selected' then
    select * into prior from hive_private.prior_vintage_eligible_fields(accepted.community_id, auth.uid(), accepted.vintage);
    if not coalesce(prior.is_returning, false) then
      raise exception 'No prior vintage profile available to carry forward';
    end if;
    if 'introduction' = any(clean_fields) then v_intro := coalesce(prior.introduction, ''); end if;
    if 'focus' = any(clean_fields) then v_focus := coalesce(prior.focus, ''); end if;
    if 'help_needed' = any(clean_fields) then v_help := coalesce(prior.help_needed, ''); end if;
    if 'ask_me_about' = any(clean_fields) then v_ask := coalesce(prior.ask_me_about, ''); end if;
    if 'birthday_month_day' = any(clean_fields) then v_bday := coalesce(prior.birthday_month_day, ''); end if;

    insert into public.hive_vintage_profiles(
      community_id, vintage, user_id, introduction, focus, help_needed, ask_me_about, share_scope, birthday_month_day
    )
    values (
      accepted.community_id, accepted.vintage, auth.uid(), v_intro, v_focus, v_help, v_ask, 'hive', v_bday
    )
    on conflict on constraint hive_vintage_profiles_pkey do update set
      introduction = case when 'introduction' = any(clean_fields) then excluded.introduction else public.hive_vintage_profiles.introduction end,
      focus = case when 'focus' = any(clean_fields) then excluded.focus else public.hive_vintage_profiles.focus end,
      help_needed = case when 'help_needed' = any(clean_fields) then excluded.help_needed else public.hive_vintage_profiles.help_needed end,
      ask_me_about = case when 'ask_me_about' = any(clean_fields) then excluded.ask_me_about else public.hive_vintage_profiles.ask_me_about end,
      birthday_month_day = case when 'birthday_month_day' = any(clean_fields) then excluded.birthday_month_day else public.hive_vintage_profiles.birthday_month_day end;
  end if;

  insert into hive_private.hive_annual_renewal_choices(invite_token, user_id, community_id, vintage, mode, copied_fields)
  values (p_token, auth.uid(), accepted.community_id, accepted.vintage, p_mode, clean_fields);

  return query select accepted.community_id, accepted.vintage, accepted.access_starts, accepted.preview, p_mode, clean_fields;
end $$;
revoke all on function public.hive_accept_annual_invite_with_choice(uuid, text, text, text[]) from public, anon, authenticated, service_role;
grant execute on function public.hive_accept_annual_invite_with_choice(uuid, text, text, text[]) to authenticated;
