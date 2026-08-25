// models3d.js — lazy, fail-safe loader cho model 3D Meshy (GLB) sinh từ tools/meshy-gen.
// Game chạy 100% KHÔNG cần model: Models.has(id) sai → scene dùng chibi procedural như cũ.
// Đọc game/assets/models/index.json (do generate3d.js ghi). Lỗi/file:// → im lặng, không model.
import * as THREE from '../lib/three.module.js';
import { GLTFLoader } from '../lib/GLTFLoader.js';
import { DRACOLoader } from '../lib/DRACOLoader.js';

const _loader = new GLTFLoader();
// GLB đã Draco-nén (tools/meshy-gen/optimize3d.js) → cần DRACOLoader + decoder wasm để giải nén hình.
const _draco = new DRACOLoader();
_draco.setDecoderPath('./lib/draco/');
_draco.setDecoderConfig({ type: 'wasm' });
_loader.setDRACOLoader(_draco);
const _cache = new Map();    // heroId -> THREE.Group showroom (cache, dùng lại)
let _index = null;

// map tên clip Meshy → "state" combat (regex trên clip.name, vd "Armature|Combat_Stance|baselayer").
const STATE_MATCH = [
  ['idle',   /combat_stance|idle|stance/i],
  ['attack', /jab|punch|attack|hook|kick/i],
  ['hit',    /slap_reaction|reaction|hit|impact|damage/i],
  ['win',    /victory|cheer|win|celebrat/i],
];

// ============== ANIMATION XƯƠNG PROCEDURAL — diễn MỌI đòn (attack/hit/win/dodge) ==============
// Clip đòn của Meshy DÀI sai nhịp combat: jab 2.0s · slap-reaction 4.9s · victory 9.4s, trong khi 1
// lượt vả chỉ ~0.45s (impact). Phát nguyên clip → cú đấm chạm SAU FX cả giây, kẻ ăn đòn kẹt flinch
// nhiều giây. NÊN: bỏ clip đòn, CHỈ giữ idle (Combat_Stance 1.7s) làm nền, rồi DIỄN đòn bằng cách xoay
// THẲNG vào xương CHỒNG LÊN idle mỗi frame — khớp chính xác nhịp game + điều khiển được. An toàn vì:
//   • idle clip ghi đè 24 xương MỖI frame (mixer.update) → rotateOnAxis cộng lên pose mới → KHÔNG dồn.
//   • model TRÁI bị lật gương (wrap.scale.x<0) nên CÙNG một local-pose tự đối xứng đúng cho cả 2.
//   • rotateOnAxis thuần quaternion-local → miễn nhiễm với scale âm của cha (không decompose matrix).
//   • biên độ về 0 cuối envelope → tự lành, không kẹt pose. Trục+biên đo THỰC (probe_rig + world-delta).
const AX_X = new THREE.Vector3(1, 0, 0), AX_Y = new THREE.Vector3(0, 1, 0), AX_Z = new THREE.Vector3(0, 0, 1);
const _eo = (t) => 1 - (1 - t) * (1 - t) * (1 - t);            // easeOutCubic
const _ei = (t) => t * t * t;                                  // easeInCubic (tăng tốc vào điểm chạm)
const _lp = (a, b, t) => a + (b - a) * t;
// SLAP: ĐỈNH (điểm chạm) phải TRÙNG impact của game. Impact = FX.anticipation+FX.strike = 0.45s; dur
// 0.75s → chạm ở p=0.60. p<0.46 lùi lấy đà 0→−1 · 0.46–0.60 QUẬT −1→+1.3 (easeIn, rít vào chạm) ·
// 0.60–1 theo đà rồi buông +1.3→0.
function _slapCurve(p) {
  if (p < 0.46) return -_eo(p / 0.46);
  if (p < 0.60) return _lp(-1, 1.3, _ei((p - 0.46) / 0.14));
  return _lp(1.3, 0, _eo((p - 0.60) / 0.40));
}
function _hitCurve(p) { return p < 0.12 ? _eo(p / 0.12) : (1 - _eo((p - 0.12) / 0.88)); }   // giật CỰC nhanh → dịu
function _dodgeCurve(p) { return Math.sin(Math.min(1, p) * Math.PI); }                       // né: ngả ra rồi về (1 nhịp)
function _winCurve(p) { return Math.abs(Math.sin(p * Math.PI * 2.4)); }                      // ~2-3 nhịp đấm ăn mừng
// duration khớp nhịp: attack chạm ở 0.45s; hit gọn trong 1 lượt (~0.54s tới toDuel); win vừa cảnh kết.
const PROC_DUR = { attack: 0.75, hit: 0.5, win: 1.2, dodge: 0.42 };   // giây

