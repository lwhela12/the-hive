-- One current focus per shared 2027 Help thread. Legacy members set it;
-- Tech members may read it and continue sharing local adaptations separately.
create table hive_private.hive_help_current_focus (
 post_id uuid primary key references public.hive_vintage_board_posts(id),
 focus text not null check(length(focus) between 1 and 2000),
 version integer not null check(version>0),
 updated_by uuid not null references public.profiles(id),
 updated_at timestamptz not null default now()
);
create table hive_private.hive_help_current_focus_receipts (
 operation_id uuid primary key, post_id uuid not null, actor_id uuid not null,
 expected integer not null, focus text not null, version integer not null
);
revoke all on hive_private.hive_help_current_focus,hive_private.hive_help_current_focus_receipts from public,anon,authenticated,service_role;
create function public.hive_read_help_current_focus(p_community uuid,p_month integer)
returns table(focus text,version integer) language plpgsql stable security definer set search_path='' as $$
declare area text; target uuid;
begin
 if auth.uid() is null or p_month not between 1 and 12 then raise exception 'Invalid HIVE Help month';end if;
 area:=public.hive_vintage_selected_area(2027,p_community);if area is null then raise exception 'HIVE membership required';end if;
 select p.id into target from public.hive_vintage_board_posts p join public.hive_vintage_boards b on b.id=p.board_id where b.vintage=2027 and b.board_key='help' and p.help_month=p_month and p.archived_at is null and p.audience='both';
 if target is null or not hive_private.can_read_vintage_post(target) then raise exception 'Monthly thread unavailable';end if;
 return query select f.focus,f.version from hive_private.hive_help_current_focus f where f.post_id=target;
end $$;
create function public.hive_set_help_current_focus(p_community uuid,p_month integer,p_operation uuid,p_expected integer,p_focus text)
returns integer language plpgsql security definer set search_path='' as $$
declare target uuid; previous integer; next_version integer; receipt hive_private.hive_help_current_focus_receipts%rowtype; value text;
begin
 if auth.uid() is null or p_operation is null or p_expected is null or p_expected<0 or p_month not between 1 and 12 or length(btrim(coalesce(p_focus,''))) not between 1 and 2000 then raise exception 'Invalid HIVE Help focus';end if;
 perform 1 from public.hive_vintage_memberships where community_id=p_community and vintage=2027 and user_id=auth.uid() for update;
 if not found or public.hive_vintage_selected_area(2027,p_community) is distinct from 'legacy' then raise exception 'Legacy membership required';end if;
 select p.id into target from public.hive_vintage_board_posts p join public.hive_vintage_boards b on b.id=p.board_id where b.vintage=2027 and b.board_key='help' and p.help_month=p_month and p.archived_at is null and p.audience='both';
 if target is null or not hive_private.can_read_vintage_post(target) then raise exception 'Monthly thread unavailable';end if;
 value:=btrim(p_focus);
 perform pg_advisory_xact_lock(hashtextextended(target::text,73617));
 select * into receipt from hive_private.hive_help_current_focus_receipts where operation_id=p_operation;
 if found then if (receipt.post_id,receipt.actor_id,receipt.expected,receipt.focus) is distinct from (target,auth.uid(),p_expected,value) then raise exception 'Operation identity mismatch';end if;return receipt.version;end if;
 select f.version into previous from hive_private.hive_help_current_focus f where f.post_id=target for update;
 if coalesce(previous,0)<>p_expected then raise exception 'Focus changed' using errcode='40001';end if;
 next_version:=p_expected+1;
 insert into hive_private.hive_help_current_focus(post_id,focus,version,updated_by) values(target,value,next_version,auth.uid())
 on conflict(post_id) do update set focus=excluded.focus,version=excluded.version,updated_by=excluded.updated_by,updated_at=now();
 insert into hive_private.hive_help_current_focus_receipts values(p_operation,target,auth.uid(),p_expected,value,next_version);
 return next_version;
end $$;
revoke all on function public.hive_read_help_current_focus(uuid,integer),public.hive_set_help_current_focus(uuid,integer,uuid,integer,text) from public,anon,authenticated,service_role;
grant execute on function public.hive_read_help_current_focus(uuid,integer),public.hive_set_help_current_focus(uuid,integer,uuid,integer,text) to authenticated;
