-- A trusted worker moves attachment bytes; creating these jobs does not grant
-- access or create a dangling visible file record.
create table public.hive_vintage_file_copy_jobs (
  id uuid primary key default gen_random_uuid(),
  source_file_id uuid not null references public.hive_vintage_files(id),
  destination_post_id uuid not null references public.hive_vintage_board_posts(id),
  destination_reply_id uuid references public.hive_vintage_board_replies(id),
  destination_key text not null unique,
  status text not null default 'pending' check (status in ('pending','verified')),
  created_at timestamptz not null default now(),
  unique (source_file_id,destination_post_id)
);
alter table public.hive_vintage_file_copy_jobs enable row level security;
revoke all on public.hive_vintage_file_copy_jobs from public,anon,authenticated;
grant select on public.hive_vintage_file_copy_jobs, public.hive_vintage_files to service_role;

create function hive_private.queue_approved_file_copies(p_from integer,p_to integer)
returns integer language plpgsql security definer set search_path = '' as $$
declare inserted integer;
begin
  if p_to <> p_from+1 then raise exception 'File rollover requires consecutive vintages'; end if;
  insert into public.hive_vintage_file_copy_jobs(source_file_id,destination_post_id,destination_reply_id,destination_key)
  select f.id,dest.id,dest_reply.id,dest.id::text || '/' || f.uploader_id::text || '/' || gen_random_uuid()::text
  from public.hive_vintage_files f
  join public.hive_vintage_board_posts source on source.id=f.post_id
  join public.hive_vintage_boards source_board on source_board.id=source.board_id
  join public.hive_vintage_board_posts dest on dest.carried_from_post_id=source.id
  join public.hive_vintage_boards dest_board on dest_board.id=dest.board_id
  left join public.hive_vintage_board_replies dest_reply on dest_reply.post_id=dest.id and dest_reply.carried_from_reply_id=f.reply_id
  where (f.reply_id is null or dest_reply.id is not null) and source_board.vintage=p_from and source_board.board_key='approved'
    and dest_board.vintage=p_to and dest_board.board_key='approved'
  on conflict (source_file_id,destination_post_id) do nothing;
  get diagnostics inserted = row_count;
  return inserted;
end;
$$;
revoke all on function hive_private.queue_approved_file_copies(integer,integer) from public,anon,authenticated;

-- Called only after the worker has compared source and destination bytes.
-- The row and verified state are committed together, and reruns are harmless.
create function hive_private.complete_approved_file_copy(p_job uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare job public.hive_vintage_file_copy_jobs%rowtype; src public.hive_vintage_files%rowtype; result_id uuid;
begin
  select * into job from public.hive_vintage_file_copy_jobs where id=p_job for update;
  if not found then raise exception 'File copy job not found'; end if;
  select * into src from public.hive_vintage_files where id=job.source_file_id;
  if not exists (select 1 from storage.objects where bucket_id='hive-vintage-attachments' and name=job.destination_key) then
    raise exception 'Copied object not found';
  end if;
  insert into public.hive_vintage_files(post_id,reply_id,uploader_id,object_key,filename)
    values(job.destination_post_id,job.destination_reply_id,src.uploader_id,job.destination_key,src.filename)
    on conflict (object_key) do nothing;
  select id into result_id from public.hive_vintage_files where object_key=job.destination_key and post_id=job.destination_post_id and uploader_id=src.uploader_id and reply_id is not distinct from job.destination_reply_id;
  if result_id is null then raise exception 'Destination file does not match job'; end if;
  update public.hive_vintage_file_copy_jobs set status='verified' where id=job.id;
  return result_id;
end;
$$;
revoke all on function hive_private.complete_approved_file_copy(uuid) from public,anon,authenticated;

-- Exposed only to the service role used by the trusted rollover worker.
create function public.hive_complete_approved_file_copy(p_job uuid)
returns uuid language sql security definer set search_path = '' as $$
  select hive_private.complete_approved_file_copy(p_job);
$$;
revoke all on function public.hive_complete_approved_file_copy(uuid) from public,anon,authenticated;
grant execute on function public.hive_complete_approved_file_copy(uuid) to service_role;
