-- 2027 member SMS enrollment, explicit opt-in consent, and Twilio delivery/webhook RPCs.
-- Stays inactive until Twilio secrets and worker/webhook flags are separately enabled.

create table public.hive_member_sms_enrollments (
  user_id uuid primary key references auth.users(id) on delete cascade,
  phone_e164 text not null check (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  consent_granted_at timestamptz not null,
  consent_version text not null default '2027-v1' check (length(btrim(consent_version)) between 1 and 40),
  verified_at timestamptz,
  opted_out_at timestamptz,
  opt_out_source text check (opt_out_source is null or opt_out_source in ('member_in_app', 'twilio_stop', 'admin')),
  updated_at timestamptz not null default now()
);

create index hive_member_sms_enrollments_phone_idx
  on public.hive_member_sms_enrollments (phone_e164);

alter table public.hive_member_sms_enrollments enable row level security;
revoke all on public.hive_member_sms_enrollments from public, anon, authenticated;
grant select on public.hive_member_sms_enrollments to authenticated;

create policy hive_member_sms_enrollments_read_own
  on public.hive_member_sms_enrollments
  for select
  to authenticated
  using (auth.uid() = user_id);

-- Signed-in member reads their own SMS enrollment status.
create function public.hive_get_my_sms_enrollment()
returns table(
  phone_e164 text,
  consent_granted_at timestamptz,
  consent_version text,
  verified_at timestamptz,
  opted_out_at timestamptz,
  opt_out_source text,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    e.phone_e164,
    e.consent_granted_at,
    e.consent_version,
    e.verified_at,
    e.opted_out_at,
    e.opt_out_source,
    e.updated_at
  from public.hive_member_sms_enrollments e
  where e.user_id = auth.uid();
$$;
revoke all on function public.hive_get_my_sms_enrollment() from public, anon, authenticated;
grant execute on function public.hive_get_my_sms_enrollment() to authenticated;

-- Signed-in member saves their mobile number and explicit SMS opt-in consent.
-- Changing the phone number always clears verified_at until re-verified.
create function public.hive_save_sms_enrollment(
  p_phone_e164 text,
  p_consent_accepted boolean,
  p_consent_version text default '2027-v1'
)
returns table(
  phone_e164 text,
  consent_granted_at timestamptz,
  consent_version text,
  verified_at timestamptz,
  opted_out_at timestamptz,
  opt_out_source text,
  updated_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_phone text := btrim(coalesce(p_phone_e164, ''));
  v_version text := btrim(coalesce(p_consent_version, '2027-v1'));
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;
  if p_consent_accepted is distinct from true then
    raise exception 'Explicit SMS consent is required';
  end if;
  if v_phone !~ '^\+[1-9][0-9]{7,14}$' then
    raise exception 'Valid E.164 mobile number required (for example +17025550199)';
  end if;
  if length(v_version) not between 1 and 40 then
    raise exception 'Invalid consent version';
  end if;

  insert into public.hive_member_sms_enrollments as e (
    user_id,
    phone_e164,
    consent_granted_at,
    consent_version,
    verified_at,
    opted_out_at,
    opt_out_source,
    updated_at
  )
  values (
    v_uid,
    v_phone,
    clock_timestamp(),
    v_version,
    null,
    null,
    null,
    clock_timestamp()
  )
  on conflict (user_id) do update set
    phone_e164 = excluded.phone_e164,
    consent_granted_at = clock_timestamp(),
    consent_version = excluded.consent_version,
    verified_at = case
      when e.phone_e164 = excluded.phone_e164 then e.verified_at
      else null
    end,
    opted_out_at = null,
    opt_out_source = null,
    updated_at = clock_timestamp();

  return query
    select
      e.phone_e164,
      e.consent_granted_at,
      e.consent_version,
      e.verified_at,
      e.opted_out_at,
      e.opt_out_source,
      e.updated_at
    from public.hive_member_sms_enrollments e
    where e.user_id = v_uid;
end;
$$;
revoke all on function public.hive_save_sms_enrollment(text, boolean, text) from public, anon, authenticated;
grant execute on function public.hive_save_sms_enrollment(text, boolean, text) to authenticated;

-- Signed-in member immediately revokes SMS consent in-app and disables all 2027 SMS toggles.
create function public.hive_revoke_sms_enrollment()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  update public.hive_member_sms_enrollments
  set
    opted_out_at = clock_timestamp(),
    opt_out_source = 'member_in_app',
    updated_at = clock_timestamp()
  where user_id = v_uid;

  update public.hive_vintage_notification_preferences
  set sms_enabled = false
  where user_id = v_uid
    and vintage = 2027
    and sms_enabled = true;

  return true;
end;
$$;
revoke all on function public.hive_revoke_sms_enrollment() from public, anon, authenticated;
grant execute on function public.hive_revoke_sms_enrollment() to authenticated;

-- Trusted server-only routine to mark a member's phone verified after OTP confirmation.
create function public.hive_mark_sms_enrollment_verified(p_user uuid, p_phone_e164 text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if p_user is null or p_phone_e164 is null then
    return false;
  end if;
  update public.hive_member_sms_enrollments
  set
    verified_at = clock_timestamp(),
    updated_at = clock_timestamp()
  where user_id = p_user
    and phone_e164 = btrim(p_phone_e164)
    and opted_out_at is null;
  get diagnostics v_count = row_count;
  return v_count = 1;
end;
$$;
revoke all on function public.hive_mark_sms_enrollment_verified(uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.hive_mark_sms_enrollment_verified(uuid, text) to service_role;

-- Trusted server-only contact resolver for the Twilio SMS delivery worker.
-- Returns a usable contact ONLY when phone is verified, consented, and not opted out.
create function public.hive_resolve_verified_sms_contact(p_user uuid)
returns table(phone_e164 text, verified boolean, sms_consent boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select
    e.phone_e164,
    (e.verified_at is not null) as verified,
    (e.consent_granted_at is not null and e.opted_out_at is null) as sms_consent
  from public.hive_member_sms_enrollments e
  where e.user_id = p_user;
$$;
revoke all on function public.hive_resolve_verified_sms_contact(uuid) from public, anon, authenticated, service_role;
grant execute on function public.hive_resolve_verified_sms_contact(uuid) to service_role;

-- Claim a bounded batch of queued SMS notices for the Twilio worker.
create function public.hive_claim_board_sms_batch(p_lease uuid, p_limit integer default 25)
returns table(notice_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
declare
  candidate_id uuid;
  claimed integer := 0;
begin
  if p_lease is null or p_limit is null or p_limit < 1 or p_limit > 100 then
    raise exception 'Invalid batch';
  end if;
  if not exists (select 1 from hive_private.hive_board_notice_delivery_policy where singleton) then
    return;
  end if;
  for candidate_id in
    select q.id
    from hive_private.hive_board_notice_outbox q
    where q.channel = 'sms'
      and (
        q.delivery_state = 'queued'
        or (q.delivery_state = 'leased' and q.lease_until <= statement_timestamp())
      )
    order by q.created_at, q.id
    limit greatest(25, p_limit)
    for update skip locked
  loop
    if public.hive_claim_board_notice(candidate_id, p_lease) = 'acquired' then
      notice_id := candidate_id;
      return next;
      claimed := claimed + 1;
      if claimed >= p_limit then
        exit;
      end if;
    end if;
  end loop;
end;
$$;
revoke all on function public.hive_claim_board_sms_batch(uuid, integer) from public, anon, authenticated, service_role;
grant execute on function public.hive_claim_board_sms_batch(uuid, integer) to service_role;

-- Record a verified Twilio MessageSid receipt from a signed StatusCallback webhook.
create function public.hive_record_verified_board_sms_sent(p_id uuid, p_message_sid text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  row_data hive_private.hive_board_notice_outbox%rowtype;
  v_sid text := btrim(coalesce(p_message_sid, ''));
begin
  if p_id is null or v_sid !~ '^SM[0-9a-fA-F]{32}$' then
    raise exception 'Notice and valid Twilio MessageSid required';
  end if;
  select * into row_data from hive_private.hive_board_notice_outbox where id = p_id for update;
  if not found then
    return 'missing';
  end if;
  if row_data.channel <> 'sms' then
    return 'wrong_channel';
  end if;
  if row_data.delivery_state = 'accepted' then
    if row_data.provider_receipt = v_sid then
      return 'accepted';
    end if;
    return 'receipt_conflict';
  end if;
  if row_data.delivery_state not in ('sending', 'uncertain') then
    return 'not_sending';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('hive-twilio-receipt:' || v_sid, 0));
  if exists (
    select 1
    from hive_private.hive_board_notice_outbox q
    where q.id <> p_id
      and q.channel = 'sms'
      and q.delivery_state = 'accepted'
      and q.provider_receipt = v_sid
  ) then
    return 'receipt_conflict';
  end if;
  update hive_private.hive_board_notice_outbox
  set
    delivery_state = 'accepted',
    provider_receipt = v_sid,
    accepted_at = clock_timestamp()
  where id = p_id;
  return 'accepted';
end;
$$;
revoke all on function public.hive_record_verified_board_sms_sent(uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.hive_record_verified_board_sms_sent(uuid, text) to service_role;

-- Handle verified Twilio inbound STOP / START keywords.
-- STOP immediately sets opted_out_at and disables all 2027 sms_enabled preferences
-- so sms_revision bumps and any pending SMS notices cancel automatically.
create function public.hive_record_inbound_sms_keyword(p_phone_e164 text, p_keyword text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_phone text := btrim(coalesce(p_phone_e164, ''));
  v_word text := upper(btrim(coalesce(p_keyword, '')));
  v_affected integer := 0;
begin
  if v_phone !~ '^\+[1-9][0-9]{7,14}$' then
    return 'invalid_phone';
  end if;

  if v_word in ('STOP', 'STOPALL', 'UNSUBSCRIBE', 'CANCEL', 'END', 'QUIT') then
    update public.hive_member_sms_enrollments
    set
      opted_out_at = clock_timestamp(),
      opt_out_source = 'twilio_stop',
      updated_at = clock_timestamp()
    where phone_e164 = v_phone;
    get diagnostics v_affected = row_count;

    update public.hive_vintage_notification_preferences p
    set sms_enabled = false
    from public.hive_member_sms_enrollments e
    where e.phone_e164 = v_phone
      and p.user_id = e.user_id
      and p.vintage = 2027
      and p.sms_enabled = true;

    return case when v_affected > 0 then 'opted_out' else 'unknown_number' end;
  end if;

  if v_word in ('START', 'YES', 'UNSTOP') then
    update public.hive_member_sms_enrollments
    set
      opted_out_at = null,
      opt_out_source = null,
      consent_granted_at = clock_timestamp(),
      updated_at = clock_timestamp()
    where phone_e164 = v_phone
      and verified_at is not null;
    get diagnostics v_affected = row_count;
    return case when v_affected > 0 then 'resumed' else 'unknown_number' end;
  end if;

  return 'ignored';
end;
$$;
revoke all on function public.hive_record_inbound_sms_keyword(text, text) from public, anon, authenticated, service_role;
grant execute on function public.hive_record_inbound_sms_keyword(text, text) to service_role;
