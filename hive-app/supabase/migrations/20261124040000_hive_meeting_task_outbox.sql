-- Explicit pilot selection only. This does not select a meeting, change 2026
-- tasks, create DNA rows, or send messages.
create table hive_task_coordination.meeting_pilots (
 meeting_id uuid primary key references public.meetings(id), community_id uuid not null references public.communities(id)
);
-- Explicit pilot-only aliases are entered by a trusted reviewer. No member
-- can create or change these mappings, and nothing is seeded automatically.
create table hive_task_coordination.meeting_owner_aliases (
 meeting_id uuid not null references hive_task_coordination.meeting_pilots(meeting_id),
 label text not null check(length(btrim(label)) between 1 and 120 and label=lower(btrim(label))),
 user_id uuid not null references public.profiles(id),
 primary key(meeting_id,label)
);
alter table hive_task_coordination.meeting_owner_aliases enable row level security;
revoke all on hive_task_coordination.meeting_owner_aliases from public,anon,authenticated,service_role;
create table hive_task_coordination.meeting_outbox (
 source_action_id uuid primary key references public.action_items(id),
 meeting_id uuid not null references hive_task_coordination.meeting_pilots(meeting_id),
 community_id uuid not null references public.communities(id),
 state text not null check(state in ('queued','owner_unresolved','confirmed')),
 source_description text not null, source_owner uuid, source_due date, source_completed boolean not null, source_summary text not null, source_actions jsonb not null,
 canonical_task_id text check(canonical_task_id ~ '^[a-f0-9]{48}$'),
 created_at timestamptz not null default clock_timestamp(),
 check ((state='confirmed')=(canonical_task_id is not null))
);
create unique index hive_meeting_outbox_task_unique on hive_task_coordination.meeting_outbox(canonical_task_id) where canonical_task_id is not null;
alter table hive_task_coordination.meeting_pilots enable row level security;
alter table hive_task_coordination.meeting_outbox enable row level security;
revoke all on hive_task_coordination.meeting_pilots,hive_task_coordination.meeting_outbox from public,anon,authenticated,service_role;

-- A single statement captures the complete relevant action set. The candidate
-- compares against it again, including additions and removals.
create function hive_task_coordination.pilot_action_snapshot(p_meeting uuid,p_community uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'meeting_id',a.meeting_id,'community_id',a.community_id,'description',a.description,'assigned_to',a.assigned_to,'due_date',a.due_date,'completed',coalesce(a.completed,false)) order by a.id),'[]'::jsonb)
 from public.action_items a where a.meeting_id=p_meeting and a.community_id=p_community and a.archived_at is null;
$$;
revoke all on function hive_task_coordination.pilot_action_snapshot(uuid,uuid) from public,anon,authenticated,service_role;

