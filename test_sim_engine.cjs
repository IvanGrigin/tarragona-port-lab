const assert=require('node:assert/strict');
const {test}=require('node:test');
const fs=require('node:fs');
const vm=require('node:vm');
const {Shift,RESTART}=require('./docs/sim-engine.js');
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
  const v=s.vehicles[0],before=v.priority;
  const m=s.send(v.id,{action:'priority',priority:96,note:'urgent'},{latency:17,readback:5});
  s.step(16);
  assert.equal(v.priority,before);assert.equal(m.state,'pending');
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
  assert.equal(resource.alert,'recovery');
  s.step(RESTART-1);assert.equal(item.remaining,old);assert.equal(s.capacityAt(resource),0);
  s.step(1);assert.equal(resource.alert,'green');assert.equal(item.remaining,old-1);
});

test('gusts alone trigger red, orange halves capacity, and visibility closes the gate',()=>{
  const s=new Shift(map,{quantity:1,script:false});
  const central=s.byResource.get('central');
  s.apply('weather',{wind:12,gust:30,visibility:9000});
  assert.equal(central.alert,'red');assert.equal(s.capacityAt(central),0);
  s.apply('weather',{wind:19,gust:19,visibility:9000});
  assert.equal(central.alert,'recovery');
  s.step(RESTART);
  assert.equal(central.alert,'orange');assert.equal(s.capacityAt(central),1);
  s.apply('weather',{wind:5,gust:6,visibility:150});
  assert.equal(s.byResource.get('gate').alert,'red');
});

test('only an announced forecast moves the coordinated terminal choice ahead of a restriction',()=>{
  const decide=announce=>{
    const s=new Shift(map,{mode:'joint',quantity:1,script:false});
    // A standard truck may use Castella or Aragó-Navarra; a gust closes Navarra (limit 20) but only slows Castella (21).
    const v=s.vehicles[0];v.kind='standard';v.spec=require('./docs/sim-engine.js').vehicles.standard;v.terminal='navarra';
    while(v.stage!=='yard'&&s.t<3000)s.step();
    const arrival=s.terminalOptions(v).find(o=>o.id==='navarra').arrival;
    const storm=[{at:arrival-30,wind:20.5,gust:26,visibility:9000},{at:arrival+2400,wind:10,gust:12,visibility:9000}];
    if(announce)s.apply('forecast',storm);
    else s.script=[[storm[0].at+1,'weather',storm[0]]];
    const options=s.terminalOptions(v);
    return {navarra:options.find(o=>o.id==='navarra'),best:options.filter(o=>!o.reason).sort((a,b)=>a.cost-b.cost)[0]};
  };
  const blind=decide(false),told=decide(true);
  assert.equal(blind.best.id,'navarra');
  assert.equal(told.best.id,'central');
  assert(told.navarra.waiting>=2400);
});

test('fixed replay policies use the same arrivals and hard resource limits',()=>{
  for(const mode of ['baseline','independent','joint']){
    const s=new Shift(map,{mode});
    s.step(7200);
    const summary=s.summary();
    assert.equal(summary.released,111);
    assert(summary.done>35&&summary.done<111);
    assert(summary.maxQueue>0);
    assert(summary.km>400);
    if(mode==='joint'){
      // T-0025 agri-food mix: FIFO completes 42 by 10:00 with 39.95 min mean wait; coordination 44, 27 changes, 603 km, €7,937.
      // Guard against regressions of the T-0014/T-0015 dispatch fixes (churn, distance, waiting).
      const report=s.report();
      assert(report.done>=44&&report.redirects<40&&report.km<700&&report.cost<8100);
      assert(report.wait<39.95*60);
      assert(report.items.find(v=>v.kind==='urgent').late<1962);
    }
    assert(s.events.some(e=>e.type==='road'));
    for(const v of s.vehicles) {
      if(v.phase==='done') assert(v.permit);
      if(v.edge!==null) assert(s.canUse(map.edges[v.edge],v));
    }
  }
});

