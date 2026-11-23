-- These jobs are created only from the already imported HIVE Approved records.
-- Creating a job does not publish a file or alter the 2026 source.
create table public.hive_legacy_file_import_jobs (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.hive_vintage_board_posts(id),
  reply_id uuid,
  uploader_id uuid not null references public.profiles(id),
  source_attachment jsonb not null,
  source_index integer not null check (source_index > 0),
  destination_key text not null unique,
  status text not null default 'pending' check (status in ('pending','verified')),
  foreign key (reply_id,post_id) references public.hive_vintage_board_replies(id,post_id),
  check (split_part(destination_key,'/',1)=post_id::text and split_part(destination_key,'/',2)=uploader_id::text)
);
create unique index hive_legacy_post_file_once on public.hive_legacy_file_import_jobs(post_id,source_index) where reply_id is null;
create unique index hive_legacy_reply_file_once on public.hive_legacy_file_import_jobs(reply_id,source_index) where reply_id is not null;
alter table public.hive_legacy_file_import_jobs enable row level security;
revoke all on public.hive_legacy_file_import_jobs from public,anon,authenticated;
grant select on public.hive_legacy_file_import_jobs to service_role;

create function hive_private.queue_legacy_approved_files() returns integer
language plpgsql security definer set search_path = '' as $$
declare inserted integer; reply_inserted integer;
begin
  if exists (select 1 from public.hive_vintage_board_posts p join public.hive_vintage_boards b on b.id=p.board_id where b.vintage=2027 and b.board_key='approved' and p.source_2026_post_id is not null and jsonb_typeof(p.attachments)<>'array')
     or exists (select 1 from public.hive_vintage_board_replies r join public.hive_vintage_board_posts p on p.id=r.post_id join public.hive_vintage_boards b on b.id=p.board_id where b.vintage=2027 and b.board_key='approved' and r.source_2026_reply_id is not null and jsonb_typeof(r.attachments)<>'array') then
    raise exception 'Legacy attachment list requires review';
  end if;
  insert into public.hive_legacy_file_import_jobs(post_id,uploader_id,source_attachment,source_index,destination_key)
  select p.id,p.author_id,a.item,a.n,p.id::text||'/'||p.author_id::text||'/'||gen_random_uuid()::text
  from public.hive_vintage_board_posts p join public.hive_vintage_boards b on b.id=p.board_id
  cross join lateral jsonb_array_elements(p.attachments) with ordinality a(item,n)
  where b.vintage=2027 and b.board_key='approved' and p.source_2026_post_id is not null
  on conflict (post_id,source_index) where reply_id is null do nothing;
  get diagnostics inserted = row_count;
  insert into public.hive_legacy_file_import_jobs(post_id,reply_id,uploader_id,source_attachment,source_index,destination_key)
  select p.id,r.id,r.author_id,a.item,a.n,p.id::text||'/'||r.author_id::text||'/'||gen_random_uuid()::text
  from public.hive_vintage_board_replies r join public.hive_vintage_board_posts p on p.id=r.post_id join public.hive_vintage_boards b on b.id=p.board_id
  cross join lateral jsonb_array_elements(r.attachments) with ordinality a(item,n)
  where b.vintage=2027 and b.board_key='approved' and r.source_2026_reply_id is not null
  on conflict (reply_id,source_index) where reply_id is not null do nothing;
  get diagnostics reply_inserted = row_count;
  return inserted+reply_inserted;
end $$;
revoke all on function hive_private.queue_legacy_approved_files() from public,anon,authenticated;

-- The trusted worker verifies bytes before invoking completion. Storage existence
-- alone does not establish integrity; it is an additional database guard.
create function public.hive_complete_legacy_file_import(p_job uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare j public.hive_legacy_file_import_jobs%rowtype; result_id uuid; filename_value text;
begin
  select * into j from public.hive_legacy_file_import_jobs where id=p_job for update;
  if not found then raise exception 'Legacy file job not found'; end if;
  filename_value := left(coalesce(nullif(btrim(j.source_attachment->>'filename'),''),'File'),255);
  if not exists(select 1 from storage.objects where bucket_id='hive-vintage-attachments' and name=j.destination_key) then raise exception 'Copied object not found'; end if;
  insert into public.hive_vintage_files(post_id,reply_id,uploader_id,object_key,filename) values(j.post_id,j.reply_id,j.uploader_id,j.destination_key,filename_value) on conflict(object_key) do nothing;
  select id into result_id from public.hive_vintage_files where object_key=j.destination_key and post_id=j.post_id and reply_id is not distinct from j.reply_id and uploader_id=j.uploader_id;
  if result_id is null then raise exception 'Destination file does not match job'; end if;
  update public.hive_legacy_file_import_jobs set status='verified' where id=j.id;
  return result_id;
end $$;
revoke all on function public.hive_complete_legacy_file_import(uuid) from public,anon,authenticated;
grant execute on function public.hive_complete_legacy_file_import(uuid) to service_role;
