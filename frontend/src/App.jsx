import React, {useEffect, useState} from 'react';

const API = import.meta.env.VITE_API_ORIGIN || 'http://localhost:4000';

export default function App(){
  const [trips, setTrips] = useState([]);
  const [selectedTrip, setSelectedTrip] = useState(null);
  const [participants, setParticipants] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [balances, setBalances] = useState([]);
  const [form, setForm] = useState({ name:'', currency:'INR' });
  useEffect(()=> {
    fetch(API + '/api/trips').then(r=>r.json()).then(setTrips);
  }, []);
  async function createTrip(e){
    e.preventDefault();
    const res = await fetch(API + '/api/trips', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(form) });
    const j = await res.json();
    setTrips([j, ...trips]);
    setForm({ name:'', currency:'INR' });
  }
  async function loadTrip(trip){
    setSelectedTrip(trip);
    const ps = await fetch(API + '/api/trips/' + trip.id + '/participants').then(r=>r.json());
    const ex = await fetch(API + '/api/trips/' + trip.id + '/expenses').then(r=>r.json());
    const bs = await fetch(API + '/api/trips/' + trip.id + '/balances').then(r=>r.json());
    setParticipants(ps);
    setExpenses(ex);
    setBalances(bs);
  }
  return (
    <div style={{padding:20, fontFamily:'Arial, sans-serif'}}>
      <h1>TripSplit</h1>
      <section style={{marginBottom:20}}>
        <h2>Create trip</h2>
        <form onSubmit={createTrip}>
          <input placeholder="Trip name" value={form.name} onChange={e=>setForm({...form, name:e.target.value})} />
          <input placeholder="Currency" value={form.currency} onChange={e=>setForm({...form, currency:e.target.value})} />
          <button type="submit">Create</button>
        </form>
      </section>
      <section style={{display:'flex', gap:30}}>
        <div style={{flex:1}}>
          <h3>Trips</h3>
          <ul>
            {trips.map(t=> <li key={t.id}><button onClick={()=>loadTrip(t)}>{t.name} ({t.currency})</button></li>)}
          </ul>
        </div>
        <div style={{flex:2}}>
          {selectedTrip ? (
            <>
              <h3>{selectedTrip.name} — Participants</h3>
              <ul>{participants.map(p=> <li key={p.id}>{p.name}</li>)}</ul>
              <h4>Balances</h4>
              <ul>{balances.map(b=> <li key={b.userId}>{b.name}: {(b.cents/100).toFixed(2)}</li>)}</ul>
              <h4>Expenses</h4>
              <ul>{expenses.map(e=> <li key={e.id}>{e.note} — {(e.total_amount_cents/100).toFixed(2)}</li>)}</ul>
            </>
          ) : (<div>Select a trip to see details</div>)}
        </div>
      </section>
      <footer style={{marginTop:40, fontSize:12, color:'#666'}}>This is a minimal starter app. For full features, ask me to expand any part.</footer>
    </div>
  )
}
