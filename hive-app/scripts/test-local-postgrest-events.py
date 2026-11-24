import base64,hashlib,hmac,json,os,pathlib,socket,subprocess,sys,tempfile,time,urllib.error,urllib.request

postgrest,psql,dbsocket=sys.argv[1:]
root=pathlib.Path(tempfile.mkdtemp(prefix='hive-postgrest-'))
with socket.socket() as sock:
 sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
secret='fixture-secret-only-not-used-in-production-2027'
config=root/'config';config.write_text("db-uri = \"postgresql:///postgres?host="+dbsocket+"\"\ndb-schemas = \"public\"\ndb-anon-role = \"anon\"\njwt-secret = \""+secret+"\"\nserver-host = \"127.0.0.1\"\nserver-port = "+str(port)+"\n")
if os.environ.get('HIVE_CALENDAR_LOW_CAP')=='1':config.write_text(config.read_text()+'db-max-rows = 2\n')
server=subprocess.Popen([postgrest,str(config)],stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True)
def token(sub):
 def enc(x):return base64.urlsafe_b64encode(json.dumps(x,separators=(',',':')).encode()).rstrip(b'=')
 header=enc({'alg':'HS256','typ':'JWT'});payload=enc({'role':'authenticated','sub':sub,'exp':int(time.time())+300});sig=base64.urlsafe_b64encode(hmac.new(secret.encode(),header+b'.'+payload,hashlib.sha256).digest()).rstrip(b'=');return b'.'.join((header,payload,sig)).decode()
def request(sub):
 url=f'http://127.0.0.1:{port}/events?select=id&id=eq.55555555-aaaa-4555-8555-555555555555'
 try:
  with urllib.request.urlopen(urllib.request.Request(url,headers={'Authorization':'Bearer '+token(sub)}),timeout=3) as response:return response.status,json.load(response)
 except urllib.error.HTTPError as error:return error.code,error.read().decode()
def membership(state):
 subprocess.run([psql,'-X','-h',dbsocket,'-d','postgres','-v','ON_ERROR_STOP=1','-c',"update hive_vintage_memberships set state='"+state+"' where community_id='11111111-1111-4111-8111-111111111111' and vintage=2027 and user_id='00000000-0000-4000-8000-000000000004'"],check=True,stdout=subprocess.DEVNULL)
def sql(statement):subprocess.run([psql,'-X','-h',dbsocket,'-d','postgres','-v','ON_ERROR_STOP=1','-c',statement],check=True,stdout=subprocess.DEVNULL)
def update(sub,operation,progress):
 url=f'http://127.0.0.1:{port}/rpc/hive_save_meeting_update'
 body={'p_community':'11111111-1111-4111-8111-111111111111','p_vintage':2027,'p_event':'55555555-aaaa-4555-8555-555555555555','p_operation':operation,'p_expected':0,'p_payload':{'progress':progress,'obstacles':'','priorities':'','help':''}}
 req=urllib.request.Request(url,data=json.dumps(body).encode(),headers={'Authorization':'Bearer '+token(sub),'Content-Type':'application/json'},method='POST')
 try:
  with urllib.request.urlopen(req,timeout=3) as response:return response.status,json.load(response)
 except urllib.error.HTTPError as error:return error.code,json.load(error)
