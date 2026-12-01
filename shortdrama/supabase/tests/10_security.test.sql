-- Security & behaviour tests for the ShortDrama schema.
-- Runs on plain PostgreSQL with 00_supabase_stubs.sql (see scripts/test-db.sh).
\set ON_ERROR_STOP on
\set QUIET on

create schema tests;
grant usage on schema tests to anon, authenticated, service_role;

create function tests.ok(cond boolean, msg text) returns void language plpgsql as $$
begin
  if cond is distinct from true then
    raise exception 'FAIL: %', msg;
  end if;
  raise notice 'ok - %', msg;
end $$;

-- Executes SQL as the current role and expects it to fail.
create function tests.throws(sql text, msg text) returns void language plpgsql as $$
begin
  begin
    execute sql;
  exception when others then
    raise notice 'ok - % (%)', msg, sqlerrm;
    return;
  end;
  raise exception 'FAIL (no error): %', msg;
end $$;

-- Returns affected row count of a DML statement.
create function tests.affected(sql text) returns bigint language plpgsql as $$
declare n bigint;
begin
  execute sql;
  get diagnostics n = row_count;
  return n;
end $$;
grant execute on all functions in schema tests to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Fixtures (as superuser)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@example.com', '{"full_name":"Admin"}'),
  ('00000000-0000-0000-0000-0000000000b1', 'alice@example.com', '{"avatar_url":"javascript:alert(1)"}'),
  ('00000000-0000-0000-0000-0000000000c1', 'bob@example.com',   '{}');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000a1';

insert into public.series (id, slug, title, is_published) values
  ('10000000-0000-0000-0000-000000000001', 'published-show', 'Published Show', true),
  ('10000000-0000-0000-0000-000000000002', 'draft-show',     'Draft Show',     false);

insert into public.series_genres (series_id, genre_id)
select '10000000-0000-0000-0000-000000000001', id from public.genres where slug = 'drama';

insert into public.episodes (id, series_id, episode_number, access_type, price, is_published) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 1, 'free',         0,  true),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 2, 'free',         0,  true),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000001', 3, 'free',         0,  true),
  ('20000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000001', 4, 'subscription', 0,  true),
  ('20000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000001', 5, 'coins',        10, true),
  ('20000000-0000-0000-0000-000000000006', '10000000-0000-0000-0000-000000000001', 6, 'locked',       0,  true),
  ('20000000-0000-0000-0000-000000000007', '10000000-0000-0000-0000-000000000001', 7, 'free',         0,  false),
  ('20000000-0000-0000-0000-000000000008', '10000000-0000-0000-0000-000000000002', 1, 'free',         0,  true);

insert into public.episode_sources (episode_id, kind, storage_path)
select id, 'storage', 'series/' || series_id || '/' || id || '.mp4' from public.episodes;

insert into public.subscriptions (user_id, plan, current_period_end)
values ('00000000-0000-0000-0000-0000000000b1', 'monthly', now() + interval '30 days');

-- ---------------------------------------------------------------------------
-- Schema-level behaviour
-- ---------------------------------------------------------------------------
select tests.ok((select count(*) = 3 from public.profiles), 'profiles created by auth trigger');
select tests.ok((select count(*) = 3 from public.user_wallets where balance = 0), 'wallets created with zero balance');
select tests.ok((select avatar_url is null from public.profiles where email = 'alice@example.com'), 'non-https avatar from metadata discarded');
select tests.ok((select username = 'Admin' from public.profiles where email = 'admin@example.com'), 'username taken from metadata');
select tests.ok((select episodes_count = 6 from public.series where slug = 'published-show'), 'episodes_count counts published episodes');
select tests.ok((select published_at is not null from public.series where slug = 'published-show'), 'published_at stamped');
select tests.ok((select count(*) = 10 from public.genres), 'genres seeded');
select tests.throws($$insert into public.episodes (series_id, episode_number, access_type, price)
  values ('10000000-0000-0000-0000-000000000001', 9, 'coins', 0)$$, 'coins episode requires price');
select tests.throws($$insert into public.episodes (series_id, episode_number)
  values ('10000000-0000-0000-0000-000000000001', 1)$$, 'duplicate episode number rejected');
select tests.throws($$insert into public.episode_sources (episode_id, kind, external_url)
  values ('20000000-0000-0000-0000-000000000007', 'external', 'http://insecure')$$, 'non-https external video rejected');

-- ---------------------------------------------------------------------------
-- Anonymous visitor
-- ---------------------------------------------------------------------------
set role anon;
select set_config('request.jwt.claim.sub', '', false);

select tests.ok((select count(*) = 1 from public.series), 'anon sees only published series');
select tests.ok((select count(*) = 6 from public.episodes), 'anon sees only published episodes of published series');
select tests.ok((select count(*) = 1 from public.series_genres), 'anon sees genres of published series only');
select tests.throws('select * from public.episode_sources', 'anon cannot read episode_sources');
select tests.throws('select * from public.profiles', 'anon cannot read profiles');
select tests.throws('select * from public.user_wallets', 'anon cannot read wallets');
select tests.throws($$insert into public.series (slug, title) values ('x', 'x')$$, 'anon cannot create series');

