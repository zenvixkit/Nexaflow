/* Android-only WebView ergonomics and native back-button behaviour.
   Bundled only into the APK; the desktop website is not affected. */
import { App } from "@capacitor/app";

(() => {
  const root = document.documentElement;
  root.classList.add("nx-android");

  const isEditable = el => el && (el.matches("input, textarea, select") || el.isContentEditable);
  const syncKeyboardState = () => {
    const open = isEditable(document.activeElement);
    root.classList.toggle("nx-android-keyboard-open", !!open);
    document.body?.classList.toggle("nx-android-keyboard-open", !!open);
  };

  document.addEventListener("focusin", syncKeyboardState, true);
  document.addEventListener("focusout", () => window.setTimeout(syncKeyboardState, 120), true);
  window.addEventListener("resize", syncKeyboardState, { passive: true });
  window.addEventListener("orientationchange", () => window.setTimeout(syncKeyboardState, 250), { passive: true });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") window.setTimeout(syncKeyboardState, 150);
  });

  let exitPresses = 0;
  let exitResetTimer = null;
  const showBackNotice = message => {
    let notice = document.getElementById("nxAndroidBackNotice");
    if (!notice) {
      notice = document.createElement("div");
      notice.id = "nxAndroidBackNotice";
      notice.className = "nx-android-back-notice";
      notice.setAttribute("role", "status");
      notice.setAttribute("aria-live", "polite");
      document.body.appendChild(notice);
    }
    notice.textContent = message;
    notice.classList.add("is-visible");
    window.clearTimeout(notice.hideTimer);
    notice.hideTimer = window.setTimeout(() => notice.classList.remove("is-visible"), 1800);
  };

  const closeTopOverlay = () => {
    const openDialogs = [...document.querySelectorAll("dialog[open]")];
    if (openDialogs.length) {
      openDialogs[openDialogs.length - 1].close();
      return true;
    }
    if (document.body.classList.contains("menu-open")) {
      document.getElementById("menuToggle")?.click();
      return true;
    }
    const moreMenu = document.getElementById("moreMenu");
    if (moreMenu && !moreMenu.hidden) {
      document.getElementById("moreMenuToggle")?.click();
      return true;
    }
    return false;
  };

  App.addListener("backButton", async ({ canGoBack }) => {
    if (isEditable(document.activeElement)) {
      document.activeElement.blur();
      return;
    }
    if (closeTopOverlay()) {
      exitPresses = 0;
      window.clearTimeout(exitResetTimer);
      return;
    }
    if (canGoBack) {
      exitPresses = 0;
      window.clearTimeout(exitResetTimer);
      window.history.back();
      return;
    }

    exitPresses += 1;
    const remaining = 3 - exitPresses;
    if (exitPresses >= 3) {
      await App.exitApp();
      return;
    }
    showBackNotice(`Press back ${remaining} more time${remaining === 1 ? "" : "s"} to exit NexaFlow.`);
    window.clearTimeout(exitResetTimer);
    exitResetTimer = window.setTimeout(() => { exitPresses = 0; }, 2500);
  }).catch(error => console.warn("NexaFlow back-button handler could not start:", error));
})();
