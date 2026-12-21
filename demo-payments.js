/* NexaFlow event demo ledger. Isolated from real payment records and bank services. */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const root = $("nxDemoPayments");
  if (!root) return;

  const STORAGE_KEY = "nexaflow:event-demo-ledger:v1";
  const STARTING_BALANCE = 10000;
  const money = value => "₹" + Number(value || 0).toLocaleString("en-IN", {minimumFractionDigits:2, maximumFractionDigits:2});
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const makeId = () => "NXD-" + Date.now().toString(36).toUpperCase() + "-" + Math.random().toString(36).slice(2,7).toUpperCase();

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (saved && Number.isFinite(Number(saved.balance)) && Array.isArray(saved.transactions)) {
        return {balance: Number(saved.balance), transactions: saved.transactions};
      }
    } catch (error) { console.warn("NexaFlow demo ledger could not be read:", error); }
    return {balance: STARTING_BALANCE, transactions: []};
  }
  let ledger = load();
  let lastReceipt = null;

  function persist() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(ledger)); }
    catch (error) { setStatus("This browser could not save the demo ledger. Check available local storage.", true); }
  }
  function setStatus(message, isError = false) {
    const status = $("nxDemoStatus");
    status.textContent = message;
    status.dataset.error = String(isError);
  }
  function render() {
    $("nxDemoBalance").textContent = money(ledger.balance);
    $("nxDemoCount").textContent = String(ledger.transactions.length);
    const list = $("nxDemoHistory");
    list.replaceChildren();
    if (!ledger.transactions.length) {
      const empty = document.createElement("p");
      empty.className = "nx-demo-empty";
      empty.textContent = "No demo payments yet. Make a test transaction to see it here.";
      list.append(empty);
    } else {
      ledger.transactions.forEach(tx => {
        const row = document.createElement("article");
        row.className = "nx-demo-row";
        const detail = document.createElement("div");
        const title = document.createElement("strong");
        title.textContent = tx.payee;
        const meta = document.createElement("span");
        meta.textContent = tx.reference + " · " + new Date(tx.createdAt).toLocaleString("en-IN");
        detail.append(title, meta);
        const right = document.createElement("div");
        right.className = "nx-demo-row-right";
        const amount = document.createElement("strong");
        amount.textContent = (tx.outcome === "success" ? "−" : "") + money(tx.amount);
        const state = document.createElement("span");
        state.className = "nx-demo-state " + tx.outcome;
        state.textContent = tx.outcome === "success" ? "Demo success" : "Demo failed";
        right.append(amount, state);
        const receipt = document.createElement("button");
        receipt.type = "button";
        receipt.className = "nx-demo-receipt-link";
        receipt.textContent = "Receipt";
        receipt.addEventListener("click", () => showReceipt(tx));
        row.append(detail, right, receipt);
        list.append(row);
      });
    }
  }
  function showReceipt(tx) {
    lastReceipt = tx;
    $("nxDemoReceiptBody").innerHTML =
      '<div class="nx-demo-receipt-status ' + (tx.outcome === "success" ? "success" : "failed") + '">' +
      (tx.outcome === "success" ? "DEMO PAYMENT SUCCESSFUL" : "DEMO PAYMENT FAILED") + '</div>' +
      '<div class="nx-demo-receipt-amount">' + money(tx.amount) + '</div>' +
      '<div class="nx-demo-receipt-line"><span>Paid to</span><strong>' + escapeHtml(tx.payee) + '</strong></div>' +
      '<div class="nx-demo-receipt-line"><span>Reference</span><strong>' + escapeHtml(tx.reference) + '</strong></div>' +
      '<div class="nx-demo-receipt-line"><span>Category</span><strong>' + escapeHtml(tx.category) + '</strong></div>' +
      '<div class="nx-demo-receipt-line"><span>Note</span><strong>' + escapeHtml(tx.note || "—") + '</strong></div>' +
      '<div class="nx-demo-receipt-line"><span>Date</span><strong>' + escapeHtml(new Date(tx.createdAt).toLocaleString("en-IN")) + '</strong></div>' +
      '<p class="nx-demo-receipt-disclaimer">SIMULATION ONLY · No bank, UPI network or real money was involved.</p>';
    const dialog = $("nxDemoReceiptDialog");
    if (typeof dialog.showModal === "function") dialog.showModal(); else dialog.setAttribute("open", "");
  }
  function simulate(outcome) {
    const payee = $("nxDemoPayee").value.trim();
    const amount = Number($("nxDemoAmount").value);
    const category = $("nxDemoCategory").value;
    const note = $("nxDemoNote").value.trim().slice(0, 70);
    if (payee.length < 2 || payee.length > 60) { setStatus("Enter a recipient name between 2 and 60 characters.", true); $("nxDemoPayee").focus(); return; }
    if (!Number.isFinite(amount) || amount < 1 || amount > 100000) { setStatus("Enter a demo amount between ₹1 and ₹1,00,000.", true); $("nxDemoAmount").focus(); return; }
    if (outcome === "success" && amount > ledger.balance) { setStatus("Insufficient demo balance. Reset the demo wallet or try a smaller amount.", true); return; }

    const tx = {
      id: makeId(),
      reference: makeId(),
      payee,
      amount: Math.round(amount * 100) / 100,
      category,
      note,
      outcome,
      createdAt: new Date().toISOString()
    };
    if (outcome === "success") ledger.balance = Math.round((ledger.balance - tx.amount) * 100) / 100;
    ledger.transactions.unshift(tx);
    ledger.transactions = ledger.transactions.slice(0, 100);
    persist();
    render();
    setStatus(outcome === "success"
      ? "Demo payment completed. The test balance has been reduced. No real money moved."
      : "Demo payment marked as failed. The test balance was not changed. No real money moved.");
    $("nxDemoPayForm").reset();
    showReceipt(tx);
  }

  $("nxDemoPayForm").addEventListener("submit", event => event.preventDefault());
  $("nxDemoSuccess").addEventListener("click", () => simulate("success"));
  $("nxDemoFailure").addEventListener("click", () => simulate("failed"));
  $("nxDemoReset").addEventListener("click", () => {
    if (!window.confirm("Reset the NexaFlow demo wallet to ₹10,000 and clear its demo transaction history? This does not affect real accounts.")) return;
    ledger = {balance: STARTING_BALANCE, transactions: []};
    persist();
    render();
    setStatus("Demo wallet reset to ₹10,000. Demo history cleared.");
  });
  $("nxDemoReceiptClose").addEventListener("click", () => $("nxDemoReceiptDialog").close());
  $("nxDemoPrint").addEventListener("click", () => window.print());
  $("nxDemoReceiptDialog").addEventListener("click", event => {
    if (event.target === $("nxDemoReceiptDialog")) $("nxDemoReceiptDialog").close();
  });
  render();
})();