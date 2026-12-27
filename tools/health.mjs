// Tao Po daily health snapshot. Runs in GitHub Actions with the Firebase service account.
// The snapshot is written ONLY to Hugues's private Google Drive file (shared with the service account).
// Never print it: the repo and its Action logs are public. The log shows status lines only.
import admin from 'firebase-admin';
import fs from 'fs';
import { JWT } from 'google-auth-library';
const DRIVE_FILE = '1vJ2auTOAfeu3Xph8kEQnkiGI-6Nwx6ZT';
const PROJECT = 'tao-po-6dcd8', BASE = 'taopo_v3/app', SITE = 'https://huguesraingeard.github.io/TAOPO/';
const out = { at: new Date().toISOString(), errors: [] };
const sa = JSON.parse(fs.readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS, 'utf8'));
admin.initializeApp({ credential: admin.credential.cert(sa), projectId: PROJECT });
const db = admin.firestore();
const manila = () => new Date(Date.now() + 8 * 3600e3).toISOString();
const today = manila().slice(0, 10), nowMs = Date.now();
const repoVersion = (fs.readFileSync('app.js', 'utf8').match(/const VERSION='([^']+)'/) || [])[1];
const txt = fs.readFileSync('data.js', 'utf8'); const D = JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1));
const tally = (L, f) => L.reduce((m, x) => { const k = String(f(x)); m[k] = (m[k] || 0) + 1; return m; }, {});
const ids = L => L.map(x => x.id).slice(0, 25);
async function all(name) { try { const s = await db.collection(`${BASE}/${name}`).get(); return s.docs.map(d => ({ ...d.data(), id: d.id })); } catch (e) { out.errors.push(`read ${name}: ${e.code || ''} ${e.message}`.slice(0, 200)); return null; } }

