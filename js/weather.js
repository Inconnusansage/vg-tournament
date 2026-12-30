// Pixel weather for the background.
// Light mode: clear / rain / storm (rain + lightning) / rainbow, changing every few minutes.
// Dark mode: the night sky gets an occasional shooting star (pure CSS).
// Test a weather with ?weather=rain | storm | rainbow | clear
(() => {
  const root = document.documentElement;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { root.dataset.weather = 'clear'; return; }
  const forced = (location.search.match(/[?&]weather=(\w+)/) || [])[1];
  const pick = () => { const r = Math.random(); return r < 0.45 ? 'clear' : r < 0.67 ? 'rain' : r < 0.80 ? 'storm' : 'rainbow'; };
  const set = w => { root.dataset.weather = w; };
  set(forced || pick());
  if (!forced) setInterval(() => set(pick()), 4 * 60 * 1000);

  // pixel rainbow drawn on a tiny canvas, scaled up with crisp pixels
  const cv = document.querySelector('.rainbow');
  if (cv && cv.getContext) {
    const W = 96, H = 48, ctx = cv.getContext('2d'); cv.width = W; cv.height = H;
    const cols = ['#e0347f', '#f08a24', '#f6d84a', '#4aa84a', '#2d63c8', '#7a4fd6'];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const d = Math.hypot(x + 0.5 - W / 2, y + 0.5 - H);
      const band = Math.floor((46 - d) / 3);
      if (d <= 46 && band >= 0 && band < cols.length) { ctx.fillStyle = cols[band]; ctx.fillRect(x, y, 1, 1); }
    }
  }

  // ----- night (dark mode) -----
  const npick = () => { const r = Math.random(); return r < 0.35 ? 'calm' : r < 0.52 ? 'meteors' : r < 0.69 ? 'aurora' : r < 0.84 ? 'ufo' : 'rain'; };
  const nforced = (location.search.match(/[?&]night=(\w+)/) || [])[1];
  root.dataset.night = nforced || npick();
  if (!nforced) setInterval(() => { root.dataset.night = npick(); }, 4 * 60 * 1000);
  // pixel moon
  const mv = document.querySelector('.nmoon');
  if (mv && mv.getContext) {
    const S = 24, m = mv.getContext('2d'); mv.width = S; mv.height = S;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const d = Math.hypot(x + .5 - 12, y + .5 - 12);
      if (d > 10.5) continue;
      const shade = Math.hypot(x + .5 - 16, y + .5 - 9) < 9 ? '#fff6d8' : '#e6dcb8';
      m.fillStyle = shade; m.fillRect(x, y, 1, 1);
    }
    m.fillStyle = '#cfc39a'; [[8,8,2],[14,14,3],[7,15,2],[15,6,1]].forEach(([x,y,s]) => m.fillRect(x, y, s, s));
  }
  // aurora: pixel bands that wave slowly (redrawn at a low, choppy frame rate)
  const av = document.querySelector('.aurora');
  if (av && av.getContext) {
    const AW = 160, AH = 40, a = av.getContext('2d'); av.width = AW; av.height = AH;
    const cols = ['#3dff9a', '#29d3ff', '#9b6bff'];
    let t = 0;
    setInterval(() => {
      if (root.dataset.night !== 'aurora' || root.dataset.theme !== 'dark' || root.classList.contains('noanim')) return;
      a.clearRect(0, 0, AW, AH); t += 0.15;
      for (let x = 0; x < AW; x++) {
        const base = 14 + Math.sin(x / 13 + t) * 6 + Math.sin(x / 5 - t * 1.7) * 2;
        cols.forEach((c, i) => {
          const y0 = Math.round(base + i * 4), len = 4 + Math.round(3 + Math.sin(x / 9 + t + i) * 3);
          a.globalAlpha = 0.55 - i * 0.12; a.fillStyle = c; a.fillRect(x, y0, 1, len);
        });
      }
      a.globalAlpha = 1;
    }, 160);
  }

  // lightning during storms
  const bolt = document.querySelector('.bolt');
  const strike = () => {
    if (bolt) { bolt.style.left = (8 + Math.random() * 84) + '%'; bolt.style.transform = 'scaleX(' + (Math.random() < 0.5 ? -1 : 1) + ')'; }
    root.classList.add('flashing');
    setTimeout(() => root.classList.remove('flashing'), 140);
    setTimeout(() => { root.classList.add('flashing'); setTimeout(() => root.classList.remove('flashing'), 260); }, 230);
  };
  (function loop() {
    setTimeout(() => { if (root.dataset.weather === 'storm' && root.dataset.theme !== 'dark' && !root.classList.contains('noanim')) strike(); loop(); }, 2500 + Math.random() * 6000);
  })();
})();
