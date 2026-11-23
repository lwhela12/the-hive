-- A single annual photo per member, shared across their 2027 HIVEs.
-- Records may only reference an object already stored in the private bucket.
create table public.hive_2027_avatars (
 user_id uuid primary key references public.profiles(id),
 object_key text not null unique,
 updated_at timestamptz not null default now()
);
alter table public.hive_2027_avatars enable row level security;
revoke all on public.hive_2027_avatars from public,anon,authenticated;
grant select,insert on public.hive_2027_avatars to authenticated;
grant update (object_key) on public.hive_2027_avatars to authenticated;
create function hive_private.check_2027_avatar_record()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if split_part(new.object_key,'/',1) is distinct from new.user_id::text or not hive_private.can_access_2027_avatar(new.object_key,true) or not exists(select 1 from storage.objects where bucket_id='hive-2027-avatars' and name=new.object_key) then raise exception 'Photo is not available'; end if;
 new.updated_at:=clock_timestamp();return new;
end $$;
revoke all on function hive_private.check_2027_avatar_record() from public,anon,authenticated;
create trigger hive_2027_avatar_record_check before insert or update on public.hive_2027_avatars for each row execute function hive_private.check_2027_avatar_record();
create policy hive_2027_avatar_record_select on public.hive_2027_avatars for select to authenticated using(hive_private.can_access_2027_avatar(object_key,false));
create policy hive_2027_avatar_record_insert on public.hive_2027_avatars for insert to authenticated with check(user_id=auth.uid() and hive_private.can_access_2027_avatar(object_key,true));
create policy hive_2027_avatar_record_update on public.hive_2027_avatars for update to authenticated using(user_id=auth.uid() and hive_private.can_access_2027_avatar(object_key,true)) with check(user_id=auth.uid() and hive_private.can_access_2027_avatar(object_key,true));

create or replace function public.hive_vintage_member_directory(p_community uuid,p_vintage integer)
returns table(user_id uuid,display_name text,avatar_url text,introduction text,focus text,help_needed text,ask_me_about text)
language plpgsql stable security definer set search_path='' as $$
begin
 if not hive_private.has_active_vintage(p_community,p_vintage) then raise exception 'Annual membership required'; end if;
 return query select membership.user_id,coalesce(nullif(btrim(person.name),''),'HIVE member'),case when p_vintage=2027 then (select 'vintage-avatar://' || a.object_key from public.hive_2027_avatars a where a.user_id=membership.user_id) else person.avatar_url end,
   coalesce(profile.introduction,''),coalesce(profile.focus,''),coalesce(profile.help_needed,''),coalesce(profile.ask_me_about,'')
 from public.hive_vintage_memberships membership
 join public.profiles person on person.id=membership.user_id
 left join public.hive_vintage_profiles profile on profile.community_id=membership.community_id and profile.vintage=membership.vintage and profile.user_id=membership.user_id
 where membership.community_id=p_community and membership.vintage=p_vintage
   and hive_private.vintage_profile_owner_active(membership.community_id,membership.vintage,membership.user_id)
 order by lower(coalesce(person.name,'')),membership.user_id;
end $$;

create or replace function public.hive_vintage_post_author(p_post uuid, p_area text)
returns table(display_name text, show_bee boolean, avatar_url text)
language sql stable security definer set search_path = '' as $$
  select case when visible.show_identity then coalesce(nullif(profile.name, ''), 'HIVE member') else 'HIVE member' end,
         not visible.show_identity,
         case when visible.show_identity then case when board.vintage=2027 then (select 'vintage-avatar://' || a.object_key from public.hive_2027_avatars a where a.user_id=post.author_id) else profile.avatar_url end else null end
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
         not visible.show_identity, case when visible.show_identity then case when board.vintage=2027 then (select 'vintage-avatar://' || a.object_key from public.hive_2027_avatars a where a.user_id=reply.author_id) else profile.avatar_url end else null end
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
