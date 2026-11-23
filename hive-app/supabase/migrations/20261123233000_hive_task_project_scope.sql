-- Operator-configured mapping to canonical DNA projects. No project names are
-- guessed, and nothing is provisioned or shared by creating this table.
create table public.hive_vintage_task_projects (
  vintage integer not null,
  community_id uuid not null,
  dna_project text not null check (length(btrim(dna_project)) between 1 and 100 and dna_project=btrim(dna_project)),
  primary key (vintage,community_id),
  unique (vintage,dna_project),
  foreign key (community_id,vintage) references public.hive_vintage_config(community_id,vintage)
);
alter table public.hive_vintage_task_projects enable row level security;
revoke all on public.hive_vintage_task_projects from public,anon,authenticated;

-- A task gateway calls this with the caller's own verified HIVE bearer token.
-- It returns exactly one configured project, and only while membership is live.
-- The gateway must repeat the check for each read and at the write boundary.
create function public.hive_vintage_task_project(p_vintage integer,p_community uuid)
returns text language sql stable security definer set search_path = '' as $$
  select t.dna_project
  from public.hive_vintage_task_projects t
  join public.hive_vintage_board_groups g on g.vintage=t.vintage
  where t.vintage=p_vintage and t.community_id=p_community
    and t.community_id in (g.legacy_community_id,g.tech_community_id)
    and hive_private.has_active_vintage(t.community_id,t.vintage);
$$;
revoke all on function public.hive_vintage_task_project(integer,uuid) from public,anon,authenticated;
grant execute on function public.hive_vintage_task_project(integer,uuid) to authenticated;
