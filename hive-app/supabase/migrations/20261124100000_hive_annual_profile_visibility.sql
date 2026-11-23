-- Annual visibility starts private; older global profile settings are not copied.
alter table public.hive_vintage_profiles add column share_scope text not null default 'hive' check (share_scope in ('hive','both'));
grant update (share_scope) on public.hive_vintage_profiles to authenticated;
create function hive_private.vintage_profile_shared(p_community uuid,p_vintage integer,p_user uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.hive_vintage_profiles p where p.community_id=p_community and p.vintage=p_vintage and p.user_id=p_user and p.share_scope='both');
$$;
revoke all on function hive_private.vintage_profile_shared(uuid,integer,uuid) from public,anon,authenticated;
create or replace function hive_private.can_read_vintage_profile(p_community uuid,p_vintage integer,p_owner uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select hive_private.vintage_profile_owner_active(p_community,p_vintage,p_owner)
    and (hive_private.has_active_vintage(p_community,p_vintage) or exists (
      select 1 from public.profiles profile
      join public.hive_vintage_board_groups g on g.vintage=p_vintage
      where profile.id=p_owner and (case when p_vintage>=2027 then hive_private.vintage_profile_shared(p_community,p_vintage,p_owner) else profile.profile_scope='all_hives' end)
        and p_community in (g.legacy_community_id,g.tech_community_id)
        and (hive_private.has_active_vintage(g.legacy_community_id,p_vintage)
          or hive_private.has_active_vintage(g.tech_community_id,p_vintage))
    ));
$$;
create or replace function public.hive_vintage_post_author(p_post uuid, p_area text)
returns table(display_name text, show_bee boolean, avatar_url text)
language sql stable security definer set search_path = '' as $$
  select case when visible.show_identity then coalesce(nullif(profile.name, ''), 'HIVE member') else 'HIVE member' end,
         not visible.show_identity,
         case when visible.show_identity then profile.avatar_url else null end
  from public.hive_vintage_board_posts post
  join public.hive_vintage_boards board on board.id = post.board_id
  join public.hive_vintage_board_groups groups on groups.vintage = board.vintage
  join public.profiles profile on profile.id = post.author_id
  cross join lateral (
    select exists (
      select 1 from public.hive_vintage_memberships m
      where m.user_id = post.author_id and m.vintage = board.vintage and m.state = 'active'
        and ((m.starts_at <= statement_timestamp() and statement_timestamp() < m.ends_at)
          or (statement_timestamp() < m.starts_at and exists (select 1 from public.hive_vintage_preview_grants pg where pg.community_id=m.community_id and pg.user_id=m.user_id and pg.vintage=m.vintage and pg.starts_at <= statement_timestamp() and statement_timestamp() < pg.expires_at)))
        and (m.community_id = case p_area when 'legacy' then groups.legacy_community_id when 'tech' then groups.tech_community_id end
          or ((case when board.vintage>=2027 then hive_private.vintage_profile_shared(m.community_id,board.vintage,post.author_id) else profile.profile_scope = 'all_hives' end) and m.community_id in (groups.legacy_community_id, groups.tech_community_id)))
    ) as show_identity
  ) visible
  where post.id = p_post
    and public.hive_vintage_selected_area(board.vintage, case p_area when 'legacy' then groups.legacy_community_id when 'tech' then groups.tech_community_id end) = p_area
    and post.audience in (p_area, 'both');
$$;
create or replace function public.hive_vintage_reply_author(p_reply uuid, p_area text)
returns table(display_name text, show_bee boolean, avatar_url text)
language sql stable security definer set search_path = '' as $$
  select case when visible.show_identity then coalesce(nullif(profile.name,''),'HIVE member') else 'HIVE member' end,
         not visible.show_identity, case when visible.show_identity then profile.avatar_url else null end
  from public.hive_vintage_board_replies reply
  join public.hive_vintage_board_posts post on post.id = reply.post_id
  join public.hive_vintage_boards board on board.id = post.board_id
  join public.hive_vintage_board_groups groups on groups.vintage = board.vintage
  join public.profiles profile on profile.id = reply.author_id
  cross join lateral (
    select exists (select 1 from public.hive_vintage_memberships m
      where m.user_id = reply.author_id and m.vintage = board.vintage and m.state = 'active'
        and ((m.starts_at <= statement_timestamp() and statement_timestamp() < m.ends_at)
          or (statement_timestamp() < m.starts_at and exists (select 1 from public.hive_vintage_preview_grants pg where pg.community_id=m.community_id and pg.user_id=m.user_id and pg.vintage=m.vintage and pg.starts_at <= statement_timestamp() and statement_timestamp() < pg.expires_at)))
        and (m.community_id = case p_area when 'legacy' then groups.legacy_community_id when 'tech' then groups.tech_community_id end
          or ((case when board.vintage>=2027 then hive_private.vintage_profile_shared(m.community_id,board.vintage,reply.author_id) else profile.profile_scope = 'all_hives' end) and m.community_id in (groups.legacy_community_id, groups.tech_community_id)))) as show_identity
  ) visible
  where reply.id = p_reply
    and public.hive_vintage_selected_area(board.vintage, case p_area when 'legacy' then groups.legacy_community_id when 'tech' then groups.tech_community_id end) = p_area
    and post.audience in (p_area,'both');
$$;
