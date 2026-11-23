-- Review decisions are year- and HIVE-specific; the existing waitlist remains unchanged.
create table hive_private.hive_interest_decisions (
 community_id uuid not null,vintage integer not null,interest_id uuid not null references public.waitlist(id),
 decision text not null check(decision in ('needs_review','approved_for_invite','not_moving_forward')),
 version integer not null,updated_by uuid not null,updated_at timestamptz not null default now(),
 primary key(community_id,vintage,interest_id),foreign key(community_id,vintage) references public.hive_vintage_config(community_id,vintage)
);
create table hive_private.hive_interest_decision_receipts (
 operation_id uuid primary key,community_id uuid not null,vintage integer not null,interest_id uuid not null,
 actor_id uuid not null,expected integer not null,decision text not null,result integer not null
);
revoke all on hive_private.hive_interest_decisions,hive_private.hive_interest_decision_receipts from public,anon,authenticated,service_role;

drop function public.hive_annual_interest_page(uuid,integer,timestamptz,uuid);
create function public.hive_annual_interest_page(p_community uuid,p_vintage integer,p_before timestamptz default null,p_before_id uuid default null)
returns table(interest_id uuid,name text,email text,message text,first_recorded_at timestamptz,decision text,version integer)
language plpgsql stable security definer set search_path='' as $$
declare area text;slug text;
begin
 if p_vintage is distinct from 2027 or not public.hive_vintage_is_admin(p_community,p_vintage) then raise exception 'Annual admin required';end if;
 area:=public.hive_vintage_selected_area(p_vintage,p_community);
 if area='legacy' then slug:='default';elsif area='tech' then slug:='tech';else raise exception 'Annual admin required';end if;
 if (p_before is null)<>(p_before_id is null) then raise exception 'Invalid cursor';end if;
 return query select w.id,w.name,w.email,w.message,w.created_at,coalesce(d.decision,'needs_review'),coalesce(d.version,0)
 from public.waitlist w left join hive_private.hive_interest_decisions d on d.community_id=p_community and d.vintage=p_vintage and d.interest_id=w.id
 where w.status='new' and (w.interested_in=slug or slug=any(coalesce(w.interest_slugs,array[]::text[])))
 and (p_before is null or (coalesce(w.created_at,'epoch'::timestamptz),w.id)<(p_before,p_before_id))
 order by coalesce(w.created_at,'epoch'::timestamptz) desc,w.id desc limit 20;
end $$;
revoke all on function public.hive_annual_interest_page(uuid,integer,timestamptz,uuid) from public,anon,authenticated,service_role;
grant execute on function public.hive_annual_interest_page(uuid,integer,timestamptz,uuid) to authenticated;

create function public.hive_decide_annual_interest(p_community uuid,p_vintage integer,p_interest uuid,p_decision text,p_expected integer,p_operation uuid)
returns integer language plpgsql security definer set search_path='' as $$
declare area text;slug text;existing hive_private.hive_interest_decisions%rowtype;receipt hive_private.hive_interest_decision_receipts%rowtype;next_version integer;
begin
 if auth.uid() is null or p_vintage is distinct from 2027 or p_interest is null or p_operation is null or p_expected is null or p_expected<0 or p_decision is null or p_decision not in ('needs_review','approved_for_invite','not_moving_forward') then raise exception 'Invalid review';end if;
 perform 1 from public.hive_vintage_memberships where community_id=p_community and vintage=p_vintage and user_id=auth.uid() for update;
 if not found or not public.hive_vintage_is_admin(p_community,p_vintage) then raise exception 'Annual admin required';end if;
 area:=public.hive_vintage_selected_area(p_vintage,p_community);
 if area='legacy' then slug:='default';elsif area='tech' then slug:='tech';else raise exception 'Annual admin required';end if;
 select * into receipt from hive_private.hive_interest_decision_receipts where operation_id=p_operation;
 if found then if (receipt.community_id,receipt.vintage,receipt.interest_id,receipt.actor_id,receipt.expected,receipt.decision) is distinct from (p_community,p_vintage,p_interest,auth.uid(),p_expected,p_decision) then raise exception 'Operation identity mismatch';end if;return receipt.result;end if;
 -- Lock the existing source row before comparing a review version; two admins
 -- cannot simultaneously create version one for the same interest.
 perform 1 from public.waitlist w where w.id=p_interest and w.status='new' and (w.interested_in=slug or slug=any(coalesce(w.interest_slugs,array[]::text[]))) for update;
 if not found then raise exception 'Interest unavailable';end if;
 select * into existing from hive_private.hive_interest_decisions where community_id=p_community and vintage=p_vintage and interest_id=p_interest;
 if coalesce(existing.version,0)<>p_expected then raise exception 'Review changed' using errcode='40001';end if;
 next_version:=p_expected+1;
 insert into hive_private.hive_interest_decisions(community_id,vintage,interest_id,decision,version,updated_by) values(p_community,p_vintage,p_interest,p_decision,next_version,auth.uid())
 on conflict(community_id,vintage,interest_id) do update set decision=excluded.decision,version=excluded.version,updated_by=excluded.updated_by,updated_at=now();
 insert into hive_private.hive_interest_decision_receipts values(p_operation,p_community,p_vintage,p_interest,auth.uid(),p_expected,p_decision,next_version);
 return next_version;
end $$;
revoke all on function public.hive_decide_annual_interest(uuid,integer,uuid,text,integer,uuid) from public,anon,authenticated,service_role;
grant execute on function public.hive_decide_annual_interest(uuid,integer,uuid,text,integer,uuid) to authenticated;
