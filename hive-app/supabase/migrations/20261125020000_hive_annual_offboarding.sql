-- Revocation and the durable external-access follow-up are one transaction.
-- A pending job is not proof that Drive or any other system was changed.
create table hive_private.hive_annual_offboarding (
 id uuid primary key,community_id uuid not null,vintage integer not null,membership_id uuid not null references public.hive_vintage_memberships(id),
 user_id uuid not null,requested_by uuid not null,external_status text not null default 'needs_inventory' check(external_status in ('needs_inventory','in_progress','awaiting_recheck','verified','failed')),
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
 if found then if (existing.community_id,existing.vintage,existing.user_id,existing.requested_by) is distinct from (p_community,p_vintage,p_member,auth.uid()) then raise exception 'Operation identity mismatch';end if; if not exists(select 1 from public.hive_vintage_memberships m where m.id=existing.membership_id and m.state='revoked') then raise exception 'Membership reactivated; removal needs a new review';end if;return existing.id;end if;
 select * into target from public.hive_vintage_memberships where community_id=p_community and vintage=p_vintage and user_id=p_member for update;
 if not found then raise exception 'Membership unavailable';end if;
 if exists(select 1 from public.hive_vintage_administrators where membership_id=target.id) then raise exception 'Admin removal requires separate role management';end if;
 select * into existing from hive_private.hive_annual_offboarding where membership_id=target.id;
 if found then if target.state<>'revoked' then raise exception 'Membership reactivated; removal needs a new review';end if;return existing.id;end if;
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
 return query select job.user_id,case when m.state='revoked' then job.external_status else 'reactivated' end,job.created_at from hive_private.hive_annual_offboarding job join public.hive_vintage_memberships m on m.id=job.membership_id where job.community_id=p_community and job.vintage=p_vintage order by job.created_at desc;
end $$;
revoke all on function public.hive_annual_offboarding_status(uuid,integer) from public,anon,authenticated;
grant execute on function public.hive_annual_offboarding_status(uuid,integer) to authenticated;

-- This is an evidence ledger only. No resource discovery, revocation, grant,
-- message, or provider call happens here. A future trusted reconciler must
-- inspect the real inventory and preserve independently authorized access.
create table hive_private.hive_offboarding_inventory (
 job_id uuid primary key references hive_private.hive_annual_offboarding(id),
 inventory jsonb not null, inventory_evidence text not null, recorded_at timestamptz not null default now(),
 recheck_evidence text, rechecked_at timestamptz
);
create table hive_private.hive_offboarding_resources (
 job_id uuid not null references hive_private.hive_annual_offboarding(id),
 resource_type text not null, resource_id text not null,
 result text not null default 'pending' check(result in ('pending','absent','retained_authorized','failed')),
 evidence text, checked_at timestamptz,
 primary key(job_id,resource_type,resource_id)
);
revoke all on hive_private.hive_offboarding_inventory,hive_private.hive_offboarding_resources from public,anon,authenticated,service_role;

create function public.hive_record_offboarding_inventory(p_job uuid,p_inventory jsonb,p_evidence text)
returns text language plpgsql security definer set search_path='' as $$
declare job hive_private.hive_annual_offboarding%rowtype; previous hive_private.hive_offboarding_inventory%rowtype;
begin
 if p_job is null or jsonb_typeof(p_inventory) is distinct from 'array' or jsonb_array_length(p_inventory)>500 or length(btrim(coalesce(p_evidence,''))) not between 1 and 2000 then raise exception 'Invalid inventory';end if;
 select * into job from hive_private.hive_annual_offboarding where id=p_job for update;
 if not found or not exists(select 1 from public.hive_vintage_memberships m where m.id=job.membership_id and m.state='revoked') then raise exception 'Removal is not active';end if;
 select * into previous from hive_private.hive_offboarding_inventory where job_id=p_job;
 if found then if previous.inventory is distinct from p_inventory or previous.inventory_evidence is distinct from p_evidence then raise exception 'Inventory already recorded';end if;return job.external_status;end if;
 if exists(select 1 from jsonb_array_elements(p_inventory) x where jsonb_typeof(x)<>'object' or coalesce(x->>'type','') not in ('drive','other') or length(btrim(coalesce(x->>'id',''))) not between 1 and 512 or (x->>'id') ~ '[[:cntrl:]]' or (select count(*) from jsonb_object_keys(x))<>2) then raise exception 'Invalid inventory resource';end if;
 if exists(select 1 from jsonb_array_elements(p_inventory) x group by x->>'type',x->>'id' having count(*)>1) then raise exception 'Duplicate inventory resource';end if;
 insert into hive_private.hive_offboarding_inventory(job_id,inventory,inventory_evidence) values(p_job,p_inventory,p_evidence);
 insert into hive_private.hive_offboarding_resources(job_id,resource_type,resource_id) select p_job,x->>'type',x->>'id' from jsonb_array_elements(p_inventory) x;
 update hive_private.hive_annual_offboarding set external_status=case when jsonb_array_length(p_inventory)=0 then 'awaiting_recheck' else 'in_progress' end where id=p_job returning external_status into job.external_status;
 return job.external_status;
end $$;

create function public.hive_record_offboarding_resource(p_job uuid,p_type text,p_resource text,p_result text,p_evidence text)
returns text language plpgsql security definer set search_path='' as $$
declare job hive_private.hive_annual_offboarding%rowtype; item hive_private.hive_offboarding_resources%rowtype; new_status text;
begin
 if p_result is null or p_result not in ('absent','retained_authorized','failed') or length(btrim(coalesce(p_evidence,''))) not between 1 and 2000 then raise exception 'Invalid resource evidence';end if;
 select * into job from hive_private.hive_annual_offboarding where id=p_job for update;
 if not found or not exists(select 1 from public.hive_vintage_memberships m where m.id=job.membership_id and m.state='revoked') then raise exception 'Removal is not active';end if;
 select * into item from hive_private.hive_offboarding_resources where job_id=p_job and resource_type=p_type and resource_id=p_resource for update;
 if not found then raise exception 'Resource not in inventory';end if;
 if item.result in ('absent','retained_authorized') then
  if item.result is distinct from p_result or item.evidence is distinct from p_evidence then raise exception 'Verified resource is immutable';end if;
  return job.external_status;
 end if;
 update hive_private.hive_offboarding_resources set result=p_result,evidence=p_evidence,checked_at=clock_timestamp() where job_id=p_job and resource_type=p_type and resource_id=p_resource;
 select case when exists(select 1 from hive_private.hive_offboarding_resources where job_id=p_job and result='failed') then 'failed'
   when exists(select 1 from hive_private.hive_offboarding_resources where job_id=p_job and result='pending') then 'in_progress' else 'awaiting_recheck' end into new_status;
 update hive_private.hive_annual_offboarding set external_status=new_status where id=p_job;
 return new_status;
end $$;
revoke all on function public.hive_record_offboarding_inventory(uuid,jsonb,text),public.hive_record_offboarding_resource(uuid,text,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.hive_record_offboarding_inventory(uuid,jsonb,text),public.hive_record_offboarding_resource(uuid,text,text,text,text) to service_role;

-- The trusted reconciler must re-inventory after processing resources. This
-- records its attestation; it does not itself inspect the external provider.
create function public.hive_finalize_offboarding(p_job uuid,p_inventory jsonb,p_evidence text)
returns text language plpgsql security definer set search_path='' as $$
declare job hive_private.hive_annual_offboarding%rowtype; saved hive_private.hive_offboarding_inventory%rowtype;
begin
 if p_job is null or jsonb_typeof(p_inventory) is distinct from 'array' or jsonb_array_length(p_inventory)>500 or length(btrim(coalesce(p_evidence,''))) not between 1 and 2000 then raise exception 'Invalid recheck';end if;
 select * into job from hive_private.hive_annual_offboarding where id=p_job for update;
 if not found then raise exception 'Removal unavailable';end if;
 perform 1 from public.hive_vintage_memberships m where m.id=job.membership_id and m.state='revoked' for update;
 if not found then raise exception 'Removal is not active';end if;
 select * into saved from hive_private.hive_offboarding_inventory where job_id=p_job for update;
 if not found then raise exception 'Inventory required';end if;
 if jsonb_array_length(saved.inventory)<>jsonb_array_length(p_inventory) or not (saved.inventory @> p_inventory and p_inventory @> saved.inventory) then raise exception 'Recheck inventory changed';end if;
 if exists(select 1 from hive_private.hive_offboarding_resources where job_id=p_job and result not in ('absent','retained_authorized')) then raise exception 'Resources unresolved';end if;
 if job.external_status='verified' then
  if saved.recheck_evidence is distinct from p_evidence then raise exception 'Recheck already recorded';end if;
  return 'verified';
 end if;
 if job.external_status<>'awaiting_recheck' then raise exception 'Removal not ready for recheck';end if;
 update hive_private.hive_offboarding_inventory set recheck_evidence=p_evidence,rechecked_at=clock_timestamp() where job_id=p_job;
 update hive_private.hive_annual_offboarding set external_status='verified' where id=p_job;
 return 'verified';
end $$;
revoke all on function public.hive_finalize_offboarding(uuid,jsonb,text) from public,anon,authenticated,service_role;
grant execute on function public.hive_finalize_offboarding(uuid,jsonb,text) to service_role;
