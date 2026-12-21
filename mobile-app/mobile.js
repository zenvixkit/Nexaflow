/* Android-only WebView ergonomics. Injected only into the APK build. */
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
})();
