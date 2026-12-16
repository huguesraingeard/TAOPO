# Tao Po 3.0

Home-services booking app for the Philippines. Plain HTML, CSS and JavaScript. No build step.

- **Customers:** browse 74 services in 14 categories, pick quantity or hours, schedule a slot or use Rush (helper within 2 hours), pay after the job.
- **Helpers and partner businesses:** apply in the app; staff review and approve; approved applicants become bookable helpers.
- **Staff console (`#admin`):** requests, assigning helpers (with match hints), pricing, payments, services, helpers, applications, CSV export.
- **Languages:** English and Filipino toggle.

## Go live checklist
1. Firebase: Authentication, Email/Password on. Add your site domain to Authorized domains. Firestore created.
2. Firestore, Rules: paste `firestore.rules`, Publish. Admin email in the rules must match `config.js`.
3. Open `/#admin`, sign in with the admin email, confirm the email link, then Services, Publish catalogue (74 services with options).

Data lives under `taopo_v3/app/` in Firestore. Rush fee is `1000` in both `config.js` and `firestore.rules`.
