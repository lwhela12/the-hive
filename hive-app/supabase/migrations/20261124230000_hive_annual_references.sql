-- Annual reference links are visible only within the selected HIVE.
-- This table does not change permissions on the linked document.
create table public.hive_vintage_references (
 id uuid primary key,community_id uuid not null,vintage integer not null,title text not null,url text not null,
 archived_at timestamptz,created_by uuid not null,created_at timestamptz not null default now(),
 foreign key(community_id,created_by,vintage) references public.hive_vintage_memberships(community_id,user_id,vintage),
 check(length(btrim(title)) between 1 and 200),check(length(url)<=2000 and url ~ '^https://[^[:space:]]+$')
);
alter table public.hive_vintage_references enable row level security;
revoke all on public.hive_vintage_references from public,anon,authenticated;
grant select on public.hive_vintage_references to authenticated;
create policy hive_annual_references_read on public.hive_vintage_references for select to authenticated
 using(archived_at is null and public.hive_vintage_selected_area(vintage,community_id) is not null);
create table hive_private.hive_reference_receipts(operation_id uuid primary key,actor_id uuid not null,community_id uuid not null,vintage integer not null,payload jsonb not null,reference_id uuid not null);
revoke all on hive_private.hive_reference_receipts from public,anon,authenticated,service_role;
create function public.hive_save_annual_reference(p_community uuid,p_vintage integer,p_operation uuid,p_payload jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare receipt hive_private.hive_reference_receipts%rowtype;target uuid;action text;
begin
 if auth.uid() is null or p_vintage is distinct from 2027 or p_operation is null or jsonb_typeof(p_payload) is distinct from 'object' then raise exception 'Invalid reference';end if;
 perform 1 from public.hive_vintage_memberships where community_id=p_community and user_id=auth.uid() and vintage=p_vintage for update;
 if not found then raise exception 'Annual admin required';end if;
 perform 1 from public.hive_vintage_administrators g join public.hive_vintage_memberships m on m.id=g.membership_id where m.community_id=p_community and m.user_id=auth.uid() and m.vintage=p_vintage for key share of g;
 if not found or not public.hive_vintage_is_admin(p_community,p_vintage) then raise exception 'Annual admin required';end if;
 select * into receipt from hive_private.hive_reference_receipts where operation_id=p_operation;
 if found then if (receipt.actor_id,receipt.community_id,receipt.vintage,receipt.payload) is distinct from (auth.uid(),p_community,p_vintage,p_payload) then raise exception 'Operation identity mismatch';end if;return receipt.reference_id;end if;
 action:=p_payload->>'action';
 if action='add' then
  if (select count(*) from jsonb_object_keys(p_payload))<>3 or jsonb_typeof(p_payload->'title')<>'string' or jsonb_typeof(p_payload->'url')<>'string' or length(btrim(p_payload->>'title')) not between 1 and 200 or length(p_payload->>'url')>2000 or (p_payload->>'url') !~ '^https://[^[:space:]]+$' then raise exception 'Invalid reference';end if;
  target:=p_operation;
  insert into public.hive_vintage_references(id,community_id,vintage,title,url,created_by) values(target,p_community,p_vintage,btrim(p_payload->>'title'),p_payload->>'url',auth.uid());
 elsif action='archive' then
  if (select count(*) from jsonb_object_keys(p_payload))<>2 or jsonb_typeof(p_payload->'id')<>'string' then raise exception 'Invalid reference';end if;
  target:=(p_payload->>'id')::uuid;
  update public.hive_vintage_references set archived_at=now() where id=target and community_id=p_community and vintage=p_vintage and archived_at is null;
  if not found then raise exception 'Reference unavailable';end if;
 else raise exception 'Invalid reference';end if;
 insert into hive_private.hive_reference_receipts values(p_operation,auth.uid(),p_community,p_vintage,p_payload,target);
 return target;
end $$;
revoke all on function public.hive_save_annual_reference(uuid,integer,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.hive_save_annual_reference(uuid,integer,uuid,jsonb) to authenticated;
