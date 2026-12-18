// Грузится ПОСЛЕ кода игры: отправка результатов + мультиплеер (призраки других игроков).
(() => {
  if (!window.MWF || !MWF.tok()) return;

  // ---- результаты забега ----
  let sent = false, t0 = Date.now(), base = { kill: 0, evac: 0, resc: 0, build: 0, sup: 0 };
  const submit = (keepalive) => {
    if (sent || typeof cnt === 'undefined' || !cnt) return;
    sent = true;
    MWF.api('/scores', 'POST', {
      kills: cnt.kill - base.kill, evac: cnt.evac - base.evac, resc: cnt.resc - base.resc,
      build: cnt.build - base.build, sup: cnt.sup - base.sup,
      spec: typeof P !== 'undefined' && P ? P.spec : null, duration: ((Date.now() - t0) / 1000) | 0,
    }, keepalive).catch(() => {});
  };
  const wrap = (name, before) => {
    const orig = window[name]; if (typeof orig !== 'function') return;
    window[name] = function () { before(); return orig.apply(this, arguments); };
  };
  wrap('die', () => submit(false));
  wrap('newGame', () => { sent = false; t0 = Date.now(); base = { kill: 0, evac: 0, resc: 0, build: 0, sup: 0 }; });
  wrap('respawn', () => { sent = false; t0 = Date.now(); base = { ...cnt }; });
  addEventListener('pagehide', () => { if (typeof st !== 'undefined' && st === 'play') submit(true); });

  // ---- мультиплеер ----
  const ov = document.createElement('canvas');
  ov.style.cssText = 'position:fixed;left:0;top:0;pointer-events:none;z-index:3';
  document.body.appendChild(ov);
  const g2 = ov.getContext('2d');
  const others = new Map();
  let ws, retry = 1000;

  function connect() {
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    ws = new WebSocket(`${proto}://${location.host}/ws?token=${encodeURIComponent(MWF.tok())}&room=main`);
    ws.onopen = () => (retry = 1000);
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.t === 's') {
        const o = others.get(m.id) || { rx: m.x, ry: m.y };
        Object.assign(o, { x: m.x, y: m.y, a: m.a, hp: m.hp, n: m.n, sp: m.sp, seen: Date.now() });
        others.set(m.id, o);
      } else if (m.t === 'l') others.delete(m.id);
    };
    ws.onclose = (e) => { others.clear(); if (e.code !== 4401) setTimeout(connect, (retry = Math.min(retry * 2, 15000))); };
  }
  connect();

  setInterval(() => {
    if (ws && ws.readyState === 1 && typeof st !== 'undefined' && st === 'play' && P && !P.dead)
      ws.send(JSON.stringify({ t: 's', x: P.x | 0, y: P.y | 0, a: +P.a.toFixed(2), hp: P.hp | 0, sp: P.spec }));
  }, 66);

  (function frame() {
    requestAnimationFrame(frame);
    if (ov.width !== W || ov.height !== H) { ov.width = W; ov.height = H; }
    g2.clearRect(0, 0, W, H);
    if (typeof st === 'undefined' || (st !== 'play' && st !== 'pause')) return;
    const now = Date.now();
    for (const [id, o] of others) {
      if (now - o.seen > 3000) { others.delete(id); continue; }
      o.rx += (o.x - o.rx) * 0.3; o.ry += (o.y - o.ry) * 0.3;
      const X = (o.rx - cam.x) * cam.z + W / 2, Y = (o.ry - cam.y) * cam.z + H / 2;
      if (X < -40 || X > W + 40 || Y < -40 || Y > H + 40) continue;
      g2.save(); g2.translate(X, Y); g2.scale(cam.z, cam.z);
      g2.rotate(o.a); g2.fillStyle = '#4aa3ff'; g2.strokeStyle = '#fff'; g2.lineWidth = 2;
      g2.beginPath(); g2.arc(0, 0, 9, 0, 6.3); g2.fill(); g2.stroke();
      g2.fillRect(6, -2, 16, 4); g2.restore();
      g2.fillStyle = '#9fd0ff'; g2.font = '12px Consolas'; g2.textAlign = 'center';
      g2.fillText(`${o.n} (${o.hp})`, X, Y - 18 * cam.z);
    }
  })();
})();
