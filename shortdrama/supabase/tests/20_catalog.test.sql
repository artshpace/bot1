-- Catalog RPC tests. Runs after 10_security.test.sql in the same database.
\set ON_ERROR_STOP on

set role anon;
select set_config('request.jwt.claim.sub', '', false);
select tests.ok((select count(*) = 1 from public.get_trending_series_ids(30, 10)), 'trending returns viewed published series');
select tests.ok((select series_id = '10000000-0000-0000-0000-000000000001' and recent_views = 2
                   from public.get_trending_series_ids()), 'trending counts recent views');
select tests.ok((select count(*) = 0 from public.get_trending_series_ids(30, 10) t
                  join public.series s on s.id = t.series_id where not s.is_published), 'trending hides unpublished series');
reset role;

update public.series set is_published = false where slug = 'published-show';
set role anon;
select tests.ok((select count(*) = 0 from public.get_trending_series_ids()), 'trending drops series after unpublish');
reset role;
update public.series set is_published = true where slug = 'published-show';

\echo 'Catalog tests passed'
