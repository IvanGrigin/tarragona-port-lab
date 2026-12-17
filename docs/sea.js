'use strict';
// Each loading appointment reserves one gate passage in the preceding period.
// Times are indices of 20-minute periods. Vehicles awaiting approval get no assignment.
function planSEA(jobs,terminal,gate){
  const n=jobs.length,m=terminal.length;
  const caps=terminal.map((c,t)=>Math.min(c,gate[t]));
  const ready=j=>Math.max(j.start,j.eta);
  const eligible=j=>!j.cancelled&&j.cleared&&ready(j)<=j.end;
  const demand=Array(m).fill(0);
  for(const j of jobs)if(eligible(j))demand[ready(j)]++;
  const free=caps.slice();
  const fifo=Array(n).fill(null);
  const arrivalOrder=jobs.map((j,i)=>i).filter(i=>eligible(jobs[i]))
    .sort((a,b)=>jobs[a].eta-jobs[b].eta||a-b);
  for(const i of arrivalOrder){
    const job=jobs[i];
    for(let t=ready(job);t<=job.end;t++){
      if(!free[t])continue;
      free[t]--;
      fifo[i]=t;
      break;
    }
  }
  const source=n+m,sink=source+1;
  const graph=Array.from({length:sink+1},()=>[]);
  function link(a,b,cap,cost){
    const edge={to:b,cap,cost,rev:graph[b].length};
    graph[b].push({to:a,cap:0,cost:-cost,rev:graph[a].length});
    graph[a].push(edge);
    return edge;
  }
  // An extra weighted minute dominates all possible changes in squared gate loads.
  const scale=n*n+1;
  const choices=jobs.map((j,i)=>{
    const edges=[];
    if(eligible(j)){
      link(source,i,1,0);
      for(let t=ready(j);t<=j.end;t++)
        edges.push([t,link(i,n+t,1,20*(t-j.start)*j.weight*scale)]);
    }
    return edges;
  });
  caps.forEach((c,t)=>{
    for(let k=0;k<Math.min(n,c);k++)link(n+t,sink,1,2*k+1);
  });
  // Successive shortest paths. Reverse edges may release a previously chosen slot.
  for(;;){
    const d=graph.map(()=>Infinity),prev=[];
    d[source]=0;
    for(let pass=1;pass<graph.length;pass++){
      let changed=false;
      graph.forEach((edges,u)=>{
        if(u===sink||!Number.isFinite(d[u]))return;
        for(const e of edges)if(e.cap&&d[e.to]>d[u]+e.cost){
          d[e.to]=d[u]+e.cost;prev[e.to]=[u,e];changed=true;
        }
      });
      if(!changed)break;
    }
    if(!prev[sink])break;
    for(let v=sink;v!==source;){
      const [u,e]=prev[v];e.cap--;graph[v][e.rev].cap++;v=u;
    }
  }
  const slots=choices.map(es=>es.find(([,e])=>!e.cap)?.[0]??null);
  const load=Array(m).fill(0);
  let delay=0;
  slots.forEach((t,i)=>{
    if(t!==null){load[t]++;delay+=20*(t-jobs[i].start)*jobs[i].weight;}
  });
  return {slots,load,demand,caps,fifo,delay,count:load.reduce((a,b)=>a+b,0)};
}
if(typeof module!=='undefined')module.exports={planSEA};

// Compare the same accepted cohort. Each extra interval in the gate queue costs 20 truck-minutes.
function gateQueueSEA(jobs,plan,capacity){
  const before=plan.load.map(()=>0);
  plan.slots.forEach((t,i)=>{
    if(t!==null)before[Math.max(jobs[i].start,jobs[i].eta)]++;
  });
  function wait(arrivals){
    let backlog=0,total=0;
    for(const n of arrivals){
      backlog=Math.max(0,backlog+n-capacity);
      total+=backlog*20;
    }
    while(backlog>0){
      backlog=Math.max(0,backlog-capacity);
      total+=backlog*20;
    }
    return total;
  }
  if(!Number.isInteger(capacity)||capacity<1)throw new RangeError('Positive gate capacity required');
  return [wait(before),wait(plan.load)];
}
if(typeof module!=='undefined')module.exports.gateQueueSEA=gateQueueSEA;

// One time model for the accounts and SEA (T-0043): a booking holds a one-hour gate window, and the terminal serves
// three 20-minute loading periods inside each hour. Hourly capacity c is split so the three periods sum to c.
function periodCaps(c){
  const base=Math.floor(c/3),extra=c-3*base;
  return [0,1,2].map(i=>base+(i<extra?1:0));
}
// Account visits of one terminal and day -> planSEA jobs. hourCaps[h] is the terminal capacity of hour h of the day,
// hourOfVisit(v) the booked hour index. A truck may load in its booked hour or the next one; urgent cargo weighs 3.
function accountsToSEA(visits,hourCaps,hourOfVisit,gatePerHour=126){
  const m=hourCaps.length*3;
  const terminal=hourCaps.flatMap(periodCaps),gate=hourCaps.flatMap(()=>periodCaps(gatePerHour));
  const jobs=visits.map(v=>{
    const start=3*hourOfVisit(v);
    return {id:v.id,start,eta:start,end:Math.min(m-1,start+5),weight:v.cargo==='urgent'?3:1,cleared:true,cancelled:false};
  });
  return {jobs,terminal,gate};
}
if(typeof module!=='undefined')Object.assign(module.exports,{periodCaps,accountsToSEA});
