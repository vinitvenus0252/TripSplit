const express = require('express');
const cors = require('cors');
const Database = require('better-sqlite3');
const shortid = require('shortid');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const DB_FILE = path.join(__dirname, 'prisma', 'dev.db');
const db = new Database(DB_FILE);

// File uploads (receipts)
const upload = multer({ dest: path.join(__dirname, 'uploads/') });

const app = express();
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Basic health
app.get('/api/health', (req, res) => res.json({ ok:true }));

// Create trip
app.post('/api/trips', (req, res) => {
  const { name, currency } = req.body;
  const id = shortid.generate();
  const stmt = db.prepare('INSERT INTO trip(id, name, currency, created_at) VALUES(?,?,?,?)');
  stmt.run(id, name||'New Trip', currency||'USD', new Date().toISOString());
  res.json({ id, name, currency });
});

// List trips
app.get('/api/trips', (req, res) => {
  const rows = db.prepare('SELECT * FROM trip ORDER BY created_at DESC').all();
  res.json(rows);
});

// Add participant
app.post('/api/trips/:tripId/participants', (req, res) => {
  const { tripId } = req.params;
  const { name } = req.body;
  const id = shortid.generate();
  db.prepare('INSERT INTO participant(id, trip_id, name) VALUES(?,?,?)').run(id, tripId, name||'Guest');
  res.json({ id, name });
});

// List participants
app.get('/api/trips/:tripId/participants', (req, res) => {
  const { tripId } = req.params;
  const rows = db.prepare('SELECT * FROM participant WHERE trip_id = ?').all(tripId);
  res.json(rows);
});

// Add expense (multipart for optional receipt)
app.post('/api/trips/:tripId/expenses', upload.single('receipt'), (req, res) => {
  try {
    const { tripId } = req.params;
    const { payerId, totalAmountCents, date, note, splits } = req.body;
    const parsedSplits = typeof splits === 'string' ? JSON.parse(splits) : splits;
    const id = shortid.generate();
    const receiptUrl = req.file ? ('/uploads/' + req.file.filename) : null;
    const insertExp = db.prepare('INSERT INTO expense(id, trip_id, payer_id, total_amount_cents, date, note, receipt_url) VALUES(?,?,?,?,?,?,?)');
    insertExp.run(id, tripId, payerId, Number(totalAmountCents), date||new Date().toISOString(), note||'', receiptUrl);
    const insertSplit = db.prepare('INSERT INTO expense_split(id, expense_id, participant_id, amount_cents, share_type, share_value) VALUES(?,?,?,?,?,?)');
    for(const s of parsedSplits){
      const sid = shortid.generate();
      insertSplit.run(sid, id, s.participantId, Number(s.amountCents), s.shareType||'equal', s.shareValue||null);
    }
    res.json({ ok:true, id });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: String(e) });
  }
});

// List expenses
app.get('/api/trips/:tripId/expenses', (req, res) => {
  const { tripId } = req.params;
  const exps = db.prepare('SELECT * FROM expense WHERE trip_id = ? ORDER BY date DESC').all(tripId);
  // attach splits
  const getSplits = db.prepare('SELECT * FROM expense_split WHERE expense_id = ?');
  const out = exps.map(e => {
    const splits = getSplits.all(e.id);
    return {...e, splits};
  });
  res.json(out);
});

// Balances
app.get('/api/trips/:tripId/balances', (req, res) => {
  const { tripId } = req.params;
  // compute balances
  const participants = db.prepare('SELECT id, name FROM participant WHERE trip_id = ?').all(tripId);
  const balances = {};
  for(const p of participants) balances[p.id] = { userId: p.id, name: p.name, cents: 0 };
  const exps = db.prepare('SELECT * FROM expense WHERE trip_id = ?').all(tripId);
  const getSplits = db.prepare('SELECT * FROM expense_split WHERE expense_id = ?');
  for(const e of exps){
    if(!(e.payer_id in balances)) balances[e.payer_id] = { userId: e.payer_id, name: e.payer_id, cents: 0 };
    balances[e.payer_id].cents += e.total_amount_cents;
    const splits = getSplits.all(e.id);
    for(const s of splits){
      if(!(s.participant_id in balances)) balances[s.participant_id] = { userId: s.participant_id, name: s.participant_id, cents: 0 };
      balances[s.participant_id].cents -= s.amount_cents;
    }
  }
  res.json(Object.values(balances));
});

// Settlement suggestion (greedy)
app.get('/api/trips/:tripId/settle', (req, res) => {
  const { tripId } = req.params;
  const bal = db.prepare('SELECT id, name FROM participant WHERE trip_id = ?').all(tripId).map(p => ({...p, cents: 0}));
  const balancesMap = {};
  for(const b of bal) { balancesMap[b.id] = b; }
  const exps = db.prepare('SELECT * FROM expense WHERE trip_id = ?').all(tripId);
  const getSplits = db.prepare('SELECT * FROM expense_split WHERE expense_id = ?');
  for(const e of exps){
    balancesMap[e.payer_id].cents += e.total_amount_cents;
    const splits = getSplits.all(e.id);
    for(const s of splits){
      balancesMap[s.participant_id].cents -= s.amount_cents;
    }
  }
  const balances = Object.values(balancesMap);
  const creditors = balances.filter(b => b.cents > 0).sort((a,b)=>b.cents - a.cents);
  const debtors = balances.filter(b => b.cents < 0).sort((a,b)=>a.cents - b.cents);
  const suggestions = [];
  let i=0,j=0;
  while(i<creditors.length && j<debtors.length){
    const c = creditors[i];
    const d = debtors[j];
    const amount = Math.min(c.cents, Math.abs(d.cents));
    if(amount <= 0) break;
    suggestions.push({ from: d.id, to: c.id, amount_cents: amount });
    c.cents -= amount;
    d.cents += amount;
    if(c.cents === 0) i++;
    if(d.cents === 0) j++;
  }
  res.json({ suggestions });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, ()=> console.log('Backend listening on', PORT));
