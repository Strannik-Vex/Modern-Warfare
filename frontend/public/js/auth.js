// Вход, облачная синхронизация настроек/сохранений, лидерборд. Грузится ДО кода игры.
(() => {
  const TK = 'mwfToken', NK = 'mwfUser';
  const tok = () => localStorage.getItem(TK);

  async function api(path, method = 'GET', body, keepalive = false) {
    const r = await fetch('/api' + path, {
      method, keepalive,
      headers: { 'Content-Type': 'application/json', ...(tok() ? { Authorization: 'Bearer ' + tok() } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (r.status === 401 && tok()) { hardLogout(); return; }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'Ошибка ' + r.status);
    return j;
  }
  function hardLogout() {
    ['mwfToken', 'mwfUser', 'mwfS', 'mwfSave'].forEach((k) => localStorage.removeItem(k));
    location.reload();
  }
  const last = { S: null, V: null };
  async function flush() {
    try {
      const s = localStorage.mwfS, v = localStorage.mwfSave;
      if (s && s !== last.S) { await api('/settings', 'PUT', { data: JSON.parse(s) }); last.S = s; }
      if (v && v !== last.V) { await api('/save', 'PUT', { data: JSON.parse(v) }); last.V = v; }
    } catch (e) { /* повторим в следующий тик */ }
  }
  async function logout() { await flush(); hardLogout(); }
  window.MWF = { api, tok, logout, user: () => localStorage.getItem(NK) };

  const css = document.createElement('style');
  css.textContent = `
  #mwf-ov{position:fixed;inset:0;z-index:50;background:rgba(10,12,7,.96);display:flex;align-items:center;justify-content:center}
  .mwf-box{background:#1c2016;border:1px solid #76864f;padding:18px 22px;min-width:300px;color:#d3d9bd;font:13px Consolas,monospace}
  .mwf-box h2{margin:0 0 10px;color:#b9c97c;font-size:17px}
  .mwf-box input{display:block;width:100%;box-sizing:border-box;margin:6px 0}
  .mwf-err{color:#e06a5a;min-height:16px}
  #mwf-bar{position:fixed;right:8px;bottom:8px;z-index:20;background:rgba(28,32,22,.85);border:1px solid #76864f;padding:3px 8px;color:#d3d9bd;font:12px Consolas,monospace}
  #mwf-bar button{padding:2px 7px;margin-left:4px}
  .mwf-box table{border-collapse:collapse;width:100%}.mwf-box td,.mwf-box th{padding:2px 8px;text-align:left}`;
  document.head.appendChild(css);

  const mk = (html, id) => { const d = document.createElement('div'); d.id = id; d.innerHTML = html; document.body.appendChild(d); return d; };

  if (!tok()) {
    // пока открыто окно входа, игра не получает клавиши
    const stop = (e) => { if (document.getElementById('mwf-ov')) e.stopImmediatePropagation(); };
    addEventListener('keydown', stop, true); addEventListener('keyup', stop, true);
    const ov = mk(`<form class="mwf-box" autocomplete="on">
      <h2>MODERN WARFARE: FRONTLINE</h2>
      <div>Войдите, чтобы сохранения и рекорды хранились на сервере</div>
      <input name="u" placeholder="Логин" autocomplete="username" required>
      <input name="p" type="password" placeholder="Пароль (мин. 6)" autocomplete="current-password" required>
      <div class="mwf-err"></div>
      <button type="submit" data-m="login">Войти</button><button type="submit" data-m="register">Регистрация</button>
    </form>`, 'mwf-ov');
    const f = ov.querySelector('form'), err = ov.querySelector('.mwf-err');
    let mode = 'login';
    f.querySelectorAll('button').forEach((b) => (b.onclick = () => (mode = b.dataset.m)));
    f.onsubmit = async (e) => {
      e.preventDefault(); err.textContent = '';
      try {
        const j = await api('/auth/' + mode, 'POST', { username: f.u.value.trim(), password: f.p.value });
        localStorage.setItem(TK, j.token); localStorage.setItem(NK, j.username); location.reload();
      } catch (x) { err.textContent = x.message; }
    };
    return;
  }

  // залогинены: подтянуть данные ДО старта игры (синхронный XHR — игра читает localStorage при загрузке)
  const pull = (p) => {
    const x = new XMLHttpRequest(); x.open('GET', '/api/' + p, false);
    x.setRequestHeader('Authorization', 'Bearer ' + tok());
    try { x.send(); } catch (e) { return null; }
    if (x.status === 401) { hardLogout(); return null; }
    return x.status === 200 ? JSON.parse(x.responseText).data : null;
  };
  const s = pull('settings'), v = pull('save');
  if (s) localStorage.mwfS = JSON.stringify(s);
  if (v) localStorage.mwfSave = JSON.stringify(v);
  last.S = localStorage.mwfS || null; last.V = localStorage.mwfSave || null;
  setInterval(flush, 4000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });

  addEventListener('DOMContentLoaded', () => {
    const bar = mk(`👤 ${MWF.user()} · онлайн: <b id="mwf-on">–</b>
      <button id="mwf-lb">🏆</button><button id="mwf-out">Выйти</button>`, 'mwf-bar');
    const online = () => fetch('/api/online').then((r) => r.json()).then((j) => (document.getElementById('mwf-on').textContent = j.online)).catch(() => {});
    online(); setInterval(online, 15000);
    bar.querySelector('#mwf-out').onclick = logout;
    bar.querySelector('#mwf-lb').onclick = async () => {
      if (document.getElementById('mwf-lbp')) return;
      const [lb, st] = await Promise.all([api('/leaderboard?limit=15'), api('/stats')]);
      const p = mk(`<div class="mwf-box" style="position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:40;max-height:80vh;overflow:auto">
        <h2>Таблица лидеров</h2>
        <table><tr><th>#</th><th>Игрок</th><th>Рекорд</th><th>Убийств</th></tr>
        ${lb.map((r, i) => `<tr><td>${i + 1}</td><td>${r.username.replace(/[<>&]/g, '')}</td><td>${r.best}</td><td>${r.kills}</td></tr>`).join('')}</table>
        <h2 style="margin-top:12px">Ваша статистика</h2>
        Забегов: ${st.runs} · Убийств: ${st.kills} · Эвакуаций: ${st.evac} · Спасено: ${st.resc} · Рекорд: ${st.best} · Время: ${Math.round(st.playtime / 60)} мин
        <br><br><button onclick="this.closest('#mwf-lbp').remove()">Закрыть</button></div>`, 'mwf-lbp');
    };
  });
  // Campaign is an isolated mode; attach its launcher without changing sandbox state.
  const campaignScript = document.createElement('script');
  campaignScript.src = '/js/campaign.js';
  campaignScript.onload = () => {
    const installCampaignButton = () => {
      const panel = document.getElementById('pn');
      if (!panel || panel.style.display === 'none' || panel.querySelector('#mwf-campaign-launch')) return;
      const heading = panel.querySelector('h2');
      if (!heading || !heading.textContent.includes('MODERN WARFARE')) return;
      const b = document.createElement('button');
      b.id = 'mwf-campaign-launch';
      b.textContent = 'ОДИНОЧНАЯ КАМПАНИЯ · GIGN';
      b.style.cssText = 'display:block;width:100%;margin:12px 0;padding:12px;background:#263322;border:1px solid #9aaa75;color:#e5edcf;font: bold 14px Consolas,monospace;cursor:pointer';
      b.onclick = () => window.MWFCampaign && window.MWFCampaign.launch();
      panel.insertBefore(b, panel.querySelector('button'));
    };
    const panel = document.getElementById('pn');
    if (panel) new MutationObserver(installCampaignButton).observe(panel, {childList:true,subtree:true});
    installCampaignButton();
  };
  document.head.appendChild(campaignScript);

})();
