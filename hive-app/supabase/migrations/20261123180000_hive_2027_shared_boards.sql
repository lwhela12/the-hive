-- Isolated 2027 foundation. No existing board tables or 2026 policies change.
-- No groups or boards are seeded here; deployment and rollover require review.
create table public.hive_vintage_board_groups (
  vintage integer primary key check (vintage between 2026 and 9999),
  legacy_community_id uuid not null references public.communities(id),
  tech_community_id uuid not null references public.communities(id),
  check (legacy_community_id <> tech_community_id),
  foreign key (legacy_community_id, vintage) references public.hive_vintage_config(community_id, vintage),
  foreign key (tech_community_id, vintage) references public.hive_vintage_config(community_id, vintage)
);
create table public.hive_vintage_boards (
  id uuid primary key default gen_random_uuid(),
  vintage integer not null references public.hive_vintage_board_groups(vintage),
  board_key text not null check (board_key in ('help', 'approved', 'discussion')),
  unique (vintage, board_key)
);
create table public.hive_vintage_board_posts (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.hive_vintage_boards(id),
  author_id uuid not null references public.profiles(id),
  audience text not null check (audience in ('legacy', 'tech', 'both')),
  title text not null check (length(btrim(title)) between 1 and 200),
  content text not null default '',
  created_at timestamptz not null default now()
);
create table public.hive_vintage_board_replies (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.hive_vintage_board_posts(id),
  author_id uuid not null references public.profiles(id),
  content text not null check (length(btrim(content)) > 0),
  created_at timestamptz not null default now()
);
create index hive_vintage_board_posts_board on public.hive_vintage_board_posts(board_id, created_at desc);
create index hive_vintage_board_replies_post on public.hive_vintage_board_replies(post_id, created_at);
alter table public.hive_vintage_board_groups enable row level security;
alter table public.hive_vintage_boards enable row level security;
alter table public.hive_vintage_board_posts enable row level security;
alter table public.hive_vintage_board_replies enable row level security;
revoke all on public.hive_vintage_board_groups, public.hive_vintage_boards, public.hive_vintage_board_posts, public.hive_vintage_board_replies from public, anon, authenticated;

-- Each predicate uses the authenticated identity and checks the vintage window.
-- No caller can supply an actor ID. Schema is not an exposed API schema.
create function hive_private.can_read_vintage_board(p_board uuid, p_audience text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.hive_vintage_boards b
    join public.hive_vintage_board_groups g on g.vintage = b.vintage
    where b.id = p_board and (
      (p_audience in ('legacy', 'both') and hive_private.has_active_vintage(g.legacy_community_id, b.vintage))
      or (p_audience in ('tech', 'both') and hive_private.has_active_vintage(g.tech_community_id, b.vintage))
    )
  );
$$;
create function hive_private.can_read_vintage_post(p_post uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.hive_vintage_board_posts p
    where p.id = p_post and hive_private.can_read_vintage_board(p.board_id, p.audience));
$$;
revoke all on function hive_private.can_read_vintage_board(uuid,text), hive_private.can_read_vintage_post(uuid) from public, anon, authenticated;
grant usage on schema hive_private to authenticated;
grant execute on function hive_private.can_read_vintage_board(uuid,text), hive_private.can_read_vintage_post(uuid) to authenticated;
grant select on public.hive_vintage_boards, public.hive_vintage_board_posts, public.hive_vintage_board_replies to authenticated;
grant insert on public.hive_vintage_board_posts, public.hive_vintage_board_replies to authenticated;
create policy vintage_board_read on public.hive_vintage_boards for select to authenticated
  using (hive_private.can_read_vintage_board(id, 'both'));
create policy vintage_post_read on public.hive_vintage_board_posts for select to authenticated
  using (hive_private.can_read_vintage_board(board_id, audience));
create policy vintage_post_insert on public.hive_vintage_board_posts for insert to authenticated
  with check (author_id = auth.uid() and hive_private.can_read_vintage_board(board_id, audience));
