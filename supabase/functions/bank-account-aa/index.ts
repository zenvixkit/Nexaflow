// NexaFlow bank connection — Setu Account Aggregator (AA).
// All Setu credentials and bank-data processing remain server-side.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": Deno.env.get("APP_ORIGIN") || "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const clean = (v: unknown, max = 180) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);
const money = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Number(n.toFixed(2)) : null;
};
function categoryFor(narration: string) {
  const s = narration.toLowerCase();
  if (/swiggy|zomato|restaurant|cafe|food|grocery|supermarket|zepto|blinkit/.test(s)) return "Food & dining";
  if (/uber|ola|rapido|fuel|petrol|diesel|metro|bus|railway|irctc|flight/.test(s)) return "Transport";
  if (/amazon|flipkart|myntra|shopping|retail/.test(s)) return "Shopping";
  if (/electricity|water bill|mobile recharge|broadband|gas bill|insurance|emi/.test(s)) return "Bills";
  if (/college|school|tuition|course|udemy|coursera|books/.test(s)) return "Education";
  if (/hospital|pharmacy|medical|doctor|clinic/.test(s)) return "Healthcare";
  if (/netflix|spotify|movie|cinema|game/.test(s)) return "Entertainment";
  return "Other";
}
function accountObjects(payload: any) {
  const fips = Array.isArray(payload?.fips) ? payload.fips : [];
  const out: any[] = [];
  for (const fip of fips) {
    for (const item of (Array.isArray(fip?.accounts) ? fip.accounts : [])) {
      const account = item?.data?.account ?? item?.data?.decryptedFI?.account ?? item?.decryptedFI?.account;
      if (!account) continue;
      out.push({ fipId: clean(fip?.fipID || fip?.fipId || "Bank", 100), item, account });
    }
  }
  // Auto-fetch notifications may use fiData[].data[].decryptedFI.
  for (const fi of (Array.isArray(payload?.fiData) ? payload.fiData : [])) {
    for (const item of (Array.isArray(fi?.data) ? fi.data : [])) {
      const account = item?.decryptedFI?.account ?? item?.data?.account;
      if (account) out.push({ fipId: clean(fi?.fipID || "Bank", 100), item, account });
    }
  }
  return out;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !anonKey || !serviceKey) return json({ error: "Supabase function environment is incomplete." }, 500);
    const authHeader = req.headers.get("Authorization") || "";
    if (!authHeader.startsWith("Bearer ")) return json({ error: "Sign in to continue." }, 401);
    const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });
    const { data: userData, error: userError } = await userClient.auth.getUser();
    if (userError || !userData?.user) return json({ error: "Your session is invalid. Please sign in again." }, 401);
    const user = userData.user;
    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

    const body = await req.json();
    const action = clean(body?.action, 40);
    const setuId = Deno.env.get("SETU_AA_CLIENT_ID");
    const setuSecret = Deno.env.get("SETU_AA_CLIENT_SECRET");
    const productId = Deno.env.get("SETU_AA_PRODUCT_INSTANCE_ID");
    const environment = (Deno.env.get("SETU_AA_ENV") || "sandbox").toLowerCase();
    const base = Deno.env.get("SETU_AA_BASE_URL") || (environment === "production" ? "https://fiu.setu.co" : "https://fiu-sandbox.setu.co");
    const ready = !!(setuId && setuSecret && productId);
    const callSetu = async (path: string, method = "GET", payload?: unknown) => {
      if (!ready) throw new Error("Bank linking is not activated yet. NexaFlow needs Setu FIU sandbox credentials and product instance ID in Supabase secrets.");
      const response = await fetch(base.replace(/\/$/, "") + path, {
        method,
        headers: {
          "Content-Type": "application/json",
          "x-client_id": setuId!,
          "x-client_secret": setuSecret!,
          "x-client-secret": setuSecret!,
          "x-product-instance-id": productId!,
        },
        ...(payload === undefined ? {} : { body: JSON.stringify(payload) }),
      });
      const text = await response.text();
      let data: any = {};
      try { data = text ? JSON.parse(text) : {}; } catch { data = { message: text.slice(0, 500) }; }
      if (!response.ok) throw new Error(clean(data?.errorMsg || data?.message || data?.error || "Setu request failed (" + response.status + ").", 300));
      return data;
    };

    if (action === "create-consent") {
      const mobile = clean(body?.mobileNumber, 15).replace(/\D/g, "");
      if (!/^\d{10}$/.test(mobile)) return json({ error: "Enter a valid 10-digit Indian mobile number registered with your bank." }, 400);
      if (!ready) return json({ configured: false, error: "Setu AA credentials are not configured in Supabase yet. No bank details have been requested." }, 503);
      const to = new Date();
      const from = new Date(to); from.setMonth(from.getMonth() - 6);
      const requestBody = {
        consentDuration: { unit: "MONTH", value: "1" },
        vua: mobile,
        dataRange: { from: from.toISOString(), to: to.toISOString() },
        context: [],
        additionalParams: { tags: ["NexaFlow", "Personal_Finance"] },
      };
      const result = await callSetu("/consents", "POST", requestBody);
      if (!result?.id || !result?.url) throw new Error("Setu did not return a consent ID and approval URL.");
      const { data: connection, error } = await admin.from("bank_account_connections").insert({
        user_id: user.id, provider: "setu_aa", consent_id: String(result.id),
        consent_url: String(result.url), consent_status: "PENDING", mobile_last4: mobile.slice(-4),
      }).select("id,consent_id,consent_url,consent_status,created_at").single();
      if (error) throw error;
      return json({ configured: true, connection, approvalUrl: result.url, status: result.status || "PENDING" });
    }

    const connectionId = clean(body?.connectionId, 80);
    const { data: connection, error: connectionError } = await admin.from("bank_account_connections")
      .select("*").eq("id", connectionId).eq("user_id", user.id).maybeSingle();
    if (connectionError) throw connectionError;
    if (!connection) return json({ error: "Bank connection not found for this account." }, 404);

    if (action === "check-consent") {
      const result = await callSetu("/consents/" + encodeURIComponent(connection.consent_id) + "?expanded=true");
      const status = clean(result?.status || "PENDING", 24).toUpperCase();
      const allowed = ["PENDING", "ACTIVE", "APPROVED", "REJECTED", "REVOKED", "EXPIRED", "FAILED"];
      const safeStatus = allowed.includes(status) ? status : "PENDING";
      await admin.from("bank_account_connections").update({ consent_status: safeStatus }).eq("id", connection.id).eq("user_id", user.id);
      return json({ status: safeStatus, accountsLinked: Array.isArray(result?.accountsLinked) ? result.accountsLinked.length : 0 });
    }

    if (action === "create-session") {
      const statusResult = await callSetu("/consents/" + encodeURIComponent(connection.consent_id) + "?expanded=true");
      const status = clean(statusResult?.status, 24).toUpperCase();
      if (!["ACTIVE", "APPROVED"].includes(status)) return json({ error: "The bank has not approved this consent yet. Complete the secure approval journey first.", consentStatus: status || "PENDING" }, 409);
      const to = new Date(), from = new Date(to); from.setMonth(from.getMonth() - 6);
      const result = await callSetu("/sessions", "POST", {
        consentId: connection.consent_id,
        dataRange: { from: from.toISOString(), to: to.toISOString() },
        format: "json",
      });
      if (!result?.id) throw new Error("Setu did not return a data session ID.");
      return json({ sessionId: result.id, status: result.status || "PENDING" });
    }

    if (action === "fetch-session") {
      const sessionId = clean(body?.sessionId, 100);
      if (!/^[a-zA-Z0-9-]{12,100}$/.test(sessionId)) return json({ error: "Invalid data session ID." }, 400);
      const result = await callSetu("/sessions/" + encodeURIComponent(sessionId));
      const sessionStatus = clean(result?.status || "PENDING", 24).toUpperCase();
      if (!["PARTIAL", "COMPLETED"].includes(sessionStatus)) return json({ status: sessionStatus, importedAccounts: 0, importedTransactions: 0 });
      const accounts = accountObjects(result);
      let importedAccounts = 0, importedTransactions = 0;
      for (const item of accounts) {
        const account = item.account;
        const providerRef = clean(item.item?.linkRefNumber || account?.linkedAccRef || item.item?.maskedAccNumber, 160);
        if (!providerRef) continue;
        const summary = account?.summary || {};
        const profileHolder = account?.profile?.holders?.holder;
        const holder = Array.isArray(profileHolder) ? profileHolder[0] : profileHolder;
        const { data: saved, error: accountError } = await admin.from("bank_accounts").upsert({
          user_id: user.id, connection_id: connection.id, provider_account_ref: providerRef,
          fip_id: item.fipId, bank_name: item.fipId,
          masked_account_number: clean(item.item?.maskedAccNumber || account?.maskedAccNumber || "••••", 32),
          account_type: clean(summary?.type || account?.type || "Bank account", 40),
          current_balance: money(summary?.currentBalance),
          currency: clean(summary?.currency || "INR", 5),
          balance_as_of: summary?.balanceDateTime || new Date().toISOString(),
          account_status: clean(summary?.status || item.item?.status || "ACTIVE", 32),
        }, { onConflict: "user_id,provider_account_ref" }).select("id").single();
        if (accountError) throw accountError;
        importedAccounts++;
        const txBlock = account?.transactions;
        const transactions = Array.isArray(txBlock?.transaction) ? txBlock.transaction : Array.isArray(txBlock) ? txBlock : [];
        const rows = transactions.flatMap((tx: any) => {
          const amount = money(tx?.amount);
          const date = tx?.transactionTimestamp || tx?.valueDate;
          const narration = clean(tx?.narration || tx?.description || "Bank transaction", 180);
          const type = String(tx?.type || "").toUpperCase() === "CREDIT" ? "income" : String(tx?.type || "").toUpperCase() === "DEBIT" ? "expense" : "";
          if (!amount || !date || !type || !Number.isFinite(new Date(date).getTime())) return [];
          const ref = clean(tx?.txnId || tx?.reference || [providerRef, date, amount, type].join("_"), 180);
          return [{
            user_id: user.id, description: narration, category: categoryFor(narration), type,
            amount, occurred_at: new Date(date).toISOString(), source_ref: "aa:" + providerRef + ":" + ref,
            source_account_id: saved.id,
          }];
        });
        if (rows.length) {
          const { data: inserted, error: txError } = await admin.from("transactions")
            .upsert(rows, { onConflict: "user_id,source_ref", ignoreDuplicates: true }).select("id");
          if (txError) throw txError;
          importedTransactions += inserted?.length || 0;
        }
      }
      await admin.from("bank_account_connections").update({
        consent_status: "ACTIVE", last_synced_at: new Date().toISOString(),
      }).eq("id", connection.id).eq("user_id", user.id);
      return json({ status: sessionStatus, importedAccounts, importedTransactions });
    }

    if (action === "revoke-consent") {
      await callSetu("/v2/consents/" + encodeURIComponent(connection.consent_id) + "/revoke", "POST");
      await admin.from("bank_account_connections").update({ consent_status: "REVOKED" }).eq("id", connection.id).eq("user_id", user.id);
      return json({ status: "REVOKED" });
    }

    return json({ error: "Unknown bank account action." }, 400);
  } catch (error) {
    return json({ error: clean(error instanceof Error ? error.message : "Bank connection failed.", 400) }, 400);
  }
});
