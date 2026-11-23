-- A dedicated private bucket for new vintage-board attachments. Existing 2026
-- files are not moved or exposed by this migration.
insert into storage.buckets(id, name, public) values ('hive-vintage-attachments','hive-vintage-attachments',false)
on conflict (id) do nothing;
do $$
begin
  if exists (select 1 from storage.buckets where id='hive-vintage-attachments' and public is distinct from false) then
    raise exception 'Vintage attachment bucket must be private';
  end if;
end $$;

-- Keys are POST_UUID/UPLOADER_UUID/FILENAME. Reject malformed keys without
-- casting untrusted strings before validating them. The member must currently
-- be allowed to see that exact parent post.
create function hive_private.can_access_vintage_object(p_name text, p_write boolean)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare post_text text; uploader_text text;
begin
  post_text := split_part(p_name,'/',1);
  uploader_text := split_part(p_name,'/',2);
  if post_text !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     or uploader_text !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     or split_part(p_name,'/',3) = '' or split_part(p_name,'/',4) <> '' then return false; end if;
  if p_write and uploader_text::uuid is distinct from auth.uid() then return false; end if;
  return hive_private.can_read_vintage_post(post_text::uuid);
end;
$$;
revoke all on function hive_private.can_access_vintage_object(text,boolean) from public,anon,authenticated;
grant execute on function hive_private.can_access_vintage_object(text,boolean) to authenticated;
create policy hive_vintage_file_read on storage.objects for select to authenticated
  using (bucket_id='hive-vintage-attachments' and hive_private.can_access_vintage_object(name,false));
create policy hive_vintage_file_insert on storage.objects for insert to authenticated
  with check (bucket_id='hive-vintage-attachments' and hive_private.can_access_vintage_object(name,true));

create unique index hive_vintage_reply_post_identity on public.hive_vintage_board_replies(id,post_id);

-- A board-visible attachment is recorded only after the object exists. A failed
-- metadata write can be retried using the same unique object key.
create table public.hive_vintage_files (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.hive_vintage_board_posts(id),
  reply_id uuid,
  uploader_id uuid not null references public.profiles(id),
  object_key text not null unique,
  filename text not null check (length(btrim(filename)) between 1 and 255),
  created_at timestamptz not null default now(),
  foreign key (reply_id,post_id) references public.hive_vintage_board_replies(id,post_id),
  check (split_part(object_key,'/',1) = post_id::text and split_part(object_key,'/',2) = uploader_id::text)
);
create index hive_vintage_files_post on public.hive_vintage_files(post_id, created_at);
alter table public.hive_vintage_files enable row level security;
revoke all on public.hive_vintage_files from public,anon,authenticated;
grant select, insert on public.hive_vintage_files to authenticated;
create policy hive_vintage_files_read on public.hive_vintage_files for select to authenticated
  using (hive_private.can_read_vintage_post(post_id));
create policy hive_vintage_files_insert on public.hive_vintage_files for insert to authenticated
  with check (uploader_id = auth.uid() and hive_private.can_access_vintage_object(object_key,true)
    and (reply_id is null or exists (select 1 from public.hive_vintage_board_replies r where r.id=reply_id and r.post_id=hive_vintage_files.post_id))
    and exists (select 1 from storage.objects o where o.bucket_id='hive-vintage-attachments' and o.name=object_key));
