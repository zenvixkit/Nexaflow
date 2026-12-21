# NexaFlow Android v1.1 — Stability and UI QA plan

## Release goal

Make the Android wrapper reliable to install and use, and correct mobile layout and authentication defects without changing finance data schemas or weakening Supabase security.

## Current build baseline

- Capacitor app ID: `com.nexaflow.app` (keep stable; changing it creates a different Android app).
- App display name: `NexaFlow`.
- Current GitHub Actions output: debug-signed APK. It is suitable for internal testing, not a production Play Store release.
- The current workflow builds the web assets into the APK and now runs JavaScript syntax checks before building.
- A debug APK built on a different GitHub runner can have a different signing certificate. Android may refuse to install it as an update over a previously installed build. Uninstalling first removes local app data. For safe upgrades, configure one persistent release keystore in GitHub Actions secrets before distributing update APKs.
- Camera scanning uses browser `getUserMedia` in the current web code. Native Android WebView permission behaviour must be tested on physical devices; do not advertise the camera as working in the APK until verified.

## P0 — Install and launch

- [ ] Install on a clean Android device.
- [ ] Confirm package ID is `com.nexaflow.app`.
- [ ] Confirm app opens without a blank screen or crash.
- [ ] Confirm CSS, JavaScript, fonts and icons load.
- [ ] Test on Wi-Fi and mobile data.
- [ ] Test with internet unavailable, then reconnect.
- [ ] Verify app update behaviour with the same signing key.
- [ ] Verify Back button behaviour and app resume after backgrounding.
- [ ] Record Android version, device model and exact error for every failure.

## P0 — Authentication

- [ ] Sign in with a valid account.
- [ ] Reject an incorrect password with a clear, non-technical message.
- [ ] Create an account and verify the email flow.
- [ ] Test forgot-password and reset-password links.
- [ ] Confirm the redirect returns to NexaFlow rather than a dead browser page.
- [ ] Close and reopen the app; confirm session persistence.
- [ ] Log out and confirm private screens are no longer accessible.
- [ ] Test keyboard visibility, password visibility control and form submission.
- [ ] Confirm no password, OTP, access token or finance data is written to logs.

## P1 — Mobile layout and alignment

Test at narrow (320–360 dp), typical (390–430 dp), and tablet widths.

- [ ] No horizontal page scrolling.
- [ ] No content hidden under status bar, camera cutout or navigation bar.
- [ ] Top bar, menu, theme and profile controls do not overlap.
- [ ] Cards and charts remain inside the viewport.
- [ ] Amounts and transaction actions remain readable.
- [ ] Forms and dialogs fit above the keyboard and can scroll.
- [ ] Buttons have comfortable touch targets.
- [ ] Light and dark themes have readable contrast.
- [ ] Sidebar opens, closes and scrolls correctly.
- [ ] AI chat composer stays visible when the keyboard opens.

## P1 — Android features

- [ ] Camera permission prompt appears only after the user starts scanning.
- [ ] Denied camera permission shows a useful explanation and retry path.
- [ ] QR scanner works with the rear camera on a physical device.
- [ ] Scanner stops when the dialog closes or app backgrounds.
- [ ] QR scan only prefills payment fields; it never submits a payment.
- [ ] External UPI handoff is clearly distinguished from verified payment completion.
- [ ] External links open safely and returning to the app preserves state.

## P2 — Regression checks

- [ ] Add, edit and delete a transaction.
- [ ] Create and update a budget.
- [ ] Open analytics and AI Money Lab.
- [ ] Switch theme and restart the app.
- [ ] Check notifications and profile menu.
- [ ] Confirm existing Supabase row-level security and database settings remain unchanged.

## Release signing requirements

Before a production-style update APK is shared, create a dedicated Android release keystore and store its base64 content and passwords only as GitHub Actions secrets. Keep a secure offline backup of the keystore. Never commit the keystore or passwords. Do not uninstall the existing app to work around a signing mismatch without warning that local app data may be lost.

## Defect report template

For each issue, record:

- Screen and action that caused it
- Expected behaviour
- Actual behaviour
- Android version and device model
- Screenshot or short screen recording (hide personal finance data)
- Whether it happens every time
