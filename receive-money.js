/* NexaFlow personal receiving QR and compact mobile navigation. */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const form = $("nxReceiveForm");
  const validUPI = value => /^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9.-]{2,}$/.test(value);
  const say = (message, error = false) => {
    const node = $("nxReceiveStatus");
    if (!node) return;
    node.textContent = message;
    node.dataset.error = String(error);
  };
  form?.addEventListener("submit", event => {
    event.preventDefault();
    const upi = $("nxOwnUpi").value.trim();
    const name = $("nxReceiveName").value.trim().slice(0, 60);
    if (!validUPI(upi)) {
      $("nxReceivePreviewArea").hidden = true;
      say("Enter a valid UPI ID, such as name@bank.", true);
      return;
    }
    if (!window.QRCode?.toCanvas) {
      say("The QR service did not load. Refresh the page and try again.", true);
      return;
    }
    const intent = new URL("upi://pay");
    intent.searchParams.set("pa", upi);
    intent.searchParams.set("pn", name || upi);
    intent.searchParams.set("cu", "INR");
    const canvas = $("nxPersonalQr");
    $("nxReceivePreviewArea").hidden = false;
    $("nxReceiveUpiLabel").textContent = upi;
    window.QRCode.toCanvas(canvas, intent.toString(), { width: 220, margin: 2 }, error => {
      if (error) {
        $("nxReceivePreviewArea").hidden = true;
        say("Could not generate the QR code. Please try again.", true);
        return;
      }
      say("Your personal UPI QR is ready. Incoming payments are not automatically verified by NexaFlow.");
    });
  });
  $("nxCopyReceiveUpi")?.addEventListener("click", async () => {
    const upi = $("nxOwnUpi")?.value.trim();
    if (!upi) return;
    try {
      await navigator.clipboard.writeText(upi);
      say("UPI ID copied.");
    } catch (_) {
      say("Copy was blocked by your browser. Select and copy the UPI ID manually.", true);
    }
  });
  $("nxDownloadReceiveQr")?.addEventListener("click", () => {
    const canvas = $("nxPersonalQr");
    if (!canvas || $("nxReceivePreviewArea").hidden) return;
    const link = document.createElement("a");
    link.download = "nexaflow-personal-upi-qr.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  });
  $("nxOpenBankFromSection")?.addEventListener("click", () => $("nxAddBankShortcut")?.click());
  $("nxMobileProfile")?.addEventListener("click", () => $("profileOpen")?.click());
  const mobileLinks = [...document.querySelectorAll(".nx-mobile-nav a")];
  const updateMobileActive = () => {
    const hash = location.hash || "#payment-home";
    mobileLinks.forEach(link => link.classList.toggle("active",
      (hash === "#nx-send-money" && link.hash === "#nx-send-money") ||
      (hash === "#transactions" && link.hash === "#transactions") ||
      (hash !== "#nx-send-money" && hash !== "#transactions" && link.hash === "#payment-home")));
  };
  window.addEventListener("hashchange", updateMobileActive);
  mobileLinks.forEach(link => link.addEventListener("click", () => {
    if (link.hash === "#nx-send-money" || link.hash === "#transactions") {
      mobileLinks.forEach(item => item.classList.toggle("active", item === link));
    } else updateMobileActive();
  }));
  updateMobileActive();
})();