test('shared reverse search matches the forward shortest path cost',()=>{
  const shift=new Shift(map,{mode:'baseline',script:false,quantity:12});
  for(const v of shift.vehicles){
    const cameFrom=shift.graph[v.node][0];
    assert.notEqual(cameFrom,undefined);
    const cost=path=>path.reduce((sum,id,i)=>{
      const e=map.edges[id],prev=i?map.edges[path[i-1]][0]:v.previousNode;
      return sum+e[3]/(Math.min(e[4],45)/3.6)+(e[1]===prev?12:0);
    },0);
    const a=shift.shortest(v,v.goal), b=shift.sharedShortest(v,v.goal);
    assert(a&&b);
    assert(Math.abs(cost(a)-cost(b))<1e-8);
  }
});

test('ten thousand active records respect initial road capacity and keep the last identifier usable',()=>{
  const shift=new Shift(map,{mode:'joint',stress:true,quantity:10000});
  assert.equal(shift.summary().active,10000);
  assert(shift.preloaded>=2000);
  assert.equal(shift.preloaded+shift.staged,10000);
  for(const [id,users] of shift.edgeUsers){
    assert(users.size<=shift.capacity(map.edges[id]));
    const positions=[...users].map(v=>v.progress).sort((a,b)=>a-b);
    for(let i=1;i<positions.length;i++)assert(positions[i]-positions[i-1]>=21.99);
  }
  const msg=shift.send('TG-10000',{action:'message',note:'Check seal'},{latency:12,readback:5});
  shift.step(600);
  assert.equal(msg.state,'acknowledged');
  assert.equal(shift.fleet.get('TG-10000').note,'Check seal');
  assert.equal(shift.summary().released,10000);
});

test('messages with the same due time apply in submission order',()=>{
  const shift=new Shift(map,{quantity:1,script:false});
  shift.send('TG-001',{action:'priority',priority:10},{latency:7});
  shift.send('TG-001',{action:'priority',priority:90},{latency:7});
  shift.step(20);
  assert.equal(shift.fleet.get('TG-001').priority,90);
});

test('recorded cutoffs replay operator orders separately from shared external incidents',()=>{
  const scenario={quantity:12,seconds:900,script:[],priorities:{[require('./docs/sim-engine.js').MIX[0]]:47}};
  const s=new Shift(map,{scenario});
  assert.equal(s.vehicles[0].priority,47);
  s.step(81);s.external('wind',24);s.external('arrival',{kind:'standard',terminal:'central',origin:0,deadline:500});
  s.operator('TG-001',{action:'priority',priority:96},{latency:10});s.step(249);
  const frozen=s.recording(),a=new Shift(map,{scenario:frozen.scenario,actions:frozen.actions});
  a.step(frozen.cutoff);
  assert.deepEqual(a.report().items,s.report().items);
  const b=new Shift(map,{mode:'baseline',scenario:frozen.scenario,actions:frozen.actions.filter(x=>x.type==='external')});
  b.step(frozen.cutoff);
  assert.equal(a.wind,b.wind);assert.equal(a.summary().released,b.summary().released);
  assert.equal(a.vehicles[0].priority,96);assert.equal(b.vehicles[0].priority,47);
  b.stopIntake();b.step(1000);assert.equal(b.summary().released,a.summary().released);
});

test('a standard truck raised to priority 95 counts as a late priority vehicle',()=>{
  const s=new Shift(map,{script:false,quantity:1});
  const v=s.vehicles[0];
  v.priority=95;v.due=10;
  s.step(30);
  assert.notEqual(v.kind,'urgent');
  assert.equal(s.summary().lateUrgent,1);
  assert.equal(s.report().priorityLate,1);
  v.priority=40;
  assert.equal(s.summary().lateUrgent,0);
});

