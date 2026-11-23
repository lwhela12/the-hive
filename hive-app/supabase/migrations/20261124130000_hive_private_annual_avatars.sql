-- New 2027-only photo objects use a separate private bucket. The old avatars
-- bucket and its 2026 access policies remain untouched.
insert into storage.buckets(id,name,public) values('hive-2027-avatars','hive-2027-avatars',false) on conflict(id) do nothing;
do $$ begin if exists(select 1 from storage.buckets where id='hive-2027-avatars' and public is distinct from false) then raise exception 'Annual avatar bucket must be private'; end if; end $$;
create function hive_private.can_access_2027_avatar(p_name text,p_write boolean)
returns boolean language plpgsql stable security definer set search_path='' as $$
declare owner_id uuid; prefix text;
begin
 prefix:=split_part(p_name,'/',1);
 if auth.uid() is null or prefix !~* '^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$' or split_part(p_name,'/',2)='' or split_part(p_name,'/',3)<>'' then return false; end if;
 owner_id:=prefix::uuid;
 if p_write then
  return owner_id=auth.uid() and exists(select 1 from public.hive_vintage_memberships membership where membership.user_id=owner_id and membership.vintage=2027 and hive_private.has_active_vintage(membership.community_id,2027));
 end if;
 return exists(select 1 from public.hive_vintage_memberships membership where membership.user_id=owner_id and membership.vintage=2027 and hive_private.can_read_vintage_profile(membership.community_id,2027,owner_id));
end $$;
revoke all on function hive_private.can_access_2027_avatar(text,boolean) from public,anon,authenticated;
grant execute on function hive_private.can_access_2027_avatar(text,boolean) to authenticated;
create policy hive_2027_private_avatar_read on storage.objects for select to authenticated using(bucket_id='hive-2027-avatars' and hive_private.can_access_2027_avatar(name,false));
create policy hive_2027_private_avatar_insert on storage.objects for insert to authenticated with check(bucket_id='hive-2027-avatars' and hive_private.can_access_2027_avatar(name,true));
