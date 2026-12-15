# Tao Po 2.0 — Good help. Good day.

**Live test app:** https://huguesraingeard.github.io/TAOPO/ · Firebase project `tao-po-6dcd8` · admin: the verified email in `config.js` and `firestore.rules`.
Version 1 is kept in this repository's history (commit before "Tao Po 2.0").


## Quick start (design preview)
Extract this ZIP. Open `index.html` in a browser, or run `python -m http.server 8000` in the extracted folder and open `http://localhost:8000`. No installation or network access is required for demo mode. A desktop browser is recommended for the operations dashboard. The mobile navigation is designed for phone screens. Open Account → Operations console (or the footer Operations link). No password is needed for the local demo; no real payment or provider is connected. Use fictional contact details only. Reset from Account to remove local demo records.

## What's included
- Responsive customer home, searchable / sortable service catalog, saved items, area selector, service detail sheets, 3-step booking request, preferred payment method, booking status and account page. English + partial Filipino/Taglish (not full localization).
- Nine original AI-generated editorial illustrations in WebP, custom brand mark and inline icons. Illustrative people, not actual staff. Use actual consented provider photography when available.
- Operations: date/area/status filters, eight computed KPIs, service/area/payment charts, request management, provider assignment, catalog publishing, provider directory, manual full payment/refund records, and CSV export excluding direct customer contact details.
- Demo catalog, coverage areas and starting prices are illustrative placeholders, not market research or operational promises. Confirm before launch. No invented reviews or provider ratings.
- Firebase adapter for authenticated customer booking and private staff access, isolated `taopo_v2/app` subcollections. Separate from legacy collections. No data migration performed. Legacy archive could not be opened, so this is a clean rebuild informed by the recoverable `tp-sync.js` and `config.js` rather than an in-place upgrade. The existing app-builder skill was not available.

## Source files
`index.html` markup; `styles.css` responsive design system; `app.js` customer + operations UI, state, forms, reporting, Firebase adapter; `config.js` deployment toggles; `firestore.rules` suggested isolated v2 security rules; `assets/` original generated brand and photo assets. All are shipped in one ZIP.

## Firebase staging setup (not yet deployed or live-tested)
1. Make a separate staging Firebase project (recommended). The earlier config file contains your existing Firebase web project settings; if you reuse that project, back up existing rules and data, and merge the `match /taopo_v2/app` block into existing rules under `match /databases/{database}/documents`. **Do not replace unrelated legacy rules.** Never ship service account keys in web code.
2. Enable Email/Password authentication and Cloud Firestore. Enable email verification for staff. Add the staging/hosting domain to authorized domains in Authentication settings. Paste your Firebase Web app configuration into `config.js` and keep `live: false` until the following steps are complete. Set the verified support mailbox.
3. Deploy and test `firestore.rules` in the Firebase Emulator Suite (or merge into staging rules). Ensure there is no broad wildcard rule allowing access to the v2 paths. Firestore permissions are OR-combined across matching rules. These rules are provided as source but have not been compiled or exercised against a Firebase instance in this environment.
4. Using a trusted Admin SDK environment (never a browser), provision the staff account with a verified email, then set the custom claim `taopoAdmin: true` for the approved UID. Example using Firebase Admin SDK: `await getAuth().setCustomUserClaims(uid, {...existingClaims, taopoAdmin: true});` Obtain existing claims first to preserve them. Sign out and back in to refresh the token. For removal, unset the claim and revoke refresh tokens. The old email allowlist is intentionally not used as an authorization boundary.
5. Change `live: true` and serve over HTTPS. Sign in with the authorized account and go to Account → Operations console → Services. Import the starter catalog as hidden drafts or add services manually. Review all content and publish individually. Add actual service providers only after offline verification. Customers must sign in to submit requests.
6. Test separate customer accounts and admin. Verify customers cannot access other customers' requests, cannot update status or price, cannot read providers, and cannot access unpublished services. Verify the admin can assign and update, and CSV matches Firestore records. Test clock skew, connection failure, failed auth, concurrent edits, refunds and sign-out. Configure monitoring, App Check and abuse prevention before launch. Make backups, retention/deletion policy and a customer privacy notice. Secure hosting with appropriate security headers. Confirm compliance with Philippine privacy, employment, consumer protection and payment obligations using appropriate local professionals.

## Data model and reporting
All v2 data is isolated under `taopo_v2/app`:
| Collection | Read | Write | Purpose |
|---|---|---|---|
| `services` | Published public; all admin | Admin | Title, description, category, price estimate, asset, inclusions, active |
| `bookings` | Own authenticated customer; admin | Customer create only; restricted admin updates | Service snapshot, customer contact, preferred schedule, status, history, final amount, payment status and amount, provider ID |
| `providers` | Admin only | Admin | Private provider directory, review and active flags |

Request status: requested → confirmed → in progress → completed; cancellation permitted before completion. Confirmation requires a provider and agreed final amount. Payment preference is not a payment. Manual accounting records support full paid/refunded only; no partial payments, card details, automated settlement, commissions, or invoice generation. Dashboard receipts sum manually recorded paid bookings in the selected **request-creation** period; not accounting revenue or transaction-date cash flow. Status counts use current status, not historical point-in-time status. CSV uses Manila dates and ISO UTC update times. The dashboard reads relevant booking documents client-side; for production scale, add paginated queries, trusted server-side aggregation and a data warehouse/export schedule. Existing v1 data is not automatically merged.

## Before production
This is a working customer/operations prototype plus a Firebase integration starter, not a production-certified marketplace. Add server-authoritative booking availability, quote approvals, payment gateway + signed webhooks, event timestamps and reconciliation, email/notification workflows, audit logs with staff actor identity, full localization, verified coverage, customer consent/privacy policy, provider qualification and access management, analytics events with consent, automated integration/security tests, support SLAs and migration plan. Validate service-specific photos with real users. The bundled generated people must never be presented as actual providers. No actual Firebase credentials or deployment changes were made. Demo data is local to the browser and is not secured by authentication; never use actual customer data in demo mode.

## Verification performed for this delivery
- `node --check app.js`: passed.
- Chromium browser smoke test using the self-contained preview loaded as an in-memory document (direct file and localhost navigation were blocked by the execution environment; storage was simulated for the test): service rendering/search/save, mobile width, three-step request, local storage write, dashboard counts, provider creation and assignment, status progression, payment record, CSV download excluding contact name, and service catalog edit passed; no JavaScript page errors. Visual review of phone and desktop dashboard screenshots completed.
- Actual localStorage persistence across a browser reload, Firebase authentication, rules compilation, network writes and live deployment were **not** verified. Test those on a staging domain before production.
- `Tao-Po-2-Preview.html` is a self-contained, offline design preview with the CSS, JS and images embedded; it is a generated copy of the editable sources. For ongoing development use `index.html`, `styles.css`, `app.js`, `config.js` and `assets/` instead.

To repeat the in-memory smoke test, install Python Playwright and Chromium (`pip install playwright`, `playwright install chromium`), then run `python tests/smoke.py`. An existing browser can be selected with `CHROMIUM_PATH`. The test creates only synthetic local records.
