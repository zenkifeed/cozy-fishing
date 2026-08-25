// portraits.js — render chân dung 3D CHÍNH DIỆN, ZOOM SÁT MẶT cho từng hero (offscreen Three.js)
// → dataURL, dùng làm avatar (roster/battle) thay emoji. Mỗi hero một BIỂU CẢM theo tính cách.
// Không vẽ tay/găng (khung bám sát mặt). Tự chứa, cache theo hero.id. Lỗi WebGL → null (UI fallback emoji).
import * as THREE from '../lib/three.module.js';
import { COLORS } from './data.js';

const SIZE = 256;
const cache = new Map();
let R = null, scene = null, cam = null, ready = false, failed = false;
const ink = COLORS.inkX;

function toon(c) { return new THREE.MeshToonMaterial({ color: c }); }
function basic(c, side) { return new THREE.MeshBasicMaterial({ color: c, side: side || THREE.FrontSide }); }
function outlined(geo, colorHex, scale = 1.09) {
  const g = new THREE.Group();
  const o = new THREE.Mesh(geo, basic(ink, THREE.BackSide)); o.scale.setScalar(scale);
  g.add(o, new THREE.Mesh(geo, toon(colorHex)));
  return g;
}

// ---- BIỂU CẢM theo hero: brow (góc trái/phải), eye style, mouth style, look (ngước/nhìn xuống) ----
// eye: open|wide|squint|droop|closed|wink|square   mouth: smile|grin|smirk|flat|frown|shout
const EXPR = {
  hero_sam:     { brow: [0.05, -0.05], eye: 'droop',  mouth: 'flat',  note: 'ngủ gật' },
  hero_bun:     { brow: [0.5, -0.5],   eye: 'wide',   mouth: 'frown', tears: true },
  hero_taixe:   { brow: [-0.15, 0.15], eye: 'open',   mouth: 'grin' },
  hero_banca:   { brow: [0.25, 0.0],   eye: 'squint', mouth: 'smirk', look: -0.18 },
  hero_nonna:   { brow: [0.2, -0.2],   eye: 'squint', mouth: 'smile' },
  hero_tony:    { brow: [-0.5, 0.5],   eye: 'open',   mouth: 'shout' },
  hero_ozeki:   { brow: [-0.25, 0.25], eye: 'squint', mouth: 'flat' },
  hero_yoga:    { brow: [0.1, -0.1],   eye: 'closed', mouth: 'smile' },
  hero_ninja:   { brow: [-0.2, 0.2],   eye: 'squint', mouth: 'smirk' },
  hero_noel:    { brow: [0.0, 0.0],    eye: 'closed', mouth: 'grin' },
  hero_chad:    { brow: [-0.1, 0.35],  eye: 'open',   mouth: 'smirk' },
  hero_karen:   { brow: [-0.55, 0.55], eye: 'wide',   mouth: 'shout' },
  hero_tex:     { brow: [-0.1, 0.2],   eye: 'squint', mouth: 'smirk' },
  hero_meo:     { brow: [0.3, -0.1],   eye: 'droop',  mouth: 'smirk', look: -0.22 },
  hero_xam:     { brow: [-0.6, 0.6],   eye: 'wide',   mouth: 'flat' },
  hero_dong:    { brow: [0.15, -0.15], eye: 'droop',  mouth: 'flat' },
  hero_brielle: { brow: [-0.1, 0.1],   eye: 'wink',   mouth: 'smile' },
  hero_mago:    { brow: [-0.3, 0.5],   eye: 'wide',   mouth: 'grin' },
  hero_dj:      { brow: [-0.15, 0.15], eye: 'open',   mouth: 'grin' },
  hero_robot:   { brow: [0, 0],        eye: 'square', mouth: 'flat' },
};
const DEFAULT_EXPR = { brow: [-0.1, 0.25], eye: 'open', mouth: 'smirk' };

function init() {
  if (ready || failed) return;
  try {
    R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    R.setPixelRatio(1); R.setSize(SIZE, SIZE, false); R.setClearColor(0x000000, 0);
    scene = new THREE.Scene();
    scene.add(new THREE.AmbientLight(0x7a4250, 1.25));
    const key = new THREE.DirectionalLight(0xfff0d2, 1.9); key.position.set(1.4, 3, 4.5); scene.add(key);
    const rim = new THREE.DirectionalLight(COLORS.blushX, 1.25); rim.position.set(-3, 1.2, -1.5); scene.add(rim);
    const fill = new THREE.DirectionalLight(COLORS.powX, 0.55); fill.position.set(0, -1.5, 3); scene.add(fill);
    cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    ready = true;
  } catch (e) { failed = true; }
}

