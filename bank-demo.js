/* NexaFlow bank-link presentation demo. No real bank verification or balance API is called. */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const button = $("nxAddBankShortcut"), dialog = $("nxTopBankMobileDialog");
  const form = $("nxTopBankMobileForm"), mobile = $("nxTopBankMobile");
  if (!button || !dialog || !form || !mobile) return;
  const DB_KEY = "nexaflow:bank-demo-database:v1";
  const DEMO_BALANCE = 25000;
  let current = null;
  const money = value => "₹" + Number(value).toLocaleString("en-IN", {minimumFractionDigits:2, maximumFractionDigits:2});
  const readDb = () => { try { const value = JSON.parse(localStorage.getItem(DB_KEY) || "{}"); return value && typeof value === "object" ? value : {}; } catch (_) { return {}; } };
  const writeDb = value => { try { localStorage.setItem(DB_KEY, JSON.stringify(value)); } catch (_) { /* Keep the current in-memory demo usable. */ } };
  const close = () => dialog.close();
  const resetSteps = () => {
    $("nxBankDemoSetup").hidden = false;
    $("nxBankDemoVerified").hidden = true;
    $("nxBankDemoBalance").hidden = true;
    $("nxTopBankMobileStatus").textContent = "";
  };
  button.addEventListener("click", event => {
    event.preventDefault();
    form.reset();
    $("nxTopBankName").value = "City Union Bank";
    resetSteps();
    if (!dialog.open) dialog.showModal();
    mobile.focus();
  });
  $("nxTopBankMobileClose").addEventListener("click", close);
  $("nxTopBankMobileCancel").addEventListener("click", close);
  form.addEventListener("submit", event => {
    event.preventDefault();
    const number = mobile.value.replace(/\D/g, "");
    const bank = $("nxTopBankName").value;
    const status = $("nxTopBankMobileStatus");
    if (!/^\d{10}$/.test(number)) {
      status.textContent = "Please enter a valid 10-digit mobile number.";
      status.dataset.error = "true";
      mobile.focus();
      return;
    }
    const db = readDb();
    const key = bank + ":" + number.slice(-4);
    const existing = db[key];
    current = existing || {bank, mobileLast4:number.slice(-4), demoAccount:"NX-DEMO-"+number.slice(-4), balance:DEMO_BALANCE, createdAt:new Date().toISOString()};
    current.bank = bank;
    current.mobileLast4 = number.slice(-4);
    current.lastVerifiedAt = new Date().toISOString();
    db[key] = current;
    writeDb(db);
    $("nxBankDemoSelectedName").textContent = bank;
    $("nxBankDemoMaskedMobile").textContent = "Mobile number ending ••" + number.slice(-4);
    $("nxBankDemoSetup").hidden = true;
    $("nxBankDemoVerified").hidden = false;
    status.textContent = "Verification complete. Choose Check Balance or Exit to Main Menu.";
    status.dataset.error = "false";
  });
  $("nxBankDemoExit").addEventListener("click", () => { close(); resetSteps(); });
  $("nxBankDemoCheckBalance").addEventListener("click", () => {
    if (!current) return;
    const db = readDb();
    const key = current.bank + ":" + current.mobileLast4;
    current = db[key] || current;
    $("nxBankDemoBalanceValue").textContent = money(current.balance ?? DEMO_BALANCE);
    $("nxBankDemoAccountName").textContent = current.bank + " · " + current.demoAccount;
    $("nxBankDemoVerified").hidden = true;
    $("nxBankDemoBalance").hidden = false;
    $("nxTopBankMobileStatus").textContent = "Sample balance loaded from the local NexaFlow demo database.";
  });
  $("nxBankDemoBack").addEventListener("click", () => {
    $("nxBankDemoBalance").hidden = true;
    $("nxBankDemoVerified").hidden = false;
  });
  $("nxBankDemoDone").addEventListener("click", () => { close(); resetSteps(); });
  dialog.addEventListener("click", event => { if (event.target === dialog) close(); });
})();
