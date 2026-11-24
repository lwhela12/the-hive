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

-- A mapping is usable only while its exact annual member has current access.
-- Former owners remain in DNA; an unmapped label must be reviewed, not guessed.
create function public.hive_active_task_owner_mappings(p_community uuid,p_vintage integer)
returns table(dna_owner text,user_id uuid) language sql stable security definer set search_path='' as $$
 select mapping.dna_owner,mapping.user_id from public.hive_vintage_task_owner_mapping mapping
 join public.hive_vintage_memberships m on m.community_id=mapping.community_id and m.vintage=mapping.vintage and m.user_id=mapping.user_id
 where mapping.community_id=p_community and mapping.vintage=p_vintage and m.state='active'
 and ((m.starts_at<=statement_timestamp() and statement_timestamp()<m.ends_at) or (statement_timestamp()<m.starts_at and exists(select 1 from public.hive_vintage_preview_grants g where g.community_id=m.community_id and g.vintage=m.vintage and g.user_id=m.user_id and g.starts_at<=statement_timestamp() and statement_timestamp()<g.expires_at)));
$$;
revoke all on function public.hive_active_task_owner_mappings(uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.hive_active_task_owner_mappings(uuid,integer) to service_role;
