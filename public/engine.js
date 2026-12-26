/* ₹1 Trap engine. No dependencies. Runs unchanged in Node and in the browser.
   All money is in whole rupees. All data is made up; nothing here talks to a real bank. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.RupeeTrap = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Each signal counts once per session. A session at or above THRESHOLD is moved to the shadow bank.
  const THRESHOLD = 60;
  const SIGNALS = {
    newAccount:  { points: 10,  label: 'Account never paid before' },
    offHours:    { points: 10,  label: 'Outside working hours' },
    newEndpoint: { points: 10,  label: 'Key used in a new way' },
    test:        { points: 20,  label: '₹1 test payment' },
    noFile:      { points: 25,  label: 'No loan file behind it' },
    tooBig:      { points: 25,  label: 'Far above usual amount' },
    repeat:      { points: 25,  label: 'Third payout with no file' },
    idScan:      { points: 30,  label: 'Guessing record numbers' },
    knownMule:   { points: 60,  label: 'Account on shared alert list' },
    decoy:       { points: 100, label: 'Opened a planted fake record' },
  };
  const TEST_MAX = 10;        // rupees: at or under this is a "does it work?" payment
  const BIG_FACTOR = 5;       // times the key's usual largest payout
  const SCAN_COUNT = 8;       // different record numbers opened in one session

  class Ledger {
    constructor(balance) { this.balance = balance; this.payments = []; }
    pay(p) {
      if (p.amount > this.balance) return false;
      this.balance -= p.amount; this.payments.push(p); return true;
    }
  }

  class Gateway {
    /* client: { name, balance, usualMax, hours:[from,to], days:[...], endpoints:[...],
                 paidBefore:[acct], loanFiles:{ id:{account,amount} }, records:{ id:{...} }, decoys:[id] } */
    constructor(client, opts = {}) {
      this.client = client;
      this.trap = opts.trap !== false;
      this.onEvent = opts.onEvent || (() => {});
      this.real = new Ledger(client.balance);
      this.paidBefore = new Set(client.paidBefore || []);
      this.decoys = new Set(client.decoys || []);
      this.alerts = new Set(opts.alerts || []);   // accounts shared by other companies, or caught here before
      this.sessions = new Map();
      this.seq = 0;
    }

    session(id) {
      let s = this.sessions.get(id);
      if (!s) this.sessions.set(id, s = { id, score: 0, hits: {}, shadow: null, held: [], opened: new Set(), noFile: new Set() });
      return s;
    }
    emit(type, t, data) { this.onEvent(Object.assign({ type, t }, data)); }

    flag(s, name, t) {
      if (s.hits[name]) return;
      s.hits[name] = true; s.score += SIGNALS[name].points;
      this.emit('signal', t, { session: s.id, name, label: SIGNALS[name].label, points: SIGNALS[name].points, score: s.score });
    }

    /* A payout is backed when its loan file exists and matches the account.
       A ₹1 account check needs only the matching account; a payout must match the amount too. */
    backed(r) {
      const f = r.file && (this.client.loanFiles || {})[r.file];
      return !!f && f.account === r.account && (r.amount <= TEST_MAX || f.amount === r.amount);
    }

    inspect(s, r, t) {
      const c = this.client, d = new Date(t);
      const minutes = d.getUTCHours() * 60 + d.getUTCMinutes();    // times are local time stored as UTC
      if (!c.days.includes(d.getUTCDay()) || minutes < c.hours[0] * 60 || minutes >= c.hours[1] * 60) this.flag(s, 'offHours', t);
      if (!c.endpoints.includes(r.op)) this.flag(s, 'newEndpoint', t);
      if (r.op === 'record') {
        s.opened.add(r.id);
        if (this.decoys.has(r.id)) this.flag(s, 'decoy', t);
        if (s.opened.size >= SCAN_COUNT) this.flag(s, 'idScan', t);
      }
      if (r.op === 'transfer') {
        const fresh = !this.paidBefore.has(r.account), backed = this.backed(r);
        if (this.alerts.has(r.account)) this.flag(s, 'knownMule', t);
        if (fresh) this.flag(s, 'newAccount', t);
        if (fresh && !backed) {
          this.flag(s, 'noFile', t);
          s.noFile.add(r.account);
          if (r.amount <= TEST_MAX) this.flag(s, 'test', t);
          if (s.noFile.size >= 3) this.flag(s, 'repeat', t);
        }
        if (r.amount > c.usualMax * BIG_FACTOR) this.flag(s, 'tooBig', t);
      }
    }

    enterShadow(s, t) {
      s.shadow = new Ledger(this.real.balance);     // starts with the true balance, so nothing looks different
      this.emit('trapped', t, { session: s.id, score: s.score });
    }

    /* Every reply has the same shape in the real bank and in the shadow bank. */
    handle(sessionId, r, t) {
      const s = this.session(sessionId);
      if (r.op === 'transfer' && !(Number.isSafeInteger(r.amount) && r.amount > 0 && r.account)) return { ok: false, error: 'INVALID_REQUEST' };
      this.emit('request', t, { session: s.id, op: r.op, id: r.id });

      if (this.trap && !s.shadow && !s.cleared) {
        this.inspect(s, r, t);
        // The ₹1 bait is really paid, so the caller sees a genuine credit. Anything larger is stopped first.
        const bait = r.op === 'transfer' && r.amount <= TEST_MAX && !s.hits.knownMule;
        if (s.score >= THRESHOLD) {
          if (bait) { const out = this.execute(s, r, t, this.real); this.alerts.add(r.account); this.enterShadow(s, t); return out; }
          this.enterShadow(s, t);
        }
      }
      return this.execute(s, r, t, s.shadow || this.real);
    }

    execute(s, r, t, ledger) {
      const shadow = ledger !== this.real;
      if (r.op === 'balance') return { ok: true, balance: ledger.balance };
      if (r.op === 'record') {
        const rec = shadow ? fakeRecord(r.id) : (this.client.records || {})[r.id] || (this.decoys.has(r.id) ? fakeRecord(r.id) : null);
        return rec ? { ok: true, record: rec } : { ok: false, error: 'NOT_FOUND' };
      }
      if (r.op !== 'transfer') return { ok: false, error: 'NOT_FOUND' };
      const p = { ref: this.ref(), account: r.account, bank: r.bank || '', amount: r.amount, t };
      if (!ledger.pay(p)) return { ok: false, error: 'INSUFFICIENT_FUNDS' };
      if (shadow) { s.held.push(p); this.alerts.add(p.account); this.emit('held', t, Object.assign({ session: s.id }, p)); }
      else { if (this.backed(r)) this.paidBefore.add(r.account); this.emit('paid', t, Object.assign({ session: s.id }, p)); }
      return { ok: true, status: 'PROCESSING', ref: p.ref };
    }

    ref() { return 'N' + String(26360000000 + ++this.seq * 7919); }

    /* A person called the customer on a known number and it was genuine: pay what was held, for real. */
    release(sessionId, t) {
      const s = this.session(sessionId), paid = [];
      for (const p of s.held) if (this.real.pay(p)) { this.paidBefore.add(p.account); this.alerts.delete(p.account); paid.push(p); }
      s.held = s.held.filter(p => !paid.includes(p));
      if (!s.held.length) { s.shadow = null; s.cleared = true; }
      this.emit('released', t, { session: s.id, count: paid.length, amount: paid.reduce((a, p) => a + p.amount, 0) });
      return paid;
    }

    /* Accounts that trapped sessions tried to pay. Suspected, not proven: a bank must investigate. */
    suspects() {
      const m = new Map();
      for (const s of this.sessions.values()) for (const p of s.held) {
        const x = m.get(p.account) || { account: p.account, bank: p.bank, amount: 0, payments: 0 };
        x.amount += p.amount; x.payments++; m.set(p.account, x);
      }
      return [...m.values()].sort((a, b) => b.amount - a.amount);
    }
  }

  function fakeRecord(id) {
    const n = [...String(id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
    const names = ['A. Sharma', 'P. Reddy', 'S. Khan', 'M. Das', 'R. Iyer', 'K. Patil'];
    return { id, name: names[n % names.length], account: '90' + String(1e9 + n % 9e9 | 0).slice(-9).padStart(9, '0') };
  }

  return { Gateway, Ledger, SIGNALS, THRESHOLD, TEST_MAX, SCAN_COUNT };
});
