/* Minimal in-browser stand-in for the Firebase compat SDK (auth + firestore), for local testing only.
   Data is shared between tabs through localStorage; the signed-in user is per tab (sessionStorage). */
(function () {
  const DBK = "mock.db", USERS = "mock.users", ME = "mock.me";
  const load = () => JSON.parse(localStorage.getItem(DBK) || "{}");
  const save = d => { localStorage.setItem(DBK, JSON.stringify(d)); notify(); };
  const listeners = new Set();
  function notify() { listeners.forEach(l => l()); }
  window.addEventListener("storage", e => { if (e.key === DBK) notify(); });
  window.__mockWrites = [];

  const authCbs = [];
  let user = JSON.parse(sessionStorage.getItem(ME) || "null");
  const mkUser = u => u && (Object.defineProperty(u, "emailVerified", { configurable: true, get() { return localStorage.getItem("mock.verified." + u.email) === "1"; } }), Object.assign(u, {
    async getIdTokenResult() { return { claims: {} }; }, async getIdToken() { return "t"; },
    async reload() {}, async sendEmailVerification() { localStorage.setItem("mock.verified." + u.email, "1"); window.__verifySent = true; }
  }));
  user = mkUser(user);
  const setUser = u => { u = mkUser(u); user = u; sessionStorage.setItem(ME, JSON.stringify(u)); auth.currentUser = u; setTimeout(() => authCbs.forEach(cb => cb(u)), 10); };
  const err = code => { const e = new Error(code); e.code = code; return e; };
  const auth = {
    currentUser: null,
    useEmulator() {},
    onAuthStateChanged(cb) { auth.currentUser = user; authCbs.push(cb); setTimeout(() => cb(user), 30); return () => {}; },
    async createUserWithEmailAndPassword(em, pw) {
      if (!/@/.test(em)) throw err("auth/invalid-email");
      if ((pw || "").length < 6) throw err("auth/weak-password");
      const us = JSON.parse(localStorage.getItem(USERS) || "{}");
      if (us[em]) throw err("auth/email-already-in-use");
      us[em] = { pw, uid: "u_" + Math.random().toString(36).slice(2, 9) };
      localStorage.setItem(USERS, JSON.stringify(us));
      setUser({ email: em, uid: us[em].uid });
      return { user };
    },
    async signInWithEmailAndPassword(em, pw) {
      const us = JSON.parse(localStorage.getItem(USERS) || "{}");
      if (!us[em] || us[em].pw !== pw) throw err("auth/invalid-credential");
      setUser({ email: em, uid: us[em].uid });
      return { user };
    },
    async sendPasswordResetEmail() {},
    async signOut() { setUser(null); }
  };

  function snapOf(col, filter) {
    const d = load()[col] || {};
    let docs = Object.entries(d).map(([id, v]) => ({ id,ref:docRef(col,id), data: () => JSON.parse(JSON.stringify(v)) }));
    if (filter) docs = docs.filter(x => x.data()[filter[0]] === filter[2]);
    return { docs, empty: !docs.length, size: docs.length, metadata: { fromCache: false, hasPendingWrites: false } };
  }
  function query(col, filter) {
    return {
      where(f, op, v) { return query(col, [f, op, v]); },
      doc(id) { return docRef(col, id); },
      async get() {return snapOf(col, filter)},
      onSnapshot(a, b, c) {
        const next = typeof a === "function" ? a : b;
        let lastJ = null;
        const fire = () => { const s = snapOf(col, filter); const j = JSON.stringify(s.docs.map(x => [x.id, x.data()])); if (j !== lastJ) { lastJ = j; next(s); } };
        listeners.add(fire); setTimeout(fire, 20);
        return () => listeners.delete(fire);
      }
    };
  }
  function docRef(col, id) {
    return {
      _col: col, _id: id,
      collection(sub) { return query(col + "/" + id + "/" + sub, null); },
      async get() { const v = (load()[col] || {})[id]; return { exists: v !== undefined, id, data: () => v && JSON.parse(JSON.stringify(v)) }; },
      async set(data) { const d = load(); (d[col] = d[col] || {})[id] = data; save(d); },
      async update(p) { const d = load(); const cur = ((d[col]||{})[id]); if(!cur) throw Object.assign(new Error("not found"),{code:"not-found"}); d[col][id] = Object.assign({}, cur, p); save(d); },
      async delete() { const d = load(); if (d[col]) delete d[col][id]; save(d); },
      onSnapshot(a, b) {
        const next = typeof a === "function" ? a : b;
        let lastJ = null;
        const fire = () => { const v = (load()[col] || {})[id]; const j = JSON.stringify(v); if (j !== lastJ) { lastJ = j; next({ exists: v !== undefined, id, data: () => v && JSON.parse(JSON.stringify(v)), metadata: { fromCache: false, hasPendingWrites: false } }); } };
        listeners.add(fire); setTimeout(fire, 20);
        return () => listeners.delete(fire);
      }
    };
  }
  const fs = {
    useEmulator() {},
    collection(c) { return query(c, null); },
    async runTransaction(fn) { const tx = { get: r => r.get(), set: (r, d) => r.set(JSON.parse(JSON.stringify(d))), update: (r, d) => r.update(JSON.parse(JSON.stringify(d))), delete: r => r.delete() }; return fn(tx); },
    batch() {
      const ops = [];
      return {
        set(ref, data) { ops.push(["set", ref, JSON.parse(JSON.stringify(data))]); },
        delete(ref) { ops.push(["del", ref]); },
        async commit() {
          await new Promise(r => setTimeout(r, 15));
          const d = load();
          ops.forEach(([t, ref, data]) => {
            window.__mockWrites.push([t, ref._col, ref._id]);
            d[ref._col] = d[ref._col] || {};
            if (t === "set") d[ref._col][ref._id] = data; else delete d[ref._col][ref._id];
          });
          save(d);
        }
      };
    }
  };
  window.firebase = { initializeApp() {}, auth: () => auth, firestore: () => fs };
})();
