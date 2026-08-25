// net.js — CLIENT cho backend SLAPSTICK (offline-first).
// Mọi lời gọi đều bọc try/catch + timeout → online thì dùng server, rớt mạng thì trả null
// để caller fallback về dữ liệu cục bộ. KHÔNG bao giờ chặn/đánh sập game khi offline.
//
// LƯU Ý: file này CHỈ chạy ở trình duyệt (dùng fetch/localStorage). Engine core (engine.js)
// KHÔNG import net.js → để node tools (balance_sim/feature_test) vẫn chạy headless sạch.

export const Net = {
  base: '', online: false, pid: null, name: '🫵 Bạn',

  async init(defaultName = '🫵 Bạn') {
    // pid = token người chơi tự sinh (lưu localStorage). Prototype: không auth thật.
    try {
      this.pid = localStorage.getItem('ss_pid');
      if (!this.pid) { this.pid = 'p_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36); localStorage.setItem('ss_pid', this.pid); }
    } catch { this.pid = 'p_anon'; }
    this.name = defaultName;
    // base: cho phép override ?api= hoặc localStorage.ss_api; mặc định cùng host, cổng 8190
    let base;
    try {
      const qp = new URLSearchParams(location.search).get('api');
      base = qp || localStorage.getItem('ss_api') || `${location.protocol}//${location.hostname}:8190`;
    } catch { base = 'http://localhost:8190'; }
    this.base = base;
    this.online = await this.ping();
    return this.online;
  },

  async _fetch(path, opts = {}, timeout = 2500) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeout);
      const r = await fetch(this.base + path, {
        ...opts, signal: ctrl.signal,
        headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
      });
      clearTimeout(timer);
      if (!r.ok) return null;
      return await r.json();
    } catch { return null; }
  },

  async ping() { const r = await this._fetch('/api/health', {}, 1500); return !!(r && r.ok); },

  // ---- save sync ----
  async pull() { const r = await this._fetch(`/api/state?pid=${encodeURIComponent(this.pid)}`); return r ? r.save : null; },
  push(save, name) {
    if (!this.online) return Promise.resolve(null);
    if (name) this.name = name;
    return this._fetch('/api/state', { method: 'PUT', body: JSON.stringify({ pid: this.pid, name: this.name, save }) });
  },
  // gộp push (debounce) để không spam khi save liên tục
  pushDebounced(save, name) {
    if (!this.online) return;
    clearTimeout(this._pt);
    this._pt = setTimeout(() => this.push(save, name), 600);
  },

  // ---- leaderboards ----
  leaderboard(n = 20) { return this._fetch(`/api/leaderboard?pid=${encodeURIComponent(this.pid)}&n=${n}`); },
  survivalLeaderboard() { return this._fetch(`/api/survival/leaderboard?pid=${encodeURIComponent(this.pid)}`); },

  // ---- challenge ----
  postChallenge(winnerIdx, oppIdx, streak, name) {
    return this._fetch('/api/challenge', { method: 'POST', body: JSON.stringify({ pid: this.pid, name: name || this.name, winnerIdx, oppIdx, streak }) });
  },
  getChallenge(code) { return this._fetch(`/api/challenge?code=${encodeURIComponent(code)}`); },

  // ---- clans ----
  clans() { return this._fetch('/api/clans'); },
  clanLeaderboard() { return this._fetch('/api/clan/leaderboard'); },
  clanGet(id) { return this._fetch(`/api/clan?id=${encodeURIComponent(id)}`); },
  clanCreate(name, icon) { return this._fetch('/api/clan/create', { method: 'POST', body: JSON.stringify({ pid: this.pid, name, icon }) }); },
  clanJoin(clanId) { return this._fetch('/api/clan/join', { method: 'POST', body: JSON.stringify({ pid: this.pid, clanId }) }); },
  clanLeave() { return this._fetch('/api/clan/leave', { method: 'POST', body: JSON.stringify({ pid: this.pid }) }); },
  clanContribute(xp, score) { return this._fetch('/api/clan/contribute', { method: 'POST', body: JSON.stringify({ pid: this.pid, xp, score }) }); },
};
