window.RESULTS = {
 "seed": 26,
 "sessions": 1000,
 "off": {
  "lost": 9237425028,
  "attacks": 50,
  "caught": 0,
  "genuine": 950,
  "heldWrongly": 0,
  "mules": 153,
  "mulesFound": 0,
  "suspects": 0,
  "calls": 5973,
  "p50": 0.001747,
  "p99": 0.0109
 },
 "on": {
  "lost": 5806028,
  "attacks": 50,
  "caught": 44,
  "genuine": 950,
  "heldWrongly": 19,
  "mules": 153,
  "mulesFound": 141,
  "suspects": 160,
  "calls": 5973,
  "p50": 0.002398,
  "p99": 0.016571,
  "rows": [
   {
    "kind": "Late-night loan payouts",
    "bad": false,
    "sessions": 60,
    "trapped": 0,
    "lost": 0
   },
   {
    "kind": "Drain with no test",
    "bad": true,
    "sessions": 10,
    "trapped": 10,
    "lost": 0
   },
   {
    "kind": "₹1 test, then drain",
    "bad": true,
    "sessions": 25,
    "trapped": 25,
    "lost": 25
   },
   {
    "kind": "Loan payouts, ₹1 check first",
    "bad": false,
    "sessions": 700,
    "trapped": 0,
    "lost": 0
   },
   {
    "kind": "Payment to a known vendor",
    "bad": false,
    "sessions": 150,
    "trapped": 0,
    "lost": 0
   },
   {
    "kind": "Staff forgot the loan file",
    "bad": false,
    "sessions": 25,
    "trapped": 4,
    "lost": 0
   },
   {
    "kind": "Low and slow, normal-size payments",
    "bad": true,
    "sessions": 5,
    "trapped": 2,
    "lost": 4813000
   },
   {
    "kind": "Tampered loan record",
    "bad": true,
    "sessions": 3,
    "trapped": 0,
    "lost": 993003
   },
   {
    "kind": "Hunts through records",
    "bad": true,
    "sessions": 7,
    "trapped": 7,
    "lost": 0
   },
   {
    "kind": "Urgent large one-off payment",
    "bad": false,
    "sessions": 15,
    "trapped": 15,
    "lost": 0
   }
  ]
 },
 "seeds": {
  "saved": [
   0.9991194442428711,
   0.9993698284628303,
   0.9995048764275067
  ],
  "caught": [
   42,
   44,
   47
  ],
  "held": [
   16,
   20,
   25
  ],
  "mules": [
   0.8689655172413793,
   0.9025974025974026,
   0.9281045751633987
  ]
 }
};
