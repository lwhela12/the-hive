-- Board notice candidates are inert: this creates no trigger, schedule or sender.
-- References, not message text or addresses, are stored. Only a trusted worker
-- may enqueue or inspect a candidate; it must separately verify delivery consent.
create table hive_private.hive_board_notice_outbox (
 id uuid primary key default gen_random_uuid(),community_id uuid not null,vintage integer not null check(vintage=2027),
 recipient uuid not null,channel text not null check(channel in ('email','sms')),preference_revision bigint not null,
 post_id uuid not null references public.hive_vintage_board_posts(id),reply_id uuid references public.hive_vintage_board_replies(id),
 source_kind text generated always as (case when reply_id is null then 'post' else 'reply' end) stored,
 source_id uuid generated always as (coalesce(reply_id,post_id)) stored,created_at timestamptz not null default now(),
 unique(community_id,vintage,recipient,channel,source_kind,source_id)
);
revoke all on hive_private.hive_board_notice_outbox from public,anon,authenticated,service_role;

-- Re-evaluate both vintage membership/preferences and the exact post audience.
-- A different board, removed post, changed recipient, or revoked access is denied.
create function hive_private.hive_board_notice_visible(p_community uuid,p_user uuid,p_post uuid,p_reply uuid,p_channel text)
returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(public.hive_annual_notice_preference_allows(p_user,p_community,2027,'board',p_channel),false) and exists(
  select 1 from public.hive_vintage_board_posts post
  join public.hive_vintage_boards board on board.id=post.board_id and board.vintage=2027
  join public.hive_vintage_board_groups g on g.vintage=board.vintage
  left join public.hive_vintage_board_replies reply on reply.id=p_reply and reply.post_id=post.id
  where post.id=p_post and post.archived_at is null
   and ((post.audience in ('legacy','both') and g.legacy_community_id=p_community)
     or (post.audience in ('tech','both') and g.tech_community_id=p_community))
   and ((p_reply is null and post.author_id<>p_user and post.help_month is null and post.carried_from_post_id is null and post.source_2026_post_id is null)
     or (p_reply is not null and reply.id is not null and reply.author_id<>p_user and reply.carried_from_reply_id is null and reply.source_2026_reply_id is null))
 );
$$;
revoke all on function hive_private.hive_board_notice_visible(uuid,uuid,uuid,uuid,text) from public,anon,authenticated,service_role;
create function public.hive_queue_board_notice(p_community uuid,p_recipient uuid,p_channel text,p_post uuid,p_reply uuid default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 if not hive_private.hive_board_notice_visible(p_community,p_recipient,p_post,p_reply,p_channel) then raise exception 'Board notice is not eligible';end if;
 insert into hive_private.hive_board_notice_outbox(community_id,vintage,recipient,channel,preference_revision,post_id,reply_id)
 select p_community,2027,p_recipient,p_channel,case p_channel when 'email' then pref.email_revision else pref.sms_revision end,p_post,p_reply
 from public.hive_vintage_notification_preferences pref where pref.community_id=p_community and pref.vintage=2027 and pref.user_id=p_recipient and pref.activity='board' on conflict(community_id,vintage,recipient,channel,source_kind,source_id) do nothing;
 select id into result from hive_private.hive_board_notice_outbox where community_id=p_community and vintage=2027 and recipient=p_recipient and channel=p_channel and source_kind=case when p_reply is null then 'post' else 'reply' end and source_id=coalesce(p_reply,p_post);
 return result;
end $$;
revoke all on function public.hive_queue_board_notice(uuid,uuid,text,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.hive_queue_board_notice(uuid,uuid,text,uuid,uuid) to service_role;
create function public.hive_board_notice_candidate(p_id uuid)
returns table(community_id uuid,recipient uuid,channel text,board_key text,post_id uuid,reply_id uuid)
language sql stable security definer set search_path='' as $$
 select q.community_id,q.recipient,q.channel,b.board_key,q.post_id,q.reply_id
 from hive_private.hive_board_notice_outbox q join public.hive_vintage_board_posts p on p.id=q.post_id
 join public.hive_vintage_boards b on b.id=p.board_id
 join public.hive_vintage_notification_preferences pref on pref.community_id=q.community_id and pref.vintage=q.vintage and pref.user_id=q.recipient and pref.activity='board'
 where q.id=p_id and q.preference_revision=case q.channel when 'email' then pref.email_revision else pref.sms_revision end
 and hive_private.hive_board_notice_visible(q.community_id,q.recipient,q.post_id,q.reply_id,q.channel);
$$;
revoke all on function public.hive_board_notice_candidate(uuid) from public,anon,authenticated,service_role;
grant execute on function public.hive_board_notice_candidate(uuid) to service_role;