create policy vintage_reply_read on public.hive_vintage_board_replies for select to authenticated
  using (hive_private.can_read_vintage_post(post_id));
create policy vintage_reply_insert on public.hive_vintage_board_replies for insert to authenticated
  with check (author_id = auth.uid() and hive_private.can_read_vintage_post(post_id));

-- Resolves a shared board only when the caller belongs to the selected HIVE.
-- Private-audience posts remain independently enforced by row policies.
create function public.hive_vintage_resolve_board(p_vintage integer, p_area text, p_board_key text)
returns table(id uuid, vintage integer, board_key text)
language sql stable security definer set search_path = '' as $$
  select b.id, b.vintage, b.board_key
  from public.hive_vintage_boards b
  join public.hive_vintage_board_groups g on g.vintage = b.vintage
  where b.vintage = p_vintage and b.board_key = p_board_key
    and case p_area
      when 'legacy' then hive_private.has_active_vintage(g.legacy_community_id, b.vintage)
      when 'tech' then hive_private.has_active_vintage(g.tech_community_id, b.vintage)
      else false
    end;
$$;
revoke all on function public.hive_vintage_resolve_board(integer,text,text) from public, anon, authenticated;
grant execute on function public.hive_vintage_resolve_board(integer,text,text) to authenticated;

-- The client may name its selected community, but the server verifies that it
-- is one of this vintage's two groups and that the signed-in member belongs.
create function public.hive_vintage_selected_area(p_vintage integer, p_community uuid)
returns text language sql stable security definer set search_path = '' as $$
  select case
    when g.legacy_community_id = p_community then 'legacy'
    when g.tech_community_id = p_community then 'tech'
    else null end
  from public.hive_vintage_board_groups g
  where g.vintage = p_vintage
    and p_community in (g.legacy_community_id, g.tech_community_id)
    and hive_private.has_active_vintage(p_community, g.vintage);
$$;
revoke all on function public.hive_vintage_selected_area(integer,uuid) from public, anon, authenticated;
grant execute on function public.hive_vintage_selected_area(integer,uuid) to authenticated;

-- One identifiable thread per month, without altering user-authored threads.
-- A trusted rollout operator explicitly supplies the real author; nothing is
-- seeded automatically or exposed as a member-callable function.
alter table public.hive_vintage_board_posts add column help_month integer check (help_month between 1 and 12);
create unique index hive_vintage_help_month_once
  on public.hive_vintage_board_posts (board_id, help_month) where help_month is not null;
