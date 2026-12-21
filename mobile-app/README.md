# NexaFlow Android-only layer

This folder contains files that are copied into the Capacitor web bundle by the Android release workflow.

- `mobile.css`: Android/WebView-specific safe-area, overflow and form layout safeguards.
- `mobile.js`: Android-only viewport and keyboard-focus handling.

The desktop website does not reference these files. The Android workflow injects them into a temporary `www/` bundle after copying the existing desktop web app. Keep Android-specific changes here; do not patch the root desktop `index.html`, `style.css` or application scripts for APK-only layout work.

The app still shares the existing authentication and Supabase application logic. This separation is for presentation and platform-specific behaviour, not a separate backend or user database.
