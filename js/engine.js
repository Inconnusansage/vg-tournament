// Tournament engine.
// Group of 96: left half = songs 1-48, right half = 49-96.
// Group of 100: left half = 1-48 + 97-98, right half = 49-96 + 99-100.
// In a round, songs play in pairs (1v2, 3v4, ...). If a round has an odd number of songs,
// the last three play a 1v1v1. Each half ends with one winner; the two half winners play the group final.
// The 50 group winners then play one more bracket (same rules) down to the champion.
window.Engine = (() => {
  const key = songs => songs.slice().sort((a, b) => a - b).join('-');

  function halves(g) {
    if (g.length === 100) return [g.slice(0, 48).concat(g.slice(96, 98)), g.slice(48, 96).concat(g.slice(98, 100))];
    const h = g.length / 2;
    return [g.slice(0, h), g.slice(h)];
  }
  function roundDuels(list) {
    const n = list.length, d = [];
    if (n < 2) return d;
    const pairs = n % 2 ? (n - 3) / 2 : n / 2;
    for (let i = 0; i < pairs; i++) d.push([list[2 * i], list[2 * i + 1]]);
    if (n % 2) d.push(list.slice(n - 3));
    return d;
  }
  // number of duels needed to bring n songs down to 1
  function duelsFor(n) { let c = 0; while (n > 1) { const d = roundDuels(new Array(n).fill(0)); c += d.length; n = d.length; } return c; }
  function totalDuels(groups) {
    let t = 0;
    for (const g of groups) { const [a, b] = halves(g); t += duelsFor(a.length) + duelsFor(b.length) + 1; }
    return t + duelsFor(groups.length);
  }

  // Walks the whole tournament with the player's picks; stops at the first duel not picked yet.
  function simulate(groups, picks) {
    let done = 0;
    const winners = [];
    const pickOf = d => { const w = picks[key(d)]; return d.includes(w) ? w : undefined; };

    for (let gi = 0; gi < groups.length; gi++) {
      const hs = halves(groups[gi]).map(h => h.slice());
      let round = 1;
      while (hs.some(h => h.length > 1)) {
        for (let hi = 0; hi < hs.length; hi++) {
          if (hs[hi].length < 2) continue;
          const ds = roundDuels(hs[hi]), next = [];
          for (let di = 0; di < ds.length; di++) {
            const w = pickOf(ds[di]);
            if (w === undefined) return { done, winners, current: { songs: ds[di], stage: 'group', group: gi, half: hi, round, size: hs[hi].length, idx: di, count: ds.length } };
            next.push(w); done++;
          }
          hs[hi] = next;
        }
        round++;
      }
      const fin = [hs[0][0], hs[1][0]];
      const w = pickOf(fin);
      if (w === undefined) return { done, winners, current: { songs: fin, stage: 'groupFinal', group: gi } };
      done++; winners.push(w);
    }
    let list = winners.slice(), round = 1;
    while (list.length > 1) {
      const ds = roundDuels(list), next = [];
      for (let di = 0; di < ds.length; di++) {
        const w = pickOf(ds[di]);
        if (w === undefined) return { done, winners, current: { songs: ds[di], stage: 'final', round, size: list.length, idx: di, count: ds.length } };
        next.push(w); done++;
      }
      list = next; round++;
    }
    return { done, winners, champion: list[0], current: null };
  }
  // For the Groups menu: every duel of a group whose two (or three) songs are already known,
  // in play order (round by round, left half then right half), with the player's pick if any.
  function rounds(list, picks) {
    const out = [];
    while (list.length > 1) {
      const ds = roundDuels(list), r = { size: list.length, duels: [] }, next = [];
      let open = false;
      for (const d of ds) { const w = picks[key(d)]; const p = d.includes(w) ? w : undefined; r.duels.push({ songs: d, pick: p }); if (p === undefined) open = true; else next.push(p); }
      out.push(r);
      if (open) return { rounds: out, winner: undefined };
      list = next;
    }
    return { rounds: out, winner: list[0] };
  }
  function browseGroup(g, picks) {
    const [a, b] = halves(g), A = rounds(a, picks), B = rounds(b, picks), secs = [];
    const n = Math.max(A.rounds.length, B.rounds.length);
    for (let i = 0; i < n; i++) {
      if (A.rounds[i]) secs.push({ label: `Round ${i + 1} · Left half`, ...A.rounds[i] });
      if (B.rounds[i]) secs.push({ label: `Round ${i + 1} · Right half`, ...B.rounds[i] });
    }
    let winner;
    if (A.winner !== undefined && B.winner !== undefined) {
      const d = [A.winner, B.winner], w = picks[key(d)], p = d.includes(w) ? w : undefined;
      secs.push({ label: 'Group final', size: 2, duels: [{ songs: d, pick: p }] }); winner = p;
    }
    const total = duelsFor(a.length) + duelsFor(b.length) + 1;
    const done = secs.reduce((t, s) => t + s.duels.filter(d => d.pick !== undefined).length, 0);
    return { secs, total, done, winner };
  }
  function browseFinal(winners, nGroups, picks) {
    const total = duelsFor(nGroups);
    if (winners.length < nGroups) return { secs: [], total, done: 0, winner: undefined };
    const R = rounds(winners, picks);
    const secs = R.rounds.map((r, i) => ({ label: r.size <= 3 ? 'Grand final' : `Final stage · Round ${i + 1}`, ...r }));
    return { secs, total, done: secs.reduce((t, s) => t + s.duels.filter(d => d.pick !== undefined).length, 0), winner: R.winner };
  }
  // First duel of one group that is reachable but not picked yet (same shape as simulate().current), or null if the group is done.
  function nextInGroup(groups, gi, picks) {
    const pickOf = d => { const w = picks[key(d)]; return d.includes(w) ? w : undefined; };
    const hs = halves(groups[gi]).map(h => h.slice());
    let round = 1;
    while (hs.some(h => h.length > 1)) {
      for (let hi = 0; hi < hs.length; hi++) {
        if (hs[hi].length < 2) continue;
        const ds = roundDuels(hs[hi]), next = [];
        for (let di = 0; di < ds.length; di++) {
          const w = pickOf(ds[di]);
          if (w === undefined) return { songs: ds[di], stage: 'group', group: gi, half: hi, round, size: hs[hi].length, idx: di, count: ds.length };
          next.push(w);
        }
        hs[hi] = next;
      }
      round++;
    }
    const fin = [hs[0][0], hs[1][0]];
    if (pickOf(fin) === undefined) return { songs: fin, stage: 'groupFinal', group: gi };
    return null;
  }
  return { key, halves, roundDuels, totalDuels, simulate, browseGroup, browseFinal, nextInGroup };
})();
