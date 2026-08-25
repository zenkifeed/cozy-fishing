// probe_rig.mjs — đọc bind-pose của rig Meshy (mọi hero CHUNG 1 rig) để thiết kế animation procedural.
// In ra vị trí THẾ GIỚI (bind) của từng xương + hướng "xương trỏ tới con" trong hệ local → biết
// quy ước trục xương để chọn rotateOnWorldAxis cho cú đấm/giật. KHÔNG sửa file. Chạy:
//   node tools/meshy-gen/probe_rig.mjs [hero_chad]
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const core = require('@gltf-transform/core');
const ext = require('@gltf-transform/extensions');
const draco3d = require('draco3dgltf');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..', '..');
const MODELS = path.join(ROOT, 'game', 'assets', 'models');
const idx = JSON.parse(require('node:fs').readFileSync(path.join(MODELS, 'index.json'), 'utf8'));

// ---- mat4 helpers (column-major glTF) ----
function mInvert(m) {
  const inv = new Array(16);
  const a00=m[0],a01=m[1],a02=m[2],a03=m[3],a10=m[4],a11=m[5],a12=m[6],a13=m[7],
        a20=m[8],a21=m[9],a22=m[10],a23=m[11],a30=m[12],a31=m[13],a32=m[14],a33=m[15];
  const b00=a00*a11-a01*a10,b01=a00*a12-a02*a10,b02=a00*a13-a03*a10,b03=a01*a12-a02*a11,
        b04=a01*a13-a03*a11,b05=a02*a13-a03*a12,b06=a20*a31-a21*a30,b07=a20*a32-a22*a30,
        b08=a20*a33-a23*a30,b09=a21*a32-a22*a31,b10=a21*a33-a23*a31,b11=a22*a33-a23*a32;
  let det=b00*b11-b01*b10+b02*b09+b03*b08-b04*b07+b05*b06;
  if(!det) return null; det=1/det;
  inv[0]=(a11*b11-a12*b10+a13*b09)*det; inv[1]=(a02*b10-a01*b11-a03*b09)*det;
  inv[2]=(a31*b05-a32*b04+a33*b03)*det; inv[3]=(a22*b04-a21*b05-a23*b03)*det;
  inv[4]=(a12*b08-a10*b11-a13*b07)*det; inv[5]=(a00*b11-a02*b08+a03*b07)*det;
  inv[6]=(a32*b02-a30*b05-a33*b01)*det; inv[7]=(a20*b05-a22*b02+a23*b01)*det;
  inv[8]=(a10*b10-a11*b08+a13*b06)*det; inv[9]=(a01*b08-a00*b10-a03*b06)*det;
  inv[10]=(a30*b04-a31*b02+a33*b00)*det; inv[11]=(a21*b02-a20*b04-a23*b00)*det;
  inv[12]=(a11*b07-a10*b09-a12*b06)*det; inv[13]=(a00*b09-a01*b07+a02*b06)*det;
  inv[14]=(a31*b01-a30*b03-a32*b00)*det; inv[15]=(a20*b03-a21*b01+a22*b00)*det;
  return inv;
}
const mPos = (m) => [m[12], m[13], m[14]];

async function main() {
  const heroId = process.argv[2] || 'hero_chad';
  const rel = idx.models[heroId] && idx.models[heroId].glb;
  if (!rel) { console.error('no glb for', heroId); process.exit(1); }
  const io = new core.NodeIO().registerExtensions(ext.ALL_EXTENSIONS)
    .registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule() });
  const doc = await io.read(path.join(ROOT, 'game', 'assets', rel));
  const skin = doc.getRoot().listSkins()[0];
  if (!skin) { console.error('no skin'); process.exit(1); }
  const joints = skin.listJoints();
  const ibmAcc = skin.getInverseBindMatrices();
  const world = {};   // boneName -> world bind matrix (inverse of IBM)
  joints.forEach((j, i) => {
    const ibm = ibmAcc.getElement(i, []);
    world[j.getName()] = mInvert(ibm);
  });
  const P = (n) => world[n] ? mPos(world[n]).map(v => +v.toFixed(3)) : null;
  // parent map from node hierarchy
  const parent = {};
  joints.forEach(j => j.listChildren().forEach(c => { parent[c.getName()] = j.getName(); }));

  console.log('HERO', heroId, '— bind-pose WORLD positions (x right, y up, z toward camera):');
  for (const n of ['Hips','Spine','Spine01','Spine02','neck','Head','headfront',
                   'LeftShoulder','LeftArm','LeftForeArm','LeftHand',
                   'RightShoulder','RightArm','RightForeArm','RightHand',
                   'LeftUpLeg','RightUpLeg','LeftFoot','RightFoot']) {
    const p = P(n); if (p) console.log('  ', n.padEnd(13), p, parent[n] ? '(child of '+parent[n]+')' : '');
  }
  // arm "pointing" direction (parent->child) in WORLD, to see arm layout
  const dir = (a, b) => { const pa=P(a), pb=P(b); if(!pa||!pb) return null; const d=[pb[0]-pa[0],pb[1]-pa[1],pb[2]-pa[2]]; const L=Math.hypot(...d)||1; return d.map(v=>+(v/L).toFixed(2)); };
  console.log('ARM directions (unit, world):');
  console.log('   RightArm->RightForeArm', dir('RightArm','RightForeArm'));
  console.log('   RightForeArm->RightHand', dir('RightForeArm','RightHand'));
  console.log('   LeftArm->LeftForeArm', dir('LeftArm','LeftForeArm'));
  console.log('   Spine->Head (up axis of torso)', dir('Spine','Head'));
}
main().catch(e => { console.error(e); process.exit(1); });
