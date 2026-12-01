-- ShortDrama: RPC functions (access checks, view tracking, admin tools).
-- All SECURITY DEFINER functions pin search_path and validate the caller.

-- ---------------------------------------------------------------------------
-- Episode access
-- ---------------------------------------------------------------------------
-- Returns one of: 'ok' | 'locked' | 'login_required' | 'not_found'.
create or replace function public.episode_access_status(p_episode_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_access public.access_type;
begin
  if not public.is_episode_visible(p_episode_id) then
    return 'not_found';
  end if;

  if public.is_admin() then
    return 'ok';
  end if;

  select e.access_type into v_access from public.episodes e where e.id = p_episode_id;

  if v_access = 'free' then
    return 'ok';
  end if;

  if v_uid is null then
    return 'login_required';
  end if;

  if not public.is_active_user() then
    return 'locked';
  end if;

  if exists (
    select 1 from public.episode_unlocks u
     where u.user_id = v_uid and u.episode_id = p_episode_id
  ) then
    return 'ok';
  end if;

  if v_access = 'subscription' and exists (
    select 1 from public.subscriptions s
     where s.user_id = v_uid and s.status = 'active' and s.current_period_end > now()
  ) then
    return 'ok';
  end if;

  return 'locked';
end;
$$;

-- Access status for every published episode of a series in one round trip
-- (used to render lock icons in episode lists).
create or replace function public.series_episode_access(p_series_id uuid)
returns table (episode_id uuid, status text)
language sql
stable
security definer
set search_path = ''
as $$
  select e.id, public.episode_access_status(e.id)
    from public.episodes e
   where e.series_id = p_series_id
     and public.is_episode_visible(e.id)
   order by e.episode_number;
$$;

-- Video location for an episode, only if the caller may watch it.
create or replace function public.get_episode_source(p_episode_id uuid)
returns table (
  status text,
  kind public.video_source_kind,
  storage_path text,
  external_url text,
  mime_type text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_status text := public.episode_access_status(p_episode_id);
begin
  if v_status <> 'ok' then
    return query select v_status, null::public.video_source_kind, null::text, null::text, null::text;
    return;
  end if;

  return query
    select 'ok'::text, s.kind, s.storage_path, s.external_url, s.mime_type
      from public.episode_sources s
     where s.episode_id = p_episode_id;

  if not found then
    return query select 'no_source'::text, null::public.video_source_kind, null::text, null::text, null::text;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- View tracking
-- ---------------------------------------------------------------------------
-- Registers the start of a view. Signed-in repeat views of the same episode
-- within 30 minutes are merged so that refreshes do not inflate counters.
create or replace function public.record_episode_view(p_episode_id uuid)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_series uuid;
  v_id uuid;
begin
  if public.episode_access_status(p_episode_id) <> 'ok' then
    raise exception 'episode is not available' using errcode = '42501';
  end if;

  select e.series_id into v_series from public.episodes e where e.id = p_episode_id;

  if v_uid is not null then
    select h.id into v_id
      from public.watch_history h
     where h.user_id = v_uid
       and h.episode_id = p_episode_id
       and h.watched_at > now() - interval '30 minutes'
     order by h.watched_at desc
     limit 1;
    if v_id is not null then
      return v_id;
    end if;
  end if;

  insert into public.watch_history (user_id, series_id, episode_id)
  values (v_uid, v_series, p_episode_id)
  returning id into v_id;

  update public.episodes set views_count = views_count + 1 where id = p_episode_id;
  update public.series set views_count = views_count + 1 where id = v_series;

  return v_id;
end;
$$;

-- Marks a view as completed. Anonymous views may only be completed anonymously.
create or replace function public.complete_episode_view(p_view_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  update public.watch_history h
     set completed_at = now()
   where h.id = p_view_id
     and h.completed_at is null
     and h.user_id is not distinct from auth.uid();
end;
$$;

-- ---------------------------------------------------------------------------
-- Per-user reads
-- ---------------------------------------------------------------------------
-- Latest progress per series for the current user ("Continue watching").
create or replace function public.get_continue_watching(p_limit integer default 12)
returns table (
  series_id uuid,
  episode_id uuid,
  episode_number integer,
  position_seconds numeric,
  completion_percent smallint,
  is_completed boolean,
  updated_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  select * from (
    select distinct on (wp.series_id)
           wp.series_id, wp.episode_id, e.episode_number, wp.position_seconds,
           wp.completion_percent, wp.is_completed, wp.updated_at
      from public.watch_progress wp
      join public.episodes e on e.id = wp.episode_id
      join public.series s on s.id = wp.series_id
     where wp.user_id = auth.uid()
       and e.is_published and s.is_published
     order by wp.series_id, wp.updated_at desc
  ) latest
  order by latest.updated_at desc
  limit least(greatest(coalesce(p_limit, 12), 1), 50);
$$;

-- ---------------------------------------------------------------------------
-- Admin tools
-- ---------------------------------------------------------------------------
create or replace function public.assert_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'admin role required' using errcode = '42501';
  end if;
end;
$$;

create or replace function public.admin_list_users(
  p_search text default null,
  p_limit integer default 50,
  p_offset integer default 0
)
returns table (
  id uuid,
  email text,
  username text,
  avatar_url text,
  role public.user_role,
  is_blocked boolean,
  created_at timestamptz,
  episodes_watched bigint,
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.assert_admin();
  return query
    with filtered as (
      select p.*
        from public.profiles p
       where p_search is null
          or p.email ilike '%' || p_search || '%'
          or p.username ilike '%' || p_search || '%'
    )
    select f.id, f.email, f.username, f.avatar_url, f.role, f.is_blocked, f.created_at,
           (select count(distinct h.episode_id) from public.watch_history h where h.user_id = f.id),
           count(*) over ()
      from filtered f
     order by f.created_at desc
     limit least(greatest(coalesce(p_limit, 50), 1), 200)
    offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

create or replace function public.admin_set_user_blocked(p_user_id uuid, p_blocked boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform public.assert_admin();
  if p_user_id = auth.uid() then
    raise exception 'cannot block yourself' using errcode = '22023';
  end if;
  update public.profiles set is_blocked = p_blocked where id = p_user_id;
end;
$$;

create or replace function public.admin_set_user_role(p_user_id uuid, p_role public.user_role)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform public.assert_admin();
  if p_user_id = auth.uid() and p_role <> 'admin' then
    raise exception 'cannot demote yourself' using errcode = '22023';
  end if;
  update public.profiles set role = p_role where id = p_user_id;
end;
$$;

-- Renumbers episodes of a series following the given order (1..n).
create or replace function public.admin_reorder_episodes(p_series_id uuid, p_episode_ids uuid[])
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform public.assert_admin();

  if (select count(*) from public.episodes where series_id = p_series_id)
     <> coalesce(array_length(p_episode_ids, 1), 0)
     or exists (
       select 1 from unnest(p_episode_ids) as x(id)
        where not exists (
          select 1 from public.episodes e where e.id = x.id and e.series_id = p_series_id
        )
     ) then
    raise exception 'episode list does not match the series' using errcode = '22023';
  end if;

  set constraints public.episodes_series_number_key deferred;
  update public.episodes e
     set episode_number = o.ord
    from unnest(p_episode_ids) with ordinality as o(id, ord)
   where e.id = o.id and e.episode_number <> o.ord;
end;
$$;

create or replace function public.admin_reorder_series(p_series_ids uuid[])
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform public.assert_admin();
  update public.series s
     set sort_order = o.ord
    from unnest(p_series_ids) with ordinality as o(id, ord)
   where s.id = o.id;
end;
$$;

create or replace function public.admin_reorder_home_sections(p_section_ids uuid[])
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform public.assert_admin();
  update public.home_sections h
     set sort_order = o.ord
    from unnest(p_section_ids) with ordinality as o(id, ord)
   where h.id = o.id;
end;
$$;

create or replace function public.admin_dashboard_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  perform public.assert_admin();
  select jsonb_build_object(
    'users_total',       (select count(*) from public.profiles),
    'users_last_7d',     (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'views_total',       (select count(*) from public.watch_history),
    'views_last_7d',     (select count(*) from public.watch_history where watched_at > now() - interval '7 days'),
    'completed_views',   (select count(*) from public.watch_history where completed_at is not null),
    'series_total',      (select count(*) from public.series),
    'series_published',  (select count(*) from public.series where is_published),
    'episodes_total',    (select count(*) from public.episodes),
    'top_series', coalesce((
      select jsonb_agg(t) from (
        select s.id, s.title, s.views_count
          from public.series s
         order by s.views_count desc, s.title
         limit 10
      ) t), '[]'::jsonb),
    'top_episodes', coalesce((
      select jsonb_agg(t) from (
        select e.id, e.episode_number, e.views_count, s.id as series_id, s.title as series_title,
               (select count(*) from public.watch_history h
                 where h.episode_id = e.id and h.completed_at is not null) as completed_views
          from public.episodes e
          join public.series s on s.id = e.series_id
         order by e.views_count desc, s.title, e.episode_number
         limit 10
      ) t), '[]'::jsonb)
  ) into result;
  return result;
end;
$$;

-- ---------------------------------------------------------------------------
-- Grants for RPC
-- ---------------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function
  public.is_admin(), public.is_active_user(),
  public.is_series_visible(uuid), public.is_episode_visible(uuid),
  public.episode_access_status(uuid), public.series_episode_access(uuid),
  public.get_episode_source(uuid),
  public.record_episode_view(uuid), public.complete_episode_view(uuid)
  to anon, authenticated;

grant execute on function
  public.get_continue_watching(integer),
  public.admin_list_users(text, integer, integer),
  public.admin_set_user_blocked(uuid, boolean),
  public.admin_set_user_role(uuid, public.user_role),
  public.admin_reorder_episodes(uuid, uuid[]),
  public.admin_reorder_series(uuid[]),
  public.admin_reorder_home_sections(uuid[]),
  public.admin_dashboard_stats()
  to authenticated;
