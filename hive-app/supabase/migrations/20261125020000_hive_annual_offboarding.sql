-- Revocation and the durable external-access follow-up are one transaction.
-- A pending job is not proof that Drive or any other system was changed.
create table hive_private.hive_annual_offboarding (
 id uuid primary key,community_id uuid not null,vintage integer not null,membership_id uuid not null references public.hive_vintage_memberships(id),
 user_id uuid not null,requested_by uuid not null,external_status text not null default 'needs_inventory' check(external_status in ('needs_inventory','in_progress','verified','failed')),
 created_at timestamptz not null default now(),unique(membership_id)
);
revoke all on hive_private.hive_annual_offboarding from public,anon,authenticated,service_role;
create function public.hive_remove_annual_member(p_community uuid,p_vintage integer,p_member uuid,p_operation uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare target public.hive_vintage_memberships%rowtype; existing hive_private.hive_annual_offboarding%rowtype;
begin
 if auth.uid() is null or p_vintage is distinct from 2027 or p_operation is null or p_member is null or p_member=auth.uid() then raise exception 'Invalid removal';end if;
 perform 1 from public.hive_vintage_memberships where community_id=p_community and vintage=p_vintage and user_id=auth.uid() for update;
 if not found then raise exception 'Annual admin required';end if;
 perform 1 from public.hive_vintage_administrators g join public.hive_vintage_memberships m on m.id=g.membership_id where m.community_id=p_community and m.vintage=p_vintage and m.user_id=auth.uid() for key share of g;
 if not found or not public.hive_vintage_is_admin(p_community,p_vintage) then raise exception 'Annual admin required';end if;
 select * into existing from hive_private.hive_annual_offboarding where id=p_operation;
 if found then if (existing.community_id,existing.vintage,existing.user_id,existing.requested_by) is distinct from (p_community,p_vintage,p_member,auth.uid()) then raise exception 'Operation identity mismatch';end if;return existing.id;end if;
 select * into target from public.hive_vintage_memberships where community_id=p_community and vintage=p_vintage and user_id=p_member for update;
 if not found then raise exception 'Membership unavailable';end if;
 if exists(select 1 from public.hive_vintage_administrators where membership_id=target.id) then raise exception 'Admin removal requires separate role management';end if;
 select * into existing from hive_private.hive_annual_offboarding where membership_id=target.id;
 if found then return existing.id;end if;
 if target.state='revoked' then raise exception 'Membership already revoked; external access is unverified';end if;
 update public.hive_vintage_memberships set state='revoked' where id=target.id;
 insert into hive_private.hive_annual_offboarding(id,community_id,vintage,membership_id,user_id,requested_by) values(p_operation,p_community,p_vintage,target.id,p_member,auth.uid());
 return p_operation;
end $$;
revoke all on function public.hive_remove_annual_member(uuid,integer,uuid,uuid) from public,anon,authenticated;
grant execute on function public.hive_remove_annual_member(uuid,integer,uuid,uuid) to authenticated;
create function public.hive_annual_offboarding_status(p_community uuid,p_vintage integer)
returns table(user_id uuid,external_status text,created_at timestamptz) language plpgsql stable security definer set search_path='' as $$
begin
 if not public.hive_vintage_is_admin(p_community,p_vintage) then raise exception 'Annual admin required';end if;
 return query select job.user_id,job.external_status,job.created_at from hive_private.hive_annual_offboarding job where job.community_id=p_community and job.vintage=p_vintage order by job.created_at desc;
end $$;
revoke all on function public.hive_annual_offboarding_status(uuid,integer) from public,anon,authenticated;
grant execute on function public.hive_annual_offboarding_status(uuid,integer) to authenticated;
