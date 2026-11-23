-- Durable operation fencing for trusted HIVE task writers. This coordinates
-- participating writers; it does not lock a human editing the Google Sheet.
create schema hive_task_coordination;
revoke all on schema hive_task_coordination from public,anon,authenticated,service_role;
create table hive_task_coordination.fences (task text primary key check(task ~ '^[a-f0-9]{48}$'));
create table hive_task_coordination.operations (
 operation uuid primary key, actor uuid not null, task text not null references hive_task_coordination.fences(task),
 digest text not null check(digest ~ '^[a-f0-9]{64}$'), lease uuid,
 phase text not null check(phase in ('new','intent','not_written','confirmed')),
 revision text check(revision ~ '^[a-f0-9]{64}$'), created_at timestamptz not null default clock_timestamp()
);
create unique index hive_task_one_active_operation on hive_task_coordination.operations(task) where phase in ('new','intent') or lease is not null;
alter table hive_task_coordination.fences enable row level security;
alter table hive_task_coordination.operations enable row level security;
revoke all on all tables in schema hive_task_coordination from public,anon,authenticated,service_role;
create function public.hive_task_operation(p_action text,p_actor uuid,p_task text,p_operation uuid,p_digest text,p_lease uuid,p_revision text default null)
returns text language plpgsql security definer set search_path='' as $$
declare r hive_task_coordination.operations%rowtype;
begin
 if p_actor is null or p_task is null or p_operation is null or p_digest is null or p_lease is null
  or p_task !~ '^[a-f0-9]{48}$' or p_digest !~ '^[a-f0-9]{64}$' or p_action is null
  or p_action not in ('acquire','begin_write','reset_unwritten','confirm','release')
  or ((p_action='confirm') is distinct from (p_revision is not null))
  or (p_revision is not null and p_revision !~ '^[a-f0-9]{64}$') then return 'denied'; end if;
 insert into hive_task_coordination.fences(task) values(p_task) on conflict do nothing;
 perform 1 from hive_task_coordination.fences where task=p_task for update;
 select * into r from hive_task_coordination.operations where operation=p_operation;
 if found and (r.actor<>p_actor or r.task<>p_task or r.digest<>p_digest) then return 'denied'; end if;
 if p_action='acquire' then
  if exists(select 1 from hive_task_coordination.operations where task=p_task and operation<>p_operation and (phase in ('new','intent') or lease is not null)) then return 'held'; end if;
  if r.operation is null then
   insert into hive_task_coordination.operations(operation,actor,task,digest,lease,phase) values(p_operation,p_actor,p_task,p_digest,p_lease,'new') on conflict do nothing;
   if not found then return 'held'; end if;
  elsif r.lease is not null then return 'held';
  else update hive_task_coordination.operations set lease=p_lease,phase=case when phase='not_written' then 'new' else phase end where operation=p_operation; end if;
  return 'acquired';
 end if;
 if r.lease is distinct from p_lease then return 'held'; end if;
 if p_action='release' then
  update hive_task_coordination.operations set lease=null,phase=case when phase='new' then 'not_written' else phase end where operation=p_operation;return 'released';
 elsif p_action='begin_write' and r.phase='new' then
  update hive_task_coordination.operations set phase='intent' where operation=p_operation;return 'recorded';
 elsif p_action='reset_unwritten' and r.phase='intent' then
  update hive_task_coordination.operations set phase='not_written' where operation=p_operation;return 'reset';
 elsif p_action='confirm' and (r.phase='intent' or (r.phase='confirmed' and r.revision=p_revision)) then
  update hive_task_coordination.operations set phase='confirmed',revision=p_revision where operation=p_operation;return 'confirmed';
 end if;
 return 'held';
end $$;
revoke all on function public.hive_task_operation(text,uuid,text,uuid,text,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.hive_task_operation(text,uuid,text,uuid,text,uuid,text) to service_role;