function buildEye(sx, style, hr, look, f) {
  const ex = hr * 0.36, ey = hr * 0.06 + (look || 0) * hr;
  const eyeWhite = basic(0xffffff);
  if (style === 'square') { // robot
    const e = new THREE.Mesh(new THREE.BoxGeometry(hr * 0.3, hr * 0.3, hr * 0.08), basic(0x00ffd0));
    e.position.set(sx * ex, ey, hr * 0.92); f.add(e);
    const p = new THREE.Mesh(new THREE.BoxGeometry(hr * 0.12, hr * 0.12, hr * 0.04), basic(ink));
    p.position.set(sx * ex, ey, hr * 0.96); f.add(p); return;
  }
  const closed = style === 'closed' || (style === 'wink' && sx < 0);
  if (closed) { // mắt nhắm = cung cười
    const a = new THREE.Mesh(new THREE.TorusGeometry(hr * 0.2, hr * 0.045, 8, 16, Math.PI), basic(ink));
    a.position.set(sx * ex, ey, hr * 0.9); a.rotation.z = 0; f.add(a); return; // ∩ úp = mắt nhắm vui
  }
  let syc = 1, pupR = 0.1;
  if (style === 'squint') syc = 0.42;
  else if (style === 'droop') syc = 0.5;
  else if (style === 'wide') { syc = 1.2; pupR = 0.085; }
  const e = new THREE.Mesh(new THREE.SphereGeometry(hr * 0.2, 14, 12), eyeWhite);
  e.scale.set(1, syc, 0.4); e.position.set(sx * ex, ey, hr * 0.86); f.add(e);
  const p = new THREE.Mesh(new THREE.SphereGeometry(hr * pupR, 10, 8), basic(ink));
  p.position.set(sx * ex, ey + (look || 0) * hr * 0.3, hr * 0.99); f.add(p);
  if (style === 'droop') { // mí trên sụp
    const lid = new THREE.Mesh(new THREE.BoxGeometry(hr * 0.46, hr * 0.16, hr * 0.06), toon(0xffffff));
    lid.position.set(sx * ex, ey + hr * 0.16, hr * 0.92); lid.visible = false; f.add(lid);
  }
}

function buildMouth(style, hr, f) {
  const y = -hr * 0.34, z = hr * 0.9;
  const mk = (geo, mat, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(0, y, z); m.rotation.set(0, 0, rz); f.add(m); return m; };
  const dark = basic(0x5a1020);
  if (style === 'shout') { const m = mk(new THREE.SphereGeometry(hr * 0.2, 12, 10), dark); m.scale.set(1.1, 1.5, 0.5); m.position.y = -hr * 0.4; }
  else if (style === 'frown') { mk(new THREE.TorusGeometry(hr * 0.18, hr * 0.05, 8, 16, Math.PI), dark, 0, 0); } // ∩
  else if (style === 'smile') { mk(new THREE.TorusGeometry(hr * 0.2, hr * 0.05, 8, 16, Math.PI), dark, 0, Math.PI); } // U
  else if (style === 'grin') { // cười toe + răng
    mk(new THREE.TorusGeometry(hr * 0.26, hr * 0.055, 8, 18, Math.PI), dark, 0, Math.PI);
    const teeth = new THREE.Mesh(new THREE.BoxGeometry(hr * 0.4, hr * 0.1, hr * 0.05), basic(0xfffdf0));
    teeth.position.set(0, y + hr * 0.02, z + hr * 0.02); f.add(teeth);
  }
  else if (style === 'smirk') { const m = mk(new THREE.TorusGeometry(hr * 0.18, hr * 0.05, 8, 16, Math.PI), dark, 0, Math.PI + 0.5); m.scale.x = 0.9; m.position.x = hr * 0.05; }
  else { const m = mk(new THREE.BoxGeometry(hr * 0.32, hr * 0.06, hr * 0.06), dark); } // flat
}

