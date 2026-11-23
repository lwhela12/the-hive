-- Capture eligible recipients in the same transaction as annual board posts
-- and replies. No delivery, transport or schedule is enabled by this trigger.
-- Seeded monthly Help headers and all earlier vintages are intentionally silent.
create function hive_private.enqueue_board_notice_activity() returns trigger
language plpgsql security definer set search_path='' as $$
declare parent_post uuid;parent_vintage integer;month_slot integer;
begin
 if tg_table_name='hive_vintage_board_posts' then
  parent_post:=new.id;
  select b.vintage,new.help_month into parent_vintage,month_slot from public.hive_vintage_boards b where b.id=new.board_id;
  if parent_vintage=2027 and month_slot is null and new.archived_at is null and new.carried_from_post_id is null and new.source_2026_post_id is null then perform public.hive_fanout_board_notice(parent_post,null);end if;
 elsif tg_table_name='hive_vintage_board_replies' then
  parent_post:=new.post_id;
  select b.vintage into parent_vintage from public.hive_vintage_board_posts p join public.hive_vintage_boards b on b.id=p.board_id where p.id=parent_post;
  if parent_vintage=2027 and new.carried_from_reply_id is null and new.source_2026_reply_id is null then perform public.hive_fanout_board_notice(parent_post,new.id);end if;
 end if;
 return new;
end $$;
revoke all on function hive_private.enqueue_board_notice_activity() from public,anon,authenticated,service_role;
create trigger hive_annual_post_notice_after_insert after insert on public.hive_vintage_board_posts
for each row execute function hive_private.enqueue_board_notice_activity();
create trigger hive_annual_reply_notice_after_insert after insert on public.hive_vintage_board_replies
for each row execute function hive_private.enqueue_board_notice_activity();
