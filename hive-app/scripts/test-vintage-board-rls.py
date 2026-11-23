import tempfile,pathlib,subprocess
b=pathlib.Path(subprocess.run(['pg_config','--bindir'],capture_output=True,text=True,check=True).stdout.strip());root=pathlib.Path(tempfile.mkdtemp(prefix='hive-board-'));sock=root/'s';sock.mkdir();data=root/'d'
def run(a,**k):return subprocess.run([str(x) for x in a],check=True,**k)
run([b/'initdb','-D',data,'-A','trust','--no-locale'],stdout=subprocess.DEVNULL);run([b/'pg_ctl','-D',data,'-l',root/'log','-o',f"-c listen_addresses='' -k {sock}",'-w','start'],stdout=subprocess.DEVNULL)
try:
 p=[str(b/'psql'),'-X','-h',str(sock),'-d','postgres','-v','ON_ERROR_STOP=1','-At']
 sql="""create role anon;create role authenticated;create schema auth;create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated;create table public.communities(id uuid primary key);create table public.profiles(id uuid primary key, name text, avatar_url text, profile_scope text default 'hive');"""
 run(p+['-c',sql],stdout=subprocess.DEVNULL)
 for f in ['20261123173005_hive_vintage_memberships.sql','20261123180000_hive_2027_shared_boards.sql']:run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations' / f],stdout=subprocess.DEVNULL)
 run(p+['-c',"create schema storage; create table storage.buckets(id text primary key, name text, public boolean); create table storage.objects(bucket_id text, name text); alter table storage.objects enable row level security; grant usage on schema storage to authenticated; grant select,insert on storage.objects to authenticated"],stdout=subprocess.DEVNULL)
 run(p+['-f',pathlib.Path(__file__).resolve().parents[1] / 'supabase/migrations/20261123190000_hive_vintage_storage.sql'],stdout=subprocess.DEVNULL)
 setup="""insert into communities values ('11111111-1111-4111-8111-111111111111'),('22222222-2222-4222-8222-222222222222'); insert into profiles(id,name) select ('00000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid, 'Member '||i from generate_series(1,4) i; insert into hive_vintage_config values ('11111111-1111-4111-8111-111111111111',2026,10),('22222222-2222-4222-8222-222222222222',2026,null); insert into hive_vintage_memberships(community_id,user_id,vintage,state,starts_at,ends_at) values ('11111111-1111-4111-8111-111111111111','00000000-0000-4000-8000-000000000001',2026,'active','2026-01-01 08:00+00','2027-01-01 08:00+00'),('22222222-2222-4222-8222-222222222222','00000000-0000-4000-8000-000000000002',2026,'active','2026-01-01 08:00+00','2027-01-01 08:00+00'),('11111111-1111-4111-8111-111111111111','00000000-0000-4000-8000-000000000003',2026,'revoked','2026-01-01 08:00+00','2027-01-01 08:00+00');insert into hive_vintage_board_groups values (2026,'11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222');insert into hive_vintage_boards(id,vintage,board_key) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',2026,'help');"""
 run(p+['-c',setup],stdout=subprocess.DEVNULL)
 def asuser(i,sql,ok=True):
  result=subprocess.run(p+['-c',f"set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-{i:012}',false); "+sql],capture_output=True,text=True)
  assert (result.returncode==0)==ok,(result.stdout,result.stderr);return result.stdout.splitlines()[-1]
 assert asuser(1,"select hive_vintage_selected_area(2026,'11111111-1111-4111-8111-111111111111')")=='legacy'
 assert asuser(2,"select hive_vintage_selected_area(2026,'22222222-2222-4222-8222-222222222222')")=='tech'
 assert asuser(3,"select coalesce(hive_vintage_selected_area(2026,'11111111-1111-4111-8111-111111111111'),'denied')")=='denied'
 assert asuser(1,"select coalesce(hive_vintage_selected_area(2026,'22222222-2222-4222-8222-222222222222'),'denied')")=='denied'
 assert asuser(1,"select count(*) from hive_vintage_resolve_board(2026,'legacy','help')")=='1'
 assert asuser(1,"select count(*) from hive_vintage_resolve_board(2026,'tech','help')")=='0'
 assert asuser(2,"select count(*) from hive_vintage_resolve_board(2026,'tech','help')")=='1'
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
 assert run(p+['-c',seed],capture_output=True,text=True).stdout.strip()=='0'
 assert run(p+['-c',"select count(*) from hive_vintage_board_posts where board_id='dddddddd-dddd-4ddd-8ddd-dddddddddddd' and content='Proposed focus.'"],capture_output=True,text=True).stdout.strip()=='3'
 asuser(1,seed,False)
 asuser(1,"insert into hive_vintage_board_posts(board_id,author_id,audience,title,help_month) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','00000000-0000-4000-8000-000000000001','both','fake month',1)",False)
 print('PASS: twelve annual threads seed once; proposals stay labeled and members cannot seed or claim annual slots.')
 # Carry only Approved posts and replies, exactly once, without membership.
 run(p+['-c',"insert into hive_vintage_boards(id,vintage,board_key) values ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',2026,'approved'),('ffffffff-ffff-4fff-8fff-ffffffffffff',2027,'approved'); insert into hive_vintage_board_posts(id,board_id,author_id,audience,title) values ('12345678-0000-4000-8000-000000000001','eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','00000000-0000-4000-8000-000000000001','both','Recommended'); insert into hive_vintage_board_replies(post_id,author_id,content) values ('12345678-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','Helpful')"],stdout=subprocess.DEVNULL)
 run(p+['-c',"update hive_vintage_board_posts set archived_at=now(), attachments='[1]'::jsonb where id='12345678-0000-4000-8000-000000000001'; insert into hive_vintage_board_replies(post_id,parent_reply_id,author_id,content,attachments) select post_id,id,author_id,'nested','[1]'::jsonb from hive_vintage_board_replies where post_id='12345678-0000-4000-8000-000000000001'"],stdout=subprocess.DEVNULL)
 carry="select posts_copied || ',' || replies_copied from hive_private.carry_forward_approved(2026,2027)"
 assert run(p+['-c',carry],capture_output=True,text=True).stdout.strip()=='1,2'
 assert run(p+['-c',carry],capture_output=True,text=True).stdout.strip()=='0,0'
 asuser(2,carry,False)
 assert run(p+['-c',"select count(*) from hive_vintage_board_posts where board_id='ffffffff-ffff-4fff-8fff-ffffffffffff'"],capture_output=True,text=True).stdout.strip()=='1'
 assert run(p+['-c',"select count(*) from hive_vintage_board_posts where board_id='ffffffff-ffff-4fff-8fff-ffffffffffff' and archived_at is not null and jsonb_array_length(attachments)=1"],capture_output=True,text=True).stdout.strip()=='1'
 assert run(p+['-c',"select count(*) from hive_vintage_board_replies r join hive_vintage_board_posts p on p.id=r.post_id where p.board_id='ffffffff-ffff-4fff-8fff-ffffffffffff' and r.parent_reply_id is not null and jsonb_array_length(r.attachments)=1"],capture_output=True,text=True).stdout.strip()=='1'
 assert run(p+['-c',"select count(*) from hive_vintage_memberships where vintage=2027"],capture_output=True,text=True).stdout.strip()=='0'
 print('PASS: Approved posts and replies carry once; membership does not carry over.')
 # Preview is explicit, expires, and never survives membership revocation.
 run(p+['-c',"insert into hive_vintage_memberships(community_id,user_id,vintage,state,starts_at,ends_at) values ('11111111-1111-4111-8111-111111111111','00000000-0000-4000-8000-000000000004',2027,'active','2027-01-01 08:00+00','2028-01-01 08:00+00'); insert into hive_vintage_preview_grants values ('11111111-1111-4111-8111-111111111111','00000000-0000-4000-8000-000000000004',2027,now()-interval '1 hour',now()+interval '1 hour')"],stdout=subprocess.DEVNULL)
 assert asuser(4,"select count(*) from hive_vintage_resolve_board(2027,'legacy','help')")=='1'
 asuser(4,"select * from hive_vintage_preview_grants",False)
 run(p+['-c',"update hive_vintage_memberships set state='revoked' where user_id='00000000-0000-4000-8000-000000000004' and vintage=2027"],stdout=subprocess.DEVNULL)
 assert asuser(4,"select count(*) from hive_vintage_resolve_board(2027,'legacy','help')")=='0'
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
 print('PASS: shared post and reply reach both members; private post and reply, revoked/nonmember and spoofed author are denied.')
finally:run([b/'pg_ctl','-D',data,'-m','fast','-w','stop'],stdout=subprocess.DEVNULL)
