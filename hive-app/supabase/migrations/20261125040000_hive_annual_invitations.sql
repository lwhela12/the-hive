-- Annual invitations are distinct from 2026 invitations; creating one does not send mail.
create table hive_private.hive_annual_invites (
 token uuid primary key default gen_random_uuid(),operation_id uuid not null unique,community_id uuid not null,vintage integer not null,
 email text not null,created_by uuid not null,expires_at timestamptz not null,preview boolean not null default false,
 accepted_by uuid,accepted_at timestamptz,cancelled_at timestamptz,created_at timestamptz not null default now(),
 foreign key(community_id,vintage) references public.hive_vintage_config(community_id,vintage),
 check(email=lower(btrim(email)) and length(email)<=254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$')
);
revoke all on hive_private.hive_annual_invites from public,anon,authenticated,service_role;
create function public.hive_create_annual_invite(p_community uuid,p_vintage integer,p_operation uuid,p_email text,p_expires timestamptz,p_preview boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare existing hive_private.hive_annual_invites%rowtype;normalized text:=lower(btrim(p_email));new_token uuid;
begin
 if auth.uid() is null or p_vintage is distinct from 2027 or p_operation is null or p_email is null or normalized !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' or length(normalized)>254 or p_expires is null or p_preview is null then raise exception 'Invalid invitation';end if;
 if to_regprocedure('hive_private.hive_invitation_setup_ready()') is null then raise exception '2027 invitation setup incomplete';end if;
 perform 1 from public.hive_vintage_memberships where community_id=p_community and vintage=p_vintage and user_id=auth.uid() for update;
 if not found then raise exception 'Annual admin required';end if;
 perform 1 from public.hive_vintage_administrators g join public.hive_vintage_memberships m on m.id=g.membership_id where m.community_id=p_community and m.vintage=p_vintage and m.user_id=auth.uid() for key share of g;
 if not found or not public.hive_vintage_is_admin(p_community,p_vintage) or public.hive_vintage_selected_area(p_vintage,p_community) is null then raise exception 'Annual admin required';end if;
 select * into existing from hive_private.hive_annual_invites where operation_id=p_operation;
 if found then if (existing.community_id,existing.vintage,existing.email,existing.created_by,existing.expires_at,existing.preview) is distinct from (p_community,p_vintage,normalized,auth.uid(),p_expires,p_preview) then raise exception 'Operation identity mismatch';end if;return existing.token;end if;
 if p_expires<=now() or p_expires>now()+interval '90 days' then raise exception 'Invalid expiration';end if;
 insert into hive_private.hive_annual_invites(operation_id,community_id,vintage,email,created_by,expires_at,preview) values(p_operation,p_community,p_vintage,normalized,auth.uid(),p_expires,p_preview) returning token into new_token;
 return new_token;
end $$;
revoke all on function public.hive_create_annual_invite(uuid,integer,uuid,text,timestamptz,boolean) from public,anon,authenticated;
grant execute on function public.hive_create_annual_invite(uuid,integer,uuid,text,timestamptz,boolean) to authenticated;

create function public.hive_accept_annual_invite(p_token uuid)
returns table(community_id uuid,vintage integer,access_starts timestamptz,preview boolean) language plpgsql security definer set search_path='' as $$
declare invite hive_private.hive_annual_invites%rowtype;user_email text;member public.hive_vintage_memberships%rowtype;year_start timestamptz;year_end timestamptz;
begin
 if auth.uid() is null or p_token is null then raise exception 'Invitation unavailable';end if;
 if to_regprocedure('hive_private.hive_invitation_setup_ready()') is null then raise exception '2027 invitation setup incomplete';end if;
 select lower(btrim(u.email)) into user_email from auth.users u where u.id=auth.uid() and u.email_confirmed_at is not null;
 if user_email is null then raise exception 'Verified email required';end if;
 select * into invite from hive_private.hive_annual_invites where token=p_token for update;
 if not found or invite.cancelled_at is not null or invite.email<>user_email or invite.vintage<>2027 then raise exception 'Invitation unavailable';end if;
 if invite.accepted_by is not null then
  if invite.accepted_by<>auth.uid() then raise exception 'Invitation unavailable';end if;
  select * into member from public.hive_vintage_memberships m where m.community_id=invite.community_id and m.vintage=invite.vintage and m.user_id=auth.uid();
  if not found or member.state<>'active' then raise exception 'Membership unavailable';end if;
  return query select invite.community_id,invite.vintage,member.starts_at,invite.preview;return;
 end if;
 if invite.expires_at<=now() then raise exception 'Invitation expired';end if;
 year_start:=make_timestamptz(invite.vintage,1,1,0,0,0,'America/Los_Angeles');year_end:=make_timestamptz(invite.vintage+1,1,1,0,0,0,'America/Los_Angeles');
 if now()>=year_end then raise exception 'Invitation expired';end if;
 select * into member from public.hive_vintage_memberships m where m.community_id=invite.community_id and m.vintage=invite.vintage and m.user_id=auth.uid() for update;
 if found and member.state='revoked' then raise exception 'Membership unavailable';end if;
 if not found then
  insert into public.hive_vintage_memberships(community_id,vintage,user_id,state,starts_at,ends_at) values(invite.community_id,invite.vintage,auth.uid(),'active',year_start,year_end) returning * into member;
 elsif member.state='pending' then
  update public.hive_vintage_memberships set state='active' where id=member.id returning * into member;
 end if;
 if invite.preview and now()<year_start then
  insert into public.hive_vintage_preview_grants(community_id,user_id,vintage,starts_at,expires_at) values(invite.community_id,auth.uid(),invite.vintage,now(),year_start)
   on conflict on constraint hive_vintage_preview_grants_pkey do update set starts_at=least(hive_vintage_preview_grants.starts_at,excluded.starts_at),expires_at=greatest(hive_vintage_preview_grants.expires_at,excluded.expires_at);
 end if;
 update hive_private.hive_annual_invites set accepted_by=auth.uid(),accepted_at=now() where token=p_token;
 return query select invite.community_id,invite.vintage,member.starts_at,invite.preview;
end $$;
revoke all on function public.hive_accept_annual_invite(uuid) from public,anon,authenticated;
grant execute on function public.hive_accept_annual_invite(uuid) to authenticated;

-- The existing code sender may check only whether an unsent invite matches an
-- address. Only the server's service role can call this; it reveals no token.
create function public.hive_annual_invite_matches(p_token uuid,p_email text)
returns boolean language sql stable security definer set search_path='' as $$
 -- The later interest-approval migration installs the real matcher. A partial
 -- 2027 migration must not issue codes while that fence is unavailable.
 select false;
$$;
revoke all on function public.hive_annual_invite_matches(uuid,text) from public,anon,authenticated;
grant execute on function public.hive_annual_invite_matches(uuid,text) to service_role;
