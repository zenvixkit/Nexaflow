# NEXAFLOW — Product roadmap and release gates

**Vision:** A trustworthy personal-finance workspace that helps people understand spending, build budgets and savings habits, and get useful AI-assisted explanations.

**Current release target:** V1.0 — production-ready personal-finance beta. This is a product roadmap, not a claim that the current site is production-ready.

## Product principles
- Privacy and security before growth.
- Be transparent about manual/demo data and what is not connected to banks.
- Never request or store UPI PINs, OTPs, CVVs, card PINs or banking passwords.
- Never claim a payment succeeded based only on a browser redirect or user click.
- Make core finance features usable on mobile, tablet and desktop.
- Keep AI outputs educational, explain uncertainty, and avoid guaranteed investment claims.

## Workstreams and acceptance criteria

### 1. Core experience
- [ ] Verify sign-up, sign-in, sign-out, password recovery and session expiry.
- [ ] Verify transaction create, edit, delete, filtering and totals.
- [ ] Verify budget and savings-goal CRUD and calculations.
- [ ] Verify profile editing and avatar persistence.
- [ ] Verify day/night theme on every page, persisted after reload.
- [ ] Test responsive layouts and keyboard/screen-reader basics.

### 2. Data and security
- [ ] Confirm production Supabase schema and migrations are applied.
- [ ] Verify RLS is enabled and tested for every user-owned table.
- [ ] Verify one user cannot read or modify another user's records.
- [ ] Confirm browser config contains only the Supabase publishable/anon key.
- [ ] Confirm service-role, AI-provider and payment secrets exist only in Supabase Edge Function secrets.
- [ ] Add rate limits, audit/monitoring and backup/restore procedures.
- [ ] Publish privacy policy, terms, data deletion and support contact.

### 3. AI assistant
- [ ] Verify the deployed Edge Function and provider secret configuration.
- [ ] Test authenticated access, invalid sessions, provider errors and usage limits.
- [ ] Ensure AI receives only the minimum user-approved context.
- [ ] Test prompt-injection resistance using untrusted transaction descriptions.
- [ ] Clearly label generated content as educational, not professional financial advice.

### 4. Payments
- [ ] Keep personal UPI intent/QR flows clearly labelled as user-authorised and not independently verified.
- [ ] Complete merchant-provider onboarding before enabling live collection.
- [ ] Apply the payments migration and deploy the payment Edge Functions.
- [ ] Verify webhook signatures, idempotency, failed payments and reconciliation in test mode.
- [ ] Do not enable live payments until provider and legal/compliance requirements are reviewed.

### 5. Quality and release
- [ ] Run automated JavaScript syntax and repository integrity checks on every push and pull request.
- [ ] Add automated unit/integration tests for calculations, validation, auth and payment state transitions.
- [ ] Run accessibility, mobile, browser and security testing.
- [ ] Resolve all critical/high findings before beta.
- [ ] Complete a monitored beta with 100 consenting test users before a wider launch.

## Current baseline (repository inspection)
- Core static web app, Supabase client/auth code, SQL schema/RLS scripts, AI Edge Functions, payment Edge Functions and GitHub Pages deployment workflow are present in the repository.
- GitHub Pages hosting is a static frontend host; it does not itself deploy Supabase Edge Functions or apply database migrations.
- The repository contains no established automated test suite yet. The new CI workflow initially checks JavaScript syntax and required files; this is not a substitute for browser, database or security tests.
- Live Supabase configuration, deployed function versions, secrets, RLS behaviour and payment-provider onboarding must be verified in the service dashboards. Repository presence alone does not prove these are configured.

## Milestones
1. **V1.0 readiness:** core workflows, security, responsive UI and automated checks pass.
2. **Private beta:** invite a small group, collect consent-based feedback and fix defects.
3. **Public launch:** publish policies/support details, monitoring and recovery procedures.
4. **Growth:** validate premium features with users before introducing paid plans.
