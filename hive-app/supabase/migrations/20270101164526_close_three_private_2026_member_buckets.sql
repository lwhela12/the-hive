-- The three private 2026 member buckets only. Public newsletter images, service maintenance and files remain intact.
set local lock_timeout='4s';
do $guard$ begin
 if to_regclass('public.community_memberships') is null or to_regclass('public.galaxy_tasks') is not null
 or to_regnamespace('hive_ball_2026') is null or to_regnamespace('hive_annual') is not null
 or (select array_agg(slug::text order by slug) from public.communities) is distinct from array['default','tech']::text[]
 then raise exception 'Not the separate OG and Tech HIVE 2026 project'; end if;
end $guard$;
do $scope$ begin
 if (select count(*) from storage.buckets where id in ('attachments','avatars','meeting-recordings') and public=false) <> 3 then raise exception 'Private 2026 bucket scope changed';end if;
end $scope$;
create policy retired_2026_member_storage on storage.buckets as restrictive for all to anon,authenticated using (id not in ('attachments','avatars','meeting-recordings')) with check (id not in ('attachments','avatars','meeting-recordings'));
create policy retired_2026_member_storage on storage.objects as restrictive for all to anon,authenticated using (bucket_id not in ('attachments','avatars','meeting-recordings')) with check (bucket_id not in ('attachments','avatars','meeting-recordings'));
create policy retired_2026_member_storage on storage.s3_multipart_uploads as restrictive for all to anon,authenticated using (bucket_id not in ('attachments','avatars','meeting-recordings')) with check (bucket_id not in ('attachments','avatars','meeting-recordings'));
create policy retired_2026_member_storage on storage.s3_multipart_uploads_parts as restrictive for all to anon,authenticated using (bucket_id not in ('attachments','avatars','meeting-recordings')) with check (bucket_id not in ('attachments','avatars','meeting-recordings'));
