/* NexaFlow bank demo: verifies fictional records through an authenticated Supabase Edge Function. */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const button = $("nxAddBankShortcut"), dialog = $("nxTopBankMobileDialog");
  const form = $("nxTopBankMobileForm");
  if (!button || !dialog || !form) return;

  let current = null;
  const money = paise => "₹" + (Number(paise || 0) / 100).toLocaleString("en-IN", {minimumFractionDigits:2, maximumFractionDigits:2});
  const status = $("nxTopBankMobileStatus");
  const say = (message, error = false) => {
    status.textContent = message;
    status.dataset.error = String(error);
  };
  const client = () => window.finovaSupabase;
  const reset = () => {
    $("nxBankDemoSetup").hidden = false;
    $("nxBankDemoVerified").hidden = true;
    $("nxBankDemoBalance").hidden = true;
    current = null;
    say("Demo database verification only. No real bank is contacted.");
  };
  const close = () => dialog.close();

  button.addEventListener("click", event => {
    event.preventDefault();
    form.reset();
    $("nxTopBankName").value = "City Union Bank";
    reset();
    if (!dialog.open) dialog.showModal();
    $("nxTopBankHolder").focus();
  });
  $("nxTopBankMobileClose").addEventListener("click", close);
  $("nxTopBankMobileCancel").addEventListener("click", close);

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const supabase = client();
    if (!supabase) {
      say("The NexaFlow database is not connected. Please try again after the backend is configured.", true);
      return;
    }
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData?.session) {
      say("Please sign in to verify demo bank details.", true);
      return;
    }
    const payload = {
      bankName: $("nxTopBankName").value,
      accountHolderName: $("nxTopBankHolder").value.trim(),
      accountNumber: $("nxTopBankAccount").value.replace(/\s+/g, ""),
      mobileNumber: $("nxTopBankMobile").value.replace(/\D/g, "")
    };
    if (!payload.accountHolderName || !/^\d{8,20}$/.test(payload.accountNumber) || !/^\d{10}$/.test(payload.mobileNumber)) {
      say("Enter the account holder name, an 8–20 digit dummy account number and a 10-digit dummy mobile number.", true);
      return;
    }
    const submit = $("nxTopBankMobileContinue");
    submit.disabled = true;
    submit.textContent = "Checking demo database…";
    say("Checking the submitted details against NexaFlow's fictional bank records…");
    try {
      const { data, error } = await supabase.functions.invoke("demo-bank-verify", { body: payload });
      if (error) {
        let message = error.message || "Demo verification service is unavailable.";
        try { const detail = await error.context?.json?.(); if (detail?.error) message = detail.error; } catch (_) {}
        throw new Error(message);
      }
      if (data?.status !== "verified") {
        current = null;
        $("nxBankDemoSetup").hidden = false;
        $("nxBankDemoVerified").hidden = true;
        $("nxBankDemoBalance").hidden = true;
        say("Details Not Found. Check the bank, account-holder name, dummy account number and dummy mobile number.", true);
        return;
      }
      current = data;
      $("nxBankDemoResultTitle").textContent = "Verification Successful";
      $("nxBankDemoResultDetail").textContent = "All submitted details matched a fictional NexaFlow demo database record.";
      $("nxBankDemoSelectedName").textContent = data.bankName;
      $("nxBankDemoMaskedMobile").textContent = "Mobile number ending ••" + payload.mobileNumber.slice(-4);
      $("nxBankDemoMaskedAccount").textContent = "Demo account ending ••" + String(data.maskedAccountNumber || "").slice(-4);
      $("nxBankDemoSetup").hidden = true;
      $("nxBankDemoVerified").hidden = false;
      say("Verification Successful. Matching fictional demo record found.");
    } catch (error) {
      say(error?.message || "Unable to verify demo details. Please try again.", true);
    } finally {
      submit.disabled = false;
      submit.textContent = "Verify & Continue";
    }
  });

  $("nxBankDemoExit").addEventListener("click", () => { close(); reset(); });
  $("nxBankDemoCheckBalance").addEventListener("click", () => {
    if (!current) return;
    $("nxBankDemoBalanceValue").textContent = money(current.demoBalancePaise);
    $("nxBankDemoAccountName").textContent = current.bankName + " · " + current.maskedAccountNumber;
    $("nxBankDemoVerified").hidden = true;
    $("nxBankDemoBalance").hidden = false;
    say("Sample balance loaded from the matching fictional database record.");
  });
  $("nxBankDemoBack").addEventListener("click", () => {
    $("nxBankDemoBalance").hidden = true;
    $("nxBankDemoVerified").hidden = false;
  });
  $("nxBankDemoDone").addEventListener("click", () => { close(); reset(); });
  dialog.addEventListener("click", event => { if (event.target === dialog) close(); });
})();
