'use strict';
// Paired truck-access experiment (T-0050). The same trips, documents, readiness, loading times and resources in every
// variant; four measures can be switched on independently: pre-accreditation, SEA slots, external parking, exit notice.
// Every number produced here comes from the assumptions below. None of them is a measurement at the port.
const comparePort = (() => {
  const solve = typeof module === 'undefined' ? planSEA : require('./sea.js').planSEA;
  const DEFAULTS = {spaces:25,response:60,originTravel:30,originJitter:15,parkTravel:5,parkJitter:2};
  const NONE = {pre:false,sea:false,parking:false,notify:false};
  const ALL = {pre:true,sea:true,parking:true,notify:true};
  const VARIANTS = [
    ['none',NONE],['pre',{...NONE,pre:true}],['sea',{...NONE,sea:true}],['seaParking',{...NONE,sea:true,parking:true}],
    ['notify',{...NONE,notify:true}],['notifyParking',{...NONE,notify:true,parking:true}],
    ['noSea',{...ALL,sea:false}],['all',ALL]
  ];
  function trips(seed,n) {
    let state=seed;
    const random=()=> (state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296;
    return Array.from({length:n},(_,i)=>({
      id:i+1, ready:Math.floor(random()*110), occasional:random()<.33,
      work:12+Math.floor(random()*9), hold:random()<.15?20:0,
      extra:random()<.28?25+Math.floor(random()*40):0, responds:random(), needsPlace:random()<.5,
      roadOrigin:2*random()-1, roadPark:2*random()-1
    })).sort((a,b)=>a.ready-b.ready||a.id-b.id);
  }
  function review(minutes,reason,confirmed,score=100) {
    const loss=reason==='voluntary' && confirmed ? Math.min(20,Math.ceil(Math.max(0,minutes-10)/10)*5):0;
    return {loss,score:Math.max(0,score-loss),bonus:!loss};
  }
  function run(input,measures=ALL,params={}) {
    const m={...NONE,...measures}, p={...DEFAULTS,...params};
    const earliest=x=>x.ready+p.originTravel;
    let slots=[];
    if(m.sea){
      // SEA capacity per 20 min = the 12 loading bays below (mean bay time ~19 min gives ~12.6 trucks per 20 min).
      // The slot is the 20-minute window that contains the earliest arrival; the truck may come anywhere inside it.
      const caps=Array(10+Math.ceil(input.length/12)).fill(12);
      slots=solve(input.map(x=>({id:x.id,start:0,end:caps.length-1,eta:Math.floor(earliest(x)/20),cleared:true,weight:1})),caps,caps).slots;
    }
    const all=input.map((x,i)=>({...x,target:m.sea&&slots[i]!=null?Math.max(20*slots[i],earliest(x)):earliest(x)}));
    const pending=[],gate=[],lane=[],yard=[],bays=[],finished=[],history=[];
    let after=[],reserved=0,overflow=0,k=0,peakAfter=0;
    for(let t=0;finished.length<input.length;t++){
      if(t>20000) throw Error('Simulation did not drain');
      after=after.filter(until=>until>t);
      for(const x of yard.slice()) if(x.exit===t){ yard.splice(yard.indexOf(x),1); finished.push(x); }
      for(const x of bays.slice()) if(x.end===t) bays.splice(bays.indexOf(x),1);
      for(const x of lane.slice()) if(x.enter===t){ lane.splice(lane.indexOf(x),1); yard.push(x); }
      for(const x of yard) if(x.end==null && bays.length<12){
        bays.push(x);
        x.end=t+x.work+x.hold;
        let stay=x.extra;
        if(stay && m.notify && x.responds<p.response/100){
          if(!x.needsPlace) stay=0;
          // A driver who needs somewhere to wait leaves only if a space outside is free. That time is not turnaround.
          else if(m.parking && reserved+after.length<p.spaces){ after.push(x.end+5+stay); stay=0; }
        }
        x.stay=stay;
        x.exit=x.end+5+stay;
      }
      while(k<all.length && all[k].ready===t){
        const x=all[k++];
        const early=x.target-earliest(x);
        if(m.sea && m.parking && early>p.parkTravel){
          if(reserved+after.length<p.spaces){
            reserved++;
            x.parkFrom=earliest(x);
            x.arrive=Math.max(x.parkFrom+p.parkTravel,x.target+Math.round(x.roadPark*p.parkJitter));
            x.parkUntil=x.arrive-p.parkTravel;
            x.depart=t;
          } else overflow++;
        }
        if(x.arrive==null){
          x.depart=x.target-p.originTravel;
          x.arrive=Math.max(x.depart+1,x.target+Math.round(x.roadOrigin*p.originJitter));
          if(x.depart>x.ready && m.parking) x.noSpace=true;
        }
        pending.push(x);
      }
      for(const x of pending) if(x.parkUntil===t) reserved--;
      for(const x of pending.filter(x=>x.arrive<=t).sort((a,b)=>a.arrive-b.arrive||a.id-b.id)){
        pending.splice(pending.indexOf(x),1);
        gate.push(x);
      }
      while(gate.length && lane.length<2 && yard.length+lane.length<20){
        const x=gate.shift();
        lane.push(x);
        x.laneAt=t;
        x.enter=t+2+(x.occasional&&!m.pre?8:0);
      }
      let park=0,remote=0;
      for(const x of pending){
        if(x.parkFrom!=null && t>=x.parkFrom && t<x.parkUntil) park++;
        else if(x.parkFrom==null && t<x.depart) remote++;
      }
      peakAfter=Math.max(peakAfter,after.length);
      history.push({queue:gate.length,park,remote,after:after.length,out:finished.length,inside:yard.length});
    }
    const sorted=f=>finished.map(f).sort((a,b)=>a-b);
    const mean=v=>v.reduce((s,x)=>s+x,0)/v.length;
    const p95=v=>v[Math.min(v.length-1,Math.ceil(.95*v.length)-1)];
    // Waiting = everything between being ready and reaching the gate lane, beyond the nominal drive from origin.
    const waits=sorted(x=>Math.max(0,x.laneAt-x.ready-p.originTravel));
    const times=sorted(x=>x.exit-x.ready);
    // Waiting at the gate only: from reaching the port until entering the gate lane. SEA moves waiting from here to origin.
    const gateWait=mean(finished.map(x=>x.laneAt-x.arrive));
    const peak=f=>history.reduce((s,h)=>Math.max(s,f(h)),0);
    return {history,finished,overflow,
      time:mean(times),timeP95:p95(times),wait:mean(waits),gateWait,waitP95:p95(waits),
      park:peak(h=>h.park),after:peakAfter,queue:peak(h=>h.queue),waiting:peak(h=>h.queue+h.park+h.remote),
      rate:history[Math.min(180,history.length-1)].out/3};
  }
  function experiment(seed=42,n=100,spaces=25,response=60,measures=ALL,params={}){
    const data=trips(seed,n), p={spaces,response,...params};
    return [run(data,NONE,p),run(data,measures,p)];
  }
  function study(seeds=30,n=100,params={}){
    const med=v=>{const s=[...v].sort((a,b)=>a-b),h=s.length>>1;return s.length%2?s[h]:(s[h-1]+s[h])/2;};
    const rows=VARIANTS.map(([key])=>({key,change:[],time:[],gateWait:[],wait:[],waitP95:[],queue:[],waiting:[],out:[]}));
    for(let seed=1;seed<=seeds;seed++){
      const data=trips(seed,n);
      let base=null;
      VARIANTS.forEach(([,measures],i)=>{
        const r=run(data,measures,params), row=rows[i];
        base=base||r;
        row.change.push(100*(r.time/base.time-1));
        row.time.push(r.time);row.gateWait.push(r.gateWait);row.wait.push(r.wait);row.waitP95.push(r.waitP95);row.queue.push(r.queue);row.waiting.push(r.waiting);row.out.push(Math.round(r.rate*3));
      });
    }
    return rows.map(r=>({key:r.key,time:med(r.time),change:med(r.change),min:Math.min(...r.change),max:Math.max(...r.change),
      gateWait:med(r.gateWait),wait:med(r.wait),waitP95:med(r.waitP95),queue:med(r.queue),waiting:med(r.waiting),out:med(r.out)}));
  }
  return {experiment,review,trips,run,study,DEFAULTS,NONE,ALL,VARIANTS};
})();
if(typeof module!=='undefined') module.exports=comparePort;