// ART DIRECTION (GDD §nghệ thuật + tham chiếu Brawl Stars): model 3D phải MATTE + CEL-SHADED, KHÔNG
// bóng nhựa. Meshy trả material PBR (MeshStandardMaterial) roughness thấp → bóng & "trơn". Ta thay
// bằng MeshToonMaterial: giữ nguyên texture diffuse (map) + màu, bỏ specular/metal, thêm GRADIENT RAMP
// 3 nấc → bóng đổ chia khối kiểu hoạt hình. Kết hợp outline inverted-hull (addOutline ở scene) cho
// nét viền đậm đặc trưng Brawl Stars.
let _toonRampTex = null;
function _toonRamp() {
  if (_toonRampTex) return _toonRampTex;
  // 3 nấc tối→sáng (shadow / mid / light) — banding mềm, nịnh mắt mà vẫn rõ khối
  const ramp = new Uint8Array([105, 188, 255]);
  const t = new THREE.DataTexture(ramp, ramp.length, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  _toonRampTex = t;
  return t;
}
// đổi 1 material PBR (Meshy) → MeshBasicMaterial UNLIT (yêu cầu user: "mesh stay unlit"). GIỮ texture
// diffuse (map) + màu + alpha; KHÔNG ăn đèn, KHÔNG bóng/specular tự thân. Shading đã bake sẵn vào texture
// (art 2D Brawl Stars); khối hình nổi lên nhờ BÓNG ĐỔ XUỐNG SÀN (scene.js shadow map), không nhờ shading
// bề mặt. toneMapped=false giữ màu texture đúng như vẽ.
function _toonify(src) {
  if (!src || src.isMeshBasicMaterial) return src;
  const m = new THREE.MeshBasicMaterial({
    map: src.map || null,
    color: src.color ? src.color.clone() : new THREE.Color(0xffffff),
    transparent: !!src.transparent,
    alphaTest: src.alphaTest || 0,
    side: THREE.FrontSide,
    toneMapped: false,
  });
  if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
  return m;
}

// VIỀN ĐẬM kiểu Brawl Stars: inverted-hull — clone SkinnedMesh, đẩy đỉnh theo PHÁP TUYẾN trong
// vertex shader (chừa skinning lo phần xương) rồi vẽ mặt SAU (BackSide) màu mực tối → thành nét viền
// bám theo animation. Fail-safe từng mesh; đánh dấu isOutline để _preciseLocalBox bỏ qua (khỏi phình bbox).
function _outlineMaterial(thickness, color) {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.outlineThk = { value: thickness };
    shader.vertexShader = 'uniform float outlineThk;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n  transformed += normalize(normal) * outlineThk;'
    );
  };
  return m;
}
function _addOutlines(root, thickness = 0.02) {
  const skinned = [];
  root.traverse((o) => { if (o.isSkinnedMesh && !o.userData.isOutline) skinned.push(o); });
  for (const sm of skinned) {
    try {
      if (!sm.geometry.attributes.normal) continue;   // không có pháp tuyến → bỏ
      const out = new THREE.SkinnedMesh(sm.geometry, _outlineMaterial(thickness, 0x1c0a12));
      out.bind(sm.skeleton, sm.bindMatrix);
      out.userData.isOutline = true;
      out.frustumCulled = false;
      out.renderOrder = -1;
      (sm.parent || root).add(out);
    } catch (_) {}
  }
}

