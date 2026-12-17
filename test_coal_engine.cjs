const assert=require('node:assert/strict');
const {test}=require('node:test');
const C=require('./docs/coal-engine.js');

test('discharge preserves mass and respects all modeled caps each tick',()=>{
  const s=C.create({},'forecast');
  while(s.finish===null&&s.t<C.END){
    const from=s.t;
    C.advance(s,C.DT);
    const r=C.result(s);
    assert(Math.abs(r.massError)<1e-7);
    assert(s.hopper>=0&&s.hopper<=s.c.hopper+1e-8);
    assert(s.apron<=2*s.c.hopper+1e-8&&s.yard<=s.c.storage+1e-8);
    assert(s.stock>=0&&s.tankers.every(v=>v.water>=0&&v.water<=12000));
    assert([...s.cranes,...s.trucks,...s.loaders,...s.tankers].every(v=>v.fuel===undefined||v.fuel>=0));
    assert(s.dust<=s.c.dustLimit+1e-8);
    assert.equal(new Set(Object.values(s.last.allocated)).size,Object.keys(s.last.allocated).length);
    if(s.weather.gust>=42||from<s.release)assert.equal(s.last.rate,0);
  }
  assert(s.finish&&C.result(s).processed>29999.99);
});

test('forecast only uses weather announced at the simulated issue time and never mutates reality',()=>{
  const a=C.create({},'reactive');
  const b=C.create({events:[...C.events,{at:300,kind:'weather',value:{wind:90,gust:100,humidity:15,rain:0,direction:80}}]},'reactive');
  C.advance(a,210);C.advance(b,210);
  const old=JSON.stringify(a);
  assert.deepEqual(C.forecast(a),C.forecast(b));
  assert.equal(JSON.stringify(a),old);
  C.advance(b,100);
  assert.equal(b.weather.wind,90);
  assert.equal(b.last.rate,0);
});

test('qualification matching reassigns the flexible worker and covers both jobs',()=>{
  const users=[{id:'flex',skills:['crane','water']},{id:'rigid',skills:['crane']}];
  const matched=C.assign([{id:'A',role:'crane'},{id:'B',role:'water'}],users);
  assert.equal(matched.get('A').id,'rigid');
  assert.equal(matched.get('B').id,'flex');
});

test('interventions are part of the shared event tape and can replay exactly',()=>{
  const control=C.create({},'reactive');
  C.advance(control,245);
  C.intervention(control,{kind:'weather',value:{wind:32,gust:44,humidity:43,rain:0,direction:105},until:335});
  C.advance(control,C.END);
  const replay=C.create(control.c,'reactive');C.advance(replay,C.END);
  assert.deepEqual(C.result(control),C.result(replay));
});
