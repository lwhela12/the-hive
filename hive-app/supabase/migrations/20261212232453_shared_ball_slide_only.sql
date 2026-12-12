-- Both December groups can follow the same projector. This reads one
-- current Ball key only. It does not change ordinary per-branch deck policies,
-- expose the other branch's roster/notes, or copy any 2026 records.
create schema hive_ball_2026;
revoke all on schema hive_ball_2026 from public, anon, authenticated;
create function hive_ball_2026.on_air(p_room uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('key',d.slide_key,'mine',d.presenter_id=auth.uid() and d.community_id=p_room)
  from public.deck_sessions d
  join public.communities c on c.id=d.community_id
  join public.profiles p on p.id=d.presenter_id and p.is_owner
  join public.community_memberships host on host.user_id=d.presenter_id and host.community_id=d.community_id
  where c.slug in ('default','tech')
    and host.created_at < timestamptz '2027-01-01 00:00 America/Los_Angeles'
    and d.updated_at between now() - interval '30 minutes' and now() + interval '2 minutes'
    and d.slide_key ~ '^ball-2026-(welcome|programme|opening|numbers|memories|[1-8]|help-one|help-two|thanks|legacy|tech|studio|intermission|resin|(seal|award)-([1-9]|1[01])|tech-thanks|right|exchange|toast)$'
    and exists (
      select 1 from public.community_memberships m join public.communities room on room.id=m.community_id
      where m.community_id=p_room and room.slug in ('default','tech') and m.user_id=(select auth.uid())
        and m.created_at < timestamptz '2027-01-01 00:00 America/Los_Angeles'
    )
  order by d.updated_at desc,d.community_id
  limit 1
$$;
create function public.hive_ball_2026_live(p_room uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select hive_ball_2026.on_air(p_room)
$$;
revoke all on function hive_ball_2026.on_air(uuid) from public,anon,authenticated;
revoke all on function public.hive_ball_2026_live(uuid) from public,anon,authenticated;
grant usage on schema hive_ball_2026 to authenticated;
grant execute on function hive_ball_2026.on_air(uuid) to authenticated;
grant execute on function public.hive_ball_2026_live(uuid) to authenticated;
