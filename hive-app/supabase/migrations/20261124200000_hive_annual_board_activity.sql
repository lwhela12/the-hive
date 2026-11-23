-- A selected HIVE sees only current, authorized board activity in its vintage.
-- This is independent of email/SMS notification preferences.
create function public.hive_vintage_board_activity(p_community uuid,p_vintage integer)
returns table(kind text,board_key text,post_id uuid,reply_id uuid,event_id uuid,title text,occurred_at timestamptz)
language sql stable security invoker set search_path='' as $$
 with accessible as (
  select p.id,p.title,p.created_at,b.board_key
  from public.hive_vintage_board_posts p join public.hive_vintage_boards b on b.id=p.board_id
  where b.vintage=p_vintage and p.archived_at is null
    and p.audience in (public.hive_vintage_selected_area(p_vintage,p_community),'both')
    and public.hive_vintage_selected_area(p_vintage,p_community) is not null
 ), activity as (
  select 'post'::text as kind,a.board_key,a.id as post_id,null::uuid as reply_id,null::uuid as event_id,a.title,a.created_at as occurred_at from accessible a
  union all
  select 'reply'::text,a.board_key,a.id,r.id,null::uuid,a.title,r.created_at from accessible a join public.hive_vintage_board_replies r on r.post_id=a.id
  union all
  select 'event'::text,null::text,null::uuid,null::uuid,e.id,e.title,l.created_at from public.hive_vintage_event_links l join public.events e on e.id=l.event_id
   where l.community_id=p_community and l.vintage=p_vintage and public.hive_vintage_selected_area(p_vintage,p_community) is not null and e.event_date >= make_date(p_vintage,1,1) and e.event_date < make_date(p_vintage+1,1,1) and e.title is not null and (e.status is null or e.status='scheduled')
 )
 select a.kind,a.board_key,a.post_id,a.reply_id,a.event_id,a.title,a.occurred_at from activity a
 order by a.occurred_at desc,a.kind,a.post_id,a.reply_id,a.event_id limit 20;
$$;
revoke all on function public.hive_vintage_board_activity(uuid,integer) from public,anon,authenticated;
grant execute on function public.hive_vintage_board_activity(uuid,integer) to authenticated;
