-- Clearing the annual role is part of the same transaction as revocation.
-- External financial or Drive permissions still require independent removal.
create function hive_private.clear_revoked_annual_treasurer() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.state <> 'active' and old.state = 'active' then
  delete from hive_private.hive_annual_treasurers where membership_id=new.id;
 end if;
 return new;
end $$;
revoke all on function hive_private.clear_revoked_annual_treasurer() from public,anon,authenticated,service_role;
create trigger hive_clear_revoked_annual_treasurer after update of state on public.hive_vintage_memberships
for each row execute function hive_private.clear_revoked_annual_treasurer();
