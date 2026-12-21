# NEXAFLOW AI setup

NEXAFLOW chat now calls an authenticated Supabase Edge Function and Google's Gemini API first, with an optional on-device compatibility fallback. The Gemini key is never placed in browser JavaScript or committed to this repository.

## 1. Create a Gemini API key

1. Open Google AI Studio: https://aistudio.google.com/app/apikey
2. Create an API key for a project with Gemini API access.
3. Keep the key private. Do not paste it into GitHub, chat messages, or frontend files.

The Edge Function defaults to `gemini-2.5-flash`. Model availability and request quotas are controlled by Google and can change. You can optionally set a `GEMINI_MODEL` secret to another model available to your API project.

## 2. Add the key to Supabase

In the NEXAFLOW Supabase project dashboard:

1. Open **Edge Functions → Secrets**.
2. Add a secret named `GEMINI_API_KEY` with your Google AI Studio key as its value.
3. Save it. Do not use the reserved `SUPABASE_` prefix.

## 3. Deploy the Edge Function from Windows

Open PowerShell in a local clone of the NEXAFLOW repository and run:

```powershell
npx supabase login
npx supabase link --project-ref kofsvbivhxwqgojnprqf
npx supabase functions deploy finova-chat
```

The function requires a valid signed-in Supabase user JWT. It uses that user's own RLS-scoped access for account queries and does not use a service-role key.

## 4. Test NEXAFLOW AI

1. Wait for GitHub Pages to deploy, then refresh NEXAFLOW with **Ctrl + Shift + R**.
2. Sign in and open **Ask NEXAFLOW AI**.
3. Ask a general question, such as "Explain compound interest in simple terms."
4. To ask about your personal transactions, budgets or savings, first enable **Personalise with my NEXAFLOW data**. This setting is off by default.
5. Try "How much did I earn and spend this month?"

## Privacy notes

- With personalisation off, the Edge Function does not query or send your account's financial records to Gemini. Your chat message and recent conversation turns are still sent to Gemini when the secure cloud assistant is used.
- When enabled, a limited summary (monthly totals, category totals, budget limits and usage, savings-goal progress, and up to eight recent transaction descriptions) is sent with your prompt to Google Gemini.
- The opt-in notice explains that Google's free-tier terms may allow submitted content to be used to improve Google products. Review Google's current terms before enabling it for sensitive financial information.
- Requests use `store: false`, which disables stored interaction history but does not override Google's free-tier data-use terms. If the cloud function is unavailable, the browser attempts an on-device model and then the built-in finance compatibility assistant.
- Your NEXAFLOW chat transcript remains in this browser's local storage and is not synced between devices.
- Never share passwords, OTPs, card PINs, CVVs or full card details with an AI assistant.
