-- Pending invitations remain visible only to admins of their own HIVE.
create unique index hive_annual_one_pending_email on hive_private.hive_annual_invites(community_id,vintage,email) where accepted_at is null and cancelled_at is null;
create function public.hive_annual_invitation_list(p_community uuid,p_vintage integer)
returns table(invite_id uuid,token uuid,email text,expires_at timestamptz,preview boolean,accepted_at timestamptz,cancelled_at timestamptz,created_at timestamptz,approval_changed boolean)
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.hive_vintage_is_admin(p_community,p_vintage) then raise exception 'Annual admin required';end if;
 if to_regprocedure('hive_private.hive_invitation_setup_ready()') is null then raise exception '2027 invitation setup incomplete';end if;
 return query select i.operation_id,case when i.accepted_at is null and i.cancelled_at is null then i.token else null::uuid end,i.email,i.expires_at,i.preview,i.accepted_at,i.cancelled_at,i.created_at,
  exists(select 1 from hive_private.hive_interest_invitation_links l join hive_private.hive_annual_interest_submissions s on s.id=l.interest_id where l.invite_token=i.token and (s.decision<>'approved_for_invite' or s.decision_version<>l.decision_version))
 from hive_private.hive_annual_invites i where i.community_id=p_community and i.vintage=p_vintage order by i.created_at desc,i.token desc limit 200;
end $$;
revoke all on function public.hive_annual_invitation_list(uuid,integer) from public,anon,authenticated;
grant execute on function public.hive_annual_invitation_list(uuid,integer) to authenticated;
create table hive_private.hive_invite_cancel_receipts(operation_id uuid primary key,actor_id uuid not null,community_id uuid not null,vintage integer not null,token uuid not null);
revoke all on hive_private.hive_invite_cancel_receipts from public,anon,authenticated,service_role;
create function public.hive_cancel_annual_invite(p_community uuid,p_vintage integer,p_token uuid,p_operation uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare receipt hive_private.hive_invite_cancel_receipts%rowtype;invite hive_private.hive_annual_invites%rowtype;
begin
 if auth.uid() is null or p_vintage is distinct from 2027 or p_operation is null or p_token is null then raise exception 'Invalid invitation';end if;
 perform 1 from public.hive_vintage_memberships where community_id=p_community and vintage=p_vintage and user_id=auth.uid() for update;
 if not found then raise exception 'Annual admin required';end if;
 perform 1 from public.hive_vintage_administrators g join public.hive_vintage_memberships m on m.id=g.membership_id where m.community_id=p_community and m.vintage=p_vintage and m.user_id=auth.uid() for key share of g;
 if not found or not public.hive_vintage_is_admin(p_community,p_vintage) then raise exception 'Annual admin required';end if;
 select * into receipt from hive_private.hive_invite_cancel_receipts where operation_id=p_operation;
 if found then if (receipt.actor_id,receipt.community_id,receipt.vintage,receipt.token) is distinct from (auth.uid(),p_community,p_vintage,p_token) then raise exception 'Operation identity mismatch';end if;return receipt.token;end if;
 select * into invite from hive_private.hive_annual_invites where token=p_token and community_id=p_community and vintage=p_vintage for update;
 if not found or invite.accepted_at is not null then raise exception 'Invitation unavailable';end if;
 if invite.cancelled_at is null then update hive_private.hive_annual_invites set cancelled_at=now() where token=p_token;end if;
 insert into hive_private.hive_invite_cancel_receipts values(p_operation,auth.uid(),p_community,p_vintage,p_token);
 return p_token;
end $$;
revoke all on function public.hive_cancel_annual_invite(uuid,integer,uuid,uuid) from public,anon,authenticated;
grant execute on function public.hive_cancel_annual_invite(uuid,integer,uuid,uuid) to authenticated;
