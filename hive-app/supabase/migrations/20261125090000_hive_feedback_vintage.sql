-- Preserve the annual context of feedback without changing existing records.
alter table public.app_feedback add column if not exists vintage integer;
alter table public.app_feedback add constraint app_feedback_vintage_check check(vintage is null or vintage between 2026 and 9999);

-- Service-only receipt for a verified 2027 feedback submission.  This function
-- stores only; it does not send email.  The edge caller must first verify the
-- member, annual HIVE, attachment ownership and the supplied fields.
create table hive_private.hive_feedback_operations (
 operation_id uuid primary key,
 actor_id uuid not null,
 payload jsonb not null,
 feedback_id uuid not null references public.app_feedback(id),
 created_at timestamptz not null default now()
);
revoke all on hive_private.hive_feedback_operations from public,anon,authenticated,service_role;

create function public.hive_save_annual_feedback(p_actor uuid,p_operation uuid,p_payload jsonb)
returns table(feedback_id uuid,created boolean)
language plpgsql security definer set search_path='' as $$
declare receipt hive_private.hive_feedback_operations%rowtype; new_id uuid;
begin
 if p_actor is null or p_operation is null or p_payload is null or jsonb_typeof(p_payload)<>'object'
   or (p_payload->>'vintage') is distinct from '2027' then raise exception 'Invalid annual feedback'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_operation::text,0));
 select * into receipt from hive_private.hive_feedback_operations where operation_id=p_operation;
 if found then
  -- Name and email are server-derived snapshots, not the member's report.
  -- A profile edit must not turn a retry into a conflicting submission.
  if receipt.actor_id<>p_actor or (receipt.payload - 'author_name' - 'author_email') is distinct from (p_payload - 'author_name' - 'author_email') then raise exception 'Operation identity mismatch'; end if;
  return query select receipt.feedback_id,false; return;
 end if;
 insert into public.app_feedback(author_id,author_name,author_email,community_id,vintage,kind,message,where_in_app,platform,attachments)
 values(p_actor,p_payload->>'author_name',p_payload->>'author_email',(p_payload->>'community_id')::uuid,2027,
   p_payload->>'kind',p_payload->>'message',p_payload->>'where_in_app',p_payload->>'platform',coalesce(p_payload->'attachments','[]'::jsonb))
 returning id into new_id;
 insert into hive_private.hive_feedback_operations(operation_id,actor_id,payload,feedback_id) values(p_operation,p_actor,p_payload,new_id);
 return query select new_id,true;
