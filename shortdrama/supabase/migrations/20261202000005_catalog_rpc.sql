-- ShortDrama: catalog helpers for the public UI.

-- Series ordered by number of views in the last p_days days.
-- watch_history is private, so this aggregate is exposed via SECURITY DEFINER
-- and returns only ids of published series and counts (no user data).
create or replace function public.get_trending_series_ids(p_days integer default 30, p_limit integer default 12)
returns table (series_id uuid, recent_views bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select h.series_id, count(*) as recent_views
    from public.watch_history h
    join public.series s on s.id = h.series_id and s.is_published
   where h.watched_at > now() - make_interval(days => least(greatest(coalesce(p_days, 30), 1), 365))
   group by h.series_id
   order by recent_views desc, h.series_id
   limit least(greatest(coalesce(p_limit, 12), 1), 50);
$$;

revoke execute on function public.get_trending_series_ids(integer, integer) from public;
grant execute on function public.get_trending_series_ids(integer, integer) to anon, authenticated;
