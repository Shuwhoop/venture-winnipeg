-- Keep the full-size original of every listing photo.
-- Originals live in a private bucket (only the server can read them).
-- Visitors still get the sized copy in the public listing-media bucket.

alter table public.listing_media
  add column if not exists original_storage_path text,
  add column if not exists original_width integer,
  add column if not exists original_height integer,
  add column if not exists original_bytes bigint;

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'listing-originals',
  'listing-originals',
  false,
  31457280,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
