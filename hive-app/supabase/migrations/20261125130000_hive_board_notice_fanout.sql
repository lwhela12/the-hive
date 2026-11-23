-- A trusted future producer can enqueue the currently eligible recipients of
-- one concrete post or reply. This does not attach a trigger or send anything.
-- Return value is the number considered eligible, including existing queue rows.
create function public.hive_fanout_board_notice(p_post uuid,p_reply uuid default null)
returns integer language plpgsql security definer set search_path='' as $$
declare candidate record;eligible integer:=0;
begin
 if p_post is null or not exists(
  select 1 from public.hive_vintage_board_posts p join public.hive_vintage_boards b on b.id=p.board_id
  where p.id=p_post and b.vintage=2027 and p.archived_at is null
   and ((p_reply is null and p.help_month is null and p.carried_from_post_id is null and p.source_2026_post_id is null) or (p_reply is not null and exists(select 1 from public.hive_vintage_board_replies r where r.id=p_reply and r.post_id=p.id and r.carried_from_reply_id is null and r.source_2026_reply_id is null)))
 ) then raise exception 'Board activity unavailable';end if;
 for candidate in
  select prefs.community_id,prefs.user_id,channels.channel
  from public.hive_vintage_notification_preferences prefs
  cross join (values ('email'),('sms')) as channels(channel)
  where prefs.vintage=2027 and prefs.activity='board'
   and hive_private.hive_board_notice_visible(prefs.community_id,prefs.user_id,p_post,p_reply,channels.channel)
 loop
  perform public.hive_queue_board_notice(candidate.community_id,candidate.user_id,candidate.channel,p_post,p_reply);
  eligible:=eligible+1;
 end loop;
 return eligible;
end $$;
revoke all on function public.hive_fanout_board_notice(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.hive_fanout_board_notice(uuid,uuid) to service_role;
