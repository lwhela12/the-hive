-- Exact, operator-reviewed DNA owner labels map to a HIVE member identity. A
-- free-text owner is never interpreted as a person by fuzzy matching.
create table public.hive_vintage_task_owner_mapping (
  community_id uuid not null,
  vintage integer not null,
  dna_owner text not null check (length(btrim(dna_owner)) between 1 and 120 and dna_owner=btrim(dna_owner)),
  user_id uuid not null,
  primary key(community_id,vintage,dna_owner),
  foreign key(community_id,vintage) references public.hive_vintage_task_projects(community_id,vintage),
  foreign key(community_id,user_id,vintage) references public.hive_vintage_memberships(community_id,user_id,vintage)
);
alter table public.hive_vintage_task_owner_mapping enable row level security;
revoke all on public.hive_vintage_task_owner_mapping from public,anon,authenticated;
grant select on public.hive_vintage_task_owner_mapping to service_role;
-- No mappings are seeded by this migration. Only a trusted operator may create
-- them after reviewing the actual DNA labels and membership identities.
