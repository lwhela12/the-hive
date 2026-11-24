import tempfile,pathlib,subprocess,time,os
b=pathlib.Path(subprocess.run(['pg_config','--bindir'],capture_output=True,text=True,check=True).stdout.strip());root=pathlib.Path(tempfile.mkdtemp(prefix='hive-board-'));sock=root/'s';sock.mkdir();data=root/'d'
def run(a,**k):return subprocess.run([str(x) for x in a],check=True,**k)
run([b/'initdb','-D',data,'-A','trust','--no-locale'],stdout=subprocess.DEVNULL);run([b/'pg_ctl','-D',data,'-l',root/'log','-o',f"-c listen_addresses='' -k {sock}",'-w','start'],stdout=subprocess.DEVNULL)
try:
 p=[str(b/'psql'),'-X','-h',str(sock),'-d','postgres','-v','ON_ERROR_STOP=1','-At']
 sql="""create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated;create table public.communities(id uuid primary key);create table public.profiles(id uuid primary key, name text, avatar_url text, profile_scope text default 'hive');"""
 run(p+['-c',sql],stdout=subprocess.DEVNULL)
 for f in ['20261123173005_hive_vintage_memberships.sql','20261123180000_hive_2027_shared_boards.sql','20261123200000_hive_vintage_provision.sql']:run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations' / f],stdout=subprocess.DEVNULL)
 run(p+['-c',"create table public.events(id uuid primary key,event_date date,community_id uuid,title text,description text,end_date date,event_time time,end_time time,event_type text,location text,visibility text,invited_scope text,created_by uuid,status text); alter table public.events enable row level security; grant select on public.events to authenticated; create policy fixture_event_read on public.events for select to authenticated using (true); create schema storage; create table storage.buckets(id text primary key, name text, public boolean); create table storage.objects(bucket_id text, name text); alter table storage.objects enable row level security; grant usage on schema storage to authenticated; grant select,insert on storage.objects to authenticated"],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261123190000_hive_vintage_storage.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261123210000_hive_help_event_links.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261123220000_hive_vintage_file_rollover.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261123230000_hive_legacy_file_import.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261123233000_hive_task_project_scope.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261124000000_hive_vintage_profiles.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261124010000_hive_vintage_notification_preferences.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261124020000_hive_task_owner_mapping.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261124030000_hive_task_operation_fence.sql'],stdout=subprocess.DEVNULL)
 run(p+['-c',"create table public.community_memberships(community_id uuid,user_id uuid); create table public.meetings(id uuid primary key,community_id uuid not null,summary text,processing_status text,date date not null default current_date,archived_at timestamptz); create table public.action_items(id uuid primary key default gen_random_uuid(),meeting_id uuid,community_id uuid,assigned_to uuid,archived_at timestamptz,description text not null,due_date date,completed boolean,archived_by uuid,archive_reason text,related_wish_id uuid,related_board_category_id uuid,related_board_post_id uuid,related_user_id uuid)"],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261124040000_hive_meeting_task_outbox.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261124050000_hive_meeting_packet_links.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261124060000_hive_reviewed_action_batch.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261124070000_hive_help_focus_reply.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261124080000_hive_vintage_admin_roles.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261124090000_hive_vintage_admin_roster.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261124100000_hive_annual_profile_visibility.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261124110000_hive_vintage_member_directory.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261124130000_hive_private_annual_avatars.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261124140000_hive_annual_avatar_records.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261124150000_hive_annual_birthdays.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261124160000_hive_annual_birthdays_read.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261124170000_hive_annual_events.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261124180000_hive_annual_event_create.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261124190000_hive_annual_availability.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261124200000_hive_annual_board_activity.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261124210000_hive_annual_meeting_updates.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261124220000_hive_annual_meeting_news.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261124230000_hive_annual_references.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261125000000_hive_annual_notification_settings.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261125010000_hive_annual_membership_selection.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261125020000_hive_annual_offboarding.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261125030000_hive_annual_queen_bee.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261125040000_hive_annual_invitations.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261125050000_hive_annual_invite_admin.sql'],stdout=subprocess.DEVNULL)
 early_accept=subprocess.run(p+['-c',"set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',false); select * from hive_accept_annual_invite('aaaaaaaa-0000-4000-8000-000000000001')"],capture_output=True,text=True)
 assert early_accept.returncode!=0 and '2027 invitation setup incomplete' in early_accept.stderr
 early_create=subprocess.run(p+['-c',"set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',false); select hive_create_annual_invite('11111111-1111-4111-8111-111111111111',2027,'aaaaaaaa-0000-4000-8000-000000000001','fixture@example.invalid',now()+interval '1 day',false)"],capture_output=True,text=True)
 assert early_create.returncode!=0 and '2027 invitation setup incomplete' in early_create.stderr
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261125060000_hive_annual_packet_admin.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261127120000_hive_annual_packet_history.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261127130000_hive_packet_explicit_match.sql'],stdout=subprocess.DEVNULL)
 incomplete_packet=subprocess.run(p+['-c',"set role authenticated; select * from hive_find_annual_packet_meetings('11111111-1111-4111-8111-111111111111',2027,'2026-06-10')"],capture_output=True,text=True)
 assert incomplete_packet.returncode!=0 and 'Packet matching is not ready' in incomplete_packet.stderr
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261127140000_hive_packet_source_date.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261127150000_hive_annual_help_current_focus.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261125070000_hive_annual_treasurer.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261125080000_hive_treasurer_revocation.sql'],stdout=subprocess.DEVNULL)
 run(p+['-c',"create function public.is_hive_owner() returns boolean language sql stable as $$ select auth.uid()='00000000-0000-4000-8000-000000000004'::uuid $$; create table public.app_feedback(id uuid primary key default gen_random_uuid(),author_id uuid,author_name text,author_email text,community_id uuid,kind text,message text,where_in_app text,platform text,attachments jsonb,status text default 'new',created_at timestamptz default now())"],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261125090000_hive_feedback_vintage.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261125100000_hive_love_week_draw.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261125110000_hive_notification_eligibility.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261125120000_hive_board_notice_outbox.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261125130000_hive_board_notice_fanout.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261125140000_hive_board_notice_producer.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261125150000_hive_notice_delivery_fence.sql'],stdout=subprocess.DEVNULL)
 run(p+['-c',"create table public.waitlist(id uuid primary key,name text,email text,message text,created_at timestamptz,interested_in text,interest_slugs text[],status text)"],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261125160000_hive_interest_review.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261125170000_hive_interest_decisions.sql'],stdout=subprocess.DEVNULL)
 run(p+['-c',"create function public.hive_creed() returns text language sql stable as $$select 'fixture creed'::text$$"],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261125180000_hive_annual_creed_gate.sql'],stdout=subprocess.DEVNULL)
 assert run(p+['-tAc',"set role service_role; select hive_annual_invite_matches('aaaaaaaa-0000-4000-8000-000000000001','fixture@example.invalid')"],capture_output=True,text=True).stdout.splitlines()[-1]=='f'
 incomplete=subprocess.run(p+['-c',"set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',false); select * from hive_annual_invitation_creed('aaaaaaaa-0000-4000-8000-000000000001')"],capture_output=True,text=True)
 assert incomplete.returncode!=0 and '2027 invitation setup incomplete' in incomplete.stderr
 print('PASS: an interrupted annual migration fails closed before issuing codes or showing the invitation creed.')
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261125190000_hive_annual_interest_intake.sql'],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261125200000_hive_new_interest_decisions.sql'],stdout=subprocess.DEVNULL)
 setup="""insert into communities values ('11111111-1111-4111-8111-111111111111'),('22222222-2222-4222-8222-222222222222'); insert into profiles(id,name) select ('00000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid, 'Member '||i from generate_series(1,4) i; insert into hive_vintage_config values ('11111111-1111-4111-8111-111111111111',2026,10),('22222222-2222-4222-8222-222222222222',2026,null); insert into hive_vintage_memberships(community_id,user_id,vintage,state,starts_at,ends_at) values ('11111111-1111-4111-8111-111111111111','00000000-0000-4000-8000-000000000001',2026,'active','2026-01-01 08:00+00','2027-01-01 08:00+00'),('22222222-2222-4222-8222-222222222222','00000000-0000-4000-8000-000000000002',2026,'active','2026-01-01 08:00+00','2027-01-01 08:00+00'),('11111111-1111-4111-8111-111111111111','00000000-0000-4000-8000-000000000003',2026,'revoked','2026-01-01 08:00+00','2027-01-01 08:00+00');insert into hive_vintage_board_groups values (2026,'11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222');insert into hive_vintage_boards(id,vintage,board_key) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',2026,'help');"""
 run(p+['-c',setup],stdout=subprocess.DEVNULL)
 def asuser(i,sql,ok=True):
  result=subprocess.run(p+['-c',f"set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-{i:012}',false); "+sql],capture_output=True,text=True)
  assert (result.returncode==0)==ok,(result.stdout,result.stderr);return result.stdout.splitlines()[-1]
 assert asuser(1,"select hive_vintage_is_admin('11111111-1111-4111-8111-111111111111',2026)")=='f'
 run(p+['-c',"insert into hive_vintage_administrators(membership_id) select id from hive_vintage_memberships where user_id='00000000-0000-4000-8000-000000000001' and community_id='11111111-1111-4111-8111-111111111111' and vintage=2026"],stdout=subprocess.DEVNULL)
 assert asuser(1,"select hive_vintage_is_admin('11111111-1111-4111-8111-111111111111',2026)")=='t'
 assert asuser(1,"select hive_vintage_is_admin('22222222-2222-4222-8222-222222222222',2026)")=='f'
 assert asuser(3,"select hive_vintage_is_admin('11111111-1111-4111-8111-111111111111',2026)")=='f'
 asuser(2,"select * from hive_vintage_administrators",False)
 asuser(1,"insert into hive_vintage_administrators select id,now() from hive_vintage_memberships",False)
 print('PASS: annual admin authority requires an explicit current membership grant and cannot be self-granted.')
 assert asuser(1,"select count(*) from hive_vintage_admin_roster('11111111-1111-4111-8111-111111111111',2026)")=='2'
 assert asuser(1,"select role from hive_vintage_admin_roster('11111111-1111-4111-8111-111111111111',2026) where user_id='00000000-0000-4000-8000-000000000001'")=='admin'
 asuser(2,"select * from hive_vintage_admin_roster('11111111-1111-4111-8111-111111111111',2026)",False)
 asuser(1,"select * from hive_vintage_admin_roster('22222222-2222-4222-8222-222222222222',2026)",False)
 print('PASS: annual roster is restricted to admins of the selected HIVE and vintage.')
 run(p+['-c',"update hive_vintage_memberships set state='revoked' where user_id='00000000-0000-4000-8000-000000000001' and community_id='11111111-1111-4111-8111-111111111111' and vintage=2026"],stdout=subprocess.DEVNULL)
 assert asuser(1,"select hive_vintage_is_admin('11111111-1111-4111-8111-111111111111',2026)")=='f'
 asuser(1,"select * from hive_vintage_admin_roster('11111111-1111-4111-8111-111111111111',2026)",False)
 run(p+['-c',"update hive_vintage_memberships set state='active' where user_id='00000000-0000-4000-8000-000000000001' and community_id='11111111-1111-4111-8111-111111111111' and vintage=2026"],stdout=subprocess.DEVNULL)
 print('PASS: revoking annual membership immediately removes roster and admin access.')


 assert asuser(1,"select hive_vintage_selected_area(2026,'11111111-1111-4111-8111-111111111111')")=='legacy'
 assert asuser(2,"select hive_vintage_selected_area(2026,'22222222-2222-4222-8222-222222222222')")=='tech'
 assert asuser(3,"select coalesce(hive_vintage_selected_area(2026,'11111111-1111-4111-8111-111111111111'),'denied')")=='denied'
 assert asuser(1,"select coalesce(hive_vintage_selected_area(2026,'22222222-2222-4222-8222-222222222222'),'denied')")=='denied'
 run(p+['-c',"insert into hive_vintage_board_posts(id,board_id,author_id,audience,title,help_month) values ('abcdabcd-0000-4000-8000-000000000001','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','00000000-0000-4000-8000-000000000001','both','January',1)"],stdout=subprocess.DEVNULL)
 focus="select hive_vintage_help_focus(2026,'11111111-1111-4111-8111-111111111111',1,'abcdabcd-0000-4000-8000-000000000002','A shared focus')"
 assert asuser(1,focus)==asuser(1,focus)
 asuser(1,"update hive_vintage_board_replies set content='Edited later' where id='abcdabcd-0000-4000-8000-000000000002'")
 assert asuser(1,focus)=='abcdabcd-0000-4000-8000-000000000001'
 assert asuser(1,"select content from hive_vintage_board_replies where id='abcdabcd-0000-4000-8000-000000000002'")=='Edited later'
 concurrent=focus.replace('abcdabcd-0000-4000-8000-000000000002','abcdabcd-0000-4000-8000-000000000003')
 query="set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false); "+concurrent
 workers=[subprocess.Popen(p+['-c',query],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True) for _ in range(2)]
 outputs=[worker.communicate(timeout=15) for worker in workers]
 assert all(worker.returncode==0 for worker in workers),outputs
 assert run(p+['-c',"select count(*) from hive_vintage_board_replies where id='abcdabcd-0000-4000-8000-000000000003'"],capture_output=True,text=True).stdout.strip()=='1'
 run(p+['-c',"delete from hive_private.hive_help_focus_receipts where operation_id='abcdabcd-0000-4000-8000-000000000003'; delete from hive_vintage_board_replies where id='abcdabcd-0000-4000-8000-000000000003'"],stdout=subprocess.DEVNULL)
 print('PASS: concurrent retries create one shared focus reply.')
 asuser(1,focus.replace('A shared focus','Changed'),False)
 asuser(3,focus,False)
 assert run(p+['-c',"select count(*) from hive_vintage_board_replies where id='abcdabcd-0000-4000-8000-000000000002'"],capture_output=True,text=True).stdout.strip()=='1'
 run(p+['-c',"delete from hive_private.hive_help_focus_receipts where operation_id='abcdabcd-0000-4000-8000-000000000002'; delete from hive_vintage_board_replies where id='abcdabcd-0000-4000-8000-000000000002'; delete from hive_vintage_board_posts where id='abcdabcd-0000-4000-8000-000000000001'"],stdout=subprocess.DEVNULL)
 print('PASS: monthly focus uses one shared thread reply and safely rejects changed retries and revoked members.')
 # A stale editor must not replace a newer post or reply.
 asuser(1,"insert into hive_vintage_board_posts(id,board_id,author_id,audience,title,content) values ('abcdabcd-0000-4000-8000-000000000099','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','00000000-0000-4000-8000-000000000001','both','Original','First')")
 asuser(1,"insert into hive_vintage_board_replies(id,post_id,author_id,content) values ('abcdabcd-0000-4000-8000-000000000098','abcdabcd-0000-4000-8000-000000000099','00000000-0000-4000-8000-000000000001','First reply')")
 assert asuser(1,"with changed as (update hive_vintage_board_posts set content='Newer' where id='abcdabcd-0000-4000-8000-000000000099' and title='Original' and content='First' returning 1) select count(*) from changed")=='1'
 assert asuser(1,"with changed as (update hive_vintage_board_posts set content='Stale' where id='abcdabcd-0000-4000-8000-000000000099' and title='Original' and content='First' returning 1) select count(*) from changed")=='0'
 assert asuser(1,"with changed as (update hive_vintage_board_replies set content='Newer reply' where id='abcdabcd-0000-4000-8000-000000000098' and content='First reply' returning 1) select count(*) from changed")=='1'
 assert asuser(1,"with changed as (update hive_vintage_board_replies set content='Stale reply' where id='abcdabcd-0000-4000-8000-000000000098' and content='First reply' returning 1) select count(*) from changed")=='0'
 run(p+['-c',"delete from hive_vintage_board_replies where id='abcdabcd-0000-4000-8000-000000000098';delete from hive_vintage_board_posts where id='abcdabcd-0000-4000-8000-000000000099'"],stdout=subprocess.DEVNULL)
 print('PASS: conditional board edits do not overwrite newer posts or replies.')
 assert asuser(1,"select count(*) from hive_vintage_resolve_board(2026,'legacy','help')")=='1'
 assert asuser(1,"select count(*) from hive_vintage_resolve_board(2026,'tech','help')")=='0'
 assert asuser(2,"select count(*) from hive_vintage_resolve_board(2026,'tech','help')")=='1'
 run(p+['-c',"insert into hive_vintage_task_projects values (2026,'11111111-1111-4111-8111-111111111111','Legacy fixture'),(2026,'22222222-2222-4222-8222-222222222222','Tech fixture')"],stdout=subprocess.DEVNULL)
 assert asuser(1,"select coalesce(hive_vintage_task_project(2026,'11111111-1111-4111-8111-111111111111'),'denied')")=='Legacy fixture'
 assert asuser(2,"select coalesce(hive_vintage_task_project(2026,'22222222-2222-4222-8222-222222222222'),'denied')")=='Tech fixture'
 assert asuser(1,"select coalesce(hive_vintage_task_project(2026,'22222222-2222-4222-8222-222222222222'),'denied')")=='denied'
 assert asuser(3,"select coalesce(hive_vintage_task_project(2026,'11111111-1111-4111-8111-111111111111'),'denied')")=='denied'
 assert asuser(4,"select coalesce(hive_vintage_task_project(2026,'11111111-1111-4111-8111-111111111111'),'denied')")=='denied'
 asuser(1,"select * from hive_vintage_task_projects",False)
 print('PASS: canonical task scope is mapped by the server and requires current selected-HIVE membership.')
 run(p+['-c',"insert into hive_vintage_task_owner_mapping values ('11111111-1111-4111-8111-111111111111',2026,'Fixture owner','00000000-0000-4000-8000-000000000001')"],stdout=subprocess.DEVNULL)
 asuser(1,"select * from hive_vintage_task_owner_mapping",False)
 invalid=subprocess.run(p+['-c',"insert into hive_vintage_task_owner_mapping values ('11111111-1111-4111-8111-111111111111',2026,'Wrong HIVE','00000000-0000-4000-8000-000000000002')"],capture_output=True,text=True)
 assert invalid.returncode!=0
 assert run(p+['-c',"select has_table_privilege('service_role','public.hive_vintage_task_owner_mapping','select')"],capture_output=True,text=True).stdout.strip()=='t'
 active_mapping="select count(*) from hive_active_task_owner_mappings('11111111-1111-4111-8111-111111111111',2026)"
 asuser(1,active_mapping,False)
 assert run(p+['-tAc','set role service_role; '+active_mapping],capture_output=True,text=True).stdout.splitlines()[-1]=='1'
 run(p+['-c',"update hive_vintage_memberships set state='revoked' where community_id='11111111-1111-4111-8111-111111111111' and vintage=2026 and user_id='00000000-0000-4000-8000-000000000001'"],stdout=subprocess.DEVNULL)
 assert run(p+['-tAc','set role service_role; '+active_mapping],capture_output=True,text=True).stdout.splitlines()[-1]=='0'
 run(p+['-c',"update hive_vintage_memberships set state='active' where community_id='11111111-1111-4111-8111-111111111111' and vintage=2026 and user_id='00000000-0000-4000-8000-000000000001'"],stdout=subprocess.DEVNULL)
 print('PASS: task owner mappings are trusted-only and require a matching vintage membership.')
 task='a'*48;digest='b'*64;actor='00000000-0000-4000-8000-000000000001';op='aaaaaaaa-0000-4000-8000-000000000001';lease='aaaaaaaa-0000-4000-8000-000000000002';other='aaaaaaaa-0000-4000-8000-000000000003'
 def fence(action,operation=op,lease_id=lease,rev=None,actor_id=actor):
  rev_sql=f"'{rev}'" if rev else 'null'
  return run(p+['-c',f"set role service_role; select hive_task_operation('{action}','{actor_id}','{task}','{operation}','{digest}','{lease_id}',{rev_sql})"],capture_output=True,text=True).stdout.splitlines()[-1]
 assert fence('acquire')=='acquired'
 assert fence('begin_write')=='recorded'
 assert fence('release')=='released'
 assert fence('acquire',other,other,actor_id='00000000-0000-4000-8000-000000000002')=='held'
 assert fence('acquire')=='acquired'
 assert fence('begin_write')=='held'
 assert fence('confirm',rev='c'*64)=='confirmed'
 assert fence('release')=='released'
 assert fence('acquire',other,other,actor_id='00000000-0000-4000-8000-000000000002')=='acquired'
 asuser(1,f"select hive_task_operation('acquire','{actor}','{task}','{op}','{digest}','{lease}',null)",False)
 print('PASS: task operations fence competing writers and retain uncertain writes for reconciliation.')
 pilot='99999999-0000-4000-8000-000000000001';community='22222222-2222-4222-8222-222222222222'
 run(p+['-c',f'''insert into meetings(id,community_id,summary,processing_status) values ('{pilot}','{community}', '{{"import_status":"applied","action_items":[{{"description":"Unassigned task"}},{{"description":"Assigned task","assigned_to_name":"Member 2"}}]}}','complete');insert into hive_task_coordination.meeting_pilots values ('{pilot}','{community}');insert into community_memberships values ('{community}','00000000-0000-4000-8000-000000000002');insert into action_items(id,meeting_id,community_id,assigned_to,archived_at,description,due_date,completed) values ('99999999-0000-4000-8000-000000000002','{pilot}','{community}',null,null,'Unassigned task',null,false),('99999999-0000-4000-8000-000000000003','{pilot}','{community}','00000000-0000-4000-8000-000000000002',null,'Assigned task',null,false)'''],stdout=subprocess.DEVNULL)
 assert run(p+['-c',f"set role service_role; select hive_queue_pilot_meeting('{pilot}')"],capture_output=True,text=True).stdout.splitlines()[-1]=='2'
 assert run(p+['-c',f"select count(*) from hive_task_coordination.meeting_outbox where meeting_id='{pilot}' and source_summary=(select summary::text from meetings where id='{pilot}')"],capture_output=True,text=True).stdout.strip()=='2'
 assert run(p+['-c',f"set role service_role; select hive_queue_pilot_meeting('{pilot}')"],capture_output=True,text=True).stdout.splitlines()[-1]=='0'
 assert run(p+['-c',"select count(*) from hive_task_coordination.meeting_outbox where state='owner_unresolved'"],capture_output=True,text=True).stdout.strip()=='1'
 asuser(2,f"select hive_queue_pilot_meeting('{pilot}')",False)
 run(p+['-c',f"update meetings set summary=replace(summary,'Member 2','Nickname') where id='{pilot}'"],stdout=subprocess.DEVNULL)
 mismatch=subprocess.run(p+['-c',f"set role service_role; select hive_queue_pilot_meeting('{pilot}')"],capture_output=True,text=True)
 assert mismatch.returncode!=0
 run(p+['-c',f"insert into hive_task_coordination.meeting_owner_aliases values ('{pilot}','nickname','00000000-0000-4000-8000-000000000002')"],stdout=subprocess.DEVNULL)
 assert run(p+['-c',f"set role service_role; select hive_queue_pilot_meeting('{pilot}')"],capture_output=True,text=True).stdout.splitlines()[-1]=='0'
 run(p+['-c',f"update meetings set summary=replace(summary,'Nickname','Member 2') where id='{pilot}'"],stdout=subprocess.DEVNULL)
 run(p+['-c',"update action_items set description='Mismatch' where id='99999999-0000-4000-8000-000000000003'"],stdout=subprocess.DEVNULL)
 mismatch=subprocess.run(p+['-c',f"set role service_role; select hive_queue_pilot_meeting('{pilot}')"],capture_output=True,text=True)
 assert mismatch.returncode!=0
 run(p+['-c',"update action_items set description='Assigned task' where id='99999999-0000-4000-8000-000000000003'"],stdout=subprocess.DEVNULL)
 run(p+['-c',"update action_items set due_date='2027-02-01' where id='99999999-0000-4000-8000-000000000003'"],stdout=subprocess.DEVNULL)
 mismatch=subprocess.run(p+['-c',f"set role service_role; select hive_queue_pilot_meeting('{pilot}')"],capture_output=True,text=True)
 assert mismatch.returncode!=0
 run(p+['-c',"update action_items set due_date=null,assigned_to='00000000-0000-4000-8000-000000000001' where id='99999999-0000-4000-8000-000000000003'"],stdout=subprocess.DEVNULL)
 mismatch=subprocess.run(p+['-c',f"set role service_role; select hive_queue_pilot_meeting('{pilot}')"],capture_output=True,text=True)
 assert mismatch.returncode!=0
 run(p+['-c',"update action_items set assigned_to='00000000-0000-4000-8000-000000000002' where id='99999999-0000-4000-8000-000000000003'"],stdout=subprocess.DEVNULL)
 assert run(p+['-c',"set role service_role; select result from hive_meeting_task_candidate('99999999-0000-4000-8000-000000000003')"],capture_output=True,text=True).stdout.splitlines()[-1]=='queued'
 transfer="select hive_begin_pilot_transfer('99999999-0000-4000-8000-000000000003','99999999-0000-4000-8000-000000000011')"
 asuser(2,transfer,False)
 assert run(p+['-c','set role service_role; '+transfer],capture_output=True,text=True).stdout.splitlines()[-1]=='started'
 assert run(p+['-c','set role service_role; '+transfer],capture_output=True,text=True).stdout.splitlines()[-1]=='already_started'
 assert run(p+['-c','set role service_role; '+transfer.replace('000000000011','000000000012')],capture_output=True,text=True).stdout.splitlines()[-1]=='review_required'
 run(p+['-c',"update action_items set description='Changed during transfer' where id='99999999-0000-4000-8000-000000000003'"],stdout=subprocess.DEVNULL)
 finish=f"select hive_finish_pilot_transfer('99999999-0000-4000-8000-000000000003','99999999-0000-4000-8000-000000000011','{'e'*48}','fixture readback')"
 assert run(p+['-c','set role service_role; '+finish],capture_output=True,text=True).stdout.splitlines()[-1]=='needs_review'
 assert run(p+['-c','set role service_role; '+finish],capture_output=True,text=True).stdout.splitlines()[-1]=='needs_review'
 run(p+['-c',"update action_items set description='Assigned task' where id='99999999-0000-4000-8000-000000000003'"],stdout=subprocess.DEVNULL)
 assert run(p+['-c','set role service_role; '+transfer.replace('000000000011','000000000012')],capture_output=True,text=True).stdout.splitlines()[-1]=='review_required'
 pilot2='99999999-0000-4000-8000-000000000020';action2='99999999-0000-4000-8000-000000000021'
 run(p+['-c',f'''insert into meetings(id,community_id,summary,processing_status) values ('{pilot2}','{community}', '{{"import_status":"applied","action_items":[{{"description":"Second pilot task","assigned_to_name":"Member 2"}}]}}','complete');insert into hive_task_coordination.meeting_pilots values ('{pilot2}','{community}');insert into action_items(id,meeting_id,community_id,assigned_to,description) values ('{action2}','{pilot2}','{community}','00000000-0000-4000-8000-000000000002','Second pilot task')'''],stdout=subprocess.DEVNULL)
 assert run(p+['-c',f"set role service_role; select hive_queue_pilot_meeting('{pilot2}')"],capture_output=True,text=True).stdout.splitlines()[-1]=='1'
 start2=f"select hive_begin_pilot_transfer('{action2}','99999999-0000-4000-8000-000000000022')"
 finish2=f"select hive_finish_pilot_transfer('{action2}','99999999-0000-4000-8000-000000000022','{'f'*48}','fixture readback')"
 assert run(p+['-c','set role service_role; '+start2],capture_output=True,text=True).stdout.splitlines()[-1]=='started'
 assert run(p+['-c','set role service_role; '+finish2],capture_output=True,text=True).stdout.splitlines()[-1]=='confirmed'
 assert run(p+['-c','set role service_role; '+finish2],capture_output=True,text=True).stdout.splitlines()[-1]=='confirmed'
 altered=subprocess.run(p+['-c','set role service_role; '+finish2.replace('fixture readback','changed')],capture_output=True,text=True)
 assert altered.returncode!=0
 pilot3='99999999-0000-4000-8000-000000000030';action3='99999999-0000-4000-8000-000000000031'
 run(p+['-c',f'''insert into meetings(id,community_id,summary,processing_status) values ('{pilot3}','{community}', '{{"import_status":"applied","action_items":[{{"description":"Integrated pilot task","assigned_to_name":"Member 2"}}]}}','complete');insert into hive_task_coordination.meeting_pilots values ('{pilot3}','{community}');insert into action_items(id,meeting_id,community_id,assigned_to,description) values ('{action3}','{pilot3}','{community}','00000000-0000-4000-8000-000000000002','Integrated pilot task')'''],stdout=subprocess.DEVNULL)
 assert run(p+['-c',f"set role service_role; select hive_queue_pilot_meeting('{pilot3}')"],capture_output=True,text=True).stdout.splitlines()[-1]=='1'
 pilot4='99999999-0000-4000-8000-000000000040';action4='99999999-0000-4000-8000-000000000041'
 run(p+['-c',f'''insert into meetings(id,community_id,summary,processing_status) values ('{pilot4}','{community}', '{{"import_status":"applied","action_items":[{{"description":"Uncertain pilot task","assigned_to_name":"Member 2"}}]}}','complete');insert into hive_task_coordination.meeting_pilots values ('{pilot4}','{community}');insert into action_items(id,meeting_id,community_id,assigned_to,description) values ('{action4}','{pilot4}','{community}','00000000-0000-4000-8000-000000000002','Uncertain pilot task')'''],stdout=subprocess.DEVNULL)
 assert run(p+['-c',f"set role service_role; select hive_queue_pilot_meeting('{pilot4}')"],capture_output=True,text=True).stdout.splitlines()[-1]=='1'
 pilot6='99999999-0000-4000-8000-000000000090';action6='99999999-0000-4000-8000-000000000091'
 run(p+['-c',f'''insert into meetings(id,community_id,summary,processing_status) values ('{pilot6}','{community}', '{{"import_status":"applied","action_items":[{{"description":"Changing pilot task","assigned_to_name":"Member 2"}}]}}','complete');insert into hive_task_coordination.meeting_pilots values ('{pilot6}','{community}');insert into action_items(id,meeting_id,community_id,assigned_to,description) values ('{action6}','{pilot6}','{community}','00000000-0000-4000-8000-000000000002','Changing pilot task')'''],stdout=subprocess.DEVNULL)
 assert run(p+['-c',f"set role service_role; select hive_queue_pilot_meeting('{pilot6}')"],capture_output=True,text=True).stdout.splitlines()[-1]=='1'
 run(['node',pathlib.Path(__file__).resolve().parent/'test-meeting-pilot-transfer-db.mjs',b/'psql',sock,action3,action4,action6])
 assert run(p+['-tAc',f"select state||'|'||canonical_task_id from hive_task_coordination.meeting_transfer_attempts where source_action_id='{action6}'"],capture_output=True,text=True).stdout.strip()=='needs_review|'+'7'*48
 assert run(p+['-tAc',f"select state||'|'||observed_task_id||'|'||coalesce(canonical_task_id,'unverified') from hive_task_coordination.meeting_transfer_attempts where source_action_id='{action4}'"],capture_output=True,text=True).stdout.strip()=='uncertain|'+'e'*48+'|unverified'
 report=f"select transfer_state||'|'||task_reference from hive_pilot_transfer_report('{pilot4}',null)"
 asuser(2,report,False)
 assert run(p+['-tAc','set role service_role; '+report],capture_output=True,text=True).stdout.splitlines()[-1]=='uncertain|'+'e'*48
 owner_report=f"select transfer_state||'|'||task_reference from hive_owner_pilot_transfer_report('{pilot4}',null)"
 asuser(2,owner_report,False)
 asuser(4,owner_report,False)
 run(p+['-c',f"insert into community_memberships values ('{community}','00000000-0000-4000-8000-000000000004')"],stdout=subprocess.DEVNULL)
 assert asuser(4,owner_report)=='uncertain|'+'e'*48
 run(p+['-c',f"delete from community_memberships where community_id='{community}' and user_id='00000000-0000-4000-8000-000000000004'"],stdout=subprocess.DEVNULL)
 asuser(4,owner_report,False)
 assert run(p+['-tAc',f"set role service_role; select count(*) from hive_pilot_transfer_report('{pilot4}','{action4}')"],capture_output=True,text=True).stdout.splitlines()[-1]=='0'
 missing_report=subprocess.run(p+['-c',"set role service_role; select * from hive_pilot_transfer_report('99999999-0000-4000-8000-000000000099')"],capture_output=True,text=True)
 assert missing_report.returncode!=0
 run(p+['-c',f"update action_items set description='Changed after uncertainty' where id='{action4}'"],stdout=subprocess.DEVNULL)
 assert run(p+['-tAc',f"set role service_role; select source_state||'|'||coalesce(description,'REDACTED') from hive_pilot_transfer_report('{pilot4}')"],capture_output=True,text=True).stdout.splitlines()[-1]=='source_changed|REDACTED'
 pilot5='99999999-0000-4000-8000-000000000050';action5='99999999-0000-4000-8000-000000000051';op5='99999999-0000-4000-8000-000000000052'
 run(p+['-c',f'''insert into meetings(id,community_id,summary,processing_status) values ('{pilot5}','{community}', '{{"import_status":"applied","action_items":[{{"description":"Collision task","assigned_to_name":"Member 2"}}]}}','complete');insert into hive_task_coordination.meeting_pilots values ('{pilot5}','{community}');insert into action_items(id,meeting_id,community_id,assigned_to,description) values ('{action5}','{pilot5}','{community}','00000000-0000-4000-8000-000000000002','Collision task')'''],stdout=subprocess.DEVNULL)
 assert run(p+['-tAc',f"set role service_role; select hive_queue_pilot_meeting('{pilot5}')"],capture_output=True,text=True).stdout.splitlines()[-1]=='1'
 assert run(p+['-tAc',f"set role service_role; select hive_begin_pilot_transfer('{action5}','{op5}')"],capture_output=True,text=True).stdout.splitlines()[-1]=='started'
 collision=f"select hive_finish_pilot_transfer('{action5}','{op5}','{'e'*48}','collision readback')"
 assert run(p+['-tAc','set role service_role; '+collision],capture_output=True,text=True).stdout.splitlines()[-1]=='uncertain'
 assert run(p+['-tAc','set role service_role; '+collision],capture_output=True,text=True).stdout.splitlines()[-1]=='uncertain'
 assert run(p+['-tAc',f"select state||'|'||observed_task_id from hive_task_coordination.meeting_transfer_attempts where source_action_id='{action5}'"],capture_output=True,text=True).stdout.strip()=='uncertain|'+'e'*48
 collision_sources=[]
 for index in range(2):
  race_pilot=f'99999999-0000-4000-8000-{60+index:012}';race_action=f'99999999-0000-4000-8000-{70+index:012}';race_op=f'99999999-0000-4000-8000-{80+index:012}'
  run(p+['-c',f'''insert into meetings(id,community_id,summary,processing_status) values ('{race_pilot}','{community}', '{{"import_status":"applied","action_items":[{{"description":"Concurrent pilot task","assigned_to_name":"Member 2"}}]}}','complete');insert into hive_task_coordination.meeting_pilots values ('{race_pilot}','{community}');insert into action_items(id,meeting_id,community_id,assigned_to,description) values ('{race_action}','{race_pilot}','{community}','00000000-0000-4000-8000-000000000002','Concurrent pilot task')'''],stdout=subprocess.DEVNULL)
  assert run(p+['-tAc',f"set role service_role; select hive_queue_pilot_meeting('{race_pilot}')"],capture_output=True,text=True).stdout.splitlines()[-1]=='1'
  assert run(p+['-tAc',f"set role service_role; select hive_begin_pilot_transfer('{race_action}','{race_op}')"],capture_output=True,text=True).stdout.splitlines()[-1]=='started'
  collision_sources.append((race_action,race_op))
 collision_workers=[subprocess.Popen(p+['-tAc',f"set role service_role; select hive_finish_pilot_transfer('{source}','{operation}','{'8'*48}','simultaneous fixture')"],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True) for source,operation in collision_sources]
 collision_results=[]
 for worker in collision_workers:
  output,error=worker.communicate(timeout=15);assert worker.returncode==0,(output,error);collision_results.append(output.splitlines()[-1])
 assert sorted(collision_results)==['confirmed','uncertain'],collision_results
 assert run(p+['-tAc',f"select count(*) from hive_task_coordination.meeting_transfer_attempts where (canonical_task_id='{'8'*48}' and state='confirmed') or (observed_task_id='{'8'*48}' and state='uncertain')"],capture_output=True,text=True).stdout.strip()=='2'
 print('PASS: concurrent duplicate task references yield one confirmation and one retained uncertainty.')
 aba_pilot='99999999-0000-4000-8000-000000000110';aba_action='99999999-0000-4000-8000-000000000111';aba_op='99999999-0000-4000-8000-000000000112'
 run(p+['-c',f'''insert into meetings(id,community_id,summary,processing_status) values ('{aba_pilot}','{community}', '{{"import_status":"applied","action_items":[{{"description":"Original task","assigned_to_name":"Member 2"}}]}}','complete');insert into hive_task_coordination.meeting_pilots values ('{aba_pilot}','{community}');insert into action_items(id,meeting_id,community_id,assigned_to,description) values ('{aba_action}','{aba_pilot}','{community}','00000000-0000-4000-8000-000000000002','Original task')'''],stdout=subprocess.DEVNULL)
 assert run(p+['-tAc',f"set role service_role; select hive_queue_pilot_meeting('{aba_pilot}')"],capture_output=True,text=True).stdout.splitlines()[-1]=='1'
 assert run(p+['-tAc',f"set role service_role; select hive_begin_pilot_transfer('{aba_action}','{aba_op}')"],capture_output=True,text=True).stdout.splitlines()[-1]=='started'
 run(p+['-c',f"update action_items set description='Temporary change' where id='{aba_action}'; update action_items set description='Original task' where id='{aba_action}'"],stdout=subprocess.DEVNULL)
 assert run(p+['-tAc',f"select epoch from hive_task_coordination.meeting_transfer_epochs where meeting_id='{aba_pilot}'"],capture_output=True,text=True).stdout.strip()=='2'
 run(p+['-c',f"update meetings set summary=summary||' ' where id='{aba_pilot}';update meetings set summary=left(summary,length(summary)-1) where id='{aba_pilot}'"],stdout=subprocess.DEVNULL)
 assert run(p+['-tAc',f"select epoch from hive_task_coordination.meeting_transfer_epochs where meeting_id='{aba_pilot}'"],capture_output=True,text=True).stdout.strip()=='4'
 run(p+['-c',f"insert into hive_task_coordination.meeting_owner_aliases values ('{aba_pilot}','temporary alias','00000000-0000-4000-8000-000000000002');delete from hive_task_coordination.meeting_owner_aliases where meeting_id='{aba_pilot}' and label='temporary alias'"],stdout=subprocess.DEVNULL)
 assert run(p+['-tAc',f"select epoch from hive_task_coordination.meeting_transfer_epochs where meeting_id='{aba_pilot}'"],capture_output=True,text=True).stdout.strip()=='6'
 run(p+['-c',f"delete from community_memberships where community_id='{community}' and user_id='00000000-0000-4000-8000-000000000002';insert into community_memberships values ('{community}','00000000-0000-4000-8000-000000000002')"],stdout=subprocess.DEVNULL)
 assert run(p+['-tAc',f"select epoch from hive_task_coordination.meeting_transfer_epochs where meeting_id='{aba_pilot}'"],capture_output=True,text=True).stdout.strip()=='8'
 run(p+['-c',"update profiles set name='Temporary name' where id='00000000-0000-4000-8000-000000000002';update profiles set name='Member 2' where id='00000000-0000-4000-8000-000000000002'"],stdout=subprocess.DEVNULL)
 assert run(p+['-tAc',f"select epoch from hive_task_coordination.meeting_transfer_epochs where meeting_id='{aba_pilot}'"],capture_output=True,text=True).stdout.strip()=='10'
 assert run(p+['-tAc',f"set role service_role; select result from hive_meeting_task_candidate('{aba_action}')"],capture_output=True,text=True).stdout.splitlines()[-1]=='queued'
 assert run(p+['-tAc',f"set role service_role; select hive_finish_pilot_transfer('{aba_action}','{aba_op}','{'6'*48}','fixture readback')"],capture_output=True,text=True).stdout.splitlines()[-1]=='needs_review'
 run(p+['-c',f"update action_items set description='After transfer' where id='{aba_action}'; update action_items set description='Original task' where id='{aba_action}'"],stdout=subprocess.DEVNULL)
 assert run(p+['-tAc',f"select epoch from hive_task_coordination.meeting_transfer_epochs where meeting_id='{aba_pilot}'"],capture_output=True,text=True).stdout.strip()=='10'
 print('PASS: a pilot action changed and restored during transfer is held for review.')
 concurrent_pilot='99999999-0000-4000-8000-000000000120';concurrent_action='99999999-0000-4000-8000-000000000121';concurrent_op='99999999-0000-4000-8000-000000000122'
 run(p+['-c',f'''insert into meetings(id,community_id,summary,processing_status) values ('{concurrent_pilot}','{community}', '{{"import_status":"applied","action_items":[{{"description":"Concurrent source","assigned_to_name":"Member 2"}}]}}','complete');insert into hive_task_coordination.meeting_pilots values ('{concurrent_pilot}','{community}');insert into action_items(id,meeting_id,community_id,assigned_to,description) values ('{concurrent_action}','{concurrent_pilot}','{community}','00000000-0000-4000-8000-000000000002','Concurrent source')'''],stdout=subprocess.DEVNULL)
 assert run(p+['-tAc',f"set role service_role; select hive_queue_pilot_meeting('{concurrent_pilot}')"],capture_output=True,text=True).stdout.splitlines()[-1]=='1'
 assert run(p+['-tAc',f"set role service_role; select hive_begin_pilot_transfer('{concurrent_action}','{concurrent_op}')"],capture_output=True,text=True).stdout.splitlines()[-1]=='started'
 edit_sql=f"begin;update action_items set description='Temporary source' where id='{concurrent_action}';select pg_advisory_xact_lock(87654321);select pg_sleep(1.5);update action_items set description='Concurrent source' where id='{concurrent_action}';commit"
 editor=subprocess.Popen(p+['-tAc',edit_sql],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
 deadline=time.monotonic()+10;editing=False
 while time.monotonic()<deadline:
  if run(p+['-tAc','select pg_try_advisory_lock(87654321)'],capture_output=True,text=True).stdout.strip()=='f':editing=True;break
  if editor.poll() is not None:break
  time.sleep(.05)
 assert editing,'Concurrent source edit did not start'
 finish_result=run(p+['-tAc',f"set role service_role; select hive_finish_pilot_transfer('{concurrent_action}','{concurrent_op}','{'5'*48}','concurrent fixture')"],capture_output=True,text=True).stdout.splitlines()[-1]
 editor_out,editor_err=editor.communicate(timeout=10);assert editor.returncode==0,(editor_out,editor_err)
 assert finish_result=='needs_review',finish_result
 assert run(p+['-tAc',f"select description from action_items where id='{concurrent_action}'"],capture_output=True,text=True).stdout.strip()=='Concurrent source'
 print('PASS: a concurrent source edit and restoration is held for review.')
 print('PASS: pilot transfer intent prevents blind retries and retains changed-source evidence for review.')
 run(p+['-c',"update profiles set name='Changed name' where id='00000000-0000-4000-8000-000000000002'"],stdout=subprocess.DEVNULL)
 assert run(p+['-c',"set role service_role; select result || '|' || coalesce(description,'REDACTED') from hive_meeting_task_candidate('99999999-0000-4000-8000-000000000003')"],capture_output=True,text=True).stdout.splitlines()[-1]=='source_changed|REDACTED'
 run(p+['-c',f"insert into hive_task_coordination.meeting_owner_aliases values ('{pilot}','member 2','00000000-0000-4000-8000-000000000002')"],stdout=subprocess.DEVNULL)
 assert run(p+['-c',"set role service_role; select result from hive_meeting_task_candidate('99999999-0000-4000-8000-000000000003')"],capture_output=True,text=True).stdout.splitlines()[-1]=='queued'
 run(p+['-c',f"delete from hive_task_coordination.meeting_owner_aliases where meeting_id='{pilot}' and label='member 2'"],stdout=subprocess.DEVNULL)
 assert run(p+['-c',"set role service_role; select result from hive_meeting_task_candidate('99999999-0000-4000-8000-000000000003')"],capture_output=True,text=True).stdout.splitlines()[-1]=='source_changed'
 run(p+['-c',"update profiles set name='Member 2' where id='00000000-0000-4000-8000-000000000002'"],stdout=subprocess.DEVNULL)
 run(p+['-c',f"delete from community_memberships where community_id='{community}' and user_id='00000000-0000-4000-8000-000000000002'"],stdout=subprocess.DEVNULL)
 assert run(p+['-c',"set role service_role; select result || '|' || coalesce(description,'REDACTED') from hive_meeting_task_candidate('99999999-0000-4000-8000-000000000003')"],capture_output=True,text=True).stdout.splitlines()[-1]=='source_changed|REDACTED'
 run(p+['-c',f"insert into community_memberships values ('{community}','00000000-0000-4000-8000-000000000002')"],stdout=subprocess.DEVNULL)
 assert run(p+['-c',"set role service_role; select result from hive_meeting_task_candidate('99999999-0000-4000-8000-000000000003')"],capture_output=True,text=True).stdout.splitlines()[-1]=='queued'
 run(p+['-c',f"update meetings set summary=replace(summary,'Assigned task','Revised task') where id='{pilot}'"],stdout=subprocess.DEVNULL)
 assert run(p+['-c',"set role service_role; select result || '|' || coalesce(description,'REDACTED') from hive_meeting_task_candidate('99999999-0000-4000-8000-000000000003')"],capture_output=True,text=True).stdout.splitlines()[-1]=='source_changed|REDACTED'
 run(p+['-c',f"update meetings set summary=replace(summary,'Revised task','Assigned task') where id='{pilot}'; update meetings set processing_status='pending' where id='{pilot}'"],stdout=subprocess.DEVNULL)
 assert run(p+['-c',"set role service_role; select result from hive_meeting_task_candidate('99999999-0000-4000-8000-000000000003')"],capture_output=True,text=True).stdout.splitlines()[-1]=='source_changed'
 run(p+['-c',f"update meetings set processing_status='complete' where id='{pilot}'"],stdout=subprocess.DEVNULL)
 assert run(p+['-c',"set role service_role; select result from hive_meeting_task_candidate('99999999-0000-4000-8000-000000000003')"],capture_output=True,text=True).stdout.splitlines()[-1]=='queued'
 # A new, unreviewed sibling action invalidates every candidate from the snapshot.
 run(p+['-c',f"insert into action_items(id,meeting_id,community_id,description) values ('99999999-0000-4000-8000-000000000004','{pilot}','{community}','Unreviewed action')"],stdout=subprocess.DEVNULL)
 assert run(p+['-c',"set role service_role; select result || '|' || coalesce(description,'REDACTED') from hive_meeting_task_candidate('99999999-0000-4000-8000-000000000003')"],capture_output=True,text=True).stdout.splitlines()[-1]=='source_changed|REDACTED'
 run(p+['-c',"delete from action_items where id='99999999-0000-4000-8000-000000000004'"],stdout=subprocess.DEVNULL)
 assert run(p+['-c',"set role service_role; select result from hive_meeting_task_candidate('99999999-0000-4000-8000-000000000003')"],capture_output=True,text=True).stdout.splitlines()[-1]=='queued'
 run(p+['-c',"update action_items set description='Changed task' where id='99999999-0000-4000-8000-000000000003'"],stdout=subprocess.DEVNULL)
 assert run(p+['-c',"set role service_role; select result from hive_meeting_task_candidate('99999999-0000-4000-8000-000000000003')"],capture_output=True,text=True).stdout.splitlines()[-1]=='source_changed'
 asuser(2,"select * from hive_meeting_task_candidate('99999999-0000-4000-8000-000000000003')",False)
 asuser(2,"select * from hive_task_coordination.meeting_outbox",False)
 print('PASS: pilot meeting actions queue once; unresolved owners remain flagged.')
 batch='77777777-0000-4000-8000-000000000001'; actor='00000000-0000-4000-8000-000000000002'
 command=f"set role service_role; select hive_replace_pilot_actions('{batch}','{pilot}','{community}','{actor}', '[{{\"description\":\"Replacement\"}}]'::jsonb)"
 first=run(p+['-c',command],capture_output=True,text=True).stdout.splitlines()[-1]
 second=run(p+['-c',command],capture_output=True,text=True).stdout.splitlines()[-1]
 assert first==second
 assert run(p+['-c',f"select count(*) from action_items where meeting_id='{pilot}' and archived_at is null"],capture_output=True,text=True).stdout.strip()=='1'
 wrong=subprocess.run(p+['-c',command.replace('Replacement','Different')],capture_output=True,text=True)
 assert wrong.returncode!=0
 assert run(p+['-c',f"select count(*) from action_items where meeting_id='{pilot}' and archived_at is null"],capture_output=True,text=True).stdout.strip()=='1'
 failed_batch='77777777-0000-4000-8000-000000000002'
 bad=f"set role service_role; select hive_replace_pilot_actions('{failed_batch}','{pilot}','{community}','{actor}', '[{{\"description\":\"Will fail\",\"due_date\":\"not-a-date\"}}]'::jsonb)"
 failure=subprocess.run(p+['-c',bad],capture_output=True,text=True)
 assert failure.returncode!=0, failure.stdout
 assert run(p+['-c',f"select description from action_items where meeting_id='{pilot}' and archived_at is null"],capture_output=True,text=True).stdout.strip()=='Replacement'
 assert run(p+['-c',f"select count(*) from hive_task_coordination.reviewed_action_batches where operation_id='{failed_batch}'"],capture_output=True,text=True).stdout.strip()=='0'
 print('PASS: reviewed action replacement is atomic and retry returns the original receipt.')
 run(p+['-c',f"insert into hive_vintage_meeting_packets(community_id,vintage,meeting_id,packet_url) values ('{community}',2026,'{pilot}','https://drive.google.com/drive/folders/fixture')"],stdout=subprocess.DEVNULL)
 assert asuser(2,"select count(*) from hive_vintage_meeting_packets")=='1'
 assert asuser(2,f"select count(*) from hive_vintage_packet_page('{community}',2026,null,null)")=='1'
 assert asuser(1,f"select count(*) from hive_vintage_packet_page('{community}',2026,null,null)")=='0'
 assert asuser(2,f"select count(*) from hive_vintage_packet_page('{community}',2026,current_date,null)")=='0'
 assert asuser(1,"select count(*) from hive_vintage_meeting_packets")=='0'
 wrong=subprocess.run(p+['-c',f"insert into hive_vintage_meeting_packets(community_id,vintage,meeting_id,packet_url) values ('11111111-1111-4111-8111-111111111111',2026,'{pilot}','https://drive.google.com/drive/folders/fixture')"],capture_output=True,text=True)
 assert wrong.returncode!=0
 asuser(2,f"insert into hive_vintage_meeting_packets(community_id,vintage,meeting_id,packet_url) values ('{community}',2026,'{pilot}','https://drive.google.com/drive/folders/fixture')",False)
 print('PASS: meeting packet links remain HIVE-scoped and cannot be created by members.')
 run(p+['-c',f"insert into meetings(id,community_id) select ('88888888-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,'{community}' from generate_series(1,25) i;insert into hive_vintage_meeting_packets(community_id,vintage,meeting_id,packet_url) select '{community}',2026,id,'https://drive.google.com/drive/folders/fixture' from meetings where id::text like '88888888-%'"],stdout=subprocess.DEVNULL)
 assert asuser(2,f"select count(*) from hive_vintage_packet_page('{community}',2026,null,null)")=='20'
 cursor=asuser(2,f"select meeting_date||'|'||meeting_id from hive_vintage_packet_page('{community}',2026,null,null) offset 19 limit 1")
 day,last_id=cursor.split('|')
 assert asuser(2,f"select count(*) from hive_vintage_packet_page('{community}',2026,'{day}','{last_id}')")=='6'
 run(p+['-c',"delete from hive_vintage_meeting_packets where meeting_id::text like '88888888-%';delete from meetings where id::text like '88888888-%'"],stdout=subprocess.DEVNULL)
 print('PASS: meeting packet pagination reaches older records without attendance filtering.')
 asuser(1,"insert into hive_vintage_profiles(community_id,vintage,user_id,introduction) values ('11111111-1111-4111-8111-111111111111',2026,'00000000-0000-4000-8000-000000000001','Hello')")
 assert asuser(1,"select count(*) from hive_vintage_profiles")=='1'
 assert asuser(2,"select count(*) from hive_vintage_profiles")=='0'
 run(p+['-c',"update profiles set profile_scope='all_hives' where id='00000000-0000-4000-8000-000000000001'"],stdout=subprocess.DEVNULL)
 assert asuser(2,"select count(*) from hive_vintage_profiles")=='1'
 run(p+['-c',"update profiles set profile_scope='hive' where id='00000000-0000-4000-8000-000000000001'"],stdout=subprocess.DEVNULL)
 assert asuser(2,"select count(*) from hive_vintage_profiles")=='0'
 assert asuser(3,"select count(*) from hive_vintage_profiles")=='0'
 asuser(2,"update hive_vintage_profiles set introduction='changed' where user_id='00000000-0000-4000-8000-000000000001'")
 assert asuser(1,"select introduction from hive_vintage_profiles")=='Hello'
 old_revision=asuser(1,"select updated_at::text from hive_vintage_profiles")
 assert asuser(1,f"update hive_vintage_profiles set introduction='Newer edit' where user_id='00000000-0000-4000-8000-000000000001' and updated_at='{old_revision}' returning introduction")=='UPDATE 1'
 assert asuser(1,f"update hive_vintage_profiles set introduction='Stale edit' where user_id='00000000-0000-4000-8000-000000000001' and updated_at='{old_revision}' returning introduction")=='UPDATE 0'
 assert asuser(1,"select introduction from hive_vintage_profiles")=='Newer edit'
 asuser(2,"insert into hive_vintage_profiles(community_id,vintage,user_id,introduction) values ('22222222-2222-4222-8222-222222222222',2026,'00000000-0000-4000-8000-000000000001','spoof')",False)
 run(p+['-c',"insert into hive_vintage_memberships(community_id,user_id,vintage,state,starts_at,ends_at) values ('11111111-1111-4111-8111-111111111111','00000000-0000-4000-8000-000000000004',2026,'active','2026-01-01 08:00+00','2027-01-01 08:00+00')"],stdout=subprocess.DEVNULL)
 assert asuser(4,"select count(*) from hive_vintage_profiles")=='1'
 run(p+['-c',"update hive_vintage_memberships set state='revoked' where user_id='00000000-0000-4000-8000-000000000001'"],stdout=subprocess.DEVNULL)
 assert asuser(4,"select count(*) from hive_vintage_profiles")=='0'
 run(p+['-c',"update hive_vintage_memberships set state=case when user_id='00000000-0000-4000-8000-000000000001' then 'active' else 'revoked' end where user_id in ('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000004')"],stdout=subprocess.DEVNULL)
 asuser(2,"select hive_private.vintage_profile_owner_active('11111111-1111-4111-8111-111111111111',2026,'00000000-0000-4000-8000-000000000001')",False)
 print('PASS: yearly profile reads and edits are limited to current members of the selected HIVE.')
 asuser(1,"insert into hive_vintage_notification_preferences(community_id,vintage,user_id,activity,email_enabled) values ('11111111-1111-4111-8111-111111111111',2026,'00000000-0000-4000-8000-000000000001','meeting',true)")
 assert asuser(1,"select count(*) from hive_vintage_notification_preferences where email_enabled and not sms_enabled")=='1'
 assert asuser(2,"select count(*) from hive_vintage_notification_preferences")=='0'
 asuser(2,"insert into hive_vintage_notification_preferences(community_id,vintage,user_id,activity) values ('22222222-2222-4222-8222-222222222222',2026,'00000000-0000-4000-8000-000000000001','meeting')",False)
 assert asuser(2,"update hive_vintage_notification_preferences set sms_enabled=true returning activity")=='UPDATE 0'
 print('PASS: per-activity notification choices remain private and cannot be changed by another member.')
 assert asuser(2,"select count(*) from hive_vintage_resolve_board(2027,'tech','help')")=='0'
 assert asuser(4,"select count(*) from hive_vintage_resolve_board(2026,'tech','help')")=='0'
 asuser(1,"insert into hive_vintage_board_posts(id,board_id,author_id,audience,title) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','00000000-0000-4000-8000-000000000001','both','shared')")
 asuser(1,"insert into hive_vintage_board_posts(id,board_id,author_id,audience,title) values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','00000000-0000-4000-8000-000000000001','legacy','private')")
 assert asuser(1,'select count(*) from hive_vintage_board_posts')=='2'
 assert asuser(2,'select count(*) from hive_vintage_board_posts')=='1'
 assert asuser(3,'select count(*) from hive_vintage_boards')=='0'
 assert asuser(4,'select count(*) from hive_vintage_board_posts')=='0'
 shared_file='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/00000000-0000-4000-8000-000000000001/image.png'
 private_file='cccccccc-cccc-4ccc-8ccc-cccccccccccc/00000000-0000-4000-8000-000000000001/image.png'
 asuser(1,f"insert into storage.objects values ('hive-vintage-attachments','{shared_file}'),('hive-vintage-attachments','{private_file}')")
 asuser(1,f"insert into hive_vintage_files(post_id,uploader_id,object_key,filename) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','00000000-0000-4000-8000-000000000001','{shared_file}','image.png')")
 assert asuser(2,"select count(*) from hive_vintage_files")=='1'
 asuser(2,f"insert into hive_vintage_files(post_id,uploader_id,object_key,filename) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','00000000-0000-4000-8000-000000000001','{shared_file}','fake.png')",False)
 asuser(2,"insert into hive_vintage_files(post_id,uploader_id,object_key,filename) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','00000000-0000-4000-8000-000000000002','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/00000000-0000-4000-8000-000000000002/missing.png','missing.png')",False)
 assert asuser(1,"select count(*) from storage.objects")=='2'
 assert asuser(2,"select count(*) from storage.objects")=='1'
 assert asuser(4,"select count(*) from storage.objects")=='0'
 asuser(2,f"insert into storage.objects values ('hive-vintage-attachments','{private_file}')",False)
 asuser(2,"insert into storage.objects values ('hive-vintage-attachments','not-a-uuid/bad/file')",False)
 print('PASS: private attachment reads and uploads follow parent-post access and uploader identity.')
 asuser(1,"insert into hive_vintage_board_posts(board_id,author_id,audience,title,attachments) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','00000000-0000-4000-8000-000000000001','both','injected','[1]'::jsonb)",False)
 asuser(1,"insert into hive_vintage_board_replies(post_id,author_id,content,attachments) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','00000000-0000-4000-8000-000000000001','injected','[1]'::jsonb)",False)
 asuser(2,"insert into hive_vintage_board_replies(post_id,author_id,content) values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','00000000-0000-4000-8000-000000000002','no')",False)
 asuser(2,"insert into hive_vintage_board_replies(post_id,author_id,content) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','00000000-0000-4000-8000-000000000002','yes')")
 reply_id=run(p+['-c',"select id from hive_vintage_board_replies where content='yes'"],capture_output=True,text=True).stdout.strip()
 asuser(1,f"insert into hive_vintage_board_replies(post_id,parent_reply_id,author_id,content) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','{reply_id}','00000000-0000-4000-8000-000000000001','nested response')")
 asuser(1,f"insert into hive_vintage_board_replies(post_id,parent_reply_id,author_id,content) values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','{reply_id}','00000000-0000-4000-8000-000000000001','wrong thread')",False)
 run(p+['-c',"delete from hive_vintage_board_replies where content='nested response'"],stdout=subprocess.DEVNULL)
 assert int(asuser(1,"select count(*) from hive_vintage_board_activity('11111111-1111-4111-8111-111111111111',2026) where post_id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'"))>=2
 assert asuser(2,"select count(*) from hive_vintage_board_activity('22222222-2222-4222-8222-222222222222',2026) where post_id='cccccccc-cccc-4ccc-8ccc-cccccccccccc'")=='0'
 assert asuser(2,"select count(*) from hive_vintage_board_activity('11111111-1111-4111-8111-111111111111',2026)")=='0'
 print('PASS: board activity follows the selected HIVE and includes replies without exposing other audiences.')
 print('PASS: new reply parents must belong to the same visible thread.')
 operation_post="insert into hive_vintage_board_posts(id,board_id,author_id,audience,title,content) values ('abcdabcd-0000-4000-8000-000000000020','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','00000000-0000-4000-8000-000000000001','legacy','Retry fixture','Original body')"
 asuser(1,operation_post)
 asuser(1,operation_post,False)
 assert asuser(1,"select count(*) from hive_vintage_board_posts where id='abcdabcd-0000-4000-8000-000000000020' and title='Retry fixture' and content='Original body'")=='1'
 assert asuser(2,"select count(*) from hive_vintage_board_posts where id='abcdabcd-0000-4000-8000-000000000020'")=='0'
 operation_reply="insert into hive_vintage_board_replies(id,post_id,author_id,content) values ('abcdabcd-0000-4000-8000-000000000021','abcdabcd-0000-4000-8000-000000000020','00000000-0000-4000-8000-000000000001','Retry reply')"
 asuser(1,operation_reply)
 asuser(1,operation_reply,False)
 assert asuser(1,"select count(*) from hive_vintage_board_replies where id='abcdabcd-0000-4000-8000-000000000021' and content='Retry reply'")=='1'
 assert asuser(2,"select count(*) from hive_vintage_board_replies where id='abcdabcd-0000-4000-8000-000000000021'")=='0'
 run(p+['-c',"delete from hive_vintage_board_replies where id='abcdabcd-0000-4000-8000-000000000021'; delete from hive_vintage_board_posts where id='abcdabcd-0000-4000-8000-000000000020'"],stdout=subprocess.DEVNULL)
 print('PASS: client operation IDs are insertable once and retry readback respects private audience.')

 reply_file='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/00000000-0000-4000-8000-000000000001/reply.png'
 asuser(1,f"insert into storage.objects values ('hive-vintage-attachments','{reply_file}')")
 asuser(1,f"insert into hive_vintage_files(post_id,reply_id,uploader_id,object_key,filename) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','{reply_id}','00000000-0000-4000-8000-000000000001','{reply_file}','reply.png')")
 assert asuser(2,f"select count(*) from hive_vintage_files where reply_id='{reply_id}'")=='1'
 bad=subprocess.run(p+['-c',f"insert into hive_vintage_files(post_id,reply_id,uploader_id,object_key,filename) values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','{reply_id}','00000000-0000-4000-8000-000000000001','cccccccc-cccc-4ccc-8ccc-cccccccccccc/00000000-0000-4000-8000-000000000001/bad','bad')"],capture_output=True,text=True)
 assert bad.returncode != 0
 print('PASS: reply files remain linked to their actual parent post and respect member access.')
 assert asuser(1,'select count(*) from hive_vintage_board_replies')=='1'
 asuser(2,"insert into hive_vintage_board_posts(board_id,author_id,audience,title) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','00000000-0000-4000-8000-000000000001','both','spoof')",False)
 assert asuser(1,"update hive_vintage_board_posts set title='corrected' where id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' returning title")=='UPDATE 1'
 assert asuser(2,"update hive_vintage_board_posts set title='tampered' where id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' returning title")=='UPDATE 0'
 asuser(1,"update hive_vintage_board_posts set audience='legacy' where id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'",False)
 assert asuser(2,"update hive_vintage_board_replies set content='corrected reply' where post_id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' returning content")=='UPDATE 1'
 assert asuser(1,"update hive_vintage_board_replies set content='tampered' where post_id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' returning content")=='UPDATE 0'
 print('PASS: members can edit their own text only, without changing audience.')
 reply_id=run(p+['-c',"select id from hive_vintage_board_replies where post_id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'"],capture_output=True,text=True).stdout.strip()
 assert asuser(2,f"select display_name from hive_vintage_reply_author('{reply_id}','tech')")=='Member 2'
 assert asuser(1,f"select display_name from hive_vintage_reply_author('{reply_id}','legacy')")=='HIVE member'
 assert asuser(4,f"select count(*) from hive_vintage_reply_author('{reply_id}','tech')")=='0'
 print('PASS: reply identity honors selected HIVE and profile sharing.')
 assert asuser(1,"select display_name from hive_vintage_post_author('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','legacy')")=='Member 1'
 assert asuser(2,"select display_name from hive_vintage_post_author('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','tech')")=='HIVE member'
 assert asuser(2,"select count(*) from hive_vintage_post_author('cccccccc-cccc-4ccc-8ccc-cccccccccccc','tech')")=='0'
 run(p+['-c',"update profiles set profile_scope='all_hives' where id='00000000-0000-4000-8000-000000000001'"],stdout=subprocess.DEVNULL)
 assert asuser(2,"select display_name from hive_vintage_post_author('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','tech')")=='Member 1'
 run(p+['-c',"update hive_vintage_memberships set state='revoked' where user_id='00000000-0000-4000-8000-000000000001'"],stdout=subprocess.DEVNULL)
 assert asuser(1,"select count(*) from storage.objects")=='0'
 assert asuser(2,"select show_bee from hive_vintage_post_author('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','tech')")=='t'
 print('PASS: author identity follows vintage and HIVE sharing preferences; former members use the bee placeholder.')
 # Seed a separate 2027 board without making its future membership active.
 run(p+['-c',"insert into hive_vintage_config values ('11111111-1111-4111-8111-111111111111',2027,10),('22222222-2222-4222-8222-222222222222',2027,null); insert into hive_vintage_board_groups values (2027,'11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222'); insert into hive_vintage_boards(id,vintage,board_key) values ('dddddddd-dddd-4ddd-8ddd-dddddddddddd',2027,'help')"],stdout=subprocess.DEVNULL)
 seed="select hive_private.seed_2027_help('00000000-0000-4000-8000-000000000001')"
 assert run(p+['-c',seed],capture_output=True,text=True).stdout.strip()=='12'
 expected_help={1:'January: Meet the group',2:'February: Love Week',3:'March: Support women',4:'April: Native planting and pollinators',5:'May: Care for caregivers',6:'June: LGBTQIA+ community support',7:'July: Post-fireworks cleanup',8:'August: School supplies',9:'September: Collect meal containers',10:'October: Collect nonperishable food',11:'November: Thanksgiving meals',12:'December: Beanies and essentials satchels'}
 for month,title in expected_help.items():
  query="select title from hive_vintage_board_posts where board_id='dddddddd-dddd-4ddd-8ddd-dddddddddddd' and help_month="+str(month)
  assert run(p+['-c',query],capture_output=True,text=True).stdout.strip()==title,(month,title)
 for month in (3,4,5):
  query="select content like 'Proposed focus.%' from hive_vintage_board_posts where board_id='dddddddd-dddd-4ddd-8ddd-dddddddddddd' and help_month="+str(month)
  assert run(p+['-c',query],capture_output=True,text=True).stdout.strip()=='t',month
 assert run(p+['-c',seed],capture_output=True,text=True).stdout.strip()=='0'
 assert run(p+['-c',"select count(*) from hive_vintage_board_posts where board_id='dddddddd-dddd-4ddd-8ddd-dddddddddddd' and content like 'Proposed focus.%'"],capture_output=True,text=True).stdout.strip()=='3'
 asuser(1,seed,False)
 asuser(1,"insert into hive_vintage_board_posts(board_id,author_id,audience,title,help_month) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','00000000-0000-4000-8000-000000000001','both','fake month',1)",False)
 assert run(p+['-c',"select count(*) from hive_vintage_board_posts where board_id='dddddddd-dddd-4ddd-8ddd-dddddddddddd' and help_month is not null and content like '%Share ideas, links, updates, and photos%'"],capture_output=True,text=True).stdout.strip()=='12'
 print('PASS: all twelve agreed monthly topics seed once, the three proposed topics remain labeled, and members cannot claim annual slots.')
 # Carry only Approved posts and replies, exactly once, without membership.
 run(p+['-c',"insert into hive_vintage_boards(id,vintage,board_key) values ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',2026,'approved'),('ffffffff-ffff-4fff-8fff-ffffffffffff',2027,'approved'); insert into hive_vintage_board_posts(id,board_id,author_id,audience,title) values ('12345678-0000-4000-8000-000000000001','eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','00000000-0000-4000-8000-000000000001','both','Recommended'); insert into hive_vintage_board_replies(post_id,author_id,content) values ('12345678-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','Helpful')"],stdout=subprocess.DEVNULL)
 run(p+['-c',"update hive_vintage_board_posts set archived_at=now(), attachments='[1]'::jsonb where id='12345678-0000-4000-8000-000000000001'; insert into hive_vintage_board_replies(post_id,parent_reply_id,author_id,content,attachments) select post_id,id,author_id,'nested','[1]'::jsonb from hive_vintage_board_replies where post_id='12345678-0000-4000-8000-000000000001'"],stdout=subprocess.DEVNULL)
 run(p+['-c',"insert into hive_vintage_files(post_id,uploader_id,object_key,filename) values ('12345678-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','12345678-0000-4000-8000-000000000001/00000000-0000-4000-8000-000000000001/example','example.txt')"],stdout=subprocess.DEVNULL)
 carry="select posts_copied || ',' || replies_copied from hive_private.carry_forward_approved(2026,2027)"
 assert run(p+['-c',carry],capture_output=True,text=True).stdout.strip()=='1,2'
 assert run(p+['-c',carry],capture_output=True,text=True).stdout.strip()=='0,0'
 assert run(p+['-c',"select hive_private.queue_approved_file_copies(2026,2027)"],capture_output=True,text=True).stdout.strip()=='1'
 assert run(p+['-c',"select hive_private.queue_approved_file_copies(2026,2027)"],capture_output=True,text=True).stdout.strip()=='0'
 assert run(p+['-c',"select count(*) from hive_vintage_file_copy_jobs where status='pending'"],capture_output=True,text=True).stdout.strip()=='1'
 missing=subprocess.run(p+['-c',"select hive_private.complete_approved_file_copy((select id from hive_vintage_file_copy_jobs limit 1))"],capture_output=True,text=True)
 assert missing.returncode != 0 and 'Copied object not found' in missing.stderr
 run(p+['-c',"insert into storage.objects select 'hive-vintage-attachments',destination_key from hive_vintage_file_copy_jobs"],stdout=subprocess.DEVNULL)
 first=run(p+['-c',"select hive_private.complete_approved_file_copy((select id from hive_vintage_file_copy_jobs limit 1))"],capture_output=True,text=True).stdout.strip()
 second=run(p+['-c',"select hive_private.complete_approved_file_copy((select id from hive_vintage_file_copy_jobs limit 1))"],capture_output=True,text=True).stdout.strip()
 assert first == second
 assert run(p+['-c',"select count(*) from hive_vintage_file_copy_jobs where status='verified'"],capture_output=True,text=True).stdout.strip()=='1'
 print('PASS: file completion requires a stored object and is idempotent.')
 asuser(2,"select * from hive_vintage_file_copy_jobs",False)
 assert run(p+['-c',"select has_table_privilege('service_role','public.hive_vintage_file_copy_jobs','select') and has_table_privilege('service_role','public.hive_vintage_files','select')"],capture_output=True,text=True).stdout.strip()=='t'
 print('PASS: Approved file copy is queued once without prematurely publishing a file.')
 asuser(2,carry,False)
 assert run(p+['-c',"select count(*) from hive_vintage_board_posts where board_id='ffffffff-ffff-4fff-8fff-ffffffffffff'"],capture_output=True,text=True).stdout.strip()=='1'
 assert run(p+['-c',"select count(*) from hive_vintage_board_posts where board_id='ffffffff-ffff-4fff-8fff-ffffffffffff' and archived_at is not null and jsonb_array_length(attachments)=1"],capture_output=True,text=True).stdout.strip()=='1'
 assert run(p+['-c',"select count(*) from hive_vintage_board_replies r join hive_vintage_board_posts p on p.id=r.post_id where p.board_id='ffffffff-ffff-4fff-8fff-ffffffffffff' and r.parent_reply_id is not null and jsonb_array_length(r.attachments)=1"],capture_output=True,text=True).stdout.strip()=='1'
 assert run(p+['-c',"select count(*) from hive_vintage_memberships where vintage=2027"],capture_output=True,text=True).stdout.strip()=='0'
 print('PASS: Approved posts and replies carry once; membership does not carry over.')
 provision="select created_boards || ',' || created_help_threads from hive_private.provision_2027_shared_boards('11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','00000000-0000-4000-8000-000000000001')"
 assert run(p+['-c',provision],capture_output=True,text=True).stdout.strip()=='1,0'
 assert run(p+['-c',provision],capture_output=True,text=True).stdout.strip()=='0,0'
 asuser(2,provision,False)
 bad=subprocess.run(p+['-c',"select * from hive_private.provision_2027_shared_boards('22222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111','00000000-0000-4000-8000-000000000001')"],capture_output=True,text=True)
 assert bad.returncode != 0
 print('PASS: trusted provisioning is repeatable and rejects mismatched HIVE configuration.')
 run(p+['-c',"insert into public.events(id,event_date,community_id) values ('55555555-aaaa-4555-8555-555555555555','2027-02-14','11111111-1111-4111-8111-111111111111'),('66666666-aaaa-4666-8666-666666666666','2027-03-14','11111111-1111-4111-8111-111111111111'); select hive_private.link_2027_help_event('55555555-aaaa-4555-8555-555555555555',(select id from hive_vintage_board_posts where board_id='dddddddd-dddd-4ddd-8ddd-dddddddddddd' and help_month=2))"],stdout=subprocess.DEVNULL)
 bad_link=subprocess.run(p+['-c',"select hive_private.link_2027_help_event('66666666-aaaa-4666-8666-666666666666',(select id from hive_vintage_board_posts where board_id='dddddddd-dddd-4ddd-8ddd-dddddddddddd' and help_month=2))"],capture_output=True,text=True)
 assert bad_link.returncode != 0
 assert run(p+['-c',"select count(*) from hive_vintage_help_event_links"],capture_output=True,text=True).stdout.strip()=='1'
 print('PASS: only an explicitly linked event in the matching month is accepted.')
 # Preview is explicit, expires, and never survives membership revocation.
 run(p+['-c',"insert into hive_vintage_memberships(community_id,user_id,vintage,state,starts_at,ends_at) values ('11111111-1111-4111-8111-111111111111','00000000-0000-4000-8000-000000000004',2027,'active','2027-01-01 08:00+00','2028-01-01 08:00+00'); insert into hive_vintage_preview_grants values ('11111111-1111-4111-8111-111111111111','00000000-0000-4000-8000-000000000004',2027,now()-interval '1 hour',now()+interval '1 hour')"],stdout=subprocess.DEVNULL)
 assert asuser(4,"select count(*) from hive_vintage_resolve_board(2027,'legacy','help')")=='1'
 assert asuser(4,"select count(*) from hive_vintage_member_directory('11111111-1111-4111-8111-111111111111',2027)")=='1'
 assert asuser(4,"select count(*) from hive_vintage_my_memberships(2027)")=='1'
 assert asuser(2,"select count(*) from hive_vintage_my_memberships(2027)")=='0'
 assert asuser(4,"select role from hive_vintage_my_memberships(2027)")=='member'
 assert asuser(4,"select count(*) from hive_vintage_my_memberships(2026)")=='0'
 print('PASS: annual selection returns only the caller’s active configured memberships.')
 assert asuser(4,"select hive_vintage_selected_area(2027,'11111111-1111-4111-8111-111111111111')")=='legacy'
 assert asuser(2,"select coalesce(hive_vintage_selected_area(2027,'11111111-1111-4111-8111-111111111111'),'denied')")=='denied'
 assert run(p+['-c',"insert into app_feedback(id,vintage) values ('77777777-0000-4000-8000-000000000001',2027) returning vintage"],capture_output=True,text=True).stdout.splitlines()[0]=='2027'
 invalid_feedback=subprocess.run(p+['-c',"insert into app_feedback(id,vintage) values ('77777777-0000-4000-8000-000000000002',2025)"],capture_output=True,text=True)
 assert invalid_feedback.returncode!=0
 print('PASS: feedback annual context uses current selected membership and stores a valid vintage.')
 feedback_op='77777777-0000-4000-8000-000000000099'; feedback_actor='00000000-0000-4000-8000-000000000004'
 feedback_json='{"author_name":"Original name","author_email":"old@example.test","vintage":2027,"community_id":"11111111-1111-4111-8111-111111111111","kind":"bug","message":"Fixture feedback","attachments":[]}'
 feedback_sql=f"set role service_role; select feedback_id || '|' || created from hive_save_annual_feedback('{feedback_actor}','{feedback_op}','{feedback_json}'::jsonb)"
 feedback_first=run(p+['-c',feedback_sql],capture_output=True,text=True).stdout.splitlines()[-1]
 feedback_retry=run(p+['-c',feedback_sql],capture_output=True,text=True).stdout.splitlines()[-1]
 assert feedback_first.endswith('|true') and feedback_retry==feedback_first.replace('|true','|false')
 feedback_profile_retry=run(p+['-c',feedback_sql.replace('Original name','Updated name').replace('old@example.test','new@example.test')],capture_output=True,text=True).stdout.splitlines()[-1]
 assert feedback_profile_retry==feedback_retry
 feedback_id=feedback_first.split('|')[0]
 assert run(p+['-c',f"set role service_role; select hive_annual_feedback_attachment_owner('11111111-1111-4111-8111-111111111111','{feedback_id}')"],capture_output=True,text=True).stdout.splitlines()[-1]==feedback_actor
 asuser(4,f"select hive_annual_feedback_attachment_owner('11111111-1111-4111-8111-111111111111','{feedback_id}')",False)
 run(p+['-c',f"update app_feedback set author_id=null where id='{feedback_id}'"],stdout=subprocess.DEVNULL)
 assert run(p+['-c',f"set role service_role; select hive_annual_feedback_attachment_owner('11111111-1111-4111-8111-111111111111','{feedback_id}')"],capture_output=True,text=True).stdout.splitlines()[-1]==feedback_actor
 run(p+['-c',f"update app_feedback set author_id='{feedback_actor}' where id='{feedback_id}'"],stdout=subprocess.DEVNULL)
 assert run(p+['-c',"select author_name || '|' || author_email from app_feedback where message='Fixture feedback'"],capture_output=True,text=True).stdout.strip()=='Original name|old@example.test'
 feedback_conflict=subprocess.run(p+['-c',feedback_sql.replace('Fixture feedback','Changed feedback')],capture_output=True,text=True)
 assert feedback_conflict.returncode!=0
 asuser(4,f"select * from hive_save_annual_feedback('{feedback_actor}','{feedback_op}','{feedback_json}'::jsonb)",False)
 print('PASS: annual feedback retry returns one saved row, rejects changed payload and is service-only.')
 set_email="select * from hive_set_annual_notification_preference('11111111-1111-4111-8111-111111111111',2027,'meeting','email',true)"
 set_sms="select * from hive_set_annual_notification_preference('11111111-1111-4111-8111-111111111111',2027,'meeting','sms',true)"
 assert asuser(4,set_email)=='t|f'
 assert asuser(4,set_sms)=='t|t'
 assert asuser(4,set_email)=='t|t'
 asuser(2,set_email,False)
 asuser(4,set_email.replace("'email'","'invalid'"),False)
 asuser(4,set_email.replace("'email'",'null'),False)
 print('PASS: annual notification channel choices are owner-scoped and preserve the other channel.')
 eligibility="select hive_annual_notice_preference_allows('00000000-0000-4000-8000-000000000004','11111111-1111-4111-8111-111111111111',2027,'meeting','sms')"
 asuser(4,eligibility,False)
 def service_check(query):return run(p+['-c','set role service_role; '+query],capture_output=True,text=True).stdout.splitlines()[-1]
 assert service_check(eligibility)=='t'
 assert service_check(eligibility.replace("'meeting'","'board'"))=='f'
 assert service_check(eligibility.replace("'sms'","'invalid'"))=='f'
 run(p+['-c',"update hive_vintage_preview_grants set expires_at=now()-interval '1 minute' where community_id='11111111-1111-4111-8111-111111111111' and vintage=2027 and user_id='00000000-0000-4000-8000-000000000004'"],stdout=subprocess.DEVNULL)
 assert service_check(eligibility)=='f'
 run(p+['-c',"update hive_vintage_preview_grants set expires_at=now()+interval '1 hour' where community_id='11111111-1111-4111-8111-111111111111' and vintage=2027 and user_id='00000000-0000-4000-8000-000000000004'"],stdout=subprocess.DEVNULL)
 assert service_check(eligibility.replace('11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222'))=='f'
 assert asuser(4,set_sms.replace('true','false'))=='t|f'
 assert service_check(eligibility)=='f'
 assert asuser(4,set_sms)=='t|t'
 run(p+['-c',"update hive_vintage_memberships set state='revoked' where community_id='11111111-1111-4111-8111-111111111111' and vintage=2027 and user_id='00000000-0000-4000-8000-000000000004'"],stdout=subprocess.DEVNULL)
 assert service_check(eligibility)=='f'
 run(p+['-c',"update hive_vintage_memberships set state='active' where community_id='11111111-1111-4111-8111-111111111111' and vintage=2027 and user_id='00000000-0000-4000-8000-000000000004'"],stdout=subprocess.DEVNULL)
 print('PASS: trusted notification preference check fails closed on disabled, wrong HIVE, invalid channel and revoked access.')
 enable_all="select count(*) from hive_set_all_annual_preferences('11111111-1111-4111-8111-111111111111',2027,true) where email_enabled and sms_enabled"
 assert asuser(4,enable_all)=='4'
 assert asuser(4,enable_all)=='4'
 before_revisions=asuser(4,"select email_revision || '|' || sms_revision from hive_vintage_notification_preferences where activity='meeting' and user_id='00000000-0000-4000-8000-000000000004' and vintage=2027")
 disable_all=enable_all.replace(',2027,true)',',2027,false)').replace('where email_enabled and sms_enabled','where not email_enabled and not sms_enabled')
 assert asuser(4,disable_all)=='4'
 after_revisions=asuser(4,"select email_revision || '|' || sms_revision from hive_vintage_notification_preferences where activity='meeting' and user_id='00000000-0000-4000-8000-000000000004' and vintage=2027")
 assert [int(x) for x in after_revisions.split('|')]==[int(x)+1 for x in before_revisions.split('|')]
 assert asuser(4,disable_all)=='4'
 assert asuser(4,enable_all)=='4'
 asuser(2,enable_all,False)
 asuser(4,enable_all.replace('11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222'),False)
 run(p+['-c',"delete from hive_vintage_notification_preferences where community_id='11111111-1111-4111-8111-111111111111' and user_id='00000000-0000-4000-8000-000000000004' and activity<>'meeting'"],stdout=subprocess.DEVNULL)
 print('PASS: member can enable all annual choices only for their own active HIVE; repeat is safe.')
 asuser(4,"insert into hive_vintage_availability(community_id,vintage,user_id,kind,start_date,end_date,note) values ('11111111-1111-4111-8111-111111111111',2027,'00000000-0000-4000-8000-000000000004','away','2027-02-10','2027-02-12','Out of town')")
 assert asuser(4,"select count(*) from hive_vintage_availability")=='1'
 asuser(4,"insert into hive_vintage_availability(community_id,vintage,user_id,kind,start_date,end_date) values ('11111111-1111-4111-8111-111111111111',2027,'00000000-0000-4000-8000-000000000004','away','2027-12-31','2028-01-01')")
 asuser(4,"insert into hive_vintage_availability(community_id,vintage,user_id,kind,start_date,end_date) values ('11111111-1111-4111-8111-111111111111',2027,'00000000-0000-4000-8000-000000000004','away','2026-12-31','2027-01-01')")
 asuser(4,"insert into hive_vintage_availability(community_id,vintage,user_id,kind,start_date,end_date) values ('11111111-1111-4111-8111-111111111111',2027,'00000000-0000-4000-8000-000000000004','away','2028-01-01','2028-01-02')",False)
 asuser(2,"insert into hive_vintage_availability(community_id,vintage,user_id,kind,start_date,end_date) values ('11111111-1111-4111-8111-111111111111',2027,'00000000-0000-4000-8000-000000000004','away','2027-02-10','2027-02-12')",False)
 print('PASS: availability is limited to the annual HIVE and the owner.')

 asuser(2,"select * from hive_vintage_member_directory('11111111-1111-4111-8111-111111111111',2027)",False)

 # Exercise the exact direct monthly lookup used by the meeting guide under RLS.
 monthly_lookup="select count(*) from hive_vintage_board_posts where board_id=(select id from hive_vintage_boards where vintage=2027 and board_key='help') and help_month=4 and archived_at is null"
 assert asuser(4,monthly_lookup)=='1'
 assert asuser(2,monthly_lookup)=='0'
 run(p+['-c',"update hive_vintage_board_posts set archived_at=now() where board_id='dddddddd-dddd-4ddd-8ddd-dddddddddddd' and help_month=4"],stdout=subprocess.DEVNULL)
 assert asuser(4,monthly_lookup)=='0'
 run(p+['-c',"update hive_vintage_board_posts set archived_at=null where board_id='dddddddd-dddd-4ddd-8ddd-dddddddddddd' and help_month=4"],stdout=subprocess.DEVNULL)
 print('PASS: monthly Help lookup respects annual membership and hides archived threads.')
 assert asuser(4,"select count(*) from hive_vintage_help_event_links")=='1'
 run(p+['-c',"select hive_private.link_vintage_event('55555555-aaaa-4555-8555-555555555555','11111111-1111-4111-8111-111111111111',2027)"],stdout=subprocess.DEVNULL)
 run(p+['-c',"drop policy fixture_event_read on events"],stdout=subprocess.DEVNULL)
 assert asuser(4,"select count(*) from events where id='55555555-aaaa-4555-8555-555555555555'")=='1'
 assert asuser(4,"select count(*) from events where id='66666666-aaaa-4666-8666-666666666666'")=='0'
 assert asuser(2,"select count(*) from events where id='55555555-aaaa-4555-8555-555555555555'")=='0'
 # Mirror the meeting guide's annual IDs and dated event lookup.
 guide_events="select count(*) from events where community_id='11111111-1111-4111-8111-111111111111' and id in (select event_id from hive_vintage_event_links where community_id='11111111-1111-4111-8111-111111111111' and vintage=2027) and event_date between '2027-02-01' and '2027-12-31' and (status is null or status='scheduled')"
 assert asuser(4,guide_events)=='1'
 assert asuser(2,guide_events)=='0'
 assert asuser(4,guide_events.replace('2027-02-01','2027-03-01'))=='0'
 if os.environ.get('HIVE_POSTGREST_BIN'):
  run(p+['-c',"create or replace function auth.uid() returns uuid language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claim.sub',true),''),(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub'))::uuid$$"],stdout=subprocess.DEVNULL)
  run(['python3',pathlib.Path(__file__).resolve().parent/'test-local-postgrest-events.py',os.environ['HIVE_POSTGREST_BIN'],b/'psql',sock])
 print('PASS: meeting event lookup respects selected vintage, membership and date.')
 run(p+['-c',"create policy fixture_legacy_broad_read on events for select to authenticated using (true)"],stdout=subprocess.DEVNULL)
 assert asuser(2,"select count(*) from events where id='55555555-aaaa-4555-8555-555555555555'")=='0'
 assert asuser(2,"select count(*) from events where id='66666666-aaaa-4666-8666-666666666666'")=='1'
 assert asuser(4,"select count(*) from events where id='55555555-aaaa-4555-8555-555555555555'")=='1'


 assert asuser(4,"select count(*) from hive_vintage_event_links")=='1'
 run(p+['-c',"update events set event_date='2028-02-14' where id='55555555-aaaa-4555-8555-555555555555'"],stdout=subprocess.DEVNULL)
 assert asuser(4,"select count(*) from hive_vintage_event_links")=='0'
 run(p+['-c',"update events set event_date='2027-02-14' where id='55555555-aaaa-4555-8555-555555555555'"],stdout=subprocess.DEVNULL)

 asuser(4,"select hive_private.link_vintage_event('55555555-aaaa-4555-8555-555555555555','11111111-1111-4111-8111-111111111111',2027)",False)
 bad_event=subprocess.run(p+['-c',"select hive_private.link_vintage_event('66666666-aaaa-4666-8666-666666666666','22222222-2222-4222-8222-222222222222',2027)"],capture_output=True,text=True)
 assert bad_event.returncode!=0
 print('PASS: annual event links require matching HIVE and year and cannot be member-created.')
 create_event="select hive_create_annual_event('11111111-1111-4111-8111-111111111111',2027,'abcdabcd-0000-4000-8000-000000000005','{\"title\":\"Garden day\",\"event_date\":\"2027-03-15\"}'::jsonb)"
 created=asuser(4,create_event)
 assert asuser(4,create_event)==created
 assert asuser(4,f"select count(*) from hive_vintage_event_links where event_id='{created}'")=='1'
 run(p+['-c',f"update events set event_type='meeting' where id='{created}'"],stdout=subprocess.DEVNULL)
 update=f"select hive_save_meeting_update('11111111-1111-4111-8111-111111111111',2027,'{created}','abcdabcd-0000-4000-8000-000000000012',0,'{{\"progress\":\"Building\",\"obstacles\":\"Stuck\",\"priorities\":\"Next\",\"help\":\"Feedback\"}}'::jsonb)"
 assert asuser(4,update)=='1'
 assert asuser(4,update)=='1'
 asuser(4,update.replace('Building','Changed'),False)
 asuser(4,update.replace('000000000012','000000000013'),False)
 newer=update.replace('000000000012','000000000014').replace("',0,'{", "',1,'{").replace('Building','Newer work')
 assert asuser(4,newer)=='2'
 assert asuser(4,update)=='1'
 assert asuser(4,f"select count(*) from hive_vintage_meeting_updates where event_id='{created}' and progress='Newer work' and version=2")=='1'

 asuser(2,update,False)
 assert asuser(4,f"select count(*) from hive_vintage_meeting_updates where event_id='{created}' and progress='Newer work'")=='1'
 assert asuser(2,f"select count(*) from hive_vintage_meeting_updates where event_id='{created}'")=='0'
 print('PASS: annual meeting updates are member-scoped, versioned and retry-safe.')
 news=f"select hive_save_meeting_news('11111111-1111-4111-8111-111111111111',2027,'{created}','abcdabcd-0000-4000-8000-000000000015',0,'Hello HIVE')"
 asuser(4,news,False)
 run(p+['-c',"insert into hive_vintage_administrators(membership_id) select id from hive_vintage_memberships where community_id='11111111-1111-4111-8111-111111111111' and vintage=2027 and user_id='00000000-0000-4000-8000-000000000004'"],stdout=subprocess.DEVNULL)

 assert asuser(4,"select count(*) from hive_annual_feedback_recovery('11111111-1111-4111-8111-111111111111')")=='1'
 asuser(2,"select * from hive_annual_feedback_recovery('11111111-1111-4111-8111-111111111111')",False)
 asuser(4,"select * from hive_annual_feedback_recovery('22222222-2222-4222-8222-222222222222')",False)
 asuser(4,"select * from hive_annual_feedback_recovery('11111111-1111-4111-8111-111111111111',now(),null)",False)
 print('PASS: annual feedback recovery requires both owner and selected-HIVE admin access.')
 run(['node',pathlib.Path(__file__).resolve().parent/'test-annual-feedback-db.cjs',b/'psql',sock])
 mark_feedback=f"select hive_mark_annual_feedback_read('11111111-1111-4111-8111-111111111111','{feedback_first.split(chr(124))[0]}')"
 asuser(2,mark_feedback,False)
 assert asuser(4,mark_feedback)=='read'
 assert asuser(4,mark_feedback)=='read'
 review_id=feedback_first.split(chr(124))[0]
 review=f"select hive_set_annual_feedback_review('11111111-1111-4111-8111-111111111111','{review_id}',0,'approved','Ready for a fix','abcdabcd-0000-4000-8000-000000000091')"
 asuser(2,review,False)
 asuser(4,review.replace("'approved'","'completed'"),False)
 assert asuser(4,review)=='1'
 assert asuser(4,review)=='1'
 asuser(4,review.replace('Ready for a fix','Changed'),False)
 asuser(4,review.replace('000000000091','000000000092'),False)
 assert asuser(4,f"select state||':'||version from hive_annual_feedback_review('11111111-1111-4111-8111-111111111111','{review_id}')")=='approved:1'
 asuser(2,f"select * from hive_annual_feedback_review('11111111-1111-4111-8111-111111111111','{review_id}')",False)
 complete=review.replace(',0,',',1,').replace("'approved'","'completed'").replace('Ready for a fix','Verified in staging').replace('000000000091','000000000093')
 assert asuser(4,complete)=='2'
 assert asuser(4,complete)=='2'
 assert asuser(4,f"select state||':'||version from hive_annual_feedback_review('11111111-1111-4111-8111-111111111111','{review_id}')")=='completed:2'
 reopen=review.replace(',0,',',2,').replace('Ready for a fix','Needs another fix').replace('000000000091','000000000094')
 assert asuser(4,reopen)=='3'
 assert asuser(4,reopen)=='3'
 decline=review.replace(',0,',',3,').replace("'approved'","'declined'").replace('Ready for a fix','Changed my decision').replace('000000000091','000000000095')
 assert asuser(4,decline)=='4'
 reconsider=review.replace(',0,',',4,').replace('Ready for a fix','Reconsidered').replace('000000000091','000000000096')
 assert asuser(4,reconsider)=='5'
 assert asuser(4,f"select state||':'||version from hive_annual_feedback_review('11111111-1111-4111-8111-111111111111','{review_id}')")=='approved:5'
 assert run(p+['-tAc',f"select count(*) from hive_private.hive_feedback_review_operations where feedback_id='{review_id}'"],capture_output=True,text=True).stdout.strip()=='5'
 history=f"select state||':'||version||':'||note from hive_annual_feedback_review_history('11111111-1111-4111-8111-111111111111','{review_id}') order by version"
 assert asuser(4,f"select count(*) from hive_annual_feedback_review_history('11111111-1111-4111-8111-111111111111','{review_id}')")=='5'
 assert asuser(4,f"select count(*) from hive_annual_feedback_review_history('11111111-1111-4111-8111-111111111111','{review_id}',3)")=='2'
 assert asuser(4,f"select note from hive_annual_feedback_review_history('11111111-1111-4111-8111-111111111111','{review_id}') where version=2")=='Verified in staging'
 asuser(2,history,False)
 asuser(4,f"select * from hive_annual_feedback_review_history('22222222-2222-4222-8222-222222222222','{review_id}')",False)
 asuser(4,f"select * from hive_annual_feedback_review_history('11111111-1111-4111-8111-111111111111','{review_id}',0)",False)
 asuser(4,complete.replace('000000000093','000000000097'),False)
 print('PASS: owner review requires approval before evidenced completion and preserves retry identity.')
 run(p+['-c',"update app_feedback set status='done' where message='Fixture feedback'"],stdout=subprocess.DEVNULL)
 assert asuser(4,mark_feedback)=='done'
 print('PASS: only the selected HIVE owner can mark feedback read; retries do not undo done.')


 run(p+['-c',"insert into auth.users values ('00000000-0000-4000-8000-000000000003','invitee@example.org',now()),('00000000-0000-4000-8000-000000000002','wrong@example.org',now())"],stdout=subprocess.DEVNULL)
 run(p+['-c',"insert into meetings(id,community_id,date) values ('87654321-0000-4000-8000-000000000001','11111111-1111-4111-8111-111111111111','2025-07-17')"],stdout=subprocess.DEVNULL)
 link="select hive_link_annual_packet('11111111-1111-4111-8111-111111111111',2027,'2025-07-17','https://drive.google.com/drive/folders/fixture')"
 asuser(2,link,False)
 assert asuser(4,link)=='87654321-0000-4000-8000-000000000001'
 assert asuser(4,link)=='87654321-0000-4000-8000-000000000001'
 assert asuser(4,"select count(*) from hive_vintage_packet_page('11111111-1111-4111-8111-111111111111',2027,null,null) where meeting_id='87654321-0000-4000-8000-000000000001'")=='1'
 run(p+['-c',"insert into meetings(id,community_id,date) values ('87654321-0000-4000-8000-000000000003','11111111-1111-4111-8111-111111111111','2026-07-17'); insert into hive_vintage_meeting_packets(community_id,vintage,meeting_id,packet_url) values ('11111111-1111-4111-8111-111111111111',2026,'87654321-0000-4000-8000-000000000003','https://drive.google.com/drive/folders/history')"],stdout=subprocess.DEVNULL)
 history="select count(*) from hive_vintage_packet_page('11111111-1111-4111-8111-111111111111',2027,null,null) where meeting_id='87654321-0000-4000-8000-000000000003'"
 assert asuser(4,history)=='1'
 assert asuser(2,history)=='0'
 run(p+['-c',"insert into hive_vintage_meeting_packets(community_id,vintage,meeting_id,packet_url) values ('11111111-1111-4111-8111-111111111111',2027,'87654321-0000-4000-8000-000000000003','https://drive.google.com/drive/folders/current')"],stdout=subprocess.DEVNULL)
 assert asuser(4,history)=='1'
 assert asuser(4,history.replace('count(*)','packet_url'))=='https://drive.google.com/drive/folders/current'
 print('PASS: 2027 members can list same-HIVE historical packets once; another HIVE is denied.')
 asuser(4,link.replace('/fixture','/other'),False)
 asuser(4,link.replace('drive.google.com/drive/folders/fixture','example.org/fixture'),False)
 run(p+['-c',"insert into meetings(id,community_id,date) values ('87654321-0000-4000-8000-000000000002','11111111-1111-4111-8111-111111111111','2025-07-17')"],stdout=subprocess.DEVNULL)
 asuser(4,link,False)
 run(p+['-c',"alter function hive_private.hive_packet_source_date_ready() rename to hive_packet_source_date_ready_temporarily_missing"],stdout=subprocess.DEVNULL)
 unfinished=subprocess.run(p+['-c',"set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',false); select * from hive_find_annual_packet_meetings('11111111-1111-4111-8111-111111111111',2027,'2025-07-16')"],capture_output=True,text=True)
 assert unfinished.returncode!=0 and 'Packet matching is not ready' in unfinished.stderr
 unfinished_link=subprocess.run(p+['-c',"set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',false); select hive_link_annual_packet_match('11111111-1111-4111-8111-111111111111',2027,'2025-07-16','87654321-0000-4000-8000-000000000001','https://drive.google.com/drive/folders/fixture')"],capture_output=True,text=True)
 assert unfinished_link.returncode!=0 and 'Packet matching is not ready' in unfinished_link.stderr
 run(p+['-c',"alter function hive_private.hive_packet_source_date_ready_temporarily_missing() rename to hive_packet_source_date_ready"],stdout=subprocess.DEVNULL)
 run(p+['-c',"insert into meetings(id,community_id,date,archived_at) values ('87654321-0000-4000-8000-000000000004','11111111-1111-4111-8111-111111111111','2024-06-10',now())"],stdout=subprocess.DEVNULL)
 archived_find="select count(*) from hive_find_annual_packet_meetings('11111111-1111-4111-8111-111111111111',2027,'2024-06-10') where meeting_id='87654321-0000-4000-8000-000000000004'"
 assert asuser(4,archived_find)=='1'
 asuser(2,archived_find,False)
 archived_link="select hive_link_annual_packet_match('11111111-1111-4111-8111-111111111111',2027,'2024-06-10','87654321-0000-4000-8000-000000000004','https://drive.google.com/drive/folders/archivedfixture')"
 asuser(2,archived_link,False)
 assert asuser(4,archived_link)=='87654321-0000-4000-8000-000000000004'
 assert asuser(4,"select count(*) from hive_vintage_packet_page('11111111-1111-4111-8111-111111111111',2027,null,null) where meeting_id='87654321-0000-4000-8000-000000000004'")=='1'
 print('PASS: annual admins can match archived same-HIVE meetings; another HIVE is denied.')
 find="select meeting_date||':'||meeting_id from hive_find_annual_packet_meetings('11111111-1111-4111-8111-111111111111',2027,'2025-07-16')"
 assert asuser(4,find.replace("meeting_date||':'||meeting_id","count(*)").replace("2025-07-16')","2025-07-16') where meeting_id='87654321-0000-4000-8000-000000000001'"))=='1'
 asuser(2,find,False)
 explicit="select hive_link_annual_packet_match('11111111-1111-4111-8111-111111111111',2027,'2025-07-16','87654321-0000-4000-8000-000000000001','https://drive.google.com/drive/folders/fixture')"
 assert asuser(4,explicit)=='87654321-0000-4000-8000-000000000001'
 assert asuser(4,"select meeting_date from hive_vintage_packet_page('11111111-1111-4111-8111-111111111111',2027,null,null) where meeting_id='87654321-0000-4000-8000-000000000001'")=='2025-07-16'
 asuser(4,explicit.replace('2025-07-16','2025-07-17'),False)
 run(p+['-c',"insert into hive_vintage_meeting_packets(community_id,vintage,meeting_id,packet_url) values ('11111111-1111-4111-8111-111111111111',2026,'87654321-0000-4000-8000-000000000002','https://drive.google.com/drive/folders/old')"],stdout=subprocess.DEVNULL)
 newer="select hive_link_annual_packet_match('11111111-1111-4111-8111-111111111111',2027,'2025-07-18','87654321-0000-4000-8000-000000000002','https://drive.google.com/drive/folders/new')"
 asuser(4,newer)
 assert asuser(4,"select count(*) from hive_vintage_packet_page('11111111-1111-4111-8111-111111111111',2027,'2025-07-18','87654321-0000-4000-8000-000000000002') where meeting_id='87654321-0000-4000-8000-000000000002'")=='0'
 asuser(2,explicit,False)
 asuser(4,explicit.replace('2025-07-16','2025-07-14'),False)
 asuser(4,explicit.replace('/fixture','/different'),False)
 print('PASS: annual admins can explicitly match an adjacent-date packet without crossing HIVE or overwriting a link.')
 print('PASS: annual packet links require annual admin, a unique matching meeting and a Drive folder; retries cannot overwrite links.')
 treasurer="select hive_set_annual_treasurer('11111111-1111-4111-8111-111111111111',2027,null,'00000000-0000-4000-8000-000000000004','abcdabcd-0000-4000-8000-000000000081')"
 asuser(2,treasurer,False)
 assert asuser(4,treasurer)=='t'
 assert asuser(4,treasurer)=='t'
 assert asuser(4,"select hive_annual_treasurer('11111111-1111-4111-8111-111111111111',2027)")=='00000000-0000-4000-8000-000000000004'
 asuser(4,treasurer.replace('000000000081','000000000082').replace("null,'00000000-0000-4000-8000-000000000004'","null,'00000000-0000-4000-8000-000000000002'"),False)
 clear="select hive_set_annual_treasurer('11111111-1111-4111-8111-111111111111',2027,'00000000-0000-4000-8000-000000000004',null,'abcdabcd-0000-4000-8000-000000000083')"
 assert asuser(4,clear)=='t'
 assert asuser(4,treasurer)=='t'
 assert asuser(4,"select coalesce(hive_annual_treasurer('11111111-1111-4111-8111-111111111111',2027)::text,'none')")=='none'
 print('PASS: treasurer assignment is annual-admin scoped, conflict-aware, and replay safe.')
 run(p+['-c',"insert into waitlist(id,name,email,created_at,interested_in,interest_slugs,status) select ('98765432-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,'Fixture',i||'@example.invalid',now(),'default',array['default'],'new' from generate_series(1,25) i; insert into waitlist values ('98765432-0000-4000-8000-000000000099','Tech','tech@example.invalid',null,now(),'tech',array['tech'],'new'),('98765432-0000-4000-8000-000000000098','Done','done@example.invalid',null,now(),'default',array['default'],'joined')"],stdout=subprocess.DEVNULL)
 interest="select * from hive_annual_interest_page('11111111-1111-4111-8111-111111111111',2027,null,null)"
 asuser(2,interest,False)
 assert asuser(4,"select count(*) from hive_annual_interest_page('11111111-1111-4111-8111-111111111111',2027,null,null)")=='20'
 assert asuser(4,"select count(*) from hive_annual_interest_page('11111111-1111-4111-8111-111111111111',2027,null,null) where email='tech@example.invalid' or email='done@example.invalid'")=='0'
 cursor=asuser(4,"select first_recorded_at||'|'||interest_id from hive_annual_interest_page('11111111-1111-4111-8111-111111111111',2027,null,null) offset 19 limit 1")
 when,last=cursor.split('|')
 assert asuser(4,f"select count(*) from hive_annual_interest_page('11111111-1111-4111-8111-111111111111',2027,'{when}','{last}')")=='5'
 asuser(4,"select * from hive_annual_interest_page('11111111-1111-4111-8111-111111111111',2027,now(),null)",False)
 print('PASS: existing interest review is annual-admin scoped, matches the selected HIVE and pages without classifying vintages.')
 decide="select hive_decide_annual_interest('11111111-1111-4111-8111-111111111111',2027,'98765432-0000-4000-8000-000000000025','approved_for_invite',0,'abcdabcd-0000-4000-8000-000000000082')"
 asuser(2,decide,False)
 assert asuser(4,decide)=='1'
 assert asuser(4,decide)=='1'
 asuser(4,decide.replace('approved_for_invite','not_moving_forward'),False)
 asuser(4,decide.replace('000000000082','000000000083').replace('approved_for_invite','not_moving_forward'),False)
 assert asuser(4,"select decision||'|'||version from hive_annual_interest_page('11111111-1111-4111-8111-111111111111',2027,null,null) where interest_id='98765432-0000-4000-8000-000000000025'")=='approved_for_invite|1'
 assert run(p+['-c',"select status from waitlist where id='98765432-0000-4000-8000-000000000025'"],capture_output=True,text=True).stdout.strip()=='new'
 print('PASS: annual interest decisions are scoped, conflict-safe, retry-safe and do not invite or alter the waitlist.')

 assert run(p+['-c',"select hive_private.hive_2027_interest_open('legacy','2027-01-01 07:59:59+00')"],capture_output=True,text=True).stdout.strip()=='t'
 assert run(p+['-c',"select hive_private.hive_2027_interest_open('legacy','2027-01-01 08:00:00+00')"],capture_output=True,text=True).stdout.strip()=='f'
 assert run(p+['-c',"select hive_private.hive_2027_interest_open('tech','2027-01-01 08:00:00+00')"],capture_output=True,text=True).stdout.strip()=='t'
 assert run(p+['-c',"select hive_private.hive_2027_interest_open('tech','2028-01-01 08:00:00+00')"],capture_output=True,text=True).stdout.strip()=='f'
 submit="select hive_submit_2027_interest('legacy','New@Example.invalid','Fixture','Original')"
 asuser(4,submit,False)
 assert service_check(submit)=='unavailable'
 run(p+['-c',"insert into hive_private.hive_interest_intake_limits values ('legacy',3600,100),('tech',3600,100)"],stdout=subprocess.DEVNULL)
 asuser(4,'select * from hive_private.hive_interest_intake_limits',False)
 assert service_check(submit)=='received'
 assert service_check(submit.replace('Original','Overwrite'))=='received'
 assert asuser(4,"select count(*) from hive_annual_new_interest_page('11111111-1111-4111-8111-111111111111',2027,null,null)")=='1'
 assert asuser(4,"select message from hive_annual_new_interest_page('11111111-1111-4111-8111-111111111111',2027,null,null)")=='Original'
 asuser(2,"select * from hive_annual_new_interest_page('11111111-1111-4111-8111-111111111111',2027,null,null)",False)
 annual_interest=asuser(4,"select interest_id from hive_annual_new_interest_page('11111111-1111-4111-8111-111111111111',2027,null,null)")
 annual_decision=f"select hive_decide_new_annual_interest('11111111-1111-4111-8111-111111111111',2027,'{annual_interest}','approved_for_invite',0,'abcdabcd-0000-4000-8000-000000000080')"
 asuser(2,annual_decision,False)
 assert asuser(4,annual_decision)=='1'
 assert asuser(4,annual_decision)=='1'
 asuser(4,annual_decision.replace('000000000080','000000000079').replace('approved_for_invite','not_moving_forward'),False)
 assert asuser(4,"select decision||'|'||version from hive_annual_new_interest_page('11111111-1111-4111-8111-111111111111',2027,null,null)")=='approved_for_invite|1'
 assert run(p+['-c',"select count(*) from hive_private.hive_annual_invites"],capture_output=True,text=True).stdout.strip()=='0'
 print('PASS: dated 2027 interest decisions are scoped, conflict-safe and do not issue invitations.')
 interest_invite=f"select hive_invite_from_new_annual_interest('11111111-1111-4111-8111-111111111111',2027,'{annual_interest}',1,'abcdabcd-0000-4000-8000-000000000098',now()+interval '10 days',false)"
 # A fixed expiration is required for an identical retry.
 interest_invite=interest_invite.replace("now()+interval '10 days'","'2026-12-15 12:00+00'::timestamptz")
 asuser(2,interest_invite,False)
 asuser(4,interest_invite.replace(',1,',',2,'),False)
 interest_token=asuser(4,interest_invite)
 assert asuser(4,interest_invite)==interest_token
 assert service_check(f"select hive_annual_invite_matches('{interest_token}','new@example.invalid')")=='t'
 assert asuser(4,f"select approval_changed from hive_annual_invitation_list('11111111-1111-4111-8111-111111111111',2027) where token='{interest_token}'")=='f'
 partial=run(p+['-tAc',f"begin; drop function hive_private.hive_invitation_setup_ready(); set role service_role; select hive_annual_invite_matches('{interest_token}','new@example.invalid'); rollback"],capture_output=True,text=True).stdout.splitlines()
 assert 'f' in partial
 partial_list=subprocess.run(p+['-c',"begin; drop function hive_private.hive_invitation_setup_ready(); set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',false); select * from hive_annual_invitation_list('11111111-1111-4111-8111-111111111111',2027)"],capture_output=True,text=True)
 assert partial_list.returncode!=0 and '2027 invitation setup incomplete' in partial_list.stderr
 partial_create=subprocess.run(p+['-c',"begin; drop function hive_private.hive_invitation_setup_ready(); set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',false); select hive_create_annual_invite('11111111-1111-4111-8111-111111111111',2027,'abcdabcd-0000-4000-8000-000000000099','partial@example.invalid',now()+interval '1 day',false)"],capture_output=True,text=True)
 assert partial_create.returncode!=0 and '2027 invitation setup incomplete' in partial_create.stderr
 assert run(p+['-tAc',f"select count(*) from hive_private.hive_interest_invitation_links l join hive_private.hive_annual_invites i on i.token=l.invite_token where l.interest_id='{annual_interest}' and i.email='new@example.invalid' and l.decision_version=1"],capture_output=True,text=True).stdout.strip()=='1'
 invitee_setup="insert into profiles(id,name) values ('00000000-0000-4000-8000-000000000005','New member'); insert into auth.users values ('00000000-0000-4000-8000-000000000005','new@example.invalid',now());"
 invitee_identity="set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000005',false);"
 acceptance=f"select count(*) from hive_accept_annual_invite('{interest_token}',md5('fixture creed'));"
 asuser(2,acceptance,False)
 journey=run(p+['-tAc',f"begin; {invitee_setup} {invitee_identity} {acceptance} {acceptance} reset role; select count(*) from hive_vintage_memberships where user_id='00000000-0000-4000-8000-000000000005' and vintage=2027 and state='active'; select count(*) from hive_private.hive_annual_creed_acceptances where invite_token='{interest_token}'; rollback"],capture_output=True,text=True).stdout.splitlines()
 assert journey.count('1')==4
 run(p+['-c',f"begin; update hive_private.hive_annual_invites set accepted_at=now(),accepted_by='00000000-0000-4000-8000-000000000003' where token='{interest_token}'; rollback"],stdout=subprocess.DEVNULL)
 asuser(4,interest_invite.replace('000000000098','000000000099'),False)
 changed=annual_decision.replace(',0,',',1,').replace('approved_for_invite','not_moving_forward').replace('000000000080','000000000100')
 assert asuser(4,changed)=='2'
 asuser(4,interest_invite,False)
 assert service_check(f"select hive_annual_invite_matches('{interest_token}','new@example.invalid')")=='f'
 assert asuser(4,f"select approval_changed from hive_annual_invitation_list('11111111-1111-4111-8111-111111111111',2027) where token='{interest_token}'")=='t'
 denied_journey=subprocess.run(p+['-c',f"begin; {invitee_setup} {invitee_identity} {acceptance}"],capture_output=True,text=True)
 assert denied_journey.returncode!=0 and 'Invitation unavailable' in denied_journey.stderr
 rejected=subprocess.run(p+['-c',f"update hive_private.hive_annual_invites set accepted_at=now(),accepted_by='00000000-0000-4000-8000-000000000003' where token='{interest_token}'"],capture_output=True,text=True)
 assert rejected.returncode!=0 and 'Invitation approval changed' in rejected.stderr
 assert run(p+['-tAc',f"select count(*) from hive_private.hive_annual_invites where token='{interest_token}' and accepted_at is null"],capture_output=True,text=True).stdout.strip()=='1'
 run(p+['-c',"update hive_private.hive_interest_intake_limits set max_submissions=2 where area='legacy'"],stdout=subprocess.DEVNULL)
 intake_workers=[subprocess.Popen(p+['-tAc',f"set role service_role; select hive_submit_2027_interest('legacy','race{index}@example.invalid','Fixture','Concurrent')"],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True) for index in range(2)]
 intake_results=[]
 for worker in intake_workers:
  output,error=worker.communicate(timeout=15);assert worker.returncode==0,(output,error);intake_results.append(output.splitlines()[-1])
 assert sorted(intake_results)==['busy','received'],intake_results
 assert service_check(submit)=='busy'
 print('PASS: missing intake limit fails closed and simultaneous requests respect the configured shared limit.')
 print('PASS: approved annual interest links an invitation to the exact request, rejects stale approval and sends no message.')
 print('PASS: annual intake cutoff, private service write, deduplication and HIVE-scoped admin read.')
 invite="select hive_create_annual_invite('11111111-1111-4111-8111-111111111111',2027,'abcdabcd-0000-4000-8000-000000000028','invitee@example.org','2026-12-15 12:00+00',true)"
 pending_invite=invite.replace('000000000028','000000000029').replace('invitee@example.org','pending@example.org')
 pending_token=asuser(4,pending_invite)
 assert asuser(4,pending_invite)==pending_token
 asuser(4,pending_invite.replace('000000000029','000000000030'),False)
 assert asuser(4,f"select count(*) from hive_annual_invitation_list('11111111-1111-4111-8111-111111111111',2027) where token='{pending_token}'")=='1'
 asuser(2,"select * from hive_annual_invitation_list('11111111-1111-4111-8111-111111111111',2027)",False)
 cancel=f"select hive_cancel_annual_invite('11111111-1111-4111-8111-111111111111',2027,'{pending_token}','abcdabcd-0000-4000-8000-000000000031')"
 assert asuser(4,cancel)==pending_token
 assert asuser(4,cancel)==pending_token
 assert asuser(4,f"select count(*) from hive_annual_invitation_list('11111111-1111-4111-8111-111111111111',2027) where token='{pending_token}'")=='0'
 assert run(p+['-c',f"set role service_role; select hive_annual_invite_matches('{pending_token}','pending@example.org')"],capture_output=True,text=True).stdout.splitlines()[-1]=='f'
 print('PASS: annual invitations are admin-scoped, deduplicated and cancelable with safe retry.')
 token=asuser(4,invite)
 assert run(p+['-c',f"set role service_role; select hive_annual_invite_matches('{token}','invitee@example.org')"],capture_output=True,text=True).stdout.splitlines()[-1]=='t'
 assert run(p+['-c',f"set role service_role; select hive_annual_invite_matches('{token}','wrong@example.org')"],capture_output=True,text=True).stdout.splitlines()[-1]=='f'
 asuser(2,f"select hive_annual_invite_matches('{token}','invitee@example.org')",False)

 assert asuser(4,invite)==token
 asuser(2,invite,False)
 asuser(2,f"select * from hive_accept_annual_invite('{token}',md5('fixture creed'))",False)
 run(p+['-c',"update auth.users set email_confirmed_at=null where id='00000000-0000-4000-8000-000000000003'"],stdout=subprocess.DEVNULL)
 asuser(3,f"select * from hive_accept_annual_invite('{token}',md5('fixture creed'))",False)
 run(p+['-c',"update auth.users set email_confirmed_at=now() where id='00000000-0000-4000-8000-000000000003'"],stdout=subprocess.DEVNULL)
 assert asuser(3,f"select creed_text from hive_annual_invitation_creed('{token}')")=='fixture creed'
 asuser(3,f"select * from hive_accept_annual_invite_unchecked('{token}')",False)
 asuser(3,f"select * from hive_accept_annual_invite('{token}',md5('wrong creed'))",False)
 run(p+['-c',"create or replace function public.hive_creed() returns text language sql stable as $$select 'changed creed'::text$$"],stdout=subprocess.DEVNULL)
 asuser(3,f"select * from hive_accept_annual_invite('{token}',md5('fixture creed'))",False)
 assert asuser(3,"select count(*) from hive_vintage_my_memberships(2027)")=='0'
 run(p+['-c',"create or replace function public.hive_creed() returns text language sql stable as $$select 'fixture creed'::text$$"],stdout=subprocess.DEVNULL)
 accepted=asuser(3,f"select community_id from hive_accept_annual_invite('{token}',md5('fixture creed'))")
 assert accepted=='11111111-1111-4111-8111-111111111111'
 assert asuser(3,f"select community_id from hive_accept_annual_invite('{token}',md5('fixture creed'))")==accepted
 run(p+['-c',"create or replace function public.hive_creed() returns text language sql stable as $$select 'changed creed'::text$$"],stdout=subprocess.DEVNULL)
 assert asuser(3,f"select creed_text from hive_annual_invitation_creed('{token}')")=='fixture creed'
 assert asuser(3,f"select community_id from hive_accept_annual_invite('{token}',md5('fixture creed'))")==accepted
 assert run(p+['-c',f"select creed_text from hive_private.hive_annual_creed_acceptances where invite_token='{token}'"],capture_output=True,text=True).stdout.strip()=='fixture creed'

 assert asuser(3,"select count(*) from hive_vintage_my_memberships(2027)")=='1'
 print('PASS: annual invitation requires verified matching email, grants only its HIVE and retries safely.')
 legacy_focus="select hive_vintage_help_focus(2027,'11111111-1111-4111-8111-111111111111',3,'abcdabcd-0000-4000-8000-000000000021','Legacy choice')"
 asuser(4,legacy_focus)
 assert run(p+['-c',"select content from hive_vintage_board_replies where id='abcdabcd-0000-4000-8000-000000000021'"],capture_output=True,text=True).stdout.strip()=='Legacy focus: Legacy choice'
 run(p+['-c',"insert into profiles(id,name) values ('00000000-0000-4000-8000-000000000005','Fixture Tech'); insert into hive_vintage_memberships(community_id,user_id,vintage,state,starts_at,ends_at) values ('22222222-2222-4222-8222-222222222222','00000000-0000-4000-8000-000000000005',2027,'active','2027-01-01 08:00+00','2028-01-01 08:00+00'); insert into hive_vintage_preview_grants values ('22222222-2222-4222-8222-222222222222','00000000-0000-4000-8000-000000000005',2027,now()-interval '1 hour',now()+interval '1 hour')"],stdout=subprocess.DEVNULL)
 current_focus="select hive_set_help_current_focus('11111111-1111-4111-8111-111111111111',3,'abcdabcd-0000-4000-8000-000000000061',0,'Support women locally')"
 assert asuser(4,current_focus)=='1'
 assert asuser(4,current_focus)=='1'
 assert asuser(4,"select focus from hive_read_help_current_focus('11111111-1111-4111-8111-111111111111',3)")=='Support women locally'
 assert asuser(5,"select focus from hive_read_help_current_focus('22222222-2222-4222-8222-222222222222',3)")=='Support women locally'
 asuser(5,current_focus.replace('11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222').replace('000000000061','000000000062'),False)
 asuser(4,current_focus.replace('locally','elsewhere'),False)
 asuser(4,current_focus.replace('000000000061','000000000063'),False)
 asuser(3,"select * from hive_read_help_current_focus('22222222-2222-4222-8222-222222222222',3)",False)
 print('PASS: Legacy sets one versioned current Help focus; Tech can read but not set it.')
 tech_focus="select hive_vintage_help_focus(2027,'22222222-2222-4222-8222-222222222222',3,'abcdabcd-0000-4000-8000-000000000022','Local activity')"
 asuser(5,tech_focus)
 assert run(p+['-c',"select content from hive_vintage_board_replies where id='abcdabcd-0000-4000-8000-000000000022'"],capture_output=True,text=True).stdout.strip()=='Tech adaptation: Local activity'
 assert asuser(5,tech_focus)==asuser(5,tech_focus)
 assert asuser(4,"select count(*) from hive_vintage_help_notes('11111111-1111-4111-8111-111111111111',3)")=='2'
 assert asuser(5,"select count(*) from hive_vintage_help_notes('22222222-2222-4222-8222-222222222222',3)")=='2'
 asuser(3,"select * from hive_vintage_help_notes('22222222-2222-4222-8222-222222222222',3)",False)
 asuser(5,"update hive_vintage_board_replies set content='Edited local activity' where id='abcdabcd-0000-4000-8000-000000000022'")
 assert asuser(4,"select content from hive_vintage_help_notes('11111111-1111-4111-8111-111111111111',3) where area='tech'")=='Edited local activity'
 run(p+['-c',"update hive_vintage_memberships set state='revoked' where community_id='22222222-2222-4222-8222-222222222222' and user_id='00000000-0000-4000-8000-000000000005' and vintage=2027"],stdout=subprocess.DEVNULL)
 print('PASS: 2027 shared Help distinguishes Legacy focus from Tech adaptation and retries safely.')
 asuser(3,"select * from hive_set_annual_notification_preference('11111111-1111-4111-8111-111111111111',2027,'board','email',true)")
 asuser(4,"insert into hive_vintage_board_posts(id,board_id,author_id,audience,title,content) values ('abcdabcd-0000-4000-8000-000000000096','dddddddd-dddd-4ddd-8ddd-dddddddddddd','00000000-0000-4000-8000-000000000004','legacy','Fixture notice','Test')")
 assert run(p+['-c',"select count(*) from hive_private.hive_board_notice_outbox where post_id='abcdabcd-0000-4000-8000-000000000096' and recipient='00000000-0000-4000-8000-000000000003'"],capture_output=True,text=True).stdout.strip()=='1'
 queue="select hive_queue_board_notice('11111111-1111-4111-8111-111111111111','00000000-0000-4000-8000-000000000003','email','abcdabcd-0000-4000-8000-000000000096',null)"
 asuser(3,queue,False)
 notice=service_check(queue)
 assert service_check(queue)==notice
 assert service_check(f"select count(*) from hive_board_notice_candidate('{notice}')")=='0'
 assert service_check(f"select hive_claim_board_notice('{notice}','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')")=='policy_unconfigured'
 assert run(p+['-tAc',f"select delivery_state from hive_private.hive_board_notice_outbox where id='{notice}'"],capture_output=True,text=True).stdout.strip()=='queued'
 run(p+['-c',"insert into hive_private.hive_board_notice_delivery_policy(max_age_seconds) values (86400)"],stdout=subprocess.DEVNULL)
 asuser(3,'select * from hive_private.hive_board_notice_delivery_policy',False)
 assert service_check(f"select count(*) from hive_board_notice_candidate('{notice}')")=='1'
 asuser(4,"insert into hive_vintage_board_posts(id,board_id,author_id,audience,title,content) values ('abcdabcd-0000-4000-8000-000000000097','dddddddd-dddd-4ddd-8ddd-dddddddddddd','00000000-0000-4000-8000-000000000004','legacy','Old notice','Test')")
 stale=service_check(queue.replace('000000000096','000000000097'))
 run(p+['-c',f"update hive_private.hive_board_notice_outbox set created_at=now()-interval '2 days' where id='{stale}'"],stdout=subprocess.DEVNULL)
 assert service_check(f"select count(*) from hive_board_notice_candidate('{stale}')")=='0'
 assert service_check(f"select hive_claim_board_notice('{stale}','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')")=='canceled'
 asuser(3,"select * from hive_set_annual_notification_preference('11111111-1111-4111-8111-111111111111',2027,'board','sms',true)")
 assert service_check(f"select count(*) from hive_board_notice_candidate('{notice}')")=='1'
 asuser(3,"select * from hive_set_annual_notification_preference('11111111-1111-4111-8111-111111111111',2027,'board','sms',false)")
 assert service_check(f"select count(*) from hive_board_notice_candidate('{notice}')")=='1'
 wrong=subprocess.run(p+['-c','set role service_role; '+queue.replace('11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222')],capture_output=True,text=True)
 assert wrong.returncode!=0
 asuser(3,"select * from hive_set_annual_notification_preference('11111111-1111-4111-8111-111111111111',2027,'board','email',false)")
 assert service_check(f"select count(*) from hive_board_notice_candidate('{notice}')")=='0'
 asuser(3,"select * from hive_set_annual_notification_preference('11111111-1111-4111-8111-111111111111',2027,'board','email',true)")
 run(p+['-c',"update hive_vintage_memberships set state='revoked' where community_id='11111111-1111-4111-8111-111111111111' and vintage=2027 and user_id='00000000-0000-4000-8000-000000000003'"],stdout=subprocess.DEVNULL)
 assert service_check(f"select count(*) from hive_board_notice_candidate('{notice}')")=='0'
 run(p+['-c',"update hive_vintage_memberships set state='active' where community_id='11111111-1111-4111-8111-111111111111' and vintage=2027 and user_id='00000000-0000-4000-8000-000000000003'"],stdout=subprocess.DEVNULL)
 assert service_check(f"select count(*) from hive_board_notice_candidate('{notice}')")=='0'
 asuser(4,"insert into hive_vintage_board_posts(id,board_id,author_id,audience,title,content) values ('abcdabcd-0000-4000-8000-000000000089','dddddddd-dddd-4ddd-8ddd-dddddddddddd','00000000-0000-4000-8000-000000000004','legacy','New notice','New')")
 fresh=service_check("select hive_queue_board_notice('11111111-1111-4111-8111-111111111111','00000000-0000-4000-8000-000000000003','email','abcdabcd-0000-4000-8000-000000000089',null)")
 assert service_check(f"select count(*) from hive_board_notice_candidate('{fresh}')")=='1'
 lease='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';other_lease='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
 asuser(3,f"select * from hive_claim_board_email_batch('{lease}',25)",False)
 batch=run(p+['-At','-c',f"begin; update hive_private.hive_board_notice_outbox set delivery_state='canceled' where id<>'{fresh}'; set local role service_role; select count(*) from hive_claim_board_email_batch('{lease}',25) where notice_id='{fresh}'; select count(*) from hive_claim_board_email_batch('{other_lease}',25); select hive_claim_board_notice('{fresh}','{lease}'); rollback"],capture_output=True,text=True).stdout.splitlines()
 assert [x for x in batch if x in ('0','1','acquired')]==['1','0','acquired'],batch
 stale_first=run(p+['-At','-c',f"begin; update hive_private.hive_board_notice_outbox set delivery_state='canceled' where id not in ('{fresh}','{stale}'); update hive_private.hive_board_notice_outbox set delivery_state='queued' where id='{stale}'; set local role service_role; select count(*) from hive_claim_board_email_batch('{lease}',1) where notice_id='{fresh}'; reset role; select delivery_state from hive_private.hive_board_notice_outbox where id='{stale}'; rollback"],capture_output=True,text=True).stdout.splitlines()
 assert [x for x in stale_first if x in ('0','1','canceled')]==['1','canceled'],stale_first
 first_batch=subprocess.Popen(p+['-c',f"set application_name='hive_batch_fixture'; begin; update hive_private.hive_board_notice_outbox set delivery_state='canceled' where id<>'{fresh}'; set local role service_role; select count(*) from hive_claim_board_email_batch('{lease}',1) where notice_id='{fresh}'; select pg_sleep(3); rollback"],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
 try:
  deadline=time.monotonic()+5
  while time.monotonic()<deadline:
   if run(p+['-c',"select count(*) from pg_stat_activity where application_name='hive_batch_fixture' and wait_event='PgSleep'"],capture_output=True,text=True).stdout.strip()=='1':break
   if first_batch.poll() is not None:raise AssertionError('first batch stopped before lock was observed')
   time.sleep(.05)
  else:raise AssertionError('first batch lock was not observed')
  assert service_check(f"select count(*) from hive_claim_board_email_batch('{other_lease}',1)")=='0'
  first_output,first_error=first_batch.communicate(timeout=6)
  assert first_batch.returncode==0 and '1' in first_output.splitlines(),(first_output,first_error)
 finally:
  if first_batch.poll() is None:first_batch.terminate();first_batch.wait(timeout=5)
 claim=f"select hive_claim_board_notice('{fresh}','{lease}')"
 asuser(3,claim,False)
 assert service_check(claim)=='acquired'
 assert service_check(claim)=='acquired'
 assert service_check(claim.replace(lease,other_lease))=='held'
 begin=f"select hive_begin_board_notice_send('{fresh}','{lease}')"
 run(p+['-c',"delete from hive_private.hive_board_notice_delivery_policy"],stdout=subprocess.DEVNULL)
 assert service_check(begin)=='policy_unconfigured'
 assert run(p+['-tAc',f"select delivery_state from hive_private.hive_board_notice_outbox where id='{fresh}'"],capture_output=True,text=True).stdout.strip()=='leased'
 run(p+['-c',"insert into hive_private.hive_board_notice_delivery_policy(max_age_seconds) values (86400)"],stdout=subprocess.DEVNULL)
 assert service_check(begin)=='started'
 recheck=f"select hive_recheck_board_notice_send('{fresh}','{lease}')"
 asuser(3,recheck,False)
 assert service_check(recheck)=='eligible'
 asuser(3,"select * from hive_set_annual_notification_preference('11111111-1111-4111-8111-111111111111',2027,'board','email',false)")
 assert service_check(recheck)=='not_eligible'
 asuser(3,"select * from hive_set_annual_notification_preference('11111111-1111-4111-8111-111111111111',2027,'board','email',true)")
 assert service_check(recheck)=='not_eligible'
 assert service_check(f"select count(*) from hive_board_notice_candidate('{fresh}')")=='0'
 assert service_check(begin)=='already_started'
 assert service_check(claim.replace(lease,other_lease))=='sending'
 finish=f"select hive_finish_board_notice_send('{fresh}','{lease}','fixture-provider-id')"
 assert service_check(finish)=='accepted'
 assert service_check(finish)=='accepted'
 assert service_check(claim)=='accepted'
 asuser(4,"insert into hive_vintage_board_posts(id,board_id,author_id,audience,title,content) values ('abcdabcd-0000-4000-8000-000000000088','dddddddd-dddd-4ddd-8ddd-dddddddddddd','00000000-0000-4000-8000-000000000004','legacy','Uncertain notice','Fixture')")
 uncertain_id=service_check("select hive_queue_board_notice('11111111-1111-4111-8111-111111111111','00000000-0000-4000-8000-000000000003','email','abcdabcd-0000-4000-8000-000000000088',null)")
 assert service_check(f"select hive_claim_board_notice('{uncertain_id}','{lease}')")=='acquired'
 assert service_check(f"select hive_begin_board_notice_send('{uncertain_id}','{lease}')")=='started'
 assert service_check(f"select hive_mark_board_notice_uncertain('{uncertain_id}','{lease}')")=='uncertain'
 assert service_check(f"select hive_claim_board_notice('{uncertain_id}','{other_lease}')")=='uncertain'
 asuser(3,"select * from hive_board_notice_recovery_queue(null,50)",False)
 assert service_check(f"select count(*) from hive_board_notice_recovery_queue(null,50) where notice_id='{uncertain_id}'")=='1'
 event=f"select hive_record_verified_board_email_sent('{uncertain_id}','eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee')"
 asuser(3,event,False)
 assert service_check(event)=='accepted'
 assert service_check(f"select count(*) from hive_board_notice_recovery_queue(null,50) where notice_id='{uncertain_id}'")=='0'
 assert service_check(event)=='accepted'
 assert service_check(event.replace('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','ffffffff-ffff-4fff-8fff-ffffffffffff'))=='receipt_conflict'
 assert service_check(f"select hive_claim_board_notice('{uncertain_id}','{other_lease}')")=='accepted'
 asuser(4,"insert into hive_vintage_board_posts(id,board_id,author_id,audience,title,content) values ('abcdabcd-0000-4000-8000-000000000087','dddddddd-dddd-4ddd-8ddd-dddddddddddd','00000000-0000-4000-8000-000000000004','legacy','Opt out notice','Fixture')")
 cancel_id=service_check("select hive_queue_board_notice('11111111-1111-4111-8111-111111111111','00000000-0000-4000-8000-000000000003','email','abcdabcd-0000-4000-8000-000000000087',null)")
 assert service_check(f"select hive_claim_board_notice('{cancel_id}','{lease}')")=='acquired'
 asuser(3,"select * from hive_set_annual_notification_preference('11111111-1111-4111-8111-111111111111',2027,'board','email',false)")
 assert service_check(f"select hive_begin_board_notice_send('{cancel_id}','{lease}')")=='canceled'
 asuser(3,"select * from hive_set_annual_notification_preference('11111111-1111-4111-8111-111111111111',2027,'board','email',true)")
 assert service_check(f"select hive_claim_board_notice('{cancel_id}','{other_lease}')")=='canceled'
 asuser(4,"insert into hive_vintage_board_posts(id,board_id,author_id,audience,title,content) values ('abcdabcd-0000-4000-8000-000000000086','dddddddd-dddd-4ddd-8ddd-dddddddddddd','00000000-0000-4000-8000-000000000004','legacy','Concurrency notice','Fixture')")
 race_id=service_check("select hive_queue_board_notice('11111111-1111-4111-8111-111111111111','00000000-0000-4000-8000-000000000003','email','abcdabcd-0000-4000-8000-000000000086',null)")
 race_leases=['cccccccc-cccc-4ccc-8ccc-cccccccccccc','dddddddd-dddd-4ddd-8ddd-dddddddddddd']
 workers=[subprocess.Popen(p+['-c',f"set role service_role; select hive_claim_board_notice('{race_id}','{lease_value}')"],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True) for lease_value in race_leases]
 outputs=[worker.communicate(timeout=15) for worker in workers]
 assert all(worker.returncode==0 for worker in workers),outputs
 assert sorted(output[0].splitlines()[-1] for output in outputs)==['acquired','held'],outputs
 winning=race_leases[next(i for i,output in enumerate(outputs) if output[0].splitlines()[-1]=='acquired')]
 losing=next(value for value in race_leases if value!=winning)
 run(p+['-c',f"update hive_private.hive_board_notice_outbox set lease_until=now()-interval '1 second' where id='{race_id}'"],stdout=subprocess.DEVNULL)
 assert service_check(f"select hive_claim_board_notice('{race_id}','{losing}')")=='acquired'
 assert service_check(f"select hive_begin_board_notice_send('{race_id}','{winning}')")=='not_leased'
 assert service_check(f"select hive_begin_board_notice_send('{race_id}','{losing}')")=='started'
 assert service_check(f"select hive_record_verified_board_email_sent('{race_id}','eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee')")=='receipt_conflict'
 assert service_check(f"select hive_finish_board_notice_send('{race_id}','{losing}','eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee')")=='receipt_conflict'
 assert service_check(f"select count(*) from hive_board_notice_candidate('{race_id}')")=='0'
 run(p+['-c',f"update hive_private.hive_board_notice_outbox set lease_until=now()-interval '1 second' where id='{race_id}'"],stdout=subprocess.DEVNULL)
 assert service_check(f"select hive_claim_board_notice('{race_id}','{winning}')")=='sending'
 assert service_check(f"select count(*) from hive_board_notice_recovery_queue(null,50) where notice_id='{race_id}'")=='1'
 run(['node',pathlib.Path(__file__).resolve().parent/'test-annual-board-email-event-db.mjs',b/'psql',sock,race_id])
 assert service_check(f"select count(*) from hive_board_notice_recovery_queue(null,50) where notice_id='{race_id}'")=='0'
 asuser(4,"insert into hive_vintage_board_posts(id,board_id,author_id,audience,title,content) values ('abcdabcd-0000-4000-8000-000000000085','dddddddd-dddd-4ddd-8ddd-dddddddddddd','00000000-0000-4000-8000-000000000004','legacy','End-to-end fixture','Fixture')")
 captured=run(p+['-c',"select id from hive_private.hive_board_notice_outbox where community_id='11111111-1111-4111-8111-111111111111' and recipient='00000000-0000-4000-8000-000000000003' and channel='email' and post_id='abcdabcd-0000-4000-8000-000000000085'"],capture_output=True,text=True).stdout.strip().splitlines()
 assert len(captured)==1,captured
 integrated_id=captured[0]
 run(['node',pathlib.Path(__file__).resolve().parent/'test-annual-board-delivery-db.mjs',b/'psql',sock,integrated_id])
 print('PASS: notice delivery fencing prevents competing or ambiguous automatic retries; no message was sent.')
 print('PASS: queued board notices deduplicate and recheck audience, preference and annual membership; no delivery is enabled.')
 fanout="select hive_fanout_board_notice('abcdabcd-0000-4000-8000-000000000096',null)"
 asuser(3,fanout,False)
 asuser(4,"select * from hive_set_annual_notification_preference('11111111-1111-4111-8111-111111111111',2027,'board','email',true)")
 assert service_check(fanout)=='1'
 assert service_check(fanout)=='1'
 assert run(p+['-c',"select count(*) from hive_private.hive_board_notice_outbox where post_id='abcdabcd-0000-4000-8000-000000000096'"],capture_output=True,text=True).stdout.strip()=='1'
 asuser(3,"insert into hive_vintage_board_replies(id,post_id,author_id,content) values ('abcdabcd-0000-4000-8000-000000000095','abcdabcd-0000-4000-8000-000000000096','00000000-0000-4000-8000-000000000003','Fixture reply')")
 assert run(p+['-c',"select count(*) from hive_private.hive_board_notice_outbox where reply_id='abcdabcd-0000-4000-8000-000000000095' and recipient='00000000-0000-4000-8000-000000000004'"],capture_output=True,text=True).stdout.strip()=='1'
 run(p+['-c',"insert into hive_vintage_board_posts(id,board_id,author_id,audience,title,content,source_2026_post_id) values ('abcdabcd-0000-4000-8000-000000000094','dddddddd-dddd-4ddd-8ddd-dddddddddddd','00000000-0000-4000-8000-000000000004','legacy','Imported fixture','History','abcdabcd-0000-4000-8000-000000000093');insert into hive_vintage_board_replies(id,post_id,author_id,content,source_2026_reply_id) values ('abcdabcd-0000-4000-8000-000000000092','abcdabcd-0000-4000-8000-000000000096','00000000-0000-4000-8000-000000000003','Imported reply','abcdabcd-0000-4000-8000-000000000090')"],stdout=subprocess.DEVNULL)
 assert run(p+['-c',"select count(*) from hive_private.hive_board_notice_outbox where post_id='abcdabcd-0000-4000-8000-000000000094' or reply_id='abcdabcd-0000-4000-8000-000000000092'"],capture_output=True,text=True).stdout.strip()=='0'
 for imported in ["select hive_fanout_board_notice('abcdabcd-0000-4000-8000-000000000094',null)","select hive_fanout_board_notice('abcdabcd-0000-4000-8000-000000000096','abcdabcd-0000-4000-8000-000000000092')"]:
  assert subprocess.run(p+['-c','set role service_role; '+imported],capture_output=True,text=True).returncode!=0

 reply_fanout="select hive_fanout_board_notice('abcdabcd-0000-4000-8000-000000000096','abcdabcd-0000-4000-8000-000000000095')"
 assert service_check(reply_fanout)=='1'
 assert service_check(reply_fanout)=='1'
 assert run(p+['-c',"select count(*) from hive_private.hive_board_notice_outbox where reply_id='abcdabcd-0000-4000-8000-000000000095' and recipient='00000000-0000-4000-8000-000000000004'"],capture_output=True,text=True).stdout.strip()=='1'
 asuser(3,"select * from hive_set_annual_notification_preference('11111111-1111-4111-8111-111111111111',2027,'board','email',false)")
 assert service_check(fanout)=='0'
 # A fresh post while opted out must not be captured; re-enabling applies only to future activity.
 asuser(4,"insert into hive_vintage_board_posts(id,board_id,author_id,audience,title,content) values ('abcdabcd-0000-4000-8000-00000000ab01','dddddddd-dddd-4ddd-8ddd-dddddddddddd','00000000-0000-4000-8000-000000000004','legacy','Opted out fixture','Fixture')")
 assert run(p+['-c',"select count(*) from hive_private.hive_board_notice_outbox where post_id='abcdabcd-0000-4000-8000-00000000ab01' and recipient='00000000-0000-4000-8000-000000000003' and channel='email'"],capture_output=True,text=True).stdout.strip()=='0'
 asuser(3,"select * from hive_set_annual_notification_preference('11111111-1111-4111-8111-111111111111',2027,'board','email',true)")
 asuser(4,"insert into hive_vintage_board_posts(id,board_id,author_id,audience,title,content) values ('abcdabcd-0000-4000-8000-00000000ab02','dddddddd-dddd-4ddd-8ddd-dddddddddddd','00000000-0000-4000-8000-000000000004','legacy','Opted in fixture','Fixture')")
 assert run(p+['-c',"select count(*) from hive_private.hive_board_notice_outbox where post_id='abcdabcd-0000-4000-8000-00000000ab02' and recipient='00000000-0000-4000-8000-000000000003' and channel='email'"],capture_output=True,text=True).stdout.strip()=='1'
 asuser(3,"select * from hive_set_annual_notification_preference('11111111-1111-4111-8111-111111111111',2027,'board','email',false)")
 print('PASS: fresh board posts respect opt-out and later opt-in at automatic capture.')
 print('PASS: trusted board fanout honors preferences and does not duplicate queued notices.')

 if os.environ.get('HIVE_POSTGREST_BIN') and os.environ.get('HIVE_LOVE_BROWSER')=='1':
  run(['python3',pathlib.Path(__file__).resolve().parent/'test-local-postgrest-love.py',os.environ['HIVE_POSTGREST_BIN'],b/'psql',sock])
 draw="select hive_start_love_week_draw('11111111-1111-4111-8111-111111111111',2027,array['00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000004']::uuid[],'abcdabcd-0000-4000-8000-000000000091')"
 asuser(3,draw,False)
 asuser(2,draw,False)
 assert asuser(4,draw)=='t'
 assert asuser(4,draw)=='t'
 asuser(4,draw.replace('000000000091','000000000092'),False)
 assert asuser(3,"select started||'|'||recipient_name from hive_my_love_week_assignment('11111111-1111-4111-8111-111111111111',2027)")=='true|Member 4'
 assert asuser(4,"select started||'|'||recipient_name from hive_my_love_week_assignment('11111111-1111-4111-8111-111111111111',2027)")=='true|Member 3'
 draw_review="select hive_love_week_draw_needs_review('11111111-1111-4111-8111-111111111111',2027)"
 assert asuser(4,draw_review)=='f'
 asuser(3,draw_review,False)
 run(p+['-c',"update hive_vintage_memberships set state='revoked' where community_id='11111111-1111-4111-8111-111111111111' and vintage=2027 and user_id='00000000-0000-4000-8000-000000000003'"],stdout=subprocess.DEVNULL)
 assert asuser(4,draw_review)=='t'
 assert asuser(4,"select started||'|'||coalesce(recipient_name,'unavailable') from hive_my_love_week_assignment('11111111-1111-4111-8111-111111111111',2027)")=='true|unavailable'
 assert asuser(4,draw)=='t'
 run(p+['-c',"update hive_vintage_memberships set state='active' where community_id='11111111-1111-4111-8111-111111111111' and vintage=2027 and user_id='00000000-0000-4000-8000-000000000003'"],stdout=subprocess.DEVNULL)
 assert asuser(4,draw_review)=='f'
 asuser(3,'select * from hive_private.hive_love_week_assignments',False)
 asuser(2,"select * from hive_my_love_week_assignment('11111111-1111-4111-8111-111111111111',2027)",False)
 print('PASS: Love Week draw is private, Legacy-only, non-self and retry-safe.')
 queen=f"select hive_set_annual_queen('11111111-1111-4111-8111-111111111111',2027,'{created}','00000000-0000-4000-8000-000000000004','abcdabcd-0000-4000-8000-000000000026',0)"
 assert asuser(4,queen)=='1'
 assert asuser(4,queen)=='1'
 asuser(4,queen.replace('000000000026','000000000027'),False)
 asuser(2,queen,False)
 assert asuser(4,f"select count(*) from hive_vintage_queen_bee where event_id='{created}' and member_id='00000000-0000-4000-8000-000000000004'")=='1'
 print('PASS: Legacy Queen Bee selection is explicit, admin-scoped and retry-safe.')
 assert asuser(4,news)=='1'
 reference="select hive_save_annual_reference('11111111-1111-4111-8111-111111111111',2027,'abcdabcd-0000-4000-8000-000000000022','{\"action\":\"add\",\"title\":\"HIVE guide\",\"url\":\"https://example.org/guide\"}'::jsonb)"
 assert asuser(4,reference)=='abcdabcd-0000-4000-8000-000000000022'
 assert asuser(4,reference)=='abcdabcd-0000-4000-8000-000000000022'
 asuser(4,reference.replace('HIVE guide','Other'),False)
 asuser(2,reference,False)
 assert asuser(4,"select count(*) from hive_vintage_references where title='HIVE guide'")=='1'
 assert asuser(2,"select count(*) from hive_vintage_references where title='HIVE guide'")=='0'
 archive="select hive_save_annual_reference('11111111-1111-4111-8111-111111111111',2027,'abcdabcd-0000-4000-8000-000000000023','{\"action\":\"archive\",\"id\":\"abcdabcd-0000-4000-8000-000000000022\"}'::jsonb)"
 assert asuser(4,archive)=='abcdabcd-0000-4000-8000-000000000022'
 assert asuser(4,archive)=='abcdabcd-0000-4000-8000-000000000022'
 assert asuser(4,"select count(*) from hive_vintage_references where title='HIVE guide'")=='0'
 print('PASS: annual reference links are admin-managed, scoped and retry-safe.')

 assert asuser(4,news)=='1'
 asuser(4,news.replace('Hello HIVE','Changed'),False)
 asuser(4,news.replace('000000000015','000000000016'),False)
 assert asuser(4,f"select count(*) from hive_vintage_meeting_news where event_id='{created}' and content='Hello HIVE'")=='1'
 assert asuser(2,f"select count(*) from hive_vintage_meeting_news where event_id='{created}'")=='0'
 run(p+['-c',"delete from hive_vintage_administrators where membership_id=(select id from hive_vintage_memberships where community_id='11111111-1111-4111-8111-111111111111' and vintage=2027 and user_id='00000000-0000-4000-8000-000000000004')"],stdout=subprocess.DEVNULL)
 asuser(4,news,False)

 run(p+['-c',"insert into hive_vintage_memberships(community_id,user_id,vintage,state,starts_at,ends_at) values ('11111111-1111-4111-8111-111111111111','00000000-0000-4000-8000-000000000001',2027,'active','2027-01-01 08:00+00','2028-01-01 08:00+00'); insert into hive_vintage_preview_grants values ('11111111-1111-4111-8111-111111111111','00000000-0000-4000-8000-000000000001',2027,now()-interval '1 hour',now()+interval '1 hour'); insert into hive_vintage_administrators(membership_id) select id from hive_vintage_memberships where community_id='11111111-1111-4111-8111-111111111111' and vintage=2027 and user_id='00000000-0000-4000-8000-000000000004'"],stdout=subprocess.DEVNULL)
 treasurer_member="select hive_set_annual_treasurer('11111111-1111-4111-8111-111111111111',2027,null,'00000000-0000-4000-8000-000000000001','abcdabcd-0000-4000-8000-000000000084')"
 assert asuser(4,treasurer_member)=='t'
 assert asuser(4,"select hive_annual_treasurer('11111111-1111-4111-8111-111111111111',2027)")=='00000000-0000-4000-8000-000000000001'
 removal="select hive_remove_annual_member('11111111-1111-4111-8111-111111111111',2027,'00000000-0000-4000-8000-000000000001','abcdabcd-0000-4000-8000-000000000024')"
 asuser(2,removal,False)
 assert asuser(1,"select count(*) from hive_vintage_my_memberships(2027)")=='1'
 assert asuser(4,removal)=='abcdabcd-0000-4000-8000-000000000024'
 assert asuser(4,"select coalesce(hive_annual_treasurer('11111111-1111-4111-8111-111111111111',2027)::text,'none')")=='none'
 assert asuser(4,treasurer_member)=='t'
 assert asuser(4,"select coalesce(hive_annual_treasurer('11111111-1111-4111-8111-111111111111',2027)::text,'none')")=='none'
 print('PASS: membership revocation clears treasurer and old retries cannot restore it.')
 assert asuser(4,removal)=='abcdabcd-0000-4000-8000-000000000024'
 assert asuser(1,"select count(*) from hive_vintage_my_memberships(2027)")=='0'
 assert asuser(4,"select external_status from hive_annual_offboarding_status('11111111-1111-4111-8111-111111111111',2027)")=='needs_inventory'
 asuser(2,"select * from hive_annual_offboarding_status('11111111-1111-4111-8111-111111111111',2027)",False)
 job='abcdabcd-0000-4000-8000-000000000024'
 inventory=f'''select hive_record_offboarding_inventory('{job}', '[{{"type":"drive","id":"project-folder"}},{{"type":"drive","id":"shared-folder"}}]'::jsonb, 'fixture inventory')'''
 asuser(4,inventory,False)
 assert service_check(inventory)=='in_progress'
 assert service_check(inventory)=='in_progress'
 bad=subprocess.run(p+['-c','set role service_role; '+inventory.replace('shared-folder','different-folder')],capture_output=True,text=True)
 assert bad.returncode!=0
 record=lambda resource,result,evidence:f"select hive_record_offboarding_resource('{job}','drive','{resource}','{result}','{evidence}')"
 assert service_check(record('project-folder','failed','fixture failure'))=='failed'
 final=f'''select hive_finalize_offboarding('{job}', '[{{"type":"drive","id":"shared-folder"}},{{"type":"drive","id":"project-folder"}}]'::jsonb, 'fixture final recheck')'''
 asuser(4,final,False)
 assert subprocess.run(p+['-c','set role service_role; '+final],capture_output=True,text=True).returncode!=0
 assert asuser(4,"select external_status from hive_annual_offboarding_status('11111111-1111-4111-8111-111111111111',2027)")=='failed'
 assert service_check(record('project-folder','absent','fixture access check'))=='in_progress'
 assert service_check(record('shared-folder','retained_authorized','fixture separate access'))=='awaiting_recheck'
 assert service_check(record('shared-folder','retained_authorized','fixture separate access'))=='awaiting_recheck'
 assert subprocess.run(p+['-c','set role service_role; '+final.replace('shared-folder','different-folder')],capture_output=True,text=True).returncode!=0
 assert service_check(final)=='verified'
 assert service_check(final)=='verified'
 assert subprocess.run(p+['-c','set role service_role; '+final.replace('fixture final recheck','different evidence')],capture_output=True,text=True).returncode!=0
 altered=subprocess.run(p+['-c','set role service_role; '+record('shared-folder','absent','different')],capture_output=True,text=True)
 assert altered.returncode!=0
 run(p+['-c',"update hive_vintage_memberships set state='active' where community_id='11111111-1111-4111-8111-111111111111' and vintage=2027 and user_id='00000000-0000-4000-8000-000000000001'"],stdout=subprocess.DEVNULL)
 reactivated=subprocess.run(p+['-c','set role service_role; '+record('shared-folder','retained_authorized','fixture separate access')],capture_output=True,text=True)
 assert reactivated.returncode!=0
 assert subprocess.run(p+['-c','set role service_role; '+final],capture_output=True,text=True).returncode!=0
 asuser(4,removal,False)
 assert asuser(4,"select external_status from hive_annual_offboarding_status('11111111-1111-4111-8111-111111111111',2027)")=='reactivated'
 run(p+['-c',"update hive_vintage_memberships set state='revoked' where community_id='11111111-1111-4111-8111-111111111111' and vintage=2027 and user_id='00000000-0000-4000-8000-000000000001'"],stdout=subprocess.DEVNULL)
 print('PASS: offboarding evidence holds incomplete and failed resources, preserves separately authorized access, and rejects stale membership.')
 asuser(4,removal.replace('000000000001','000000000004').replace('000000000024','000000000025'),False)
 if os.environ.get('HIVE_POSTGREST_BIN') and os.environ.get('HIVE_POSTGREST_BROWSER')=='1':
  run(p+['-c',"insert into auth.users(id,email,email_confirmed_at) values ('00000000-0000-4000-8000-000000000009','fixture-nine@example.invalid',now()); insert into profiles(id,name) values ('00000000-0000-4000-8000-000000000009','Fixture Nine'); insert into hive_vintage_memberships(community_id,user_id,vintage,state,starts_at,ends_at) values ('11111111-1111-4111-8111-111111111111','00000000-0000-4000-8000-000000000009',2027,'active','2027-01-01 08:00+00','2028-01-01 08:00+00'); insert into hive_vintage_preview_grants values ('11111111-1111-4111-8111-111111111111','00000000-0000-4000-8000-000000000009',2027,now()-interval '1 hour',now()+interval '1 hour')"],stdout=subprocess.DEVNULL)
  run(['python3',pathlib.Path(__file__).resolve().parent/'test-local-postgrest-removal.py',os.environ['HIVE_POSTGREST_BIN'],b/'psql',sock])
  assert asuser(9,"select count(*) from hive_vintage_my_memberships(2027)")=='0'
 run(p+['-c',"delete from hive_vintage_administrators where membership_id=(select id from hive_vintage_memberships where community_id='11111111-1111-4111-8111-111111111111' and vintage=2027 and user_id='00000000-0000-4000-8000-000000000004')"],stdout=subprocess.DEVNULL)
 print('PASS: app access revocation is retry-safe and external access stays visibly pending.')
 print('PASS: annual meeting news requires an active admin; retries and member reads are scoped.')
 run(p+['-c',f"update events set event_type='custom' where id='{created}'"],stdout=subprocess.DEVNULL)


 assert asuser(4,f"select count(*) from hive_vintage_board_activity('11111111-1111-4111-8111-111111111111',2027) where event_id='{created}'")=='1'
 assert asuser(2,f"select count(*) from hive_vintage_board_activity('11111111-1111-4111-8111-111111111111',2027) where event_id='{created}'")=='0'
 run(p+['-c',f"update events set status='cancelled' where id='{created}'"],stdout=subprocess.DEVNULL)
 assert asuser(4,f"select count(*) from hive_vintage_board_activity('11111111-1111-4111-8111-111111111111',2027) where event_id='{created}'")=='0'
 run(p+['-c',f"update events set status=null where id='{created}'"],stdout=subprocess.DEVNULL)

 asuser(4,create_event.replace('Garden day','Changed'),False)
 asuser(2,create_event,False)
 asuser(4,create_event.replace('2027-03-15','2028-03-15').replace('000000000005','000000000006'),False)
 help_event=create_event.replace('000000000005','000000000008').replace('Garden day','Help activity').replace('2027-03-15','2027-02-15').replace('"event_date":"2027-02-15"','"event_date":"2027-02-15","help":"true"')
 help_created=asuser(4,help_event)
 assert asuser(4,help_event)==help_created
 assert asuser(4,f"select count(*) from hive_vintage_help_event_links where event_id='{help_created}' and post_id=(select id from hive_vintage_board_posts where board_id='dddddddd-dddd-4ddd-8ddd-dddddddddddd' and help_month=2)")=='1'
 asuser(4,help_event.replace('000000000008','000000000009').replace('"help":"true"','"help":"false"'),False)
 run(p+['-c',"insert into hive_vintage_memberships(community_id,user_id,vintage,state,starts_at,ends_at) values ('22222222-2222-4222-8222-222222222222','00000000-0000-4000-8000-000000000004',2027,'active','2027-01-01 08:00+00','2028-01-01 08:00+00'); insert into hive_vintage_preview_grants values ('22222222-2222-4222-8222-222222222222','00000000-0000-4000-8000-000000000004',2027,now()-interval '1 hour',now()+interval '1 hour'); update hive_vintage_board_posts set audience='tech' where board_id='dddddddd-dddd-4ddd-8ddd-dddddddddddd' and help_month=2"],stdout=subprocess.DEVNULL)
 asuser(4,help_event.replace('000000000008','000000000010'),False)
 tech_event=asuser(4,create_event.replace('11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222').replace('000000000005','000000000011').replace('Garden day','Tech-only event'))
 assert asuser(4,f"select count(*) from hive_vintage_board_activity('11111111-1111-4111-8111-111111111111',2027) where event_id='{tech_event}'")=='0'
 assert asuser(4,f"select count(*) from hive_vintage_board_activity('22222222-2222-4222-8222-222222222222',2027) where event_id='{tech_event}'")=='1'
 assert asuser(4,"select count(*) from hive_vintage_board_activity('11111111-1111-4111-8111-111111111111',2027) where post_id=(select id from hive_vintage_board_posts where board_id='dddddddd-dddd-4ddd-8ddd-dddddddddddd' and help_month=2)")=='0'

 run(p+['-c',"update hive_vintage_board_posts set audience='both' where board_id='dddddddd-dddd-4ddd-8ddd-dddddddddddd' and help_month=2; delete from hive_vintage_preview_grants where community_id='22222222-2222-4222-8222-222222222222' and user_id='00000000-0000-4000-8000-000000000004'; update hive_vintage_memberships set state='revoked' where community_id='22222222-2222-4222-8222-222222222222' and user_id='00000000-0000-4000-8000-000000000004'"],stdout=subprocess.DEVNULL)
 print('PASS: annual Help activity atomically links its matching visible monthly thread and retries safely.')
 concurrent_event=create_event.replace('000000000005','000000000007').replace('Garden day','Concurrent day')
 query="set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',false); "+concurrent_event
 workers=[subprocess.Popen(p+['-c',query],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True) for _ in range(2)]
 outputs=[worker.communicate(timeout=15) for worker in workers]
 assert all(worker.returncode==0 for worker in workers),outputs
 assert outputs[0][0].splitlines()[-1]==outputs[1][0].splitlines()[-1]
 assert run(p+['-c',"select count(*) from events where title='Concurrent day'"],capture_output=True,text=True).stdout.strip()=='1'
 print('PASS: simultaneous retries create one annual event.')
 print('PASS: annual event creation and linking are atomic, scoped, and retry-safe.')


 run(p+['-c',"insert into hive_vintage_memberships(community_id,user_id,vintage,state,starts_at,ends_at) values ('22222222-2222-4222-8222-222222222222','00000000-0000-4000-8000-000000000002',2027,'active','2027-01-01 08:00+00','2028-01-01 08:00+00'); insert into hive_vintage_preview_grants values ('22222222-2222-4222-8222-222222222222','00000000-0000-4000-8000-000000000002',2027,now()-interval '1 hour',now()+interval '1 hour'); update profiles set profile_scope='all_hives' where id='00000000-0000-4000-8000-000000000004'"],stdout=subprocess.DEVNULL)
 asuser(4,"insert into hive_vintage_profiles(community_id,vintage,user_id,introduction) values ('11111111-1111-4111-8111-111111111111',2027,'00000000-0000-4000-8000-000000000004','2027 introduction')")
 asuser(4,"update hive_vintage_profiles set birthday_month_day='02-29' where vintage=2027")
 asuser(4,"update hive_vintage_profiles set birthday_month_day='02-30' where vintage=2027",False)
 assert asuser(4,"select birthday_month_day from hive_vintage_profiles where vintage=2027")=='02-29'
 assert asuser(4,"select birthday_month_day from hive_vintage_birthdays('11111111-1111-4111-8111-111111111111',2027)")=='02-29'
 asuser(2,"select * from hive_vintage_birthdays('11111111-1111-4111-8111-111111111111',2027)",False)
 asuser(2,"update hive_vintage_profiles set birthday_month_day='01-01' where user_id='00000000-0000-4000-8000-000000000004' and vintage=2027")
 assert asuser(4,"select birthday_month_day from hive_vintage_profiles where vintage=2027")=='02-29'
 print('PASS: annual birthdays are optional, valid and editable only by their owner.')

 assert asuser(2,"select count(*) from hive_vintage_profiles where vintage=2027")=='0'
 asuser(4,"insert into storage.objects values ('hive-2027-avatars','00000000-0000-4000-8000-000000000004/new.jpg')")
 asuser(4,"insert into hive_2027_avatars(user_id,object_key) values ('00000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000004/new.jpg')")
 asuser(2,"insert into hive_2027_avatars(user_id,object_key) values ('00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000002/missing.jpg')",False)
 assert asuser(2,"select count(*) from hive_2027_avatars")=='0'
 assert asuser(4,"select avatar_url from hive_vintage_member_directory('11111111-1111-4111-8111-111111111111',2027)")=='vintage-avatar://00000000-0000-4000-8000-000000000004/new.jpg'

 asuser(2,"insert into storage.objects values ('hive-2027-avatars','00000000-0000-4000-8000-000000000004/fake.jpg')",False)
 assert asuser(4,"select count(*) from storage.objects where bucket_id='hive-2027-avatars'")=='1'
 assert asuser(2,"select count(*) from storage.objects where bucket_id='hive-2027-avatars'")=='0'

 asuser(4,"insert into hive_vintage_board_posts(id,board_id,author_id,audience,title) values ('abcdabcd-0000-4000-8000-000000000004','dddddddd-dddd-4ddd-8ddd-dddddddddddd','00000000-0000-4000-8000-000000000004','both','A 2027 post')")
 assert asuser(2,"select show_bee from hive_vintage_post_author('abcdabcd-0000-4000-8000-000000000004','tech')")=='t'
 assert asuser(2,"select coalesce(avatar_url,'hidden') from hive_vintage_post_author('abcdabcd-0000-4000-8000-000000000004','tech')")=='hidden'
 asuser(4,"update hive_vintage_profiles set share_scope='both' where vintage=2027")
 assert asuser(2,"select show_bee from hive_vintage_post_author('abcdabcd-0000-4000-8000-000000000004','tech')")=='f'
 assert asuser(2,"select avatar_url from hive_vintage_post_author('abcdabcd-0000-4000-8000-000000000004','tech')")=='vintage-avatar://00000000-0000-4000-8000-000000000004/new.jpg'
 assert asuser(2,"select count(*) from hive_vintage_profiles where vintage=2027")=='1'
 assert asuser(2,"select count(*) from storage.objects where bucket_id='hive-2027-avatars'")=='1'
 assert asuser(2,"select count(*) from hive_2027_avatars")=='1'
 assert asuser(2,"select count(*) from hive_vintage_member_directory('22222222-2222-4222-8222-222222222222',2027)")=='1'
 asuser(2,"update hive_vintage_profiles set share_scope='hive' where vintage=2027")
 assert asuser(2,"select count(*) from hive_vintage_profiles where vintage=2027")=='1'
 asuser(4,"update hive_vintage_profiles set share_scope='hive' where vintage=2027")
 assert asuser(2,"select count(*) from hive_vintage_profiles where vintage=2027")=='0'
 assert asuser(2,"select count(*) from storage.objects where bucket_id='hive-2027-avatars'")=='0'
 print('PASS: private annual photo objects enforce owner and 2027 visibility.')
 print('PASS: 2027 avatar access follows the annual profile visibility choice.')
 print('PASS: 2027 profile sharing is independently chosen by its owner, regardless of older settings.')
 asuser(4,"select * from hive_vintage_preview_grants",False)
 asuser(4,"update hive_vintage_profiles set share_scope='both' where vintage=2027")
 assert asuser(2,"select count(*) from storage.objects where bucket_id='hive-2027-avatars'")=='1'
 run(p+['-c',"update hive_vintage_memberships set state='revoked' where user_id='00000000-0000-4000-8000-000000000004' and vintage=2027"],stdout=subprocess.DEVNULL)
 assert asuser(2,"select count(*) from storage.objects where bucket_id='hive-2027-avatars'")=='0'
 assert asuser(2,"select count(*) from hive_2027_avatars")=='0'
 assert asuser(4,"select count(*) from hive_vintage_resolve_board(2027,'legacy','help')")=='0'
 assert asuser(4,"select count(*) from hive_vintage_help_event_links")=='0'
 assert asuser(4,"select count(*) from hive_vintage_availability")=='0'
 asuser(4,"select * from hive_vintage_member_directory('11111111-1111-4111-8111-111111111111',2027)",False)
 print('PASS: directory requires active membership in the selected annual HIVE.')
 print('PASS: prelaunch grant enables only the selected active member and revocation closes it.')
 # Import uses synthetic 2026 tables; no production data is involved.
 run(p+['-c',"create table board_categories(id uuid primary key,name text,reach text); create table board_posts(id uuid primary key,category_id uuid,author_id uuid,title text,content text,created_at timestamptz,archived_at timestamptz,attachments jsonb,visibility text); create table board_replies(id uuid primary key,post_id uuid,parent_reply_id uuid,author_id uuid,content text,created_at timestamptz,attachments jsonb,share_scope text); insert into board_categories values ('11111111-aaaa-4111-8111-111111111111','HIVE Approved','all_hives'); insert into board_posts values ('22222222-aaaa-4222-8222-222222222222','11111111-aaaa-4111-8111-111111111111','00000000-0000-4000-8000-000000000001','Old recommendation','text',now(),now(),'[1]'::jsonb,'all_hives'); insert into board_replies values ('33333333-aaaa-4333-8333-333333333333','22222222-aaaa-4222-8222-222222222222',null,'00000000-0000-4000-8000-000000000002','parent',now(),'[]'::jsonb,'hive'),('44444444-aaaa-4444-8444-444444444444','22222222-aaaa-4222-8222-222222222222','33333333-aaaa-4333-8333-333333333333','00000000-0000-4000-8000-000000000002','nested',now(),'[1]'::jsonb,'hive')"],stdout=subprocess.DEVNULL)
 imp="select posts_imported || ',' || replies_imported from hive_private.import_2026_approved('11111111-aaaa-4111-8111-111111111111')"
 assert run(p+['-c',imp],capture_output=True,text=True).stdout.strip()=='1,2'
 assert run(p+['-c',imp],capture_output=True,text=True).stdout.strip()=='0,0'
 assert run(p+['-c',"select count(*) from hive_vintage_board_replies where source_2026_reply_id='44444444-aaaa-4444-8444-444444444444' and parent_reply_id is not null and source_2026_share_scope='hive' and jsonb_array_length(attachments)=1"],capture_output=True,text=True).stdout.strip()=='1'
 assert run(p+['-c',"select count(*) from hive_vintage_board_posts where source_2026_post_id='22222222-aaaa-4222-8222-222222222222' and archived_at is not null and jsonb_array_length(attachments)=1"],capture_output=True,text=True).stdout.strip()=='1'
 asuser(2,imp,False)
 print('PASS: synthetic 2026 import preserves archive, reply nesting, attachment metadata and source scope; reruns do not duplicate.')
 assert run(p+['-c',"select hive_private.queue_legacy_approved_files()"],capture_output=True,text=True).stdout.strip()=='2'
 assert run(p+['-c',"select hive_private.queue_legacy_approved_files()"],capture_output=True,text=True).stdout.strip()=='0'
 assert run(p+['-c',"select count(*) from hive_legacy_file_import_jobs where reply_id is not null"],capture_output=True,text=True).stdout.strip()=='1'
 asuser(1,"select * from hive_legacy_file_import_jobs",False)
 missing=subprocess.run(p+['-c',"select hive_complete_legacy_file_import((select id from hive_legacy_file_import_jobs limit 1))"],capture_output=True,text=True)
 assert missing.returncode != 0
 run(p+['-c',"insert into storage.objects select 'hive-vintage-attachments',destination_key from hive_legacy_file_import_jobs"],stdout=subprocess.DEVNULL)
 first=run(p+['-c',"select hive_complete_legacy_file_import((select id from hive_legacy_file_import_jobs where reply_id is not null))"],capture_output=True,text=True).stdout.strip()
 second=run(p+['-c',"select hive_complete_legacy_file_import((select id from hive_legacy_file_import_jobs where reply_id is not null))"],capture_output=True,text=True).stdout.strip()
 assert first==second
 assert run(p+['-c',f"select count(*) from hive_vintage_files where id='{first}' and reply_id is not null"],capture_output=True,text=True).stdout.strip()=='1'
 print('PASS: legacy file jobs are idempotent, private and preserve reply association.')
 print('PASS: shared post and reply reach both members; private post and reply, revoked/nonmember and spoofed author are denied.')
finally:run([b/'pg_ctl','-D',data,'-m','fast','-w','stop'],stdout=subprocess.DEVNULL)
