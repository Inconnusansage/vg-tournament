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
  return { key, halves, roundDuels, totalDuels, simulate };
})();