try:
 deadline=time.monotonic()+12
 while True:
  if server.poll() is not None:raise RuntimeError('Local PostgREST stopped: '+server.stdout.read())
  try:
   status,body=request('00000000-0000-4000-8000-000000000004')
   if status!=503:break
  except (OSError,urllib.error.URLError):pass
  if time.monotonic()>deadline:raise RuntimeError('Local PostgREST did not start')
  time.sleep(.1)
 assert status==200 and body==[{'id':'55555555-aaaa-4555-8555-555555555555'}],(status,body)
 if os.environ.get('HIVE_CALENDAR_DATA')=='1':
  if os.environ.get('HIVE_CALENDAR_LOW_CAP')=='1':
   sql("insert into events(id,event_date,community_id,title) select ('cccccccc-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'2027-04-01','11111111-1111-4111-8111-111111111111','Pagination fixture' from generate_series(1,4) n; insert into hive_vintage_event_links(event_id,community_id,vintage) select id,community_id,2027 from events where title='Pagination fixture'")
   sql("insert into hive_vintage_availability(id,community_id,vintage,user_id,kind,start_date,end_date,note) select ('eeeeeeee-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'11111111-1111-4111-8111-111111111111',2027,'00000000-0000-4000-8000-000000000004','away','2027-04-01','2027-04-02','Paging availability fixture' from generate_series(1,4) n")
  try:subprocess.run(['node',str(pathlib.Path(__file__).with_name('test-local-annual-calendar-data.cjs')),str(port),token('00000000-0000-4000-8000-000000000004'),token('00000000-0000-4000-8000-000000000002')],check=True)
  finally:
   if os.environ.get('HIVE_CALENDAR_LOW_CAP')=='1':sql("delete from hive_vintage_availability where note='Paging availability fixture'; delete from hive_vintage_event_links where event_id in (select id from events where title='Pagination fixture'); delete from events where title='Pagination fixture'")
 if os.environ.get('HIVE_FILE_BROWSER')=='1':
  post=subprocess.run([psql,'-X','-h',dbsocket,'-d','postgres','-At','-c',"select id from hive_vintage_board_posts where board_id='dddddddd-dddd-4ddd-8ddd-dddddddddddd' and help_month=4"],capture_output=True,text=True,check=True).stdout.strip()
  assert post
  key=post+'/00000000-0000-4000-8000-000000000004/aaaaaaaa-eeee-4eee-8eee-eeeeeeeeeeee'
  sql("insert into storage.objects(bucket_id,name) values ('hive-vintage-attachments','"+key+"')")
  try:
   subprocess.run(['node',str(pathlib.Path(__file__).with_name('test-local-postgrest-file-browser.cjs')),str(port),token('00000000-0000-4000-8000-000000000004'),post,token('00000000-0000-4000-8000-000000000002')],check=True)
   count=subprocess.run([psql,'-X','-h',dbsocket,'-d','postgres','-At','-c',"select count(*) from hive_vintage_files where object_key='"+key+"'"],capture_output=True,text=True,check=True).stdout.strip()
   assert count=='1',count
  finally:
   sql("delete from hive_vintage_files where object_key='"+key+"'; delete from storage.objects where name='"+key+"'")
 if os.environ.get('HIVE_POSTGREST_BROWSER')=='1':
  sql("insert into auth.users(id,email,email_confirmed_at) values ('00000000-0000-4000-8000-000000000008','fixture-eight@example.invalid',now()); insert into profiles(id,name) values ('00000000-0000-4000-8000-000000000008','Fixture Eight'); insert into hive_vintage_memberships(community_id,user_id,vintage,state,starts_at,ends_at) values ('22222222-2222-4222-8222-222222222222','00000000-0000-4000-8000-000000000008',2027,'active','2027-01-01 08:00+00','2028-01-01 08:00+00'); insert into hive_vintage_preview_grants values ('22222222-2222-4222-8222-222222222222','00000000-0000-4000-8000-000000000008',2027,now()-interval '1 hour',now()+interval '1 hour')")
  try:subprocess.run(['node',str(pathlib.Path(__file__).with_name('test-local-postgrest-board-browser.cjs')),str(port),token('00000000-0000-4000-8000-000000000004'),token('00000000-0000-4000-8000-000000000008')],check=True)
  finally:sql("delete from hive_vintage_board_replies where post_id in (select id from hive_vintage_board_posts where title='Synthetic browser board post' and author_id='00000000-0000-4000-8000-000000000004'); delete from hive_vintage_board_posts where title='Synthetic browser board post' and author_id='00000000-0000-4000-8000-000000000004'; update hive_vintage_memberships set state='revoked' where community_id='22222222-2222-4222-8222-222222222222' and user_id='00000000-0000-4000-8000-000000000008' and vintage=2027")
 denied,rows=request('00000000-0000-4000-8000-000000000002');assert denied==200 and rows==[],(denied,rows)
 sql("update events set event_type='meeting' where id='55555555-aaaa-4555-8555-555555555555'")
 try:
  operation='aaaaaaaa-7777-4777-8777-777777777777';member='00000000-0000-4000-8000-000000000004'
  if os.environ.get('HIVE_POSTGREST_BROWSER')=='1':
   subprocess.run(['node',str(pathlib.Path(__file__).with_name('test-local-postgrest-update-browser.cjs')),str(port),token(member),token('00000000-0000-4000-8000-000000000002')],check=True)
   sql("delete from hive_private.hive_meeting_update_receipts where event_id='55555555-aaaa-4555-8555-555555555555'; delete from hive_vintage_meeting_updates where event_id='55555555-aaaa-4555-8555-555555555555'")
  first=update(member,operation,'Fixture update');repeat=update(member,operation,'Fixture update');assert first==(200,1) and repeat==first,(first,repeat)
  conflict=update(member,'bbbbbbbb-7777-4777-8777-777777777777','Different update');assert conflict[0]>=400 and conflict[1].get('code')=='40001',conflict
  forbidden=update('00000000-0000-4000-8000-000000000002','cccccccc-7777-4777-8777-777777777777','Other HIVE');assert forbidden[0]>=400,forbidden
 finally:
  sql("delete from hive_private.hive_meeting_update_receipts where event_id='55555555-aaaa-4555-8555-555555555555'; delete from hive_vintage_meeting_updates where event_id='55555555-aaaa-4555-8555-555555555555'; update events set event_type=null where id='55555555-aaaa-4555-8555-555555555555'")
 membership('revoked')
 try:
  revoked,rows=request('00000000-0000-4000-8000-000000000004');assert revoked==200 and rows==[],(revoked,rows)
 finally:membership('active')
 print('PASS: local PostgREST JWT and annual RLS enforce event access, retry, conflict and other-HIVE denial.')
finally:
 server.terminate()
 try:server.wait(timeout=5)
 except subprocess.TimeoutExpired:server.kill();server.wait()
