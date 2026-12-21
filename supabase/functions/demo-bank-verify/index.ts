// NexaFlow fictional bank-record verification. Demo data only; no bank network is contacted.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": Deno.env.get("APP_ORIGIN") || "https://zenvixkit.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const clean = (value: unknown, max = 120) =>
  String(value ?? "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const anon = Deno.env.get("SUPABASE_ANON_KEY");
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !anon || !service) return json({ error: "Demo verification service is not configured." }, 503);
    const authorization = req.headers.get("Authorization") || "";
    if (!authorization.startsWith("Bearer ")) return json({ error: "Sign in to verify demo details." }, 401);
    const userClient = createClient(url, anon, { global: { headers: { Authorization: authorization } } });
    const { data: authData, error: authError } = await userClient.auth.getUser();
    if (authError || !authData.user) return json({ error: "Your session is invalid. Please sign in again." }, 401);

    const body = await req.json();
    const bankName = clean(body?.bankName, 120);
    const accountHolderName = clean(body?.accountHolderName, 120).replace(/\s+/g, " ");
    const accountNumber = clean(body?.accountNumber, 24).replace(/\s+/g, "");
    const mobileNumber = clean(body?.mobileNumber, 15).replace(/\D/g, "");
    if (!bankName || !accountHolderName || !/^\d{8,20}$/.test(accountNumber) || !/^\d{10}$/.test(mobileNumber)) {
      return json({ status: "not_found", message: "Details Not Found" });
    }

    const admin = createClient(url, service, { auth: { persistSession: false } });
    const { data: record, error } = await admin.from("demo_bank_accounts")
      .select("bank_name, account_holder_name, account_number, mobile_number, demo_balance_paise")
      .eq("bank_name", bankName)
      .eq("account_holder_name", accountHolderName)
      .eq("account_number", accountNumber)
      .eq("mobile_number", mobileNumber)
      .eq("is_active", true)
      .maybeSingle();
    if (error) throw error;
    if (!record) return json({ status: "not_found", message: "Details Not Found" });

    return json({
      status: "verified",
      message: "Verification Successful",
      bankName: record.bank_name,
      accountHolderName: record.account_holder_name,
      maskedAccountNumber: "••••" + record.account_number.slice(-4),
      demoBalancePaise: record.demo_balance_paise,
      demoOnly: true,
    });
  } catch (error) {
    console.error("NexaFlow demo bank verification failed:", error instanceof Error ? error.message : "Unknown error");
    return json({ error: "Unable to verify demo details right now. Please try again." }, 500);
  }
});
