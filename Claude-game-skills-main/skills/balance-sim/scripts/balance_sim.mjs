// balance_sim.mjs — Monte-Carlo cân bằng SLAPSTICK chạy trên engine thật (headless).
// Seed RNG để tái lập. Báo cáo: winrate đối xứng (sanity ~50%), chênh skill (KPI 65-70%),
// newbie vs bronze (~60%), per-hero winrate (phát hiện hero lệch), độ dài trận (6-12 lượt).
// Chạy: node tools/balance_sim.mjs
import { newBattle, Battle } from '../game/js/engine.js';
import { MOVES, COMBAT, HEROES, BOT_TIERS, SPECIAL_COMBO, specialCombo, comboMultFrom } from '../game/js/data.js';

// ---- seeded RNG (mulberry32) override Math.random để tái lập ----
let _seed = 0x9e3779b9;
function seed(n){ _seed = n>>>0; }
Math.random = function(){ _seed|=0; _seed=_seed+0x6D2B79F5|0; let t=Math.imul(_seed^_seed>>>15,1|_seed); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
const rnd=(a,b)=>a+Math.random()*(b-a);

// ---- cfg skill 2 phía: import thẳng BOT_TIERS (đồng bộ game) + newbie proxy ----
const TIER = { ...BOT_TIERS, newbie:{reaction:[620,1300],dodgeSkill:0.31,perfectSkill:0.26} };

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

function simMatch(heroA, heroB, cfgA, cfgB){
  const b=newBattle(heroA, heroB, 'gold', null);
  const cfg={player:cfgA, bot:cfgB};
  let guard=0;
  while(!Battle.isOver(b) && guard++<200){
    const atk=b.attacker, def=atk==='player'?'bot':'player';
    Battle.turnStart(b, atk);
    if(Battle.isOver(b)) break;
    const move=chooseMove(b, atk, cfg[atk]);
    const ar=attackResult(move, cfg[atk]);
    const di=defenseIntent(b, def, move, cfg[def]);
    const dd=Battle.decideDefense(b, atk, move, ar, di.intent, di.baited);
    // MULTI-TAP Special: player mash theo comboSkill (giá trị kỳ vọng), bot dùng botMult cố định
    let cm=1;
    if(MOVES[move].isSpecial){
      if(atk==='player' && cfg.player.comboSkill!=null){
        const c=specialCombo(b.player.hero);
        cm=comboMultFrom(c.taps*cfg.player.comboSkill, c.taps, c.ceilMult, c.floorMult);
      } else if(atk==='bot') cm=SPECIAL_COMBO.botMult;
    }
    Battle.resolve(b, atk, move, ar, dd.result, cm);
    if(Battle.isOver(b)) break;
    b.attacker=def; b.turn++;
  }
  const w=Battle.isOver(b);
  return {winner: w||'draw', turns: b.turn+1};
}

// CHỈ đo cân bằng F2P core — bỏ pool premium (cố tình mạnh hơn, bán IAP, không nằm trong 4/6/6/4).
const heroIds=HEROES.filter(h=>!h.premium).map(h=>h.id);
const pick=()=>heroIds[Math.floor(Math.random()*heroIds.length)];

function run(label, cfgA, cfgB, N=4000){
  let aw=0,bw=0,draw=0,turns=0;
  for(let i=0;i<N;i++){
    const r=simMatch(pick(),pick(),cfgA,cfgB);
    if(r.winner==='player')aw++; else if(r.winner==='bot')bw++; else draw++;
    turns+=r.turns;
  }
  const wr=(aw/N*100);
  console.log(`  ${label.padEnd(26)} A win ${wr.toFixed(1)}%  | draw ${(draw/N*100).toFixed(1)}%  | avg ${(turns/N).toFixed(1)} lượt`);
  return {wr, turns:turns/N, draw:draw/N};
}

function perHero(cfg, N=1200){
  // mỗi hero đấu field (đối thủ random) ở cùng skill → winrate (phát hiện hero lệch)
  const res=[];
  for(const h of heroIds){
    let w=0,t=0;
    for(let i=0;i<N;i++){ const r=simMatch(h,pick(),cfg,cfg); if(r.winner==='player')w++; t+=r.turns; }
    res.push({h, wr:w/N*100});
  }
  res.sort((a,b)=>b.wr-a.wr);
  const name=id=>HEROES.find(x=>x.id===id).name;
  console.log('  Per-hero winrate vs field (cùng skill, target ~45-55%):');
  for(const r of res){
    const flag = r.wr>57?'  ⚠ MẠNH':(r.wr<43?'  ⚠ YẾU':'');
    console.log(`    ${name(r.h).padEnd(18)} ${r.wr.toFixed(1)}%${flag}`);
  }
  const spread=res[0].wr-res[res.length-1].wr;
  console.log(`  → spread cao nhất−thấp nhất: ${spread.toFixed(1)}đ (càng nhỏ càng cân)`);
}

console.log('='.repeat(70));
console.log(' BALANCE SIM — SLAPSTICK (seed cố định, engine thật)');
console.log('='.repeat(70));
seed(12345);
console.log('\n[1] Sanity — cùng skill nên ~50%:');
run('gold vs gold', TIER.gold, TIER.gold);
run('silver vs silver', TIER.silver, TIER.silver);
console.log('\n[2] Chênh skill — kẻ giỏi nên 60-72% (KPI):');
run('master vs bronze', TIER.master, TIER.bronze);
run('gold vs silver', TIER.gold, TIER.silver);
run('champ vs gold', TIER.champ, TIER.gold);
console.log('\n[3] Newbie vs bot Đồng nương (target ~60%):');
run('newbie vs bronze', TIER.newbie, TIER.bronze);
console.log('\n[4] Cân bằng hero (gold):');
seed(777);
perHero(TIER.gold);
console.log('\n[5] Multi-tap Special — player mash giỏi (combo 90%): per-hero còn cân không? (KPI ±5%)');
seed(777);
perHero({ ...TIER.gold, comboSkill: 0.90 });
console.log('\n' + '='.repeat(70));
