(function(root){
  'use strict';
  const DT=5, END=4320, MODES=['fixed','reactive','forecast'];
  const plans={
    reactive:{id:'reactive',water:0,refuel:0,relief:false},
    water:{id:'water',water:60,refuel:30,relief:false},
    reserve:{id:'reserve',water:90,refuel:55,relief:true}
  };
  const events=[
    {at:135,kind:'slow',value:.80,until:490},
    {at:150,kind:'water',value:0},
    {at:180,kind:'pause',value:2,until:205},
    {at:200,kind:'fuel',value:0},
    {at:240,kind:'forecast',value:510},
    {at:390,kind:'crane',value:1,until:600},
    {at:435,kind:'absence',value:1,until:525},
    {at:510,kind:'weather',value:{wind:29,gust:37,humidity:43,rain:0,direction:112},knownAt:240},
    {at:600,kind:'weather',value:{wind:22,gust:29,humidity:55,rain:0,direction:128},knownAt:240},
    {at:720,kind:'weather',value:{wind:15,gust:21,humidity:70,rain:.2,direction:138},knownAt:240}
  ];
  const defaults={mass:30000,arrival:45,deadline:1440,hopper:430,storage:12500,stock:165000,
    restAfter:175,restMinutes:25,dustLimit:75,truckCycle:25,wetness:.82,
    rates:{fuel:1.55,water:2.4,worker:26,power:.19,crane:110,loader:58,vessel:850,late:1250,reserve:420}};
  const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi));
  const copy=structuredClone;
  const sum=(xs,f)=>xs.reduce((a,x)=>a+f(x),0);
  const clock=t=>{if(!Number.isFinite(t))return '—';const m=360+Math.round(t);
    return `${String(Math.floor(m/60)%24).padStart(2,'0')}:${String(m%60).padStart(2,'0')}${m>=1440?' +'+Math.floor(m/1440)+'d':''}`;};
  function eventIsValid(e){
    return e&&Number.isInteger(e.at)&&e.at>=0&&e.at<=END&&e.at%DT===0&&
      (e.kind==='weather'? e.value&&Number.isFinite(e.value.wind)&&e.value.wind>=0&&e.value.wind<=120&&
        Number.isFinite(e.value.gust)&&e.value.gust>=e.value.wind&&e.value.gust<=150&&
        Number.isFinite(e.value.humidity)&&e.value.humidity>=0&&e.value.humidity<=100&&
        Number.isFinite(e.value.rain)&&e.value.rain>=0&&e.value.rain<=50&&
        Number.isFinite(e.value.direction)&&e.value.direction>=0&&e.value.direction<360:
       e.kind==='slow'? Number.isFinite(e.value)&&e.value>=.15&&e.value<=1:
       ['crane','fuel','water','pause','absence','forecast','conveyor','road','ship'].includes(e.kind)&&Number.isInteger(e.value)&&e.value>=0&&e.value<=END)&&
      (e.until===undefined||(Number.isInteger(e.until)&&e.until>e.at&&e.until<=END))&&
      (e.knownAt===undefined||(Number.isInteger(e.knownAt)&&e.knownAt>=0&&e.knownAt<=e.at));
  }
  function scenario(input={}){
    const c={...defaults,...input,rates:{...defaults.rates,...input.rates},events:copy(input.events??events)};
    for(const [key,min,max] of [['mass',500,90000],['arrival',0,1440],['deadline',60,END],['hopper',40,3000],
      ['storage',500,100000],['stock',10000,1000000],['restAfter',60,240],['restMinutes',10,60],
      ['dustLimit',20,120],['truckCycle',10,90],['wetness',.1,2]]){
      if(!Number.isFinite(c[key])||c[key]<min||c[key]>max)throw new RangeError(key);
    }
    for(const [key,val] of Object.entries(c.rates))
      if(!Object.hasOwn(defaults.rates,key)||!Number.isFinite(val)||val<0||val>10000)throw new RangeError('Rate');
    if(!Array.isArray(c.events)||c.events.length>80||!c.events.every(eventIsValid))throw new RangeError('Events');
    c.events.sort((a,b)=>a.at-b.at);return c;
  }
  function workerPool(){
    const roster=[];
    for(let shift=0;shift<3;shift++) for(let i=0;i<12;i++){
      const role=i<3?'crane':i<7?'loader':i<10?'water':i===10?'mechanic':'reserve';
      const skills=role==='reserve'?['crane','loader','water']:role==='loader'&&i===5?['loader','water']:[role];
      roster.push({id:'OP-'+String(roster.length+1).padStart(2,'0'),shift,skills,continuous:0,restUntil:0,minutes:0,fatigue:0});
    }
    return roster;
  }
  // Augmenting paths find a maximum-cardinality qualification matching.
  function assign(jobs,workers){
    const held=new Map();
    function augment(job,seen){
      for(const w of workers){
        if(!w.skills.includes(job.role)||seen.has(w.id))continue;
        seen.add(w.id);
        if(!held.has(w.id)||augment(held.get(w.id),seen)){held.set(w.id,job);return true;}
      }
      return false;
    }
    for(const job of jobs)augment(job,new Set());
    return new Map([...held].map(([id,job])=>[job.id,workers.find(w=>w.id===id)]));
  }
  function create(input,mode='forecast'){
    const c=scenario(input);
    return {c,mode,t:0,remaining:c.mass,hopper:0,apron:0,yard:0,exported:0,finish:null,weather:{wind:13,gust:17,humidity:68,rain:0,direction:72},
      release:c.arrival+15,stock:c.stock,refillUsed:0,pump:null,fuelBay:null,dust:0,peakDust:0,violations:0,unavailable:0,
      cost:{vessel:0,delay:0,labour:0,fuel:0,water:0,power:0,crane:0,loader:0,reserve:0},
      totals:{litres:0,water:0,energy:0,wait:0,truckKm:0,maxQueue:0,fuelPurchased:0},
      cranes:Array.from({length:3},(_,i)=>({id:'CR-'+(i+1),rate:[630,590,540][i],wear:i*4,down:0,worked:0})),
      loaders:Array.from({length:5},(_,i)=>({id:'LD-'+(i+1),rate:380,fuel:125-i*6,down:0,used:0})),
      tankers:Array.from({length:4},(_,i)=>({id:'WT-'+(i+1),water:9600-i*750,fuel:95-i*5,ready:0,mobilized:false,used:0})),
      trucks:Array.from({length:45},(_,i)=>({id:'TG-'+(i+1),fuel:120-i%8*4,arrival:0,cargo:0,trips:0})),
      workers:workerPool(),absenceUntil:0,absence:0,slowUntil:0,slow:1,conveyorUntil:0,roadUntil:0,pauseUntil:0,pause:0,
      eventCursor:0,announced:false,activePlan:mode==='fixed'?null:plans.reactive,
      decisions:[],journal:[],history:[],last:null,firstFuel:0,offset:0};
  }
  function note(s,type,text){s.journal.push({at:s.t,type,text});}
  function apply(s,e){
    const v=e.value,until=e.until??s.t+60;
    switch(e.kind){
      case 'forecast': s.announced=true;break;
      case 'weather':s.weather={...v};break;
      case 'crane':s.cranes[v%s.cranes.length].down=until;break;
      case 'conveyor':s.conveyorUntil=until;break;
      case 'road':s.roadUntil=until;break;
      case 'ship':if(s.t<s.release)s.release+=v;break;
      case 'absence':s.absence=v;s.absenceUntil=until;break;
      case 'pause':s.pause=v;s.pauseUntil=until;break;
      case 'slow':s.slow=v;s.slowUntil=until;break;
      case 'water':s.tankers[v%s.tankers.length].water=0;break;
      case 'fuel':s.loaders[v%s.loaders.length].fuel=0;break;
    }
    note(s,'event',e.kind);
  }
  function bookWater(s,target){
    if(s.pump||s.stock<1||s.mode==='fixed')return;
    const candidate=s.tankers.filter(w=>w.ready<=s.t&&w.water<target&&w.fuel>=3)
      .sort((a,b)=>a.water-b.water)[0];
    if(!candidate)return;
    const amount=Math.min(12000-candidate.water,s.stock);
    if(amount<10)return;
    const ready=s.t+DT*Math.ceil((20+amount/680)/DT);
    candidate.ready=ready;candidate.fuel-=3;candidate.mobilized=true;s.stock-=amount;
    s.pump={id:candidate.id,amount,ready};
    s.totals.litres+=3;s.cost.fuel+=3*s.c.rates.fuel;
    note(s,'water',candidate.id);
  }
  function bookFuel(s,target){
    if(s.fuelBay)return;
    const idle=[...s.loaders,...s.tankers,...s.trucks].filter(v=>v.fuel<target&&
      (!v.arrival||v.arrival<=s.t)&&!v.cargo&&(!v.ready||v.ready<=s.t)&&(!v.down||v.down<=s.t));
    idle.sort((a,b)=>a.fuel-b.fuel);
    if(!idle.length)return;
    const unit=idle[0],amount=120-unit.fuel;
    const ready=s.t+(unit.id.startsWith('TG')?20:15);
    s.fuelBay={id:unit.id,amount,ready};
    if(unit.id.startsWith('TG'))unit.arrival=ready;
    else if(unit.id.startsWith('WT'))unit.ready=ready;
    else unit.down=ready;
    s.totals.fuelPurchased+=amount;
    note(s,'fuel',unit.id);
  }
  function crewFor(s,plan){
    const minute=s.t%1440,index=Math.floor(minute/480),local=minute%480;
    const active=s.workers.filter(w=>w.shift===index&&local>=5&&w.restUntil<=s.t&&w.continuous<s.c.restAfter);
    if(s.t<s.absenceUntil){
      const worker=active.findIndex(w=>w.skills[0]==='crane');
      if(worker>=0)active.splice(worker,Math.min(s.absence,3));
    }
    if(s.t<s.pauseUntil){
      const removed=active.filter(w=>w.skills[0]==='loader').slice(0,s.pause);
      for(const w of removed)active.splice(active.indexOf(w),1);
    }
    if(plan?.relief&&s.t>=450&&s.t<610){
      if(!s.relief)s.relief={id:'OP-R',skills:['crane','water'],continuous:0,restUntil:0,minutes:0,fatigue:0};
      if(s.relief.restUntil<=s.t&&s.relief.continuous<s.c.restAfter)active.push(s.relief);
    }
    return active;
  }
  function spendFuel(s,v,consumption){v.fuel-=consumption;s.totals.litres+=consumption;s.cost.fuel+=consumption*s.c.rates.fuel;}
  function tick(s,{optimise=true,record=true}={}){
    if(s.finish!==null||s.t>=END)return;
    while(s.c.events[s.eventCursor]?.at<=s.t)apply(s,s.c.events[s.eventCursor++]);
    if(s.pump?.ready<=s.t){
      const tanker=s.tankers.find(w=>w.id===s.pump.id);
      tanker.water+=s.pump.amount;s.refillUsed+=s.pump.amount;s.pump=null;
    }
    if(s.fuelBay?.ready<=s.t){
      const v=[...s.loaders,...s.tankers,...s.trucks].find(t=>t.id===s.fuelBay.id);
      v.fuel+=s.fuelBay.amount;s.fuelBay=null;
    }
    if(optimise&&s.mode==='forecast'&&s.t>=(s.manualPlanUntil??0)&&s.t>=240&&s.announced&&s.t%60===0){
      const choices=forecast(s);
      const selected=choices[0];
      if(selected){
        s.activePlan=plans[selected.id];s.decisions.push({at:s.t,selected:selected.id,choices});
      }
    }
    const plan=s.activePlan;
    const storm=s.announced&&s.c.events.some(e=>e.kind==='weather'&&e.knownAt<=s.t&&e.at>=s.t&&e.at-s.t<=(plan?.water??0)&&e.value.wind>=25);
    if(s.mode!=='fixed')bookWater(s,storm?8500:1800);
    bookFuel(s,storm?Math.max(14,plan?.refuel??14):14);
    const crew=crewFor(s,plan);
    const inPort=s.t>=s.release;
    const readyCranes=s.cranes.filter(r=>r.down<=s.t&&r.wear<95);
    const readyLoaders=s.loaders.filter(v=>v.fuel>=1&&v.down<=s.t);
    const readyWater=s.tankers.filter(v=>v.water>=200&&v.ready<=s.t&&v.fuel>=.5)
      .sort((a,b)=>b.water-a.water).slice(0,s.mode==='fixed'?1:2);
    const jobs=[...(inPort?readyWater.map(w=>({id:w.id,role:'water'})):[]),...readyCranes.map(c=>({id:c.id,role:'crane'})),
      ...readyLoaders.map(v=>({id:v.id,role:'loader'}))];
    const allocated=assign(jobs,crew);
    const working=new Set();
    let truckQueue=0, moved=0, craneT=0, waterUsed=0;
    for(const v of s.trucks){
      if(s.t>=s.roadUntil&&v.cargo&&v.arrival<=s.t&&s.apron+v.cargo<=s.c.hopper*2){
        s.apron+=v.cargo;v.cargo=0;
      }
    }
    const threshold=s.weather.gust>=42||s.weather.wind>=35?0:
      s.weather.wind>=27?.5:s.weather.wind>=19?.75:1;
    const current=s.dust*.60;
    let waterCapacity=0;
    for(const w of readyWater)if(allocated.has(w.id))waterCapacity+=Math.min(w.water,650);
    const dryFactor=s.c.wetness*(1+Math.max(0,s.weather.wind-12)/32)*(1-s.weather.humidity/260)*
      (s.weather.rain>.1?.63:1)*.92;
    const dryCap=clamp((s.c.dustLimit-current)/dryFactor,0,Infinity);
    const wetCap=Math.min(dryCap/.48,waterCapacity/14);
    const wet=inPort&&threshold>0&&s.remaining>0&&wetCap>dryCap;
    const dustFactor=dryFactor*(wet?.48:1);
    const safeT=wet?wetCap:dryCap;
    if(inPort){
      const outside=Math.min(s.yard,125);s.yard-=outside;s.exported+=outside;
      for(const v of readyLoaders){
        const w=allocated.get(v.id);
        if(!w||s.apron<=0)continue;
        const slowdown=s.t<s.slowUntil?s.slow:1;
        const amount=Math.min(s.apron,s.c.storage-s.yard,v.rate*DT/60*slowdown*(1-w.fatigue/220));
        if(amount<=0)continue;
        s.apron-=amount;s.yard+=amount;
        spendFuel(s,v,Math.min(v.fuel,2.4)*amount/(v.rate*DT/60));v.used+=amount;
        s.cost.loader+=s.c.rates.loader*DT/60;working.add(w.id);
      }
      if(s.t>=s.conveyorUntil){
        moved=Math.min(s.hopper,s.c.hopper*2-s.apron,95);
        s.hopper-=moved;s.apron+=moved;
        s.totals.energy+=moved*.9;s.cost.power+=moved*.9*s.c.rates.power;
      }
      for(const v of s.trucks){
        if(v.arrival>s.t||v.cargo||v.fuel<5)continue;
        if(s.hopper<20||s.apron>=s.c.hopper*1.7||threshold===0||s.t<s.roadUntil){truckQueue++;continue;}
        v.cargo=Math.min(s.hopper,24);s.hopper-=v.cargo;v.arrival=s.t+s.c.truckCycle;
        v.trips++;s.totals.truckKm+=2.6;spendFuel(s,v,4.4);
      }
      for(const r of readyCranes){
        const w=allocated.get(r.id);
        if(!w)continue;
        let capacity=r.rate*DT/60*(1-r.wear/260)*(1-w.fatigue/240)*threshold;
        if(s.mode==='fixed')capacity*=.84;
        const amount=Math.min(s.remaining,s.c.hopper-s.hopper,capacity,safeT-craneT);
        if(amount<=0)continue;
        s.hopper+=amount;s.remaining-=amount;craneT+=amount;r.wear+=amount/650;r.worked+=DT;
        s.totals.energy+=amount*1.34;s.cost.power+=amount*1.34*s.c.rates.power;
        s.cost.crane+=s.c.rates.crane*DT/60;working.add(w.id);
      }
      if(plan?.relief&&s.c.events.some(e=>e.kind==='weather'&&e.knownAt<=s.t&&e.at>=s.t&&e.at-s.t<70&&e.value.wind>=25)){
        const maintenance=s.cranes.find(r=>r.down<=s.t&&r.wear>=17);
        if(maintenance&&crew.some(w=>w.skills.includes('mechanic'))&&threshold<1){
          maintenance.down=s.t+25;maintenance.wear=Math.max(0,maintenance.wear-14);note(s,'maintenance',maintenance.id);
        }
      }
      if(wet&&craneT>0){
        let required=craneT*14;
        for(const water of readyWater){
          const w=allocated.get(water.id);if(!w||required<=0)continue;
          const amount=Math.min(water.water,650,required);
          water.water-=amount;required-=amount;waterUsed+=amount;water.used+=amount;
          spendFuel(s,water,.45*amount/650);working.add(w.id);
        }
      }
      s.cost.vessel+=s.c.rates.vessel*DT/60;
      s.cost.labour+=12*s.c.rates.worker*DT/60;
      if(s.t>=s.c.deadline)s.cost.delay+=s.c.rates.late*DT/60;
    }
    if(plan?.relief&&s.t>=450&&s.t<610&&!s.reserveBought){s.reserveBought=true;s.cost.reserve+=s.c.rates.reserve;}
    for(const w of s.relief?[...s.workers,s.relief]:s.workers){
      if(working.has(w.id)){
        w.continuous+=DT;w.minutes+=DT;w.fatigue=clamp(w.fatigue+.39*DT,0,100);

        if(w.continuous>=s.c.restAfter){w.restUntil=s.t+DT+s.c.restMinutes;w.continuous=0;}
      }else {
        w.fatigue=clamp(w.fatigue-.54*DT,0,100);
        w.idle=(w.idle||0)+DT;
        if(w.idle>=s.c.restMinutes)w.continuous=0;
      }
      if(working.has(w.id))w.idle=0;
    }
    s.dust=current+craneT*dustFactor;s.peakDust=Math.max(s.peakDust,s.dust);
    if(s.dust>s.c.dustLimit+1e-7)s.violations++;
    s.totals.water+=waterUsed;s.cost.water+=waterUsed/1000*s.c.rates.water;
    s.totals.wait+=truckQueue*DT;s.totals.maxQueue=Math.max(s.totals.maxQueue,truckQueue);
    if(inPort&&craneT===0&&s.remaining>0)s.unavailable+=DT;
    s.t+=DT;
    s.last={rate:craneT*60/DT,cranes:readyCranes.filter(r=>allocated.has(r.id)).length,
      loaders:readyLoaders.filter(v=>allocated.has(v.id)).length,water:readyWater.filter(v=>allocated.has(v.id)).length,
      workers:working.size,allocated:Object.fromEntries([...allocated].map(([id,w])=>[id,w.id])),threshold};
    if(s.remaining<1e-7&&s.hopper<1e-7&&s.apron<1e-7&&s.trucks.every(v=>v.cargo===0))s.finish=s.t;
    if(record&&(s.t%15===0||s.finish))s.history.push({at:s.t,unloaded:s.c.mass-s.remaining,stored:s.yard+s.exported,
      hopper:s.hopper,apron:s.apron,rate:s.last.rate,dust:s.dust,wind:s.weather.wind,cost:cost(s)});
  }
  const cost=s=>sum(Object.values(s.cost),x=>x);
  function forecast(source){
    const choices=[];
    for(const plan of Object.values(plans)){
      const known=source.c.events.slice(0,source.eventCursor).concat(source.c.events.slice(source.eventCursor)
        .filter(e=>e.knownAt!==undefined&&e.knownAt<=source.t));
      const trial=copy({...source,c:{...source.c,events:known},history:[],journal:[],decisions:[]});
      trial.activePlan={...plan};
      while(trial.finish===null&&trial.t<END)tick(trial,{optimise:false,record:false});
      choices.push({id:plan.id,finish:trial.finish,cost:cost(trial),violations:trial.violations,
        delay:trial.finish===null?null:Math.max(0,trial.finish-trial.c.deadline),remaining:trial.remaining,water:trial.totals.water});
    }
    return choices.sort((a,b)=>a.violations-b.violations||(a.finish===null)-(b.finish===null)||a.cost-b.cost);
  }
  function advance(s,minutes){
    for(let i=0;i<minutes&&s.finish===null&&s.t<END;i+=DT)tick(s);
    return s;
  }
  function intervention(s,event){
    const e={...event,at:s.t};
    if(!eventIsValid(e))throw new RangeError('Event');
    // Keep the actual intervention in the replay tape at the next simulation boundary.
    const pending=s.c.events.slice(s.eventCursor);
    pending.unshift(e);
    if(e.kind==='weather'&&e.until!==undefined){
      pending.push({kind:'weather',at:e.until,value:{...s.weather},knownAt:s.t});
    }
    s.c.events.splice(s.eventCursor,Infinity,...pending.sort((a,b)=>a.at-b.at));
  }
  function result(s){
    const processed=s.yard+s.exported;
    return {finish:s.finish,t:s.t,unloaded:s.c.mass-s.remaining,processed,remaining:s.remaining,
      massError:s.c.mass-s.remaining-s.hopper-s.apron-s.yard-s.exported-sum(s.trucks,v=>v.cargo),
      delay:s.finish===null?null:Math.max(0,s.finish-s.c.deadline),cost:cost(s),perT:processed>0?cost(s)/processed:null,
      water:s.totals.water,litres:s.totals.litres,energy:s.totals.energy,
      wait:s.totals.wait,maxQueue:s.totals.maxQueue,violations:s.violations,unavailable:s.unavailable};
  }
  const api={create,advance,intervention,result,forecast,assign,scenario,defaults,events,MODES,plans,clock,DT,END};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PortCoal=api;
})(globalThis);
