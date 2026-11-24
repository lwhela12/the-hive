import base64,hashlib,hmac,json,os,pathlib,socket,subprocess,sys,tempfile,time,urllib.error,urllib.request

postgrest,psql,dbsocket=sys.argv[1:]
root=pathlib.Path(tempfile.mkdtemp(prefix='hive-postgrest-'))
with socket.socket() as sock:
 sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
secret='fixture-secret-only-not-used-in-production-2027'
config=root/'config';config.write_text("db-uri = \"postgresql:///postgres?host="+dbsocket+"\"\ndb-schemas = \"public\"\ndb-anon-role = \"anon\"\njwt-secret = \""+secret+"\"\nserver-host = \"127.0.0.1\"\nserver-port = "+str(port)+"\n")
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
 denied,rows=request('00000000-0000-4000-8000-000000000002');assert denied==200 and rows==[],(denied,rows)
 membership('revoked')
 try:
  revoked,rows=request('00000000-0000-4000-8000-000000000004');assert revoked==200 and rows==[],(revoked,rows)
 finally:membership('active')
 print('PASS: local PostgREST JWT and annual RLS allow the member and deny other-HIVE and revoked access.')
finally:
 server.terminate()
 try:server.wait(timeout=5)
 except subprocess.TimeoutExpired:server.kill();server.wait()
