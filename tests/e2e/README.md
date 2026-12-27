# Tao Po browser tests (mock Firebase)

`bash tests/e2e/run_all.sh` serves the app locally, swaps the Firebase SDK for `mockfb2.js`
(data lives in the page's localStorage) and runs each flow with Playwright + Chrome.
No real Firebase project or personal data is touched.

| Test | Flow |
|---|---|
| ci | check-in / check-out |
| cf2 | admin console + weekly calendar |
| am, ka, lk, cl, fb, ch | admin, Kapamilya, account linking, chat, feedback, helper |
| cp | coupons |
| ho | helper time off, block/remove helpers |
| kp | Kapamilya page, account tabs |
| wk | helper accept → confirmed, week view |
| pe | pay at booking, record payment, employee vs freelance |
| inv | invoices, payslips, payroll, backoffice staff |
| rc | recurring visits, move/cancel a visit, preferred helper, care services |
