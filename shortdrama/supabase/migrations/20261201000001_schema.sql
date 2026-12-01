-- ShortDrama: core schema (tables, constraints, indexes, triggers).
-- Security (RLS, grants, RPC) lives in the following migrations.

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.user_role as enum ('user', 'admin');
create type public.series_status as enum ('ongoing', 'completed');
-- free: always open; locked: closed until monetization is wired;
-- subscription: open for active subscribers; coins: open after purchase.
create type public.access_type as enum ('free', 'locked', 'subscription', 'coins');
create type public.transaction_type as enum ('top_up', 'purchase', 'refund', 'bonus', 'adjustment');
create type public.unlock_method as enum ('coins', 'subscription', 'admin_grant', 'promo');
create type public.subscription_status as enum ('active', 'canceled', 'expired');
create type public.video_source_kind as enum ('storage', 'external', 'hls');
create type public.home_section_kind as enum (
  'popular',          -- ordered by views_count
  'new',              -- ordered by published_at
  'most_viewed',      -- ordered by views in the last 30 days
  'recommended',      -- curated list (home_section_items)
  'featured',         -- series.is_featured = true
  'continue_watching',-- per-user, from watch_progress
  'genre'             -- series of a given genre
);

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Profiles (1:1 with auth.users)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text,
  username    text check (username is null or char_length(username) between 2 and 40),
  avatar_url  text check (avatar_url is null or avatar_url ~* '^https://'),
  role        public.user_role not null default 'user',
  is_blocked  boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index profiles_role_idx on public.profiles (role) where role = 'admin';
create index profiles_created_at_idx on public.profiles (created_at desc);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Catalog
-- ---------------------------------------------------------------------------
create table public.genres (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique check (char_length(name) between 1 and 60),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now()
);