end $$;
revoke all on function public.hive_save_annual_feedback(uuid,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.hive_save_annual_feedback(uuid,uuid,jsonb) to service_role;

-- A recovery view retains the existing owner-only feedback policy and adds
-- the selected annual HIVE boundary. It does not grant attachment access or
-- change feedback status, approval, or notifications.
create function public.hive_annual_feedback_recovery(p_community uuid,p_before timestamptz default null,p_before_id uuid default null)
returns table(feedback_id uuid,created_at timestamptz,author_name text,kind text,message text,where_in_app text,status text,has_attachments boolean)
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_hive_owner() or not public.hive_vintage_is_admin(p_community,2027) or public.hive_vintage_selected_area(2027,p_community) is null then raise exception 'HIVE owner access required'; end if;
 if (p_before is null) <> (p_before_id is null) then raise exception 'Invalid feedback cursor'; end if;
 return query select f.id,f.created_at,f.author_name,f.kind,f.message,f.where_in_app,f.status,jsonb_array_length(coalesce(f.attachments,'[]'::jsonb))>0
 from public.app_feedback f
 where f.community_id=p_community and f.vintage=2027 and (p_before is null or (f.created_at,f.id)<(p_before,p_before_id))
 order by f.created_at desc,f.id desc limit 50;
end $$;
revoke all on function public.hive_annual_feedback_recovery(uuid,timestamptz,uuid) from public,anon,authenticated;
grant execute on function public.hive_annual_feedback_recovery(uuid,timestamptz,uuid) to authenticated;

-- Reading a report is not an approval or a completed fix.
create function public.hive_mark_annual_feedback_read(p_community uuid,p_feedback uuid)
returns text language plpgsql security definer set search_path='' as $$
declare current_status text;
begin
 if auth.uid() is null or not public.is_hive_owner() or not public.hive_vintage_is_admin(p_community,2027) or public.hive_vintage_selected_area(2027,p_community) is null then raise exception 'HIVE owner access required'; end if;
 update public.app_feedback set status='read' where id=p_feedback and community_id=p_community and vintage=2027 and status='new' returning status into current_status;
 if current_status is null then select status into current_status from public.app_feedback where id=p_feedback and community_id=p_community and vintage=2027; end if;
 if current_status is null then raise exception 'Feedback unavailable'; end if;
 return current_status;
end $$;
revoke all on function public.hive_mark_annual_feedback_read(uuid,uuid) from public,anon,authenticated;
grant execute on function public.hive_mark_annual_feedback_read(uuid,uuid) to authenticated;

-- Preserve the original upload identity for annual reports whose profile is
-- later removed. Only the trusted attachment handler can request this value;
-- its caller still verifies owner and selected annual-HIVE access first.
create function public.hive_annual_feedback_attachment_owner(p_community uuid,p_feedback uuid)
returns uuid language sql stable security definer set search_path='' as $$
 select coalesce((select o.actor_id from hive_private.hive_feedback_operations o where o.feedback_id=f.id limit 1),f.author_id)
 from public.app_feedback f where f.id=p_feedback and f.community_id=p_community and f.vintage=2027;
$$;
revoke all on function public.hive_annual_feedback_attachment_owner(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.hive_annual_feedback_attachment_owner(uuid,uuid) to service_role;

-- Review is separate from the member's immutable report and from the older
-- read/done flag. Approval does not itself schedule or perform a fix.
create table hive_private.hive_feedback_review (
 feedback_id uuid primary key references public.app_feedback(id),
 state text not null check(state in ('approved','declined','completed')),
 note text not null, version integer not null check(version>0),
 updated_by uuid not null, updated_at timestamptz not null default now()
);
create table hive_private.hive_feedback_review_operations (
 operation_id uuid primary key, feedback_id uuid not null references public.app_feedback(id),
 actor_id uuid not null, expected_version integer not null, requested_state text not null,
 note text not null, resulting_version integer not null, recorded_at timestamptz not null default now(),
 unique(feedback_id,resulting_version)
);
revoke all on hive_private.hive_feedback_review,hive_private.hive_feedback_review_operations from public,anon,authenticated,service_role;

create function public.hive_annual_feedback_review(p_community uuid,p_feedback uuid)
returns table(state text,note text,version integer,updated_at timestamptz)
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_hive_owner() or not public.hive_vintage_is_admin(p_community,2027) or public.hive_vintage_selected_area(2027,p_community) is null then raise exception 'HIVE owner access required';end if;
 if not exists(select 1 from public.app_feedback f where f.id=p_feedback and f.community_id=p_community and f.vintage=2027) then raise exception 'Feedback unavailable';end if;
 return query select r.state,r.note,r.version,r.updated_at from hive_private.hive_feedback_review r where r.feedback_id=p_feedback;
end $$;
revoke all on function public.hive_annual_feedback_review(uuid,uuid) from public,anon,authenticated;
grant execute on function public.hive_annual_feedback_review(uuid,uuid) to authenticated;

create function public.hive_annual_feedback_review_history(p_community uuid,p_feedback uuid,p_before_version integer default null)
returns table(state text,note text,version integer,recorded_at timestamptz)
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_hive_owner() or not public.hive_vintage_is_admin(p_community,2027) or public.hive_vintage_selected_area(2027,p_community) is null then raise exception 'HIVE owner access required';end if;
 if p_before_version is not null and p_before_version<1 then raise exception 'Invalid history cursor';end if;
 if not exists(select 1 from public.app_feedback f where f.id=p_feedback and f.community_id=p_community and f.vintage=2027) then raise exception 'Feedback unavailable';end if;
 return query select o.requested_state,o.note,o.resulting_version,o.recorded_at from hive_private.hive_feedback_review_operations o where o.feedback_id=p_feedback and (p_before_version is null or o.resulting_version<p_before_version) order by o.resulting_version desc limit 20;
end $$;
revoke all on function public.hive_annual_feedback_review_history(uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.hive_annual_feedback_review_history(uuid,uuid,integer) to authenticated;

create function public.hive_set_annual_feedback_review(p_community uuid,p_feedback uuid,p_expected_version integer,p_state text,p_note text,p_operation uuid)
returns integer language plpgsql security definer set search_path='' as $$
declare current_review hive_private.hive_feedback_review%rowtype; receipt hive_private.hive_feedback_review_operations%rowtype; next_version integer;
begin
 if auth.uid() is null or not public.is_hive_owner() or not public.hive_vintage_is_admin(p_community,2027) or public.hive_vintage_selected_area(2027,p_community) is null then raise exception 'HIVE owner access required';end if;
 if p_operation is null or p_feedback is null or p_expected_version is null or p_expected_version<0 or p_state is null or p_state not in ('approved','declined','completed') or length(btrim(coalesce(p_note,''))) not between 1 and 2000 then raise exception 'Invalid review';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_operation::text,0));
 select * into receipt from hive_private.hive_feedback_review_operations where operation_id=p_operation;
 if found then
  if (receipt.actor_id,receipt.feedback_id,receipt.expected_version,receipt.requested_state,receipt.note) is distinct from (auth.uid(),p_feedback,p_expected_version,p_state,p_note) or not exists(select 1 from public.app_feedback f where f.id=p_feedback and f.community_id=p_community and f.vintage=2027) then raise exception 'Operation identity mismatch';end if;
  return receipt.resulting_version;
 end if;
 perform 1 from public.app_feedback f where f.id=p_feedback and f.community_id=p_community and f.vintage=2027 for update;
 if not found then raise exception 'Feedback unavailable';end if;
 select * into current_review from hive_private.hive_feedback_review where feedback_id=p_feedback;
 if coalesce(current_review.version,0)<>p_expected_version then raise exception 'Review changed' using errcode='40001';end if;
 if not coalesce((p_expected_version=0 and p_state in ('approved','declined')) or (current_review.state='approved' and p_state in ('completed','declined')) or (current_review.state in ('declined','completed') and p_state='approved'),false) then raise exception 'Invalid review transition';end if;
 next_version:=p_expected_version+1;
 insert into hive_private.hive_feedback_review(feedback_id,state,note,version,updated_by) values(p_feedback,p_state,p_note,next_version,auth.uid())
 on conflict(feedback_id) do update set state=excluded.state,note=excluded.note,version=excluded.version,updated_by=excluded.updated_by,updated_at=clock_timestamp();
 insert into hive_private.hive_feedback_review_operations(operation_id,feedback_id,actor_id,expected_version,requested_state,note,resulting_version) values(p_operation,p_feedback,auth.uid(),p_expected_version,p_state,p_note,next_version);
 return next_version;
end $$;
revoke all on function public.hive_set_annual_feedback_review(uuid,uuid,integer,text,text,uuid) from public,anon,authenticated;
grant execute on function public.hive_set_annual_feedback_review(uuid,uuid,integer,text,text,uuid) to authenticated;
