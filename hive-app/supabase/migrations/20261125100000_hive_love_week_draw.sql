-- A Legacy admin explicitly selects the participants. Draws never send mail.
-- Only the recipient of each assignment may read it; admins cannot list pairs.
create table hive_private.hive_love_week_draws (
 community_id uuid not null,vintage integer not null,created_by uuid not null,operation_id uuid not null unique,participants uuid[] not null,created_at timestamptz not null default now(),
 primary key(community_id,vintage),foreign key(community_id,vintage) references public.hive_vintage_config(community_id,vintage)
);
create table hive_private.hive_love_week_assignments (
 community_id uuid not null,vintage integer not null,participant uuid not null,recipient uuid not null,
 primary key(community_id,vintage,participant),unique(community_id,vintage,recipient),
 foreign key(community_id,vintage) references hive_private.hive_love_week_draws(community_id,vintage),check(participant<>recipient)
);
revoke all on hive_private.hive_love_week_draws,hive_private.hive_love_week_assignments from public,anon,authenticated,service_role;
create function public.hive_start_love_week_draw(p_community uuid,p_vintage integer,p_participants uuid[],p_operation uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare shuffled uuid[];normalized uuid[];total integer;i integer;previous hive_private.hive_love_week_draws%rowtype;
begin
 if auth.uid() is null or p_vintage is distinct from 2027 or not public.hive_vintage_is_admin(p_community,p_vintage)
    or public.hive_vintage_selected_area(p_vintage,p_community) is distinct from 'legacy' then raise exception 'Legacy admin required';end if;
 perform 1 from public.hive_vintage_config where community_id=p_community and vintage=p_vintage for update;
 if not found then raise exception 'HIVE not configured';end if;
 if p_operation is null then raise exception 'Invalid operation';end if;
 total:=coalesce(cardinality(p_participants),0);
 if total<2 or total>10 or array_position(p_participants,null) is not null or (select count(distinct id) from unnest(p_participants) id)<>total then raise exception 'Choose two to ten distinct participants';end if;
 select array_agg(id order by id) into normalized from unnest(p_participants) id;
 select * into previous from hive_private.hive_love_week_draws where community_id=p_community and vintage=p_vintage;
 if found then
  if previous.operation_id=p_operation and previous.created_by=auth.uid() and previous.participants=normalized then return true;end if;
  raise exception 'Draw already started';
 end if;
 if exists(select 1 from unnest(p_participants) as participant(value) where not exists (
  select 1 from public.hive_vintage_memberships m where m.community_id=p_community and m.vintage=p_vintage and m.user_id=participant.value and m.state='active'
  and ((m.starts_at<=statement_timestamp() and statement_timestamp()<m.ends_at) or (statement_timestamp()<m.starts_at and exists(select 1 from public.hive_vintage_preview_grants g where g.community_id=m.community_id and g.vintage=m.vintage and g.user_id=m.user_id and g.starts_at<=statement_timestamp() and statement_timestamp()<g.expires_at)))
 )) then raise exception 'All participants need current annual access';end if;
 select array_agg(id order by gen_random_uuid()) into shuffled from unnest(p_participants) id;
 insert into hive_private.hive_love_week_draws(community_id,vintage,created_by,operation_id,participants) values(p_community,p_vintage,auth.uid(),p_operation,normalized);
 for i in 1..total loop
  insert into hive_private.hive_love_week_assignments values(p_community,p_vintage,shuffled[i],shuffled[(i % total)+1]);
 end loop;
 return true;
end $$;
revoke all on function public.hive_start_love_week_draw(uuid,integer,uuid[],uuid) from public,anon,authenticated;
grant execute on function public.hive_start_love_week_draw(uuid,integer,uuid[],uuid) to authenticated;

create function public.hive_my_love_week_assignment(p_community uuid,p_vintage integer)
returns table(started boolean,recipient_name text) language plpgsql stable security definer set search_path='' as $$
begin
 if p_vintage is distinct from 2027 or public.hive_vintage_selected_area(p_vintage,p_community) is distinct from 'legacy' then raise exception 'Legacy membership required';end if;
 return query select exists(select 1 from hive_private.hive_love_week_draws d where d.community_id=p_community and d.vintage=p_vintage),
  (select coalesce(nullif(btrim(p.name),''),'HIVE member') from hive_private.hive_love_week_assignments a join public.profiles p on p.id=a.recipient
   join public.hive_vintage_memberships m on m.community_id=a.community_id and m.vintage=a.vintage and m.user_id=a.recipient and m.state='active'
   where a.community_id=p_community and a.vintage=p_vintage and a.participant=auth.uid()
    and ((m.starts_at<=statement_timestamp() and statement_timestamp()<m.ends_at) or (statement_timestamp()<m.starts_at and exists(select 1 from public.hive_vintage_preview_grants g where g.community_id=m.community_id and g.vintage=m.vintage and g.user_id=m.user_id and g.starts_at<=statement_timestamp() and statement_timestamp()<g.expires_at))));
end $$;
revoke all on function public.hive_my_love_week_assignment(uuid,integer) from public,anon,authenticated;
grant execute on function public.hive_my_love_week_assignment(uuid,integer) to authenticated;

-- A changed roster needs human review. Return no participants or pairings.
create function public.hive_love_week_draw_needs_review(p_community uuid,p_vintage integer)
returns boolean language plpgsql stable security definer set search_path='' as $$
begin
 if p_vintage is distinct from 2027 or not public.hive_vintage_is_admin(p_community,p_vintage) or public.hive_vintage_selected_area(p_vintage,p_community) is distinct from 'legacy' then raise exception 'Legacy admin required';end if;
 return exists(select 1 from hive_private.hive_love_week_draws d cross join lateral unnest(d.participants) participant(user_id)
  where d.community_id=p_community and d.vintage=p_vintage and not exists(
   select 1 from public.hive_vintage_memberships m where m.community_id=d.community_id and m.vintage=d.vintage and m.user_id=participant.user_id and m.state='active'
   and ((m.starts_at<=statement_timestamp() and statement_timestamp()<m.ends_at) or (statement_timestamp()<m.starts_at and exists(select 1 from public.hive_vintage_preview_grants g where g.community_id=m.community_id and g.vintage=m.vintage and g.user_id=m.user_id and g.starts_at<=statement_timestamp() and statement_timestamp()<g.expires_at)))
  ));
end $$;
revoke all on function public.hive_love_week_draw_needs_review(uuid,integer) from public,anon,authenticated;
grant execute on function public.hive_love_week_draw_needs_review(uuid,integer) to authenticated;