create function hive_private.seed_2027_help(p_author uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare help_board uuid; inserted_count integer;
begin
  select id into help_board from public.hive_vintage_boards where vintage = 2027 and board_key = 'help';
  if help_board is null then raise exception '2027 HIVE Help board is not configured'; end if;
  if not exists (select 1 from public.profiles where id = p_author) then raise exception 'HIVE Help author does not exist'; end if;
  insert into public.hive_vintage_board_posts (board_id, author_id, audience, title, content, help_month)
  select help_board, p_author, 'both', theme.title, theme.content || E'\n\nLegacy sets the focus; Tech can adapt activities locally. Share ideas, links, updates, and photos in this thread.', theme.month
  from (values
    (1, 'January: Meet the group', 'Meet the group, plan the year, and establish roles.'),
    (2, 'February: Love Week', 'Celebrate Love Week. Legacy members draw names anonymously.'),
    (3, 'March: Support women', 'Proposed focus.'),
    (4, 'April: Native planting and pollinators', 'Proposed focus.'),
    (5, 'May: Care for caregivers', 'Proposed focus.'),
    (6, 'June: LGBTQIA+ community support', 'Explore ways to support the LGBTQIA+ community.'),
    (7, 'July: Post-fireworks cleanup', 'Coordinate a cleanup after fireworks.'),
    (8, 'August: School supplies', 'Coordinate a school-supply effort.'),
    (9, 'September: Collect meal containers', 'Coordinate the collection of meal containers.'),
    (10, 'October: Collect nonperishable food', 'Coordinate the collection of nonperishable food.'),
    (11, 'November: Thanksgiving meals', 'Prepare and deliver Thanksgiving meals together.'),
    (12, 'December: Beanies and essentials satchels', 'Gather beanies and prepare crocheted essentials satchels.')
  ) as theme(month, title, content)
  on conflict (board_id, help_month) where help_month is not null do nothing;
  get diagnostics inserted_count = row_count;
  return inserted_count;
end;
$$;
revoke all on function hive_private.seed_2027_help(uuid) from public, anon, authenticated;
-- Members can start ordinary threads but cannot impersonate an annual slot.
alter policy vintage_post_insert on public.hive_vintage_board_posts
  with check (author_id = auth.uid() and help_month is null and hive_private.can_read_vintage_board(board_id, audience));

-- Writers may correct their own text while their vintage access remains active.
-- Column grants prevent edits to identity, audience, board or annual slot.
grant update (title, content) on public.hive_vintage_board_posts to authenticated;
grant update (content) on public.hive_vintage_board_replies to authenticated;
create policy vintage_post_update_own on public.hive_vintage_board_posts for update to authenticated
  using (author_id = auth.uid() and hive_private.can_read_vintage_board(board_id, audience))
  with check (author_id = auth.uid() and hive_private.can_read_vintage_board(board_id, audience));
create policy vintage_reply_update_own on public.hive_vintage_board_replies for update to authenticated
  using (author_id = auth.uid() and hive_private.can_read_vintage_post(post_id))
  with check (author_id = auth.uid() and hive_private.can_read_vintage_post(post_id));

-- Return only the identity of the writer of a visible thread. A former member
-- becomes a generic bee; members of the other HIVE must opt into shared identity.
create function public.hive_vintage_post_author(p_post uuid, p_area text)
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
          or (profile.profile_scope = 'all_hives' and m.community_id in (groups.legacy_community_id, groups.tech_community_id)))
    ) as show_identity
  ) visible
  where post.id = p_post
    and public.hive_vintage_selected_area(board.vintage, case p_area when 'legacy' then groups.legacy_community_id when 'tech' then groups.tech_community_id end) = p_area
    and post.audience in (p_area, 'both');
$$;
revoke all on function public.hive_vintage_post_author(uuid,text) from public, anon, authenticated;
grant execute on function public.hive_vintage_post_author(uuid,text) to authenticated;

-- Preserve archive and discussion structure through a future reviewed import.
-- Attachment metadata is retained; access to the referenced files requires a
-- separate vintage-aware storage policy before it can be surfaced in the app.
alter table public.hive_vintage_board_posts add column archived_at timestamptz;
alter table public.hive_vintage_board_posts add column attachments jsonb not null default '[]'::jsonb;
alter table public.hive_vintage_board_replies add column parent_reply_id uuid references public.hive_vintage_board_replies(id);
alter table public.hive_vintage_board_replies add column attachments jsonb not null default '[]'::jsonb;
-- HIVE Approved is the only shared board whose threads carry forward.
-- Original identities remain internal for attribution and deduplication; access
-- is determined by the destination vintage, never by the original author.
alter table public.hive_vintage_board_posts add column carried_from_post_id uuid references public.hive_vintage_board_posts(id);
alter table public.hive_vintage_board_replies add column carried_from_reply_id uuid references public.hive_vintage_board_replies(id);
create unique index hive_vintage_carried_post_once on public.hive_vintage_board_posts (board_id, carried_from_post_id) where carried_from_post_id is not null;
create unique index hive_vintage_carried_reply_once on public.hive_vintage_board_replies (post_id, carried_from_reply_id) where carried_from_reply_id is not null;
alter policy vintage_post_insert on public.hive_vintage_board_posts
  with check (author_id = auth.uid() and help_month is null and carried_from_post_id is null and hive_private.can_read_vintage_board(board_id, audience));
alter policy vintage_reply_insert on public.hive_vintage_board_replies
  with check (author_id = auth.uid() and carried_from_reply_id is null and hive_private.can_read_vintage_post(post_id));

