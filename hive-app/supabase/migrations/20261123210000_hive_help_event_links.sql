-- Links existing, explicitly scheduled events to their HIVE Help thread.
-- No calendar event or date is invented by this migration.
create table public.hive_vintage_help_event_links (
  event_id uuid primary key references public.events(id),
  post_id uuid not null references public.hive_vintage_board_posts(id)
);
alter table public.hive_vintage_help_event_links enable row level security;
revoke all on public.hive_vintage_help_event_links from public,anon,authenticated;
grant select on public.hive_vintage_help_event_links to authenticated;
create policy hive_help_event_links_read on public.hive_vintage_help_event_links for select to authenticated
  using (hive_private.can_read_vintage_post(post_id) and exists (
    select 1 from public.events event where event.id = event_id
  ));

-- Trusted operator supplies an existing event. Only same-month 2027 HIVE Help
-- threads are accepted; no member-facing link or event write is exposed here.
create function hive_private.link_2027_help_event(p_event uuid,p_post uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.events event
    join public.hive_vintage_board_posts post on post.id=p_post
    join public.hive_vintage_boards board on board.id=post.board_id
    where event.id=p_event and board.vintage=2027 and board.board_key='help'
      and post.help_month is not null and extract(year from event.event_date)=2027
      and extract(month from event.event_date)=post.help_month
  ) then raise exception 'Event and HIVE Help thread do not match'; end if;
  insert into public.hive_vintage_help_event_links(event_id,post_id) values(p_event,p_post)
    on conflict (event_id) do update set post_id=excluded.post_id;
end;
$$;
revoke all on function hive_private.link_2027_help_event(uuid,uuid) from public,anon,authenticated;
