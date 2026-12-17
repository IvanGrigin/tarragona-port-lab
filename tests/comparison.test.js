const test=require('node:test'),assert=require('node:assert/strict');
const c=require('../docs/comparison');
const summary=r=>[+r.time.toFixed(2),+r.wait.toFixed(2),r.waitP95,r.queue,r.waiting,Math.round(r.rate*3)];
test('saved run, seed 42: the numbers quoted on the slides',()=>{
  const [a,b]=c.experiment();
  assert.deepEqual(summary(a),[130.16,59.92,122,52,52,52]);
  assert.deepEqual(summary(b),[85.3,22.85,50,11,28,75]);
  assert.deepEqual([+a.gateWait.toFixed(2),+b.gateWait.toFixed(2)],[58.71,5.39]);
  assert.deepEqual(c.experiment(),c.experiment());
});
test('with every measure off the trajectories are identical, whatever the parking or the response',()=>{
  const d=c.trips(42,100),base=c.run(d,c.NONE);
  for(const spaces of [0,25,100])for(const response of [0,60,100])
    assert.deepEqual(c.run(d,c.NONE,{spaces,response}).history,base.history);
});
test('same trips, finite resources, outside waiting counted, deterministic',()=>{
  const tape=r=>r.finished.map(({id,ready,work,hold,extra,occasional})=>[id,ready,work,hold,extra,occasional]).sort();
  for(const n of [10,100,200])for(const spaces of [0,25,100])for(const response of [0,60,100]){
    const data=c.trips(32,n),p={spaces,response},r=c.run(data,c.ALL,p);
    assert.equal(r.finished.length,n);
    assert.deepEqual(tape(r),tape(c.run(data,c.NONE,p)));
    assert.deepEqual(r.history,c.run(data,c.ALL,p).history);
    assert.ok(r.history.every(h=>h.inside<=20&&h.park+h.after<=spaces));
    assert.ok(r.finished.every(x=>x.laneAt>=x.arrive&&x.arrive>x.ready&&x.exit===x.end+5+x.stay));
  }
});
test('a case with no gain: parking alone, without slots or notices, changes nothing',()=>{
  const d=c.trips(42,100);
  assert.deepEqual(summary(c.run(d,{parking:true})),summary(c.run(d,c.NONE)));
});
test('SEA slots alone move waiting away from the gate without changing the trip time',()=>{
  const d=c.trips(42,100),base=c.run(d,c.NONE),sea=c.run(d,{sea:true});
  assert.ok(sea.queue<base.queue && sea.gateWait<base.gateWait);
  assert.ok(Math.abs(sea.time/base.time-1)<.03);
});
test('a slot is the window that contains the earliest arrival when it has room (T-0053)',()=>{
  const d=c.trips(42,10),free=c.run(d,c.NONE),sea=c.run(d,{sea:true});
  const at=r=>r.finished.map(x=>[x.id,x.arrive]).sort((a,b)=>a[0]-b[0]);
  assert.deepEqual(at(sea),at(free));
});
test('the study reports every variant against the same baseline',()=>{
  const rows=c.study(5,60);
  assert.deepEqual(rows.map(r=>r.key),c.VARIANTS.map(v=>v[0]));
  assert.equal(rows[0].change,0);
  assert.ok(rows.every(r=>r.min<=r.change&&r.change<=r.max));
});
test('review exceptions, cap and grace match the server rule',()=>{
  for(const [minutes,loss] of [[10,0],[11,5],[35,15],[100,20]])assert.equal(c.review(minutes,'voluntary',true).loss,loss);
  for(const reason of ['control','rest','breakdown','terminal'])assert.equal(c.review(100,reason,true).loss,0);
  assert.ok(c.review(35,'voluntary',false).bonus);
});
