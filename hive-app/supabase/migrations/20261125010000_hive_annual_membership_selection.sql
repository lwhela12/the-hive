-- Only the caller's active, explicitly configured annual HIVEs are returned.
-- Do not use historical community_memberships to select a 2027 HIVE.
create function public.hive_vintage_my_memberships(p_vintage integer)
returns table(community_id uuid,role text,community jsonb)
language sql stable security definer set search_path='' as $$
 select membership.community_id,
  case when grant_row.membership_id is not null then 'admin' else 'member' end,
  jsonb_build_object('id',c.id,'name',to_jsonb(c)->>'name','slug',to_jsonb(c)->>'slug','accent_color',to_jsonb(c)->>'accent_color','created_at',to_jsonb(c)->>'created_at')
 from public.hive_vintage_memberships membership
 join public.hive_vintage_board_groups groups on groups.vintage=membership.vintage and membership.community_id in (groups.legacy_community_id,groups.tech_community_id)
 join public.communities c on c.id=membership.community_id
 left join public.hive_vintage_administrators grant_row on grant_row.membership_id=membership.id
 where p_vintage=2027 and membership.vintage=p_vintage and membership.user_id=auth.uid()
  and hive_private.has_active_vintage(membership.community_id,p_vintage)
 order by membership.created_at,membership.community_id;
$$;
revoke all on function public.hive_vintage_my_memberships(integer) from public,anon,authenticated;
grant execute on function public.hive_vintage_my_memberships(integer) to authenticated;