// ---- ĐẠO CỤ / PHỤ KIỆN theo archetype (mũ, kính, râu, tai nghe...) — tăng nhận diện ----
// hair: dome|bun|quiff|perm|bob|long|none   hat: cap|capF|bucket|toque|cowboy|santa|beanie|durag|turban|topHat
const GEAR = {
  hero_sam:     { hat:'cap',    hatCol:0x16243a, face:'mustache', faceCol:0x3a2a1a },
  hero_bun:     { hood:0x4caf50, ears:'dino' },
  hero_taixe:   { hat:'capF',   hatCol:0xd11f2d },
  hero_banca:   { hat:'bucket', hatCol:0xe0b020, face:'beard', faceCol:0x9a8a78 },
  hero_nonna:   { hair:'bun',   glasses:0x442222 },
  hero_tony:    { hat:'toque',  face:'mustache', faceCol:0x222222 },
  hero_ozeki:   { bald:true, sunglasses:true, face:'goatee', faceCol:0x111111, earpiece:true },
  hero_yoga:    { hair:'bun',   face:'beard', faceCol:0x6b4a2a, headband:0xff5e5e },
  hero_ninja:   { hat:'beanie', hatCol:0x141414, mask:true },
  hero_noel:    { hat:'santa',  face:'beard', faceCol:0xffffff },
  hero_chad:    { hair:'quiff', shadesTop:true },
  hero_karen:   { hair:'bob' },
  hero_tex:     { hat:'cowboy', hatCol:0x6b4a2a, bandana:0xb01818 },
  hero_meo:     { hair:'perm',  glasses:0x222222, ears:'cat' },
  hero_xam:     { hat:'durag',  hatCol:0x1e1e1e, sunglasses:true, face:'beard', faceCol:0x111111 },
  hero_dong:    { hat:'turban', hatCol:0x4b1c82, gem:0xffcb1f, earrings:0xffcb1f },
  hero_brielle: { hair:'long',  shadesTop:true, earrings:0xff5e9c },
  hero_mago:    { hat:'topHat', hatCol:0x14142a, face:'mustache', faceCol:0x0a0a0a, bowtie:0xb01818 },
  hero_dj:      { hair:'none',  headphones:0x141422, visor:0x00ffcc },
  hero_robot:   { antenna:0xff5252 },
};
const HAT_COVERS = ['cap','capF','bucket','toque','cowboy','santa','beanie','durag','turban','topHat'];

