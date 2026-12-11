import pathlib, subprocess, tempfile, shutil

pg_bin = pathlib.Path(subprocess.run(['pg_config', '--bindir'], capture_output=True, text=True, check=True).stdout.strip())
root = pathlib.Path(tempfile.mkdtemp(prefix='hive-sms-db-'))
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

    query("""
      create role anon; create role authenticated; create role service_role;
      create schema auth;
      create table auth.users(id uuid primary key, email text, email_confirmed_at timestamptz);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      grant usage on schema auth to authenticated;
      grant execute on function auth.uid() to authenticated;
      create table public.communities(id uuid primary key);
      create table public.profiles(id uuid primary key, name text, avatar_url text, profile_scope text default 'hive');
    """)

    for mig in [
        '20261123173005_hive_vintage_memberships.sql',
        '20261123180000_hive_2027_shared_boards.sql',
        '20261123200000_hive_vintage_provision.sql',
        '20261124000000_hive_vintage_profiles.sql',
        '20261124010000_hive_vintage_notification_preferences.sql',
        '20261125000000_hive_annual_notification_settings.sql',
        '20261125110000_hive_notification_eligibility.sql',
        '20261125120000_hive_board_notice_outbox.sql',
        '20261125130000_hive_board_notice_fanout.sql',
        '20261125140000_hive_board_notice_producer.sql',
        '20261125150000_hive_notice_delivery_fence.sql',
        '20261129000000_hive_annual_sms_twilio.sql',
    ]:
        run(psql + ['-f', migrations / mig], stdout=subprocess.DEVNULL)

    LEGACY = '11111111-1111-4111-8111-111111111111'
    TECH   = '22222222-2222-4222-8222-222222222222'
    LAURA  = '00000000-0000-4000-8000-000000000016'
    DEVON  = '00000000-0000-4000-8000-000000000013'

    query(f"""
      insert into public.communities(id) values ('{LEGACY}'), ('{TECH}');
      insert into auth.users(id, email, email_confirmed_at) values
        ('{LAURA}', 'laura@example.invalid', now()),
        ('{DEVON}', 'devon@example.invalid', now());
      insert into public.profiles(id, name) values
        ('{LAURA}', 'Laura'),
        ('{DEVON}', 'Devon');
      select hive_private.provision_2027_shared_boards('{LEGACY}', '{TECH}', '{LAURA}');
      insert into public.hive_vintage_memberships(community_id, user_id, vintage, state, starts_at, ends_at) values
        ('{TECH}', '{LAURA}', 2027, 'active', '2027-01-01 08:00:00+00', '2028-01-01 08:00:00+00'),
        ('{TECH}', '{DEVON}', 2027, 'active', '2027-01-01 08:00:00+00', '2028-01-01 08:00:00+00');
      insert into public.hive_vintage_preview_grants(community_id, user_id, vintage, starts_at, expires_at) values
        ('{TECH}', '{LAURA}', 2027, now() - interval '1 day', '2027-01-01 08:00:00+00'),
        ('{TECH}', '{DEVON}', 2027, now() - interval '1 day', '2027-01-01 08:00:00+00');
      insert into hive_private.hive_board_notice_delivery_policy(singleton, max_age_seconds) values (true, 3600);
    """)

    def as_user(uid, sql):
        out = query(f"begin; set local role authenticated; select set_config('request.jwt.claim.sub', '{uid}', true); {sql}; commit;")
        lines = [l for l in out.splitlines() if l.strip()]
        return lines[-1] if lines else ''

    def as_service(sql):
        return query(f"begin; set local role service_role; {sql}; commit;")

    # 1. Saving without explicit consent or invalid phone fails.
    fail(f"begin; set local role authenticated; select set_config('request.jwt.claim.sub', '{LAURA}', true); select * from public.hive_save_sms_enrollment('+17025550199', false); commit;", 'consent required')
    fail(f"begin; set local role authenticated; select set_config('request.jwt.claim.sub', '{LAURA}', true); select * from public.hive_save_sms_enrollment('702-555-0199', true); commit;", 'E.164 required')

    # 2. Laura enrolls her mobile number; verified_at starts null until OTP verified.
    saved = as_user(LAURA, "select phone_e164 || '|' || coalesce(verified_at::text, 'unverified') from public.hive_save_sms_enrollment('+17025550199', true, '2027-v1')")
    assert saved == '+17025550199|unverified', f"Unexpected save result: {saved}"

    # 3. RLS blocks Devon from reading Laura's enrollment.
    devon_read = as_user(DEVON, "select count(*) from public.hive_member_sms_enrollments")
    assert devon_read == '0', f"Devon saw Laura enrollment: {devon_read}"

    # 4. Before verification, resolver reports verified=false; after verification, verified=true & sms_consent=true.
    pre = as_service(f"select phone_e164 || '|' || verified || '|' || sms_consent from public.hive_resolve_verified_sms_contact('{LAURA}')")
    assert pre == '+17025550199|false|true', f"Unexpected pre-verify contact: {pre}"
    assert as_service(f"select public.hive_mark_sms_enrollment_verified('{LAURA}', '+17025550199')") == 't'
    post = as_service(f"select phone_e164 || '|' || verified || '|' || sms_consent from public.hive_resolve_verified_sms_contact('{LAURA}')")
    assert post == '+17025550199|true|true', f"Unexpected verified contact: {post}"

    # 5. Laura enables SMS board reminders, Devon posts, outbox enqueues SMS, Twilio worker claims + records verified SID.
    as_user(LAURA, f"select * from public.hive_set_annual_notification_preference('{TECH}', 2027, 'board', 'sms', true)")
    disc_board = query("select id from public.hive_vintage_boards where board_key = 'discussion' and vintage = 2027")
    as_user(DEVON, f"insert into public.hive_vintage_board_posts(board_id, author_id, audience, title, content) values ('{disc_board}', '{DEVON}', 'tech', 'December meeting prep', 'Ready for Tech HIVE!')")
    lease = 'aaaaaaaa-1111-4111-8111-111111111111'
    claimed_id = as_service(f"select notice_id from public.hive_claim_board_sms_batch('{lease}', 5)")
    assert len(claimed_id) == 36, f"Expected claimed SMS notice UUID, got: {claimed_id!r}"
    assert as_service(f"select public.hive_begin_board_notice_send('{claimed_id}', '{lease}')") == 'started'
    sid = 'SM11112222333344445555666677778888'
    assert as_service(f"select public.hive_record_verified_board_sms_sent('{claimed_id}', '{sid}')") == 'accepted'
    # Idempotent replay returns accepted; different SID conflicts.
    assert as_service(f"select public.hive_record_verified_board_sms_sent('{claimed_id}', '{sid}')") == 'accepted'
    assert as_service(f"select public.hive_record_verified_board_sms_sent('{claimed_id}', 'SMaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa')") == 'receipt_conflict'

    # 6. Inbound STOP keyword immediately opts out Laura and turns off sms_enabled on 2027 preferences.
    assert as_service("select public.hive_record_inbound_sms_keyword('+17025550199', 'STOP')") == 'opted_out'
    after_stop = as_service(f"select sms_consent from public.hive_resolve_verified_sms_contact('{LAURA}')")
    assert after_stop == 'f', f"Expected sms_consent=f after STOP, got: {after_stop}"
    pref_after_stop = as_user(LAURA, f"select sms_enabled from public.hive_vintage_notification_preferences where community_id = '{TECH}' and activity = 'board'")
    assert pref_after_stop == 'f', f"Expected sms_enabled=f after STOP, got: {pref_after_stop}"

    # 7. Inbound START resumes verified number; changing phone resets verified_at.
    assert as_service("select public.hive_record_inbound_sms_keyword('+17025550199', 'START')") == 'resumed'
    assert as_service(f"select verified || '|' || sms_consent from public.hive_resolve_verified_sms_contact('{LAURA}')") == 'true|true'
    changed = as_user(LAURA, "select coalesce(verified_at::text, 'unverified') from public.hive_save_sms_enrollment('+17025550188', true)")
    assert changed == 'unverified', f"Changing phone must clear verification, got: {changed}"

    print('PASS: 2027 Twilio SMS SQL migration, RLS, verification gate, batch claiming, SID conflict fence, and STOP/START handling verified in PostgreSQL.')
finally:
    subprocess.run([str(pg_bin / 'pg_ctl'), '-D', str(data), '-m', 'immediate', 'stop'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    shutil.rmtree(root, ignore_errors=True)
