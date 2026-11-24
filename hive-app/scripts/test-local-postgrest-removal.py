import base64,hashlib,hmac,json,os,pathlib,socket,subprocess,sys,tempfile,time,urllib.error,urllib.request

postgrest,psql,dbsocket=sys.argv[1:]
root=pathlib.Path(tempfile.mkdtemp(prefix='hive-postgrest-'))
with socket.socket() as sock:
 sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
secret='fixture-secret-only-not-used-in-production-2027'
config=root/'config';config.write_text("db-uri = \"postgresql:///postgres?host="+dbsocket+"\"\ndb-schemas = \"public\"\ndb-anon-role = \"anon\"\njwt-secret = \""+secret+"\"\nserver-host = \"127.0.0.1\"\nserver-port = "+str(port)+"\n")
server=subprocess.Popen([postgrest,str(config)],stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True)
def token(sub,role='authenticated'):
 def enc(x):return base64.urlsafe_b64encode(json.dumps(x,separators=(',',':')).encode()).rstrip(b'=')
 header=enc({'alg':'HS256','typ':'JWT'});payload=enc({'role':role,'sub':sub,'exp':int(time.time())+300});sig=base64.urlsafe_b64encode(hmac.new(secret.encode(),header+b'.'+payload,hashlib.sha256).digest()).rstrip(b'=');return b'.'.join((header,payload,sig)).decode()