-- Deliberately callable only by a trusted rollout operator after the two years
-- have been configured. No previous-year memberships or access are copied.
create function hive_private.carry_forward_approved(p_from integer, p_to integer)
returns table(posts_copied integer, replies_copied integer)
language plpgsql security definer set search_path = '' as $$
declare from_board uuid; to_board uuid; n_posts integer; n_replies integer;
begin
  if p_to <> p_from + 1 then raise exception 'Approved carry-forward requires consecutive vintages'; end if;
  select id into from_board from public.hive_vintage_boards where vintage = p_from and board_key = 'approved';
  select id into to_board from public.hive_vintage_boards where vintage = p_to and board_key = 'approved';
  if from_board is null or to_board is null then raise exception 'Both Approved boards must be configured'; end if;
  insert into public.hive_vintage_board_posts(board_id, author_id, audience, title, content, created_at, archived_at, attachments, carried_from_post_id)
  select to_board, author_id, audience, title, content, created_at, archived_at, attachments, id
  from public.hive_vintage_board_posts where board_id = from_board
  on conflict (board_id, carried_from_post_id) where carried_from_post_id is not null do nothing;
  get diagnostics n_posts = row_count;
  insert into public.hive_vintage_board_replies(post_id, author_id, content, created_at, attachments, carried_from_reply_id, source_2026_share_scope)
  select dest.id, source_reply.author_id, source_reply.content, source_reply.created_at, source_reply.attachments, source_reply.id, source_reply.source_2026_share_scope
  from public.hive_vintage_board_posts dest
  join public.hive_vintage_board_replies source_reply on source_reply.post_id = dest.carried_from_post_id
  where dest.board_id = to_board
  on conflict (post_id, carried_from_reply_id) where carried_from_reply_id is not null do nothing;
  get diagnostics n_replies = row_count;
  update public.hive_vintage_board_replies child
  set parent_reply_id = parent.id
  from public.hive_vintage_board_replies source_child
  join public.hive_vintage_board_replies parent on parent.carried_from_reply_id = source_child.parent_reply_id
  join public.hive_vintage_board_posts dest_post on dest_post.id = parent.post_id
  where child.carried_from_reply_id = source_child.id and child.post_id = parent.post_id
    and dest_post.board_id = to_board and child.parent_reply_id is distinct from parent.id;
  return query select n_posts, n_replies;
end;
$$;
revoke all on function hive_private.carry_forward_approved(integer,integer) from public, anon, authenticated;

-- Historical source references are migration metadata, not member input.
alter table public.hive_vintage_board_posts add column source_2026_post_id uuid;
alter table public.hive_vintage_board_replies add column source_2026_reply_id uuid;
alter table public.hive_vintage_board_replies add column source_2026_share_scope text;
create unique index hive_vintage_import_post_once on public.hive_vintage_board_posts(board_id, source_2026_post_id) where source_2026_post_id is not null;
create unique index hive_vintage_import_reply_once on public.hive_vintage_board_replies(post_id, source_2026_reply_id) where source_2026_reply_id is not null;
alter policy vintage_post_insert on public.hive_vintage_board_posts
  with check (author_id = auth.uid() and help_month is null and carried_from_post_id is null and source_2026_post_id is null and hive_private.can_read_vintage_board(board_id, audience));
alter policy vintage_reply_insert on public.hive_vintage_board_replies
  with check (author_id = auth.uid() and carried_from_reply_id is null and source_2026_reply_id is null and source_2026_share_scope is null and hive_private.can_read_vintage_post(post_id));

