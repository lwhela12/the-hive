-- A delivery fence only: no provider, worker, scheduler or network call.
-- Once sending begins, a lost response is uncertain and cannot auto-retry.
alter table hive_private.hive_board_notice_outbox add column delivery_state text not null default 'queued'
 check(delivery_state in ('queued','leased','sending','accepted','uncertain','canceled'));
alter table hive_private.hive_board_notice_outbox add column lease_id uuid;
alter table hive_private.hive_board_notice_outbox add column lease_until timestamptz;
alter table hive_private.hive_board_notice_outbox add column provider_receipt text;
alter table hive_private.hive_board_notice_outbox add column accepted_at timestamptz;

-- No default delivery age is assumed. A future trusted configuration step
-- must choose an age before any queued board notice can be sent.
create table hive_private.hive_board_notice_delivery_policy (
 singleton boolean primary key default true check(singleton),
 max_age_seconds integer not null check(max_age_seconds between 1 and 31536000)
);
revoke all on hive_private.hive_board_notice_delivery_policy from public,anon,authenticated,service_role;

-- A candidate disappears once sending has begun. A worker must claim before
-- beginning delivery; an accepted or ambiguous request is never sendable again.
create or replace function public.hive_board_notice_candidate(p_id uuid)
returns table(community_id uuid,recipient uuid,channel text,board_key text,post_id uuid,reply_id uuid)
language sql stable security definer set search_path='' as $$
 select q.community_id,q.recipient,q.channel,b.board_key,q.post_id,q.reply_id
 from hive_private.hive_board_notice_outbox q join public.hive_vintage_board_posts p on p.id=q.post_id
 join public.hive_vintage_boards b on b.id=p.board_id
 join public.hive_vintage_notification_preferences pref on pref.community_id=q.community_id and pref.vintage=q.vintage and pref.user_id=q.recipient and pref.activity='board'
 join hive_private.hive_board_notice_delivery_policy policy on policy.singleton
 where q.id=p_id and q.delivery_state in ('queued','leased')
 and q.created_at<=statement_timestamp() and q.created_at>statement_timestamp()-make_interval(secs=>policy.max_age_seconds)
 and q.preference_revision=case q.channel when 'email' then pref.email_revision else pref.sms_revision end
 and hive_private.hive_board_notice_visible(q.community_id,q.recipient,q.post_id,q.reply_id,q.channel);
$$;

create function public.hive_claim_board_notice(p_id uuid,p_lease uuid)
returns text language plpgsql security definer set search_path='' as $$
declare row_data hive_private.hive_board_notice_outbox%rowtype;
begin
 if p_id is null or p_lease is null then raise exception 'Invalid claim';end if;
 select * into row_data from hive_private.hive_board_notice_outbox where id=p_id for update;
 if not found then return 'missing';end if;
 if row_data.delivery_state in ('sending','accepted','uncertain','canceled') then return row_data.delivery_state;end if;
 if not exists(select 1 from hive_private.hive_board_notice_delivery_policy where singleton) then return 'policy_unconfigured';end if;
 if not exists(select 1 from public.hive_board_notice_candidate(p_id)) then
  update hive_private.hive_board_notice_outbox set delivery_state='canceled',lease_id=null,lease_until=null where id=p_id;return 'canceled';
 end if;
 if row_data.delivery_state='leased' and row_data.lease_until>clock_timestamp() then
  if row_data.lease_id=p_lease then return 'acquired';end if;return 'held';
 end if;
 update hive_private.hive_board_notice_outbox set delivery_state='leased',lease_id=p_lease,lease_until=clock_timestamp()+interval '2 minutes' where id=p_id;
 return 'acquired';
