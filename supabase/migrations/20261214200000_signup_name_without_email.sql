-- New accounts with no name given were named after the first part of their
-- email ("kofi.mensah@..." -> "kofi.mensah"), which other people could then
-- see (e.g. in a group). Now they start as "Guest" until they pick a name.
-- Same function as before otherwise. Existing profiles are not changed.
-- Safe to run more than once.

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
      nullif(new.raw_user_meta_data ->> 'display_name', ''),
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