create table public.series (
  id              uuid primary key default gen_random_uuid(),
  slug            text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title           text not null check (char_length(title) between 1 and 200),
  description     text check (description is null or char_length(description) <= 5000),
  poster_url      text,
  status          public.series_status not null default 'ongoing',
  is_published    boolean not null default false,
  is_featured     boolean not null default false,
  sort_order      integer not null default 0,
  views_count     bigint not null default 0 check (views_count >= 0),
  -- Number of published episodes, maintained by trigger.
  episodes_count  integer not null default 0 check (episodes_count >= 0),
  published_at    timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index series_published_sort_idx on public.series (sort_order, created_at desc) where is_published;
create index series_published_views_idx on public.series (views_count desc) where is_published;
create index series_published_at_idx on public.series (published_at desc) where is_published;
create index series_title_search_idx on public.series using gin (to_tsvector('simple', title));
create index series_title_lower_idx on public.series (lower(title) text_pattern_ops);

create trigger series_set_updated_at
  before update on public.series
  for each row execute function public.set_updated_at();

-- Stamp published_at the first time a series becomes published.
create or replace function public.series_stamp_published_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.is_published and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end;
$$;

create trigger series_stamp_published_at
  before insert or update of is_published on public.series
  for each row execute function public.series_stamp_published_at();

-- A series can have several genres; position 0 is the primary one shown on cards.
create table public.series_genres (
  series_id  uuid not null references public.series (id) on delete cascade,
  genre_id   uuid not null references public.genres (id) on delete cascade,
  position   smallint not null default 0 check (position >= 0),
  primary key (series_id, genre_id)
);
create index series_genres_genre_idx on public.series_genres (genre_id, series_id);

create table public.episodes (
  id                uuid primary key default gen_random_uuid(),
  series_id         uuid not null references public.series (id) on delete cascade,
  episode_number    integer not null check (episode_number > 0),
  title             text check (title is null or char_length(title) <= 200),
  description       text check (description is null or char_length(description) <= 2000),
  thumbnail_url     text,
  duration_seconds  integer not null default 0 check (duration_seconds between 0 and 3600),
  access_type       public.access_type not null default 'locked',
  price             integer not null default 0 check (price >= 0),
  is_published      boolean not null default false,
  views_count       bigint not null default 0 check (views_count >= 0),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint episodes_coins_need_price check (access_type <> 'coins' or price > 0),
  -- Deferrable so episodes can be renumbered in a single transaction.
  constraint episodes_series_number_key unique (series_id, episode_number) deferrable initially immediate,
  -- Target for composite FKs guaranteeing episode/series consistency.
  constraint episodes_id_series_key unique (id, series_id)
);
create index episodes_series_published_idx on public.episodes (series_id, episode_number) where is_published;

create trigger episodes_set_updated_at
  before update on public.episodes
  for each row execute function public.set_updated_at();

-- Video location is kept apart from episode metadata so that clients can list
-- episodes without ever seeing URLs of content they have no access to.
create table public.episode_sources (
  episode_id    uuid primary key references public.episodes (id) on delete cascade,
  kind          public.video_source_kind not null,
  storage_path  text,
  external_url  text,
  mime_type     text,
  size_bytes    bigint check (size_bytes is null or size_bytes >= 0),
  updated_at    timestamptz not null default now(),
  constraint episode_sources_location check (
    (kind = 'storage' and storage_path is not null and external_url is null)
    or (kind in ('external', 'hls') and external_url ~* '^https://' and storage_path is null)
  )
);

create trigger episode_sources_set_updated_at
  before update on public.episode_sources
  for each row execute function public.set_updated_at();

-- Keep series.episodes_count equal to the number of published episodes.
create or replace function public.refresh_series_episodes_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  affected uuid[];
begin
  if tg_op = 'DELETE' then
    affected := array[old.series_id];
  elsif tg_op = 'INSERT' then
    affected := array[new.series_id];
  else
    affected := array[old.series_id, new.series_id];
  end if;

  update public.series s
     set episodes_count = (
       select count(*) from public.episodes e
        where e.series_id = s.id and e.is_published
     )
   where s.id = any (affected);
  return null;
end;
$$;

create trigger episodes_refresh_series_count
  after insert or delete or update of is_published, series_id on public.episodes
  for each row execute function public.refresh_series_episodes_count();

-- ---------------------------------------------------------------------------
-- Home page layout (editable by admins)
-- ---------------------------------------------------------------------------
create table public.home_sections (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (char_length(title) between 1 and 80),
  kind        public.home_section_kind not null,
  genre_id    uuid references public.genres (id) on delete cascade,
  item_limit  smallint not null default 12 check (item_limit between 1 and 50),
  sort_order  integer not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint home_sections_genre_required check ((kind = 'genre') = (genre_id is not null))
);
create index home_sections_active_idx on public.home_sections (sort_order) where is_active;

create trigger home_sections_set_updated_at
  before update on public.home_sections
  for each row execute function public.set_updated_at();

create table public.home_section_items (
  section_id  uuid not null references public.home_sections (id) on delete cascade,
  series_id   uuid not null references public.series (id) on delete cascade,
  sort_order  integer not null default 0,
  primary key (section_id, series_id)
);

-- ---------------------------------------------------------------------------
-- Viewing data
-- ---------------------------------------------------------------------------
create table public.watch_progress (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references public.profiles (id) on delete cascade,
  series_id           uuid not null,
  episode_id          uuid not null,
  position_seconds    numeric(8, 2) not null default 0 check (position_seconds >= 0),
  completion_percent  smallint not null default 0 check (completion_percent between 0 and 100),
  is_completed        boolean not null default false,
  updated_at          timestamptz not null default now(),
  constraint watch_progress_user_episode_key unique (user_id, episode_id),
  constraint watch_progress_episode_fk foreign key (episode_id, series_id)
    references public.episodes (id, series_id) on delete cascade
);
create index watch_progress_user_recent_idx on public.watch_progress (user_id, updated_at desc);
create index watch_progress_user_series_idx on public.watch_progress (user_id, series_id, updated_at desc);
create index watch_progress_episode_idx on public.watch_progress (episode_id);

create trigger watch_progress_set_updated_at
  before update on public.watch_progress
  for each row execute function public.set_updated_at();

create table public.favorites (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  series_id   uuid not null references public.series (id) on delete cascade,
  created_at  timestamptz not null default now(),
  constraint favorites_user_series_key unique (user_id, series_id)
);
create index favorites_user_recent_idx on public.favorites (user_id, created_at desc);
create index favorites_series_idx on public.favorites (series_id);

-- One row per started view (anonymous views have user_id = null).
-- Written only through record_episode_view(); feeds history and statistics.
create table public.watch_history (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid references public.profiles (id) on delete cascade,
  series_id     uuid not null,
  episode_id    uuid not null,
  watched_at    timestamptz not null default now(),
  completed_at  timestamptz,
  constraint watch_history_episode_fk foreign key (episode_id, series_id)
    references public.episodes (id, series_id) on delete cascade
);
create index watch_history_user_recent_idx on public.watch_history (user_id, watched_at desc) where user_id is not null;
create index watch_history_user_episode_idx on public.watch_history (user_id, episode_id, watched_at desc) where user_id is not null;
create index watch_history_episode_idx on public.watch_history (episode_id, watched_at desc);
create index watch_history_series_idx on public.watch_history (series_id, watched_at desc);
create index watch_history_watched_at_idx on public.watch_history (watched_at desc);

-- ---------------------------------------------------------------------------
-- Monetization groundwork (no client writes; see RLS migration)
-- ---------------------------------------------------------------------------
create table public.user_wallets (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null unique references public.profiles (id) on delete cascade,
  balance     bigint not null default 0 check (balance >= 0),
  updated_at  timestamptz not null default now()
);

create trigger user_wallets_set_updated_at
  before update on public.user_wallets
  for each row execute function public.set_updated_at();

create table public.transactions (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.profiles (id) on delete cascade,
  amount            bigint not null check (amount <> 0),
  transaction_type  public.transaction_type not null,
  description       text check (description is null or char_length(description) <= 500),
  episode_id        uuid references public.episodes (id) on delete set null,
  balance_after     bigint check (balance_after is null or balance_after >= 0),
  external_ref      text unique,
  created_at        timestamptz not null default now()
);
create index transactions_user_recent_idx on public.transactions (user_id, created_at desc);

create table public.episode_unlocks (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles (id) on delete cascade,
  episode_id      uuid not null references public.episodes (id) on delete cascade,
  method          public.unlock_method not null,
  transaction_id  uuid references public.transactions (id) on delete set null,
  created_at      timestamptz not null default now(),
  constraint episode_unlocks_user_episode_key unique (user_id, episode_id)
);
create index episode_unlocks_episode_idx on public.episode_unlocks (episode_id);

create table public.subscriptions (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references public.profiles (id) on delete cascade,
  plan                text not null,
  status              public.subscription_status not null default 'active',
  current_period_end  timestamptz not null,
  external_ref        text unique,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index subscriptions_user_active_idx on public.subscriptions (user_id, current_period_end desc) where status = 'active';

create trigger subscriptions_set_updated_at
  before update on public.subscriptions
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- New user bootstrap: profile + wallet
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  display_name text;
  avatar text;
begin
  display_name := left(coalesce(
    nullif(trim(meta ->> 'full_name'), ''),
    nullif(trim(meta ->> 'name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), '')
  ), 40);
  if display_name is not null and char_length(display_name) < 2 then
    display_name := null;
  end if;

  avatar := nullif(meta ->> 'avatar_url', '');
  if avatar is not null and avatar !~* '^https://' then
    avatar := null;
  end if;

  insert into public.profiles (id, email, username, avatar_url)
  values (new.id, new.email, display_name, avatar)
  on conflict (id) do nothing;

  insert into public.user_wallets (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep profiles.email in sync when the user changes it in Supabase Auth.
create or replace function public.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function public.handle_user_email_change();
