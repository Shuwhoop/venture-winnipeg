-- PostGIS keeps its map-projection table (spatial_ref_sys) in the public
-- schema, where Supabase's anon and authenticated roles could write to it.
-- Changing a row (for example SRID 4326) would break every distance and map
-- query. Visitors only ever need to read it, so take away the write rights.
--
-- Safe to run more than once. If this database role is not allowed to change
-- the grants, it prints a notice instead of failing.

do $$
begin
  revoke insert, update, delete, truncate, references, trigger
    on table public.spatial_ref_sys
    from anon, authenticated;
  grant select on table public.spatial_ref_sys to anon, authenticated;
  raise notice 'spatial_ref_sys is now read-only for anon and authenticated.';
exception
  when insufficient_privilege then
    raise notice 'Could not change spatial_ref_sys grants (%). Nothing was changed.', sqlerrm;
end
$$;

-- Check: should list only SELECT for anon and authenticated.
select grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name = 'spatial_ref_sys'
  and grantee in ('anon', 'authenticated')
order by grantee, privilege_type;