select tests.ok((select status = 'ok' and storage_path is not null
                   from public.get_episode_source('20000000-0000-0000-0000-000000000001')), 'anon gets source of free episode');
select tests.ok((select status = 'login_required' and storage_path is null
                   from public.get_episode_source('20000000-0000-0000-0000-000000000004')), 'anon gets login_required for paid episode');
select tests.ok((select status = 'not_found'
                   from public.get_episode_source('20000000-0000-0000-0000-000000000007')), 'unpublished episode is not_found');
select tests.ok((select status = 'not_found'
                   from public.get_episode_source('20000000-0000-0000-0000-000000000008')), 'episode of unpublished series is not_found');

select tests.ok(public.record_episode_view('20000000-0000-0000-0000-000000000001') is not null, 'anon view recorded');
select tests.throws($$select public.record_episode_view('20000000-0000-0000-0000-000000000004')$$, 'anon cannot record view of locked episode');
select tests.throws($$select public.admin_dashboard_stats()$$, 'anon cannot call admin RPC');
select tests.throws($$select * from public.get_continue_watching(5)$$, 'anon cannot call get_continue_watching');
select tests.ok((select count(*) = 0 from storage.objects), 'anon sees no storage objects');
reset role;

select tests.ok((select views_count = 1 from public.series where slug = 'published-show'), 'series views incremented');

-- ---------------------------------------------------------------------------
-- Regular user (alice, has subscription)
-- ---------------------------------------------------------------------------
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b1', false);

select tests.ok((select count(*) = 1 from public.profiles), 'user sees only own profile');
select tests.ok(not public.is_admin(), 'user is not admin');
select tests.ok(tests.affected($$update public.profiles set username = 'alice' where id = auth.uid()$$) = 1, 'user can rename self');
select tests.throws($$update public.profiles set role = 'admin' where id = auth.uid()$$, 'user cannot change own role');
select tests.throws($$update public.profiles set is_blocked = false where id = auth.uid()$$, 'user cannot change own blocked flag');
select tests.ok(tests.affected($$update public.profiles set username = 'pwned' where email = 'bob@example.com'$$) = 0, 'user cannot rename others');
select tests.throws($$update public.user_wallets set balance = 1000000$$, 'user cannot change wallet balance');
select tests.throws($$insert into public.transactions (user_id, amount, transaction_type) values (auth.uid(), 100, 'top_up')$$, 'user cannot insert transactions');
select tests.throws($$insert into public.episode_unlocks (user_id, episode_id, method) values (auth.uid(), '20000000-0000-0000-0000-000000000005', 'coins')$$, 'user cannot self-unlock episodes');
select tests.throws($$insert into public.subscriptions (user_id, plan, current_period_end) values (auth.uid(), 'x', now() + interval '1 year')$$, 'user cannot create subscriptions');
select tests.ok((select count(*) = 0 from public.episode_sources), 'user cannot read episode_sources directly');
select tests.ok(tests.affected($$update public.episodes set access_type = 'free'$$) = 0, 'user cannot change episode access');
select tests.ok(tests.affected($$delete from public.series$$) = 0, 'user cannot delete series');

select tests.ok((select status from public.get_episode_source('20000000-0000-0000-0000-000000000004')) = 'ok', 'subscriber can open subscription episode');
select tests.ok((select status from public.get_episode_source('20000000-0000-0000-0000-000000000005')) = 'locked', 'coins episode locked without unlock');
select tests.ok((select status from public.get_episode_source('20000000-0000-0000-0000-000000000006')) = 'locked', 'locked episode stays locked');
select tests.ok((select count(*) = 6 from public.series_episode_access('10000000-0000-0000-0000-000000000001')), 'series_episode_access lists published episodes');

select tests.ok(tests.affected($$insert into public.watch_progress (user_id, series_id, episode_id, position_seconds, completion_percent)
  values (auth.uid(), '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002', 42.5, 50)$$) = 1, 'user saves own progress');
select tests.ok(tests.affected($$insert into public.watch_progress (user_id, series_id, episode_id, position_seconds, completion_percent)
  values (auth.uid(), '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002', 60, 80)
  on conflict (user_id, episode_id) do update set position_seconds = excluded.position_seconds,
    completion_percent = excluded.completion_percent$$) = 1, 'progress upsert works');
