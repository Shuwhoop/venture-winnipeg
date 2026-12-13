-- The server (service_role) reads, saves and updates incorrect-info reports:
-- the public "report this" form inserts, the admin Reports page reads, and
-- the admin review buttons update. No earlier migration granted this, so
-- production answered "permission denied for table reports" (42501).
-- Browsers still have no extra access: this only affects service_role.

grant usage
on schema public
to service_role;

grant select, insert, update
on table public.reports
to service_role;

notify pgrst, 'reload schema';