// chuẩn hoá 1 gltf.scene: căn giữa XZ, chân y=0, scale về targetHeight → trả {wrap, root}.
function _normalize(root, targetHeight) {
  root.traverse((o) => {
    if (o.isMesh && o.material) {
      o.frustumCulled = false;
      o.castShadow = true;       // đổ bóng xuống sàn (scene shadow map) — cho khối hình "đứng" trên đài
      o.receiveShadow = false;   // KHÔNG nhận bóng lên chính mình (user: unlit, no self-shadow)
      o.material = Array.isArray(o.material) ? o.material.map(_toonify) : _toonify(o.material);
    }
  });
  // OUTLINE inverted-hull ĐÃ BỎ (user: "stroke spiking outward"): pháp tuyến Meshy gãy ở cạnh cứng →
  // đẩy đỉnh theo normal sinh "gai" chĩa ra. _addOutlines/_outlineMaterial vẫn còn bên trên nếu sau
  // này muốn outline kiểu post-process (edge-detect, không gai).
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3(); box.getSize(size);
  const center = new THREE.Vector3(); box.getCenter(center);
  root.position.set(-center.x, -box.min.y, -center.z);
  const wrap = new THREE.Group();
  wrap.add(root);
  wrap.scale.setScalar(size.y > 1e-4 ? targetHeight / size.y : 1);
  wrap.userData.isMeshyModel = true;
  wrap.userData.modelHeight = targetHeight;   // chiều cao chuẩn — refit về đúng giá trị này sau frame đầu
  // Box3.setFromObject(root) chỉ đo HÌNH HỌC BIND (un-skinned) của SkinnedMesh → với rig Meshy sai
  // tới ~2.5–3× (xương có scale baked) → model phình to & lút sàn. Đánh dấu refit: scene.js đo lại
  // bbox ĐÃ-SKIN (precise) sau khi model render ≥1 frame rồi sửa scale + chân y=0 cho ĐÚNG.
  wrap.userData.needsRefit = true;
  wrap.userData.targetHeight = targetHeight;
  return wrap;
}

// bbox của model ĐÃ-SKIN (áp bone transform từng đỉnh) trong HỆ TOẠ ĐỘ wrap-local — bất biến với
// scale/rotation của wrap & cha (Y-rot không đổi chiều cao). Cần bone.matrixWorld đã cập nhật
// (sau mixer.update + updateWorldMatrix). Trả Box3 | null (chưa có skinned mesh / xương chưa pose).
const _v = new THREE.Vector3();
function _preciseLocalBox(wrap) {
  const root = wrap.children[0];
  if (!root) return null;
  wrap.updateWorldMatrix(true, true);
  root.traverse((o) => { if (o.isSkinnedMesh) o.skeleton.update(); });
  const inv = wrap.matrixWorld.clone().invert();
  const box = new THREE.Box3();
  let any = false;
  root.traverse((o) => {
    if (o.isSkinnedMesh && !o.userData.isOutline && o.geometry && o.geometry.attributes.position) {
      const p = o.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        _v.fromBufferAttribute(p, i);
        o.applyBoneTransform(i, _v);     // đỉnh đã skin (mesh-local theo bone world)
        _v.applyMatrix4(o.matrixWorld);  // → world
        _v.applyMatrix4(inv);            // → wrap-local (bỏ transform của wrap+cha)
        box.expandByPoint(_v);
        any = true;
      }
    }
  });
  return any ? box : null;
}

// Chọn xương ĐẦU từ map tên→bone (rig Meshy kiểu Mixamo: 'Head', đôi khi 'mixamorigHead'…). Dùng để
// neo lớp mặt 2D (chibi) đắp lên đầu model 3D. Ưu tiên 'head' token, rồi bất kỳ tên chứa 'head', rồi 'neck'.
function _pickHeadBone(bones) {
  const names = Object.keys(bones);
  let n = names.find((x) => /(^|[^a-z])head([^a-z]|$)/i.test(x))
       || names.find((x) => /head/i.test(x))
       || names.find((x) => /neck/i.test(x));
  return n ? bones[n] : null;
}
// Tìm xương đầu trong 1 Object3D bất kỳ (model showroom KHÔNG có FighterController → không cache bones).
function findHeadBone(obj) {
  const bones = {};
  obj.traverse((o) => { if (o.isBone) bones[o.name] = o; });
  return _pickHeadBone(bones);
}