function buildGear(root, g, hr, hy, a) {
  const T = (geo, c) => new THREE.Mesh(geo, toon(c));
  const B = (geo, c) => new THREE.Mesh(geo, basic(c));
  const O = (geo, c, sc = 1.08) => { const gr = new THREE.Group(); const o = new THREE.Mesh(geo, basic(ink, THREE.BackSide)); o.scale.setScalar(sc); gr.add(o, new THREE.Mesh(geo, toon(c))); return gr; };
  const put = (m, x, y, z, rx = 0, ry = 0, rz = 0) => { m.position.set(x, y, z); m.rotation.set(rx, ry, rz); root.add(m); return m; };
  const HALF = (r, seg = 18) => new THREE.SphereGeometry(r, seg, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const CYL = (rt, rb, h, seg = 18) => new THREE.CylinderGeometry(rt, rb, h, seg);

  // ---------- HAIR ----------
  const covering = HAT_COVERS.includes(g.hat) || g.bald;
  const style = g.hair || (covering ? 'none' : 'dome');
  if (style !== 'none') {
    put(T(HALF(hr * 1.03), a.hair), 0, hy + hr * 0.18, 0);
    if (style === 'bun') put(T(new THREE.SphereGeometry(hr * 0.4, 12, 12), a.hair), 0, hy + hr * 1.0, -hr * 0.12);
    if (style === 'quiff') put(T(new THREE.BoxGeometry(hr * 0.92, hr * 0.5, hr * 0.7), a.hair), 0, hy + hr * 0.74, hr * 0.18, -0.5);
    if (style === 'perm') { const d = T(HALF(hr * 1.12), a.hair); d.scale.set(1.14, 1, 1.14); put(d, 0, hy + hr * 0.1, 0); }
    if (style === 'bob') [-1, 1].forEach(s => put(T(new THREE.BoxGeometry(hr * 0.42, hr * (s < 0 ? 1.1 : 0.85), hr * 0.95), a.hair), s * hr * 0.92, hy - hr * 0.1, 0));
    if (style === 'long') [-1, 1].forEach(s => put(T(new THREE.BoxGeometry(hr * 0.46, hr * 1.5, hr * 0.85), a.hair), s * hr * 0.95, hy - hr * 0.45, -hr * 0.08));
  }

  // ---------- HATS ----------
  const h = g.hat, hc = g.hatCol || 0x333333;
  if (h === 'cap') { const c = O(HALF(hr * 1.06), hc); c.scale.y = 0.9; put(c, 0, hy + hr * 0.2, 0); put(T(new THREE.BoxGeometry(hr * 1.5, hr * 0.12, hr * 0.75), hc), 0, hy + hr * 0.46, hr * 0.82, -0.22); put(T(new THREE.BoxGeometry(hr * 0.3, hr * 0.22, hr * 0.06), 0xffcb1f), 0, hy + hr * 0.7, hr * 0.92); }
  else if (h === 'capF') { put(O(HALF(hr * 1.06), hc), 0, hy + hr * 0.2, 0); put(T(new THREE.BoxGeometry(hr * 1.2, hr * 0.1, hr * 0.65), hc), 0, hy + hr * 0.5, hr * 0.85, -0.18); }
  else if (h === 'bucket') { put(O(CYL(hr * 0.85, hr * 1.08, hr * 0.7), hc), 0, hy + hr * 0.72, 0); put(T(new THREE.TorusGeometry(hr * 1.15, hr * 0.12, 8, 20), hc), 0, hy + hr * 0.42, 0, Math.PI / 2 + 0.25); }
  else if (h === 'toque') { put(O(CYL(hr * 0.82, hr * 0.78, hr * 0.95), 0xffffff), 0, hy + hr * 1.05, 0); [-0.5, 0, 0.5].forEach(dx => put(T(new THREE.SphereGeometry(hr * 0.42, 12, 10), 0xffffff), dx * hr, hy + hr * 1.5, 0)); put(T(CYL(hr * 0.86, hr * 0.86, hr * 0.3), 0xf0f0f0), 0, hy + hr * 0.62, 0); }
  else if (h === 'cowboy') { const brim = O(CYL(hr * 1.5, hr * 1.5, hr * 0.12), hc); put(brim, 0, hy + hr * 0.6, 0, 0.12); put(O(CYL(hr * 0.7, hr * 0.84, hr * 0.85), hc), 0, hy + hr * 1.0, 0); put(T(new THREE.TorusGeometry(hr * 0.8, hr * 0.06, 6, 18), 0x3a2410), 0, hy + hr * 0.7, 0, Math.PI / 2); }
  else if (h === 'santa') { put(T(CYL(hr * 0.86, hr * 0.86, hr * 0.28), 0xffffff), 0, hy + hr * 0.6, 0); const cone = O(CYL(0.001, hr * 0.8, hr * 1.4), 0xd11f2d); put(cone, hr * 0.25, hy + hr * 1.25, 0, 0, 0, -0.35); put(T(new THREE.SphereGeometry(hr * 0.22, 12, 10), 0xffffff), hr * 0.72, hy + hr * 1.78, 0); }
  else if (h === 'beanie') { const c = O(HALF(hr * 1.07), hc); c.scale.y = 1.05; put(c, 0, hy + hr * 0.22, 0); put(T(new THREE.TorusGeometry(hr * 1.0, hr * 0.12, 8, 20), hc), 0, hy + hr * 0.5, 0, Math.PI / 2); }
  else if (h === 'durag') { const c = O(HALF(hr * 1.05), hc); c.scale.set(1.04, 0.95, 1.04); put(c, 0, hy + hr * 0.2, 0); put(T(new THREE.BoxGeometry(hr * 0.5, hr * 0.5, hr * 0.18), hc), 0, hy + hr * 0.3, -hr * 1.0, 0.3); }
  else if (h === 'turban') { [0.42, 0.66, 0.86].forEach((dy, i) => put(O(new THREE.TorusGeometry(hr * (0.98 - i * 0.12), hr * 0.26, 8, 20), hc), 0, hy + hr * dy, 0, Math.PI / 2)); put(T(new THREE.SphereGeometry(hr * 0.3, 12, 10), hc), 0, hy + hr * 1.05, 0); }
  else if (h === 'topHat') { put(O(CYL(hr * 1.3, hr * 1.3, hr * 0.1), hc), 0, hy + hr * 0.76, 0); put(O(CYL(hr * 0.82, hr * 0.9, hr * 1.15), hc), 0, hy + hr * 1.4, 0); put(T(new THREE.TorusGeometry(hr * 0.85, hr * 0.06, 6, 18), 0xb01818), 0, hy + hr * 0.92, 0, Math.PI / 2); }

  // ---------- EYEWEAR ----------
  if (g.sunglasses) { [-1, 1].forEach(s => put(B(new THREE.BoxGeometry(hr * 0.38, hr * 0.28, hr * 0.08), 0x0a0a0a), s * hr * 0.36, hy + hr * 0.06, hr * 0.93)); put(B(new THREE.BoxGeometry(hr * 0.34, hr * 0.07, hr * 0.06), 0x0a0a0a), 0, hy + hr * 0.06, hr * 0.95); }
  if (g.shadesTop) { [-1, 1].forEach(s => put(B(new THREE.BoxGeometry(hr * 0.36, hr * 0.24, hr * 0.08), 0x0a0a0a), s * hr * 0.34, hy + hr * 0.52, hr * 0.7, -0.6)); }
  if (g.glasses != null) { [-1, 1].forEach(s => put(T(new THREE.TorusGeometry(hr * 0.21, hr * 0.035, 8, 18), g.glasses), s * hr * 0.36, hy + hr * 0.06, hr * 0.92)); put(T(new THREE.BoxGeometry(hr * 0.3, hr * 0.04, hr * 0.04), g.glasses), 0, hy + hr * 0.06, hr * 0.92); }
  if (g.mask) put(B(new THREE.BoxGeometry(hr * 1.06, hr * 0.32, hr * 0.12), 0x111111), 0, hy + hr * 0.1, hr * 0.9);
  if (g.visor != null) put(B(new THREE.BoxGeometry(hr * 1.1, hr * 0.3, hr * 0.1), g.visor), 0, hy + hr * 0.08, hr * 0.95);

  // ---------- FACIAL HAIR ----------
  if (g.face === 'mustache') put(B(new THREE.BoxGeometry(hr * 0.52, hr * 0.14, hr * 0.12), g.faceCol), 0, hy - hr * 0.16, hr * 0.92);
  else if (g.face === 'beard') { const bd = T(new THREE.SphereGeometry(hr * 0.62, 14, 12), g.faceCol); bd.scale.set(1.0, 0.95, 0.62); put(bd, 0, hy - hr * 0.42, hr * 0.42); }
  else if (g.face === 'goatee') put(T(new THREE.BoxGeometry(hr * 0.24, hr * 0.32, hr * 0.16), g.faceCol), 0, hy - hr * 0.46, hr * 0.82);

  // ---------- EXTRAS ----------
  if (g.headband != null) put(T(new THREE.TorusGeometry(hr * 1.0, hr * 0.08, 8, 20), g.headband), 0, hy + hr * 0.4, 0, Math.PI / 2);
  if (g.earrings != null) [-1, 1].forEach(s => put(T(new THREE.SphereGeometry(hr * 0.09, 8, 8), g.earrings), s * hr * 0.98, hy - hr * 0.12, hr * 0.15));
  if (g.gem != null) put(T(new THREE.SphereGeometry(hr * 0.13, 10, 10), g.gem), 0, hy + hr * 0.55, hr * 0.88);
  if (g.headphones != null) { put(T(new THREE.TorusGeometry(hr * 1.08, hr * 0.1, 8, 22, Math.PI), g.headphones), 0, hy + hr * 0.1, 0); [-1, 1].forEach(s => put(T(CYL(hr * 0.3, hr * 0.3, hr * 0.22, 16), g.headphones), s * hr * 1.05, hy + hr * 0.02, 0, 0, 0, Math.PI / 2)); }
  if (g.antenna != null) { put(T(CYL(hr * 0.04, hr * 0.04, hr * 0.55, 8), 0xcfd8dc), 0, hy + hr * 1.25, 0); put(T(new THREE.SphereGeometry(hr * 0.11, 10, 10), g.antenna), 0, hy + hr * 1.55, 0); }
  if (g.bandana != null) put(T(CYL(0.001, hr * 0.5, hr * 0.5, 4), g.bandana), 0, hy - hr * 0.92, hr * 0.42, Math.PI, 0.78, 0);
  if (g.bowtie != null) { [-1, 1].forEach(s => { const t = T(CYL(0.001, hr * 0.32, hr * 0.34, 4), g.bowtie); put(t, s * hr * 0.28, hy - hr * 0.92, hr * 0.55, 0, 0, s < 0 ? -Math.PI / 2 : Math.PI / 2); }); put(T(new THREE.SphereGeometry(hr * 0.1, 8, 8), 0x000000), 0, hy - hr * 0.92, hr * 0.6); }
  if (g.ears === 'cat') [-1, 1].forEach(s => put(T(CYL(0.001, hr * 0.22, hr * 0.4, 4), a.hair), s * hr * 0.5, hy + hr * 0.62, 0, 0, Math.PI / 4, 0));
  if (g.ears === 'dino') [-0.45, 0, 0.45].forEach(dx => put(T(CYL(0.001, hr * 0.14, hr * 0.3, 4), 0x2e7d32), dx * hr, hy + hr * 0.5, -hr * 0.55, 0, Math.PI / 4, 0));
  if (g.hood != null) { const hd = T(HALF(hr * 1.18), g.hood); hd.scale.set(1.1, 1.05, 1.1); put(hd, 0, hy + hr * 0.12, -hr * 0.12); }
  if (g.earpiece) put(T(new THREE.TorusGeometry(hr * 0.14, hr * 0.04, 6, 12), 0x222222), hr * 0.92, hy - hr * 0.02, hr * 0.2, 0, Math.PI / 2);
}

function buildChibi(hero) {
  const a = hero.appearance, b = a.build;
  const root = new THREE.Group();
  const H = 1.0 * b.height;
  const headR = 0.55 * b.head;
  const headY = 1.5 * H + headR * 0.3;
  const ex = EXPR[hero.id] || DEFAULT_EXPR;

  // chỉ phần vai mờ phía dưới để có nền cổ (đa phần bị crop) — KHÔNG tay/găng
  const sh = outlined(new THREE.CapsuleGeometry(0.46 * b.body, 0.4 * H, 5, 12), a.outfit, 1.07);
  sh.position.y = 0.92 * H; root.add(sh);
  // đầu
  const head = outlined(new THREE.SphereGeometry(headR, 24, 20), a.skin, 1.07);
  head.position.y = headY; root.add(head);

  // mặt
  const f = new THREE.Group(); f.position.set(0, headY, 0); root.add(f);
  buildEye(-1, ex.eye, headR, ex.look, f);
  buildEye(1, ex.eye, headR, ex.look, f);
  // lông mày
  const brow = (sx, rot) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(headR * 0.34, headR * 0.09, headR * 0.09), basic(ink));
    m.position.set(sx * headR * 0.36, headR * 0.32 + (ex.look || 0) * headR * 0.4, headR * 0.9);
    m.rotation.z = rot; f.add(m);
  };
  brow(-1, ex.brow[0]); brow(1, ex.brow[1]);
  buildMouth(ex.mouth, headR, f);
  if (ex.tears) { // Bé Bún mếu
    [-1, 1].forEach(sx => { const d = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.07, 8, 8), basic(0xbfe6ff)); d.position.set(sx * headR * 0.36, -headR * 0.05, headR * 0.95); d.scale.y = 1.6; f.add(d); });
  }

  // đạo cụ/phụ kiện theo archetype (mũ, kính, râu, tai nghe, ăng-ten...)
  buildGear(root, GEAR[hero.id] || {}, headR, headY, a);

  root.userData.headY = headY; root.userData.headR = headR;
  return root;
}

function disposeGroup(g) { g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }

export const Portraits = {
  get(hero, key) {
    if (!hero) return null;
    key = key || hero.id;
    if (cache.has(key)) return cache.get(key);
    init(); if (!ready) return null;
    try {
      const chibi = buildChibi(hero);
      chibi.rotation.y = 0;                 // CHÍNH DIỆN
      scene.add(chibi);
      const hy = chibi.userData.headY, hr = chibi.userData.headR;
      // ZOOM SÁT MẶT: khung bám đầu, mặt chiếm ~85% khung, nhìn thẳng
      cam.position.set(0, hy + hr * 0.02, hr * 4.5);
      cam.lookAt(0, hy - hr * 0.02, 0);
      cam.updateProjectionMatrix();
      R.render(scene, cam);
      const url = R.domElement.toDataURL('image/png');
      scene.remove(chibi); disposeGroup(chibi);
      cache.set(key, url);
      return url;
    } catch (e) { return null; }
  },
};
