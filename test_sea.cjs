const {test}=require('node:test');
const assert=require('node:assert/strict');
const {planSEA,gateQueueSEA}=require('./docs/sea.js');
const model=require('node:vm').runInNewContext(require('node:fs').readFileSync('docs/decisions-data.js','utf8')+';model');
const jobs=Array.from(model.jobs,([id,start,end,weight])=>({id,start,end,weight,eta:start,cleared:true}));
for(const [key,p] of Object.entries(model.plans))test('SEA reference '+key,()=>{
  const plan=planSEA(jobs,p.limits,Array(6).fill(6));
  assert.deepEqual([plan.count,plan.delay],[...p.score]);
  assert.equal(plan.fifo.filter(t=>t!==null).length,p.baseline[0]);
});
test('include only accepted trucks on both sides of the comparison',()=>{
  const cap=Array(6).fill(3);
  assert.deepEqual(gateQueueSEA(jobs,planSEA(jobs,cap,cap),3),[240,0]);
  assert.deepEqual(gateQueueSEA(jobs,planSEA(jobs,model.plans['3-1'].limits,cap),3),[180,0]);
});
test('FIFO respects edited gate ETA regardless of the booking list order',()=>{
  const plan=planSEA([
    {start:0,end:1,eta:1,weight:1,cleared:true},
    {start:1,end:1,eta:0,weight:1,cleared:true},
  ],[1,1],[1,1]);
  assert.deepEqual(plan.fifo,[null,1]);
});
test('SEA matches exhaustive enumeration of all three objectives',()=>{
  let seed=629;
  const pick=n=>Math.floor((seed=(1664525*seed+1013904223)>>>0)/4294967296*n);
  for(let trial=0;trial<250;trial++){
    const inputs=Array.from({length:6},()=>{
      const start=pick(3);
      return {start,end:start+pick(3-start),eta:pick(3),weight:1+pick(4),cleared:pick(5)>0,cancelled:pick(7)===0};
    });
    const gate=[pick(4),pick(4),pick(4)],term=[pick(4),pick(4),pick(4)];
    const p=planSEA(inputs,term,gate),load=[0,0,0];
    const square=a=>a.reduce((z,x)=>z+x*x,0);
    let best=[-1,Infinity,Infinity];
    function visit(i,n,d){
      if(i===inputs.length){
        if(n>best[0]||n===best[0]&&(d<best[1]||d===best[1]&&square(load)<best[2]))best=[n,d,square(load)];
        return;
      }
      visit(i+1,n,d);
      const j=inputs[i];
      if(!j.cleared||j.cancelled)return;
      for(let t=j.start;t<=j.end;t++)if(t>=j.eta&&load[t]<gate[t]&&load[t]<term[t]){
        load[t]++;visit(i+1,n+1,d+20*j.weight*(t-j.start));load[t]--;
      }
    }
    visit(0,0,0);
    assert.deepEqual([p.count,p.delay,square(p.load)],best);
    p.slots.forEach((t,i)=>{
      const j=inputs[i];
      if(t!==null)assert(j.cleared&&!j.cancelled&&t>=j.eta&&t>=j.start&&t<=j.end);
    });
  }
});
test('FIFO respects revised arrival order and maps the results back to the original rows',()=>{
  const j={start:1,end:1,weight:1,cleared:true};
  const p=planSEA([{...j,eta:1},{...j,eta:0}],[1,1],[1,1]);
  assert.deepEqual(p.fifo,[null,1]);
});

test('account bookings: three 20-minute periods per hour, each truck stays in its hour or the next, no period over capacity',()=>{
  const {periodCaps,accountsToSEA}=require('./docs/sea.js');
  assert.deepEqual(periodCaps(4),[2,1,1]);
  assert.equal(periodCaps(7).reduce((a,b)=>a+b,0),7);
  // Six trucks booked in hour 8, terminal capacity 4 per hour: two must go to hour 9.
  const visits=Array.from({length:6},(_,i)=>({id:'V'+i,cargo:i===5?'urgent':'standard',h:8}));
  const caps=Array(24).fill(4);
  const {jobs,terminal,gate}=accountsToSEA(visits,caps,v=>v.h);
  const plan=planSEA(jobs,terminal,gate);
  assert.equal(plan.count,6);
  plan.slots.forEach(t=>{assert(t>=24&&t<=29);});
  plan.load.forEach((n,t)=>assert(n<=terminal[t],`period ${t}`));
  assert.equal(plan.slots.filter(t=>Math.floor(t/3)===9).length,2);
  // The urgent truck keeps its booked hour.
  assert.equal(Math.floor(plan.slots[5]/3),8);
});
