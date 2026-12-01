-- ShortDrama: Storage buckets and policies.
--   posters    public  images, <= 5 MB   (series posters)
--   thumbnails public  images, <= 5 MB   (episode thumbnails)
--   videos     private mp4/webm/mov, <= 500 MB (served via short-lived signed URLs)
-- Note: the effective upload limit is also capped by the project-wide
-- "Upload file size limit" in Supabase settings (50 MB on the Free plan).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('posters',    'posters',    true,  5242880,   array['image/jpeg', 'image/png', 'image/webp']),
  ('thumbnails', 'thumbnails', true,  5242880,   array['image/jpeg', 'image/png', 'image/webp']),
  ('videos',     'videos',     false, 524288000, array['video/mp4', 'video/webm', 'video/quicktime'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Only admins write to content buckets. Public buckets are readable through
-- their public URL without a select policy; the videos bucket has no select
-- policy for clients at all, so its objects are reachable only via signed URLs
-- created on the server after an access check.
create policy content_admin_select on storage.objects
  for select to authenticated
  using (bucket_id in ('posters', 'thumbnails', 'videos') and (select public.is_admin()));

create policy content_admin_insert on storage.objects
  for insert to authenticated
  with check (bucket_id in ('posters', 'thumbnails', 'videos') and (select public.is_admin()));

create policy content_admin_update on storage.objects
  for update to authenticated
  using (bucket_id in ('posters', 'thumbnails', 'videos') and (select public.is_admin()))
  with check (bucket_id in ('posters', 'thumbnails', 'videos') and (select public.is_admin()));

create policy content_admin_delete on storage.objects
  for delete to authenticated
  using (bucket_id in ('posters', 'thumbnails', 'videos') and (select public.is_admin()));
