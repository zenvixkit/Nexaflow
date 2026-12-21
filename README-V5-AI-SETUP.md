# NEXAFLOW — Supabase-connected finance app

NEXAFLOW is a premium charcoal-and-gold personal finance web app. This repository now includes:
- Email/password sign-up, sign-in and sign-out using Supabase Auth.
- Per-user PostgreSQL tables for transactions, budgets and savings goals.
- Row Level Security (RLS) policies restricting each user's records to their own account.
- New-account starter budget categories and a starter savings goal.
- Transaction creation saved to the signed-in user's Supabase database.
- Existing dashboard calculations and AI Money Lab tools.
- Optional secure AI assistant Edge Function (requires a server-side OpenAI key).

## Important limitations
NEXAFLOW does not connect to bank accounts, fetch live credit-card offers, or import transactions automatically. Users enter transactions themselves. Expense prediction and budget planning are transparent calculations, not a trained machine-learning model. The optional AI assistant is separate and requires its Edge Function deployment. This is a hackathon MVP, not a regulated banking product.

## 1. Configure the Supabase project
1. Create/open your project at https://supabase.com/dashboard.
2. In **Project Settings → API**, copy the Project URL and the publishable key (or legacy anon key).
3. In **Authentication → Providers**, enable Email.
4. In **Authentication → URL Configuration**, add your local URL (for example `http://127.0.0.1:5500`) and your deployed app URL to the allowed redirect URLs.
5. In **Authentication → Email**, decide whether email confirmation is required. If enabled, users must confirm their email before signing in.

## 2. Configure the browser client
In the repository root (the same folder as `index.html`), create a file named `config.js`:

```js
window.FINOVA_CONFIG = {
  supabaseUrl: "https://YOUR_PROJECT_REF.supabase.co",
  supabaseAnonKey: "YOUR_PUBLISHABLE_OR_ANON_KEY"
};
```

Use only the publishable/anon key in this browser file. Never put a service-role key or OpenAI API key in it. `config.js` is ignored by Git and should not be committed.

## 3. Create the database tables and security policies
1. Open Supabase **SQL Editor**.
2. Open `supabase/schema.sql` from this repository.
3. Copy the complete SQL into the SQL Editor and click **Run**.
4. Confirm the three tables exist: `transactions`, `budgets`, `savings_goals`.

The SQL enables RLS and scopes access by `auth.uid() = user_id). It also creates starter budgets and a starter goal when a new account is created. Run it once per Supabase project.

## 4. Run NEXAFLOW locally
1. Open the repository root in VS Code — not the old `NEXAFLOW_V3_Prototype` subfolder.
2. Start Live Server from the root `index.html`.
3. Open the local site, create an account, and sign in.
4. Add a transaction. It should appear in the dashboard and be stored in Supabase.
5. Sign out and sign in again to confirm the record remains.

If email confirmation is enabled, confirm the email before signing in. If you see a database setup error, check that `supabase/schema.sql` ran successfully and that the Project URL/key in root `config.js` are correct.

## 5. Optional live AI assistant
The AI function is at `supabase/functions/finova-ai/index.ts`. It requires an OpenAI API key stored as a Supabase Edge Function secret, never in browser code. From the repository root, after installing the Supabase CLI and linking your project:

```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase secrets set OPENAI_API_KEY=YOUR_OPENAI_API_KEY
supabase functions deploy finova-ai
```

Keep JWT verification enabled. The function requires a signed-in user.

## Security notes
- Never share passwords, OTPs, card numbers, CVV, bank credentials or secret API keys.
- The browser publishable/anon key is designed to be public; RLS is what protects user data.
- Do not expose the Supabase service-role key or OpenAI key in frontend files.
- Before real-world use, add account recovery, stronger validation, audit logging, backups, privacy terms and security testing.
