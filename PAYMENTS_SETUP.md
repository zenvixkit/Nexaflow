# NexaFlow payment activation

## What the code now supports
- **Send to a UPI ID:** creates a UPI payment intent and QR for the payer's UPI app. The payer verifies the payee and authorizes the transfer in that app. Generic personal UPI intent results are not independently verifiable by NexaFlow.
- **Receive personally:** creates a static UPI QR for the supplied VPA. It does not provide automatic payment confirmation or reconciliation.
- **Merchant collection:** creates a Razorpay Payment Link from an authenticated session. The customer completes payment on Razorpay-hosted checkout. A signed Razorpay webhook updates the payment record.

## Required activation (not safe to commit to GitHub)
The repository code is ready for provider configuration, but live payments remain disabled until the account owner completes Razorpay merchant onboarding and configures these Supabase Edge Function secrets:
- RAZORPAY_KEY_ID
- RAZORPAY_KEY_SECRET
- RAZORPAY_WEBHOOK_SECRET
- SUPABASE_SERVICE_ROLE_KEY (server-side only; never expose in browser code)

Supabase provides SUPABASE_URL and SUPABASE_ANON_KEY to Edge Functions in the legacy environment.

## Deployment requirements
1. Apply `supabase/migrations/20261221000100_payments.sql` to the Supabase project.
2. Deploy `create-razorpay-payment-link` with JWT verification enabled.
3. Deploy `razorpay-webhook` with platform JWT verification disabled. The function verifies Razorpay's HMAC signature itself.
4. In Razorpay Dashboard, configure webhook URL:
   `https://kofsvbivhxwqgojnprqf.supabase.co/functions/v1/razorpay-webhook`
   Subscribe to `payment_link.paid`, `payment.captured`, and `payment.failed`. Use the same webhook secret as the Supabase secret.
5. Run test-mode payments and verify webhook updates before enabling live mode.

## Settlement and compliance boundaries
- Razorpay Payment Links settle to the merchant account connected to the Razorpay API keys. This implementation does not route customer funds to arbitrary NexaFlow users.
- A platform that collects money for third-party sellers or provides unrestricted P2P transfers needs separate provider approval and applicable bank/regulatory arrangements.
- Never collect UPI PINs, OTPs, CVVs, card PINs or banking passwords inside NexaFlow.
- Do not mark a payment paid based on a browser redirect. The signed webhook/provider status is the authoritative source.
