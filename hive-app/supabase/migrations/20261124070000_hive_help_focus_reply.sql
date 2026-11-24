-- Immutable retry receipt survives later edits to the discussion reply.
-- A focus is one reply on the existing monthly thread, never a task fan-out.
create table hive_private.hive_help_focus_receipts (
 operation_id uuid primary key,
 post_id uuid not null references public.hive_vintage_board_posts(id),
 author_id uuid not null references public.profiles(id),
 area text not null check(area in ('legacy','tech')),
 focus text not null,
 created_at timestamptz not null default now()
);
revoke all on hive_private.hive_help_focus_receipts from public,anon,authenticated,service_role;
create function public.hive_vintage_help_focus(p_vintage integer,p_community uuid,p_month integer,p_operation uuid,p_focus text)
returns uuid language plpgsql security definer set search_path='' as $$
declare area text; target uuid; receipt hive_private.hive_help_focus_receipts%rowtype; focus_text text; inserted uuid;
begin
 if auth.uid() is null or p_operation is null or p_month not between 1 and 12 or length(btrim(coalesce(p_focus,''))) not between 1 and 2000 then raise exception 'Invalid HIVE Help focus'; end if;
 area:=public.hive_vintage_selected_area(p_vintage,p_community);
 if area is null then raise exception 'HIVE membership required'; end if;
 select p.id into target from public.hive_vintage_board_posts p join public.hive_vintage_boards b on b.id=p.board_id where b.vintage=p_vintage and b.board_key='help' and p.help_month=p_month and p.archived_at is null and p.audience in (area,'both');
 if target is null or not hive_private.can_read_vintage_post(target) then raise exception 'Monthly thread unavailable'; end if;
 focus_text:=btrim(p_focus);
 insert into hive_private.hive_help_focus_receipts(operation_id,post_id,author_id,area,focus) values(p_operation,target,auth.uid(),area,focus_text)
 on conflict(operation_id) do nothing returning operation_id into inserted;
 if inserted is not null then
  insert into public.hive_vintage_board_replies(id,post_id,author_id,content) values(p_operation,target,auth.uid(),case when p_vintage=2027 and area='legacy' then 'Legacy focus: ' when p_vintage=2027 and area='tech' then 'Tech adaptation: ' else 'Meeting focus: ' end || focus_text);
 else
  select * into receipt from hive_private.hive_help_focus_receipts where operation_id=p_operation;
  if receipt.post_id is distinct from target or receipt.author_id is distinct from auth.uid() or receipt.area is distinct from area or receipt.focus is distinct from focus_text then raise exception 'Operation identity mismatch'; end if;
 end if;
 return target;
end $$;
revoke all on function public.hive_vintage_help_focus(integer,uuid,integer,uuid,text) from public,anon,authenticated;
grant execute on function public.hive_vintage_help_focus(integer,uuid,integer,uuid,text) to authenticated;

-- Only structured meeting notes appear here; ordinary replies cannot claim to
-- be a Legacy decision simply by including a label in their text.
create function public.hive_vintage_help_notes(p_community uuid,p_month integer)
returns table(area text,content text,created_at timestamptz) language plpgsql stable security definer set search_path='' as $$
declare selected_area text;target uuid;
begin
 if auth.uid() is null or p_month not between 1 and 12 then raise exception 'Invalid HIVE Help month';end if;
 selected_area:=public.hive_vintage_selected_area(2027,p_community);if selected_area is null then raise exception 'HIVE membership required';end if;
 select post.id into target from public.hive_vintage_board_posts post join public.hive_vintage_boards board on board.id=post.board_id where board.vintage=2027 and board.board_key='help' and post.help_month=p_month and post.archived_at is null and post.audience in (selected_area,'both');
 if target is null or not hive_private.can_read_vintage_post(target) then raise exception 'Monthly thread unavailable';end if;
 return query select receipt.area,reply.content,receipt.created_at from hive_private.hive_help_focus_receipts receipt join public.hive_vintage_board_replies reply on reply.id=receipt.operation_id and reply.post_id=receipt.post_id where receipt.post_id=target order by receipt.created_at desc,receipt.operation_id desc limit 4;
end $$;
revoke all on function public.hive_vintage_help_notes(uuid,integer) from public,anon,authenticated;
grant execute on function public.hive_vintage_help_notes(uuid,integer) to authenticated;