end $$;
create function public.hive_begin_board_notice_send(p_id uuid,p_lease uuid)
returns text language plpgsql security definer set search_path='' as $$
declare row_data hive_private.hive_board_notice_outbox%rowtype;
begin
 select * into row_data from hive_private.hive_board_notice_outbox where id=p_id for update;
 if not found then return 'missing';end if;
 if row_data.delivery_state='sending' and row_data.lease_id=p_lease then return 'already_started';end if;
 if row_data.delivery_state<>'leased' or row_data.lease_id is distinct from p_lease or row_data.lease_until<=clock_timestamp() then return 'not_leased';end if;
 if not exists(select 1 from hive_private.hive_board_notice_delivery_policy where singleton) then return 'policy_unconfigured';end if;
 if not exists(select 1 from public.hive_board_notice_candidate(p_id)) then
  update hive_private.hive_board_notice_outbox set delivery_state='canceled',lease_id=null,lease_until=null where id=p_id;return 'canceled';
 end if;
 update hive_private.hive_board_notice_outbox set delivery_state='sending' where id=p_id;return 'started';
end $$;
-- Recheck after contact lookup and immediately before provider dispatch.
-- A true result cannot make the later external call atomic with opt-out.
create function public.hive_recheck_board_notice_send(p_id uuid,p_lease uuid)
returns text language sql stable security definer set search_path='' as $$
 select case when exists(
  select 1 from hive_private.hive_board_notice_outbox q
  join public.hive_vintage_notification_preferences pref on pref.community_id=q.community_id and pref.vintage=q.vintage and pref.user_id=q.recipient and pref.activity='board'
  join hive_private.hive_board_notice_delivery_policy policy on policy.singleton
  where q.id=p_id and q.delivery_state='sending' and q.lease_id=p_lease and q.lease_until>statement_timestamp()
   and q.created_at<=statement_timestamp() and q.created_at>statement_timestamp()-make_interval(secs=>policy.max_age_seconds)
   and q.preference_revision=case q.channel when 'email' then pref.email_revision else pref.sms_revision end
   and hive_private.hive_board_notice_visible(q.community_id,q.recipient,q.post_id,q.reply_id,q.channel)
 ) then 'eligible' else 'not_eligible' end;
$$;
revoke all on function public.hive_recheck_board_notice_send(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.hive_recheck_board_notice_send(uuid,uuid) to service_role;
create function public.hive_finish_board_notice_send(p_id uuid,p_lease uuid,p_receipt text)
returns text language plpgsql security definer set search_path='' as $$
declare row_data hive_private.hive_board_notice_outbox%rowtype;
begin
 if p_receipt is null or length(btrim(p_receipt)) not between 1 and 300 then raise exception 'Provider receipt required';end if;
 select * into row_data from hive_private.hive_board_notice_outbox where id=p_id for update;
 if not found then return 'missing';end if;
 if row_data.delivery_state='accepted' and row_data.lease_id=p_lease and row_data.provider_receipt=p_receipt then return 'accepted';end if;
 if row_data.delivery_state<>'sending' or row_data.lease_id is distinct from p_lease then return 'not_sending';end if;
 if row_data.channel='email' then
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('hive-resend-receipt:'||p_receipt,0));
  if exists(select 1 from hive_private.hive_board_notice_outbox q where q.id<>p_id and q.channel='email' and q.delivery_state='accepted' and q.provider_receipt=p_receipt) then return 'receipt_conflict';end if;
 end if;
 update hive_private.hive_board_notice_outbox set delivery_state='accepted',provider_receipt=p_receipt,accepted_at=clock_timestamp() where id=p_id;return 'accepted';
end $$;
create function public.hive_mark_board_notice_uncertain(p_id uuid,p_lease uuid)
returns text language plpgsql security definer set search_path='' as $$
declare row_data hive_private.hive_board_notice_outbox%rowtype;
begin
 select * into row_data from hive_private.hive_board_notice_outbox where id=p_id for update;
 if not found then return 'missing';end if;
 if row_data.delivery_state='uncertain' and row_data.lease_id=p_lease then return 'uncertain';end if;
 if row_data.delivery_state<>'sending' or row_data.lease_id is distinct from p_lease then return 'not_sending';end if;
 update hive_private.hive_board_notice_outbox set delivery_state='uncertain' where id=p_id;return 'uncertain';
