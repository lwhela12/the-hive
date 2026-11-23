import tempfile,pathlib,subprocess,concurrent.futures
b=pathlib.Path(subprocess.run(['pg_config', '--bindir'], check=True, capture_output=True, text=True).stdout.strip());root=pathlib.Path(tempfile.mkdtemp(prefix='hive-concurrent-'));sock=root/'sock';sock.mkdir();data=root/'data'
def run(a,**k):return subprocess.run([str(x) for x in a],check=True,**k)
run([b/'initdb','-D',data,'-A','trust','--no-locale'],stdout=subprocess.DEVNULL);run([b/'pg_ctl','-D',data,'-l',root/'log','-o',f"-c listen_addresses='' -k {sock}",'-w','start'],stdout=subprocess.DEVNULL)
try:
 p=[str(b/'psql'),'-X','-h',str(sock),'-d','postgres','-v','ON_ERROR_STOP=1','-At'];setup="create role anon;create role authenticated;create schema auth;create function auth.uid() returns uuid language sql stable as 'select null::uuid';create table public.communities(id uuid primary key);create table public.profiles(id uuid primary key);"
 run(p+['-c',setup],stdout=subprocess.DEVNULL);run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261123173005_hive_vintage_memberships.sql'],stdout=subprocess.DEVNULL)
 setup2="insert into communities values ('11111111-1111-4111-8111-111111111111');insert into profiles select ('00000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid from generate_series(1,11) i;insert into hive_vintage_config values ('11111111-1111-4111-8111-111111111111',2027,10);insert into hive_vintage_memberships(community_id,user_id,vintage,state,starts_at,ends_at) select '11111111-1111-4111-8111-111111111111',id,2027,'active','2027-01-01 08:00+00','2028-01-01 08:00+00' from profiles order by id limit 9;"
 run(p+['-c',setup2],stdout=subprocess.DEVNULL)
 def admit(i):
  sql=f"insert into hive_vintage_memberships(community_id,user_id,vintage,state,starts_at,ends_at) values ('11111111-1111-4111-8111-111111111111','00000000-0000-4000-8000-{i:012}',2027,'active','2027-01-01 08:00+00','2028-01-01 08:00+00');"
  return subprocess.run(p+['-c',sql],capture_output=True,text=True)
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as ex:r=list(ex.map(admit,[10,11]))
 assert sorted(x.returncode for x in r)==[0,1],[(x.returncode,x.stderr) for x in r];assert any('capacity reached' in x.stderr for x in r)
 n=run(p+['-c','select count(*) from hive_vintage_memberships where first_activated_at is not null'],capture_output=True,text=True).stdout.strip();assert n=='10',n
 # Access windows must end at Pacific midnight at the next vintage boundary.
 outside="insert into hive_vintage_memberships(community_id,user_id,vintage,state,starts_at,ends_at) values ('11111111-1111-4111-8111-111111111111','00000000-0000-4000-8000-000000000011',2027,'pending','2027-01-01 08:00+00','2028-01-01 08:00:01+00')"
 result=subprocess.run(p+['-c',outside],capture_output=True,text=True)
 assert result.returncode != 0 and 'check constraint' in result.stderr,result.stderr
 print('PASS: an access window beyond the Pacific year boundary is rejected.')
 # A cap change may not invalidate already-allocated seats.
 result=subprocess.run(p+['-c',"update hive_vintage_config set lifetime_member_cap=9 where vintage=2027"],capture_output=True,text=True)
 assert result.returncode != 0 and 'lower than allocated seats' in result.stderr,result.stderr
 run(p+['-c',"update hive_vintage_config set lifetime_member_cap=10 where vintage=2027"],stdout=subprocess.DEVNULL)
 print('PASS: cap cannot be lowered below the ten allocated seats.')
 print('PASS: two concurrent admissions for final Legacy seat produced one success, one refusal, and exactly ten seats.')
finally:run([b/'pg_ctl','-D',data,'-m','fast','-w','stop'],stdout=subprocess.DEVNULL)
