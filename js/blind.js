// Blind player: plays a YouTube video with the picture, title and controls covered,
// so only the music is heard. Used for the admin account in round 1.
window.Blind = (() => {
  let apiP = null, timer = null;
  const players = [];
  const fmt = s => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  function api() {
    if (window.YT && YT.Player) return Promise.resolve();
    if (!apiP) apiP = new Promise(res => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { if (prev) try { prev(); } catch (e) {} res(); };
      const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(s);
    });
    return apiP;
  }
  function tick() {
    for (const p of players) {
      const box = p._box; if (!box || !p.getCurrentTime) continue;
      const t = p.getCurrentTime(), d = p.getDuration() || 0, st = p.getPlayerState();
      box.querySelector('.bfill').style.width = (d ? t / d * 100 : 0) + '%';
      box.querySelector('.btime').textContent = fmt(t) + ' / ' + fmt(d);
      box.querySelector('.bbtn').textContent = (st === 1 || st === 3) ? '❚❚' : '▶';
    }
  }
  const pauseOthers = me => players.forEach(p => { if (p !== me) try { p.pauseVideo(); } catch (e) {} });

  async function toggle(box) {
    let p = players.find(x => x._box === box);
    if (p) {
      const st = p.getPlayerState();
      if (st === 1 || st === 3) p.pauseVideo(); else { pauseOthers(p); p.playVideo(); }
      return;
    }
    box.querySelector('.bbtn').textContent = '…';
    await api();
    p = await new Promise(res => {
      const pl = new YT.Player(box.querySelector('.bframe'), {
        videoId: box.dataset.yt, host: 'https://www.youtube-nocookie.com',
        playerVars: { autoplay: 1, controls: 0, disablekb: 1, rel: 0, playsinline: 1, iv_load_policy: 3, fs: 0 },
        events: { onReady: () => res(pl), onError: () => { const t = box.querySelector('.btime'); if (t) t.textContent = "This video can't play here, sorry! Tell the admin."; box.querySelector('.bbtn').textContent = '✕'; res(pl); } }
      });
    });
    if (!document.body.contains(box)) { try { p.destroy(); } catch (e) {} return; }
    p._box = box; players.push(p); pauseOthers(p); p.playVideo();
    if (!timer) timer = setInterval(tick, 400);
  }
  function seek(box, frac) {
    const p = players.find(x => x._box === box);
    if (p && p.getDuration) p.seekTo(frac * p.getDuration(), true);
  }
  // Temporarily reveal the video so YouTube's "Skip Ad" button is reachable,
  // then return to hidden automatically. Used only on blind (hidden) cards.
  function peek(box) {
    if (!box) return;
    const btn = box.querySelector('.peek');
    const on = box.classList.toggle('peeking');
    if (btn) btn.textContent = on ? '\uD83D\uDE48 Hide' : '\uD83D\uDC41 Show';
    clearTimeout(box._peekTimer);
    if (on) box._peekTimer = setTimeout(() => {
      box.classList.remove('peeking');
      if (btn) btn.textContent = '\uD83D\uDC41 Show';
    }, 12000);
  }
  function reset() {
    clearInterval(timer); timer = null;
    players.splice(0).forEach(p => { try { if (p._box) clearTimeout(p._box._peekTimer); p.destroy(); } catch (e) {} });
  }
  return { toggle, seek, reset, peek };
})();
