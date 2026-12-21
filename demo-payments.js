/* NexaFlow multi-user P2P demo ledger. Isolated from real payment and bank services. */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const root = $("nxDemoPayments");
  if (!root) return;

  const STORAGE_KEY = "nexaflow:p2p-demo-ledger:v2";
  const USERS = {
    meera: {name:"Meera Sharma", handle:"meera@nx-demo", startingBalance:1000000},
    arjun: {name:"Arjun Kumar", handle:"arjun@nx-demo", startingBalance:500000},
    priya: {name:"Priya Nair", handle:"priya@nx-demo", startingBalance:250000}
  };
  const money = paise => "₹" + (Number(paise || 0) / 100).toLocaleString("en-IN", {minimumFractionDigits:2, maximumFractionDigits:2});
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const makeId = prefix => prefix + "-" + Date.now().toString(36).toUpperCase() + "-" + Math.random().toString(36).slice(2,7).toUpperCase();
  const defaultBalances = () => Object.fromEntries(Object.entries(USERS).map(([id,user]) => [id,user.startingBalance]));

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (saved && saved.version === 2 && saved.balances && Array.isArray(saved.transactions)) {
        const balances = defaultBalances();
        Object.keys(USERS).forEach(id => {
          const value = Number(saved.balances[id]);
          if (Number.isSafeInteger(value) && value >= 0) balances[id] = value;
        });
        const transactions = saved.transactions.filter(tx =>
          tx && typeof tx.id === "string" &&
          USERS[tx.senderId] && USERS[tx.recipientId] &&
          tx.senderId !== tx.recipientId &&
          Number.isSafeInteger(tx.amountPaise) && tx.amountPaise > 0 &&
          (tx.outcome === "success" || tx.outcome === "failed") &&
          typeof tx.createdAt === "string"
        ).slice(0,200);
        return {version:2,balances,transactions};
      }
    } catch (error) {
      console.warn("NexaFlow P2P demo ledger could not be read:", error);
    }
    return {version:2,balances:defaultBalances(),transactions:[]};
  }

  let ledger = load();
  let activeUser = "meera";

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(ledger));
      return true;
    } catch (error) {
      setStatus("This browser could not save the demo transfer. Check available local storage.", true);
      return false;
    }
  }

  function setStatus(message, isError = false) {
    const status = $("nxDemoStatus");
    status.textContent = message;
    status.dataset.error = String(isError);
  }

  function updateRecipients() {
    const select = $("nxDemoPayee");
    const previous = select.value;
    select.replaceChildren();
    Object.entries(USERS).forEach(([id,user]) => {
      if (id === activeUser) return;
      const option = document.createElement("option");
      option.value = id;
      option.textContent = user.name + " · " + user.handle;
      select.append(option);
    });
    if (previous && previous !== activeUser && USERS[previous]) select.value = previous;
  }

  function render() {
    $("nxDemoBalance").textContent = money(ledger.balances[activeUser]);
    const ownTransactions = ledger.transactions.filter(tx => tx.senderId === activeUser || tx.recipientId === activeUser);
    $("nxDemoCount").textContent = String(ownTransactions.length);
    const list = $("nxDemoHistory");
    list.replaceChildren();
    if (!ownTransactions.length) {
      const empty = document.createElement("p");
      empty.className = "nx-demo-empty";
      empty.textContent = "No demo transfers for " + USERS[activeUser].name + " yet.";
      list.append(empty);
      return;
    }
    ownTransactions.forEach(tx => {
      const outgoing = tx.senderId === activeUser;
      const counterparty = USERS[outgoing ? tx.recipientId : tx.senderId];
      const row = document.createElement("article");
      row.className = "nx-demo-row";
      const detail = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = (outgoing ? "Sent to " : "Received from ") + counterparty.name;
      const meta = document.createElement("span");
      meta.textContent = tx.reference + " · " + new Date(tx.createdAt).toLocaleString("en-IN");
      detail.append(title,meta);
      const right = document.createElement("div");
      right.className = "nx-demo-row-right";
      const amount = document.createElement("strong");
      amount.textContent = (tx.outcome === "success" ? (outgoing ? "−" : "+") : "") + money(tx.amountPaise);
      const state = document.createElement("span");
      state.className = "nx-demo-state " + tx.outcome;
      state.textContent = tx.outcome === "success" ? "Demo success" : "Demo failed";
      right.append(amount,state);
      const receipt = document.createElement("button");
      receipt.type = "button";
      receipt.className = "nx-demo-receipt-link";
      receipt.textContent = "Receipt";
      receipt.addEventListener("click",() => showReceipt(tx));
      row.append(detail,right,receipt);
      list.append(row);
    });
  }

  function showReceipt(tx) {
    const sender = USERS[tx.senderId];
    const recipient = USERS[tx.recipientId];
    $("nxDemoReceiptBody").innerHTML =
      '<div class="nx-demo-receipt-status ' + (tx.outcome === "success" ? "success" : "failed") + '">' +
      (tx.outcome === "success" ? "DEMO TRANSFER SUCCESSFUL" : "DEMO TRANSFER FAILED") + '</div>' +
      '<div class="nx-demo-receipt-amount">' + money(tx.amountPaise) + '</div>' +
      '<div class="nx-demo-receipt-line"><span>From</span><strong>' + escapeHtml(sender.name) + ' · ' + escapeHtml(sender.handle) + '</strong></div>' +
      '<div class="nx-demo-receipt-line"><span>To</span><strong>' + escapeHtml(recipient.name) + ' · ' + escapeHtml(recipient.handle) + '</strong></div>' +
      '<div class="nx-demo-receipt-line"><span>Reference</span><strong>' + escapeHtml(tx.reference) + '</strong></div>' +
      '<div class="nx-demo-receipt-line"><span>Category</span><strong>' + escapeHtml(tx.category) + '</strong></div>' +
      '<div class="nx-demo-receipt-line"><span>Note</span><strong>' + escapeHtml(tx.note || "—") + '</strong></div>' +
      '<div class="nx-demo-receipt-line"><span>Date</span><strong>' + escapeHtml(new Date(tx.createdAt).toLocaleString("en-IN")) + '</strong></div>' +
      '<p class="nx-demo-receipt-disclaimer">SIMULATION ONLY · Sample users and balances. No bank, UPI network or real money was involved.</p>';
    const dialog = $("nxDemoReceiptDialog");
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open","");
  }

  function simulate(outcome) {
    const recipientId = $("nxDemoPayee").value;
    const amount = Number($("nxDemoAmount").value);
    const amountPaise = Math.round(amount * 100);
    const category = $("nxDemoCategory").value;
    const note = $("nxDemoNote").value.trim().slice(0,70);
    if (!USERS[recipientId] || recipientId === activeUser) {
      setStatus("Choose a different NexaFlow demo user as the recipient.",true);
      $("nxDemoPayee").focus();
      return;
    }
    if (!Number.isFinite(amount) || !Number.isSafeInteger(amountPaise) || amountPaise < 100 || amountPaise > 10000000) {
      setStatus("Enter a demo amount between ₹1 and ₹1,00,000.",true);
      $("nxDemoAmount").focus();
      return;
    }
    if (outcome === "success" && amountPaise > ledger.balances[activeUser]) {
      setStatus("Insufficient demo balance for " + USERS[activeUser].name + ". Switch accounts or try a smaller amount.",true);
      return;
    }

    const tx = {
      id:makeId("NXP2P"),
      reference:makeId("NXDEMO"),
      senderId:activeUser,
      recipientId,
      amountPaise,
      category,
      note,
      outcome,
      createdAt:new Date().toISOString()
    };
    if (outcome === "success") {
      ledger.balances[activeUser] -= amountPaise;
      ledger.balances[recipientId] += amountPaise;
    }
    ledger.transactions.unshift(tx);
    ledger.transactions = ledger.transactions.slice(0,200);
    if (!persist()) {
      ledger.transactions.shift();
      if (outcome === "success") {
        ledger.balances[activeUser] += amountPaise;
        ledger.balances[recipientId] -= amountPaise;
      }
      render();
      return;
    }
    render();
    setStatus(outcome === "success"
      ? "Demo transfer complete: " + money(amountPaise) + " was deducted from " + USERS[activeUser].name + " and credited to " + USERS[recipientId].name + ". No real money moved."
      : "Demo transfer marked as failed. Neither demo balance changed. No real money moved.");
    $("nxDemoAmount").value = "";
    $("nxDemoNote").value = "";
    showReceipt(tx);
  }

  $("nxDemoAccount").addEventListener("change",event => {
    activeUser = USERS[event.target.value] ? event.target.value : "meera";
    updateRecipients();
    render();
    setStatus("Viewing " + USERS[activeUser].name + "'s demo wallet. Choose another sample user to test the other side of a transfer.");
  });
  $("nxDemoSuccess").addEventListener("click",() => simulate("success"));
  $("nxDemoFailure").addEventListener("click",() => simulate("failed"));
  $("nxDemoReset").addEventListener("click",() => {
    if (!window.confirm("Reset all three NexaFlow demo wallets to their starting balances and clear demo transfer history? Real accounts are not affected.")) return;
    const previous = ledger;
    ledger = {version:2,balances:defaultBalances(),transactions:[]};
    if (!persist()) {
      ledger = previous;
      render();
      setStatus("The demo wallets could not be reset because browser storage is unavailable.",true);
      return;
    }
    render();
    setStatus("All three demo wallets were reset. Demo transfer history cleared.");
  });
  $("nxDemoReceiptClose").addEventListener("click",() => $("nxDemoReceiptDialog").close());
  $("nxDemoReceiptClose2").addEventListener("click",() => $("nxDemoReceiptDialog").close());
  $("nxDemoPrint").addEventListener("click",() => window.print());
  $("nxDemoReceiptDialog").addEventListener("click",event => {
    if (event.target === $("nxDemoReceiptDialog")) $("nxDemoReceiptDialog").close();
  });

  updateRecipients();
  render();
})();