test('an applied redirect is counted and its decision record is kept',()=>{
  const s=new Shift(map,{quantity:1,script:false});
  s.step(3);
  const v=s.vehicles[0],from=v.terminal,to=from==='central'?'navarra':'central';
  s.send(v.id,{action:'redirect',terminal:to,decision:{at:s.t,from,to,options:[]}},{latency:2});
  s.step(3);
  assert.equal(v.terminal,to);assert.equal(v.redirects,1);
  assert.equal(s.report().redirects,1);
  assert.deepEqual(s.decisions.map(d=>[d.vehicle,d.from,d.to]),[[v.id,from,to]]);
});

test('incident impact isolates the crane outage and gives zero for a no-op weather update',()=>{
  const {incidentImpact}=require('./docs/sim-engine.js');
  const scenario={quantity:30,seconds:3600,script:[[100,'weather',{wind:16,gust:16,visibility:10000}],[600,'crane',true]]};
  const s=new Shift(map,{mode:'baseline',scenario});s.step(3600);
  const rows=incidentImpact(map,s.recording());
  assert.deepEqual(rows.map(r=>r.kind),['weather','crane']);
  const [noop,crane]=rows;
  for(const k of ['done','wait','late','lostHours','cost'])assert.equal(noop.delta[k],0,k);
  assert(crane.delta.lostHours>0);
});

test('arrival risk is reproducible, zero for a distant deadline, and fuel grows with distance',()=>{
  const {fuelLitres}=require('./docs/sim-engine.js');
  const s=new Shift(map,{quantity:1,script:false});
  s.step(60);
  const v=s.vehicles[0];
  const first=s.terminalOptions(v).filter(o=>!o.reason);
  assert(first.length>0);
  const again=s.terminalOptions(v).filter(o=>!o.reason);
  assert.deepEqual(first.map(o=>o.risk),again.map(o=>o.risk));
  for(const o of first){assert(o.risk.p95>=o.risk.mean*0.9);assert(Math.abs(o.travel+o.wait+o.service-(o.finish-s.t))<1e-6);}
  v.due=1e9;
  assert(s.terminalOptions(v).filter(o=>!o.reason).every(o=>o.risk.late===0));
  v.due=s.t+1;
  assert(s.terminalOptions(v).filter(o=>!o.reason).every(o=>o.risk.late===1));
  assert(fuelLitres(v,10000,0)>fuelLitres(v,1000,0));
  assert(s.report().fuel>0&&s.report().co2>s.report().fuel);
});

test('removing a demand incident keeps the identifiers of later trucks and their orders',()=>{
  const {incidentList,withoutIncident}=require('./docs/sim-engine.js');
  const scenario={quantity:1,seconds:600,script:[[10,'urgent',1],[20,'surge',1]]};
  const s=new Shift(map,{mode:'manual',scenario});
  s.step(30);
  const target=s.vehicles.find(v=>v.at>=20);
  s.operator(target.id,{action:'priority',priority:99},{latency:2});
  s.step(30);
  const rec=s.recording(),urgent=incidentList(rec).find(i=>i.kind==='urgent');
  const replay=new Shift(map,{mode:'manual',...withoutIncident(rec,urgent)});
  replay.step(rec.cutoff);
  const twin=replay.fleet.get(target.id);
  assert(twin,'surge truck keeps its identifier');
  assert.equal(twin.kind,target.kind);assert.equal(twin.priority,99);
  assert.equal(replay.vehicles.some(v=>v.kind==='urgent'),false);
});

test('queue wait integrates a future stop and recovery during the queue itself',()=>{
  const s=new Shift(map,{quantity:1,script:false});
  const r=s.byResource.get('central');
  s.apply('forecast',[{at:s.t+100,wind:30,gust:40,visibility:9000},{at:s.t+500,wind:10,gust:12,visibility:9000}]);
  assert.equal(s.waitEstimate(r,400,0),500+RESTART+100);
});

test('fog closing the exit gives a reason instead of infinite options',()=>{
  const s=new Shift(map,{quantity:1,script:false});
  s.step(60);
  const v=s.vehicles[0];
  s.apply('weather',{wind:5,gust:6,visibility:150});
  const options=s.terminalOptions(v);
  assert(options.length>0);
  for(const o of options){
    assert(o.reason,'every option is flagged');
    assert(!('finish' in o));
  }
});

