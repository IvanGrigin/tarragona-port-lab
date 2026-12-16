const assert=require('node:assert/strict');
const {test}=require('node:test');
const fs=require('node:fs');
const vm=require('node:vm');
const {Shift}=require('./docs/sim-engine.js');
const map=vm.runInNewContext(fs.readFileSync('docs/sim-map.js','utf8')+'\nportMap');

test('positions lie on the exact centreline and have metre-based motion',()=>{
  const shift=new Shift(map,{script:false,quantity:1});
  shift.step(24);
  const v=shift.vehicles[0], e=map.edges[v.edge];
  const a=map.nodes[e[0]],b=map.nodes[e[1]];
  const [x,y]=shift.position(v);
  assert(Math.abs((x-a[0])*(b[1]-a[1])-(y-a[1])*(b[0]-a[0]))<0.01);
  assert(v.dist>60&&v.dist<24*56/3.6);
});

test('commands apply only after the configured delay and are acknowledged later',()=>{
  const s=new Shift(map,{script:false,quantity:1});
  s.step(1);
  const v=s.vehicles[0];
  const m=s.send(v.id,{action:'priority',priority:96,note:'urgent'},{latency:17,readback:5});
  s.step(16);
  assert.equal(v.priority,40);assert.equal(m.state,'pending');
  s.step(1);
  assert.equal(v.priority,96);assert.equal(m.state,'applied');
  s.step(4);assert.equal(m.state,'applied');
  s.step(1);assert.equal(m.state,'acknowledged');
  assert.equal(v.note,'urgent');
});

test('tasks change destination and hold applies before a next segment',()=>{
  const s=new Shift(map,{quantity:1,script:false});
  s.step(3);
  const v=s.vehicles[0];
  s.send(v.id,{action:'redirect',terminal:'central'},{latency:4});
  s.send(v.id,{action:'hold'},{latency:5});
  s.step(60);
  assert.equal(v.terminal,'central');assert.equal(v.phase,'hold');assert.equal(v.edge,null);
  s.send(v.id,{action:'resume'},{latency:2});
  s.step(30);assert.equal(v.phase,'driving');
});

test('yard service cannot advance in a wind outage',()=>{
  const s=new Shift(map,{quantity:1,script:false,seconds:3600});
  const v=s.vehicles[0];
  while(v.phase!=='servicing'||v.stage!=='yard'){
    s.step();
    assert(s.t<3000);
  }
  const resource=s.byResource.get(v.terminal);
  const [item]=resource.active;
  s.apply('wind',30);
  const old=item.remaining;
  s.step(60);assert.equal(item.remaining,old);assert.equal(s.capacityAt(resource),0);
  s.apply('wind',10);
  s.step(1);assert.equal(item.remaining,old-1);
});

test('fixed replay policies use the same arrivals and hard resource limits',()=>{
  for(const mode of ['baseline','independent','joint']){
    const s=new Shift(map,{mode});
    s.step(7200);
    const summary=s.summary();
    assert.equal(summary.released,111);
    assert(summary.done>45&&summary.done<111);
    assert(summary.maxQueue>0);
    assert(summary.km>400);
    assert(s.events.some(e=>e.type==='road'));
    for(const v of s.vehicles) {
      if(v.phase==='done') assert(v.permit);
      if(v.edge!==null) assert(s.canUse(map.edges[v.edge],v));
    }
  }
});