// 1. live site + live rules vs GitHub
try { const js = await (await fetch(SITE + 'app.js', { cache: 'no-store' })).text(); out.site = { liveVersion: (js.match(/const VERSION='([^']+)'/) || [])[1] || null, repoVersion }; out.site.matches = out.site.liveVersion === repoVersion; }
catch (e) { out.errors.push('site: ' + e.message); }
try {
  const tok = (await admin.credential.cert(sa).getAccessToken()).access_token, H = { headers: { Authorization: 'Bearer ' + tok } };
  const rel = await (await fetch(`https://firebaserules.googleapis.com/v1/projects/${PROJECT}/releases/cloud.firestore`, H)).json();
  if (rel.error) throw new Error(rel.error.message);
  const rs = await (await fetch(`https://firebaserules.googleapis.com/v1/${rel.rulesetName}`, H)).json();
  const live = (rs.source?.files || []).map(f => f.content).join('\n');
  out.rules = { releasedAt: rel.updateTime, matchesRepo: live.trim() === fs.readFileSync('firestore.rules', 'utf8').trim() };
} catch (e) { out.errors.push('rules: ' + e.message); }

// 2. data health
const [bookings, providers, apps, invoices, payslips, services, settingsL, counters] = await Promise.all(['bookings', 'providers', 'applications', 'invoices', 'payslips', 'services', 'settings', 'counters'].map(all));
if (bookings) {
  const live = bookings.filter(b => b.status !== 'cancelled'), soon = d => d >= today && d <= new Date(Date.parse(today) + 2 * 864e5).toISOString().slice(0, 10);
  const inv = new Set((invoices || []).map(x => x.id));
  out.bookings = {
    total: bookings.length, byStatus: tally(bookings, b => b.status), byPayment: tally(bookings, b => b.paymentStatus), series: new Set(bookings.filter(b => b.seriesId).map(b => b.seriesId)).size,
    flags: {
      unpaidActive: ids(live.filter(b => b.paymentStatus === 'unpaid')),
      paymentNotChecked24h: ids(live.filter(b => b.paymentStatus === 'paid' && !b.payOk && nowMs - (b.createdAt || 0) > 864e5)),
      unassignedNext48h: ids(live.filter(b => ['requested', 'confirmed'].includes(b.status) && !b.providerId && soon(b.date))),
      helperDeclined: ids(live.filter(b => b.helperResp === 'declined' && ['requested', 'confirmed'].includes(b.status))),
      pastNotClosed: ids(live.filter(b => ['requested', 'confirmed', 'in_progress'].includes(b.status) && b.date < today)),
      refundDue: ids(bookings.filter(b => b.status === 'cancelled' && b.paymentStatus === 'paid')),
      completedPaidNoInvoice: invoices ? ids(bookings.filter(b => b.status === 'completed' && b.paymentStatus === 'paid' && !inv.has(b.id))) : 'unknown',
    },
  };
}
if (providers) {
  const act = providers.filter(p => !p.removed);
  out.helpers = { total: act.length, byKind: tally(act, p => p.kind || 'staff'), byEmp: tally(act, p => p.emp || 'freelance'), blocked: act.filter(p => p.blocked).length,
    flags: { noPayoutAccount: ids(act.filter(p => p.active && !p.payoutAcct)), employeeMissingGovIds: ids(act.filter(p => p.emp === 'employee' && !(p.sss && p.phic && p.hdmf && p.tin))),
      backofficeNoRole: ids(act.filter(p => p.kind === 'backoffice' && !p.role)), backofficeNoSalary: ids(act.filter(p => p.kind === 'backoffice' && !p.salary)) } };
}
if (apps) { const pend = apps.filter(a => a.status === 'pending'); out.applications = { pending: pend.length, oldestPendingDays: pend.length ? Math.floor((nowMs - Math.min(...pend.map(a => a.createdAt || nowMs))) / 864e5) : 0 }; }
if (invoices) { const c = (counters || []).find(x => x.id === 'invoice'); out.invoices = { count: invoices.length, maxNo: invoices.reduce((m, x) => Math.max(m, x.no || 0), 0), counter: c ? c.n : null }; out.invoices.counterMatches = out.invoices.counter === null ? out.invoices.count === 0 : out.invoices.counter === out.invoices.maxNo; }
if (payslips) out.payslips = { count: payslips.length, thisMonth: payslips.filter(x => new Date((x.payDate || 0) + 8 * 3600e3).toISOString().slice(0, 7) === today.slice(0, 7)).length };
if (services) { const live = new Map(services.map(s => [s.id, s])); out.catalogue = { live: services.length, repo: D.svc.length, inactive: services.filter(s => s.active === false).length,
  missingLive: D.svc.filter(s => !live.has(s.id)).map(s => s.id), outdatedLive: D.svc.filter(s => live.has(s.id) && (live.get(s.id).cv || 0) < (s.cv || 0)).map(s => s.id) }; }
if (settingsL) { const s = settingsL.find(x => x.id === 'main') || {}; out.settings = { companyDetails: !!(s.co && s.co.name && s.co.tin && s.co.addr), payAccounts: { gcash: !!s.payGcash, maya: !!s.payMaya, bank: !!s.payBank }, contactPhone: !!s.contactPhone, employerIds: !!(s.er && s.er.sss), ewt: s.ewt ?? null }; }
// upload to the private Drive file (overwrite its content)
try {
  const jwt = new JWT({ email: sa.client_email, key: sa.private_key, scopes: ['https://www.googleapis.com/auth/drive'] });
  const { token } = await jwt.getAccessToken();
  const r = await fetch(`https://www.googleapis.com/upload/drive/v3/files/${DRIVE_FILE}?uploadType=media&supportsAllDrives=true`, { method: 'PATCH', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify(out, null, 2) });
  if (!r.ok) { const j = await r.json().catch(() => ({})); const msg = (j.error && j.error.message) || r.status;
    console.log(`DRIVE WRITE FAILED: ${String(msg).slice(0, 300)}`);
    if (r.status === 404 || r.status === 403) console.log(`Share the Drive file with this service account as Editor: ${sa.client_email}`);
    process.exitCode = 1; }
  else console.log(`Snapshot saved to Drive · sections: ${Object.keys(out).length} · read errors: ${out.errors.length}`);
} catch (e) { console.log('DRIVE WRITE FAILED: ' + String(e.message).slice(0, 300)); process.exitCode = 1; }
