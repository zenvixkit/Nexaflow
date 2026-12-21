/* Independent, delegated handler for the NEXAFLOW three-dot menu.
   Capture phase keeps this control working even if an earlier app script fails. */
(() => {
  "use strict";
  const byId = id => document.getElementById(id);
  const close = () => {
    const menu = byId("moreMenu"), toggle = byId("moreMenuToggle");
    if (menu) menu.hidden = true;
    if (toggle) toggle.setAttribute("aria-expanded", "false");
  };
  const open = () => {
    const menu = byId("moreMenu"), toggle = byId("moreMenuToggle");
    if (!menu || !toggle) return;
    menu.hidden = false;
    toggle.setAttribute("aria-expanded", "true");
  };
  const info = (heading, message) => {
    const dialog = byId("moreInfoDialog"), title = byId("moreInfoTitle"), body = byId("moreInfoBody");
    if (dialog && title && body) {
      title.textContent = heading;
      body.textContent = message;
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
    } else window.alert(message);
  };
  document.addEventListener("click", event => {
    const toggle = event.target.closest && event.target.closest("#moreMenuToggle");
    if (toggle) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const menu = byId("moreMenu");
      if (menu && menu.hidden) open(); else close();
      return;
    }
    const actionButton = event.target.closest && event.target.closest("#moreMenu [data-more-action]");
    if (actionButton) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const action = actionButton.dataset.moreAction;
      close();
      if (action === "account") {
        const profile = byId("profileOpen");
        if (profile) profile.click();
        else info("Account & profile", "Your account is managed securely through Supabase authentication.");
      } else if (action === "theme") {
        window.dispatchEvent(new CustomEvent("nexaflow:cycle-theme"));
      } else if (action === "privacy") {
        info("Privacy & security", "Never share your password, UPI PIN, OTP, CVV or banking credentials. Payment authorisation happens in your UPI app or payment provider.");
      } else if (action === "help") {
        info("Help & support", "Use the navigation to open payments, transactions, budgets, savings goals and insights. For payment issues, verify the status in your UPI app or payment provider.");
      } else if (action === "signout") {
        const signOut = byId("signOutButton");
        if (signOut) signOut.click();
        else window.location.reload();
      }
      return;
    }
    const menu = byId("moreMenu"), wrap = document.querySelector(".more-menu-wrap");
    if (menu && wrap && !wrap.contains(event.target)) close();
  }, true);
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") close();
  });
})();
