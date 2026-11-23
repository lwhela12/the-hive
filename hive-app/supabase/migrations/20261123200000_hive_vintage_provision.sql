-- Explicit, trusted 2027 setup. No existing membership or 2026 data changes.
-- Only a rollout operator can call this after verifying the real community IDs
-- and content author; it is not a public onboarding or admission endpoint.
create function hive_private.provision_2027_shared_boards(p_legacy uuid, p_tech uuid, p_author uuid)
returns table(created_boards integer, created_help_threads integer)
language plpgsql security definer set search_path = '' as $$
declare configured public.hive_vintage_board_groups%rowtype; n_boards integer; n_threads integer;
begin
  if p_legacy is null or p_tech is null or p_legacy = p_tech then
    raise exception 'Two different HIVE communities are required';
  end if;
  if not exists (select 1 from public.profiles where id = p_author) then
    raise exception 'A real HIVE Help author is required';
  end if;
  insert into public.hive_vintage_config(community_id,vintage,lifetime_member_cap)
    values (p_legacy,2027,10),(p_tech,2027,null) on conflict do nothing;
  if not exists (select 1 from public.hive_vintage_config where community_id=p_legacy and vintage=2027 and lifetime_member_cap=10)
    or not exists (select 1 from public.hive_vintage_config where community_id=p_tech and vintage=2027 and lifetime_member_cap is null) then
    raise exception 'Existing 2027 capacity differs from requested setup';
  end if;
  insert into public.hive_vintage_board_groups(vintage,legacy_community_id,tech_community_id)
    values (2027,p_legacy,p_tech) on conflict do nothing;
  select * into configured from public.hive_vintage_board_groups where vintage=2027;
  if configured.legacy_community_id <> p_legacy or configured.tech_community_id <> p_tech then
    raise exception 'Existing 2027 HIVE mapping differs from requested setup';
  end if;
  insert into public.hive_vintage_boards(vintage,board_key)
    values (2027,'help'),(2027,'approved'),(2027,'discussion') on conflict (vintage,board_key) do nothing;
  get diagnostics n_boards = row_count;
  select hive_private.seed_2027_help(p_author) into n_threads;
  return query select n_boards,n_threads;
end;
$$;
revoke all on function hive_private.provision_2027_shared_boards(uuid,uuid,uuid) from public,anon,authenticated;
