# NexaFlow bank account connection setup

NexaFlow now contains a consent-based Setu Account Aggregator integration and a bank-statement import route. It does not collect bank passwords, UPI PINs, card PINs or OTPs.

## What is in the repository

- `supabase/migrations/20261221000200_bank_account_connections.sql` creates private bank-consent and account tables and idempotent source references for imported bank transactions.
- `supabase/functions/bank-account-aa/index.ts` handles consent creation/status, data-session creation/fetch and consent revocation. Provider credentials stay in Supabase Edge Function secrets.
- `bank-accounts.js` provides the account hub, live-balance display, consent actions and statement-import shortcut.
- The existing UPI statement importer continues to parse a user's chosen statement locally and preview it before saving.

## One-time deployment configuration

The GitHub workflow `.github/workflows/supabase-bank-deploy.yml` can deploy the migration and Edge Function. It runs only when the repository Actions variable `ENABLE_SUPABASE_DEPLOY` is set to `true`.

Add these GitHub Actions repository secrets:

- `SUPABASE_ACCESS_TOKEN`
- `SUPABASE_DB_PASSWORD`

Then set the repository Actions variable:

- `ENABLE_SUPABASE_DEPLOY=true`

To activate the Setu AA provider flow, first create an FIU product in Setu Bridge, complete the required onboarding and obtain the credentials for that environment. Then add:

- `SETU_AA_CLIENT_ID`
- `SETU_AA_CLIENT_SECRET`
- `SETU_AA_PRODUCT_INSTANCE_ID`
- `SETU_AA_ENV` (use `sandbox` while testing; `production` only after approval)
- Optional `SETU_AA_BASE_URL`
- Optional `APP_ORIGIN` (the deployed NexaFlow origin)

The workflow copies provider credentials into Supabase secrets. Never put these values in `config.js`, browser JavaScript, HTML or a public repository file.

## Provider onboarding and testing

Setu's Account Aggregator docs require an FIU product configured in Bridge, a consent request reviewed by the customer, and an approved consent before a data session can be created. Sandbox FIP data is mock data; production access requires the provider's go-live process and approval. The AA flow requests deposit summary and transaction data only; users must approve the request in the provider's secure consent journey.

References:
- https://docs.setu.co/data/account-aggregator/quickstart
- https://docs.setu.co/data/account-aggregator/api-integration/consent-flow
- https://docs.setu.co/data/account-aggregator/api-integration/data-apis

## Important limitations

- Live balance values are displayed only when a bank's consented response contains a balance and timestamp.
- Imported statement data is historical statement data, not a live balance.
- A statement import does not create a bank connection or prove current funds.
- No payment transfer is initiated by this bank-data feature.
