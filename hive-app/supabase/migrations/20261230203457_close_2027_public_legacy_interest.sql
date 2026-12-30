-- Close new public requests only. No changes to existing rows, owner tools,
-- personal invitations, the signed-in /join flow or newsletter subscriptions.
set local lock_timeout = '5s';

-- Anonymous direct inserts must meet the same requirement as the public RPC.
-- An empty target used to put the person in both Waiting folders.
create policy "2027 public interest requires Tech"
  on public.waitlist as restrictive for insert to anon
  with check (interested_in = 'tech' and interest_slugs <@ array['tech']::text[]);

-- Preserve the existing write-only function, grants and atomic union of
-- interests, including Legacy requests that predate the closure.
create or replace function public.join_waitlist(
  p_email text,
  p_name text default null,
  p_message text default null,
  p_interested_in text default null,
  p_source text default 'public-site'
)
returns void as $$
declare
  clean_email text := lower(trim(coalesce(p_email, '')));
  clean_name text := nullif(trim(coalesce(p_name, '')), '');
  clean_message text := nullif(trim(coalesce(p_message, '')), '');
  clean_interest text := nullif(trim(coalesce(p_interested_in, '')), '');
  clean_source text := nullif(trim(coalesce(p_source, '')), '');
begin
  -- Source is caller supplied. Only an explicit Tech request can use
  -- the public path. Keep verified owners' manual work available.
  if clean_interest is distinct from 'tech' and not public.is_hive_owner() then
    raise exception 'Legacy HIVE is closed for the 2027 vintage.' using errcode = '42501';
  end if;

  if clean_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(clean_email) > 254 then
    raise exception 'invalid email';
  end if;

  insert into public.waitlist (email, name, message, interested_in, interest_slugs, source)
  values (
    clean_email, clean_name, clean_message, clean_interest,
    case when clean_interest is null then '{}'::text[] else array[clean_interest] end,
    coalesce(clean_source, 'public-site')
  )
  on conflict (email) do update
    set name = coalesce(excluded.name, public.waitlist.name),
        message = coalesce(excluded.message, public.waitlist.message),
        interested_in = coalesce(excluded.interested_in, public.waitlist.interested_in),
        interest_slugs = array(
          select distinct slug
          from unnest(public.waitlist.interest_slugs || excluded.interest_slugs
            || array[public.waitlist.interested_in]) as interests(slug)
          where slug is not null
          order by slug
        ),
        status = case when public.waitlist.status = 'passed' then 'passed' else 'new' end;
end;
$$ language plpgsql security definer set search_path = public;

notify pgrst, 'reload schema';
