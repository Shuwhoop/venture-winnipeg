-- Size limits on what signed-in people can write to their own rows.
--
-- The browser talks to these tables directly (account sync, profile pages),
-- so the API's length checks can be skipped by calling Supabase by hand.
-- These limits make the database refuse oversized values itself.
--
-- NOT VALID: existing rows are left alone; only new inserts and updates are
-- checked. Limits are well above anything the app writes today:
--   display name 60 (app) / 80 (Google name)    -> 80
--   home neighbourhood 80 (app)                 -> 80
--   preference lists 30 items (app)             -> 50
--   profile preferences JSON (a few KB)         -> 32 KB
--   saved listing / visit snapshot (a few KB)   -> 64 KB
--   saved outing plan (tens of KB)              -> 512 KB
-- Safe to run more than once.

alter table public.profiles
  drop constraint if exists profiles_display_name_length_check,
  drop constraint if exists profiles_home_neighbourhood_length_check,
  drop constraint if exists profiles_preferences_size_check,
  drop constraint if exists profiles_lists_size_check;

alter table public.profiles
  add constraint profiles_display_name_length_check
    check (display_name is null or char_length(display_name) <= 80) not valid,
  add constraint profiles_home_neighbourhood_length_check
    check (home_neighbourhood is null or char_length(home_neighbourhood) <= 80) not valid,
  add constraint profiles_preferences_size_check
    check (pg_column_size(preferences) <= 32768) not valid,
  add constraint profiles_lists_size_check
    check (
      coalesce(cardinality(interests), 0) <= 50
      and coalesce(cardinality(dietary_preferences), 0) <= 50
      and coalesce(cardinality(accessibility_preferences), 0) <= 50
    ) not valid;

alter table public.user_preferences
  drop constraint if exists user_preferences_lists_size_check;

alter table public.user_preferences
  add constraint user_preferences_lists_size_check
    check (
      cardinality(interests) <= 50
      and cardinality(cuisines) <= 50
      and cardinality(dietary_needs) <= 50
      and cardinality(accessibility_needs) <= 50
      and cardinality(preferred_neighbourhoods) <= 50
      and cardinality(outing_styles) <= 50
    ) not valid;

alter table public.user_saved_listings
  drop constraint if exists user_saved_listings_snapshot_size_check;

alter table public.user_saved_listings
  add constraint user_saved_listings_snapshot_size_check
    check (pg_column_size(listing_snapshot) <= 65536) not valid;

alter table public.user_visits
  drop constraint if exists user_visits_snapshot_size_check;

alter table public.user_visits
  add constraint user_visits_snapshot_size_check
    check (pg_column_size(listing_snapshot) <= 65536) not valid;

alter table public.user_saved_outings
  drop constraint if exists user_saved_outings_snapshot_size_check;

alter table public.user_saved_outings
  add constraint user_saved_outings_snapshot_size_check
    check (pg_column_size(plan_snapshot) <= 524288) not valid;

-- Sign-up names come from sign-up metadata, which anyone can set. Trim and
-- cap them so a long name can't fail the sign-up against the limit above.
-- Same function as 20261214200000 otherwise.
create or replace function public.handle_new_venture_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (
    id,
    display_name,
    preferences
  )
  values (
    new.id,
    coalesce(
      nullif(left(btrim(new.raw_user_meta_data ->> 'display_name'), 60), ''),
      'Guest'
    ),
    '{}'::jsonb
  )
  on conflict (id) do nothing;

  insert into public.user_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  insert into public.notification_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;
