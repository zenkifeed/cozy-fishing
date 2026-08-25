// server.mjs — BACKEND prototype cho SLAPSTICK (zero-dependency, chỉ Node built-in).
// Chạy:  node tools/server/server.mjs   (mặc định cổng 8190)
// Lưu trữ: JSON file tools/server/db.json (atomic write). KHÔNG cần npm install.
//
// Vì sao tự chứa & import data.js: server validate bằng CHÍNH nguồn chân lý của game
// (HEROES, encodeChallenge) → mã thách đấu / hero index không bao giờ lệch client-server.
//
// ⚠️ Prototype: KHÔNG auth thật. playerId là token client tự sinh (tin tưởng) — đủ cho demo,
// KHÔNG dùng production. Có rate-limit nhẹ + clamp giá trị chống abuse cơ bản.
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, renameSync, existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dir = dirname(fileURLToPath(import.meta.url));
const DB_PATH = join(__dir, 'db.json');
const PORT = Number(process.env.PORT || 8190);

// dùng chung nguồn chân lý với client
const { HEROES, encodeChallenge, RIVAL_NAMES } = await import('../../game/js/data.js');

// ---------------- STORE (in-memory + persist atomically) ----------------
let db = { players: {}, scores: {}, challenges: {}, clans: {}, seq: 1 };
function load() {
  try { if (existsSync(DB_PATH)) db = Object.assign(db, JSON.parse(readFileSync(DB_PATH, 'utf8'))); }
  catch (e) { console.error('db load fail, start fresh:', e.message); }
}
let saveTimer = null, dirty = false;
function persist() {
  dirty = true;
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null; if (!dirty) return; dirty = false;
    try { const tmp = DB_PATH + '.tmp'; writeFileSync(tmp, JSON.stringify(db)); renameSync(tmp, DB_PATH); }
    catch (e) { console.error('persist fail:', e.message); }
  }, 250);
}

// seed bảng xếp hạng + vài bang để board luôn "sống" ngay từ đầu (deterministic)
function seed() {
  if (db._seeded) return;
  const baseTrophies = [2400, 1980, 1750, 1520, 1310, 1180, 1020, 880, 760, 640, 540, 430];
  RIVAL_NAMES.slice(0, baseTrophies.length).forEach((name, i) => {
    const pid = 'bot_' + i;
    db.scores[pid] = { pid, name, trophy: baseTrophies[i], heroId: HEROES[i % HEROES.length].id, survivalBest: 18 - i, bot: true, updated: 0 };
  });
  const seedClans = [['🐉', 'Hội Vả Thần Sầu', 3200], ['🍜', 'Liên Minh Húp Phở', 2600], ['🔥', 'Băng Tát Cháy', 4100]];
  seedClans.forEach(([icon, name, score], i) => {
    const id = 'clan_seed_' + i;
    db.clans[id] = { id, name, icon, ownerPid: 'bot_' + i, level: 1, xp: score * 4, score, warRating: 800 + i * 300, members: ['bot_' + i, 'bot_' + (i + 3)], bot: true, created: 0 };
  });
  db._seeded = true; persist();
}

// ---------------- helpers ----------------
const clampInt = (v, lo, hi, d = 0) => { v = Math.round(Number(v)); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; };
const cleanName = (s, max = 24) => String(s == null ? '' : s).replace(/[<>\n\r\t]/g, '').slice(0, max).trim() || 'Vô Danh';
const cleanPid = (s) => String(s || '').replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 40);
const J = (res, code, obj) => {
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(obj));
};
function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '', size = 0;
    req.on('data', (c) => { size += c.length; if (size > 256 * 1024) { reject(new Error('body too large')); req.destroy(); } else data += c; });
    req.on('end', () => { try { resolve(data ? JSON.parse(data) : {}); } catch { reject(new Error('bad json')); } });
    req.on('error', reject);
  });
}

// rate limit nhẹ theo IP (chống spam ghi)
const hits = new Map();
function rateOk(ip) {
  const now = Date.now(), w = hits.get(ip) || { n: 0, t: now };
  if (now - w.t > 1000) { w.n = 0; w.t = now; }
  w.n++; hits.set(ip, w);
  return w.n <= 30;   // 30 req/giây/IP
}

