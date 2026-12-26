# ₹1 Trap

A security layer for payment APIs. When a session looks like theft, it is moved into a shadow bank. The attacker keeps "stealing", no real money moves, and every account they try to pay is exposed as a suspected mule account.

Built for the Incux AI hackathon, Cybersecurity #7: Behavioural API Business-Logic Abuse and BOLA/IDOR Detection Engine.

You need Node 18 or newer. There is nothing to install.

## Live demo with two windows

1. Run `node server.js` and open http://localhost:4100/?live
2. In a second terminal, run `node attacker.js`
3. To show the attack without protection, stop the server, run `node server.js --off` and run the attacker again.

For the version with buttons, including "Be the hacker", open http://localhost:4100

## Check it yourself

- `node --test` runs the 13 tests.
- `node benchmark.js` repeats the 1,000-session test. Add a number, such as `node benchmark.js 7`, for a different random start.

## Files

| File | What it does |
|---|---|
| `public/engine.js` | Gateway, scoring rules, real ledger and shadow ledger |
| `public/scenario.js` | The made-up lender, banks and attack |
| `public/index.html` | The screen |
| `server.js` | The payment API over HTTP |
| `attacker.js` | Scripted attacker. It only connects to this computer. |
| `benchmark.js` | The 1,000-session test |
| `test.js` | Tests |

## Results (simulated)

| | Trap off | Trap on |
|---|---|---|
| Stolen | ₹923.74 crore | ₹58.06 lakh |
| Attacks caught | 0 of 50 | 44 of 50 |
| Mule accounts exposed | 0 of 153 | 141 of 153 |
| Genuine sessions held | 0 of 950 | 19 of 950 |

The sessions, the mix of attacks and the scoring points are our own assumptions. They show how the logic behaves, not how a real bank would perform.

## Known limits

- Low-and-slow theft (2 of 5 caught) and loan records tampered with beforehand (0 of 3) can get through.
- An attacker who can see the mule account will notice that no money arrives.
- A flagged account is suspected, not proven. A bank has to investigate it.
- The demo keeps everything in memory. A real version needs storage, sign-in for staff, audit logs and a bank's approval.
