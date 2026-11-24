-- Immutable retry receipt survives later edits to the discussion reply.
-- A focus is one reply on the existing monthly thread, never a task fan-out.
create table hive_private.hive_help_focus_receipts (
 operation_id uuid primary key,
 post_id uuid not null references public.hive_vintage_board_posts(id),
 author_id uuid not null references public.profiles(id),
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
 insert into hive_private.hive_help_focus_receipts(operation_id,post_id,author_id,focus) values(p_operation,target,auth.uid(),focus_text)
 on conflict(operation_id) do nothing returning operation_id into inserted;
 if inserted is not null then
  insert into public.hive_vintage_board_replies(id,post_id,author_id,content) values(p_operation,target,auth.uid(),case when p_vintage=2027 and area='legacy' then 'Legacy focus: ' when p_vintage=2027 and area='tech' then 'Tech adaptation: ' else 'Meeting focus: ' end || focus_text);
 else
  select * into receipt from hive_private.hive_help_focus_receipts where operation_id=p_operation;
  if receipt.post_id is distinct from target or receipt.author_id is distinct from auth.uid() or receipt.focus is distinct from focus_text then raise exception 'Operation identity mismatch'; end if;
 end if;
 return target;
end $$;
revoke all on function public.hive_vintage_help_focus(integer,uuid,integer,uuid,text) from public,anon,authenticated;
grant execute on function public.hive_vintage_help_focus(integer,uuid,integer,uuid,text) to authenticated;
