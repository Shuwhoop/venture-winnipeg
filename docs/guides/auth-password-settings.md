# Supabase password settings (production)

Only Venture admins sign in with a password (`/admin/login`). Everyone else
uses Google. The admin reset page asks for 12+ characters, but that check runs
in the browser only: Supabase itself enforces whatever the production project
is set to, which defaults to just 6 characters. These settings live in the
Supabase dashboard, not in code. (`supabase/config.toml` only affects a local
Supabase and now mirrors the values below.)

## Check in Supabase (Authentication → Sign In / Providers → Email)

| Setting | Set to | Why |
| --- | --- | --- |
| Minimum password length | **12** | Matches the admin reset page; stops short passwords set through Supabase directly. |
| Password requirements | No required characters (or letters + digits) | Length matters more than symbols. |
| Secure password change | **On** | Changing a password needs a recent sign-in, so a stolen old session can't change it. |
| Confirm email | **On** | Already on the audit #2 list; stops someone signing up with an admin's address. |
| Prevent use of leaked passwords | On **if your plan includes it** | Blocks passwords known from data breaches. Don't upgrade just for this. |

Also check **Authentication → Rate Limits** is at its defaults or lower.

## After changing

Existing passwords keep working; the new rules apply the next time a password
is set. If an admin password is shorter than 12 characters, reset it through
`/admin/forgot-password`.
