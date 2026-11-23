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
