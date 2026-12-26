const test = require('node:test'), a = require('node:assert');
const { Gateway } = require('./public/engine.js'), S = require('./public/scenario.js');
const noon = Date.UTC(2026, 11, 28, 12);  // Monday
const mk = (o, c) => { const ev = []; const g = new Gateway(Object.assign(S.lender(), c), Object.assign({ onEvent: e => ev.push(e) }, o)); g.ev = ev; return g; };

test('without the trap the attack takes 50 crore and 1 rupee', () => {
  const g = mk({ trap: false }); S.play(g, S.attack);
  a.equal(S.lender().balance - g.real.balance, 50 * S.CR + 1);
});
test('with the trap the same attack takes exactly 1 rupee', () => {
  const g = mk(); S.play(g, S.attack);
  a.equal(S.lender().balance - g.real.balance, 1);
  a.equal(g.suspects().length, 9);
  a.equal(g.suspects().reduce((s, x) => s + x.amount, 0), 50 * S.CR);
});
test('the attacker gets the same kind of replies either way', () => {
  const shape = r => JSON.stringify(Object.keys(r)) + r.ok + r.status;
  const off = S.play(mk({ trap: false }), S.attack), on = S.play(mk(), S.attack);
  a.deepEqual(on, off); a.deepEqual(on.map(shape), off.map(shape));
});
test('shadow balance stays consistent and can run out', () => {
  const g = mk(); S.play(g, S.attack);
  a.equal(g.handle('s1', { op: 'balance' }, S.START + 2e4).balance, 62 * S.CR - 50 * S.CR - 1);
  a.equal(g.handle('s1', { op: 'transfer', account: 'x', amount: 13 * S.CR }, S.START + 2e4).error, 'INSUFFICIENT_FUNDS');
});
test('a genuine ₹1 account check followed by the loan goes through', () => {
  const g = mk(), p = { op: 'transfer', account: '30300077881', file: 'LN-2041' };
  g.handle('g', { ...p, amount: 1 }, noon); g.handle('g', { ...p, amount: 240000 }, noon + 9e3);
  a.equal(g.real.balance, 62 * S.CR - 240001); a.ok(!g.ev.some(e => e.type === 'trapped'));
});
test('a big theft that skips the ₹1 is stopped before any money moves', () => {
  const g = mk(); g.handle('x', { op: 'transfer', account: '999', amount: 4 * S.CR }, noon);
  a.equal(g.real.balance, 62 * S.CR); a.equal(g.suspects().length, 1);
});
test('opening a planted record springs the trap', () => {
  const g = mk(); g.handle('x', { op: 'record', id: 1007 }, noon); a.ok(g.session('x').shadow);
});
test('a second lender with the shared alert loses nothing', () => {
  const g1 = mk(); S.play(g1, S.attack);
  const g2 = mk({ alerts: g1.suspects().map(x => x.account) }); S.play(g2, S.second);
  a.equal(g2.real.balance, 62 * S.CR);
});
test('released payments are paid once, for real', () => {
  const g = mk(); g.handle('x', { op: 'transfer', account: '777', amount: 30 * S.L }, noon);
  a.equal(g.real.balance, 62 * S.CR); g.release('x', noon + 1); g.release('x', noon + 2);
  a.equal(g.real.balance, 62 * S.CR - 30 * S.L); a.equal(g.suspects().length, 0);
});
test('sessions are separate: trapping one leaves others on the real bank', () => {
  const g = mk(); S.play(g, S.attack, 'bad');
  g.handle('good', { op: 'transfer', account: '30300077881', file: 'LN-2041', amount: 240000 }, noon);
  a.equal(g.real.balance, 62 * S.CR - 240001);
});
test('bad amounts are refused', () => {
  const g = mk(); for (const amount of [0, -5, 1.5, NaN, '9']) a.equal(g.handle('x', { op: 'transfer', account: '1', amount }, noon).ok, false);
  a.equal(g.real.balance, 62 * S.CR);
});
test('one ₹1 payment does not make a mule account trusted', () => {
  const g = mk(); g.handle('a', { op: 'transfer', account: 'mule', amount: 1 }, noon);       // not enough to trap yet
  a.ok(!g.session('a').shadow);
  g.handle('b', { op: 'transfer', account: 'mule', amount: 4 * S.CR }, noon + 6e4);
  a.equal(g.real.balance, 62 * S.CR - 1);
});
test('an account caught once is flagged at first contact next time', () => {
  const g = mk(); S.play(g, S.attack, 'first'); const left = g.real.balance;
  g.handle('later', { op: 'transfer', account: S.mules[0][0], amount: 2 * S.L }, noon + 1e9);
  a.equal(g.real.balance, left);
});
