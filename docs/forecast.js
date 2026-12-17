'use strict';
// Arrival forecast and gate congestion planner (T-0019). Pure functions; no DOM.
// Times are port-local clock times stored as minutes from 1970-01-01 00:00 (offsets in source text are ignored).
(function(root){
  // Public monthly truck entries and movements, Port de Tarragona statistics, all accesses.
  // Source per month: https://www.porttarragona.cat/files/docs/Serveis_Negoci/Negoci/Trafics_Estadistiques/Estadistiques/<year>/<month>.pdf
  // July 2025 entries are not published separately: 393 150 (organisers' 2025 total, Accés al recinte portuari Resum.xlsx)
  // minus the other eleven months gives 30 974, so the 2025 series matches the organisers' total.
  const MONTHLY=[
    ['2024-01',42197,88481],['2024-02',36583,77418],['2024-03',36474,77142],['2024-04',35104,74511],
    ['2024-05',38208,80527],['2024-06',33019,69465],['2024-07',36109,76308],['2024-08',29791,62387],
    ['2024-09',34361,71881],['2024-10',39065,81017],['2024-11',33666,70342],['2024-12',30912,63884],
    ['2025-01',36619,76045],['2025-02',33697,70291],['2025-03',33518,70040],['2025-04',31413,65475],
    ['2025-05',31241,65599],['2025-06',29794,62461],['2025-07',30974,64813],['2025-08',25868,53650],
    ['2025-09',32405,68130],['2025-10',40776,85917],['2025-11',35288,74316],['2025-12',31557,66400],
    ['2026-01',29111,62162],['2026-02',31252,66736],['2026-03',30270,65029],['2026-04',29814,64281],
    ['2026-05',28753,61705],['2026-06',30134,64660],['2026-07',31128,66867],['2026-08',27025,57406],
    ['2026-09',33158,70813],['2026-10',35361,75183],['2026-11',29800,63934]
  ];
  const SOURCE='https://www.porttarragona.cat/ca/serveis-negoci/negoci/estadistiques';
  // Assumed demo profiles (not measured): weekday weights Monday..Sunday, and hour-of-day shares.
  const WEEKDAY=[1.15,1.15,1.15,1.15,1.10,0.30,0.10];
  const HOURLY=(()=>{
    const w=[5,5,5,5,5,20,50,75,90,90,85,75,65,60,70,75,70,55,40,25,15,10,8,7];
    const s=w.reduce((a,b)=>a+b,0);return w.map(x=>x/s);
  })();
  // Assumed punctuality of booked trucks: arrival offset (minutes) relative to the booked slot and its probability.
  const PUNCTUALITY=[[-90,.05],[-40,.15],[0,.60],[40,.15],[90,.05]];
  const ACCESSES=['Eix Transversal','Reus','Llevant'];
  const IDLE_L_PER_H=2.5, CO2_PER_L=2.68;
  const Z90=1.2816;
  // Share of historical trucks that arrive with a SEA booking (Port de Tarragona, 29.10.2024, p. 16: "Usen SEA el 50% dels camions").
  // The profile counts all trucks, so only (1 - share) of it is added to the bookings: no truck is counted twice.
  const BOOKED_SHARE=0.5;

  const DAY=1440;
  const weekday=m=>(Math.floor(m/DAY)+3)%7; // 1970-01-01 was a Thursday -> Monday=0
  const hourOf=m=>Math.floor(m/60)%24;
  function parseTime(s){
    const x=/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(String(s).trim());
    if(!x)return null;
    const [y,mo,d,h,mi]=x.slice(1).map(Number);
    if(mo<1||mo>12||d<1||d>31||h>23||mi>59)return null;
    return Date.UTC(y,mo-1,d,h,mi)/60000;
  }
  const fmt=m=>new Date(m*60000).toISOString().slice(0,16).replace('T',' ');

  const ALIAS={
    access:{'eix transversal':'Eix Transversal','eix':'Eix Transversal','reus':'Reus','moll de reus':'Reus','llevant':'Llevant','moll de llevant':'Llevant'},
    direction:{in:'in',entry:'in',entrada:'in',out:'out',exit:'out',sortida:'out',salida:'out'},
    vehicle:{truck:'truck',camio:'truck','camió':'truck',camion:'truck','camión':'truck',car:'car',turisme:'car',turismo:'car',
      pedestrian:'pedestrian',vianant:'pedestrian',peaton:'pedestrian','peatón':'pedestrian'}
  };
  function splitLine(line,sep){
    const out=[];let cur='',q=false;
    for(let i=0;i<line.length;i++){
      const c=line[i];
      if(q){if(c==='"'&&line[i+1]==='"'){cur+='"';i++;}else if(c==='"')q=false;else cur+=c;}
      else if(c==='"')q=true;else if(c===sep){out.push(cur);cur='';}else cur+=c;
    }
    out.push(cur);return out.map(x=>x.trim());
  }
  // CSV with header timestamp,access,direction,vehicle (any order, comma or semicolon). Returns records and per-line errors.
  function parseCSV(text,maxErrors=50){
    const lines=String(text).replace(/^﻿/,'').split(/\r?\n/);
    const records=[],errors=[];let errorCount=0;
    const headLine=lines.findIndex(l=>l.trim());
    if(headLine<0)return {records,errors:[{line:0,reason:'empty'}],errorCount:1};
    const sep=(lines[headLine].match(/;/g)||[]).length>(lines[headLine].match(/,/g)||[]).length?';':',';
    const head=splitLine(lines[headLine],sep).map(h=>h.toLowerCase());
    const col={};for(const k of ['timestamp','access','direction','vehicle'])col[k]=head.indexOf(k);
    const missing=Object.keys(col).filter(k=>col[k]<0);
    if(missing.length)return {records,errors:[{line:headLine+1,reason:'missing columns: '+missing.join(', ')}],errorCount:1};
    const fail=(line,reason)=>{errorCount++;if(errors.length<maxErrors)errors.push({line,reason});};
    for(let i=headLine+1;i<lines.length;i++){
      if(!lines[i].trim())continue;
      const f=splitLine(lines[i],sep);
      const t=parseTime(f[col.timestamp]);
      if(t===null){fail(i+1,'timestamp');continue;}
      const access=ALIAS.access[(f[col.access]||'').toLowerCase()];
      if(!access){fail(i+1,'access');continue;}
      const direction=ALIAS.direction[(f[col.direction]||'').toLowerCase()];
      if(!direction){fail(i+1,'direction');continue;}
      const vehicle=ALIAS.vehicle[(f[col.vehicle]||'').toLowerCase()];
      if(!vehicle){fail(i+1,'vehicle');continue;}
      records.push({t,access,direction,vehicle});
    }
    return {records,errors,errorCount};
  }

  // Hourly truck entry counts from records, with every hour in the covered days present (zeros included).
  function hourlyCounts(records,access='Eix Transversal'){
    const sel=records.filter(r=>r.vehicle==='truck'&&r.direction==='in'&&(access==='all'||r.access===access));
    if(!sel.length)return [];
    let lo=Infinity,hi=-Infinity;for(const r of sel){lo=Math.min(lo,r.t);hi=Math.max(hi,r.t);}
    const first=Math.floor(lo/DAY)*DAY,last=Math.floor(hi/DAY)*DAY+DAY;
    const counts=new Map();for(const r of sel){const h=Math.floor(r.t/60)*60;counts.set(h,(counts.get(h)||0)+1);}
    const out=[];for(let m=first;m<last;m+=60)out.push([m,counts.get(m)||0]);
    return out;
  }
  // Demo hourly series: each month's entries spread over its days by weekday weight, then over hours by the assumed profile.
  function demoSeries(months=12){
    const out=[];
    for(const [month,entries,movements] of MONTHLY.filter(r=>r[0].startsWith('2025-')).slice(-months)){
      const total=entries??movements/2;
      const [y,mo]=month.split('-').map(Number);
      const start=Date.UTC(y,mo-1,1)/60000,end=Date.UTC(y,mo,1)/60000;
      let weight=0;for(let d=start;d<end;d+=DAY)weight+=WEEKDAY[weekday(d)];
      for(let d=start;d<end;d+=DAY){
        const day=total*WEEKDAY[weekday(d)]/weight;
        for(let h=0;h<24;h++)out.push([d+h*60,day*HOURLY[h]]);
      }
    }
    return out;
  }
  // Seasonal profile: mean and standard deviation of hourly counts per weekday x hour.
  function profile(series){
    const sum=Array.from({length:7},()=>new Float64Array(24)),sq=Array.from({length:7},()=>new Float64Array(24)),n=Array.from({length:7},()=>new Float64Array(24));
    for(const [m,c] of series){const w=weekday(m),h=hourOf(m);sum[w][h]+=c;sq[w][h]+=c*c;n[w][h]++;}
    const mean=sum.map((r,w)=>Array.from(r,(s,h)=>n[w][h]?s/n[w][h]:0));
    const sd=sq.map((r,w)=>Array.from(r,(s,h)=>n[w][h]>1?Math.sqrt(Math.max(0,s/n[w][h]-mean[w][h]**2)):0));
    return {mean,sd,days:Math.round(series.length/24)};
  }
  // Expected arrivals of booked trucks per hour (fractional), and the variance of that count.
  function bookedLoad(bookings,start,hours=24){
    const mean=new Float64Array(hours),vari=new Float64Array(hours);
    for(const b of bookings){
      if(b.status==='cancelled')continue;
      const p=new Float64Array(hours);
      for(const [off,prob] of PUNCTUALITY){
        const k=Math.floor((b.slot+(b.delay||0)+off-start)/60);
        if(k>=0&&k<hours)p[k]+=prob;
      }
      for(let k=0;k<hours;k++){mean[k]+=p[k];vari[k]+=p[k]*(1-p[k]);}
    }
    return {mean,vari};
  }
  // Forecast per hour = trucks without a booking ((1 - share) of the profile) + booked arrivals, with a normal P10-P90 band.
  function forecast(prof,start,bookings=[],hours=24,share=BOOKED_SHARE){
    const booked=bookedLoad(bookings,start,hours),rows=[];
    for(let k=0;k<hours;k++){
      const m=start+k*60,w=weekday(m),h=hourOf(m);
      const base=(1-share)*prof.mean[w][h],sdBase=Math.max((1-share)*prof.sd[w][h],Math.sqrt(base));
      const mean=base+booked.mean[k],sd=Math.sqrt(sdBase**2+booked.vari[k]);
      rows.push({t:m,baseline:base,booked:booked.mean[k],mean,p10:Math.max(0,mean-Z90*sd),p90:mean+Z90*sd});
    }
    return rows;
  }
  const capacity=(lanes,perLane)=>Math.max(0,lanes)*Math.max(0,perLane);
  const lanesNeeded=(demand,serviceSeconds)=>Math.max(0,Math.ceil(demand*serviceSeconds/3600-1e-9));
  // Fluid queue per hour; continues after the horizon until the backlog clears. Truck-minutes use the mean backlog of each hour.
  function queue(arrivals,cap){
    let b=0,truckMinutes=0,k=0;const backlog=[];
    for(;k<arrivals.length||b>1e-9;k++){
      if(k>arrivals.length+24*14)break;
      const next=Math.max(0,b+(arrivals[k]||0)-cap);
      truckMinutes+=(b+next)/2*60;backlog.push(next);b=next;
    }
    return {backlog,truckMinutes,idleLitres:truckMinutes/60*IDLE_L_PER_H,co2:truckMinutes/60*IDLE_L_PER_H*CO2_PER_L};
  }
  // Greedy staggering: for each overloaded hour in time order, move flexible active bookings to the nearest hour
  // (within +-maxShift minutes, steps of 60) where the recomputed expected demand stays within capacity everywhere it lands.
  // ponytail: greedy nearest-hour heuristic, not a proven minimum of moved minutes; exact min-cost flow if needed.
  function stagger(prof,start,bookings,cap,{hours=24,maxShift=120}={}){
    const plan=bookings.map(b=>({...b}));
    const moves=[];
    // Incremental demand: moving one booking only changes its own expected arrivals.
    const share=b=>bookedLoad([b],start,hours).mean;
    let d=forecast(prof,start,plan,hours).map(r=>r.mean);
    for(let k=0;k<hours;k++){
      if(d[k]<=cap+1e-9)continue;
      const candidates=plan.filter(b=>b.flexible&&b.status!=='cancelled'&&!b.moved&&Math.floor((b.slot+(b.delay||0)-start)/60)===k);
      for(const b of candidates){
        if(d[k]<=cap+1e-9)break;
        let done=false;
        for(const step of [60,-60,120,-120].filter(s=>Math.abs(s)<=maxShift)){
          const target=k+step/60;
          if(target<0||target>=hours)continue;
          const before=b.slot,old=share(b);b.slot+=step;
          const now=share(b),after=d.map((x,i)=>x-old[i]+now[i]);
          // Accept only if no hour other than the overloaded one becomes over capacity, and the overloaded hour improves.
          const ok=after.every((x,i)=>i===k||x<=cap+1e-9||x<=d[i]+1e-9)&&after[k]<d[k];
          if(ok){b.moved=true;moves.push({id:b.id,from:before,to:b.slot,minutes:Math.abs(step)});d=after;done=true;break;}
          b.slot=before;
        }
        if(!done)continue;
      }
    }
    return {plan,moves,movedMinutes:moves.reduce((a,m)=>a+m.minutes,0)};
  }
  // Bookings a usual day carries: the booked share of the profile over the horizon.
  function usualBooked(prof,start,hours=24,share=BOOKED_SHARE){
    let n=0;for(let k=0;k<hours;k++){const m=start+k*60;n+=prof.mean[weekday(m)][hourOf(m)];}
    return Math.round(share*n);
  }
  // Deterministic demo appointments: the usual booked share by hour, plus a part bunched in the morning peak
  // (hours 2-5 after the start), which is what the staggering removes.
  function demoBookings(start,count=48,seed=17,peak=0.25){
    let s=seed>>>0;const rnd=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
    const cum=[];let acc=0;for(let k=0;k<24;k++){acc+=HOURLY[hourOf(start+k*60)];cum.push(acc);}
    const list=[];
    for(let i=0;i<count;i++){
      const u=rnd()*acc;
      const hour=rnd()<peak?2+Math.floor(rnd()*4):cum.findIndex(c=>c>=u);
      list.push({id:'SEA-'+String(i+1).padStart(3,'0'),slot:start+hour*60+Math.floor(rnd()*3)*20,flexible:rnd()<.6,status:'active',delay:0});
    }
    return list.sort((a,b)=>a.slot-b.slot||a.id.localeCompare(b.id));
  }
  // Backtest on public proxy data, precomputed offline from barcelona.csv (Jan-Feb 2026 train, Mar 2026 test).
  const BACKTEST={source:'Port de Barcelona open data · BDPT access time per 20-minute slot · CC BY-SA 4.0',
    url:'https://opendata.portdebarcelona.cat/es/dataset/temps-dacces-terminal-barcelona-container-depot/resource/8a748de1-729a-4315-be74-df3156c27b25',
    train:'2026-01..2026-02',test:'2026-03',testSlots:492,meanMinutes:14.82,
    mae:{profile:5.85,naiveLast20:4.77,naiveLast3h:8.08,yesterday:6.87}};

  const api={MONTHLY,SOURCE,WEEKDAY,HOURLY,PUNCTUALITY,ACCESSES,IDLE_L_PER_H,CO2_PER_L,BACKTEST,
    parseTime,fmt,weekday,hourOf,parseCSV,hourlyCounts,demoSeries,profile,bookedLoad,forecast,capacity,lanesNeeded,queue,stagger,demoBookings,usualBooked,BOOKED_SHARE};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PortForecast=api;
})(globalThis);
