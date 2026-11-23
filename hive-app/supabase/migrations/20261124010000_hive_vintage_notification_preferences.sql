-- Separate 2027 preferences do not change the 2026 notification senders.
-- A preference is not proof of SMS enrollment or a configured delivery service.
create table public.hive_vintage_notification_preferences (
  community_id uuid not null,
  vintage integer not null,
  user_id uuid not null,
  activity text not null check (activity in ('meeting','task','board','event')),
  email_enabled boolean not null default false,
  sms_enabled boolean not null default false,
  email_revision bigint not null default 0,
  sms_revision bigint not null default 0,
  updated_at timestamptz not null default now(),
  primary key(community_id,vintage,user_id,activity),
  foreign key(community_id,user_id,vintage) references public.hive_vintage_memberships(community_id,user_id,vintage)
);
alter table public.hive_vintage_notification_preferences enable row level security;
revoke all on public.hive_vintage_notification_preferences from public,anon,authenticated;
grant select,insert on public.hive_vintage_notification_preferences to authenticated;
grant update(email_enabled,sms_enabled) on public.hive_vintage_notification_preferences to authenticated;
create function hive_private.stamp_vintage_notification_preference() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='INSERT' then
  new.email_revision:=0;new.sms_revision:=0;
 elsif tg_op='UPDATE' then
  new.email_revision:=old.email_revision+case when new.email_enabled is distinct from old.email_enabled then 1 else 0 end;
  new.sms_revision:=old.sms_revision+case when new.sms_enabled is distinct from old.sms_enabled then 1 else 0 end;
 end if;
 new.updated_at:=clock_timestamp(); return new; end $$;
revoke all on function hive_private.stamp_vintage_notification_preference() from public,anon,authenticated;
create trigger hive_vintage_notification_preference_stamp before insert or update on public.hive_vintage_notification_preferences for each row execute function hive_private.stamp_vintage_notification_preference();
create policy hive_vintage_notification_preference_read on public.hive_vintage_notification_preferences for select to authenticated
 using (hive_private.can_edit_vintage_profile(community_id,vintage,user_id));
create policy hive_vintage_notification_preference_insert on public.hive_vintage_notification_preferences for insert to authenticated
 with check (hive_private.can_edit_vintage_profile(community_id,vintage,user_id));
create policy hive_vintage_notification_preference_update on public.hive_vintage_notification_preferences for update to authenticated
 using (hive_private.can_edit_vintage_profile(community_id,vintage,user_id))
 with check (hive_private.can_edit_vintage_profile(community_id,vintage,user_id));