-- Preparation only: application and storage policies for these records must be
-- verified before this function is executed against real data.
create function hive_private.import_2026_approved(p_source_category uuid)
returns table(posts_imported integer, replies_imported integer)
language plpgsql security definer set search_path = '' as $$
declare destination uuid; n_posts integer; n_replies integer;
begin
  if not exists (select 1 from public.board_categories where id = p_source_category and name = 'HIVE Approved' and reach = 'all_hives') then
    raise exception 'Source is not the shared HIVE Approved board';
  end if;
  select id into destination from public.hive_vintage_boards where vintage = 2027 and board_key = 'approved';
  if destination is null then raise exception '2027 HIVE Approved board is not configured'; end if;
  if exists (select 1 from public.board_posts where category_id = p_source_category and (visibility is null or visibility not in ('all_hives','public'))) then
    raise exception 'Source has posts requiring separate audience review';
  end if;
  insert into public.hive_vintage_board_posts(board_id,author_id,audience,title,content,created_at,archived_at,attachments,source_2026_post_id)
  select destination, p.author_id, 'both', p.title, coalesce(p.content,''), p.created_at, p.archived_at, coalesce(p.attachments,'[]'::jsonb), p.id
  from public.board_posts p where p.category_id = p_source_category
  on conflict (board_id,source_2026_post_id) where source_2026_post_id is not null do nothing;
  get diagnostics n_posts = row_count;
  insert into public.hive_vintage_board_replies(post_id,author_id,content,created_at,attachments,source_2026_reply_id,source_2026_share_scope)
  select dst.id,r.author_id,r.content,r.created_at,coalesce(r.attachments,'[]'::jsonb),r.id,r.share_scope
  from public.board_replies r join public.hive_vintage_board_posts dst on dst.source_2026_post_id=r.post_id and dst.board_id=destination
  on conflict (post_id,source_2026_reply_id) where source_2026_reply_id is not null do nothing;
  get diagnostics n_replies = row_count;
  update public.hive_vintage_board_replies child set parent_reply_id=parent.id
  from public.board_replies source_child
  join public.hive_vintage_board_replies parent on parent.source_2026_reply_id=source_child.parent_reply_id
  join public.hive_vintage_board_posts dst on dst.id=parent.post_id
  where child.source_2026_reply_id=source_child.id and child.post_id=parent.post_id and dst.board_id=destination
    and child.parent_reply_id is distinct from parent.id;
  return query select n_posts,n_replies;
end;
$$;
revoke all on function hive_private.import_2026_approved(uuid) from public, anon, authenticated;

create function public.hive_vintage_reply_author(p_reply uuid, p_area text)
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
          or (profile.profile_scope = 'all_hives' and m.community_id in (groups.legacy_community_id, groups.tech_community_id)))) as show_identity
  ) visible
  where reply.id = p_reply
    and public.hive_vintage_selected_area(board.vintage, case p_area when 'legacy' then groups.legacy_community_id when 'tech' then groups.tech_community_id end) = p_area
    and post.audience in (p_area,'both');
$$;
revoke all on function public.hive_vintage_reply_author(uuid,text) from public, anon, authenticated;
grant execute on function public.hive_vintage_reply_author(uuid,text) to authenticated;

-- Historical import-only fields cannot be supplied through the member API.
-- New attachments are recorded through the scoped file workflow, not JSON.
alter policy vintage_post_insert on public.hive_vintage_board_posts
  with check (author_id = auth.uid() and help_month is null and carried_from_post_id is null
    and source_2026_post_id is null and archived_at is null and attachments = '[]'::jsonb
    and hive_private.can_read_vintage_board(board_id, audience));
-- Resolve the parent under the caller's post access without recursive RLS.
create function hive_private.valid_vintage_reply_parent(p_post uuid,p_parent uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_parent is null or (hive_private.can_read_vintage_post(p_post) and exists
    (select 1 from public.hive_vintage_board_replies r where r.id=p_parent and r.post_id=p_post));
$$;
revoke all on function hive_private.valid_vintage_reply_parent(uuid,uuid) from public,anon,authenticated;
grant execute on function hive_private.valid_vintage_reply_parent(uuid,uuid) to authenticated;
alter policy vintage_reply_insert on public.hive_vintage_board_replies
  with check (author_id = auth.uid() and carried_from_reply_id is null and source_2026_reply_id is null
    and source_2026_share_scope is null and hive_private.valid_vintage_reply_parent(post_id,parent_reply_id) and attachments = '[]'::jsonb
    and hive_private.can_read_vintage_post(post_id));
