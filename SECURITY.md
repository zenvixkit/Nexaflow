# FINOVA security notes

## Current application safeguards
- Supabase Auth identifies the signed-in user.
- Row-level security policies scope transactions, budgets, savings goals and categories to `auth.uid() = user_id`.
- Browser database operations use the Supabase client query builder; do not build SQL strings from user input.
- Transaction writes validate description, category, type and numeric amount before sending data to Supabase.
- Statement uploads are parsed in the browser, with a 10 MB size cap, an extension allowlist and a 100-page PDF cap. Import remains an explicit user action.
- User-controlled category and savings-goal text is HTML-escaped before insertion into the finance insights markup.

## Required deployment and database work
1. Run `supabase/security-hardening.sql` in the Supabase SQL Editor for the production project.
2. Verify all four tables report `rowsecurity = true` in the SQL output.
3. Confirm no `service_role`, database password, access token or private key exists in `config.js`, browser JavaScript, Git history or GitHub Actions logs.
4. Enable GitHub secret scanning and push protection where available.
5. Keep Supabase Auth email verification and sensible password/rate limits enabled in the Supabase dashboard.
6. Review Supabase Auth, database and API logs for suspicious activity.

## Important architecture limits
FINOVA is hosted as a static GitHub Pages app. Static hosting does not provide server-side request filtering, WAF rules, secure HTTP response headers or private server secrets. A production deployment should move sensitive operations behind a trusted backend/edge function and use a host that supports security headers and WAF controls.
The Supabase anon/publishable key is designed to be public; it is not a secret. Security must come from Auth, RLS and least-privilege database grants. Never put the Supabase service-role key in client code.

## Incident response
If a password, token or key is exposed: revoke/rotate it immediately, review access logs, check for unexpected database changes, and never paste the replacement secret into chat or source control.