// ============== TÍNH CÁCH HOÁ POSE/ANIM — mỗi nhân vật đứng & đánh theo archetype + vóc dáng ==============
// Tất cả model dùng CHUNG 1 idle clip (Combat_Stance) + 1 bộ proc-anim → ai cũng đứng/đánh y hệt. Khắc
// phục: từ `archetype` (lối chơi) + `build` (to/nhỏ) suy ra 1 "style" rồi ĐẮP THÊM tư thế đứng riêng
// (chúi/ngả, thủ tay cao/thấp, nghiêng đầu) + nhịp đung đưa riêng (nhanh/chậm, mạnh/nhẹ) + biên đòn riêng.
// Đắp bằng rotateOnAxis SAU mixer mỗi frame (như proc-anim) → cộng lên clip, không dồn, tự lành.
const _STYLES = {
  // lean(+chúi tới/−ngả sau) · guard(+tay cao/−tay thấp) · sway biên · swaySpd · head(+cúi) · tilt(nghiêng đầu) · atk(biên đòn)
  heavy:    { lean: -0.05, guard: -0.13, sway: 0.055, swaySpd: 0.0016, head:  0.04, tilt: 0,     atk: 1.24, foot: 0.10 },  // trâu: nặng nề, tay buông, lắc chậm
  aggro:    { lean:  0.12, guard:  0.17, sway: 0.034, swaySpd: 0.0042, head: -0.05, tilt: 0,     atk: 1.14, foot: 0.05 },  // áp sát: chúi tới, thủ cao, căng
  nimble:   { lean:  0.03, guard:  0.10, sway: 0.026, swaySpd: 0.0066, head:  0.00, tilt: 0,     atk: 0.90, foot: 0 },     // tốc độ: nhẹ, lắc nhanh
  tricky:   { lean:  0.02, guard: -0.11, sway: 0.060, swaySpd: 0.0052, head: -0.03, tilt: 0.07,  atk: 1.00, foot: 0 },     // quấy rối: cợt nhả, tay lơi, nghiêng đầu
  balanced: { lean:  0.04, guard:  0.02, sway: 0.038, swaySpd: 0.0034, head:  0.00, tilt: 0,     atk: 1.00, foot: 0.03 },
};
function styleFor(hero) {
  const a = ((hero && hero.archetype) || '').toLowerCase();
  let key = 'balanced';
  if (/tank|trâu|bất động|counter|đứng|bị động|chống/.test(a)) key = 'heavy';
  else if (/bùng nổ|áp sát|sát thủ|tốc chiến|bạo|công|burst|assassin/.test(a)) key = 'aggro';
  else if (/tốc độ|tempo|né|nhanh|linh|dodge|speed/.test(a)) key = 'nimble';
  else if (/quấy rối|debuff|bốc mùi|dot|chảy máu|độc|lừa|ảo|poison|harass/.test(a)) key = 'tricky';
  const s = Object.assign({ key }, _STYLES[key]);
  // vóc dáng (build.body): con TO → ngả nặng hơn, lắc chậm hơn, đòn mạnh hơn; con NHỎ → lắc nhanh, nhẹ
  const body = (hero && hero.appearance && hero.appearance.build && hero.appearance.build.body) || 1;
  if (body > 1.15) { s.lean -= 0.02 * (body - 1); s.swaySpd *= (1 - 0.18 * (body - 1)); s.atk *= (1 + 0.12 * (body - 1)); }
  else if (body < 0.95) { s.swaySpd *= (1 + 0.25 * (1 - body)); s.sway *= 0.85; }
  return s;
}
// Đắp tư thế đứng + đung đưa theo style lên xương (sau mixer). Biên nhỏ → kể cả trục lệch nhẹ vẫn an toàn.
function applyIdleStyle(B, st, t, k = 1) {
  if (!B || !st) return;
  const R = (n, ax, a) => { const b = B[n]; if (b && a) b.rotateOnAxis(ax, a); };
  // tư thế GIỮ (mỗi frame): chúi/ngả thân · thủ tay · cúi/nghiêng đầu · chùng gối theo "foot"
  R('Spine', AX_X, st.lean);  R('Spine01', AX_X, st.lean * 0.4);
  R('RightForeArm', AX_X, st.guard);  R('LeftForeArm', AX_X, st.guard);
  R('Head', AX_X, st.head);  if (st.tilt) R('neck', AX_Z, st.tilt);
  if (st.foot) { R('RightUpLeg', AX_X, -st.foot * 0.5); R('LeftUpLeg', AX_X, -st.foot * 0.5); }   // chùng gối → trụ vững (con trâu)
  // ĐUNG ĐƯA sống động (biên/nhịp theo tính cách): xoắn thân nhẹ + gật đầu lệch pha
  const s = Math.sin(t * st.swaySpd) * st.sway * k;
  R('Spine', AX_Y, s);  R('Spine01', AX_Y, s * 0.6);  R('neck', AX_Y, s * 0.4);
  R('Spine', AX_Z, Math.sin(t * st.swaySpd * 0.7 + 1) * st.sway * 0.5 * k);   // lắc lư trọng tâm
}

