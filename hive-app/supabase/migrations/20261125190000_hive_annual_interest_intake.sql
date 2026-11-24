-- Dedicated annual intake, separate from the pre-existing waitlist. No public
-- caller can write it directly: a future verified, abuse-limited intake
-- endpoint must be configured before accepting submissions from the internet.
create table hive_private.hive_annual_interest_submissions (
 id uuid primary key default gen_random_uuid(),community_id uuid not null,vintage integer not null check(vintage=2027),
 email text not null,name text,message text,submitted_at timestamptz not null default clock_timestamp(),
 foreign key(community_id,vintage) references public.hive_vintage_config(community_id,vintage),
 unique(community_id,vintage,email)
);
revoke all on hive_private.hive_annual_interest_submissions from public,anon,authenticated,service_role;
create index hive_annual_interest_rate_window on hive_private.hive_annual_interest_submissions(community_id,vintage,submitted_at);
-- No production limit is guessed. A trusted operator must configure both
-- fields for each HIVE before its public intake can accept requests.
create table hive_private.hive_interest_intake_limits (
 area text primary key check(area in ('legacy','tech')),
 window_seconds integer not null check(window_seconds between 60 and 86400),
 max_submissions integer not null check(max_submissions between 1 and 10000)
);
revoke all on hive_private.hive_interest_intake_limits from public,anon,authenticated,service_role;
create function hive_private.hive_2027_interest_open(p_area text,p_now timestamptz)
returns boolean language sql stable set search_path='' as $$
 select case p_area
  when 'legacy' then p_now<make_timestamptz(2027,1,1,0,0,0,'America/Los_Angeles')
  when 'tech' then p_now<make_timestamptz(2028,1,1,0,0,0,'America/Los_Angeles')
  else false end;
$$;
revoke all on function hive_private.hive_2027_interest_open(text,timestamptz) from public,anon,authenticated,service_role;
create function public.hive_submit_2027_interest(p_area text,p_email text,p_name text,p_message text)
returns text language plpgsql security definer set search_path='' as $$
declare address text:=lower(btrim(p_email));target uuid;policy hive_private.hive_interest_intake_limits%rowtype;
begin
 if p_area not in ('legacy','tech') or p_area is null or p_email is null or length(address)>254 or address !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' or length(coalesce(p_name,''))>120 or length(coalesce(p_message,''))>4000 then raise exception 'Invalid submission';end if;
 if not hive_private.hive_2027_interest_open(p_area,clock_timestamp()) then return 'closed';end if;
 select case p_area when 'legacy' then legacy_community_id else tech_community_id end into target from public.hive_vintage_board_groups where vintage=2027;
 if target is null then raise exception 'Intake unavailable';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('hive-interest:'||p_area,0));
 select * into policy from hive_private.hive_interest_intake_limits where area=p_area for share;
 if not found then return 'unavailable';end if;
 if (select count(*) from hive_private.hive_annual_interest_submissions i where i.community_id=target and i.vintage=2027 and i.submitted_at>clock_timestamp()-make_interval(secs=>policy.window_seconds))>=policy.max_submissions then return 'busy';end if;
 -- Repeats never overwrite earlier details or reveal whether an email exists.
 insert into hive_private.hive_annual_interest_submissions(community_id,vintage,email,name,message)
 values(target,2027,address,nullif(btrim(p_name),''),nullif(btrim(p_message),'')) on conflict(community_id,vintage,email) do nothing;
 return 'received';
end $$;
revoke all on function public.hive_submit_2027_interest(text,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.hive_submit_2027_interest(text,text,text,text) to service_role;
create function public.hive_annual_new_interest_page(p_community uuid,p_vintage integer,p_before timestamptz default null,p_before_id uuid default null)
returns table(interest_id uuid,name text,email text,message text,submitted_at timestamptz)
language plpgsql stable security definer set search_path='' as $$
begin
 if p_vintage is distinct from 2027 or not public.hive_vintage_is_admin(p_community,p_vintage) or public.hive_vintage_selected_area(p_vintage,p_community) is null then raise exception 'Annual admin required';end if;
 if (p_before is null)<>(p_before_id is null) then raise exception 'Invalid cursor';end if;
 return query select i.id,i.name,i.email,i.message,i.submitted_at from hive_private.hive_annual_interest_submissions i
 where i.community_id=p_community and i.vintage=p_vintage and (p_before is null or (i.submitted_at,i.id)<(p_before,p_before_id))
 order by i.submitted_at desc,i.id desc limit 20;
end $$;
revoke all on function public.hive_annual_new_interest_page(uuid,integer,timestamptz,uuid) from public,anon,authenticated,service_role;
grant execute on function public.hive_annual_new_interest_page(uuid,integer,timestamptz,uuid) to authenticated;