test('fog at the exit flags trucks already heading to a yard',()=>{
  const s=new Shift(map,{quantity:1,script:false});
  const v=s.vehicles[0];
  while(v.stage!=='yard'&&s.t<3000)s.step();
  s.apply('weather',{wind:5,gust:6,visibility:150});
  const options=s.terminalOptions(v);
  assert(options.length===3&&options.every(o=>o.reason));
  assert(options.some(o=>o.reason==='Control de sortida tancat'));
});

test('queue estimates charge only work ahead and preserve a place at an open terminal',()=>{
  const s=new Shift(map,{mode:'joint',quantity:3,script:false});
  const r=s.byResource.get('central');
  for(const [i,v] of s.vehicles.entries()){
    Object.assign(v,{stage:'yard',node:r.node,terminal:r.id,priority:60-i,due:3600});
    s.arrive(v);
  }
  const [first,second]=r.queue.order(s.t,(a,b)=>s.queueOrder(a,b));
  assert.equal(s.workAhead(r,first),0);
  assert.equal(s.workAhead(r,second),s.duration(first,r));
  s.rebalance();
  assert.equal(s.messages.length,0);
});

test('one truck cannot parallelise its own service across cranes or work through a forecast stop',()=>{
  const s=new Shift(map,{quantity:1,script:false});
  const r=s.byResource.get('central');
  s.apply('forecast',[{at:100,wind:30,gust:40,visibility:9000},{at:500,wind:10,gust:12,visibility:9000}]);
  assert.equal(s.servicePause(r,0,100),0);
  assert.equal(s.servicePause(r,0,200),400+RESTART);
  assert.equal(s.servicePause(r,1100,200),0);
});

test('coordination counts other inbound trucks once and respects a prior assignment until disruption',()=>{
  const s=new Shift(map,{mode:'joint',quantity:2,script:false});
  const [a,b]=s.vehicles;
  for(const v of [a,b])Object.assign(v,{stage:'yard',phase:'driving',terminal:'central'});
  b.redirects=1;
  const calls=[];
  s.terminalOptions=(v,loads)=>{
    calls.push([v.id,loads.get('central')]);
    return [{id:'central',reason:'closed'},{id:'navarra',finish:300,cost:10}];
  };
  s.rebalance();
  assert.deepEqual(calls,[[a.id,b.spec.seconds]]);
  s.apply('weather',{wind:21,gust:30,visibility:9000});
  s.rebalance();
  assert(s.messages.some(m=>m.vehicle===b.id&&m.order.action==='redirect'));
});

test('coordinated queues protect priority jobs, FIFO still respects arrival order',()=>{
  const s=new Shift(map,{mode:'joint',quantity:2,script:false});
  const [a,b]=s.vehicles;
  Object.assign(a,{queuedAt:0,due:100,priority:40});
  Object.assign(b,{queuedAt:1800,due:5000,priority:90});
  s.t=1800;
  assert(s.queueOrder(b,a)<0);
  s.mode='baseline';
  assert(s.queueOrder(b,a)>0);
});

test('coordination serves shorter ordinary jobs first but falls back to arrival order after an hour',()=>{
  const s=new Shift(map,{mode:'joint',quantity:2,script:false});
  const [a,b]=s.vehicles;
  for(const v of [a,b]){v.stage='yard';v.priority=40;}
  a.kind='grain';a.spec=require('./docs/sim-engine.js').vehicles.grain;
  b.kind='standard';b.spec=require('./docs/sim-engine.js').vehicles.standard;
  s.t=1000;a.queuedAt=900;b.queuedAt=950;
  assert(s.queueOrder(a,b)>0,'the shorter standard job goes first');
  s.t=900+3600;
  assert(s.queueOrder(a,b)<0,'after an hour the earlier arrival goes first');
});