select tests.throws($$insert into public.watch_progress (user_id, series_id, episode_id)
  values ('00000000-0000-0000-0000-0000000000c1', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001')$$, 'user cannot write progress for others');
select tests.throws($$insert into public.watch_progress (user_id, series_id, episode_id)
  values (auth.uid(), '10000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001')$$, 'progress episode must belong to series');
select tests.throws($$insert into public.watch_progress (user_id, series_id, episode_id)
  values (auth.uid(), '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000007')$$, 'no progress on unpublished episodes');
select tests.ok((select count(*) = 1 and max(episode_number) = 2 from public.get_continue_watching(10)), 'continue watching returns latest episode');

select tests.ok(tests.affected($$insert into public.favorites (user_id, series_id) values (auth.uid(), '10000000-0000-0000-0000-000000000001')$$) = 1, 'user adds favorite');
select tests.throws($$insert into public.favorites (user_id, series_id) values (auth.uid(), '10000000-0000-0000-0000-000000000002')$$, 'cannot favorite unpublished series');
select tests.throws($$insert into public.favorites (user_id, series_id) values (auth.uid(), '10000000-0000-0000-0000-000000000001')$$, 'duplicate favorite rejected');

select tests.throws($$insert into public.watch_history (user_id, series_id, episode_id)
  values (auth.uid(), '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001')$$, 'user cannot write history directly');
select tests.ok(public.record_episode_view('20000000-0000-0000-0000-000000000003')
              = public.record_episode_view('20000000-0000-0000-0000-000000000003'), 'repeat views within 30 min are merged');
select public.complete_episode_view((select id from public.watch_history where user_id = auth.uid() limit 1));
select tests.ok((select count(*) = 1 from public.watch_history where completed_at is not null), 'user completes own view');
select tests.ok((select count(*) = 1 from public.watch_history), 'user sees only own history');

select tests.throws($$select public.admin_dashboard_stats()$$, 'user cannot read admin stats');
select tests.throws($$select public.admin_set_user_role(auth.uid(), 'admin')$$, 'user cannot promote self via RPC');
select tests.throws($$select * from public.admin_list_users()$$, 'user cannot list users');
select tests.throws($$insert into storage.objects (bucket_id, name) values ('videos', 'evil.mp4')$$, 'user cannot upload to storage');
reset role;

-- ---------------------------------------------------------------------------
-- Admin
-- ---------------------------------------------------------------------------
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', false);

select tests.ok(public.is_admin(), 'admin detected');
select tests.ok((select count(*) = 2 from public.series), 'admin sees unpublished series');
select tests.ok((select count(*) = 8 from public.episode_sources), 'admin reads episode sources');
select tests.ok(tests.affected($$insert into public.series (slug, title) values ('new-show', 'New Show')$$) = 1, 'admin creates series');
select tests.ok((select status from public.get_episode_source('20000000-0000-0000-0000-000000000006')) = 'ok', 'admin can preview locked episode');

select public.admin_reorder_episodes('10000000-0000-0000-0000-000000000001', array[
  '20000000-0000-0000-0000-000000000007', '20000000-0000-0000-0000-000000000006',
  '20000000-0000-0000-0000-000000000005', '20000000-0000-0000-0000-000000000004',
  '20000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000002',
  '20000000-0000-0000-0000-000000000001']::uuid[]);
select tests.ok((select episode_number = 7 from public.episodes where id = '20000000-0000-0000-0000-000000000001'), 'admin reorders episodes');
select tests.throws($$select public.admin_reorder_episodes('10000000-0000-0000-0000-000000000001',
  array['20000000-0000-0000-0000-000000000008']::uuid[])$$, 'reorder rejects foreign episode list');

select tests.ok((select (public.admin_dashboard_stats() ->> 'views_total')::int = 2), 'admin stats count views');
select tests.ok((select count(*) = 3 and max(total_count) = 3 from public.admin_list_users()), 'admin lists users');
select tests.ok((select episodes_watched = 1 from public.admin_list_users('alice')), 'admin sees watched episodes count');
select tests.throws($$select public.admin_set_user_blocked(auth.uid(), true)$$, 'admin cannot block self');
select public.admin_set_user_blocked('00000000-0000-0000-0000-0000000000c1', true);
select tests.ok(tests.affected($$insert into storage.objects (bucket_id, name) values ('videos', 'ok.mp4')$$) = 1, 'admin uploads to storage');
reset role;

-- ---------------------------------------------------------------------------
-- Blocked user (bob)
-- ---------------------------------------------------------------------------
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000c1', false);
select tests.throws($$insert into public.favorites (user_id, series_id) values (auth.uid(), '10000000-0000-0000-0000-000000000001')$$, 'blocked user cannot add favorites');
select tests.ok((select status from public.get_episode_source('20000000-0000-0000-0000-000000000004')) = 'locked', 'blocked user gets no paid access');
select tests.ok(tests.affected($$update public.profiles set username = 'bobby' where id = auth.uid()$$) = 0, 'blocked user cannot edit profile');
select tests.ok((select count(*) = 0 from storage.objects), 'regular user sees no storage objects');
reset role;

-- ---------------------------------------------------------------------------
-- Server (service_role) may grant unlocks
-- ---------------------------------------------------------------------------
set role service_role;
insert into public.episode_unlocks (user_id, episode_id, method)
values ('00000000-0000-0000-0000-0000000000b1', '20000000-0000-0000-0000-000000000005', 'admin_grant');
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b1', false);
select tests.ok((select status from public.get_episode_source('20000000-0000-0000-0000-000000000005')) = 'ok', 'unlocked episode becomes available');
reset role;

\echo 'All database tests passed'