-- Only an explicitly configured meeting's already-existing, active action
-- items can be queued. Unassigned items are held for a decision, never guessed.
create function hive_task_coordination.queue_meeting_items(p_meeting uuid) returns integer
language plpgsql security definer set search_path='' as $$
declare n integer; pilot_community uuid; summary_text text; summary_json jsonb; action_snapshot jsonb; active_descriptions text[]; reviewed_descriptions text[];
begin
 select community_id into pilot_community from hive_task_coordination.meeting_pilots where meeting_id=p_meeting;
 if pilot_community is null or not exists(select 1 from public.meetings where id=p_meeting and community_id=pilot_community) then raise exception 'Pilot meeting is not configured'; end if;
 begin
  select summary::text,summary::jsonb into summary_text,summary_json from public.meetings where id=p_meeting and community_id=pilot_community and processing_status='complete';
 exception when invalid_text_representation then raise exception 'Meeting summary is not reviewable'; end;
 if summary_json is null or summary_json->>'import_status' is distinct from 'applied' or jsonb_typeof(summary_json->'action_items') is distinct from 'array' then raise exception 'Meeting has not been applied'; end if;
 action_snapshot:=hive_task_coordination.pilot_action_snapshot(p_meeting,pilot_community);
 select coalesce(array_agg(btrim(a.description) order by btrim(a.description)),array[]::text[]) into active_descriptions
 from jsonb_to_recordset(action_snapshot) as a(description text);
 select coalesce(array_agg(btrim(x->>'description') order by btrim(x->>'description')),array[]::text[]) into reviewed_descriptions
 from jsonb_array_elements(summary_json->'action_items') x;
 if active_descriptions is distinct from reviewed_descriptions then raise exception 'Meeting actions do not match reviewed summary'; end if;
 if exists(select 1 from unnest(reviewed_descriptions) d group by d having count(*)>1) then raise exception 'Duplicate action descriptions require review'; end if;
 if exists (
   select 1 from jsonb_array_elements(summary_json->'action_items') x
   join jsonb_to_recordset(action_snapshot) as a(id uuid,description text,assigned_to uuid,due_date date) on btrim(a.description)=btrim(x->>'description')
   left join public.profiles owner on owner.id=a.assigned_to
   where coalesce(a.due_date::text,'') is distinct from coalesce(nullif(btrim(x->>'due_date'),''),'')
      or (a.assigned_to is not null and (
        owner.id is null or not exists(select 1 from public.community_memberships m where m.community_id=pilot_community and m.user_id=a.assigned_to)
        or not (
          (lower(btrim(owner.name))=lower(btrim(coalesce(x->>'assigned_to_name',''))) and
           (select count(*) from public.community_memberships m join public.profiles p on p.id=m.user_id where m.community_id=pilot_community and lower(btrim(p.name))=lower(btrim(owner.name)))=1)
          or exists(select 1 from hive_task_coordination.meeting_owner_aliases alias where alias.meeting_id=p_meeting and alias.label=lower(btrim(coalesce(x->>'assigned_to_name',''))) and alias.user_id=a.assigned_to)
        )
      ))
 ) then raise exception 'Meeting action date or owner requires review'; end if;
 insert into hive_task_coordination.meeting_outbox(source_action_id,meeting_id,community_id,state,source_description,source_owner,source_due,source_completed,source_summary,source_actions)
 select id,meeting_id,community_id,case when assigned_to is null then 'owner_unresolved' else 'queued' end,description,assigned_to,due_date,completed,summary_text,action_snapshot
 from jsonb_to_recordset(action_snapshot) as a(id uuid,meeting_id uuid,community_id uuid,description text,assigned_to uuid,due_date date,completed boolean)
 on conflict(source_action_id) do nothing;
 get diagnostics n=row_count;return n;
end $$;
revoke all on function hive_task_coordination.queue_meeting_items(uuid) from public,anon,authenticated,service_role;
create function public.hive_queue_pilot_meeting(p_meeting uuid) returns integer language sql security definer set search_path='' as $$ select hive_task_coordination.queue_meeting_items(p_meeting); $$;
revoke all on function public.hive_queue_pilot_meeting(uuid) from public,anon,authenticated,service_role;
grant execute on function public.hive_queue_pilot_meeting(uuid) to service_role;

