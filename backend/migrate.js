const Database = require('better-sqlite3');
const path = require('path');
const db = new Database(path.join(__dirname, 'prisma', 'dev.db'));
const fs = require('fs');

const sql = `
CREATE TABLE IF NOT EXISTS trip (
  id TEXT PRIMARY KEY,
  name TEXT,
  currency TEXT,
  created_at TEXT
);
CREATE TABLE IF NOT EXISTS participant (
  id TEXT PRIMARY KEY,
  trip_id TEXT,
  name TEXT
);
CREATE TABLE IF NOT EXISTS expense (
  id TEXT PRIMARY KEY,
  trip_id TEXT,
  payer_id TEXT,
  total_amount_cents INTEGER,
  date TEXT,
  note TEXT,
  receipt_url TEXT
);
CREATE TABLE IF NOT EXISTS expense_split (
  id TEXT PRIMARY KEY,
  expense_id TEXT,
  participant_id TEXT,
  amount_cents INTEGER,
  share_type TEXT,
  share_value TEXT
);
`;
db.exec(sql);

// seed sample trip and participants if not exist
const s = db.prepare('SELECT COUNT(*) as c FROM trip').get();
if(s.c === 0){
  db.prepare('INSERT INTO trip(id,name,currency,created_at) VALUES(?,?,?,?)').run('trip1','Weekend Goa','INR', new Date().toISOString());
  db.prepare('INSERT INTO participant(id,trip_id,name) VALUES(?,?,?)').run('p1','trip1','Alice');
  db.prepare('INSERT INTO participant(id,trip_id,name) VALUES(?,?,?)').run('p2','trip1','Bob');
  db.prepare('INSERT INTO participant(id,trip_id,name) VALUES(?,?,?)').run('p3','trip1','Charlie');
  // sample expense: Alice paid 3000 INR split equally
  db.prepare('INSERT INTO expense(id,trip_id,payer_id,total_amount_cents,date,note) VALUES(?,?,?,?,?,?)').run('e1','trip1','p1',300000,new Date().toISOString(),'Dinner');
  db.prepare('INSERT INTO expense_split(id,expense_id,participant_id,amount_cents,share_type) VALUES(?,?,?,?,?)').run('s1','e1','p1',100000,'equal');
  db.prepare('INSERT INTO expense_split(id,expense_id,participant_id,amount_cents,share_type) VALUES(?,?,?,?,?)').run('s2','e1','p2',100000,'equal');
  db.prepare('INSERT INTO expense_split(id,expense_id,participant_id,amount_cents,share_type) VALUES(?,?,?,?,?)').run('s3','e1','p3',100000,'equal');
  console.log('Seeded sample trip with participants and one expense.');
} else {
  console.log('DB already seeded/initialized.');
}
console.log('Migrate complete.');
