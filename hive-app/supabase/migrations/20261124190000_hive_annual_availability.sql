-- Availability belongs to one annual HIVE and its member, not the task list.
create table public.hive_vintage_availability (
 id uuid primary key default gen_random_uuid(),
 community_id uuid not null,
 vintage integer not null,
 user_id uuid not null,
 kind text not null check (kind in ('away','available')),
 start_date date not null,
 end_date date not null,
 note text not null default '' check (length(note)<=500),
 created_at timestamptz not null default now(),
 foreign key(community_id,user_id,vintage) references public.hive_vintage_memberships(community_id,user_id,vintage),
 check(start_date<=end_date and extract(year from start_date)=vintage and extract(year from end_date)=vintage)
);
alter table public.hive_vintage_availability enable row level security;
revoke all on public.hive_vintage_availability from public,anon,authenticated;
grant select,insert,delete on public.hive_vintage_availability to authenticated;
grant update(kind,start_date,end_date,note) on public.hive_vintage_availability to authenticated;
create policy hive_vintage_availability_read on public.hive_vintage_availability for select to authenticated
 using(public.hive_vintage_selected_area(vintage,community_id) is not null and hive_private.can_read_vintage_profile(community_id,vintage,user_id));
create policy hive_vintage_availability_insert on public.hive_vintage_availability for insert to authenticated
 with check(user_id=auth.uid() and public.hive_vintage_selected_area(vintage,community_id) is not null);
create policy hive_vintage_availability_update on public.hive_vintage_availability for update to authenticated
 using(user_id=auth.uid() and public.hive_vintage_selected_area(vintage,community_id) is not null)
 with check(user_id=auth.uid() and public.hive_vintage_selected_area(vintage,community_id) is not null);
create policy hive_vintage_availability_delete on public.hive_vintage_availability for delete to authenticated
 using(user_id=auth.uid() and public.hive_vintage_selected_area(vintage,community_id) is not null);
