-- Featured outings: a hand-picked, fixed list of stops shown for a set of
-- dates ("This week's featured outing"), optionally paid for by a partner.
-- Only the server (service role) reads or writes these; the public page will
-- read them through the server later. Outings are hidden (archived), never
-- deleted.

begin;

create table if not exists public.featured_outings (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 3 and 120),
  description text check (char_length(description) <= 600),
  -- Set when a partner paid for the spot; the public card must then say
  -- "Sponsored by ...".
  sponsor_name text check (char_length(sponsor_name) <= 120),
  starts_on date not null,
  ends_on date not null,
  status text not null default 'draft'
    check (status in ('draft', 'published', 'archived')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint featured_outings_dates_check check (ends_on >= starts_on)
);

create index if not exists featured_outings_live_idx
  on public.featured_outings (status, starts_on, ends_on);

create table if not exists public.featured_outing_stops (
  id uuid primary key default gen_random_uuid(),
  featured_outing_id uuid not null
    references public.featured_outings(id) on delete cascade,
  sort_order integer not null check (sort_order >= 0),
  event_id uuid references public.events(id) on delete restrict,
  place_id uuid references public.places(id) on delete restrict,
  note text check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  constraint featured_outing_stops_one_listing_check check (
    (event_id is null) <> (place_id is null)
  ),
  constraint featured_outing_stops_order_key
    unique (featured_outing_id, sort_order)
);

alter table public.featured_outings enable row level security;
alter table public.featured_outing_stops enable row level security;

revoke all on table public.featured_outings from anon, authenticated;
revoke all on table public.featured_outing_stops from anon, authenticated;

grant all on table public.featured_outings to service_role;
grant all on table public.featured_outing_stops to service_role;

drop trigger if exists featured_outings_set_updated_at
  on public.featured_outings;

create trigger featured_outings_set_updated_at
before update on public.featured_outings
for each row execute function public.set_updated_at();

-- Saves an outing and its stops in one go, so a failed save never leaves an
-- outing with half its stops. p_id null creates a new outing.
-- p_stops: [{"type": "event" | "place", "id": "<uuid>", "note": "..."}]
create or replace function public.save_featured_outing(
  p_id uuid,
  p_title text,
  p_description text,
  p_sponsor_name text,
  p_starts_on date,
  p_ends_on date,
  p_status text,
  p_stops jsonb,
  p_admin_id uuid
)
returns uuid
language plpgsql
set search_path = public
as $$
declare
  v_id uuid;
  v_stop jsonb;
  v_index integer := 0;
begin
  if p_id is null then
    insert into public.featured_outings (
      title, description, sponsor_name, starts_on, ends_on, status, created_by
    )
    values (
      p_title, p_description, p_sponsor_name, p_starts_on, p_ends_on,
      p_status, p_admin_id
    )
    returning id into v_id;
  else
    update public.featured_outings
    set title = p_title,
        description = p_description,
        sponsor_name = p_sponsor_name,
        starts_on = p_starts_on,
        ends_on = p_ends_on,
        status = p_status
    where id = p_id
    returning id into v_id;

    if v_id is null then
      raise exception 'featured outing not found' using errcode = 'P0002';
    end if;

    delete from public.featured_outing_stops
    where featured_outing_id = v_id;
  end if;

  for v_stop in select * from jsonb_array_elements(coalesce(p_stops, '[]'::jsonb))
  loop
    insert into public.featured_outing_stops (
      featured_outing_id, sort_order, event_id, place_id, note
    )
    values (
      v_id,
      v_index,
      case when v_stop->>'type' = 'event' then (v_stop->>'id')::uuid end,
      case when v_stop->>'type' = 'place' then (v_stop->>'id')::uuid end,
      nullif(v_stop->>'note', '')
    );
    v_index := v_index + 1;
  end loop;

  return v_id;
end;
$$;

revoke all on function public.save_featured_outing(
  uuid, text, text, text, date, date, text, jsonb, uuid
) from public, anon, authenticated;
grant execute on function public.save_featured_outing(
  uuid, text, text, text, date, date, text, jsonb, uuid
) to service_role;

commit;

notify pgrst, 'reload schema';
