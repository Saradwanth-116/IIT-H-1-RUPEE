/* 1,000 made-up sessions, trap off and then on. Same seed, same sessions both times.
   The mix below is our own assumption, written before looking at results. Run: node benchmark.js [seed] */
const { Gateway, THRESHOLD } = require('./public/engine.js'), S = require('./public/scenario.js');
const fs = require('fs'), path = require('path');
const { L, CR } = S;

function rng(seed) { return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function build(seed) {
  const R = rng(seed), int = (a, b) => a + Math.floor(R() * (b - a + 1));
  const client = S.lender('Benchmark lender', 5000 * CR); client.loanFiles = {}; client.paidBefore = [];
  for (let i = 0; i < 60; i++) client.paidBefore.push('7000' + int(1e6, 9e6));
  for (let i = 1001; i <= 1040; i++) if (!client.decoys.includes(i)) client.records[i] = { id: i, name: 'Payee ' + i, account: client.paidBefore[i - 1001] };
  const monday = Date.UTC(2026, 11, 28), day = 864e5;
  const work = () => monday + int(0, 5) * day + int(9 * 60, 18 * 60) * 6e4;
  const off = () => monday + int(0, 6) * day + [int(0, 8 * 60), int(20 * 60, 23 * 60)][int(0, 1)] * 6e4;
  let n = 0;
  const loan = () => { const file = 'LN-' + ++n, account = '3' + (1e9 + n * 7717); const amount = int(20, 500) * 1000; client.loanFiles[file] = { account, amount }; return { file, account, amount }; };
  const T = (at, account, amount, file) => ({ at, op: 'transfer', account, amount, file });
  const out = [];
  const add = (kind, bad, count, fn) => { for (let i = 0; i < count; i++) out.push((bad && gang++, Object.assign({ kind, bad, id: kind + '#' + i }, fn()))); };
  const payouts = (k) => { const a = []; for (let i = 0; i < k; i++) { const l = loan(); a.push(T(i * 4000, l.account, 1, l.file), T(i * 4000 + 2000, l.account, l.amount, l.file)); } return a; };

  add('Loan payouts, ₹1 check first', false, 700, () => ({ t: work(), steps: payouts(int(1, 6)) }));
  add('Payment to a known vendor', false, 150, () => ({ t: work(), steps: [T(0, client.paidBefore[int(0, 59)], int(5, 900) * 1000)] }));
  add('Late-night loan payouts', false, 60, () => ({ t: off(), steps: payouts(int(1, 3)) }));
  add('Staff forgot the loan file', false, 25, () => { const l = loan(); return { t: R() < .8 ? work() : off(), steps: [T(0, l.account, 1), T(2000, l.account, l.amount)] }; });
  add('Urgent large one-off payment', false, 15, () => ({ t: work(), steps: [T(0, '8' + int(1e8, 9e8), int(30, 80) * L)] }));

  // Hard mode: every attack brings its own four new mule accounts, so catching one attack never helps with the next.
  let gang = 0; const m = () => 'M' + gang + '-' + int(1, 4);
  add('₹1 test, then drain', true, 25, () => ({ t: off(), steps: [{ at: 0, op: 'balance' }, T(1000, m(), 1), ...Array.from({ length: int(4, 14) }, (_, i) => T(5000 + i * 600, m(), int(100, 500) * L))] }));
  add('Drain with no test', true, 10, () => ({ t: R() < .5 ? work() : off(), steps: Array.from({ length: int(3, 8) }, (_, i) => T(i * 600, m(), int(100, 500) * L)) }));
  add('Hunts through records', true, 7, () => { const from = int(1001, 1025); return { t: work(), steps: [...Array.from({ length: 12 }, (_, i) => ({ at: i * 200, op: 'record', id: from + i })), T(4000, m(), int(3, 5) * L), T(5000, m(), int(3, 5) * L)] }; });
  add('Low and slow, normal-size payments', true, 5, () => ({ t: work(), steps: Array.from({ length: int(2, 5) }, (_, i) => T(i * 9e5, m(), int(200, 490) * 1000)) }));
  add('Tampered loan record', true, 3, () => { const l = loan(); client.loanFiles[l.file].account = l.account = m(); return { t: work(), steps: [T(0, l.account, 1, l.file), T(2000, l.account, l.amount, l.file)] }; });
  return { client, sessions: out.sort((a, b) => a.t - b.t) };
}

function run({ client, sessions }, trap) {
  const ms = [], g = new Gateway(client, { trap });
  const rows = {};
  for (const s of sessions) {
    const before = g.real.balance, r = rows[s.kind] = rows[s.kind] || { kind: s.kind, bad: s.bad, sessions: 0, trapped: 0, lost: 0 };
    for (const step of s.steps) { const a = process.hrtime.bigint(); g.handle(s.id, step, s.t + step.at); ms.push(Number(process.hrtime.bigint() - a) / 1e6); }
    r.sessions++; if (g.session(s.id).held.length || g.session(s.id).shadow) r.trapped++;
    if (s.bad) r.lost += before - g.real.balance;
  }
  ms.sort((a, b) => a - b);
  const all = Object.values(rows), bad = all.filter(r => r.bad), good = all.filter(r => !r.bad), sum = (a, k) => a.reduce((x, r) => x + r[k], 0);
  const badMules = new Set(sessions.filter(s => s.bad).flatMap(s => s.steps.filter(x => x.op === 'transfer').map(x => x.account)));
  const suspects = g.suspects().map(x => x.account);
  return { lost: sum(bad, 'lost'), attacks: sum(bad, 'sessions'), caught: sum(bad, 'trapped'), genuine: sum(good, 'sessions'), heldWrongly: sum(good, 'trapped'),
    mules: badMules.size, mulesFound: suspects.filter(x => badMules.has(x)).length, suspects: suspects.length,
    calls: ms.length, p50: ms[ms.length >> 1], p99: ms[Math.floor(ms.length * .99)], rows: all };
}
module.exports = { build, run };

if (require.main === module) {
  const seed = +process.argv[2] || 26, data = build(seed), off = run(data, false), on = run(data, true);
  const inr = v => v >= CR ? '₹' + (v / CR).toFixed(2) + ' crore' : v >= L ? '₹' + (v / L).toFixed(2) + ' lakh' : '₹' + v;
  console.log(`seed ${seed}, ${data.sessions.length} sessions, ${on.calls} requests, threshold ${THRESHOLD}`);
  console.log('stolen      off', inr(off.lost), ' on', inr(on.lost));
  console.log(`attacks caught ${on.caught}/${on.attacks}   mule accounts exposed ${on.mulesFound}/${on.mules}   genuine held ${on.heldWrongly}/${on.genuine}`);
  console.log(`added decision time  median ${on.p50.toFixed(4)} ms, 99th percentile ${on.p99.toFixed(4)} ms`);
  console.table(on.rows.map(r => ({ ...r, lost: r.bad ? inr(r.lost) : '' })));
  const spread = []; for (let s = 1; s <= 50; s++) { const d = build(s), f = run(d, false), o = run(d, true); spread.push([1 - o.lost / f.lost, o.caught, o.heldWrongly, o.mulesFound / o.mules]); }
  const range = i => { const v = spread.map(x => x[i]).sort((a, b) => a - b); return [v[0], v[25], v[49]]; };
  const seeds = { saved: range(0), caught: range(1), held: range(2), mules: range(3) };
  console.log('50 seeds [min, median, max]', JSON.stringify(seeds));
  const strip = ({ rows, ...x }) => x;
  if (!process.argv[2]) fs.writeFileSync(path.join(__dirname, 'public/results.js'), 'window.RESULTS = ' + JSON.stringify({ seed, sessions: data.sessions.length, off: strip(off), on, seeds }, null, 1) + ';\n');
}
