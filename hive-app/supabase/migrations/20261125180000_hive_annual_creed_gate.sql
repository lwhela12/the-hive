-- Annual invitation acceptance must record exactly the HIVE Creed agreed to.
-- The existing acceptance routine remains internal; callers cannot bypass the gate.
create table hive_private.hive_annual_creed_acceptances (
 invite_token uuid primary key references hive_private.hive_annual_invites(token),user_id uuid not null,
 creed_text text not null,creed_hash text not null,accepted_at timestamptz not null default now()
);
revoke all on hive_private.hive_annual_creed_acceptances from public,anon,authenticated,service_role;
alter function public.hive_accept_annual_invite(uuid) rename to hive_accept_annual_invite_unchecked;
revoke all on function public.hive_accept_annual_invite_unchecked(uuid) from public,anon,authenticated,service_role;

create function public.hive_annual_invitation_creed(p_token uuid)
returns table(creed_text text,creed_hash text) language plpgsql stable security definer set search_path='' as $$
declare invite hive_private.hive_annual_invites%rowtype;email text;content text;prior hive_private.hive_annual_creed_acceptances%rowtype;
begin
 if auth.uid() is null or p_token is null then raise exception 'Invitation unavailable';end if;
 if to_regprocedure('hive_private.hive_invitation_setup_ready()') is null then raise exception '2027 invitation setup incomplete';end if;
 select lower(btrim(u.email)) into email from auth.users u where u.id=auth.uid() and u.email_confirmed_at is not null;
 select * into invite from hive_private.hive_annual_invites where token=p_token;
 if email is null or not found or invite.email<>email or invite.cancelled_at is not null or invite.vintage<>2027 or (invite.accepted_by is not null and invite.accepted_by<>auth.uid()) or (invite.accepted_by is null and invite.expires_at<=now()) then raise exception 'Invitation unavailable';end if;
 if invite.accepted_at is null and exists(select 1 from hive_private.hive_interest_invitation_links l join hive_private.hive_annual_interest_submissions s on s.id=l.interest_id where l.invite_token=p_token and (s.decision<>'approved_for_invite' or s.decision_version<>l.decision_version)) then raise exception 'Invitation unavailable';end if;
 select * into prior from hive_private.hive_annual_creed_acceptances where invite_token=p_token and user_id=auth.uid();
 if found then return query select prior.creed_text,prior.creed_hash;return;end if;
 content:=public.hive_creed();
 if content is null or length(btrim(content))=0 then raise exception 'Creed unavailable';end if;
 return query select content,md5(content);
end $$;
revoke all on function public.hive_annual_invitation_creed(uuid) from public,anon,authenticated,service_role;
grant execute on function public.hive_annual_invitation_creed(uuid) to authenticated;

create function public.hive_accept_annual_invite(p_token uuid,p_creed_hash text)
returns table(community_id uuid,vintage integer,access_starts timestamptz,preview boolean)
language plpgsql security definer set search_path='' as $$
declare terms record;accepted record;
begin
 if p_creed_hash is null or p_creed_hash !~ '^[a-f0-9]{32}$' then raise exception 'Creed agreement required';end if;
 select * into terms from public.hive_annual_invitation_creed(p_token);
 if not found or terms.creed_hash<>p_creed_hash then raise exception 'Creed changed; review it again' using errcode='40001';end if;
 -- Both acceptance and the exact accepted terms commit or roll back together.
 select * into accepted from public.hive_accept_annual_invite_unchecked(p_token);
 insert into hive_private.hive_annual_creed_acceptances(invite_token,user_id,creed_text,creed_hash)
 values(p_token,auth.uid(),terms.creed_text,terms.creed_hash) on conflict(invite_token) do nothing;
 if not exists(select 1 from hive_private.hive_annual_creed_acceptances a where a.invite_token=p_token and a.user_id=auth.uid() and a.creed_hash=p_creed_hash) then raise exception 'Creed agreement mismatch';end if;
 return query select accepted.community_id,accepted.vintage,accepted.access_starts,accepted.preview;
end $$;
revoke all on function public.hive_accept_annual_invite(uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.hive_accept_annual_invite(uuid,text) to authenticated;