// Điều khiển animation 1 đấu thủ model: idle = clip Combat_Stance (loop); attack/hit/win/dodge = xương procedural.
class FighterController {
  constructor(group, mixer, states, hero) {
    this.group = group; this.mixer = mixer; this.states = states;   // states.idle = clip nền (các state đòn diễn bằng xương)
    this._actions = new Map(); this.current = null;
    this.bones = {}; group.traverse((o) => { if (o.isBone) this.bones[o.name] = o; });   // cache xương cho proc-anim
    this.headBone = _pickHeadBone(this.bones);   // neo lớp mặt 2D biểu cảm (scene._updateFaceOverlay)
    this.style = styleFor(hero);                  // pose/anim theo tính cách nhân vật
    this._idleT = Math.random() * 1000;           // lệch pha đung đưa giữa 2 đấu thủ
    this._proc = null;
    // motionScale<1 khi OS "giảm chuyển động" (đòn xương dịu lại, không tắt hẳn).
    this.motionScale = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.55 : 1; } catch { return 1; } })();
    this.play('idle');
  }
  _action(clip) { if (!this._actions.has(clip)) this._actions.set(clip, this.mixer.clipAction(clip)); return this._actions.get(clip); }
  play(state, { fade = 0.16 } = {}) {
    // ĐÒN (attack/hit/win/dodge): LUÔN diễn bằng xương procedural (khớp nhịp 0.45s + điều khiển được).
    // Clip Meshy cho các đòn này dài 2–9s, lệch hẳn nhịp → bỏ; chỉ idle dùng clip làm nền chuyển động.
    if (state === 'attack' || state === 'hit' || state === 'win' || state === 'dodge') {
      this._proc = { state, t: 0, p: 0, dur: PROC_DUR[state] || 0.6 };
      return;
    }
    const clip = this.states.idle; if (!clip) return;
    const a = this._action(clip);
    const prev = this.current;
    a.reset(); a.setLoop(THREE.LoopRepeat, Infinity);
    a.timeScale = 1; a.setEffectiveWeight(1); a.enabled = true; a.fadeIn(fade); a.play();
    if (prev && prev !== a) prev.fadeOut(fade);
    this.current = a;
  }
  // diễn 1 đòn bằng xương (chồng lên idle clip vừa được mixer ghi frame này). Biên về 0 cuối envelope → không dồn.
  _applyProc() {
    const pr = this._proc, B = this.bones, k = this.motionScale; if (!pr) return;
    const R = (n, ax, a) => { const b = B[n]; if (b && a) b.rotateOnAxis(ax, a); };
    if (pr.state === 'attack') {
      const amp = (this.style && this.style.atk) || 1;   // biên đòn theo tính cách (trâu nặng / nhanh nhẹ)
      const s = _slapCurve(pr.p) * k * amp, fwd = Math.max(0, s), back = Math.max(0, -s);
      // xoắn thân TỚI DẦN (Spine→Spine01→Spine02) dồn lực; chúi vào lúc quật, hơi coil lúc lấy đà
      R('Spine', AX_Y, 0.46 * s);  R('Spine01', AX_Y, 0.32 * s);  R('Spine02', AX_Y, 0.22 * s);
      R('Spine', AX_X, 0.07 * fwd - 0.12 * back);   // chúi NHẸ thôi (root đã ngả sẵn) — giữ đầu hướng địch, tránh gập gục
      // cánh tay quét + cẳng tay duỗi lúc chạm; tay kia giật ngược (đối lực); đầu xoay theo đòn
      R('RightArm', AX_X, -1.05 * s);  R('RightForeArm', AX_X, -0.55 * fwd);
      R('LeftArm', AX_X, 0.30 * fwd);  R('neck', AX_Y, 0.10 * s);
    } else if (pr.state === 'hit') {
      const w = _hitCurve(pr.p) * k;
      R('Spine', AX_X, -0.40 * w);  R('Spine01', AX_X, -0.30 * w);  R('Spine02', AX_X, -0.16 * w);
      R('neck', AX_X, -0.30 * w);   R('Head', AX_X, -0.22 * w);     R('Spine', AX_Y, 0.14 * w);   // ngả sau + rung xoắn
    } else if (pr.state === 'dodge') {
      const d = _dodgeCurve(pr.p) * k;
      R('Spine', AX_X, -0.34 * d);  R('Spine01', AX_X, -0.22 * d);  R('Spine', AX_Y, -0.20 * d);  R('neck', AX_X, -0.12 * d);
    } else if (pr.state === 'win') {
      const w = _winCurve(pr.p) * k, lean = _eo(Math.min(1, pr.p * 4)) * (1 - pr.p) * k;
      R('Spine', AX_X, -0.16 * lean);                              // ưỡn ngực ra sau
      R('RightArm', AX_Z, 0.85 * w);  R('LeftArm', AX_Z, -0.85 * w);   // 2 nắm đấm ăn mừng (mirror local)
    }
  }
  update(dt) {
    this.mixer.update(dt);
    this._idleT += dt;
    const pr = this._proc;
    if (pr) { pr.t += dt; pr.p = pr.t / pr.dur; if (pr.p >= 1) this._proc = null; else this._applyProc(); }
    else applyIdleStyle(this.bones, this.style, this._idleT, this.motionScale);   // đứng idle → đắp tư thế + đung đưa theo tính cách
  }
}

