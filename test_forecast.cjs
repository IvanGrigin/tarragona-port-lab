const assert=require('node:assert/strict');
const {test}=require('node:test');
const F=require('./docs/forecast.js');

const start=F.parseTime('2026-12-17T06:00');

test('parser reads aliases, both delimiters and quoted fields, and reports bad lines',()=>{
  const csv='timestamp;access;direction;vehicle\n2026-12-14T07:05;Eix Transversal;in;truck\n"2026-12-14 07:40";"Moll de Reus";entrada;camió\nbad;Eix;in;truck\n2026-12-14T08:00;Mars;in;truck\n2026-12-14T08:10;Llevant;sideways;truck\n2026-12-14T08:20;Llevant;out;bike\n';
  const r=F.parseCSV(csv);
  assert.equal(r.records.length,2);
  assert.deepEqual(r.records[1],{t:F.parseTime('2026-12-14T07:40'),access:'Reus',direction:'in',vehicle:'truck'});
  assert.deepEqual(r.errors.map(e=>[e.line,e.reason]),[[4,'timestamp'],[5,'access'],[6,'direction'],[7,'vehicle']]);
  assert.equal(F.parseCSV('time,access\n1,2').errors[0].reason,'missing columns: timestamp, direction, vehicle');
  assert.equal(F.parseCSV('timestamp,access,direction,vehicle\n2026-12-14T07:05+01:00,eix,IN,Truck').records[0].t,F.parseTime('2026-12-14T07:05'));
});

test('hourly counts include zero hours and the profile averages by weekday and hour',()=>{
  const {records}=F.parseCSV('timestamp,access,direction,vehicle\n2026-12-14T07:05,Eix Transversal,in,truck\n2026-12-14T07:30,Eix Transversal,in,truck\n2026-12-14T07:31,Eix Transversal,out,truck\n2026-12-21T07:10,Eix Transversal,in,truck');
  const series=F.hourlyCounts(records);
  assert.equal(series.length,8*24);
  const p=F.profile(series);
  assert.equal(F.weekday(F.parseTime('2026-12-14T07:00')),0);
  assert.equal(p.mean[0][7],1.5);assert.equal(p.mean[0][8],0);
});

test('forecast with no bookings is the unbooked share of the profile, bookings add their expected arrivals',()=>{
  const p=F.profile(F.demoSeries());
  const rows=F.forecast(p,start,[]);
  assert.equal(rows.length,24);
  for(const r of rows){
    const m=r.t;assert(Math.abs(r.baseline-(1-F.BOOKED_SHARE)*p.mean[F.weekday(m)][F.hourOf(m)])<1e-9);
    assert.equal(r.mean,r.baseline);assert.equal(r.booked,0);assert(r.p10<=r.mean&&r.mean<=r.p90);}
  const b=[{id:'A',slot:start+5*60,flexible:false,status:'active'}];
  const total=F.forecast(p,start,b).reduce((a,r)=>a+r.booked,0);
  assert(Math.abs(total-1)<1e-9);
  assert.equal(F.forecast(p,start,[{...b[0],status:'cancelled'}]).reduce((a,r)=>a+r.booked,0),0);
});

test('no double count: a usual day of bookings gives back the historical total',()=>{
  const p=F.profile(F.demoSeries());
  const n=F.usualBooked(p,start),hist=F.forecast(p,start,[],24,0).reduce((a,r)=>a+r.mean,0);
  const b=F.demoBookings(start,n,17,0).map(x=>({...x,slot:x.slot+30}));
  const total=F.forecast(p,start,b).reduce((a,r)=>a+r.mean,0);
  // Bookings near the ends of the horizon can arrive outside it, so allow 3 %.
  assert(Math.abs(total-hist)/hist<0.03,`${total} vs ${hist}`);
  assert.equal(F.MONTHLY.filter(r=>r[0].startsWith('2025-')).reduce((a,r)=>a+r[1],0),393150);
});

test('demo series keeps each published monthly total',()=>{
  const s=F.demoSeries(1),last=F.MONTHLY.filter(r=>r[0].startsWith('2025-')).at(-1);
  assert(Math.abs(s.reduce((a,[,c])=>a+c,0)-last[1])<1e-6);
});

test('lanes needed rounds up the workload',()=>{
  assert.equal(F.lanesNeeded(0,72),0);
  assert.equal(F.lanesNeeded(50,72),1);
  assert.equal(F.lanesNeeded(51,72),2);
  assert.equal(F.lanesNeeded(100,72),2);
});

test('fluid queue clears after the horizon and reports idling',()=>{
  const q=F.queue([10,10,0],6);
  assert.deepEqual(q.backlog,[4,8,2,0]);
  assert.equal(q.truckMinutes,(2+6+5+1)*60);
  assert.equal(q.idleLitres,q.truckMinutes/60*F.IDLE_L_PER_H);
});

test('staggering moves only flexible bookings, never pushes an hour over capacity, and is deterministic',()=>{
  const p=F.profile(F.demoSeries());
  const bookings=F.demoBookings(start,F.usualBooked(p,start));
  const cap=126;
  const before=F.forecast(p,start,bookings).map(r=>r.mean);
  const a=F.stagger(p,start,bookings,cap),b=F.stagger(p,start,bookings,cap);
  assert.deepEqual(a.moves,b.moves);
  assert(a.moves.length>0);
  const byId=new Map(bookings.map(x=>[x.id,x]));
  for(const m of a.moves){assert(byId.get(m.id).flexible);assert(m.minutes<=120);}
  for(const x of a.plan)if(!x.flexible)assert.equal(x.slot,byId.get(x.id).slot);
  const after=F.forecast(p,start,a.plan).map(r=>r.mean);
  after.forEach((x,i)=>assert(x<=cap+1e-9||x<=before[i]+1e-9,`hour ${i}`));
  assert(F.queue(after,cap).truckMinutes<F.queue(before,cap).truckMinutes);
});
