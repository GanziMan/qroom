-- StayLabel — 0003_storage.sql
-- All buckets are private. Uploads go through signed upload URLs created on the server;
-- reads go through the server (service role) or short-lived signed URLs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('uploads', 'uploads', false, 20971520, array['image/jpeg','image/png','image/webp','image/heic']),
  ('renders', 'renders', false, 10485760, array['image/webp','image/png']),
  ('exports', 'exports', false, 20971520, array['application/pdf'])
on conflict (id) do nothing;

-- Hosts may read their own uploads (for the review screen thumbnails); everything else is service role only.
create policy "own uploads read" on storage.objects for select to authenticated
  using (bucket_id = 'uploads' and (storage.foldername(name))[1] = auth.uid()::text);