export const Models = {
  async init(base = './assets/models/') {
    try {
      const res = await fetch(base + 'index.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error('no model index');
      _index = await res.json();
    } catch (_) {
      _index = { models: {} };   // chưa gen model 3D → procedural hoàn toàn
    }
  },

  // Sửa kích cỡ THẬT của model sau khi đã render (xương đã pose): đo bbox đã-skin, scale wrap về
  // đúng targetHeight, đặt lại chân y=0 + căn giữa X/Z. Gọi mỗi frame tới khi true (xương sẵn sàng).
  // Idempotent: clear cờ needsRefit khi xong. KHÔNG throw. Trả true nếu vừa sửa xong.
  refit(wrap) {
    if (!wrap || !wrap.userData || !wrap.userData.needsRefit) return false;
    try {
      const box = _preciseLocalBox(wrap);
      if (!box) return false;
      const size = new THREE.Vector3(); box.getSize(size);
      const center = new THREE.Vector3(); box.getCenter(center);
      if (!(size.y > 1e-3)) return false;   // xương chưa pose (bbox dẹt) → thử lại frame sau
      const root = wrap.children[0];
      const target = wrap.userData.targetHeight || 1.9;
      const newScale = target / size.y;
      // chốt an toàn: rig Meshy luôn bị fast-normalize phóng TO (skinned > bind) → refit phải THU NHỎ.
      // nếu newScale phình >8× scale hiện tại nghĩa là vẫn đo trúng pose dẹt (xương chưa sẵn) → bỏ, thử lại.
      if (newScale > wrap.scale.x * 8) return false;
      // center/min đo trong wrap-local (đã gồm root.position hiện tại) → dịch root để chân=0, giữa X/Z
      root.position.x -= center.x;
      root.position.y -= box.min.y;
      root.position.z -= center.z;
      wrap.scale.setScalar(newScale);
      wrap.userData.modelHeight = target;
      wrap.userData.needsRefit = false;
      return true;
    } catch (_) { return false; }
  },

  findHeadBone,   // tìm xương đầu trong 1 model (cho lớp mặt 2D ở showroom — không có FighterController)
  has(heroId) { return !!(_index && _index.models && _index.models[heroId] && _index.models[heroId].glb); },
  meta(heroId) { return (_index && _index.models && _index.models[heroId]) || null; },
  // sẵn sàng làm đấu thủ battle: có rig + ít nhất 1 clip animation.
  fighterReady(heroId) { const m = this.meta(heroId); return !!(m && m.rigged && m.animations && Object.keys(m.animations).length); },

  // Showroom: load + chuẩn hoá, AnimationMixer loop clip đầu. Cache theo hero. Trả Group|null.
  async load(heroId, { assetBase = './assets/', targetHeight = 1.9, hero = null } = {}) {
    if (!this.has(heroId)) return null;
    if (_cache.has(heroId)) return _cache.get(heroId);
    try {
      const gltf = await _loader.loadAsync(assetBase + _index.models[heroId].glb);
      const wrap = _normalize(gltf.scene, targetHeight);
      if (gltf.animations && gltf.animations.length) {
        const mixer = new THREE.AnimationMixer(gltf.scene);
        mixer.clipAction(gltf.animations[0]).play();
        wrap.userData.mixer = mixer; wrap.userData.clips = gltf.animations;
      }
      // tư thế idle theo tính cách (showroom KHÔNG có FighterController) → scene gọi applyShowroomIdle mỗi frame
      wrap.userData.idleStyle = styleFor(hero);
      wrap.userData.idleBones = {}; gltf.scene.traverse(o => { if (o.isBone) wrap.userData.idleBones[o.name] = o; });
      wrap.userData.idleT = Math.random() * 1000;
      _cache.set(heroId, wrap);
      return wrap;
    } catch (_) { return null; }
  },

  // Showroom: đắp tư thế idle theo tính cách lên model (gọi mỗi frame, SAU mixer.update). KHÔNG throw.
  applyShowroomIdle(wrap, dtSec) {
    const u = wrap && wrap.userData; if (!u || !u.idleStyle || !u.idleBones) return;
    u.idleT = (u.idleT || 0) + dtSec;
    applyIdleStyle(u.idleBones, u.idleStyle, u.idleT, 1);
  },

  // Battle: load model + GỘP mọi clip combat (từ các anim_*.glb cùng skeleton) → FighterController.
  // KHÔNG cache (mỗi đấu thủ 1 instance riêng — kể cả mirror cùng hero). Trả controller|null.
  async loadFighter(heroId, { assetBase = './assets/', targetHeight = 1.9, hero = null } = {}) {
    const m = this.meta(heroId);
    if (!m || !m.rigged || !m.glb) return null;
    try {
      const baseGltf = await _loader.loadAsync(assetBase + m.glb);
      const root = baseGltf.scene;
      const wrap = _normalize(root, targetHeight);
      const mixer = new THREE.AnimationMixer(root);
      // gộp clip: của file primary + từng anim_*.glb còn lại (cùng rig → track bám tên xương khớp).
      const allClips = [...(baseGltf.animations || [])];
      const files = m.animations || {};
      for (const file of Object.values(files)) {
        if (file === m.glb) continue;
        try { const g = await _loader.loadAsync(assetBase + file); allClips.push(...(g.animations || [])); } catch (_) {}
      }
      // map clip → state (lần khớp đầu thắng); thiếu state nào thì play(state) đó no-op.
      const states = {};
      for (const clip of allClips) {
        for (const [state, re] of STATE_MATCH) { if (!states[state] && re.test(clip.name)) { states[state] = clip; break; } }
      }
      if (!states.idle && allClips.length) states.idle = allClips[0];   // fallback idle = clip đầu
      return new FighterController(wrap, mixer, states, hero);
    } catch (_) { return null; }
  },
};