-- Re-evaluate the exact reviewed owner label: names and explicit aliases can
-- change after the action was queued. Never infer a replacement person.
create function hive_task_coordination.pilot_owner_still_matches(p_meeting uuid,p_community uuid,p_summary text,p_description text,p_owner uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select p_owner is null or exists(
  select 1 from public.profiles owner join public.community_memberships m on m.user_id=owner.id and m.community_id=p_community
  join lateral jsonb_array_elements(p_summary::jsonb->'action_items') item on btrim(item->>'description')=btrim(p_description)
  where owner.id=p_owner and (
   (lower(btrim(owner.name))=lower(btrim(coalesce(item->>'assigned_to_name',''))) and
    (select count(*) from public.community_memberships m2 join public.profiles p2 on p2.id=m2.user_id where m2.community_id=p_community and lower(btrim(p2.name))=lower(btrim(owner.name)))=1)
   or exists(select 1 from hive_task_coordination.meeting_owner_aliases alias where alias.meeting_id=p_meeting and alias.label=lower(btrim(coalesce(item->>'assigned_to_name',''))) and alias.user_id=p_owner)
  ));
$$;
revoke all on function hive_task_coordination.pilot_owner_still_matches(uuid,uuid,text,text,uuid) from public,anon,authenticated,service_role;

-- A trusted worker gets current details only if the queued source is unchanged.
-- An archived, moved or edited item is returned as source_changed for review.
create function public.hive_meeting_task_candidate(p_source uuid)
returns table(result text, meeting_id uuid, community_id uuid, description text, assigned_to uuid, due_date date, completed boolean)
language sql stable security definer set search_path='' as $$
 select case when a.id is null or a.archived_at is not null or a.meeting_id<>q.meeting_id or a.community_id<>q.community_id
   or (a.description,a.assigned_to,a.due_date,coalesce(a.completed,false)) is distinct from (q.source_description,q.source_owner,q.source_due,q.source_completed)
   or (a.assigned_to is not null and not exists(select 1 from public.community_memberships m where m.community_id=q.community_id and m.user_id=a.assigned_to))
   or not hive_task_coordination.pilot_owner_still_matches(q.meeting_id,q.community_id,q.source_summary,q.source_description,q.source_owner)
   or not exists(select 1 from public.meetings meeting where meeting.id=q.meeting_id and meeting.community_id=q.community_id and meeting.processing_status='complete' and meeting.summary::text=q.source_summary)
   or hive_task_coordination.pilot_action_snapshot(q.meeting_id,q.community_id) is distinct from q.source_actions
   then 'source_changed' else q.state end,
 q.meeting_id,q.community_id,
 case when a.id is not null and a.archived_at is null and a.meeting_id=q.meeting_id and a.community_id=q.community_id
   and (a.description,a.assigned_to,a.due_date,coalesce(a.completed,false)) is not distinct from (q.source_description,q.source_owner,q.source_due,q.source_completed)
   and (a.assigned_to is null or exists(select 1 from public.community_memberships m where m.community_id=q.community_id and m.user_id=a.assigned_to))
   and exists(select 1 from public.meetings meeting where meeting.id=q.meeting_id and meeting.community_id=q.community_id and meeting.processing_status='complete' and meeting.summary::text=q.source_summary)
   and hive_task_coordination.pilot_owner_still_matches(q.meeting_id,q.community_id,q.source_summary,q.source_description,q.source_owner)
   and hive_task_coordination.pilot_action_snapshot(q.meeting_id,q.community_id) is not distinct from q.source_actions
   then a.description else null end,
 case when a.id is not null and a.archived_at is null and a.meeting_id=q.meeting_id and a.community_id=q.community_id
   and (a.description,a.assigned_to,a.due_date,coalesce(a.completed,false)) is not distinct from (q.source_description,q.source_owner,q.source_due,q.source_completed)
   and (a.assigned_to is null or exists(select 1 from public.community_memberships m where m.community_id=q.community_id and m.user_id=a.assigned_to))
   and exists(select 1 from public.meetings meeting where meeting.id=q.meeting_id and meeting.community_id=q.community_id and meeting.processing_status='complete' and meeting.summary::text=q.source_summary)
   and hive_task_coordination.pilot_owner_still_matches(q.meeting_id,q.community_id,q.source_summary,q.source_description,q.source_owner)
   and hive_task_coordination.pilot_action_snapshot(q.meeting_id,q.community_id) is not distinct from q.source_actions
   then a.assigned_to else null end,
 case when a.id is not null and a.archived_at is null and a.meeting_id=q.meeting_id and a.community_id=q.community_id
   and (a.description,a.assigned_to,a.due_date,coalesce(a.completed,false)) is not distinct from (q.source_description,q.source_owner,q.source_due,q.source_completed)
   and (a.assigned_to is null or exists(select 1 from public.community_memberships m where m.community_id=q.community_id and m.user_id=a.assigned_to))
   and exists(select 1 from public.meetings meeting where meeting.id=q.meeting_id and meeting.community_id=q.community_id and meeting.processing_status='complete' and meeting.summary::text=q.source_summary)
   and hive_task_coordination.pilot_owner_still_matches(q.meeting_id,q.community_id,q.source_summary,q.source_description,q.source_owner)
   and hive_task_coordination.pilot_action_snapshot(q.meeting_id,q.community_id) is not distinct from q.source_actions
   then a.due_date else null end,
 case when a.id is not null and a.archived_at is null and a.meeting_id=q.meeting_id and a.community_id=q.community_id
   and (a.description,a.assigned_to,a.due_date,coalesce(a.completed,false)) is not distinct from (q.source_description,q.source_owner,q.source_due,q.source_completed)
   and (a.assigned_to is null or exists(select 1 from public.community_memberships m where m.community_id=q.community_id and m.user_id=a.assigned_to))
   and exists(select 1 from public.meetings meeting where meeting.id=q.meeting_id and meeting.community_id=q.community_id and meeting.processing_status='complete' and meeting.summary::text=q.source_summary)
   and hive_task_coordination.pilot_owner_still_matches(q.meeting_id,q.community_id,q.source_summary,q.source_description,q.source_owner)
   and hive_task_coordination.pilot_action_snapshot(q.meeting_id,q.community_id) is not distinct from q.source_actions
   then coalesce(a.completed,false) else null end
 from hive_task_coordination.meeting_outbox q left join public.action_items a on a.id=q.source_action_id
 where q.source_action_id=p_source;
$$;
revoke all on function public.hive_meeting_task_candidate(uuid) from public,anon,authenticated,service_role;
grant execute on function public.hive_meeting_task_candidate(uuid) to service_role;

-- A durable intent prevents automatic repeat writes after a lost response.
-- It records a trusted worker's readback evidence, not proof by itself.
create table hive_task_coordination.meeting_transfer_epochs (
 meeting_id uuid primary key references hive_task_coordination.meeting_pilots(meeting_id),epoch bigint not null default 0
);
revoke all on hive_task_coordination.meeting_transfer_epochs from public,anon,authenticated,service_role;
create table hive_task_coordination.meeting_transfer_attempts (
 source_action_id uuid primary key references hive_task_coordination.meeting_outbox(source_action_id),
 operation_id uuid not null unique, state text not null check(state in ('writing','held','uncertain','confirmed','needs_review')),
 source_epoch bigint not null,
 canonical_task_id text check(canonical_task_id ~ '^[a-f0-9]{48}$'), observed_task_id text check(observed_task_id ~ '^[a-f0-9]{48}$'), evidence text,
 started_at timestamptz not null default clock_timestamp(),finished_at timestamptz,
 check((state='writing' and canonical_task_id is null and observed_task_id is null and evidence is null and finished_at is null) or
       (state='held' and canonical_task_id is null and observed_task_id is null and evidence is not null and finished_at is not null) or
       (state='uncertain' and canonical_task_id is null and evidence is not null and finished_at is not null) or
       (state in ('confirmed','needs_review') and canonical_task_id is not null and observed_task_id is null and evidence is not null and finished_at is not null))
);
create unique index hive_meeting_transfer_task_once on hive_task_coordination.meeting_transfer_attempts(canonical_task_id) where canonical_task_id is not null;
revoke all on hive_task_coordination.meeting_transfer_attempts from public,anon,authenticated,service_role;

-- Track edits only while an explicitly selected pilot has a transfer in
-- progress. Even if values are reverted, the attempt needs review.
create function hive_task_coordination.touch_transfer_epoch(p_meeting uuid)
returns void language sql security definer set search_path='' as $$
 update hive_task_coordination.meeting_transfer_epochs e set epoch=e.epoch+1
 where e.meeting_id=p_meeting and exists(select 1 from hive_task_coordination.meeting_outbox q join hive_task_coordination.meeting_transfer_attempts a on a.source_action_id=q.source_action_id where q.meeting_id=p_meeting and a.state='writing');
$$;
revoke all on function hive_task_coordination.touch_transfer_epoch(uuid) from public,anon,authenticated,service_role;
create function hive_task_coordination.track_pilot_action_change()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op<>'INSERT' then perform hive_task_coordination.touch_transfer_epoch(old.meeting_id);end if;
 if tg_op='INSERT' or (tg_op='UPDATE' and new.meeting_id is distinct from old.meeting_id) then perform hive_task_coordination.touch_transfer_epoch(new.meeting_id);end if;
 return null;
end $$;
revoke all on function hive_task_coordination.track_pilot_action_change() from public,anon,authenticated,service_role;
create trigger hive_track_pilot_action_change after insert or update or delete on public.action_items for each row execute function hive_task_coordination.track_pilot_action_change();
create function hive_task_coordination.track_pilot_meeting_change()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if (old.summary,old.processing_status) is distinct from (new.summary,new.processing_status) then perform hive_task_coordination.touch_transfer_epoch(new.id);end if;
 return null;
end $$;
revoke all on function hive_task_coordination.track_pilot_meeting_change() from public,anon,authenticated,service_role;
create trigger hive_track_pilot_meeting_change after update of summary,processing_status on public.meetings for each row execute function hive_task_coordination.track_pilot_meeting_change();

create function hive_task_coordination.track_pilot_alias_change()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op<>'INSERT' then perform hive_task_coordination.touch_transfer_epoch(old.meeting_id);end if;
 if tg_op='INSERT' or (tg_op='UPDATE' and new.meeting_id is distinct from old.meeting_id) then perform hive_task_coordination.touch_transfer_epoch(new.meeting_id);end if;
 return null;
end $$;
revoke all on function hive_task_coordination.track_pilot_alias_change() from public,anon,authenticated,service_role;
create trigger hive_track_pilot_alias_change after insert or update or delete on hive_task_coordination.meeting_owner_aliases for each row execute function hive_task_coordination.track_pilot_alias_change();

create function hive_task_coordination.touch_community_transfer_epochs(p_community uuid)
returns void language plpgsql security definer set search_path='' as $$
declare meeting uuid;
begin
 for meeting in select p.meeting_id from hive_task_coordination.meeting_pilots p join hive_task_coordination.meeting_transfer_epochs e on e.meeting_id=p.meeting_id where p.community_id=p_community order by p.meeting_id loop
  perform hive_task_coordination.touch_transfer_epoch(meeting);
 end loop;
end $$;
revoke all on function hive_task_coordination.touch_community_transfer_epochs(uuid) from public,anon,authenticated,service_role;
create function hive_task_coordination.track_pilot_membership_change()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' and (old.community_id,old.user_id) is not distinct from (new.community_id,new.user_id) then return null;end if;
 if tg_op<>'INSERT' then perform hive_task_coordination.touch_community_transfer_epochs(old.community_id);end if;
 if tg_op='INSERT' or (tg_op='UPDATE' and new.community_id is distinct from old.community_id) then perform hive_task_coordination.touch_community_transfer_epochs(new.community_id);end if;
 return null;
end $$;
revoke all on function hive_task_coordination.track_pilot_membership_change() from public,anon,authenticated,service_role;
create trigger hive_track_pilot_membership_change after insert or update or delete on public.community_memberships for each row execute function hive_task_coordination.track_pilot_membership_change();

create function hive_task_coordination.track_pilot_profile_change()
returns trigger language plpgsql security definer set search_path='' as $$
declare community uuid;
begin
 if old.name is not distinct from new.name then return null;end if;
 for community in select distinct m.community_id from public.community_memberships m where m.user_id=new.id order by m.community_id loop
  perform hive_task_coordination.touch_community_transfer_epochs(community);
 end loop;
 return null;
end $$;
revoke all on function hive_task_coordination.track_pilot_profile_change() from public,anon,authenticated,service_role;
create trigger hive_track_pilot_profile_change after update of name on public.profiles for each row execute function hive_task_coordination.track_pilot_profile_change();

create function public.hive_begin_pilot_transfer(p_source uuid,p_operation uuid)
returns text language plpgsql security definer set search_path='' as $$
declare item hive_task_coordination.meeting_outbox%rowtype;attempt hive_task_coordination.meeting_transfer_attempts%rowtype;candidate text;current_epoch bigint;
begin
 if p_source is null or p_operation is null then raise exception 'Invalid transfer';end if;
 select * into item from hive_task_coordination.meeting_outbox where source_action_id=p_source for update;
 if not found then return 'missing';end if;
 select * into attempt from hive_task_coordination.meeting_transfer_attempts where source_action_id=p_source;
 if found then if attempt.operation_id<>p_operation then return 'review_required';end if;return case when attempt.state='writing' then 'already_started' else attempt.state end;end if;
 select result into candidate from public.hive_meeting_task_candidate(p_source);
 if candidate is distinct from 'queued' then return coalesce(candidate,'missing');end if;
 insert into hive_task_coordination.meeting_transfer_epochs(meeting_id) values(item.meeting_id) on conflict(meeting_id) do nothing;
 select epoch into current_epoch from hive_task_coordination.meeting_transfer_epochs where meeting_id=item.meeting_id for update;
 insert into hive_task_coordination.meeting_transfer_attempts(source_action_id,operation_id,state,source_epoch) values(p_source,p_operation,'writing',current_epoch);
 return 'started';
end $$;

-- A trusted coordinator records whether it stopped before calling the writer
-- or may have issued a write. Neither state permits an automatic new attempt.
create function public.hive_hold_pilot_transfer(p_source uuid,p_operation uuid,p_state text,p_reason text,p_task_id text default null)
returns text language plpgsql security definer set search_path='' as $$
declare attempt hive_task_coordination.meeting_transfer_attempts%rowtype;
begin
 if p_source is null or p_operation is null or p_state is null or p_state not in ('held','uncertain') or length(btrim(coalesce(p_reason,''))) not between 1 and 2000 or (p_task_id is not null and p_task_id !~ '^[a-f0-9]{48}$') or (p_state='held' and p_task_id is not null) then raise exception 'Invalid transfer hold';end if;
 perform 1 from hive_task_coordination.meeting_outbox where source_action_id=p_source for update;
 if not found then return 'missing';end if;
 select * into attempt from hive_task_coordination.meeting_transfer_attempts where source_action_id=p_source for update;
 if not found or attempt.operation_id<>p_operation then return 'review_required';end if;
 if attempt.state<>'writing' then
  if attempt.state=p_state and attempt.evidence=p_reason and attempt.observed_task_id is not distinct from p_task_id then return attempt.state;end if;
  return 'review_required';
 end if;
 if p_task_id is not null then perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('hive-pilot-task:'||p_task_id,0));end if;
 update hive_task_coordination.meeting_transfer_attempts set state=p_state,evidence=p_reason,observed_task_id=p_task_id,finished_at=clock_timestamp() where source_action_id=p_source;
 return p_state;
