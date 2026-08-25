// client_sim.mjs — kiểm thử end-to-end DÙNG CHÍNH net.js (client thật) vs server thật.
// Mô phỏng 2 người chơi → chứng minh backend chia sẻ trạng thái: BXH chung, thách đấu chéo, bang chung.
// Chạy:  node tools/server/server.mjs   (terminal 1)
//        node tools/server/client_sim.mjs (terminal 2)
import { Net } from '../../game/js/net.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  ✗ FAIL:', m); } };
Net.base = process.env.API || 'http://localhost:8190';
Net.online = true;
const as = (pid, name) => { Net.pid = pid; Net.name = name; };

if (!(await Net.ping())) { console.log('⚠️  Server chưa chạy ở', Net.base, '— mở: node tools/server/server.mjs'); process.exit(2); }

// tên duy nhất theo lần chạy (tránh đụng dữ liệu test cũ trong db)
const TAG = 'Sim' + (process.pid % 1000);
const AN = '🦊 Alice' + TAG, BN = '🐻 Bob' + TAG;

console.log('== SAVE SYNC + BXH TOÀN CẦU (2 người chơi thật) ==');
as('a_' + TAG, AN);
await Net.push({ trophy: 1500, wins: 5, losses: 1, selectedHero: 'hero_chad', survivalBest: 14 });
as('b_' + TAG, BN);
await Net.push({ trophy: 1850, wins: 9, losses: 2, selectedHero: 'hero_ninja', survivalBest: 9 });

as('a_' + TAG, AN);
const lb = await Net.leaderboard(40);
const names = lb.rows.filter(r => !r.gap).map(r => r.name);
ok(names.includes(AN) && names.includes(BN), 'BXH toàn cầu chứa cả 2 người chơi thật');
const aRow = lb.rows.find(r => r.name === AN), bRow = lb.rows.find(r => r.name === BN);
ok(lb.rows.some(r => r.me) && aRow && aRow.me === true, 'người gọi (Alice) được đánh dấu me:true');
ok(aRow && bRow && bRow.rank < aRow.rank, 'Bob (1850) xếp trên Alice (1500) — đúng thứ tự trophy');

const sv = await Net.survivalLeaderboard();
ok(sv.rows.some(r => r.name === AN && r.wave === 14), 'BXH sống còn toàn cầu có Alice (best 14)');

console.log('== THÁCH ĐẤU CHÉO NGƯỜI CHƠI ==');
as('a_' + TAG, AN);
const posted = await Net.postChallenge(0, 4, 3, AN);
ok(posted && posted.code, 'Alice đăng mã thách đấu: ' + (posted && posted.code));
as('b_' + TAG, BN);
const fetched = await Net.getChallenge(posted.code);
ok(fetched && fetched.challenge, 'Bob tra được mã của Alice');
ok(fetched.challenge.winnerName === AN, 'Bob thấy ĐÚNG tên người khoe = Alice (viral thật)');
ok(fetched.challenge.streak === 3, 'streak khoe = 3 truyền đúng');

console.log('== BANG CHUNG (membership chia sẻ) ==');
as('a_' + TAG, AN);
const created = await Net.clanCreate('Hội Vả ' + TAG, '🧪');
const cid = created.clan.id;
ok(cid, 'Alice tạo bang thật: ' + cid);
as('b_' + TAG, BN);
await Net.clanJoin(cid);
const detail = await Net.clanGet(cid);
const roster = detail.clan.roster.map(m => m.name);
ok(roster.includes(AN) && roster.includes(BN), 'roster bang chứa CẢ 2 người chơi thật (chia sẻ server)');
await Net.clanContribute(150, 30);
const lb2 = await Net.clanLeaderboard();
ok(lb2.rows.some(r => r.name === 'Hội Vả ' + TAG), 'bang xuất hiện trên BXH bang toàn cầu');

// dọn: rời bang để không rác db demo
as('sim_alice', '🦊 Alice'); await Net.clanLeave();
as('sim_bob', '🐻 Bob'); await Net.clanLeave();

console.log(`\n==> ${pass} pass, ${fail} fail  (client THẬT net.js vs server THẬT)`);
process.exit(fail ? 1 : 0);
