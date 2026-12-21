// FINOVA secure AI finance assistant — deploy as a Supabase Edge Function.
// Required Supabase secrets: OPENAI_API_KEY. Supabase provides SUPABASE_URL and
// SUPABASE_ANON_KEY automatically to Edge Functions.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace(/^Bearer\s+/i, "");
    if (!token) return json({ error: "Please sign in to FINOVA before using the AI assistant." }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const supabase = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) return json({ error: "Your session is invalid or expired. Please sign in again." }, 401);

    const body = await req.json();
    const messages = Array.isArray(body.messages) ? body.messages.slice(-12) : [];
    const context = typeof body.context === "object" && body.context ? body.context : {};
    if (!messages.length || messages.some((m: any) =>
      !m || !["user", "assistant"].includes(m.role) || typeof m.content !== "string" || m.content.length > 2000
    )) return json({ error: "Please send a valid message (maximum 2,000 characters)." }, 400);

    const apiKey = Deno.env.get("OPENAI_API_KEY");
    if (!apiKey) return json({ error: "AI service is not configured yet. Add OPENAI_API_KEY to Supabase Edge Function secrets." }, 503);

    const instructions = `You are FINOVA, a careful personal-finance education assistant for users in India. Use INR (₹) unless asked otherwise. Help with expense tracking, budgeting, savings habits, credit-card fee/reward comparisons, bank-product comparisons, and shopping within a budget. Use the supplied user-provided summary only; do not claim bank-account access or live offers. Never invent current interest rates, card benefits, eligibility, merchant promotions, or expiry dates. If live verified data is absent, say so and explain what official terms to check. Explain trade-offs and calculations. Do not guarantee investment returns or tell users to buy/sell a security. Do not request or accept card numbers, CVV, PIN, OTP, passwords, or full account numbers; remind users not to share them. Give general educational information, not regulated financial, tax, or legal advice. Be concise, practical, and transparent about uncertainty.`;
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        instructions,
        input: [
          { role: "user", content: "My FINOVA dashboard summary (user-entered/demo data; may be incomplete): " + JSON.stringify(context).slice(0, 5000) },
          ...messages.map((m: any) => ({ role: m.role, content: m.content }))
        ],
        max_output_tokens: 700,
      }),
    });
    const result = await response.json();
    if (!response.ok) return json({ error: result?.error?.message || "The AI provider could not complete the request." }, 502);
    const answer = (result.output || []).flatMap((item: any) => item.content || [])
      .filter((part: any) => part.type === "output_text").map((part: any) => part.text).join("\n").trim();
    if (!answer) return json({ error: "The AI assistant returned an empty response. Please try again." }, 502);
    return json({ answer });
  } catch (_error) {
    return json({ error: "Something went wrong. Please try again in a moment." }, 500);
  }
});
