-- Avatar storage policies. Runs after the previous test files (same fixtures).
\set ON_ERROR_STOP on

set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b1', false);
select tests.ok(tests.affected($$insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-0000-0000-0000000000b1/a.webp')$$) = 1, 'user uploads avatar into own folder');
select tests.throws($$insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-0000-0000-0000000000c1/a.webp')$$, 'user cannot upload into another folder');
select tests.throws($$insert into storage.objects (bucket_id, name) values ('avatars', 'a.webp')$$, 'user cannot upload to bucket root');
select tests.ok(tests.affected($$delete from storage.objects where bucket_id = 'avatars'$$) = 1, 'user deletes only own avatar');
select tests.ok(tests.affected($$update public.profiles set avatar_url = 'https://cdn.example/a.webp' where id = auth.uid()$$) = 1, 'user sets avatar url');
select tests.throws($$update public.profiles set avatar_url = 'javascript:alert(1)' where id = auth.uid()$$, 'non-http avatar url rejected');
reset role;

-- blocked user (bob) cannot upload
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000c1', false);
select tests.throws($$insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-0000-0000-0000000000c1/a.webp')$$, 'blocked user cannot upload avatar');
reset role;

\echo 'Avatar tests passed'
