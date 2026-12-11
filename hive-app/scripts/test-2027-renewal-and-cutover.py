import pathlib, subprocess, tempfile

pg_bin = pathlib.Path(subprocess.run(['pg_config', '--bindir'], capture_output=True, text=True, check=True).stdout.strip())
root = pathlib.Path(tempfile.mkdtemp(prefix='hive-renewal-'))
sock = root / 's'
sock.mkdir()
data = root / 'd'
migrations = pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations'

def run(cmd, **kw):
    return subprocess.run([str(x) for x in cmd], check=True, **kw)

run([pg_bin / 'initdb', '-D', data, '-A', 'trust', '--no-locale'], stdout=subprocess.DEVNULL)
run([pg_bin / 'pg_ctl', '-D', data, '-l', root / 'log', '-o', f"-c listen_addresses='' -k {sock}", '-w', 'start'], stdout=subprocess.DEVNULL)

try:
    psql = [str(pg_bin / 'psql'), '-X', '-q', '-h', str(sock), '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-At']
    def query(sql):
        r = subprocess.run(psql + ['-c', sql], capture_output=True, text=True)
        if r.returncode != 0:
            raise RuntimeError(f"SQL failed: {r.stderr.strip()}\nSQL: {sql}")
        return r.stdout.strip()
    def fail(sql, label):
        r = subprocess.run(psql + ['-c', sql], capture_output=True, text=True)
        assert r.returncode != 0, f"Expected failure for {label}, got: {r.stdout}"

    # Base schema matching 2026 + 2027 prerequisites
    query("""
      create role anon; create role authenticated; create role service_role;
      create schema auth;
      create table auth.users(id uuid primary key, email text, email_confirmed_at timestamptz);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      grant usage on schema auth to authenticated;
      grant execute on function auth.uid() to authenticated;
      create table public.communities(id uuid primary key, name text, slug text);
      create table public.profiles(id uuid primary key, name text, bio text default '', birthday text default '', avatar_url text, profile_scope text default 'hive');
      create table public.community_memberships(community_id uuid not null, user_id uuid not null, role text default 'member', primary key(community_id, user_id));
      create table public.hive_cards(community_id uuid not null, user_id uuid not null, bio text default '', ask_me_about text default '', primary key(community_id, user_id));
      create function public.hive_creed() returns text language sql stable as $$select 'HIVE Creed 2027\n- Show up with care'$$;
    """)

    for mig in [
        '20261123173005_hive_vintage_memberships.sql',
        '20261123180000_hive_2027_shared_boards.sql',
        '20261123200000_hive_vintage_provision.sql',
        '20261124000000_hive_vintage_profiles.sql',
        '20261124080000_hive_vintage_admin_roles.sql',
        '20261124100000_hive_annual_profile_visibility.sql',
        '20261124150000_hive_annual_birthdays.sql',
        '20261125040000_hive_annual_invitations.sql',
        '20261125180000_hive_annual_creed_gate.sql',
        '20261125190000_hive_annual_interest_intake.sql',
        '20261125200000_hive_new_interest_decisions.sql',
        '20261128000000_hive_annual_renewal_consent.sql',
    ]:
        run(psql + ['-f', migrations / mig], stdout=subprocess.DEVNULL)

    # Seed Legacy & Tech communities, 2026 + 2027 configs, and 6 synthetic personas:
    # u_admin (admin in both), u_return (returning Legacy), u_decline (returning Legacy who declines),
    # u_new (brand new Tech), u_dual (returning both Legacy & Tech), u_2026only (stays 2026 only), u_late (late applicant)
    LEGACY = '11111111-1111-4111-8111-111111111111'
    TECH   = '22222222-2222-4222-8222-222222222222'
    U_ADMIN    = '00000000-0000-4000-8000-000000000001'
    U_RETURN   = '00000000-0000-4000-8000-000000000002'
    U_DECLINE  = '00000000-0000-4000-8000-000000000003'
    U_NEW      = '00000000-0000-4000-8000-000000000004'
    U_DUAL     = '00000000-0000-4000-8000-000000000005'
    U_2026ONLY = '00000000-0000-4000-8000-000000000006'
    U_LATE     = '00000000-0000-4000-8000-000000000007'

    query(f"""
      insert into public.communities(id, name, slug) values
        ('{LEGACY}', 'Legacy HIVE', 'default'),
        ('{TECH}', 'Tech HIVE', 'tech');
      insert into auth.users(id, email, email_confirmed_at) values
        ('{U_ADMIN}', 'admin@example.invalid', now()),
        ('{U_RETURN}', 'returning@example.invalid', now()),
        ('{U_DECLINE}', 'decline@example.invalid', now()),
        ('{U_NEW}', 'new@example.invalid', now()),
        ('{U_DUAL}', 'dual@example.invalid', now()),
        ('{U_2026ONLY}', 'stay2026@example.invalid', now()),
        ('{U_LATE}', 'late@example.invalid', now());
      insert into public.profiles(id, name, bio, birthday) values
        ('{U_ADMIN}', 'Admin Bee', '', ''),
        ('{U_RETURN}', 'Maya Returning', '2026 bio', '1990-04-12'),
        ('{U_DECLINE}', 'Sam Declining', 'Keep in 2026', '1988-09-05'),
        ('{U_NEW}', 'Devon New', '', ''),
        ('{U_DUAL}', 'Jordan Dual', 'Dual 2026 bio', '1992-11-20'),
        ('{U_2026ONLY}', 'Alex 2026Only', 'Only 2026', '1985-03-01'),
        ('{U_LATE}', 'Taylor Late', '', '');
      -- 2026 memberships & profiles
      insert into public.hive_vintage_config(community_id, vintage, lifetime_member_cap) values
        ('{LEGACY}', 2026, 20),
        ('{TECH}', 2026, null);
      select hive_private.provision_2027_shared_boards('{LEGACY}', '{TECH}', '{U_ADMIN}');
      insert into public.hive_vintage_memberships(community_id, user_id, vintage, state, starts_at, ends_at) values
        ('{LEGACY}', '{U_RETURN}', 2026, 'active', '2026-01-01 08:00:00+00', '2027-01-01 08:00:00+00'),
        ('{LEGACY}', '{U_DECLINE}', 2026, 'active', '2026-01-01 08:00:00+00', '2027-01-01 08:00:00+00'),
        ('{LEGACY}', '{U_DUAL}', 2026, 'active', '2026-01-01 08:00:00+00', '2027-01-01 08:00:00+00'),
        ('{TECH}', '{U_DUAL}', 2026, 'active', '2026-01-01 08:00:00+00', '2027-01-01 08:00:00+00'),
        ('{LEGACY}', '{U_2026ONLY}', 2026, 'active', '2026-01-01 08:00:00+00', '2027-01-01 08:00:00+00');
      insert into public.hive_vintage_profiles(community_id, vintage, user_id, introduction, focus, help_needed, ask_me_about, share_scope, birthday_month_day) values
        ('{LEGACY}', 2026, '{U_RETURN}', 'Legacy 2026 intro', 'Legacy 2026 focus', 'Legacy 2026 help', 'Gardening', 'hive', '04-12'),
        ('{LEGACY}', 2026, '{U_DECLINE}', 'Stay in 2026 intro', 'Stay in 2026 focus', '', 'Books', 'hive', '09-05'),
        ('{LEGACY}', 2026, '{U_DUAL}', 'Dual Legacy 2026 intro', 'Dual Legacy focus', '', 'Hosting', 'hive', '11-20'),
        ('{TECH}', 2026, '{U_DUAL}', 'Dual Tech 2026 intro', 'Dual Tech focus', '', 'Systems', 'hive', '11-20'),
        ('{LEGACY}', 2026, '{U_2026ONLY}', '2026 only intro', '2026 only focus', '', '', 'hive', '03-01');
      -- Admin setup for 2027 (with preview grant so admin is active during Nov/Dec 2026 rehearsal)
      insert into public.hive_vintage_memberships(community_id, user_id, vintage, state, starts_at, ends_at) values
        ('{LEGACY}', '{U_ADMIN}', 2027, 'active', '2027-01-01 08:00:00+00', '2028-01-01 08:00:00+00'),
        ('{TECH}', '{U_ADMIN}', 2027, 'active', '2027-01-01 08:00:00+00', '2028-01-01 08:00:00+00');
      insert into public.hive_vintage_preview_grants(community_id, user_id, vintage, starts_at, expires_at) values
        ('{LEGACY}', '{U_ADMIN}', 2027, now() - interval '1 day', '2027-01-01 08:00:00+00'),
        ('{TECH}', '{U_ADMIN}', 2027, now() - interval '1 day', '2027-01-01 08:00:00+00');
      insert into public.hive_vintage_administrators(membership_id)
        select id from public.hive_vintage_memberships where user_id = '{U_ADMIN}' and vintage = 2027;
    """)

    def as_user(uid, sql):
        return query(f"begin; set local role authenticated; select set_config('request.jwt.claim.sub', '{uid}', true); {sql}; commit;")

    # Admin creates separate invitations (no messages sent, no profiles copied!)
    tok_return = as_user(U_ADMIN, f"select public.hive_create_annual_invite('{LEGACY}', 2027, gen_random_uuid(), 'returning@example.invalid', now() + interval '30 days', true)").splitlines()[-1]
    tok_decline = as_user(U_ADMIN, f"select public.hive_create_annual_invite('{LEGACY}', 2027, gen_random_uuid(), 'decline@example.invalid', now() + interval '30 days', false)").splitlines()[-1]
    tok_new = as_user(U_ADMIN, f"select public.hive_create_annual_invite('{TECH}', 2027, gen_random_uuid(), 'new@example.invalid', now() + interval '30 days', true)").splitlines()[-1]
    tok_dual_legacy = as_user(U_ADMIN, f"select public.hive_create_annual_invite('{LEGACY}', 2027, gen_random_uuid(), 'dual@example.invalid', now() + interval '30 days', true)").splitlines()[-1]
    tok_dual_tech = as_user(U_ADMIN, f"select public.hive_create_annual_invite('{TECH}', 2027, gen_random_uuid(), 'dual@example.invalid', now() + interval '30 days', true)").splitlines()[-1]

    # Verify ZERO 2027 profiles or memberships were created by inviting
    assert query("select count(*) from public.hive_vintage_profiles where vintage = 2027") == '0'
    assert query(f"select count(*) from public.hive_vintage_memberships where vintage = 2027 and user_id <> '{U_ADMIN}'") == '0'

    # 1. Returning member previews 2026 fields, selects ONLY introduction + birthday_month_day
    creed_hash = as_user(U_RETURN, f"select creed_hash from public.hive_annual_invitation_creed('{tok_return}')").splitlines()[-1]
    prev = as_user(U_RETURN, f"select is_returning || '|' || introduction || '|' || ask_me_about from public.hive_annual_renewal_profile_preview('{tok_return}')").splitlines()[-1]
    assert prev == 'true|Legacy 2026 intro|Gardening', f"Unexpected preview: {prev}"

    # Reject invalid field name
    fail(f"begin; set local role authenticated; select set_config('request.jwt.claim.sub', '{U_RETURN}', true); select * from public.hive_accept_annual_invite_with_choice('{tok_return}', '{creed_hash}', 'carry_selected', array['is_owner']); commit;", "ineligible field")

    # Accept with ONLY introduction & birthday_month_day
    res = as_user(U_RETURN, f"select mode || '|' || array_to_string(copied_fields, ',') from public.hive_accept_annual_invite_with_choice('{tok_return}', '{creed_hash}', 'carry_selected', array['introduction', 'birthday_month_day'])").splitlines()[-1]
    assert res == 'carry_selected|introduction,birthday_month_day', f"Unexpected accept result: {res}"
    # Verify idempotent retry with same choice succeeds
    res_retry = as_user(U_RETURN, f"select mode from public.hive_accept_annual_invite_with_choice('{tok_return}', '{creed_hash}', 'carry_selected', array['introduction', 'birthday_month_day'])").splitlines()[-1]
    assert res_retry == 'carry_selected'
    # Verify ONLY selected fields copied; unselected focus/help/ask_me_about are blank; 2026 untouched
    p2027 = query(f"select introduction || '|' || focus || '|' || ask_me_about || '|' || birthday_month_day from public.hive_vintage_profiles where community_id='{LEGACY}' and vintage=2027 and user_id='{U_RETURN}'")
    assert p2027 == 'Legacy 2026 intro|||04-12', f"Unexpected 2027 profile: {p2027}"
    p2026 = query(f"select introduction || '|' || focus || '|' || ask_me_about from public.hive_vintage_profiles where community_id='{LEGACY}' and vintage=2026 and user_id='{U_RETURN}'")
    assert p2026 == 'Legacy 2026 intro|Legacy 2026 focus|Gardening'
    print('PASS: returning member carries forward ONLY explicitly selected eligible fields; unselected stay blank and 2026 stays intact.')

    # 2. Declining returning member leaves 2026 untouched and creates NO 2027 membership
    decl = as_user(U_DECLINE, f"select declined from public.hive_decline_annual_invite('{tok_decline}')").splitlines()[-1]
    assert decl == 't'
    assert query(f"select count(*) from public.hive_vintage_memberships where vintage=2027 and user_id='{U_DECLINE}'") == '0'
    assert query(f"select introduction from public.hive_vintage_profiles where vintage=2026 and user_id='{U_DECLINE}'") == 'Stay in 2026 intro'
    # Declined invite cannot later accept
    fail(f"begin; set local role authenticated; select set_config('request.jwt.claim.sub', '{U_DECLINE}', true); select * from public.hive_accept_annual_invite_with_choice('{tok_decline}', '{creed_hash}', 'fresh', array[]::text[]); commit;", "accept declined invite")
    print('PASS: declining returning member creates zero 2027 membership, blocks later acceptance, and preserves 2026 untouched.')

    # 3. New member sees is_returning=false, cannot carry_selected, joins fresh cleanly
    new_prev = as_user(U_NEW, f"select is_returning from public.hive_annual_renewal_profile_preview('{tok_new}')").splitlines()[-1]
    assert new_prev == 'f'
    new_hash = as_user(U_NEW, f"select creed_hash from public.hive_annual_invitation_creed('{tok_new}')").splitlines()[-1]
    fail(f"begin; set local role authenticated; select set_config('request.jwt.claim.sub', '{U_NEW}', true); select * from public.hive_accept_annual_invite_with_choice('{tok_new}', '{new_hash}', 'carry_selected', array['introduction']); commit;", "new member carry_selected")
    new_res = as_user(U_NEW, f"select mode from public.hive_accept_annual_invite_with_choice('{tok_new}', '{new_hash}', 'fresh', array[]::text[])").splitlines()[-1]
    assert new_res == 'fresh'
    assert query(f"select count(*) from public.hive_vintage_profiles where vintage=2027 and user_id='{U_NEW}'") == '0'
    print('PASS: new member joins fresh with zero copied profile data and cannot invoke carry_selected.')

    # 4. Dual member chooses independently per HIVE: carry_selected in Legacy, fresh in Tech
    dl_hash = as_user(U_DUAL, f"select creed_hash from public.hive_annual_invitation_creed('{tok_dual_legacy}')").splitlines()[-1]
    dt_hash = as_user(U_DUAL, f"select creed_hash from public.hive_annual_invitation_creed('{tok_dual_tech}')").splitlines()[-1]
    as_user(U_DUAL, f"select * from public.hive_accept_annual_invite_with_choice('{tok_dual_legacy}', '{dl_hash}', 'carry_selected', array['ask_me_about'])")
    as_user(U_DUAL, f"select * from public.hive_accept_annual_invite_with_choice('{tok_dual_tech}', '{dt_hash}', 'fresh', array[]::text[])")
    assert query(f"select ask_me_about || '|' || introduction from public.hive_vintage_profiles where community_id='{LEGACY}' and vintage=2027 and user_id='{U_DUAL}'") == 'Hosting|'
    assert query(f"select count(*) from public.hive_vintage_profiles where community_id='{TECH}' and vintage=2027 and user_id='{U_DUAL}'") == '0'
    print('PASS: dual member makes independent per-HIVE renewal choices (carry_selected in Legacy, fresh in Tech).')

    # 5. 2026-only member has zero 2027 access while 2026 remains intact
    assert query(f"select count(*) from public.hive_vintage_memberships where vintage=2027 and user_id='{U_2026ONLY}'") == '0'
    assert query(f"select introduction from public.hive_vintage_profiles where vintage=2026 and user_id='{U_2026ONLY}'") == '2026 only intro'
    print('PASS: 2026-only member retains 2026 intact with zero 2027 access.')

    # 6. Late member: Legacy cutoff at Dec 31 Pacific vs Tech rolling intake throughout 2027
    assert query("select hive_private.hive_2027_interest_open('legacy', '2026-12-31 23:59:59 America/Los_Angeles')") == 't'
    assert query("select hive_private.hive_2027_interest_open('legacy', '2027-01-01 00:00:00 America/Los_Angeles')") == 'f'
    assert query("select hive_private.hive_2027_interest_open('tech', '2027-06-15 12:00:00 America/Los_Angeles')") == 't'
    assert query("select hive_private.hive_2027_interest_open('tech', '2028-01-01 00:00:00 America/Los_Angeles')") == 'f'
    print('PASS: Legacy closes strictly at Jan 1 00:00 Pacific while Tech stays rolling through 2027.')
finally:
    subprocess.run([str(pg_bin / 'pg_ctl'), '-D', str(data), '-m', 'immediate', 'stop'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
