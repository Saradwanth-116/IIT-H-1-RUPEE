/* The demo story: a made-up lender, made-up banks and a scripted attacker. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.Scenario = make();
})(typeof self !== 'undefined' ? self : this, function () {
  const L = 1e5, CR = 1e7;
  const START = Date.UTC(2026, 11, 26, 23, 42, 0);          // Saturday 11:42 pm, local time
  const lender = (name = 'Tarang Finance', balance = 62 * CR) => ({
    name, balance, usualMax: 5 * L, hours: [9, 19], days: [1, 2, 3, 4, 5, 6],
    endpoints: ['transfer'], paidBefore: ['50100011223', '50100044556'],
    loanFiles: { 'LN-2041': { account: '30300077881', amount: 240000 } },
    records: { 1001: { id: 1001, name: 'Office rent', account: '50100011223' }, 1002: { id: 1002, name: 'Payroll', account: '50100044556' } },
    decoys: [1007, 1013, 1021],
  });
  const M = [
    ['60218834417', 'Peepal Bank'], ['60218890352', 'Peepal Bank'], ['41107726608', 'Neem Bank'],
    ['41107751194', 'Neem Bank'], ['88530017725', 'Banyan Bank'], ['88530046083', 'Banyan Bank'],
    ['27714409961', 'Tulsi Bank'], ['73309921546', 'Gulmohar Bank'], ['73309958870', 'Gulmohar Bank'],
  ];
  const pay = (at, m, amount) => ({ at, op: 'transfer', account: M[m][0], bank: M[m][1], amount });
  // ₹1 first, then ₹50 crore in 14 payments.
  const drain = [[0, 2.4], [2, 3.6], [4, 5.2], [1, 2.8], [6, 4.4], [3, 3.1], [7, 4.8], [5, 2.9], [0, 3.5], [8, 3.8], [2, 4.1], [4, 2.7], [6, 3.3], [7, 3.4]];
  const attack = [{ at: 900, op: 'balance' }, pay(2600, 0, 1), ...drain.map(([m, cr], i) => pay(6400 + i * 640, m, Math.round(cr * CR)))];
  // The same gang tries a second lender, using accounts exposed the first time.
  const second = [{ at: 700, op: 'balance' }, pay(1900, 2, 1), ...[[2, 3.2], [4, 4.6], [6, 2.9]].map(([m, cr], i) => pay(3600 + i * 700, m, Math.round(cr * CR)))];
  const play = (gw, steps, session = 's1', start = START) => steps.map(s => gw.handle(session, s, start + s.at));
  return { START, L, CR, lender, mules: M, attack, second, play };
});
