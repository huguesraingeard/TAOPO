/* Tao Po — Firebase sync layer (test version)
   Shared data lives in Firestore; basket, saved items and language stay on the device. */
(function () {
  "use strict";
  const CFG = window.TAOPO_FIREBASE || {};
  const ADMINS = (window.TAOPO_ADMINS || []).map(e => String(e).toLowerCase());
  const LOCAL_KEY = "taopo.local.v1";
  const CATALOG = ["services", "cats", "team"];          // public read, admin write, ordered by _o
  const ADMIN_ONLY = ["partners"];                       // admin read/write, ordered by _o
  const ACTIVITY = ["bookings", "payments", "applicants"]; // created by customers, ordered by _t
  const ALL = [...CATALOG, ...ADMIN_ONLY, ...ACTIVITY];

  const TP = window.TP = { ready: false, user: null, email: "", uid: "", admin: false, online: false, error: "" };
  let db = null, auth = null, unsubs = [], last = {}, lastMeta = null, lastPrivate = {}, timer = null, deferred = false;
  ALL.forEach(c => (last[c] = null));

  /* ---------- helpers ---------- */
  const stable = v => {
    if (Array.isArray(v)) return "[" + v.map(stable).join(",") + "]";
    if (v && typeof v === "object") return "{" + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ":" + stable(v[k])).join(",") + "}";
    return JSON.stringify(v === undefined ? null : v);
  };
  const clean = v => JSON.parse(JSON.stringify(v));
  const typing = () => {
    const a = document.activeElement;
    return (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) || ($("#modal") && $("#modal").open);
  };

  /* ---------- per-device state ---------- */
  function loadLocal() {
    try {
      const v = JSON.parse(localStorage.getItem(LOCAL_KEY) || "{}");
      ["lang", "saved", "cart", "area"].forEach(k => { if (v[k] !== undefined) st[k] = v[k]; });
    } catch (e) {}
  }
  function saveLocal() {
    try { localStorage.setItem(LOCAL_KEY, JSON.stringify({ lang: st.lang, saved: st.saved, cart: st.cart, area: st.area })); } catch (e) {}
  }

  /* ---------- render wrapper ---------- */
  const baseRender = render;
  render = function () {
    st.member = !!TP.user;
    st.admin.on = !!TP.admin;
    baseRender();
    saveLocal();
    schedule();
  };
  function softRender() {
    if (typing()) { deferred = true; return; }
    deferred = false; render();
  }
  document.addEventListener("focusout", () => setTimeout(() => { if (deferred && !typing()) softRender(); }, 50));
  document.addEventListener("close", () => setTimeout(() => { if (deferred) softRender(); }, 50), true);

  /* ---------- writes: diff local state against what the database holds ---------- */
  function schedule() { clearTimeout(timer); timer = setTimeout(() => { timer = null; sync(); }, 350); }

  function docsFor(col) {
    const arr = st[col] || [];
    const now = Date.now();
    return arr.map((item, i) => {
      if (ACTIVITY.includes(col)) {
        if (!item._t) item._t = now - i;
        if (!item.uid && TP.uid && col !== "applicants") item.uid = TP.uid;
        if (col === "applicants" && !item.uid && TP.uid) item.uid = TP.uid;
      }
      const d = clean(item);
      if (!ACTIVITY.includes(col)) d._o = i;
      return d;
    });
  }

  async function sync() {
    if (!db || !TP.ready) return;
    const batch = db.batch();
    let n = 0;
    for (const col of ALL) {
      const known = last[col];
      if (known === null) continue;                 // not loaded yet: never write over unseen data
      const canAll = TP.admin;
      const canCreate = TP.admin || col === "applicants" || ((col === "bookings" || col === "payments") && TP.uid);
      if (!canAll && !canCreate) continue;
      const docs = docsFor(col), seen = new Set();
      for (const d of docs) {
        if (!d.id) continue;
        seen.add(d.id);
        const prev = known.get(d.id);
        if (!canAll && prev !== undefined) continue; // customers only create
        let data = d, priv = null;
        if (col === "team") { priv = { phone: d.phone || "" }; data = { ...d }; delete data.phone; }
        const s = stable(data);
        if (prev !== s) {
          batch.set(db.collection(col).doc(d.id), data); known.set(d.id, s); n++;
        }
        if (priv && TP.admin && stable(priv) !== lastPrivate[d.id]) {
          batch.set(db.collection("team_private").doc(d.id), priv); lastPrivate[d.id] = stable(priv); n++;
        }
      }
      if (canAll) for (const idv of [...known.keys()]) if (!seen.has(idv)) {
        batch.delete(db.collection(col).doc(idv)); known.delete(idv); n++;
        if (col === "team") batch.delete(db.collection("team_private").doc(idv));
      }
    }
    if (TP.admin && lastMeta !== undefined && lastMeta !== null) {
      const meta = clean({ areas: st.areas, settings: st.settings });
      const s = stable(meta);
      if (s !== lastMeta) { batch.set(db.collection("meta").doc("config"), meta); lastMeta = s; n++; }
    }
    if (!n) return;
    try { await batch.commit(); }
    catch (e) {
      console.warn("[taopo] save failed", e);
      toast(tr("Couldn't save — check your connection.", "Hindi na-save — tingnan ang koneksyon."));
    }
  }

  /* ---------- reads ---------- */
  function apply(col, snap, ordered) {
    if (snap.metadata.fromCache && snap.empty) return;  // unknown yet; wait for the server
    if (timer) { clearTimeout(timer); timer = null; sync(); } // flush local edits first
    const map = new Map();
    let docs = snap.docs.map(d => d.data());
    if (col === "team") docs = docs.map(d => ({ ...d, phone: (lastPrivateData[d.id] || {}).phone || d.phone || "" }));
    docs.forEach(d => map.set(d.id, stable(col === "team" ? (x => { const y = { ...x }; delete y.phone; return y; })(d) : d)));
    const first = last[col] === null;
    if (first && snap.empty && CATALOG.includes(col)) { last[col] = map; return; } // keep built-in defaults; admin uploads them
    const before = last[col] ? [...last[col].entries()].map(e => e.join("=")).sort().join("|") : "";
    const after = [...map.entries()].map(e => e.join("=")).sort().join("|");
    last[col] = map;
    if (!first && before === after) return;
    docs.sort(ordered === "_t" ? (a, b) => (b._t || 0) - (a._t || 0) : (a, b) => (a._o || 0) - (b._o || 0));
    st[col] = docs.map(d => { const x = { ...d }; delete x._o; return x; });
    if (col === "team") st.team.forEach(p => { p.verified = p.verified || {}; p.days = p.days || []; p.skills = p.skills || []; p.areas = p.areas || []; });
    softRender();
  }
  let lastPrivateData = {};

  function listen() {
    unsubs.forEach(u => u()); unsubs = [];
    ALL.forEach(c => (last[c] = null));
    lastMeta = null; lastPrivate = {};
    const on = (q, fn) => unsubs.push(q.onSnapshot({ includeMetadataChanges: false }, fn, e => console.warn("[taopo] read", e.code)));
    CATALOG.forEach(c => on(db.collection(c), s => apply(c, s, "_o")));
    on(db.collection("meta").doc("config"), s => {
      const d = s.exists ? s.data() : null;
      if (d) { if (d.areas) st.areas = d.areas; if (d.settings) st.settings = { ...st.settings, ...d.settings }; }
      const was = lastMeta;
      lastMeta = d ? stable(clean({ areas: st.areas, settings: st.settings })) : "";
      if (d && was !== lastMeta) softRender();
    });
    if (TP.admin) {
      ADMIN_ONLY.forEach(c => on(db.collection(c), s => apply(c, s, "_o")));
      ACTIVITY.forEach(c => on(db.collection(c), s => apply(c, s, "_t")));
      on(db.collection("team_private"), s => {
        lastPrivateData = {}; lastPrivate = {};
        s.docs.forEach(d => { lastPrivateData[d.id] = d.data(); lastPrivate[d.id] = stable(d.data()); });
        st.team.forEach(p => { if (lastPrivateData[p.id]) p.phone = lastPrivateData[p.id].phone; });
      });
    } else {
      // Not admin: own bookings and payments only; applicants are write-only.
      ADMIN_ONLY.forEach(c => { last[c] = null; st[c] = []; });
      last.applicants = new Map();
      if (TP.uid) {
        ["bookings", "payments"].forEach(c => on(db.collection(c).where("uid", "==", TP.uid), s => apply(c, s, "_t")));
      } else { st.bookings = []; st.payments = []; }
    }
    if (!TP.admin) st.applicants = [];
  }

  /* ---------- sign in ---------- */
  window.member = function () {
    show(tr("Sign in to Tao Po", "Mag-sign in sa Tao Po"), `
      <p>${tr("Use your email to book and track your requests on any device.", "Gamitin ang email mo para mag-book at subaybayan ang requests sa anumang device.")}</p>
      <label class="field">${tr("Email", "Email")}<input id="auth-email" type="email" autocomplete="email" inputmode="email" placeholder="you@email.com"></label>
      <label class="field">${tr("Password", "Password")}<input id="auth-pass" type="password" autocomplete="current-password" placeholder="${tr("At least 6 characters", "Hindi bababa sa 6 na character")}"></label>
      <p id="auth-error" style="color:#B42318;font-size:13px;min-height:18px"></p>
      <button class="btn wide" data-auth-in>${tr("Sign in", "Mag-sign in")}</button>
      <button class="btn outline wide" style="margin-top:10px" data-auth-up>${tr("Create a new account", "Gumawa ng bagong account")}</button>
      <p style="margin-top:12px"><button class="btn sm outline" data-auth-reset>${tr("Forgot password?", "Nakalimutan ang password?")}</button></p>
      <div class="notice warm" style="margin-top:12px">${tr("Test version: payments are not live. Don't enter card details.", "Test version: hindi live ang bayad. Huwag maglagay ng card details.")}</div>`);
    setTimeout(() => $("#auth-email") && $("#auth-email").focus(), 50);
  };
  const authMsg = e => ({
    "auth/invalid-email": tr("That email doesn't look right.", "Mali ang format ng email."),
    "auth/missing-password": tr("Enter a password.", "Maglagay ng password."),
    "auth/weak-password": tr("Use at least 6 characters.", "Hindi bababa sa 6 na character."),
    "auth/email-already-in-use": tr("That email already has an account — tap Sign in.", "May account na ang email — i-tap ang Sign in."),
    "auth/invalid-credential": tr("Wrong email or password.", "Maling email o password."),
    "auth/wrong-password": tr("Wrong email or password.", "Maling email o password."),
    "auth/user-not-found": tr("No account with that email — tap Create a new account.", "Walang account — gumawa ng bago."),
    "auth/too-many-requests": tr("Too many tries. Wait a minute and try again.", "Masyadong maraming subok. Maghintay ng isang minuto."),
    "auth/network-request-failed": tr("No connection. Check your internet.", "Walang koneksyon.")
  }[e && e.code] || (e && e.message) || "Error");

  document.addEventListener("click", async e => {
    const b = e.target.closest && e.target.closest("button");
    if (!b) return;
    const D = b.dataset;
    if (D.authIn !== undefined || D.authUp !== undefined || D.authReset !== undefined) {
      if (!auth) { $("#auth-error").textContent = tr("Sign-in isn't set up yet.", "Hindi pa naka-set up ang sign-in."); return; }
      const em = $("#auth-email").value.trim(), pw = $("#auth-pass").value;
      b.disabled = true;
      try {
        if (D.authReset !== undefined) {
          await auth.sendPasswordResetEmail(em);
          $("#auth-error").style.color = "#18864B";
          $("#auth-error").textContent = tr("Reset link sent — check your inbox.", "Naipadala ang reset link — tingnan ang inbox.");
        } else {
          if (D.authUp !== undefined) await auth.createUserWithEmailAndPassword(em, pw);
          else await auth.signInWithEmailAndPassword(em, pw);
          close();
          toast(tr("Signed in", "Naka-sign in"));
          if (location.hash === "#basket" && st.cart.length) TP.next = "schedule";
        }
      } catch (err) { $("#auth-error").style.color = "#B42318"; $("#auth-error").textContent = authMsg(err); }
      b.disabled = false;
    } else if (D.signout !== undefined || D.lock !== undefined) {
      if (auth && D.signout !== undefined) auth.signOut();
    } else if (D.adminSignin !== undefined) {
      window.member();
    }
  }, true);
  document.addEventListener("keydown", e => {
    if (e.key === "Enter" && e.target && (e.target.id === "auth-pass" || e.target.id === "auth-email")) {
      const btn = $("[data-auth-in]"); if (btn) btn.click();
    }
  });

  /* ---------- admin gate: real account instead of PIN ---------- */
  const baseAdmin = adminPage;
  adminPage = function () {
    if (TP.admin) { st.admin.on = true; return baseAdmin(); }
    return `<main class="wrap page" style="max-width:520px"><h1>${tr("Operations console", "Operations console")}</h1>
      <p class="lede">${tr("Staff only. Sign in with the Tao Po admin account.", "Para sa staff lamang. Mag-sign in gamit ang admin account.")}</p>
      ${TP.user ? `<div class="notice warm">${tr("You're signed in as", "Naka-sign in ka bilang")} <b>${esc(TP.email)}</b>, ${tr("which isn't an admin account.", "na hindi admin account.")}</div>
        <button class="btn outline wide" style="margin-top:14px" data-signout>${tr("Sign out", "Mag-sign out")}</button>`
      : `<button class="btn wide" style="margin-top:14px" data-admin-signin>${tr("Admin sign in", "Admin sign in")}</button>`}</main>`;
  };

  /* customer view of bookings only shows their own, even for the admin */


  /* ---------- boot ---------- */
  function boot() {
    loadLocal();
    st.route = location.hash.slice(1) || "home";
    if (!window.firebase || !CFG.apiKey || /PASTE/.test(CFG.apiKey)) {
      TP.error = "not-configured";
      console.warn("[taopo] Firebase not configured — running as a local demo");
      render();
      return;
    }
    firebase.initializeApp(CFG);
    auth = firebase.auth();
    db = firebase.firestore();
    if (window.TAOPO_EMULATOR) {
      auth.useEmulator("http://127.0.0.1:9099");
      db.useEmulator("127.0.0.1", 8080);
    }
    render();
    auth.onAuthStateChanged(u => {
      TP.user = u; TP.uid = u ? u.uid : ""; TP.email = u ? (u.email || "") : "";
      TP.admin = !!(u && u.email && ADMINS.includes(u.email.toLowerCase()));
      TP.ready = true; TP.online = true;
      listen();
      if (u && TP.next) { const n = TP.next; TP.next = ""; goto(n); }
      render();
    });
  }
  boot();
})();
