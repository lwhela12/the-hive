-- Existing waitlist rows are not assigned a vintage. This read-only review
-- exposes only explicitly matching pending interests to the annual HIVE admin.
-- The stored created_at is the original row time, not a proven interest date.
create function public.hive_annual_interest_page(p_community uuid,p_vintage integer,p_before timestamptz default null,p_before_id uuid default null)
returns table(interest_id uuid,name text,email text,message text,first_recorded_at timestamptz)
language plpgsql stable security definer set search_path='' as $$
declare area text;slug text;
begin
 if p_vintage is distinct from 2027 or not public.hive_vintage_is_admin(p_community,p_vintage) then raise exception 'Annual admin required';end if;
 area:=public.hive_vintage_selected_area(p_vintage,p_community);
 if area='legacy' then slug:='default';elsif area='tech' then slug:='tech';else raise exception 'Annual admin required';end if;
 if (p_before is null)<>(p_before_id is null) then raise exception 'Invalid cursor';end if;
 return query select w.id,w.name,w.email,w.message,w.created_at from public.waitlist w
 where w.status='new' and (w.interested_in=slug or slug=any(coalesce(w.interest_slugs,array[]::text[])))
 and (p_before is null or (coalesce(w.created_at,'epoch'::timestamptz),w.id)<(p_before,p_before_id))
 order by coalesce(w.created_at,'epoch'::timestamptz) desc,w.id desc limit 20;
end $$;
revoke all on function public.hive_annual_interest_page(uuid,integer,timestamptz,uuid) from public,anon,authenticated,service_role;
grant execute on function public.hive_annual_interest_page(uuid,integer,timestamptz,uuid) to authenticated;
