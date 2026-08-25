// mm_sim.mjs — kiểm chứng ĐƯỜNG CONG CẢM XÚC (fake MM segment + VẬN MAY) trên engine thật.
// Mỗi segment lái: botFrac (sức bot, ở đây stats neutral nên chỉ skillMul + luck tác động),
// skillMul (kỹ năng tier bot) + luck (clutch CHỈ phe người chơi). Sim người chơi ~ kỹ năng
// gold để soi winrate từng kèo + đo "khoảnh khắc vận may" (clutch né/crit) bung ra bao nhiêu.
// Chạy: node tools/mm_sim.mjs
import { newBattle, Battle, Meta } from '../game/js/engine.js';
import { MOVES, COMBAT, HEROES, BOT_TIERS, MM_SEGMENTS, MM_CASUAL } from '../game/js/data.js';

let _seed = 0x1234567;
Math.random = function(){ _seed|=0; _seed=_seed+0x6D2B79F5|0; let t=Math.imul(_seed^_seed>>>15,1|_seed); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
const rnd=(a,b)=>a+Math.random()*(b-a);

// AI điều khiển 1 phía (giống balance_sim) — dùng cho CẢ người-chơi-proxy lẫn bot.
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
function attackResult(move,cfg){ if(MOVES[move].isSpecial) return 'good'; const p=cfg.perfectSkill,r=Math.random(); if(r<p)return'perfect'; if(r<p+0.60)return'good'; return'miss'; }
function defenseIntent(b, defKey, move, cfg){
  const def=b[defKey], m=MOVES[move]; const react=rnd(cfg.reaction[0],cfg.reaction[1]);
  if(def.stamina<=0) return {intent:'stand',baited:false};
  const readWindow=m.telegraph*1000+(m.dodgeWindow||0); let skill=cfg.dodgeSkill;
  if(move==='haymaker')skill+=0.14; else if(move==='jab')skill-=0.14; else if(move==='feint')skill-=0.30;
  const wants=react<=readWindow && Math.random()<skill;
  if(m.isFeint) return {intent:'stand',baited:wants};
  return {intent:wants?'dodge':'stand',baited:false};
}

const PLAYER = BOT_TIERS.gold;   // người chơi proxy ~ kỹ năng gold

function simMatch(botCfg, luck){
  // stats neutral 2 bên (derived=null) → soi thuần tác động skillMul + luck của segment
  const b=newBattle('hero_chad','hero_nonna','gold', null, {}, null, { luck, botCfg });
  const cfg={player:PLAYER, bot:botCfg};
  let clutchDodge=0, clutchCrit=0, guard=0;
  while(!Battle.isOver(b) && guard++<200){
    const atk=b.attacker, def=atk==='player'?'bot':'player';
    Battle.turnStart(b, atk); if(Battle.isOver(b)) break;
    const move=chooseMove(b,atk,cfg[atk]); const ar=attackResult(move,cfg[atk]);
    const di=defenseIntent(b,def,move,cfg[def]);
    const dd=Battle.decideDefense(b,atk,move,ar,di.intent,di.baited);
    if(dd.clutch && def==='player') clutchDodge++;
    const ev=Battle.resolve(b,atk,move,ar,dd.result);
    if(ev.clutch && atk==='player') clutchCrit++;
    if(Battle.isOver(b)) break; b.attacker=def; b.turn++;
  }
  return { win: Battle.isOver(b)==='player', clutchDodge, clutchCrit };
}

console.log('\n MM SIM — ĐƯỜNG CONG CẢM XÚC (người chơi proxy ~ gold, stats neutral)\n' + '='.repeat(66));
console.log('  (skillMul cao = bot đọc bài giỏi + phản xạ nhanh; luck = vận may CHỈ phe người chơi)\n');
const N=4000;
const rows=[...MM_SEGMENTS.map(s=>({id:s.id,label:s.label,skillMul:s.skillMul,luck:s.luck})),
            {id:MM_CASUAL.id,label:MM_CASUAL.label,skillMul:MM_CASUAL.skillMul,luck:MM_CASUAL.luck}];
for(const seg of rows){
  const cfg=Meta.scaledBotCfg('gold', seg.skillMul);
  let wins=0, cd=0, cc=0;
  for(let i=0;i<N;i++){ const r=simMatch(cfg, seg.luck); if(r.win)wins++; cd+=r.clutchDodge; cc+=r.clutchCrit; }
  const wr=(wins/N*100).toFixed(1).padStart(5);
  const luckPer=((cd+cc)/N).toFixed(2);
  console.log(`  ${seg.label.padEnd(10)} skillMul ${seg.skillMul.toFixed(2)} · luck ${seg.luck.toFixed(2).padStart(4)}  →  thắng ${wr}%  | vận-may/trận ${luckPer} (né ${(cd/N).toFixed(2)} + crit ${(cc/N).toFixed(2)})`);
}
console.log('\n  Kỳ vọng: GÀ MỜ/KÈO DƯỚI thắng cao + nhiều vận may (cứu thua, comeback);');
console.log('           KHẮC TINH thắng thấp + ít vận may (đỉnh thử thách). ĐƯỜNG CONG ↗.\n');
