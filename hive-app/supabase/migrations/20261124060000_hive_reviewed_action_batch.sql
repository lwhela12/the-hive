-- Pilot-only atomic replacement of reviewed HIVE-local action items. It does
-- not write DNA or change any existing 2026 workflow until explicitly wired.
create table hive_task_coordination.reviewed_action_batches (
 operation_id uuid primary key, meeting_id uuid not null,community_id uuid not null,actor uuid not null,
 payload jsonb not null,result_ids uuid[] not null,created_at timestamptz not null default clock_timestamp()
);
alter table hive_task_coordination.reviewed_action_batches enable row level security;
revoke all on hive_task_coordination.reviewed_action_batches from public,anon,authenticated,service_role;
create function public.hive_replace_pilot_actions(p_operation uuid,p_meeting uuid,p_community uuid,p_actor uuid,p_items jsonb)
returns uuid[] language plpgsql security definer set search_path='' as $$
declare receipt hive_task_coordination.reviewed_action_batches%rowtype; item jsonb; result uuid[]:=array[]::uuid[]; new_id uuid;
begin
 if p_operation is null or p_meeting is null or p_community is null or p_actor is null or jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items)>100 then raise exception 'Invalid action batch'; end if;
 if not exists(select 1 from hive_task_coordination.meeting_pilots where meeting_id=p_meeting and community_id=p_community) or not exists(select 1 from public.community_memberships where community_id=p_community and user_id=p_actor) then raise exception 'Pilot access required'; end if;
 perform 1 from public.meetings where id=p_meeting and community_id=p_community for update;
 if not found then raise exception 'Meeting not found'; end if;
 select * into receipt from hive_task_coordination.reviewed_action_batches where operation_id=p_operation;
 if found then
  if (receipt.meeting_id,receipt.community_id,receipt.actor,receipt.payload) is distinct from (p_meeting,p_community,p_actor,p_items) then raise exception 'Operation identity mismatch'; end if;
  return receipt.result_ids;
 end if;
 for item in select value from jsonb_array_elements(p_items) loop
  if jsonb_typeof(item) is distinct from 'object' or length(btrim(coalesce(item->>'description',''))) not between 1 and 2000 or exists(select 1 from jsonb_object_keys(item) k where k not in ('description','assigned_to','due_date','related_wish_id','related_board_category_id','related_board_post_id','related_user_id')) then raise exception 'Invalid action item'; end if;
  if nullif(item->>'assigned_to','') is not null and not exists(select 1 from public.community_memberships where community_id=p_community and user_id=(item->>'assigned_to')::uuid) then raise exception 'Assignee is not a member'; end if;
 end loop;
 update public.action_items set archived_at=clock_timestamp(),archived_by=p_actor,archive_reason='replaced_by_reviewed_meeting_notes' where meeting_id=p_meeting and community_id=p_community and archived_at is null;
 for item in select value from jsonb_array_elements(p_items) loop
  insert into public.action_items(meeting_id,community_id,description,assigned_to,due_date,related_wish_id,related_board_category_id,related_board_post_id,related_user_id)
  values(p_meeting,p_community,btrim(item->>'description'),nullif(item->>'assigned_to','')::uuid,nullif(item->>'due_date','')::date,nullif(item->>'related_wish_id','')::uuid,nullif(item->>'related_board_category_id','')::uuid,nullif(item->>'related_board_post_id','')::uuid,nullif(item->>'related_user_id','')::uuid)
  returning id into new_id;result:=array_append(result,new_id);
 end loop;
 insert into hive_task_coordination.reviewed_action_batches(operation_id,meeting_id,community_id,actor,payload,result_ids) values(p_operation,p_meeting,p_community,p_actor,p_items,result);
 return result;
end $$;
revoke all on function public.hive_replace_pilot_actions(uuid,uuid,uuid,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.hive_replace_pilot_actions(uuid,uuid,uuid,uuid,jsonb) to service_role;