try:
 deadline=time.monotonic()+12
 while True:
  if server.poll() is not None:raise RuntimeError('Local PostgREST stopped: '+server.stdout.read())
  try:
   urllib.request.urlopen(f'http://127.0.0.1:{port}/',timeout=2);break
  except urllib.error.HTTPError:break
  except (OSError,urllib.error.URLError):pass
  if time.monotonic()>deadline:raise RuntimeError('Local PostgREST did not start')
  time.sleep(.1)
 if os.environ.get('HIVE_INTAKE_BROWSER')=='1':
  old_limit=subprocess.run([psql,'-X','-h',dbsocket,'-d','postgres','-tAc',"select max_submissions from hive_private.hive_interest_intake_limits where area='legacy'"],check=True,capture_output=True,text=True).stdout.strip()
  assert old_limit.isdigit()
  subprocess.run([psql,'-X','-h',dbsocket,'-d','postgres','-v','ON_ERROR_STOP=1','-c',"update hive_private.hive_interest_intake_limits set max_submissions=10000 where area='legacy'"],check=True,stdout=subprocess.DEVNULL)
  subprocess.run([psql,'-X','-h',dbsocket,'-d','postgres','-v','ON_ERROR_STOP=1','-c',"insert into auth.users(id,email,email_confirmed_at) values ('00000000-0000-4000-8000-000000000077','intake-browser@example.invalid',now()); insert into profiles(id,name) values ('00000000-0000-4000-8000-000000000077','Synthetic applicant')"],check=True,stdout=subprocess.DEVNULL)
  try:
   subprocess.run(['node',str(pathlib.Path(__file__).with_name('test-local-intake-journey.cjs')),str(port),token('00000000-0000-4000-8000-000000000004','service_role'),token('00000000-0000-4000-8000-000000000004'),token('00000000-0000-4000-8000-000000000077')],check=True)
   accepted=subprocess.run([psql,'-X','-h',dbsocket,'-d','postgres','-tAc',"select count(*) from hive_private.hive_annual_invites where email='intake-browser@example.invalid' and accepted_by='00000000-0000-4000-8000-000000000077'"],check=True,capture_output=True,text=True).stdout.strip()
   assert accepted=='1',accepted
  finally:
   subprocess.run([psql,'-X','-h',dbsocket,'-d','postgres','-v','ON_ERROR_STOP=1','-c',"delete from hive_private.hive_annual_creed_acceptances where user_id='00000000-0000-4000-8000-000000000077'; delete from hive_private.hive_interest_invitation_links where interest_id in (select id from hive_private.hive_annual_interest_submissions where email='intake-browser@example.invalid'); delete from hive_private.hive_annual_invites where email='intake-browser@example.invalid'; delete from hive_private.hive_new_interest_decision_receipts where interest_id in (select id from hive_private.hive_annual_interest_submissions where email='intake-browser@example.invalid'); delete from hive_private.hive_annual_interest_submissions where email='intake-browser@example.invalid'; delete from hive_vintage_preview_grants where user_id='00000000-0000-4000-8000-000000000077'; update hive_vintage_memberships set state='revoked' where user_id='00000000-0000-4000-8000-000000000077'; update hive_private.hive_interest_intake_limits set max_submissions="+old_limit+" where area='legacy'"],check=True,stdout=subprocess.DEVNULL)
 if os.environ.get('HIVE_PREF_BROWSER')=='1':
  subprocess.run([psql,'-X','-h',dbsocket,'-d','postgres','-v','ON_ERROR_STOP=1','-c',"insert into auth.users(id,email,email_confirmed_at) values ('00000000-0000-4000-8000-000000000088','preference-fixture@example.invalid',now()); insert into profiles(id,name) values ('00000000-0000-4000-8000-000000000088','Preference Fixture'); insert into hive_vintage_memberships(community_id,user_id,vintage,state,starts_at,ends_at) values ('11111111-1111-4111-8111-111111111111','00000000-0000-4000-8000-000000000088',2027,'active','2027-01-01 08:00+00','2028-01-01 08:00+00'); insert into hive_vintage_preview_grants values ('11111111-1111-4111-8111-111111111111','00000000-0000-4000-8000-000000000088',2027,now()-interval '1 hour',now()+interval '1 hour')"],check=True,stdout=subprocess.DEVNULL)
  try:
   subprocess.run(['node',str(pathlib.Path(__file__).with_name('test-local-postgrest-preferences-browser.cjs')),str(port),token('00000000-0000-4000-8000-000000000088')],check=True)
   count=subprocess.run([psql,'-X','-h',dbsocket,'-d','postgres','-tAc',"select count(*) from hive_vintage_notification_preferences where user_id='00000000-0000-4000-8000-000000000088' and ((activity='board' and not email_enabled and sms_enabled) or (activity<>'board' and email_enabled and sms_enabled))"],check=True,capture_output=True,text=True).stdout.strip()
   assert count=='4',count
   def asfixture(user,statement):
    return subprocess.run([psql,'-X','-h',dbsocket,'-d','postgres','-v','ON_ERROR_STOP=1','-tAc',"set role authenticated; select set_config('request.jwt.claim.sub','"+user+"',false); "+statement],check=True,capture_output=True,text=True).stdout.strip().splitlines()[-1]
   author='00000000-0000-4000-8000-000000000004';member='00000000-0000-4000-8000-000000000088'
   off='abcdabcd-0000-4000-8000-00000000cc01';on='abcdabcd-0000-4000-8000-00000000cc02'
   def addpost(post):asfixture(author,"insert into hive_vintage_board_posts(id,board_id,author_id,audience,title,content) values ('"+post+"','dddddddd-dddd-4ddd-8ddd-dddddddddddd','"+author+"','legacy','Preference fixture','Fixture')")
   def queued(post):return subprocess.run([psql,'-X','-h',dbsocket,'-d','postgres','-tAc',"select count(*) from hive_private.hive_board_notice_outbox where post_id='"+post+"' and recipient='"+member+"' and channel='email'"],check=True,capture_output=True,text=True).stdout.strip()
   addpost(off);assert queued(off)=='0'
   asfixture(member,"select * from hive_set_annual_notification_preference('11111111-1111-4111-8111-111111111111',2027,'board','email',true)")
   addpost(on);assert queued(on)=='1'
   print('PASS: settings-screen opt-out prevents automatic email capture until re-enabled.')
  finally:
   subprocess.run([psql,'-X','-h',dbsocket,'-d','postgres','-v','ON_ERROR_STOP=1','-c',"delete from hive_private.hive_board_notice_outbox where post_id in ('abcdabcd-0000-4000-8000-00000000cc01','abcdabcd-0000-4000-8000-00000000cc02'); delete from hive_vintage_board_posts where id in ('abcdabcd-0000-4000-8000-00000000cc01','abcdabcd-0000-4000-8000-00000000cc02'); update hive_vintage_memberships set state='revoked' where user_id='00000000-0000-4000-8000-000000000088'; delete from hive_vintage_preview_grants where user_id='00000000-0000-4000-8000-000000000088'"],check=True,stdout=subprocess.DEVNULL)
 original_role=subprocess.run([psql,'-X','-h',dbsocket,'-d','postgres','-tAc',"select membership_id from hive_private.hive_annual_treasurers where community_id='11111111-1111-4111-8111-111111111111' and vintage=2027"],check=True,capture_output=True,text=True).stdout.strip()
 try:
  subprocess.run(['node',str(pathlib.Path(__file__).with_name('test-local-postgrest-treasurer-browser.cjs')),str(port),token('00000000-0000-4000-8000-000000000004')],check=True)
  role=subprocess.run([psql,'-X','-h',dbsocket,'-d','postgres','-tAc',"select m.user_id from hive_private.hive_annual_treasurers t join hive_vintage_memberships m on m.id=t.membership_id where t.community_id='11111111-1111-4111-8111-111111111111' and t.vintage=2027"],check=True,capture_output=True,text=True).stdout.strip()
  assert role=='00000000-0000-4000-8000-000000000009',role
 finally:
  restore="update hive_private.hive_annual_treasurers set membership_id='"+original_role+"' where community_id='11111111-1111-4111-8111-111111111111' and vintage=2027" if original_role else "delete from hive_private.hive_annual_treasurers where community_id='11111111-1111-4111-8111-111111111111' and vintage=2027"
  subprocess.run([psql,'-X','-h',dbsocket,'-d','postgres','-v','ON_ERROR_STOP=1','-c',restore+"; delete from hive_private.hive_annual_treasurer_receipts where member='00000000-0000-4000-8000-000000000009'"],check=True,stdout=subprocess.DEVNULL)
 try:
  subprocess.run(['node',str(pathlib.Path(__file__).with_name('test-local-postgrest-interest-browser.cjs')),str(port),token('00000000-0000-4000-8000-000000000004')],check=True)
  review=subprocess.run([psql,'-X','-h',dbsocket,'-d','postgres','-tAc',"select decision||'|'||version from hive_private.hive_interest_decisions where interest_id='98765432-0000-4000-8000-000000000024'"],check=True,capture_output=True,text=True).stdout.strip()
  assert review=='approved_for_invite|1',review
 finally:
  subprocess.run([psql,'-X','-h',dbsocket,'-d','postgres','-v','ON_ERROR_STOP=1','-c',"delete from hive_private.hive_interest_decision_receipts where interest_id='98765432-0000-4000-8000-000000000024'; delete from hive_private.hive_interest_decisions where interest_id='98765432-0000-4000-8000-000000000024'"],check=True,stdout=subprocess.DEVNULL)
 try:
  subprocess.run(['node',str(pathlib.Path(__file__).with_name('test-local-postgrest-invite-browser.cjs')),str(port),token('00000000-0000-4000-8000-000000000004')],check=True)
  count=subprocess.run([psql,'-X','-h',dbsocket,'-d','postgres','-tAc',"select count(*) from hive_private.hive_annual_invites where email='browser-fixture@example.invalid' and cancelled_at is not null"],check=True,capture_output=True,text=True).stdout.strip()
  assert count=='1',count
 finally:
  subprocess.run([psql,'-X','-h',dbsocket,'-d','postgres','-v','ON_ERROR_STOP=1','-c',"delete from hive_private.hive_invite_cancel_receipts where token in (select token from hive_private.hive_annual_invites where email='browser-fixture@example.invalid'); delete from hive_private.hive_annual_invites where email='browser-fixture@example.invalid'"],check=True,stdout=subprocess.DEVNULL)
 subprocess.run([psql,'-X','-h',dbsocket,'-d','postgres','-v','ON_ERROR_STOP=1','-c',"insert into auth.users(id,email,email_confirmed_at) values ('00000000-0000-4000-8000-000000000010','accept-fixture@example.invalid',now()); insert into profiles(id,name) values ('00000000-0000-4000-8000-000000000010','Acceptance Fixture')"],check=True,stdout=subprocess.DEVNULL)
 invite=subprocess.run([psql,'-X','-h',dbsocket,'-d','postgres','-tAc',"set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',false); select hive_create_annual_invite('11111111-1111-4111-8111-111111111111',2027,'eeeeeeee-0000-4000-8000-000000000010','accept-fixture@example.invalid',now()+interval '7 days',true)"],check=True,capture_output=True,text=True).stdout.strip().splitlines()[-1]
 subprocess.run(['node',str(pathlib.Path(__file__).with_name('test-local-postgrest-accept-browser.cjs')),str(port),token('00000000-0000-4000-8000-000000000010'),invite],check=True)
 accepted=subprocess.run([psql,'-X','-h',dbsocket,'-d','postgres','-tAc',"select count(*) from hive_private.hive_annual_creed_acceptances where user_id='00000000-0000-4000-8000-000000000010'"],check=True,capture_output=True,text=True).stdout.strip()
 assert accepted=='1',accepted
 subprocess.run(['node',str(pathlib.Path(__file__).with_name('test-local-postgrest-reference-browser.cjs')),str(port),token('00000000-0000-4000-8000-000000000004')],check=True)
 count=subprocess.run([psql,'-X','-h',dbsocket,'-d','postgres','-tAc',"select count(*) from hive_vintage_references where title='Synthetic local reference'"],check=True,capture_output=True,text=True).stdout.strip()
 assert count=='1',count
 subprocess.run([psql,'-X','-h',dbsocket,'-d','postgres','-v','ON_ERROR_STOP=1','-c',"insert into meetings(id,community_id,date) values ('abcdabcd-0000-4000-8000-000000000001','11111111-1111-4111-8111-111111111111','2026-06-11')"],check=True,stdout=subprocess.DEVNULL)
 subprocess.run(['node',str(pathlib.Path(__file__).with_name('test-local-postgrest-packet-browser.cjs')),str(port),token('00000000-0000-4000-8000-000000000004')],check=True)
 count=subprocess.run([psql,'-X','-h',dbsocket,'-d','postgres','-tAc',"select count(*) from hive_vintage_meeting_packets where meeting_id='abcdabcd-0000-4000-8000-000000000001' and source_date='2026-06-10'"],check=True,capture_output=True,text=True).stdout.strip()
 assert count=='1',count
 subprocess.run([psql,'-X','-h',dbsocket,'-d','postgres','-v','ON_ERROR_STOP=1','-c',"insert into profiles(id,name) values ('00000000-0000-4000-8000-000000000011','Synthetic Tech'); insert into hive_vintage_memberships(community_id,user_id,vintage,state,starts_at,ends_at) values ('22222222-2222-4222-8222-222222222222','00000000-0000-4000-8000-000000000011',2027,'active','2027-01-01 08:00+00','2028-01-01 08:00+00'); insert into hive_vintage_preview_grants values ('22222222-2222-4222-8222-222222222222','00000000-0000-4000-8000-000000000011',2027,now()-interval '1 hour',now()+interval '1 hour')"],check=True,stdout=subprocess.DEVNULL)
 subprocess.run(['node',str(pathlib.Path(__file__).with_name('test-local-postgrest-help-focus-browser.cjs')),str(port),token('00000000-0000-4000-8000-000000000004'),token('00000000-0000-4000-8000-000000000011')],check=True)
 if os.environ.get('HIVE_HELP_COMPOSER')=='1':
  try:
   subprocess.run(['node',str(pathlib.Path(__file__).with_name('test-local-annual-help-note.cjs')),str(port),token('00000000-0000-4000-8000-000000000004')],check=True)
   count=subprocess.run([psql,'-X','-h',dbsocket,'-d','postgres','-tAc',"select count(*) from hive_private.hive_help_focus_receipts where author_id='00000000-0000-4000-8000-000000000004' and focus in ('Earlier note','New note')"],check=True,capture_output=True,text=True).stdout.strip()
   assert count=='2',count
  finally:
   subprocess.run([psql,'-X','-h',dbsocket,'-d','postgres','-v','ON_ERROR_STOP=1','-c',"delete from hive_vintage_board_replies where id in (select operation_id from hive_private.hive_help_focus_receipts where author_id='00000000-0000-4000-8000-000000000004' and focus in ('Earlier note','New note')); delete from hive_private.hive_help_focus_receipts where author_id='00000000-0000-4000-8000-000000000004' and focus in ('Earlier note','New note')"],check=True,stdout=subprocess.DEVNULL)
 if os.environ.get('HIVE_EVENT_COMPOSER')=='1':
  try:
   subprocess.run(['node',str(pathlib.Path(__file__).with_name('test-local-annual-event-composer.cjs')),str(port),token('00000000-0000-4000-8000-000000000004')],check=True)
   count=subprocess.run([psql,'-X','-h',dbsocket,'-d','postgres','-tAc',"select count(*) from hive_private.hive_annual_event_receipts r join events e on e.id=r.event_id join hive_vintage_help_event_links h on h.event_id=e.id where r.operation_id='abcdabcd-0000-4000-8000-00000000ee01' and e.title='Synthetic event' and e.event_time='18:00' and e.end_time='20:00' and e.end_date='2027-03-03'"],check=True,capture_output=True,text=True).stdout.strip()
   assert count=='1',count
  finally:
   subprocess.run([psql,'-X','-h',dbsocket,'-d','postgres','-v','ON_ERROR_STOP=1','-c',"delete from hive_vintage_help_event_links where event_id in (select event_id from hive_private.hive_annual_event_receipts where operation_id='abcdabcd-0000-4000-8000-00000000ee01'); delete from hive_vintage_event_links where event_id in (select event_id from hive_private.hive_annual_event_receipts where operation_id='abcdabcd-0000-4000-8000-00000000ee01'); delete from events where id in (select event_id from hive_private.hive_annual_event_receipts where operation_id='abcdabcd-0000-4000-8000-00000000ee01'); delete from hive_private.hive_annual_event_receipts where operation_id='abcdabcd-0000-4000-8000-00000000ee01'"],check=True,stdout=subprocess.DEVNULL)
 try:
  subprocess.run(['node',str(pathlib.Path(__file__).with_name('test-local-help-note-retry.cjs')),str(port),token('00000000-0000-4000-8000-000000000004')],check=True)
  count=subprocess.run([psql,'-X','-h',dbsocket,'-d','postgres','-tAc',"select count(*) from hive_vintage_board_replies where id='abcdabcd-0000-4000-8000-00000000dd01'"],check=True,capture_output=True,text=True).stdout.strip()
  assert count=='1',count
 finally:
  subprocess.run([psql,'-X','-h',dbsocket,'-d','postgres','-v','ON_ERROR_STOP=1','-c',"delete from hive_private.hive_help_focus_receipts where operation_id='abcdabcd-0000-4000-8000-00000000dd01'; delete from hive_vintage_board_replies where id='abcdabcd-0000-4000-8000-00000000dd01'"],check=True,stdout=subprocess.DEVNULL)
 count=subprocess.run([psql,'-X','-h',dbsocket,'-d','postgres','-tAc',"select count(*) from hive_private.hive_help_current_focus_receipts where focus='Synthetic April focus'"],check=True,capture_output=True,text=True).stdout.strip()
 assert count=='1',count
 subprocess.run([psql,'-X','-h',dbsocket,'-d','postgres','-v','ON_ERROR_STOP=1','-c',"update hive_vintage_memberships set state='revoked' where user_id='00000000-0000-4000-8000-000000000011' and vintage=2027"],check=True,stdout=subprocess.DEVNULL)
 subprocess.run(['node',str(pathlib.Path(__file__).with_name('test-local-postgrest-removal-browser.cjs')),str(port),token('00000000-0000-4000-8000-000000000004'),token('00000000-0000-4000-8000-000000000002')],check=True)
finally:
 server.terminate()
 try:server.wait(timeout=5)
 except subprocess.TimeoutExpired:server.kill();server.wait()
