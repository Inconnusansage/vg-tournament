(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = n => n.toLocaleString('en-US');
  const SS = { get: k => { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch (e) {} } };

  let isAdmin = false, bracketRaw = null;
  let uid = null, key = null, salt = null, prog = null, groups = null, total = 0, saveTimer = null, dirty = false, mode = 'in';

  const show = v => { for (const s of ['loginView', 'loadView', 'gameView']) $(s).hidden = s !== v; };
  const loading = m => { $('loadMsg').textContent = m; show('loadView'); };

  // ---------- theme ----------
  const setTheme = t => { document.documentElement.dataset.theme = t; try { localStorage.setItem('vgtTheme', t); } catch (e) {} };
  $('themeBtn').onclick = () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');

  // ---------- settings ----------
  const radios = n => [...document.querySelectorAll(`#setDlg input[name=${n}]`)];
  $('setBtn').onclick = () => {
    const root = document.documentElement;
    radios('names').forEach(r => { r.checked = r.value === ((prog && prog.blind) || 'always'); r.disabled = !prog; });
    $('namesNote').textContent = prog ? 'Saved with your account.' + (isAdmin ? ' Admin: round 1 always stays hidden.' : '') : 'Log in to change this.';
    radios('anim').forEach(r => r.checked = r.value === (root.classList.contains('noanim') ? 'off' : 'on'));
    radios('theme').forEach(r => r.checked = r.value === (root.dataset.theme === 'dark' ? 'dark' : 'light'));
    $('dangerSet').hidden = !prog;
    $('delNote').textContent = ''; delArm = false; clearTimeout(delTimer);
    $('delAcctBtn').textContent = 'Delete my account'; $('delAcctBtn').classList.remove('armed');
    $('setDlg').showModal();
  };

  // ---------- delete my own account ----------
  let delArm = false, delTimer = null;
  $('delAcctBtn').onclick = async () => {
    if (!delArm) {
      delArm = true;
      $('delAcctBtn').textContent = 'Click again to confirm — permanent';
      $('delAcctBtn').classList.add('armed');
      delTimer = setTimeout(() => { delArm = false; $('delAcctBtn').textContent = 'Delete my account'; $('delAcctBtn').classList.remove('armed'); }, 5000);
      return;
    }
    clearTimeout(delTimer); delArm = false;
    $('delAcctBtn').disabled = true; $('delNote').textContent = 'Deleting…';
    try {
      await Backend.deleteAccount(uid);
      SS.set('vgtKey', null); SS.set('vgtSalt', null); SS.set('vgtName', null);
      uid = key = prog = null;
      $('setDlg').close();
      $('who').hidden = $('logoutBtn').hidden = $('recoverBtn').hidden = true;
      setMode('in'); show('loginView');
    } catch (e) {
      $('delNote').textContent = (e && e.code === 'auth/requires-recent-login')
        ? 'For security, log off and back on, then delete again.'
        : 'Could not delete (' + (e && (e.code || e.message)) + ').';
      $('delAcctBtn').textContent = 'Delete my account'; $('delAcctBtn').classList.remove('armed');
    } finally { $('delAcctBtn').disabled = false; }
  };
  $('setDlg').addEventListener('change', e => {
    const r = e.target; if (r.type !== 'radio') return;
    if (r.name === 'names' && prog) { prog.blind = r.value; queueSave(); if (groups) render(); }
    if (r.name === 'anim') { document.documentElement.classList.toggle('noanim', r.value === 'off'); try { localStorage.setItem('vgtAnim', r.value); } catch (e) {} }
    if (r.name === 'theme') setTheme(r.value);
  });

  // ---------- login ----------
  for (const b of document.querySelectorAll('.tab')) b.onclick = () => setMode(b.dataset.mode);
  function setMode(m) {
    mode = m;
    for (const b of document.querySelectorAll('.tab')) b.classList.toggle('on', b.dataset.mode === m);
    $('pass2Row').hidden = $('upNote').hidden = $('pwWarn').hidden = m !== 'up';
    $('pass2').required = m === 'up';
    $('pass').autocomplete = m === 'up' ? 'new-password' : 'current-password';
    $('loginBtn').textContent = m === 'up' ? 'Create account' : 'Log in';
    $('loginErr').textContent = '';
  }
  $('loginForm').onsubmit = async e => {
    e.preventDefault();
    const name = $('user').value.trim(), pw = $('pass').value;
    $('loginErr').textContent = '';
    if (!/^[\w.\- ]{3,30}$/.test(name)) return ($('loginErr').textContent = 'Username: 3 to 30 letters, numbers, spaces, . - or _');
    if (mode === 'up' && pw !== $('pass2').value) return ($('loginErr').textContent = 'The two passwords are different.');
    $('loginBtn').disabled = true;
    try {
      loading(mode === 'up' ? 'Creating your account…' : 'Logging in…');
      uid = mode === 'up' ? await Backend.signUp(name, pw) : await Backend.signIn(name, pw);
      loading('Unlocking your progress…');
      const box = await Backend.load(uid);
      if (box && box.salt) {
        salt = box.salt; key = await VCrypto.deriveKey(pw, salt);
        try { prog = await VCrypto.decryptJSON(key, box); }
        catch (err) { throw new Error("Your progress couldn't be unlocked with this password."); }
      } else {
        salt = VCrypto.newSalt(); key = await VCrypto.deriveKey(pw, salt);
        prog = { v: 1, picks: {}, hist: [] };
        await saveNow();
      }
      if (mode === 'up') { try { await Backend.saveRecovery(uid, await VVault.encrypt({ u: name, p: pw, t: Date.now() })); } catch (e) { console.warn('recovery save', e); } }
      SS.set('vgtKey', await VCrypto.exportRaw(key)); SS.set('vgtSalt', salt); SS.set('vgtName', name);
      $('pass').value = $('pass2').value = '';
      await enter(name);
    } catch (err) {
      await Backend.signOut().catch(() => {});
      show('loginView'); $('loginErr').textContent = err.message;
    } finally { $('loginBtn').disabled = false; }
  };

  $('logoutBtn').onclick = async () => {
    loading('Saving…');
    try { await saveNow(); } catch (e) {}
    await Backend.signOut();
    SS.set('vgtKey', null); SS.set('vgtSalt', null); SS.set('vgtName', null);
    uid = key = prog = null;
    $('who').hidden = $('logoutBtn').hidden = $('recoverBtn').hidden = true;
    setMode('in'); show('loginView');
  };

  // ---------- admin: recover stored passwords (needs the private key file) ----------
  let recRows = [];
  $('recoverBtn').onclick = () => { $('recErr').textContent = ''; $('recBody').innerHTML = ''; $('recActions').hidden = true; $('recKey').value = ''; recRows = []; $('recDlg').showModal(); };
  $('recKey').addEventListener('change', async e => {
    const file = e.target.files && e.target.files[0]; if (!file) return;
    $('recErr').textContent = ''; $('recBody').innerHTML = '<p class="muted small">Unlocking…</p>'; $('recActions').hidden = true;
    let priv;
    try { priv = JSON.parse(await file.text()); } catch (err) { $('recBody').innerHTML = ''; $('recErr').textContent = "That file isn't a valid key."; return; }
    try {
      const all = await Backend.allRecovery();
      const rows = [];
      for (const [uid, blob] of Object.entries(all)) {
        try { const r = await VVault.decrypt(priv, blob); rows.push({ u: r.u, p: r.p, t: r.t }); }
        catch (err) { rows.push({ u: '(could not decrypt)', p: '', t: blob && blob.t }); }
      }
      rows.sort((a, b) => (a.u || '').localeCompare(b.u || ''));
      recRows = rows;
      if (!rows.length) { $('recBody').innerHTML = '<p class="muted small">No stored accounts yet. New sign-ups will appear here.</p>'; return; }
      const ok = rows.filter(r => r.p !== '').length;
      $('recBody').innerHTML = `<p class="muted small">${ok} of ${rows.length} unlocked.</p><table class="rectab"><tr><th>Username</th><th>Password</th></tr>` +
        rows.map(r => `<tr><td>${esc(r.u)}</td><td>${esc(r.p)}</td></tr>`).join('') + '</table>';
      $('recActions').hidden = false;
    } catch (err) { $('recBody').innerHTML = ''; $('recErr').textContent = 'Wrong key, or the list could not be read.'; console.warn(err); }
  });
  $('recDownload').onclick = () => {
    const blob = new Blob([JSON.stringify(recRows, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = 'vgt-passwords-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  // ---------- bracket ----------
  async function loadBracket() {
    const k = await Backend.bracketKey(); bracketRaw = k;
    if (!k) throw new Error("The tournament isn't open yet (no bracket key in Firebase).");
    const box = await (await fetch('data/bracket.enc.json', { cache: 'no-cache' })).json();
    const data = await VCrypto.decryptJSON(await VCrypto.importRaw(k), box);
    groups = data.groups; total = Engine.totalDuels(groups);
  }

  async function enter(name) {
    loading('Loading the tournament…');
    if (!groups) await loadBracket();
    isAdmin = String(name).trim().toLowerCase() === 'admin';
    $('recoverBtn').hidden = !isAdmin;
    $('who').textContent = name; $('who').hidden = $('logoutBtn').hidden = false;
    $('totalN').textContent = fmt(total);
    show('gameView'); render(); setSave('Saved');
    syncVotes();
  }

  // ---------- count every earlier pick as a vote (picks made before votes existed, or on another device) ----------
  async function syncVotes() {
    try {
      const keys = Object.keys(prog.picks || {}); if (!keys.length || !bracketRaw) return;
      const map = {};
      for (const k of keys) {
        const songs = k.split('-').map(Number), i = songs.indexOf(prog.picks[k]);
        if (i >= 0) map[await VCrypto.duelId(bracketRaw, k)] = i;
      }
      const ents = Object.entries(map);
      for (let s = 0; s < ents.length; s += 400) await Backend.voteMany(uid, Object.fromEntries(ents.slice(s, s + 400)));
    } catch (e) { console.warn('vote sync', e); }
  }

  // ---------- saving ----------
  const setSave = t => { $('saveState').textContent = t; };
  async function saveNow() {
    clearTimeout(saveTimer); saveTimer = null;
    prog.t = Date.now();
    const box = await VCrypto.encryptJSON(key, prog);
    box.salt = salt;
    await Backend.save(uid, box);
    dirty = false;
  }
  function queueSave() {
    dirty = true; setSave('Saving…');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      try { await saveNow(); setSave('Saved ✓'); }
      catch (e) { setSave('Not saved, retrying…'); setTimeout(queueSave, 5000); }
    }, 900);
  }
  const flush = () => { if (dirty && key) saveNow().catch(() => {}); };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
  window.addEventListener('pagehide', flush);

  // ---------- game ----------
  const song = n => (window.SONGS[n] || ['?', 'Unknown song #' + n, '']);
  function labels(c) {
    if (c.stage === 'group') {
      const tri = c.songs.length === 3 ? ' · 1v1v1' : '';
      return [`Group ${c.group + 1} of ${groups.length}`, `${c.half ? 'Right' : 'Left'} half · Round ${c.round} (${c.size} songs) · Duel ${c.idx + 1} of ${c.count}${tri}`];
    }
    if (c.stage === 'groupFinal') return [`Group ${c.group + 1} of ${groups.length}`, 'Group final'];
    if (c.size === 3) return ['Final stage', 'Grand final · 1v1v1'];
    if (c.size === 2) return ['Final stage', 'Grand final'];
    return ['Final stage', `Round ${c.round} (${c.size} songs) · Duel ${c.idx + 1} of ${c.count}${c.songs.length === 3 ? ' · 1v1v1' : ''}`];
  }

  let sim = null, lastBlind = false, activeSeg = null, shownDuel = null;
  // after each pick: show the duel's songs (if they were hidden) and what everyone voted
  let revealSeq = 0;
  const showReveal = (songs, win, names) => {
    const box = $('reveal'), my = ++revealSeq;
    if (!songs) { box.hidden = true; return; }
    const sorted = songs.slice().sort((a, b) => a - b);
    const row = (n, pct, cnt) => {
      const [g, s] = song(n);
      const label = names ? `${esc(s)} <span class="muted">· ${esc(g)}</span>` : `Song ${'ABC'[songs.indexOf(n)]}`;
      return `<div class="rv${n === win ? ' win' : ''}"><div class="rvt">${n === win ? '★ ' : ''}${label}</div>` +
        `<div class="vbar"><i style="width:${pct == null ? 0 : pct}%"></i></div><span class="vpct">${pct == null ? '…' : pct + '%'}</span></div>`;
    };
    const paint = (counts, total) => {
      box.innerHTML = `<b>${names ? 'Last duel revealed' : 'Last duel'} · ${total == null ? 'counting votes…' : total + ' vote' + (total === 1 ? '' : 's')}</b>` +
        songs.map(n => row(n, total ? Math.round(100 * (counts[sorted.indexOf(n)] || 0) / total) : (total === 0 ? 0 : null))).join('');
      box.hidden = false;
    };
    paint({}, null);
    (async () => {
      try {
        const d = await VCrypto.duelId(bracketRaw, sorted.join('-'));
        await Backend.vote(d, uid, sorted.indexOf(win));
        const all = await Backend.votes(d), counts = {};
        let total = 0;
        for (const v of Object.values(all)) if (typeof v === 'number') { counts[v] = (counts[v] || 0) + 1; total++; }
        if (my === revealSeq) paint(counts, total);
      } catch (e) { if (my === revealSeq) { box.querySelector('b').textContent = names ? 'Last duel revealed' : 'Last duel'; } console.warn(e); }
    })();
  };
  const unvote = async songs => { try { const s = songs.slice().sort((a, b) => a - b); await Backend.vote(await VCrypto.duelId(bracketRaw, s.join('-')), uid, null); } catch (e) {} };
  function render() {
    sim = Engine.simulate(groups, prog.picks);
    let doneAll = 0;
    for (let gi = 0; gi < groups.length; gi++) doneAll += Engine.browseGroup(groups[gi], prog.picks).done;
    doneAll += Engine.browseFinal(sim.winners, groups.length, prog.picks).done;
    $('doneN').textContent = fmt(doneAll);
    $('barFill').style.width = (doneAll / total * 100).toFixed(2) + '%';
    $('undoBtn').disabled = !prog.hist.length;
    let c = null;
    if (typeof activeSeg === 'number') { c = Engine.nextInGroup(groups, activeSeg, prog.picks); if (!c) activeSeg = null; }
    if (!c) c = sim.current;
    shownDuel = c;
    $('champ').hidden = !!c;
    $('duel').hidden = !c;
    if (!c) {
      const [g, s] = song(sim.champion);
      $('whereGroup').textContent = 'Tournament complete'; $('whereRound').textContent = '';
      $('champ').innerHTML = `<div class="trophy">🏆</div><h2>Your champion</h2><p class="big">${esc(s)}</p><p class="muted">${esc(g)}</p>`;
      return;
    }
    const [a, b] = labels(c);
    $('whereGroup').textContent = a; $('whereRound').textContent = b;
    $('duel').className = 'duel n' + c.songs.length;
    Blind.reset();
    const bm = prog.blind || 'always';
    const r1 = c.stage === 'group' && c.round === 1;
    const blind = bm === 'always' || ((bm === 'r1' || isAdmin) && r1);
    lastBlind = blind;
    $('duel').innerHTML = c.songs.map((n, i) => {
      const [g, s, yt] = song(n);
      if (blind) {
        const L = 'ABC'[i];
        const bm = yt
          ? `<div class="thumb bl" data-yt="${esc(yt)}"><div class="bframe"></div><div class="cover"><button class="bbtn" aria-label="Play song ${L}">▶</button><div class="bbar"><i class="bfill"></i></div><span class="btime">0:00</span></div><button class="peek" type="button" aria-label="Show video to skip an ad">👁 Show</button></div>`
          : `<div class="thumb none">No video for this song</div>`;
        return `<article class="card"><div class="tag">${L}</div>${bm}<h3>Song ${L}</h3><p class="muted">Name hidden</p><button class="primary pick" data-n="${n}">Pick song ${L}</button></article>`;
      }
      const media = yt
        ? `<button class="thumb" data-yt="${esc(yt)}" aria-label="Play ${esc(s)}"><img loading="lazy" alt="" src="https://i.ytimg.com/vi/${esc(yt)}/hqdefault.jpg"><span class="play">▶</span></button>`
        : `<a class="thumb none" target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=${encodeURIComponent(g + ' ' + s + ' ost')}">No video yet. Search on YouTube ↗</a>`;
      return `<article class="card"><div class="tag">${'ABC'[i]}</div>${media}<h3>${esc(s)}</h3><p class="muted">${esc(g)}</p><button class="primary pick" data-n="${n}">Pick this one</button></article>`;
    }).join(c.songs.length === 2 ? '<div class="vs">VS</div>' : '');
  }

  $('duel').addEventListener('click', e => {
    const pk = e.target.closest('.peek');
    if (pk) { Blind.peek(pk.closest('.bl')); return; }
    const bb = e.target.closest('.bbtn');
    if (bb) { Blind.toggle(bb.closest('.bl')); return; }
    const bar = e.target.closest('.bbar');
    if (bar) { const r = bar.getBoundingClientRect(); Blind.seek(bar.closest('.bl'), (e.clientX - r.left) / r.width); return; }
    const cov = e.target.closest('.thumb.bl');
    if (cov) { Blind.toggle(cov); return; }   // a click anywhere on a hidden card only plays/pauses
    const t = e.target.closest('.thumb[data-yt]:not(.bl)');
    if (t) {
      t.outerHTML = `<div class="thumb"><iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(t.dataset.yt)}?autoplay=1&rel=0" title="YouTube video" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>`;
      return;
    }
    const p = e.target.closest('.pick');
    if (p && shownDuel) {
      const k = Engine.key(shownDuel.songs);
      const was = shownDuel.songs.slice(), wasBlind = lastBlind;
      prog.picks[k] = +p.dataset.n; prog.hist.push(k);
      showReveal(was, +p.dataset.n, wasBlind);
      queueSave(); render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  });
  $('undoBtn').onclick = () => {
    const k = prog.hist.pop(); if (!k) return;
    unvote(k.split('-').map(Number));
    delete prog.picks[k]; showReveal(null); queueSave(); render();
  };
  // ---------- Groups menu: browse groups, rounds and past duels (with everyone's votes) ----------
  let gView = null;   // null = list of groups, number = group index, 'final' = final stage
  const gData = gi => gi === 'final' ? Engine.browseFinal(sim.winners, groups.length, prog.picks) : Engine.browseGroup(groups[gi], prog.picks);
  const curKey = () => shownDuel ? Engine.key(shownDuel.songs) : '';
  function grpList() {
    gView = null; $('grpBack').hidden = true; $('grpTitle').textContent = 'Groups';
    const tiles = groups.map((g, gi) => {
      const d = gData(gi), pc = Math.round(100 * d.done / d.total), [wg, ws] = d.winner !== undefined ? song(d.winner) : [];
      const here = shownDuel && shownDuel.group === gi;
      return `<button class="gtile${here ? ' here' : ''}${d.done === d.total ? ' full' : ''}" data-g="${gi}"><b>Group ${gi + 1}</b><span class="gsz">${g.length} songs</span>` +
        `<span class="mbar"><i style="width:${pc}%"></i></span><span class="gcount">${d.done} / ${d.total}${here ? ' · you are here' : ''}</span>` +
        (ws ? `<span class="gwin">★ ${esc(ws)}</span>` : '') + '</button>';
    }).join('');
    const f = gData('final'), fpc = Math.round(100 * f.done / f.total);
    $('grpBody').innerHTML = `<div class="ggrid">${tiles}<button class="gtile final" data-g="final"><b>Final stage</b><span class="gsz">${groups.length} group winners</span><span class="mbar"><i style="width:${fpc}%"></i></span><span class="gcount">${f.done} / ${f.total}</span></button></div>`;
  }
  function grpOpen(gi) {
    gView = gi; $('grpBack').hidden = false;
    const d = gData(gi), ck = curKey();
    $('grpTitle').textContent = gi === 'final' ? 'Final stage' : `Group ${gi + 1}`;
    const next = gi === 'final' ? (sim.current && sim.current.stage === 'final' ? sim.current : null) : Engine.nextInGroup(groups, gi, prog.picks);
    const playBtn = next ? `<button class="primary playseg" data-g="${gi}">▶ ${gi === 'final' ? 'Play the final stage' : 'Play this group'}</button>` : '';
    if (!d.secs.length) { $('grpBody').innerHTML = playBtn + '<p class="muted">Not reached yet. The match-ups appear here as you play.</p>'; return; }
    $('grpBody').innerHTML = playBtn + `<div class="mbar big"><i style="width:${Math.round(100 * d.done / d.total)}%"></i></div><p class="muted small">${d.done} of ${d.total} duels picked. Click a picked duel to see the songs and what everyone voted.</p>` +
      d.secs.map((s, si) => `<h3 class="rsec">${esc(s.label)} <span class="muted">(${s.size} songs)</span></h3><div class="dgrid">` +
        s.duels.map((x, di) => {
          const k = Engine.key(x.songs), cur = k === ck, picked = x.pick !== undefined;
          return `<button class="dbtn${picked ? ' done' : ''}${cur ? ' cur' : ''}" ${picked ? `data-k="${k}" data-w="${x.pick}"` : 'disabled'} title="${picked ? 'See this duel' : cur ? 'This is your next duel' : 'Not played yet'}">Duel ${di + 1}${x.songs.length === 3 ? ' · 1v1v1' : ''}${picked ? ' ✓' : cur ? ' ▶' : ''}</button>`;
        }).join('') + '</div><div class="dsee" id="dsee' + si + '" hidden></div>').join('');
  }
  async function grpDuel(btn) {
    const box = btn.parentElement.nextElementSibling, songs = btn.dataset.k.split('-').map(Number), win = +btn.dataset.w;
    document.querySelectorAll('#grpBody .dbtn.on').forEach(b => b.classList.remove('on')); btn.classList.add('on');
    document.querySelectorAll('#grpBody .dsee').forEach(b => { if (b !== box) b.hidden = true; });
    const paint = (counts, total) => {
      box.innerHTML = `<b>${btn.textContent.replace(/[✓▶]/g, '').trim()} · ${total == null ? 'counting votes…' : total + ' vote' + (total === 1 ? '' : 's')}</b>` + songs.map((n, i) => {
        const [g, s] = song(n), pct = total ? Math.round(100 * (counts[i] || 0) / total) : (total === 0 ? 0 : null);
        return `<div class="rv${n === win ? ' win' : ''}"><div class="rvt">${n === win ? '★ ' : ''}${esc(s)} <span class="muted">· ${esc(g)}</span></div><div class="vbar"><i style="width:${pct || 0}%"></i></div><span class="vpct">${pct == null ? '…' : pct + '%'}</span></div>`;
      }).join('');
      box.hidden = false;
    };
    paint({}, null);
    try {
      const all = await Backend.votes(await VCrypto.duelId(bracketRaw, songs.join('-'))), counts = {};
      let total = 0; for (const v of Object.values(all)) if (typeof v === 'number') { counts[v] = (counts[v] || 0) + 1; total++; }
      paint(counts, total);
    } catch (e) { paint({}, 0); }
  }
  $('histBtn').onclick = () => { grpList(); $('grpDlg').showModal(); };
  $('grpBack').onclick = () => grpList();
  $('grpBody').addEventListener('click', e => {
    const ps = e.target.closest('.playseg'); if (ps) { activeSeg = ps.dataset.g === 'final' ? null : +ps.dataset.g; $('grpDlg').close(); render(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    const t = e.target.closest('.gtile'); if (t) { grpOpen(t.dataset.g === 'final' ? 'final' : +t.dataset.g); $('grpDlg').scrollTop = 0; return; }
    const d = e.target.closest('.dbtn[data-k]'); if (d) grpDuel(d);
  });

  // ---------- start ----------
  (async () => {
    $('demoNote').hidden = Backend.mode !== 'demo';
    loading('Loading…');
    try {
      const u = await Backend.currentUid(), raw = SS.get('vgtKey');
      if (u && raw) {
        uid = u; salt = SS.get('vgtSalt'); key = await VCrypto.importRaw(raw);
        const box = await Backend.load(uid);
        prog = box && box.salt ? await VCrypto.decryptJSON(key, box) : { v: 1, picks: {}, hist: [] };
        return await enter(SS.get('vgtName') || '');
      }
      if (u) await Backend.signOut();
    } catch (e) { console.warn(e); }
    setMode('in'); show('loginView');
  })();
})();
