// Dark-mode animated night scene, drawn on a small canvas and scaled up with crisp pixels:
// twinkling starfield, a pixel city skyline with flickering windows and blinking neon signs,
// and fireflies drifting up. Runs at a low, choppy frame rate on purpose (retro feel, light on CPU).
(() => {
  const root = document.documentElement;
  const cv = document.querySelector('.nightfx');
  if (!cv || !cv.getContext) return;
  const ctx = cv.getContext('2d');
  const P = 4;                       // one "pixel" = 4 screen pixels
  let W = 0, H = 0, stars = [], city = [], flies = [], signs = [], t = 0;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const STAR_COLS = ['#ffffff', '#ffffff', '#ffffff', '#ffd23f', '#29d3ff', '#ff8fc7'];
  const WIN_COLS = ['#ffd96b', '#ffe9a8', '#8fe9ff'];

  function build() {
    W = Math.ceil(innerWidth / P); H = Math.ceil(innerHeight / P);
    cv.width = W; cv.height = H;
    stars = Array.from({ length: Math.round(W * H / 420) }, () => ({
      x: Math.floor(rnd(0, W)), y: Math.floor(rnd(0, H * 0.7)), c: STAR_COLS[Math.floor(rnd(0, STAR_COLS.length))],
      s: Math.random() < 0.12 ? 2 : 1, ph: rnd(0, 6.3), sp: rnd(0.4, 1.6)
    }));
    // skyline: buildings standing on the horizon line, just above the neon grid
    city = []; signs = [];
    const base = H - 16;
    for (let x = -2; x < W;) {
      const w = Math.floor(rnd(6, 15)), h = Math.floor(rnd(12, 50)), wins = [];
      for (let wy = base - h + 2; wy < base - 1; wy += 3)
        for (let wx = x + 2; wx < x + w - 1; wx += 2) wins.push({ x: wx, y: wy, on: Math.random() < 0.35, c: WIN_COLS[Math.floor(rnd(0, 3))] });
      city.push({ x, w, h, base, wins, ant: Math.random() < 0.25 });
      if (Math.random() < 0.18 && w > 8) signs.push({ x: x + 2, y: base - h - 3, w: w - 4, c: Math.random() < 0.5 ? '#ff3e9a' : '#29d3ff', ph: rnd(0, 6) });
      x += w + Math.floor(rnd(0, 3));
    }
    flies = Array.from({ length: 14 }, () => ({ x: rnd(0, W), y: rnd(H * 0.45, H - 20), vx: rnd(-0.15, 0.15), vy: rnd(-0.25, -0.08), ph: rnd(0, 6.3) }));
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    // stars
    for (const s of stars) {
      const a = 0.35 + 0.65 * Math.max(0, Math.sin(t * s.sp + s.ph));
      ctx.globalAlpha = a; ctx.fillStyle = s.c; ctx.fillRect(s.x, s.y, s.s, s.s);
    }
    ctx.globalAlpha = 1;
    // skyline
    for (const b of city) {
      ctx.fillStyle = '#0e0c2a'; ctx.fillRect(b.x, b.base - b.h, b.w, b.h);
      ctx.fillStyle = '#1c1850'; ctx.fillRect(b.x, b.base - b.h, b.w, 1);           // roof edge
      if (b.ant) { ctx.fillStyle = '#1c1850'; ctx.fillRect(b.x + (b.w >> 1), b.base - b.h - 4, 1, 4);
        if (Math.floor(t * 1.5) % 2) { ctx.fillStyle = '#ff3e5a'; ctx.fillRect(b.x + (b.w >> 1), b.base - b.h - 5, 1, 1); } }
      for (const w of b.wins) if (w.on) { ctx.fillStyle = w.c; ctx.fillRect(w.x, w.y, 1, 1); }
    }
    for (const s of signs) {
      const on = Math.sin(t * 2.2 + s.ph) > -0.6 || Math.random() < 0.02;
      if (!on) continue;
      ctx.fillStyle = s.c; ctx.globalAlpha = 0.9; ctx.fillRect(s.x, s.y, s.w, 2);
      ctx.globalAlpha = 0.25; ctx.fillRect(s.x - 1, s.y - 1, s.w + 2, 4); ctx.globalAlpha = 1;
    }
    // fireflies
    for (const f of flies) {
      const a = 0.3 + 0.7 * Math.max(0, Math.sin(t * 1.3 + f.ph));
      ctx.globalAlpha = a * 0.35; ctx.fillStyle = '#c8ff6b'; ctx.fillRect(Math.round(f.x) - 1, Math.round(f.y) - 1, 3, 3);
      ctx.globalAlpha = a; ctx.fillRect(Math.round(f.x), Math.round(f.y), 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  function step() {
    t += 0.12;
    // a few windows switch on/off each frame
    for (let i = 0; i < 3; i++) {
      const b = city[Math.floor(Math.random() * city.length)];
      if (b && b.wins.length) { const w = b.wins[Math.floor(Math.random() * b.wins.length)]; w.on = !w.on; }
    }
    for (const f of flies) {
      f.x += f.vx + Math.sin(t + f.ph) * 0.12; f.y += f.vy;
      if (f.y < H * 0.35 || f.x < -2 || f.x > W + 2) { f.x = rnd(0, W); f.y = H - rnd(18, 40); }
    }
  }

  build(); draw();
  addEventListener('resize', () => { build(); draw(); });
  setInterval(() => {
    if (root.dataset.theme !== 'dark' || document.hidden) return;
    if (root.classList.contains('noanim')) return;
    step(); draw();
  }, 110);
})();
