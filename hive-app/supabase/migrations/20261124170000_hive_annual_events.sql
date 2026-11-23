-- An existing event appears in an annual calendar only after a trusted link.
-- Event row access remains governed by the existing events RLS.
create table public.hive_vintage_event_links (
 event_id uuid primary key references public.events(id),
 community_id uuid not null,
 vintage integer not null,
 created_at timestamptz not null default now(),
 foreign key(community_id,vintage) references public.hive_vintage_config(community_id,vintage)
);
alter table public.hive_vintage_event_links enable row level security;
revoke all on public.hive_vintage_event_links from public,anon,authenticated;
grant select on public.hive_vintage_event_links to authenticated;
-- Break the event/link RLS cycle in a security-definer predicate. It grants
-- access only to the exact linked event while community and year still match.
create function hive_private.can_read_vintage_event(p_event uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.hive_vintage_event_links link join public.events event on event.id=link.event_id
  where link.event_id=p_event and event.community_id=link.community_id and extract(year from event.event_date)=link.vintage
    and hive_private.has_active_vintage(link.community_id,link.vintage));
$$;
revoke all on function hive_private.can_read_vintage_event(uuid) from public,anon,authenticated;
grant execute on function hive_private.can_read_vintage_event(uuid) to authenticated;
create policy hive_vintage_linked_event_read on public.events for select to authenticated using(hive_private.can_read_vintage_event(id));

-- Legacy permissive event policies must not bypass a linked year's membership.
-- Unlinked events keep precisely their existing 2026 behavior.
create function hive_private.vintage_event_visibility_guard(p_event uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select not exists(select 1 from public.hive_vintage_event_links link where link.event_id=p_event)
   or hive_private.can_read_vintage_event(p_event);
$$;
revoke all on function hive_private.vintage_event_visibility_guard(uuid) from public,anon,authenticated;
grant execute on function hive_private.vintage_event_visibility_guard(uuid) to authenticated;
create policy hive_vintage_linked_event_guard on public.events as restrictive for select to authenticated using(hive_private.vintage_event_visibility_guard(id));

create policy hive_vintage_event_links_read on public.hive_vintage_event_links for select to authenticated
 using (public.hive_vintage_selected_area(vintage,community_id) is not null and exists(select 1 from public.events event where event.id=event_id and event.community_id=hive_vintage_event_links.community_id and extract(year from event.event_date)=hive_vintage_event_links.vintage));
create function hive_private.link_vintage_event(p_event uuid,p_community uuid,p_vintage integer)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.events event where event.id=p_event and event.community_id=p_community and extract(year from event.event_date)=p_vintage) then raise exception 'Event does not match annual HIVE'; end if;
 insert into public.hive_vintage_event_links(event_id,community_id,vintage) values(p_event,p_community,p_vintage) on conflict(event_id) do nothing;
 if not exists(select 1 from public.hive_vintage_event_links where event_id=p_event and community_id=p_community and vintage=p_vintage) then raise exception 'Event already linked elsewhere'; end if;
end $$;
revoke all on function hive_private.link_vintage_event(uuid,uuid,integer) from public,anon,authenticated;