// ---------------- leaderboard ----------------
function leaderboard(pid, n = 20) {
  const rows = Object.values(db.scores)
    .map(s => ({ name: s.name, trophy: s.trophy, pid: s.pid, me: s.pid === pid }))
    .sort((a, b) => b.trophy - a.trophy);
  rows.forEach((r, i) => r.rank = i + 1);
  const meRow = rows.find(r => r.me);
  const myRank = meRow ? meRow.rank : null;
  // trả top N + lân cận quanh người chơi (để luôn thấy mình & hàng xóm)
  let out = rows.slice(0, n);
  if (meRow && myRank > n) {
    const lo = Math.max(0, myRank - 3), hi = Math.min(rows.length, myRank + 2);
    out = rows.slice(0, 5).concat([{ gap: true }]).concat(rows.slice(lo, hi));
  }
  return { rows: out.map(r => r.gap ? r : { rank: r.rank, name: r.name, trophy: r.trophy, me: !!r.me }), myRank, total: rows.length };
}

// ---------------- router ----------------
const server = createServer(async (req, res) => {
  const ip = req.socket.remoteAddress || 'x';
  const u = new URL(req.url, 'http://localhost');
  const path = u.pathname;
  const q = u.searchParams;
  if (req.method === 'OPTIONS') return J(res, 204, {});
  if (!path.startsWith('/api/')) return J(res, 404, { error: 'not found' });
  if (!rateOk(ip)) return J(res, 429, { error: 'rate limited' });

  try {
    // ---- health ----
    if (path === '/api/health' && req.method === 'GET')
      return J(res, 200, { ok: true, players: Object.keys(db.players).length, scores: Object.keys(db.scores).length, clans: Object.keys(db.clans).length, version: 1 });

    // ---- player state (save sync) ----
    if (path === '/api/state' && req.method === 'GET') {
      const pid = cleanPid(q.get('pid'));
      const p = db.players[pid];
      return J(res, 200, { save: p ? p.save : null });
    }
    if (path === '/api/state' && req.method === 'PUT') {
      const b = await readBody(req);
      const pid = cleanPid(b.pid); if (!pid) return J(res, 400, { error: 'pid required' });
      const name = cleanName(b.name);
      db.players[pid] = { save: b.save || {}, name, updated: Date.now() };
      // rút "score" công khai từ save (chống bịa: clamp)
      const s = b.save || {};
      db.scores[pid] = {
        pid, name,
        trophy: clampInt(s.trophy, 0, 50000, 0),
        heroId: HEROES.some(h => h.id === s.selectedHero) ? s.selectedHero : HEROES[0].id,
        survivalBest: clampInt(s.survivalBest, 0, 9999, 0),
        updated: Date.now(),
      };
      persist();
      return J(res, 200, { ok: true });
    }

    // ---- global leaderboard ----
    if (path === '/api/leaderboard' && req.method === 'GET')
      return J(res, 200, leaderboard(cleanPid(q.get('pid')), clampInt(q.get('n'), 5, 50, 20)));

    if (path === '/api/survival/leaderboard' && req.method === 'GET') {
      const pid = cleanPid(q.get('pid'));
      const rows = Object.values(db.scores).filter(s => s.survivalBest > 0)
        .map(s => ({ name: s.name, wave: s.survivalBest, me: s.pid === pid }))
        .sort((a, b) => b.wave - a.wave).slice(0, 20);
      rows.forEach((r, i) => r.rank = i + 1);
      return J(res, 200, { rows });
    }

    // ---- challenge store / fetch ----
    if (path === '/api/challenge' && req.method === 'POST') {
      const b = await readBody(req);
      const wi = clampInt(b.winnerIdx, 0, HEROES.length - 1, 0);
      const oi = clampInt(b.oppIdx, 0, HEROES.length - 1, 0);
      const code = encodeChallenge(wi, oi);
      db.challenges[code] = { code, winnerIdx: wi, oppIdx: oi, winnerName: cleanName(b.name), streak: clampInt(b.streak, 0, 9999, 1), pid: cleanPid(b.pid), plays: 0, created: Date.now() };
      persist();
      return J(res, 200, { code });
    }
    if (path === '/api/challenge' && req.method === 'GET') {
      const code = String(q.get('code') || '').toUpperCase().replace(/[^A-Z0-9\-]/g, '').slice(0, 8);
      const c = db.challenges[code];
      if (!c) return J(res, 404, { error: 'not found' });
      c.plays = (c.plays || 0) + 1; persist();
      return J(res, 200, { challenge: { winnerIdx: c.winnerIdx, oppIdx: c.oppIdx, winnerName: c.winnerName, streak: c.streak, plays: c.plays } });
    }

    // ---- clans ----
    if (path === '/api/clans' && req.method === 'GET') {
      const list = Object.values(db.clans).map(c => ({ id: c.id, name: c.name, icon: c.icon, level: c.level, score: c.score, members: c.members.length }))
        .sort((a, b) => b.score - a.score);
      return J(res, 200, { clans: list });
    }
    if (path === '/api/clan/leaderboard' && req.method === 'GET') {
      const rows = Object.values(db.clans).map(c => ({ name: c.name, icon: c.icon, score: c.score, members: c.members.length, warRating: c.warRating }))
        .sort((a, b) => b.score - a.score).slice(0, 20);
      rows.forEach((r, i) => r.rank = i + 1);
      return J(res, 200, { rows });
    }
    if (path === '/api/clan' && req.method === 'GET') {
      const c = db.clans[String(q.get('id') || '')];
      if (!c) return J(res, 404, { error: 'not found' });
      const roster = c.members.map(pid => db.scores[pid]).filter(Boolean).map(s => ({ name: s.name, trophy: s.trophy, bot: !!s.bot }));
      return J(res, 200, { clan: { id: c.id, name: c.name, icon: c.icon, level: c.level, xp: c.xp, score: c.score, warRating: c.warRating, roster, ownerPid: c.ownerPid } });
    }
    if (path === '/api/clan/create' && req.method === 'POST') {
      const b = await readBody(req); const pid = cleanPid(b.pid); if (!pid) return J(res, 400, { error: 'pid required' });
      leaveAll(pid);
      const id = 'clan_' + (db.seq++);
      db.clans[id] = { id, name: cleanName(b.name, 22), icon: cleanName(b.icon, 4) || '🛡️', ownerPid: pid, level: 1, xp: 0, score: 0, warRating: 800, members: [pid], created: Date.now() };
      persist();
      return J(res, 200, { clan: db.clans[id] });
    }
    if (path === '/api/clan/join' && req.method === 'POST') {
      const b = await readBody(req); const pid = cleanPid(b.pid); const c = db.clans[String(b.clanId || '')];
      if (!pid || !c) return J(res, 400, { error: 'pid & clanId required' });
      leaveAll(pid);
      if (!c.members.includes(pid)) c.members.push(pid);
      persist();
      return J(res, 200, { clan: { id: c.id, name: c.name, icon: c.icon, level: c.level, members: c.members.length } });
    }
    if (path === '/api/clan/leave' && req.method === 'POST') {
      const b = await readBody(req); leaveAll(cleanPid(b.pid)); persist();
      return J(res, 200, { ok: true });
    }
    if (path === '/api/clan/contribute' && req.method === 'POST') {
      const b = await readBody(req); const pid = cleanPid(b.pid);
      const c = Object.values(db.clans).find(c => c.members.includes(pid));
      if (!c) return J(res, 404, { error: 'no clan' });
      c.xp += clampInt(b.xp, 0, 1000, 0); c.score += clampInt(b.score, 0, 1000, 0);
      c.level = clanLevel(c.xp);
      persist();
      return J(res, 200, { ok: true, xp: c.xp, score: c.score, level: c.level });
    }

    return J(res, 404, { error: 'unknown route' });
  } catch (e) {
    return J(res, 400, { error: e.message || 'bad request' });
  }
});

function leaveAll(pid) { for (const c of Object.values(db.clans)) { const i = c.members.indexOf(pid); if (i >= 0) c.members.splice(i, 1); } }
function clanLevel(xp) { const t = [0, 5000, 15000, 35000, 80000]; let lv = 1; t.forEach((x, i) => { if (xp >= x) lv = [1, 5, 10, 15, 20][i]; }); return lv; }

load(); seed();
server.listen(PORT, () => console.log(`🥊 SLAPSTICK backend → http://localhost:${PORT}/api/health  (db: ${DB_PATH})`));