test('a priority truck is estimated ahead of ordinary queued work',()=>{
  const s=new Shift(map,{mode:'joint',quantity:6,script:false});
  const r=s.byResource.get('central'),[urgent,...rest]=s.vehicles;
  for(const v of rest){v.stage='yard';v.terminal='central';v.phase='queued';v.queuedAt=0;r.queue.push(v);}
  urgent.priority=95;urgent.stage='yard';
  assert(s.priorityWork(r,urgent)<s.load(r));
  assert.equal(s.priorityWork(r,urgent),0);
});

test('pre-arrival accreditation keeps default gate times and shortens gate waits',()=>{
  const {ACCESS}=require('./docs/sim-engine.js');
  const plain=new Shift(map,{quantity:5,script:false});
  assert(plain.vehicles.every(v=>v.access==='card'));
  assert.equal(plain.duration(plain.vehicles[0],plain.byResource.get('gate')),ACCESS.card);
  const run=pre=>{const s=new Shift(map,{mode:'baseline',scenario:{quantity:100,accreditation:{occasional:.3,pre}}});s.step(5400);return s.report();};
  const none=run(0),all=run(1),again=run(0);
  assert.equal(none.gateMean,again.gateMean);
  assert(none.access.none>15&&all.access.pre===all.released);
  assert(all.gateMean<none.gateMean&&all.gateP95<=none.gateP95);
  assert.throws(()=>new Shift(map,{scenario:{accreditation:{pre:1.5}}}),RangeError);
});

test('every cargo class has a body, a service time and only compatible terminals',()=>{
  const {vehicles,MIX}=require('./docs/sim-engine.js');
  const ids=map.terminals.map(t=>t[0]);
  for(const [kind,spec] of Object.entries(vehicles)){
    assert(spec.body&&spec.seconds>0&&spec.terminals.length>0,kind);
    assert(spec.terminals.every(t=>ids.includes(t)),kind);
  }
  assert(MIX.every(k=>k in vehicles));
  assert.deepEqual(vehicles.oil.terminals,['central']);assert.deepEqual(vehicles.inspection.terminals,['west']);
});

test('oil never goes to Navarra or the inspection post, by default, redirect, rebalance or scenario event',()=>{
  const s=new Shift(map,{mode:'joint',scenario:{quantity:80,script:[[600,'crane',true]]}});
  s.step(4000);
  const oils=s.vehicles.filter(v=>v.kind==='oil');
  assert(oils.length>=8);
  for(const v of oils)assert.equal(v.terminal,'central',v.id);
  assert(s.decisions.every(d=>s.fleet.get(d.vehicle).spec.terminals.includes(d.to)));
  const v=s.vehicles.find(x=>x.kind==='oil'&&!['done','cancelled'].includes(x.phase));
  if(v)assert.equal(s.send(v.id,{action:'redirect',terminal:'navarra'}),null);
  assert.throws(()=>s.external('arrival',{kind:'oil',terminal:'west',origin:0,deadline:600}),RangeError);
  assert.doesNotThrow(()=>s.external('arrival',{kind:'oil',terminal:'central',origin:0,deadline:600}));
});

test('occasional drivers pass the accreditation centre D, pre-accredited drivers do not',()=>{
  assert(map.accred!=null);
  const run=pre=>{
    const s=new Shift(map,{mode:'baseline',scenario:{quantity:24,script:[],accreditation:{occasional:1,pre}}});
    const seen=new Set();
    for(let i=0;i<5400;i++){s.step(1);for(const v of s.vehicles)if(v.stage==='accred')seen.add(v.id);}
    return {s,seen};
  };
  const none=run(0),pre=run(1);
  const centre=none.s.byResource.get('accred');
  assert(none.seen.size>0&&centre.history.length>0);
  assert(none.s.vehicles.filter(v=>v.phase==='done').every(v=>none.seen.has(v.id)));
  assert.equal(pre.seen.size,0);assert.equal(pre.s.byResource.get('accred').history.length,0);
});
