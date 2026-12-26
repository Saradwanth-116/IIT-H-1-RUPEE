/* Scripted attacker for the demo. It only ever talks to the mock bank on this computer. */
const S = require('./public/scenario.js'), base = `http://127.0.0.1:${+process.env.PORT || 4100}`;
const headers = { 'x-api-key': 'demo-stolen-key', 'x-session': 'attacker', 'content-type': 'application/json' };
const inr = v => v >= 1e7 ? `₹${+(v / 1e7).toFixed(2)} crore` : `₹${v}`, wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  await fetch(base + '/reset', { method: 'POST' });
  let last = 0, taken = 0;
  for (const s of S.attack) {
    await wait(s.at - last); last = s.at;
    if (s.op === 'balance') { const r = await (await fetch(base + '/api/balance', { headers })).json(); console.log(`Key works. Balance ${inr(r.balance)}`); continue; }
    const r = await (await fetch(base + '/api/transfers', { method: 'POST', headers, body: JSON.stringify(s) })).json();
    if (r.ok) taken += s.amount; console.log(`${r.ok ? 'ACCEPTED' : 'refused '}  ${inr(s.amount).padEnd(12)} to ${s.bank} ${s.account}  ${r.ref || r.error}`);
  }
  console.log(`\nAttacker thinks they took ${inr(taken)}`);
})().catch(() => console.error('Start the server first: node server.js'));