end $$;

create function public.hive_finish_pilot_transfer(p_source uuid,p_operation uuid,p_task_id text,p_evidence text)
returns text language plpgsql security definer set search_path='' as $$
declare attempt hive_task_coordination.meeting_transfer_attempts%rowtype;candidate text;outcome text;current_epoch bigint;pilot_meeting uuid;
begin
 if p_source is null or p_operation is null or p_task_id is null or p_task_id !~ '^[a-f0-9]{48}$' or length(btrim(coalesce(p_evidence,''))) not between 1 and 2000 then raise exception 'Invalid transfer evidence';end if;
 select meeting_id into pilot_meeting from hive_task_coordination.meeting_outbox where source_action_id=p_source for update;
 if not found then return 'missing';end if;
 select * into attempt from hive_task_coordination.meeting_transfer_attempts where source_action_id=p_source for update;
 if not found or attempt.operation_id<>p_operation then return 'review_required';end if;
 if attempt.state<>'writing' then
  if attempt.state='uncertain' and attempt.observed_task_id=p_task_id and attempt.evidence=p_evidence then return 'uncertain';end if;
  if attempt.canonical_task_id is distinct from p_task_id or attempt.evidence is distinct from p_evidence then raise exception 'Transfer evidence mismatch';end if;
  return attempt.state;
 end if;
 -- Serialize claims on a returned task reference. A collision is evidence to
 -- review, not a second confirmed link or a lost write receipt.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('hive-pilot-task:'||p_task_id,0));
 if exists(select 1 from hive_task_coordination.meeting_transfer_attempts other where other.source_action_id<>p_source and (other.canonical_task_id=p_task_id or other.observed_task_id=p_task_id))
    or exists(select 1 from hive_task_coordination.meeting_outbox other where other.source_action_id<>p_source and other.canonical_task_id=p_task_id) then
  update hive_task_coordination.meeting_transfer_attempts set state='uncertain',observed_task_id=p_task_id,evidence=p_evidence,finished_at=clock_timestamp() where source_action_id=p_source;
  return 'uncertain';
 end if;
 select epoch into current_epoch from hive_task_coordination.meeting_transfer_epochs where meeting_id=pilot_meeting for update;
 select result into candidate from public.hive_meeting_task_candidate(p_source);
 outcome:=case when candidate='queued' and current_epoch=attempt.source_epoch then 'confirmed' else 'needs_review' end;
 if outcome='confirmed' then update hive_task_coordination.meeting_outbox set state='confirmed',canonical_task_id=p_task_id where source_action_id=p_source;end if;
 update hive_task_coordination.meeting_transfer_attempts set state=outcome,canonical_task_id=p_task_id,evidence=p_evidence,finished_at=clock_timestamp() where source_action_id=p_source;
 return outcome;
