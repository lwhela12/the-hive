-- The annual treasurer is explicitly chosen; 2026 roles do not carry over.
-- This grant does not itself authorize ledger access or connect a bank.
create table hive_private.hive_annual_treasurers (
 community_id uuid not null,vintage integer not null,membership_id uuid not null references public.hive_vintage_memberships(id),
 granted_by uuid not null,granted_at timestamptz not null default now(),primary key(community_id,vintage),
 foreign key(community_id,vintage) references public.hive_vintage_config(community_id,vintage)
);
revoke all on hive_private.hive_annual_treasurers from public,anon,authenticated,service_role;
create function public.hive_annual_treasurer(p_community uuid,p_vintage integer)
returns uuid language plpgsql stable security definer set search_path='' as $$
declare person uuid;
begin
 if p_vintage is distinct from 2027 or not public.hive_vintage_is_admin(p_community,p_vintage) then raise exception 'Annual admin required';end if;
 select m.user_id into person from hive_private.hive_annual_treasurers t join public.hive_vintage_memberships m on m.id=t.membership_id
 where t.community_id=p_community and t.vintage=p_vintage;
 return person;
end $$;
revoke all on function public.hive_annual_treasurer(uuid,integer) from public,anon,authenticated;
grant execute on function public.hive_annual_treasurer(uuid,integer) to authenticated;

create table hive_private.hive_annual_treasurer_receipts (
 operation_id uuid primary key,actor_id uuid not null,community_id uuid not null,vintage integer not null,expected uuid,member uuid
);
revoke all on hive_private.hive_annual_treasurer_receipts from public,anon,authenticated,service_role;

-- Serialize changes within the vintage. A stale admin cannot replace an
-- assignment made since they opened the roster. Repeating a successful
-- operation returns its original receipt without applying it again.
create function public.hive_set_annual_treasurer(p_community uuid,p_vintage integer,p_expected uuid,p_member uuid,p_operation uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare current_person uuid;target uuid;receipt hive_private.hive_annual_treasurer_receipts%rowtype;
begin
 if auth.uid() is null or p_vintage is distinct from 2027 or p_operation is null then raise exception 'Annual admin required';end if;
 perform 1 from public.hive_vintage_config where community_id=p_community and vintage=p_vintage for update;
 if not found or not public.hive_vintage_is_admin(p_community,p_vintage) or public.hive_vintage_selected_area(p_vintage,p_community) is null then raise exception 'Annual admin required';end if;
 select * into receipt from hive_private.hive_annual_treasurer_receipts where operation_id=p_operation;
 if found then
  if (receipt.actor_id,receipt.community_id,receipt.vintage,receipt.expected,receipt.member) is distinct from (auth.uid(),p_community,p_vintage,p_expected,p_member) then raise exception 'Operation identity mismatch';end if;
  return true;
 end if;
 select m.user_id into current_person from hive_private.hive_annual_treasurers t join public.hive_vintage_memberships m on m.id=t.membership_id where t.community_id=p_community and t.vintage=p_vintage;
 if current_person is not distinct from p_member then
  insert into hive_private.hive_annual_treasurer_receipts values(p_operation,auth.uid(),p_community,p_vintage,p_expected,p_member);return true;end if;
 if current_person is distinct from p_expected then raise exception 'Treasurer changed; refresh the roster' using errcode='40001';end if;
 if p_member is not null then
  select id into target from public.hive_vintage_memberships where community_id=p_community and vintage=p_vintage and user_id=p_member and state='active' for update;
  if not found then raise exception 'Choose an active annual member';end if;
  insert into hive_private.hive_annual_treasurers(community_id,vintage,membership_id,granted_by) values(p_community,p_vintage,target,auth.uid())
  on conflict(community_id,vintage) do update set membership_id=excluded.membership_id,granted_by=excluded.granted_by,granted_at=now();
 else
  delete from hive_private.hive_annual_treasurers where community_id=p_community and vintage=p_vintage;
 end if;
 insert into hive_private.hive_annual_treasurer_receipts values(p_operation,auth.uid(),p_community,p_vintage,p_expected,p_member);
 return true;
end $$;
revoke all on function public.hive_set_annual_treasurer(uuid,integer,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.hive_set_annual_treasurer(uuid,integer,uuid,uuid,uuid) to authenticated;
