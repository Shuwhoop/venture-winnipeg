-- get_shared_outing returns a shared outing's builder answers and full plan,
-- including a group plan's members, votes and shared vibes (dietary and
-- accessibility needs). Visitors could call it straight from the browser with
-- the public key. Only the server (shared outing page, admin key) needs it.

revoke execute
on function public.get_shared_outing(text)
from public, anon, authenticated;

grant execute
on function public.get_shared_outing(text)
to service_role;

notify pgrst, 'reload schema';
