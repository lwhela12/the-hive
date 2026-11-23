-- Review of dated 2027 requests does not invite, contact or admit anyone.
alter table hive_private.hive_annual_interest_submissions add column decision text not null default 'needs_review'
 check(decision in ('needs_review','approved_for_invite','not_moving_forward'));
alter table hive_private.hive_annual_interest_submissions add column decision_version integer not null default 0;
alter table hive_private.hive_annual_interest_submissions add column reviewed_by uuid;
alter table hive_private.hive_annual_interest_submissions add column reviewed_at timestamptz;
create table hive_private.hive_new_interest_decision_receipts (
 operation_id uuid primary key,community_id uuid not null,vintage integer not null,interest_id uuid not null,
 actor_id uuid not null,expected integer not null,decision text not null,result integer not null
);
revoke all on hive_private.hive_new_interest_decision_receipts from public,anon,authenticated,service_role;

drop function public.hive_annual_new_interest_page(uuid,integer,timestamptz,uuid);
create function public.hive_annual_new_interest_page(p_community uuid,p_vintage integer,p_before timestamptz default null,p_before_id uuid default null)
returns table(interest_id uuid,name text,email text,message text,submitted_at timestamptz,decision text,version integer)
language plpgsql stable security definer set search_path='' as $$
begin
 if p_vintage is distinct from 2027 or not public.hive_vintage_is_admin(p_community,p_vintage) or public.hive_vintage_selected_area(p_vintage,p_community) is null then raise exception 'Annual admin required';end if;
 if (p_before is null)<>(p_before_id is null) then raise exception 'Invalid cursor';end if;
 return query select i.id,i.name,i.email,i.message,i.submitted_at,i.decision,i.decision_version from hive_private.hive_annual_interest_submissions i
 where i.community_id=p_community and i.vintage=p_vintage and (p_before is null or (i.submitted_at,i.id)<(p_before,p_before_id))
 order by i.submitted_at desc,i.id desc limit 20;
end $$;
revoke all on function public.hive_annual_new_interest_page(uuid,integer,timestamptz,uuid) from public,anon,authenticated,service_role;
grant execute on function public.hive_annual_new_interest_page(uuid,integer,timestamptz,uuid) to authenticated;

create function public.hive_decide_new_annual_interest(p_community uuid,p_vintage integer,p_interest uuid,p_decision text,p_expected integer,p_operation uuid)
returns integer language plpgsql security definer set search_path='' as $$
declare item hive_private.hive_annual_interest_submissions%rowtype;receipt hive_private.hive_new_interest_decision_receipts%rowtype;next_version integer;
begin
 if auth.uid() is null or p_vintage is distinct from 2027 or p_interest is null or p_operation is null or p_expected is null or p_expected<0 or p_decision is null or p_decision not in ('needs_review','approved_for_invite','not_moving_forward') then raise exception 'Invalid review';end if;
 perform 1 from public.hive_vintage_memberships where community_id=p_community and vintage=p_vintage and user_id=auth.uid() for update;
 if not found or not public.hive_vintage_is_admin(p_community,p_vintage) or public.hive_vintage_selected_area(p_vintage,p_community) is null then raise exception 'Annual admin required';end if;
 select * into receipt from hive_private.hive_new_interest_decision_receipts where operation_id=p_operation;
 if found then if (receipt.community_id,receipt.vintage,receipt.interest_id,receipt.actor_id,receipt.expected,receipt.decision) is distinct from (p_community,p_vintage,p_interest,auth.uid(),p_expected,p_decision) then raise exception 'Operation identity mismatch';end if;return receipt.result;end if;
 select * into item from hive_private.hive_annual_interest_submissions where id=p_interest and community_id=p_community and vintage=p_vintage for update;
 if not found then raise exception 'Interest unavailable';end if;
 if item.decision_version<>p_expected then raise exception 'Review changed' using errcode='40001';end if;
 next_version:=p_expected+1;
 update hive_private.hive_annual_interest_submissions set decision=p_decision,decision_version=next_version,reviewed_by=auth.uid(),reviewed_at=now() where id=p_interest;
 insert into hive_private.hive_new_interest_decision_receipts values(p_operation,p_community,p_vintage,p_interest,auth.uid(),p_expected,p_decision,next_version);
 return next_version;
end $$;
revoke all on function public.hive_decide_new_annual_interest(uuid,integer,uuid,text,integer,uuid) from public,anon,authenticated,service_role;
grant execute on function public.hive_decide_new_annual_interest(uuid,integer,uuid,text,integer,uuid) to authenticated;
