-- The 2026 room ids cannot report a valid seat, invite, administrator, treasurer
-- or room entitlement. Other rooms and unrelated public permissions do not change.
set local lock_timeout='4s';
do $guard$ begin
 if to_regclass('public.community_memberships') is null or to_regclass('public.galaxy_tasks') is not null
 or to_regnamespace('hive_ball_2026') is null or to_regnamespace('hive_annual') is not null
 or (select array_agg(slug::text order by slug) from public.communities) is distinct from array['default','tech']::text[]
 then raise exception 'Not the separate OG and Tech HIVE 2026 project'; end if;
end $guard$;
CREATE OR REPLACE FUNCTION public.has_pending_invite(community_uuid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
AS $function$
 select case when community_uuid is null or community_uuid = any (array['e38d99a8-3aa8-4ace-8381-e56bb9991cf9','28eb2bad-567c-4dda-b5a0-fd0b08961234']::uuid[]) then false else (
SELECT EXISTS (
    SELECT 1 FROM public.community_invites
    WHERE community_id = community_uuid
      AND lower(email) = lower(auth.email())
      AND accepted_at IS NULL
      AND (expires_at IS NULL OR expires_at > now())
  )
 ) end;
$function$;
CREATE OR REPLACE FUNCTION public.is_any_community_member()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1 from public.community_memberships
    where user_id = auth.uid() and community_id <> all (array['e38d99a8-3aa8-4ace-8381-e56bb9991cf9','28eb2bad-567c-4dda-b5a0-fd0b08961234']::uuid[])
  );
$function$;
CREATE OR REPLACE FUNCTION public.is_community_admin(c_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
 select case when c_id is null or c_id = any (array['e38d99a8-3aa8-4ace-8381-e56bb9991cf9','28eb2bad-567c-4dda-b5a0-fd0b08961234']::uuid[]) then false else (
select exists (
    select 1
    from public.community_memberships cm
    where cm.community_id = c_id
      and cm.user_id = auth.uid()
      and cm.role = 'admin'
  ) or public.is_hive_owner()
 ) end;
$function$;
CREATE OR REPLACE FUNCTION public.is_community_member(c_id uuid)
 RETURNS boolean
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
 select case when c_id is null or c_id = any (array['e38d99a8-3aa8-4ace-8381-e56bb9991cf9','28eb2bad-567c-4dda-b5a0-fd0b08961234']::uuid[]) then false else (
select exists (
    select 1 from public.community_memberships
    where community_id = c_id and user_id = auth.uid()
  )
 ) end;
$function$;
CREATE OR REPLACE FUNCTION public.is_community_member_for_room(p_room_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare
  v_community_id uuid;
begin
  -- Get the community_id from the room (bypasses RLS due to security definer)
  select community_id into v_community_id
  from public.chat_rooms
  where id = p_room_id;

  if v_community_id is null or v_community_id = any (array['e38d99a8-3aa8-4ace-8381-e56bb9991cf9','28eb2bad-567c-4dda-b5a0-fd0b08961234']::uuid[]) then
    return false;
  end if;

  -- Check if the current user is a member of that community
  return exists (
    select 1 from public.community_memberships
    where community_id = v_community_id and user_id = auth.uid()
  );
end;
$function$;
CREATE OR REPLACE FUNCTION public.is_community_treasurer(c_id uuid)
 RETURNS boolean
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
 select case when c_id is null or c_id = any (array['e38d99a8-3aa8-4ace-8381-e56bb9991cf9','28eb2bad-567c-4dda-b5a0-fd0b08961234']::uuid[]) then false else (
select
    public.is_hive_owner()
    or exists (
      select 1
      from public.community_memberships cm
      where cm.community_id = c_id
        and cm.user_id = auth.uid()
        and cm.role::text = 'treasurer'
    )
 ) end;
$function$;
notify pgrst,'reload schema';
