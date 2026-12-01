-- ShortDrama: access control.
-- Principles:
--   * Every table has RLS enabled. Missing policy = no access.
--   * Table privileges are granted explicitly (least privilege) on top of RLS.
--   * Roles, balances, unlocks, subscriptions and transactions are never
--     writable by clients; only service_role (server) or SECURITY DEFINER
--     functions with explicit checks may change them.
--   * Video locations are readable only through get_episode_source(), which
--     enforces access rules.

-- ---------------------------------------------------------------------------
-- Role helpers
-- ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
     where p.id = (select auth.uid())
       and p.role = 'admin'
       and not p.is_blocked
  );
$$;

-- Signed in and not blocked.
create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
     where p.id = (select auth.uid())
       and not p.is_blocked
  );
$$;

create or replace function public.is_series_visible(p_series_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.series s
     where s.id = p_series_id and s.is_published
  ) or public.is_admin();
$$;

create or replace function public.is_episode_visible(p_episode_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.episodes e
      join public.series s on s.id = e.series_id
     where e.id = p_episode_id and e.is_published and s.is_published
  ) or public.is_admin();
$$;

-- ---------------------------------------------------------------------------
-- Privileges: start from zero, then grant what is needed.
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;

-- Public catalog (rows further filtered by RLS).
grant select on public.genres, public.series, public.series_genres, public.episodes,
                public.home_sections, public.home_section_items
  to anon, authenticated;

-- Admin-managed catalog: writes allowed by grant, restricted to admins by RLS.
grant insert, update, delete on public.genres, public.series, public.series_genres,
                                public.episodes, public.home_sections, public.home_section_items
  to authenticated;
grant select, insert, update, delete on public.episode_sources to authenticated;

-- Profiles: users may only change cosmetic columns.
grant select on public.profiles to authenticated;
grant update (username, avatar_url) on public.profiles to authenticated;

-- Personal data.
grant select, insert, update, delete on public.watch_progress to authenticated;
grant select, insert, delete on public.favorites to authenticated;
grant select on public.watch_history to authenticated;

-- Monetization: read-only for the owner.
grant select on public.user_wallets, public.transactions, public.episode_unlocks,
                public.subscriptions
  to authenticated;

-- Helpers are needed inside policies for both roles.
grant execute on function public.is_admin(), public.is_active_user(),
                          public.is_series_visible(uuid), public.is_episode_visible(uuid)
  to anon, authenticated;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.profiles            enable row level security;
alter table public.genres              enable row level security;
alter table public.series              enable row level security;
alter table public.series_genres       enable row level security;
alter table public.episodes            enable row level security;
alter table public.episode_sources     enable row level security;
alter table public.home_sections       enable row level security;
alter table public.home_section_items  enable row level security;
alter table public.watch_progress      enable row level security;
alter table public.favorites           enable row level security;
alter table public.watch_history       enable row level security;
alter table public.user_wallets        enable row level security;
alter table public.transactions        enable row level security;
alter table public.episode_unlocks     enable row level security;
alter table public.subscriptions       enable row level security;

-- profiles
create policy profiles_select_own_or_admin on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));

create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()) and not is_blocked)
  with check (id = (select auth.uid()));

-- genres
create policy genres_select_all on public.genres
  for select to anon, authenticated using (true);
create policy genres_admin_insert on public.genres
  for insert to authenticated with check ((select public.is_admin()));
create policy genres_admin_update on public.genres
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy genres_admin_delete on public.genres
  for delete to authenticated using ((select public.is_admin()));

-- series
create policy series_select_published on public.series
  for select to anon, authenticated
  using (is_published or (select public.is_admin()));
create policy series_admin_insert on public.series
  for insert to authenticated with check ((select public.is_admin()));
create policy series_admin_update on public.series
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy series_admin_delete on public.series
  for delete to authenticated using ((select public.is_admin()));

-- series_genres
create policy series_genres_select_visible on public.series_genres
  for select to anon, authenticated
  using (public.is_series_visible(series_id));
create policy series_genres_admin_insert on public.series_genres
  for insert to authenticated with check ((select public.is_admin()));
create policy series_genres_admin_update on public.series_genres
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy series_genres_admin_delete on public.series_genres
  for delete to authenticated using ((select public.is_admin()));

-- episodes (metadata only; no video location here)
create policy episodes_select_published on public.episodes
  for select to anon, authenticated
  using (
    (is_published and exists (
      select 1 from public.series s where s.id = series_id and s.is_published
    ))
    or (select public.is_admin())
  );
create policy episodes_admin_insert on public.episodes
  for insert to authenticated with check ((select public.is_admin()));
create policy episodes_admin_update on public.episodes
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy episodes_admin_delete on public.episodes
  for delete to authenticated using ((select public.is_admin()));

-- episode_sources: admins only; viewers go through get_episode_source().
create policy episode_sources_admin_all on public.episode_sources
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- home sections
create policy home_sections_select_active on public.home_sections
  for select to anon, authenticated
  using (is_active or (select public.is_admin()));
create policy home_sections_admin_insert on public.home_sections
  for insert to authenticated with check ((select public.is_admin()));
create policy home_sections_admin_update on public.home_sections
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy home_sections_admin_delete on public.home_sections
  for delete to authenticated using ((select public.is_admin()));

create policy home_section_items_select on public.home_section_items
  for select to anon, authenticated
  using (public.is_series_visible(series_id));
create policy home_section_items_admin_insert on public.home_section_items
  for insert to authenticated with check ((select public.is_admin()));
create policy home_section_items_admin_update on public.home_section_items
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy home_section_items_admin_delete on public.home_section_items
  for delete to authenticated using ((select public.is_admin()));

-- watch_progress
create policy watch_progress_select_own on public.watch_progress
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy watch_progress_insert_own on public.watch_progress
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (select public.is_active_user())
    and public.is_episode_visible(episode_id)
  );
create policy watch_progress_update_own on public.watch_progress
  for update to authenticated
  using (user_id = (select auth.uid()) and (select public.is_active_user()))
  with check (user_id = (select auth.uid()) and public.is_episode_visible(episode_id));
create policy watch_progress_delete_own on public.watch_progress
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- favorites
create policy favorites_select_own on public.favorites
  for select to authenticated
  using (user_id = (select auth.uid()));
create policy favorites_insert_own on public.favorites
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (select public.is_active_user())
    and public.is_series_visible(series_id)
  );
create policy favorites_delete_own on public.favorites
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- watch_history (writes only via record_episode_view / complete_episode_view)
create policy watch_history_select_own on public.watch_history
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

-- monetization: owner (or admin) may read, nobody may write from the client
create policy user_wallets_select_own on public.user_wallets
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy transactions_select_own on public.transactions
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy episode_unlocks_select_own on public.episode_unlocks
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy subscriptions_select_own on public.subscriptions
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
