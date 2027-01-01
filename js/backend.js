// Storage layer: Firebase (online) or demo mode (this browser only, used when no Firebase config is set).
// Usernames are never stored: Firebase only sees a scrambled ID made from the username.
window.Backend = (() => {
  const cfg = window.FIREBASE_CONFIG || {};
  const online = !!(cfg.apiKey && cfg.databaseURL && !String(cfg.apiKey).startsWith('PASTE') && window.firebase);
  const idFor = async name => (await VCrypto.sha256hex('vgt-user:' + name.trim().toLowerCase())).slice(0, 40);

  if (online) {
    firebase.initializeApp(cfg);
    const auth = firebase.auth(), db = firebase.database();
    const ready = auth.setPersistence(firebase.auth.Auth.Persistence.SESSION).catch(() => {});
    const msg = e => ({
      'auth/email-already-in-use': 'That username is already taken.',
      'auth/invalid-credential': 'Wrong username or password.',
      'auth/wrong-password': 'Wrong username or password.',
      'auth/user-not-found': 'Wrong username or password.',
      'auth/invalid-login-credentials': 'Wrong username or password.',
      'auth/weak-password': 'Password must be at least 6 characters.',
      'auth/too-many-requests': 'Too many tries. Wait a minute and try again.',
      'auth/network-request-failed': 'No internet connection.'
    }[e && e.code] || 'Something went wrong (' + (e && (e.code || e.message)) + ').');
    const wrap = async f => { try { return await f(); } catch (e) { throw new Error(msg(e)); } };
    return {
      mode: 'firebase',
      async signUp(name, pw) { await ready; const id = await idFor(name); return wrap(async () => (await auth.createUserWithEmailAndPassword(id + '@vgtournament.app', pw)).user.uid); },
      async signIn(name, pw) { await ready; const id = await idFor(name); return wrap(async () => (await auth.signInWithEmailAndPassword(id + '@vgtournament.app', pw)).user.uid); },
      signOut: () => auth.signOut(),
      currentUid: async () => { await ready; await new Promise(r => { const u = auth.onAuthStateChanged(() => { u(); r(); }); }); return auth.currentUser && auth.currentUser.uid; },
      async load(uid) { return (await db.ref('progress/' + uid).get()).val(); },
      async save(uid, box) { await db.ref('progress/' + uid).set(box); },
      async bracketKey() { return (await db.ref('config/bracketKey').get()).val(); },
      async vote(d, uid, v) { await db.ref('votes/' + d + '/' + uid).set(v); },
      async votes(d) { return (await db.ref('votes/' + d).get()).val() || {}; },
      async voteMany(uid, map) { const u = {}; for (const [d, v] of Object.entries(map)) u['votes/' + d + '/' + uid] = v; if (Object.keys(u).length) await db.ref().update(u); },
      async saveRecovery(uid, blob) { await db.ref('recovery/' + uid).set(blob); },
      async allRecovery() { return (await db.ref('recovery').get()).val() || {}; },
      async deleteAccount(uid) { await db.ref('progress/' + uid).remove(); await db.ref('recovery/' + uid).remove(); const u = auth.currentUser; if (u) await u.delete(); }
    };
  }

  // ---- demo mode ----
  const LS = { get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  let uidNow = (() => { try { return sessionStorage.getItem('vgtDemoUid'); } catch (e) { return null; } })();
  const setUid = u => { uidNow = u; try { u ? sessionStorage.setItem('vgtDemoUid', u) : sessionStorage.removeItem('vgtDemoUid'); } catch (e) {} };
  return {
    mode: 'demo',
    async signUp(name, pw) {
      const id = await idFor(name), users = LS.get('vgtDemoUsers') || {};
      if (users[id]) throw new Error('That username is already taken.');
      users[id] = { pw: await VCrypto.sha256hex('pw:' + pw), uid: id.slice(0, 28) };
      LS.set('vgtDemoUsers', users); setUid(users[id].uid); return users[id].uid;
    },
    async signIn(name, pw) {
      const id = await idFor(name), u = (LS.get('vgtDemoUsers') || {})[id];
      if (!u || u.pw !== await VCrypto.sha256hex('pw:' + pw)) throw new Error('Wrong username or password.');
      setUid(u.uid); return u.uid;
    },
    async signOut() { setUid(null); },
    async currentUid() { return uidNow; },
    async load(uid) { return LS.get('vgtDemoProg:' + uid); },
    async save(uid, box) { LS.set('vgtDemoProg:' + uid, box); },
    async bracketKey() { return window.DEMO_BRACKET_KEY || null; },
    async vote(d, uid, v) { const all = LS.get('vgtDemoVotes') || {}; all[d] = all[d] || {}; if (v === null) delete all[d][uid]; else all[d][uid] = v; LS.set('vgtDemoVotes', all); },
    async votes(d) { return (LS.get('vgtDemoVotes') || {})[d] || {}; },
    async voteMany(uid, map) { const all = LS.get('vgtDemoVotes') || {}; for (const [d, v] of Object.entries(map)) { all[d] = all[d] || {}; all[d][uid] = v; } LS.set('vgtDemoVotes', all); },
    async saveRecovery(uid, blob) { const all = LS.get('vgtDemoRecovery') || {}; all[uid] = blob; LS.set('vgtDemoRecovery', all); },
    async allRecovery() { return LS.get('vgtDemoRecovery') || {}; },
    async deleteAccount(uid) {
      const users = LS.get('vgtDemoUsers') || {};
      for (const id of Object.keys(users)) if (users[id].uid === uid) delete users[id];
      LS.set('vgtDemoUsers', users);
      try { localStorage.removeItem('vgtDemoProg:' + uid); } catch (e) {}
      const rec = LS.get('vgtDemoRecovery') || {}; delete rec[uid]; LS.set('vgtDemoRecovery', rec);
      setUid(null);
    }
  };
})();
