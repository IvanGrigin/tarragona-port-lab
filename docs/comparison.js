'use strict';
const comparePort = (() => {
  const solve = typeof module === 'undefined' ? planSEA : require('./sea.js').planSEA;
  function trips(seed,n) {
    let state=seed;
    const random=()=> (state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296;
    return Array.from({length:n},(_,i)=>({
      id:i+1, ready:Math.floor(random()*110), occasional:random()<.33,
      work:12+Math.floor(random()*9), hold:random()<.15?20:0,
      extra:random()<.28?25+Math.floor(random()*40):0, responds:random()
    })).sort((a,b)=>a.ready-b.ready);
  }
  function review(minutes,reason,confirmed,score=100) {
    const loss=reason==='voluntary' && confirmed ? Math.min(20,Math.ceil(Math.max(0,minutes-10)/10)*5):0;
    return {loss,score:Math.max(0,score-loss),bonus:!loss};
  }
  function run(input,after,spaces,response) {
    const caps=Array(8+Math.ceil(input.length/10)).fill(10);
    const slots=after?solve(input.map(x=>({id:x.id,start:0,end:caps.length-1,
      eta:Math.ceil(x.ready/20),cleared:true,weight:1})),caps,caps).slots:[];
    const pending=input.map((x,i)=>({...x,call:after && slots[i]!=null?20*slots[i]:x.ready}));
    const gate=[],lane=[],yard=[],bays=[],finished=[],history=[];
    let remote=[],park=[],overflow=0,k=0;
    // At minute t, complete events first. Each gate lane reserves one yard place.
    for(let t=0;finished.length<input.length;t++){
      if(t>10000) throw Error('Simulation did not drain');
      for(const x of yard.slice()) if(x.exit===t){
        yard.splice(yard.indexOf(x),1);
        finished.push(x);
      }
      for(const x of bays.slice()) if(x.end===t) bays.splice(bays.indexOf(x),1);
      for(const x of lane.slice()) if(x.enter===t){
        lane.splice(lane.indexOf(x),1);
        yard.push(x);
      }
      for(const x of yard) if(x.end==null && bays.length<12){
        bays.push(x);
        x.end=t+x.work+x.hold;
        x.exit=x.end+5+(after && x.responds<response/100?0:x.extra);
      }
      while(k<pending.length && pending[k].ready===t) remote.push(pending[k++]);
      const waiting=[...park,...remote].sort((a,b)=>a.call-b.call || a.ready-b.ready);
      gate.push(...waiting.filter(x=>x.call<=t));
      const early=waiting.filter(x=>x.call>t);
      park=early.slice(0,spaces);
      remote=early.slice(spaces);
      for(const x of remote) if(!x.overflow){overflow++; x.overflow=true;}
      while(gate.length && lane.length<2 && yard.length+lane.length<20){
        const x=gate.shift();
        lane.push(x);
        x.enter=t+2+(x.occasional&&!after?8:0);
      }
      history.push({queue:gate.length,park:park.length,remote:remote.length,out:finished.length,inside:yard.length});
    }
    const peak=key=>Math.max(...history.map(h=>h[key]));
    return {history,finished,overflow,park:peak('park'),queue:peak('queue'),
      time:finished.reduce((s,x)=>s+x.exit-x.ready,0)/input.length,
      rate:history[Math.min(180,history.length-1)].out/3};
  }
  function experiment(seed=42,n=100,spaces=25,response=60){
    const data=trips(seed,n);
    return [run(data,false,spaces,response),run(data,true,spaces,response)];
  }
  return {experiment,review};
})();
if(typeof module!=='undefined') module.exports=comparePort;