end $$;
revoke all on function public.hive_claim_board_notice(uuid,uuid),public.hive_begin_board_notice_send(uuid,uuid),public.hive_finish_board_notice_send(uuid,uuid,text),public.hive_mark_board_notice_uncertain(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.hive_claim_board_notice(uuid,uuid),public.hive_begin_board_notice_send(uuid,uuid),public.hive_finish_board_notice_send(uuid,uuid,text),public.hive_mark_board_notice_uncertain(uuid,uuid) to service_role;

-- Trusted callers must verify the provider signature and correlate the
-- signed notice tag before calling. This routine does not verify webhooks.
create function public.hive_record_verified_board_email_sent(p_id uuid,p_receipt uuid)
returns text language plpgsql security definer set search_path='' as $$
declare row_data hive_private.hive_board_notice_outbox%rowtype;
begin
 if p_id is null or p_receipt is null then raise exception 'Notice and receipt required';end if;
 select * into row_data from hive_private.hive_board_notice_outbox where id=p_id for update;
 if not found then return 'missing';end if;
 if row_data.channel<>'email' then return 'wrong_channel';end if;
 if row_data.delivery_state='accepted' then
  if row_data.provider_receipt=p_receipt::text then return 'accepted';end if;
  return 'receipt_conflict';
 end if;
 if row_data.delivery_state not in ('sending','uncertain') then return 'not_sending';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('hive-resend-receipt:'||p_receipt::text,0));
 if exists(select 1 from hive_private.hive_board_notice_outbox q where q.id<>p_id and q.channel='email' and q.delivery_state='accepted' and q.provider_receipt=p_receipt::text) then return 'receipt_conflict';end if;
 update hive_private.hive_board_notice_outbox set delivery_state='accepted',provider_receipt=p_receipt::text,accepted_at=clock_timestamp() where id=p_id;
 return 'accepted';
end $$;
revoke all on function public.hive_record_verified_board_email_sent(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.hive_record_verified_board_email_sent(uuid,uuid) to service_role;

-- List only unresolved attempts for a trusted recovery process. This is not
-- authority to resend, nor does it expose recipients, addresses or content.
create function public.hive_board_notice_recovery_queue(p_after uuid default null,p_limit integer default 50)
returns table(notice_id uuid,channel text,delivery_state text,created_at timestamptz,lease_until timestamptz)
language plpgsql stable security definer set search_path='' as $$
begin
 if p_limit is null or p_limit<1 or p_limit>100 then raise exception 'Invalid page size';end if;
 return query select q.id,q.channel,q.delivery_state,q.created_at,q.lease_until
 from hive_private.hive_board_notice_outbox q
 where (q.delivery_state='uncertain' or (q.delivery_state='sending' and q.lease_until<=statement_timestamp()))
 and (p_after is null or q.id>p_after)
 order by q.id limit p_limit;
end $$;
revoke all on function public.hive_board_notice_recovery_queue(uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.hive_board_notice_recovery_queue(uuid,integer) to service_role;

-- A future email worker may claim a bounded batch; actual sending still must
-- use the individual candidate and begin checks immediately before dispatch.
create function public.hive_claim_board_email_batch(p_lease uuid,p_limit integer default 25)
returns table(notice_id uuid)
language plpgsql security definer set search_path='' as $$
declare candidate_id uuid;claimed integer:=0;
begin
 if p_lease is null or p_limit is null or p_limit<1 or p_limit>100 then raise exception 'Invalid batch';end if;
 if not exists(select 1 from hive_private.hive_board_notice_delivery_policy where singleton) then return;end if;
 for candidate_id in
  select q.id from hive_private.hive_board_notice_outbox q
  where q.channel='email' and (q.delivery_state='queued' or (q.delivery_state='leased' and q.lease_until<=statement_timestamp()))
  order by q.created_at,q.id limit greatest(25,p_limit) for update skip locked
 loop
  if public.hive_claim_board_notice(candidate_id,p_lease)='acquired' then
   notice_id:=candidate_id;return next;claimed:=claimed+1;
   if claimed>=p_limit then exit;end if;
  end if;
 end loop;
end $$;
revoke all on function public.hive_claim_board_email_batch(uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.hive_claim_board_email_batch(uuid,integer) to service_role;
