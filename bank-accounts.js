/* NexaFlow Bank Accounts — consent-based Setu AA + existing statement importer. */
(() => {
  const $ = id => document.getElementById(id);
  const hub = $("bank-accounts");
  if (!hub) return;
  const statusEl = $("nxBankStatus");
  const listEl = $("nxBankList");
  const money = n => "₹" + Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const say = (message, error = false) => { statusEl.textContent = message; statusEl.dataset.error = error ? "true" : "false"; };
  const client = () => window.finovaSupabase;
  const invoke = async payload => {
    if (!client()) throw new Error("NexaFlow database is not connected. Please sign in again.");
    const { data, error } = await client().functions.invoke("bank-account-aa", { body: payload });
    if (error) {
      let message = error.message || "Bank service request failed.";
      try { const body = await error.context?.json?.(); if (body?.error) message = body.error; } catch (_) {}
      throw new Error(message);
    }
    if (data?.error) throw new Error(data.error);
    return data;
  };
  let connections = [], accounts = [];
  const createConsentDialog = () => {
    if ($("nxBankConsentDialog")) return $("nxBankConsentDialog");
    const dialog = document.createElement("dialog");
    dialog.id = "nxBankConsentDialog";
    dialog.className = "nx-bank-dialog";
    dialog.innerHTML = `
      <form id="nxBankConsentForm">
        <div class="nx-bank-dialog-head"><div><span class="eyebrow">SECURE BANK CONNECTION</span><h2>Link a bank account</h2><p>Continue through Setu's Account Aggregator approval screen.</p></div><button type="button" class="dialog-close" id="nxBankConsentClose" aria-label="Close">×</button></div>
        <label class="field-label" for="nxBankMobile">Mobile number registered with your bank</label>
        <input class="form-field" id="nxBankMobile" type="tel" inputmode="numeric" autocomplete="tel-national" maxlength="10" pattern="[0-9]{10}" placeholder="10-digit mobile number" required>
        <div class="nx-bank-consent-note"><strong>What you are authorising</strong><p>NexaFlow will request up to six months of deposit-account summary and transaction information for personal finance categorisation. You review and approve the request on the Account Aggregator's secure screen. You can revoke consent later.</p></div>
        <label class="nx-bank-check"><input id="nxBankConsentCheck" type="checkbox" required><span>I understand the data request and want to continue to the Account Aggregator consent screen.</span></label>
        <p class="nx-bank-dialog-warning">Never enter your bank password, UPI PIN, card PIN or OTP into NexaFlow.</p>
        <div class="nx-bank-dialog-actions"><button type="button" class="subtle-button" id="nxBankConsentCancel">Cancel</button><button type="submit" class="primary-button" id="nxBankConsentSubmit">Continue securely ↗</button></div>
        <div id="nxBankConsentStatus" class="nx-bank-status" role="status" aria-live="polite"></div>
      </form>`;
    document.body.append(dialog);
    $("nxBankConsentClose").addEventListener("click", () => dialog.close());
    $("nxBankConsentCancel").addEventListener("click", () => dialog.close());
    $("nxBankConsentForm").addEventListener("submit", startConsent);
    return dialog;
  };
  async function startConsent(event) {
    event.preventDefault();
    const button = $("nxBankConsentSubmit"), mobile = $("nxBankMobile").value.replace(/\D/g, "");
    if (!/^\d{10}$/.test(mobile) || !$("nxBankConsentCheck").checked) return;
    button.disabled = true;
    const approvalWindow = window.open("about:blank", "_blank");
    if (approvalWindow) approvalWindow.opener = null;
    $("nxBankConsentStatus").textContent = "Creating a secure consent request…";
    try {
      const result = await invoke({ action: "create-consent", mobileNumber: mobile });
      if (!result.approvalUrl) throw new Error("The provider did not return a consent approval link.");
      $("nxBankConsentDialog").close();
      say("Consent request created. Complete the approval journey in the secure Account Aggregator page.");
      if (approvalWindow) approvalWindow.location.href = result.approvalUrl;
      else {
        const link = document.createElement("a"); link.href = result.approvalUrl; link.target = "_blank"; link.rel = "noopener noreferrer"; link.textContent = "Open secure bank approval";
        statusEl.append(" ", link);
      }
      await loadConnections();
    } catch (error) {
      if (approvalWindow && !approvalWindow.closed) approvalWindow.close();
      const raw = String(error?.message || "");
      const unavailable = /Failed to send a request to the Edge Function|FunctionsFetchError|Failed to fetch|NetworkError|Load failed/i.test(raw);
      const message = unavailable
        ? "NexaFlow's secure bank-link service is not reachable yet. The bank connection cannot start until the bank-account Edge Function is deployed to Supabase. You can still import a bank statement below; no bank account has been linked and no balance has been fetched."
        : (raw || "Could not start bank linking.");
      $("nxBankConsentStatus").textContent = message;
      $("nxBankConsentStatus").dataset.error = "true";
      const fallback = document.createElement("button");
      fallback.type = "button";
      fallback.className = "subtle-button";
      fallback.textContent = "Import a bank statement instead";
      fallback.addEventListener("click", () => {
        $("nxBankConsentDialog").close();
        $("upi-tracker").scrollIntoView({ behavior: "smooth", block: "start" });
        $("upiCsvFile")?.click();
      });
      $("nxBankConsentStatus").append(document.createElement("br"), fallback);
    } finally { button.disabled = false; }
  }
  const render = () => {
    const total = accounts.reduce((sum, a) => sum + (Number(a.current_balance) || 0), 0);
    const hasBalance = accounts.some(a => a.current_balance !== null && a.current_balance !== undefined);
    $("nxBankTotal").textContent = hasBalance ? money(total) : "₹—";
    $("nxBankTotalMeta").textContent = hasBalance ? "Sum of the latest bank-reported balances shown below." : "Live balances appear after an approved bank-data fetch.";
    $("nxBankCount").textContent = String(accounts.length);
    const dates = accounts.map(a => a.balance_as_of || a.updated_at).filter(Boolean).sort();
    $("nxBankUpdated").textContent = dates.length ? new Date(dates[dates.length - 1]).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "—";
    if (!connections.length && !accounts.length) {
      listEl.innerHTML = '<div class="nx-bank-empty"><span>▣</span><strong>No bank accounts linked yet</strong><p>Link a bank using Account Aggregator consent, or import a statement below.</p></div>';
      return;
    }
    const accountMarkup = accounts.map(a => `
      <article class="nx-bank-account">
        <div class="nx-bank-account-icon">▣</div>
        <div class="nx-bank-account-info"><strong>${esc(a.bank_name || "Bank account")}</strong><span>${esc(a.account_type || "Deposit account")} · ${esc(a.masked_account_number || "Account details protected")}</span><small>${a.balance_as_of ? "Balance as of " + esc(new Date(a.balance_as_of).toLocaleString("en-IN")) : "Balance timestamp unavailable"}</small></div>
        <div class="nx-bank-account-balance"><strong>${a.current_balance == null ? "Not available" : money(a.current_balance)}</strong><span>${esc(a.account_status || "Connected")}</span></div>
      </article>`).join("");
    const connectionMarkup = connections.map(c => {
      const state = String(c.consent_status || "PENDING").toUpperCase();
      const label = state === "ACTIVE" || state === "APPROVED" ? "Consent approved" : state === "PENDING" ? "Approval pending" : state.charAt(0) + state.slice(1).toLowerCase();
      const controls = state === "PENDING" ? `<button class="subtle-button nx-bank-action" data-bank-action="check" data-id="${esc(c.id)}">Check approval</button>`
        : (state === "ACTIVE" || state === "APPROVED") ? `<button class="subtle-button nx-bank-action" data-bank-action="sync" data-id="${esc(c.id)}">Sync balance &amp; transactions</button><button class="subtle-button nx-bank-action" data-bank-action="revoke" data-id="${esc(c.id)}">Revoke access</button>` : "";
      return `<article class="nx-bank-connection"><div><strong>Account Aggregator connection</strong><span>${label} · mobile ending ${esc(c.mobile_last4 || "—")}</span></div><div class="nx-bank-row-actions">${controls}</div></article>`;
    }).join("");
    listEl.innerHTML = accountMarkup + connectionMarkup;
  };
  async function loadConnections() {
    if (!client() || !window.FINOVA_USER_ID) return;
    const [c, a] = await Promise.all([
      client().from("bank_account_connections").select("id,consent_id,consent_url,consent_status,mobile_last4,created_at,last_synced_at").order("created_at", { ascending: false }),
      client().from("bank_accounts").select("id,connection_id,bank_name,masked_account_number,account_type,current_balance,currency,balance_as_of,account_status,updated_at").order("created_at", { ascending: false })
    ]);
    if (c.error) throw c.error;
    if (a.error) throw a.error;
    connections = c.data || []; accounts = a.data || []; render();
  }
  async function checkConsent(id) {
    say("Checking consent status with the Account Aggregator…");
    const result = await invoke({ action: "check-consent", connectionId: id });
    say("Consent status: " + result.status + ".");
    await loadConnections();
    if (result.status === "ACTIVE" || result.status === "APPROVED") say("Consent approved. You can now sync bank balances and transactions.");
    else if (result.status === "PENDING") say("Approval is still pending. Complete the consent steps in the Account Aggregator page, then check again.");
  }
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  async function syncAccount(id) {
    say("Starting a consented bank-data fetch…");
    const session = await invoke({ action: "create-session", connectionId: id });
    let result = { status: session.status || "PENDING", importedAccounts: 0, importedTransactions: 0 };
    for (let attempt = 0; attempt < 6; attempt++) {
      await wait(2500);
      result = await invoke({ action: "fetch-session", connectionId: id, sessionId: session.sessionId });
      if (["PARTIAL", "COMPLETED", "FAILED", "EXPIRED"].includes(String(result.status).toUpperCase())) break;
      say("Your bank is preparing the data securely… checking again (" + (attempt + 1) + "/6).");
    }
    if (result.importedAccounts > 0) {
      await window.FINOVA_DB?.refreshAccountData?.();
      say("Bank sync complete: " + result.importedAccounts + " account(s) updated and " + result.importedTransactions + " new transaction(s) categorised.");
    } else if (["PARTIAL", "COMPLETED"].includes(String(result.status).toUpperCase())) {
      say("Bank data was fetched. No new account or transaction rows were returned in this update.");
    } else {
      say("Bank data is still processing (" + result.status + "). Try Sync again in a little while.");
    }
    await loadConnections();
  }
  async function revoke(id) {
    if (!window.confirm("Revoke NexaFlow's Account Aggregator consent for this connection? Future bank-data fetches will stop.")) return;
    say("Revoking consent…");
    await invoke({ action: "revoke-consent", connectionId: id });
    say("Consent revoked. NexaFlow will no longer fetch data using this connection.");
    await loadConnections();
  }
  listEl.addEventListener("click", async event => {
    const button = event.target.closest("[data-bank-action]");
    if (!button || button.disabled) return;
    const action = button.dataset.bankAction, id = button.dataset.id;
    button.disabled = true;
    try {
      if (action === "check") await checkConsent(id);
      if (action === "sync") await syncAccount(id);
      if (action === "revoke") await revoke(id);
    } catch (error) { say(error.message || "Bank account action failed.", true); }
    finally { button.disabled = false; }
  });
  const openBankLinkDialog = () => {
    const dialog = createConsentDialog();
    if (!dialog.open) dialog.showModal();
    $("nxBankMobile")?.focus();
  };
  $("nxBankLink").addEventListener("click", openBankLinkDialog);
  $("nxAddBankShortcut")?.addEventListener("click", openBankLinkDialog);
  $("nxBankImport").addEventListener("click", () => {
    $("upi-tracker").scrollIntoView({ behavior: "smooth", block: "start" });
    $("upiCsvFile")?.click();
    say("Choose a statement file. NexaFlow will parse it locally and show a preview before importing.");
  });
  $("nxBankRefresh").addEventListener("click", async () => {
    $("nxBankRefresh").disabled = true;
    try { await loadConnections(); say("Bank account list refreshed. Use Sync on an approved connection to request fresh balances."); }
    catch (error) { say(error.message || "Could not refresh bank accounts.", true); }
    finally { $("nxBankRefresh").disabled = false; }
  });
  document.addEventListener("finova:account-ready", () => loadConnections().catch(error => say(error.message || "Could not load bank accounts.", true)));
  document.addEventListener("DOMContentLoaded", () => {
    if (window.FINOVA_USER_ID) loadConnections().catch(error => say(error.message || "Could not load bank accounts.", true));
  });
  if (window.FINOVA_USER_ID) loadConnections().catch(error => say(error.message || "Could not load bank accounts.", true));
})();