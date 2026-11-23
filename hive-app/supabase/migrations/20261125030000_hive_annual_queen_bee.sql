-- An admin chooses the Legacy member in focus for each annual meeting.
create table public.hive_vintage_queen_bee (
 event_id uuid primary key references public.hive_vintage_event_links(event_id),community_id uuid not null,vintage integer not null,
 member_id uuid not null,version integer not null default 1,updated_at timestamptz not null default now(),
 foreign key(community_id,member_id,vintage) references public.hive_vintage_memberships(community_id,user_id,vintage)
);
alter table public.hive_vintage_queen_bee enable row level security;
revoke all on public.hive_vintage_queen_bee from public,anon,authenticated;
grant select on public.hive_vintage_queen_bee to authenticated;
create policy hive_annual_queen_read on public.hive_vintage_queen_bee for select to authenticated
 using(public.hive_vintage_selected_area(vintage,community_id)='legacy' and exists(select 1 from public.hive_vintage_event_links l join public.events e on e.id=l.event_id where l.event_id=hive_vintage_queen_bee.event_id and l.community_id=hive_vintage_queen_bee.community_id and l.vintage=hive_vintage_queen_bee.vintage and e.event_type='meeting'));
create table hive_private.hive_queen_receipts(operation_id uuid primary key,actor_id uuid not null,event_id uuid not null,member_id uuid not null,version integer not null);
revoke all on hive_private.hive_queen_receipts from public,anon,authenticated,service_role;
create function public.hive_set_annual_queen(p_community uuid,p_vintage integer,p_event uuid,p_member uuid,p_operation uuid,p_expected integer)
returns integer language plpgsql security definer set search_path='' as $$
declare receipt hive_private.hive_queen_receipts%rowtype;current_version integer;new_version integer;
begin
 if auth.uid() is null or p_vintage is distinct from 2027 or p_member is null or p_operation is null or p_expected is null or p_expected<0 then raise exception 'Invalid selection';end if;
 perform 1 from public.hive_vintage_memberships where community_id=p_community and vintage=p_vintage and user_id=auth.uid() for update;
 if not found then raise exception 'Annual admin required';end if;
 perform 1 from public.hive_vintage_administrators g join public.hive_vintage_memberships m on m.id=g.membership_id where m.community_id=p_community and m.vintage=p_vintage and m.user_id=auth.uid() for key share of g;
 if not found or not public.hive_vintage_is_admin(p_community,p_vintage) or public.hive_vintage_selected_area(p_vintage,p_community) is distinct from 'legacy' then raise exception 'Legacy admin required';end if;
 if not exists(select 1 from public.hive_vintage_event_links l join public.events e on e.id=l.event_id where l.event_id=p_event and l.community_id=p_community and l.vintage=p_vintage and e.event_type='meeting' and e.community_id=p_community and extract(year from e.event_date)=p_vintage) then raise exception 'Meeting unavailable';end if;
 select * into receipt from hive_private.hive_queen_receipts where operation_id=p_operation;
 if found then if (receipt.actor_id,receipt.event_id,receipt.member_id) is distinct from (auth.uid(),p_event,p_member) then raise exception 'Operation identity mismatch';end if;return receipt.version;end if;
 perform 1 from public.hive_vintage_memberships where community_id=p_community and vintage=p_vintage and user_id=p_member and state='active' for share;
 if not found or not hive_private.vintage_profile_owner_active(p_community,p_vintage,p_member) then raise exception 'Member unavailable';end if;
 -- Serialize even first selections for this event without inventing a queen.
 perform pg_advisory_xact_lock(hashtextextended(p_event::text,87321));
 select version into current_version from public.hive_vintage_queen_bee where event_id=p_event for update;
 if coalesce(current_version,0)<>p_expected then raise exception 'Selection conflict' using errcode='40001';end if;
 insert into public.hive_vintage_queen_bee(event_id,community_id,vintage,member_id,version) values(p_event,p_community,p_vintage,p_member,1)
 on conflict(event_id) do update set member_id=excluded.member_id,version=hive_vintage_queen_bee.version+1,updated_at=now() returning version into new_version;
 insert into hive_private.hive_queen_receipts values(p_operation,auth.uid(),p_event,p_member,new_version);
 return new_version;
end $$;
revoke all on function public.hive_set_annual_queen(uuid,integer,uuid,uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.hive_set_annual_queen(uuid,integer,uuid,uuid,uuid,integer) to authenticated;
