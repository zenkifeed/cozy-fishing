// premium_sim.mjs — Monte-Carlo đo SỨC MẠNH từng PREMIUM hero (engine thật, seed cố định).
// KHÁC balance_sim: KHÔNG để cân bằng — mà để XẾP TIER mạnh/yếu → map sang giá IAP / độ hiếm liveops.
// Mỗi premium hero đấu FIELD core F2P (đối thủ random, CÙNG skill gold) → winrate = "sức mạnh".
// Chạy: node tools/premium_sim.mjs
import { newBattle, Battle } from '../game/js/engine.js';
import { MOVES, COMBAT, HEROES, PREMIUM_HEROES, BOT_TIERS } from '../game/js/data.js';

let _seed = 0x9e3779b9;
function seed(n){ _seed = n>>>0; }
Math.random = function(){ _seed|=0; _seed=_seed+0x6D2B79F5|0; let t=Math.imul(_seed^_seed>>>15,1|_seed); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
const rnd=(a,b)=>a+Math.random()*(b-a);

// AI 2 phía giống balance_sim (đồng bộ logic engine).
function chooseMove(b, key, cfg){
  const s=b[key], foe=Battle.foe(b,key);
  if(s.rage>=COMBAT.rageHitsToSpecial) return 'special';
  const r=Math.random(), aggro=cfg.perfectSkill;
  if(foe.hp<=28 && r<0.5+aggro*0.3) return 'haymaker';
  if(r<0.16) return 'feint';
  if(r<0.16+0.40*aggro) return 'haymaker';
  if(r<0.74) return 'hook';
  return 'jab';
}
function attackResult(move,cfg){
  if(MOVES[move].isSpecial) return 'good';
  const p=cfg.perfectSkill, r=Math.random();
  if(r<p) return 'perfect'; if(r<p+0.60) return 'good'; return 'miss';
}
function defenseIntent(b, defKey, move, cfg){
  const def=b[defKey], m=MOVES[move];
  const react=rnd(cfg.reaction[0],cfg.reaction[1]);
  if(def.stamina<=0) return {intent:'stand',baited:false};
  const readWindow=m.telegraph*1000+(m.dodgeWindow||0);
  let skill=cfg.dodgeSkill;
  if(move==='haymaker')skill+=0.14; else if(move==='jab')skill-=0.14; else if(move==='feint')skill-=0.30;
  const wants=react<=readWindow && Math.random()<skill;
  if(m.isFeint) return {intent:'stand',baited:wants};
  return {intent:wants?'dodge':'stand',baited:false};
}
function simMatch(heroA, heroB, cfg){
  const b=newBattle(heroA, heroB, 'gold', null);
  let guard=0;
  while(!Battle.isOver(b) && guard++<300){
    const atk=b.attacker, def=atk==='player'?'bot':'player';
    Battle.turnStart(b, atk);
    if(Battle.isOver(b)) break;
    const move=chooseMove(b, atk, cfg);
    const ar=attackResult(move, cfg);
    const di=defenseIntent(b, def, move, cfg);
    const dd=Battle.decideDefense(b, atk, move, ar, di.intent, di.baited);
    Battle.resolve(b, atk, move, ar, dd.result);
    if(Battle.isOver(b)) break;
    b.attacker=def; b.turn++;
  }
  return Battle.isOver(b);
}

const coreIds = HEROES.filter(h=>!h.premium).map(h=>h.id);
const pickCore = () => coreIds[Math.floor(Math.random()*coreIds.length)];
const cfg = BOT_TIERS.gold;
const N = 3000;

console.log('='.repeat(72));
console.log(' PREMIUM POWER SIM — winrate từng premium hero vs FIELD core (cùng skill gold)');
console.log(' Mục đích: XẾP TIER → map giá IAP / độ hiếm liveops. KHÔNG để cân bằng.');
console.log('='.repeat(72));
seed(20260616);
const res=[];
for(const h of PREMIUM_HEROES){
  let w=0;
  for(let i=0;i<N;i++){ if(simMatch(h.id, pickCore(), cfg)==='player') w++; }
  res.push({ id:h.id, name:h.name, emoji:h.emoji, key:h.passive.key, wr:w/N*100 });
}
res.sort((a,b)=>b.wr-a.wr);
console.log(`\n  (N=${N} trận/hero vs core field; ~50% = ngang core)\n`);
for(const r of res){
  console.log(`  ${r.emoji} ${r.name.padEnd(20)} [${r.key.padEnd(11)}]  ${r.wr.toFixed(1)}%`);
}
console.log('\n' + '='.repeat(72));
console.log(' Gợi ý tier theo winrate vs core: S ≥58 · A 53–58 · B <53');
console.log('='.repeat(72));