end $$;
revoke all on function public.hive_begin_pilot_transfer(uuid,uuid),public.hive_finish_pilot_transfer(uuid,uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.hive_begin_pilot_transfer(uuid,uuid),public.hive_finish_pilot_transfer(uuid,uuid,text,text) to service_role;
revoke all on function public.hive_hold_pilot_transfer(uuid,uuid,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.hive_hold_pilot_transfer(uuid,uuid,text,text,text) to service_role;

-- Operator reporting is service-only and scoped to one explicitly registered
-- pilot. The caller must separately authorize any human-facing view.
create function public.hive_pilot_transfer_report(p_meeting uuid,p_after uuid default null)
returns table(source_action_id uuid,source_state text,transfer_state text,description text,assigned_to uuid,task_reference text,evidence text,started_at timestamptz,finished_at timestamptz)
language plpgsql stable security definer set search_path='' as $$
begin
 if p_meeting is null or not exists(select 1 from hive_task_coordination.meeting_pilots p where p.meeting_id=p_meeting) then raise exception 'Pilot meeting unavailable';end if;
 return query select q.source_action_id,c.result,coalesce(a.state,'not_started'),c.description,c.assigned_to,coalesce(a.canonical_task_id,a.observed_task_id),a.evidence,a.started_at,a.finished_at
 from hive_task_coordination.meeting_outbox q
 cross join lateral public.hive_meeting_task_candidate(q.source_action_id) c
 left join hive_task_coordination.meeting_transfer_attempts a on a.source_action_id=q.source_action_id
 where q.meeting_id=p_meeting and (p_after is null or q.source_action_id>p_after)
 order by q.source_action_id limit 50;
end $$;
revoke all on function public.hive_pilot_transfer_report(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.hive_pilot_transfer_report(uuid,uuid) to service_role;

-- A separate owner-facing view requires both owner identity and current
-- membership in the pilot's 2026 community. It does not permit mutations.
create function public.hive_owner_pilot_transfer_report(p_meeting uuid,p_after uuid default null)
returns table(source_action_id uuid,source_state text,transfer_state text,description text,assigned_to uuid,task_reference text,evidence text,started_at timestamptz,finished_at timestamptz)
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or public.is_hive_owner() is distinct from true or not exists(select 1 from hive_task_coordination.meeting_pilots pilot join public.community_memberships member on member.community_id=pilot.community_id and member.user_id=auth.uid() where pilot.meeting_id=p_meeting) then raise exception 'Pilot owner access required';end if;
 return query select * from public.hive_pilot_transfer_report(p_meeting,p_after);
end $$;
revoke all on function public.hive_owner_pilot_transfer_report(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.hive_owner_pilot_transfer_report(uuid,uuid) to authenticated;
