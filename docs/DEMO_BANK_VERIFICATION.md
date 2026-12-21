# NexaFlow fictional bank verification demo

This dataset is synthetic and is only for demonstrating the NexaFlow bank-details matching flow. It is not issued by any bank and must never be used for real payments or identity checks.

## Seed records

The migration `supabase/migrations/20261221000300_demo_bank_accounts.sql` inserts these sample records:

| Bank | Account holder | Dummy account number | Dummy mobile |
|---|---|---:|---:|
| City Union Bank | Demo Customer One | 900100200300 | 9000000001 |
| State Bank of India | Demo Customer Two | 900100200301 | 9000000002 |
| HDFC Bank | Demo Customer Three | 900100200302 | 9000000003 |
| ICICI Bank | Demo Customer Four | 900100200303 | 9000000004 |
| Axis Bank | Demo Customer Five | 900100200304 | 9000000005 |

All four fields (bank, holder name, account number and mobile number) must match one record exactly (apart from harmless whitespace in the account number and holder name).

- Match: **Verification Successful**
- No match: **Details Not Found**

## Backend and privacy

The browser calls the authenticated `demo-bank-verify` Supabase Edge Function. The function checks the record server-side using the service role. The table has RLS enabled and no read permissions for anonymous or authenticated browser clients. The function returns only the matched bank, holder name, masked account number and fictional demo balance; it never returns the raw account or mobile number.

The function requires an authenticated NexaFlow session and the database migration must be applied before the endpoint can work. These records and balances are fictional. This is not bank verification, Account Aggregator access, KYC or UPI connectivity.
