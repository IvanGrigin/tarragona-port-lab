'use strict';

(function (root) {
  class Heap {
    constructor() { this.items=[]; }
    push(item) {
      const a=this.items;
      let i=a.length;
      a.push(item);
      while (i) {
        const p=(i-1)>>1;
        if (!this.less(item,a[p])) break;
        a[i]=a[p]; i=p;
      }
      a[i]=item;
    }
    less(a,b){return a[0]<b[0]||(a[0]===b[0]&&(a[2]||0)<(b[2]||0));}
    peek() { return this.items[0]; }
    pop() {
      const a=this.items, min=a[0], last=a.pop();
      if (!a.length) return min;
      let i=0;
      for (;;) {
        let c=2*i+1;
        if (c>=a.length) break;
        if (c+1<a.length && this.less(a[c+1],a[c])) c++;
        if (!this.less(a[c],last)) break;
        a[i]=a[c]; i=c;
      }
      a[i]=last;
      return min;
    }
  }

  class Queue {
    constructor(){this.items=new Map();this.revision=0;this.ordered=[];this.stamp='';}
    get length(){return this.items.size;}
    push(v){if(!this.items.has(v.id)){this.items.set(v.id,v);this.revision++;}}
    remove(v){if(this.items.delete(v.id)) this.revision++;}
    invalidate(){this.revision++;}
    order(t,cmp){
      const stamp=`${this.revision}:${Math.floor(t/15)}`;
      if(this.stamp!==stamp){
        this.stamp=stamp;this.ordered=[...this.items.values()].filter(v=>!v.manualHold).sort(cmp);
      }
      return this.ordered;
    }
    slice(start,end){return this.ordered.slice(start,end);}
    [Symbol.iterator](){return this.items.values();}
  }

  const clock=t=>{
    const secs=Math.max(0,Math.floor(t))+8*3600;
    return [Math.floor(secs/3600),Math.floor(secs/60)%60,secs%60]
      .map(x=>String(x).padStart(2,'0')).join(':');
  };
  // Cargo classes (keys shared with the cabinet server). size = [height, length, width] in metres.
  // Terminals follow the official plan of concessions (Port Tarragona, May 2025): oils (Norel) and perishables (Fruport)
  // at Moll de Castella, agri-food bulk at Castella and Aragó-Navarra, PIF inspection at the border inspection post.
  const vehicles={
    standard:{cargo:'Contenidor o càrrega general', body:'Portacontenidors o lona', priority:40, mass:34, size:[4,16.5,2.55], seconds:300, terminals:['central','navarra']},
    grain:{cargo:'Cereal a granel', body:'Bolquet', priority:45, mass:39, size:[3.8,15.2,2.55], seconds:380, terminals:['central','navarra']},
    meal:{cargo:'Farina de soja i oleaginoses', body:'Bolquet', priority:45, mass:38, size:[3.8,15.2,2.55], seconds:400, terminals:['central','navarra']},
    oil:{cargo:'Oli vegetal', body:'Cisterna', priority:50, mass:38, size:[3.9,16.5,2.55], seconds:520, terminals:['central']},
    chilled:{cargo:'Fruita i peribles', body:'Frigorífic', priority:60, mass:36, size:[4,16.5,2.6], seconds:260, terminals:['central']},
    inspection:{cargo:'Càrrega pendent d’inspecció PIF', body:'Portacontenidors', priority:50, mass:32, size:[3.9,15.4,2.5], seconds:430, terminals:['west']},
    urgent:{cargo:'Recanvis d’operació urgents', body:'Furgoneta o rígid', priority:90, mass:20, size:[3.5,12,2.45], seconds:220, terminals:['central','navarra']}
  };
  // Default demand mix of an agri-food port, repeated by truck number.
  const MIX=['grain','standard','meal','grain','chilled','oil','standard','inspection'];
  const phases = new Set(['scheduled','staged','driving','queued','servicing','hold','blocked','done','cancelled']);
  const standardEvents=[
    [900,'ship',780],[1200,'forecast',[{at:2400,wind:23,gust:31,visibility:8000},{at:4500,wind:17,gust:23,visibility:10000}]],
    [1500,'closure',null],[1800,'surge',10],
    [2400,'weather',{wind:23,gust:31,visibility:8000}],[2700,'crane',true],[3600,'urgent',1],
    [4500,'wind',17],[4800,'crane',false]
  ];
  const defaultPriorities=Object.fromEntries(Object.entries(vehicles).map(([kind,v])=>[kind,v.priority]));
  const defaultCosts={distance:1.10,waiting:36,delay:64,change:18};
  // Fuel and emissions estimate. Coefficients are assumptions for a 40 t articulated truck.
  const FUEL={perKm:.32,perKmTonne:.012,idlePerHour:2.5,co2PerLitre:2.68};
  const RISK={travel:.15,wait:.35,service:.20};
  const fuelLitres=(v,metres,waitSeconds)=>metres/1000*(FUEL.perKm+FUEL.perKmTonne*Math.max(0,v.spec.mass-20))+waitSeconds/3600*FUEL.idlePerHour;
  // A vehicle is a priority vehicle when its current priority is at least 80, whatever its cargo class.
  const PRIORITY=80;
  const priorityLate=(v,t)=>v.phase!=='cancelled'&&v.priority>=PRIORITY&&(v.finished??t)>v.due;
  // Alert levels. Thresholds are scenario assumptions, not port regulations.
  const RESTART=600, GUST_FACTOR=1.35, VISIBILITY_LIMIT=200;
  const LEVELS=['green','yellow','orange','red','recovery'];
  const LEVEL_NAMES={green:'verd',yellow:'groc',orange:'taronja',red:'vermell',recovery:'recuperació'};
  const validWeather=w=>!!w&&Number.isFinite(w.wind)&&w.wind>=0&&w.wind<=180&&Number.isFinite(w.gust)&&
    w.gust>=w.wind&&w.gust<=250&&Number.isFinite(w.visibility)&&w.visibility>=10&&w.visibility<=50000;
  function validEvent(kind,value,map){
    switch(kind){
      case 'wind': return Number.isFinite(value)&&value>=0&&value<=180;
      case 'weather': return validWeather(value);
      case 'reserve': return Number.isInteger(value)&&value>0&&value<=500;
      case 'forecast': return Array.isArray(value)&&value.length>=1&&value.length<=48&&
        value.every(p=>Number.isInteger(p?.at)&&p.at>=0&&p.at<=86400&&validWeather(p));
      case 'crane': return typeof value==='boolean';
      case 'ship': return Number.isInteger(value)&&value>=0&&value<=86400;
      case 'urgent': return value===1;
      case 'surge': return Number.isInteger(value)&&value>0&&value<=500;
      case 'closure': return typeof value==='number'?Number.isInteger(value)&&!!map.ways[value]:
        !!value&&Number.isInteger(value.way)&&!!map.ways[value.way]&&Number.isInteger(value.duration)&&
        value.duration>0&&value.duration<=86400&&(value.reopen===undefined||typeof value.reopen==='boolean');
      case 'arrival': return !!value&&Object.hasOwn(vehicles,value.kind)&&vehicles[value.kind].terminals.includes(value.terminal)&&map.terminals.some(t=>t[0]===value.terminal)&&
        Number.isInteger(value.origin)&&!!map.origins[value.origin]&&Number.isInteger(value.deadline)&&
        value.deadline>=0&&value.deadline<=86400;
      default:return false;
    }
  }
  function validateScenario(input,map){
    const {seed=723,quantity=100,seconds=7200,stress=quantity>=10000}=input;
    const script=input.script??standardEvents.filter(e=>e[0]<=seconds).map(([t,k,v])=>[t,k,k==='closure'?map.incidentWay:v]);
    if(!Number.isInteger(seed)||seed<0||seed>4294967295||!Number.isInteger(quantity)||quantity<1||quantity>10000||
      !Number.isInteger(seconds)||seconds<1||seconds>28800||typeof stress!=='boolean'||!Array.isArray(script)||script.length>300||
      !script.every(r=>Array.isArray(r)&&r.length===3&&Number.isInteger(r[0])&&r[0]>=1&&r[0]<=seconds&&validEvent(r[1],r[2],map))){
      throw new RangeError('Invalid scenario settings or event');
    }
    const accreditation={occasional:0,pre:0,...input.accreditation};
    if(!['occasional','pre'].every(k=>Number.isFinite(accreditation[k])&&accreditation[k]>=0&&accreditation[k]<=1)||
      Object.keys(accreditation).some(k=>!['occasional','pre'].includes(k)))throw new RangeError('Invalid accreditation shares');
    const priorities={...defaultPriorities,...input.priorities};
    const costs={...defaultCosts,...input.costs};
    for(const [k,v] of Object.entries(priorities)){
      if(!Object.hasOwn(defaultPriorities,k)||!Number.isInteger(v)||v<0||v>100)throw new RangeError('Invalid priority');
    }
    for(const [k,v] of Object.entries(costs)){
      if(!Object.hasOwn(defaultCosts,k)||!Number.isFinite(v)||v<0||v>10000)throw new RangeError('Invalid cost');
    }
    return {seed,quantity,seconds,stress,priorities,costs,accreditation,script:structuredClone(script).sort((a,b)=>a[0]-b[0])};
  }

  // Access classes at the entry lane (assumed times, no measured gate data):
  // card holder 47 s, occasional driver without pre-accreditation 47 + 480 s, pre-accredited digital pass with plate recognition 20 s.
  // An occasional driver stops briefly at the lane (47 + 60 s) and is sent to the accreditation centre D (420 s, capacity 2).
  const ACCESS={card:47,none:47+60,pre:20},ACCREDIT_SECONDS=420;
  function unit(seed,seq,salt){
    let h=(Math.imul(seed^0x9e3779b9,2654435761)+Math.imul(seq+1,40503)+salt*97)>>>0;
    h=Math.imul(h^(h>>>16),2246822507)>>>0;h=Math.imul(h^(h>>>13),3266489909)>>>0;
    return ((h^(h>>>16))>>>0)/4294967296;
  }
  const stages = {gate:'Control d’entrada',accred:'Centre d’acreditació (D)',weigh:'Bàscula',yard:'Operació al moll',out:'Control de sortida'};

  class Shift {
    constructor(map,{mode='manual',seed=723,script=true,seconds=7200,quantity=100,stress=false,scenario,actions=[]}={}) {
      this.scenario=validateScenario(scenario??{seed,quantity,seconds,stress,script:script?undefined:[]},map);
      ({seed,quantity,seconds,stress}=this.scenario);
      this.actions=[];this.replayActions=structuredClone(actions);this.actionCursor=0;
      this.decisions=[];this.revision=0;this.closedMode=mode;
      this.map=map; this.mode=mode; this.t=0; this.horizon=seconds; this.seed=seed;
      this.stress=stress;this.vehicles=[];this.fleet=new Map();this.radio=new Heap();this.messages=[];
      this.pending=new Map();this.lastMessage=new Map();this.conversations=new Map();this.events=[];
      this.staging=map.origins.map(()=>[]);this.stagingCursor=map.origins.map(()=>0);this.staged=0;
      this.trees=new Map();this.edgeTail=new Map();this.edgeReverse=new Int32Array(map.edges.length).fill(-1);
      this.sequence=0;this.nextSeq=0; this.closed=new Map(); this.edgeUsers=new Map(); this.cache=new Map();
      this.pin=new Map(map.terminals.map(t=>[t[0],t]));
      this.weather={wind:16,gust:16,visibility:10000};this.forecasts=[];this.vesselUntil=0; this.craneOff=false; this.maxQueue=0; this.cpuMs=0;
      this.resources=[
        {id:'gate',label:'Eix · entrada',node:map.gates.entry,capacity:2},
        ...(map.accred==null?[]:[{id:'accred',label:'Centre d’acreditació (D)',node:map.accred,capacity:2}]),
        {id:'weigh',label:'Control documental + bàscula',node:map.gates.entry,capacity:2},
        ...map.terminals.map(([id,label,node,wind,capacity])=>({id,label,node,wind,capacity})),
        {id:'out',label:'Eix · sortida',node:map.gates.exit,capacity:2}
      ].map(r=>({...r,active:[],queue:new Queue(),history:[],busy:0,loss:0,alert:null,wasRed:false,recoverUntil:null}));
      this.updateAlerts();
      this.byResource=new Map(this.resources.map(r=>[r.id,r]));
      this.graph=Array.from({length:map.nodes.length},()=>[]);
      this.incoming=Array.from({length:map.nodes.length},()=>[]);
      const directed=new Map();
      map.edges.forEach((v,i)=>{
        this.graph[v[0]].push(i);this.incoming[v[1]].push(i);
        directed.set(`${v[0]}:${v[1]}:${v[2]}`,i);
      });
      map.edges.forEach((v,i)=>{this.edgeReverse[i]=directed.get(`${v[1]}:${v[0]}:${v[2]}`)??-1;});
      this.turns=new Map();
      for (const [node,from,to,kind] of map.restrictions) {
        const key=node*map.ways.length+from;
        if (!this.turns.has(key)) this.turns.set(key,[]);
        this.turns.get(key).push([to,kind]);
      }
      this.script=structuredClone(this.scenario.script);
      this.event('shift', 'Comença el torn', mode);
      for(let i=0;i<quantity;i++){
        const origin=i%map.origins.length;
        const v=this.add({at:stress?0:i<6?i*6:Math.floor(i*58+this.random()*25),origin,quiet:true});
        if(stress){v.phase='staged';v.inStaging=true;this.staging[origin].push(v);this.staged++;}
      }
      if(stress){this.preload();this.event('shift','Prova de càrrega',`${quantity} · ${this.preloaded} · vehicles preposicionats`);}
      this.replayTick();
    }

    get wind(){return this.weather.wind;}
    alertRatio(r,w=this.weather){
      if(r.wind)return Math.max(w.wind/r.wind,w.gust/(GUST_FACTOR*r.wind));
      if(['gate','weigh','out'].includes(r.id))return VISIBILITY_LIMIT/Math.max(1,w.visibility);
      return 0;
    }
    levelOf(ratio){return ratio>=1?'red':ratio>=.9?'orange':ratio>=.8?'yellow':'green';}
    updateAlerts(){
      for(const r of this.resources){
        let level=this.levelOf(this.alertRatio(r));
        if(level==='red'){r.wasRed=true;r.recoverUntil=null;}
        else if(r.wasRed){r.wasRed=false;r.recoverUntil=this.t+RESTART;}
        if(r.recoverUntil!==null){if(this.t<r.recoverUntil)level='recovery';else r.recoverUntil=null;}
        if(level!==r.alert){
          if(r.alert)this.event('weather','Nivell d’alerta',`${r.label} · ${LEVEL_NAMES[level]}`);
          r.alert=level;
        }
      }
    }
    forecastAt(time){
      let w=this.weather;
      for(const p of this.forecasts)if(p.at>this.t&&p.at<=time)w=p;
      return w;
    }
    // Piecewise-constant service positions of r from now on, from current state and announced forecasts only.
    capacityTimeline(r,vessel=true){
      const points=[{at:this.t,...this.weather},...this.forecasts.filter(p=>p.at>this.t)];
      const cap=this.resourceCap(r),out=[];
      let red=r.alert==='red',recoverUntil=r.alert==='recovery'?r.recoverUntil:null;
      const push=(a,b,rate)=>{if(b>a)out.push([a,b,rate]);};
      for(let i=0;i<points.length;i++){
        const start=points[i].at,end=points[i+1]?.at??Infinity,level=this.levelOf(this.alertRatio(r,points[i]));
        if(level==='red'){push(start,end,0);red=true;recoverUntil=null;continue;}
        if(red){recoverUntil=start+RESTART;red=false;}
        const rate=level==='orange'?Math.ceil(cap/2):cap;
        if(recoverUntil!==null&&recoverUntil>start){push(start,Math.min(end,recoverUntil),0);push(recoverUntil,end,rate);}
        else push(start,end,rate);
      }
      if(vessel&&r.id==='navarra'&&this.vesselUntil>this.t)
        return out.flatMap(([a,b,rate])=>b<=this.vesselUntil?[[a,b,0]]:a>=this.vesselUntil?[[a,b,rate]]:[[a,this.vesselUntil,0],[this.vesselUntil,b,rate]]);
      return out;
    }
    // Earliest time >= time at which r has a free service position.
    availableFrom(r,time,vessel=false){
      for(const [a,b,rate] of this.capacityTimeline(r,vessel))if(rate>0&&b>time)return Math.max(a,time);
      return Infinity;
    }
    // Time at which work (service-seconds) queued from `from` is cleared, integrating capacity over the timeline.
    drainTime(r,work,from=this.t){
      let left=work;
      if(left<=0)return from;
      for(const [a,b,rate] of this.capacityTimeline(r)){
        if(b<=from||!rate)continue;
        const begin=Math.max(a,from);
        if(begin+left/rate<=b)return begin+left/rate;
        left-=(b-begin)*rate;
      }
      return Infinity;
    }
    alertAt(r,time){
      if(time<=this.t)return r.alert;
      const level=this.levelOf(this.alertRatio(r,this.forecastAt(time)));
      if(level==='red')return 'red';
      return this.availableFrom(r,time)>time?'recovery':level;
    }
    random() {
      this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;
      return this.seed/4294967296;
    }
    event(type,title,detail='',vehicle='') {
      this.events.push({id:++this.sequence,t:this.t,type,title,detail,vehicle});
    }
    add({at=this.t,kind,terminal,due,origin,quiet=false}={}) {
      const seq=this.nextSeq++;
      const type=kind||MIX[seq%MIX.length];
      const spec=vehicles[type];
      const start=this.map.origins[origin??seq%this.map.origins.length][1];
      const target=terminal||spec.terminals[seq%spec.terminals.length];
      const share=this.scenario.accreditation,pre=unit(this.scenario.seed,seq,1)<share.pre;
      const access=pre?'pre':unit(this.scenario.seed,seq,2)<share.occasional?'none':'card';
      const v={id:`TG-${String(seq+1).padStart(3,'0')}`,kind:type,spec,priority:this.scenario.priorities[type],terminal:target,redirects:0,access,gateWait:null,
        start,node:start,at,due:due??at+(type==='urgent'?1150:1800+seq%5*60),phase:'scheduled',stage:'gate',
        goal:this.map.gates.entry,route:[],edge:null,entryWay:null,previousNode:null,
        progress:0,dist:0,wait:0,drive:0,service:0,planned:null,note:'',manualHold:false,
        blockedLog:false,retask:null,finished:null,delay:0,permit:false,updates:[]};
      this.vehicles.push(v);this.fleet.set(v.id,v);
      if(!quiet) this.event('job','Nova ordre de transport',`${spec.cargo} · ${target}`,v.id);
      return v;
    }
    external(kind,value){
      if(kind==='closure'){
        const v=typeof value==='number'?{way:value,duration:900}:value;
        value={...v,reopen:this.closed.has(v.way)};
      }
      if(!validEvent(kind,value,this.map))throw new RangeError('Invalid event');
      this.actions.push({t:this.t,type:'external',kind,value:structuredClone(value)});
      this.apply(kind,value);
    }
    operator(id,order,options={}){
      const message=this.send(id,order,options);
      if(message)this.actions.push({t:this.t,type:'radio',id,order:structuredClone(order),options:{...options}});
      return message;
    }
    operatorReplan(latency){
      this.actions.push({t:this.t,type:'batch',latency});
      this.batchReplan('Ordre del despatx',latency);
    }
    replayTick(){
      while(this.replayActions[this.actionCursor]?.t===this.t){
        const action=this.replayActions[this.actionCursor++];
        if(action.type==='external')this.apply(action.kind,action.value);
        if(action.type==='radio')this.send(action.id,action.order,action.options);
        if(action.type==='batch')this.batchReplan('Ordre del despatx',action.latency);
      }
    }
    recording(){
      return {scenario:structuredClone(this.scenario),actions:structuredClone(this.actions),mode:this.mode,cutoff:this.t};
    }
    stopIntake(){
      // Overtime clearance: no new demand or new incidents, but weather keeps evolving and equipment repairs still finish.
      this.script=this.script.filter(([,kind,value])=>['wind','weather','forecast'].includes(kind)||(kind==='crane'&&value===false));
      this.vehicles=this.vehicles.filter(v=>v.at<=this.t);
      this.horizon=this.t+14400;
    }
    apply(kind,value) {
      if(kind==='closure') {
        const id=typeof value==='object'?value.way:value;
        if(!this.map.ways[id]) return;
        const reopen=typeof value==='object'?value.reopen:false;
        if(reopen || (typeof value!=='object'&&this.closed.has(id))) this.closed.delete(id);
        else this.closed.set(id,this.t+(typeof value==='object'?value.duration:900));
        this.cache.clear();this.trees.clear();
        this.event('road',this.closed.has(id)?'Via tancada':'Via oberta',`${this.map.ways[id][1]} · OSM ${this.map.ways[id][0]}`);
        if(this.mode==='joint'&&this.closed.has(id)){
          for(const v of this.vehicles){
            if(v.phase!=='driving'||this.pending.has(v.id+':reroute'))continue;
            if(v.route.slice(v.routeCursor||0).some(edge=>this.map.edges[edge][2]===id)){
              this.send(v.id,{action:'reroute',note:'Canvi de xarxa'},{source:'Coordinació'});
            }
          }
        }
      }
      if(kind==='wind'){
        this.weather={...this.weather,wind:Number(value),gust:Number(value)};
        this.event('weather','Actualització de vent',`${value} km/h · entrada d’escenari`);
        this.updateAlerts();
      }
      if(kind==='weather'){
        this.weather={wind:value.wind,gust:value.gust,visibility:value.visibility};
        this.event('weather','Actualització meteorològica',`${value.wind}/${value.gust} km/h · ${(value.visibility/1000).toFixed(1)} km`);
        this.updateAlerts();
      }
      if(kind==='forecast'){
        const points=value.map(p=>({at:p.at,wind:p.wind,gust:p.gust,visibility:p.visibility}));
        const times=new Set(points.map(p=>p.at));
        this.forecasts=[...this.forecasts.filter(p=>!times.has(p.at)&&p.at>this.t),...points].sort((a,b)=>a.at-b.at);
        this.event('weather','Previsió anunciada',`${clock(points[0].at)}–${clock(points.at(-1).at)} · ${Math.max(...points.map(p=>p.gust))} km/h`);
      }
      if(kind==='crane'){
        this.craneOff=Boolean(value);
        this.event('resource',value?'Grua central fora de servei':'Grua central restablerta','Moll central · recurs simulat');
      }
      if(kind==='ship'){
        this.vesselUntil=this.t+Number(value);
        this.event('resource','Vaixell endarrerit',`Recepció a Navarra a les ${clock(this.vesselUntil)}`);
      }
      if(kind==='reserve') this.nextSeq+=value;
      if(kind==='surge') for(let i=0;i<value;i++) this.add({at:this.t+i*13,quiet:i!==0});
      if(kind==='urgent') this.add({kind:'urgent',terminal:'central'});
      if(kind==='arrival') this.add({...value,due:this.t+value.deadline});
    }
    send(id,order,{latency=12,readback=5,source='Web'}={}) {
      const vehicle=this.fleet.get(id);
      if(!vehicle||['cancelled','done'].includes(vehicle.phase)) return null;
      const actions=new Set(['priority','redirect','reroute','hold','resume','cancel','message']);
      if(!actions.has(order.action)) return null;
      if(order.action==='redirect'&&!this.compatible(vehicle,order.terminal)) return null;
      if(order.action==='priority'&&(!Number.isInteger(order.priority)||order.priority<0||order.priority>100)) return null;
      const sent=this.t,received=sent+Math.max(1,Math.round(Number(latency)||1));
      const m={id:`C-${this.messages.length+1}`,vehicle:id,order,sent,received,
        ackDelay:Math.max(1,Math.round(Number(readback)||1)),source,state:'pending'};
      this.messages.push(m);
      this.lastMessage.set(id,m);
      m.serial=this.messages.length;
      this.radio.push([received,m,m.serial]);
      if(!this.conversations.has(id))this.conversations.set(id,[]);
      this.conversations.get(id).push(m);
      const key=id+':'+order.action;
      this.pending.set(key,(this.pending.get(key)||0)+1);
      this.event('radio','Missatge enviat',`${m.id} · ${source} · ${order.action} · recepció ${clock(received)}`,id);
      return m;
    }
    batchReplan(reason,latency=12) {
      for(const v of this.vehicles) {
        if(['driving','blocked'].includes(v.phase)&&!this.pending.has(v.id+':reroute')) {
          this.send(v.id,{action:'reroute',note:reason},{latency,source:'Dispatch'});
        }
      }
    }
    handleRadio() {
      while(this.radio.peek()?.[0]<=this.t) {
        const [,m]=this.radio.pop();
        if(m.state==='applied'||m.state==='rejected'){
          m.state=m.state==='applied'?'acknowledged':'declined';
          this.event('radio','Confirmació rebuda',`${m.id} · ${m.state}`,m.vehicle);
          continue;
        }
        const v=this.fleet.get(m.vehicle);
        const key=m.vehicle+':'+m.order.action;
        if(this.pending.get(key)>1) this.pending.set(key,this.pending.get(key)-1);
        else this.pending.delete(key);
        m.state='applied';
        const {action,terminal,priority,note}=m.order;
        const active=v&&phases.has(v.phase)&&!['done','cancelled'].includes(v.phase);
        if(!active || (['redirect','cancel'].includes(action)&&v.phase==='servicing')) m.state='rejected';
        else {
          if(note) v.note=String(note).slice(0,160);
          if(action==='priority') v.priority=priority;
          if(action==='hold') v.manualHold=true;
          if(v.phase==='queued'&&['priority','hold','resume'].includes(action)){
            this.byResource.get(v.stage==='yard'?v.terminal:v.stage).queue.invalidate();
          }
          if(action==='resume') {
            v.manualHold=false;
            if(v.phase==='hold') this.routeTo(v,v.goal);
          }
          if(action==='cancel') {
            if(v.edge!==null) v.retask='cancel';
            else this.cancel(v);
          }
          if(action==='redirect'&&v.stage!=='out'&&this.compatible(v,terminal)&&v.terminal!==terminal) {
            const previous=v.terminal;
            v.terminal=terminal;v.redirects++;
            if(m.order.decision)this.decisions.push({...structuredClone(m.order.decision),vehicle:v.id,appliedAt:this.t,source:m.source});
            if(v.stage==='yard') {
              this.byResource.get(previous).queue.remove(v);
              v.goal=this.pin.get(terminal)[2];
              v.route=[];
              if(v.edge===null) this.routeTo(v,v.goal);
            }
          } else if(action==='redirect') m.state='rejected';
          if(action==='reroute'){
            v.route=[];
            if(v.edge===null&&['driving','blocked'].includes(v.phase)) this.routeTo(v,v.goal);
          }
          if(action==='hold'&&v.edge===null&&['driving','blocked'].includes(v.phase)) v.phase='hold';
        }
        m.ackAt=this.t+m.ackDelay;
        this.event('radio','Missatge rebut',`${m.id} · ${m.state}${note?' · '+String(note).slice(0,160):''}`,m.vehicle);
        this.radio.push([m.ackAt,m,m.serial]);
      }
    }

    canUse(edge,v){
      if(edge[5]&&!v.permit) return false;
      const [height,mass,len,width]=edge[7];
      const [vh,vl,vw]=v.spec.size;
      return (!height||vh<=height)&&(!mass||v.spec.mass<=mass)&&(!len||vl<=len)&&(!width||vw<=width);
    }
    routeTo(v,goal){
      if(v.manualHold){v.phase='hold';return;}
      if(v.node===goal){v.route=[];this.arrive(v);return;}
      const startTime=typeof performance==='undefined'?0:performance.now();
      const seq=Math.floor(this.t/20);
      const key=[seq,v.node,goal,v.entryWay,v.previousNode,v.kind,+v.permit,this.mode].join(':');
      if(!this.cache.has(key)) {
        if(this.cache.size>=1200) this.cache.delete(this.cache.keys().next().value);
        this.cache.set(key,this.stress||!this.closed.size?this.sharedShortest(v,goal):this.shortest(v,goal));
      }
      const result=this.cache.get(key);
      this.cpuMs+=(typeof performance==='undefined'?0:performance.now())-startTime;
      v.route=result||[];v.routeCursor=0;
      v.pathTime=this.t;
      if(result&&result.length){
        if(v.blockedLog) this.event('road','Ruta recuperada','Sortida de l’espera a la cruïlla',v.id);
        v.phase='driving';v.blockedLog=false;
      } else {
        v.phase='blocked';
        if(!v.blockedLog) this.event('road','Cap ruta disponible','El vehicle espera abans del tram',v.id);
        v.blockedLog=true;
      }
    }
    allowsTurn(node,inbound,back,e){
      if(inbound==null) return true;
      const rules=this.turns.get(node*this.map.ways.length+inbound)||[];
      return !rules.some(([way,kind])=>kind.startsWith('only_')?e[2]!==way:
        e[2]===way&&(kind!=='no_u_turn'||e[1]===back));
    }
    sharedShortest(v,goal){
      const revision=Math.floor(this.t/20);
      if(this.treeRevision!==revision){this.treeRevision=revision;this.trees.clear();}
      const key=[goal,v.kind,+v.permit].join(':');
      if(!this.trees.has(key)){
        const edges=this.map.edges, size=edges.length;
        const dist=new Float64Array(size).fill(Infinity);
        const next=new Int32Array(size).fill(-1);
        const cost=new Float64Array(size);
        for(let i=0;i<size;i++){
          const e=edges[i],use=this.edgeUsers.get(i)?.size||0;
          cost[i]=!this.canUse(e,v)||(this.closed.get(e[2])||0)>this.t?Infinity:
            e[3]/(Math.min(e[4],this.mode==='baseline'?45:55)/3.6)*
            (this.mode==='joint'?1+.7*(use/this.capacity(e))**2:1)+
            (this.mode==='joint'&&this.scenario.costs.waiting>0?
              Math.min(.25,3.6*this.scenario.costs.distance/this.scenario.costs.waiting)*e[3]:0);
        }
        const q=new Heap();
        for(const i of this.incoming[goal]){
          if(!Number.isFinite(cost[i])) continue;
          dist[i]=0;q.push([0,i]);
        }
        while(q.items.length){
          const [current,i]=q.pop();
          if(current!==dist[i]) continue;
          const e=edges[i];
          for(const j of this.incoming[e[0]]){
            const parent=edges[j];
            if(!Number.isFinite(cost[j])||!this.allowsTurn(e[0],parent[2],parent[0],e))continue;
            const candidate=current+cost[i]+(e[1]===parent[0]?12:0);
            if(candidate<dist[j]){
              dist[j]=candidate;next[j]=i;q.push([candidate,j]);
            }
          }
        }
        this.trees.set(key,{dist,next,cost});
      }
      const {dist,next,cost}=this.trees.get(key);
      let best=-1,value=Infinity;
      for(const i of this.graph[v.node]){
        const e=this.map.edges[i];
        if(!this.allowsTurn(v.node,v.entryWay,v.previousNode,e))continue;
        const total=cost[i]+dist[i]+(e[1]===v.previousNode?12:0);
        if(total<value){value=total;best=i;}
      }
      if(best<0)return null;
      const path=[];
      for(let i=best;i>=0;i=next[i])path.push(i);
      return path;
    }
    shortest(v,goal){
      const size=this.map.edges.length;
      const dist=new Float64Array(size+1).fill(Infinity);
      const prev=new Int32Array(size+1).fill(-1);
      const q=new Heap();
      dist[size]=0;q.push([0,size]);
      while(q.items.length){
        const [elapsed,idx]=q.pop();
        if(elapsed!==dist[idx]) continue;
        const before=idx===size?null:this.map.edges[idx];
        const node=before?before[1]:v.node;
        if(node===goal){
          const path=[];
          for(let i=idx;i!==size;i=prev[i]) path.push(i);
          return path.reverse();
        }
        const inbound=before?before[2]:v.entryWay;
        const back=before?before[0]:v.previousNode;
        const rules=inbound==null?[]:this.turns.get(node*this.map.ways.length+inbound)||[];
        for(const candidate of this.graph[node]){
          const e=this.map.edges[candidate];
          if(!this.canUse(e,v)) continue;
          if(rules.some(([way,kind])=>kind.startsWith('only_')?e[2]!==way:
            e[2]===way&&(kind!=='no_u_turn'||e[1]===back))) continue;
          const until=this.closed.get(e[2])||0;
          if(this.mode!=='joint'&&until>this.t) continue;
          const wait=this.mode==='joint'?Math.max(0,until-this.t-elapsed):0;
          const speed=Math.min(e[4],this.mode==='baseline'?45:55)/3.6;
          const occupancy=this.edgeUsers.get(candidate)?.size||0;
          const load=occupancy/this.capacity(e);
          const congestion=this.mode==='joint'?1+0.7*load*load:1;
          const cost=elapsed+wait+e[3]/speed*congestion+(e[1]===back?12:0);
          if(cost<dist[candidate]){
            dist[candidate]=cost;prev[candidate]=idx;q.push([cost,candidate]);
          }
        }
      }
      return null;
    }
    capacity(e){return Math.max(1, Math.floor(e[3]/19))*Math.max(1,Math.min(e[6],2));}

    changeStage(v,stage,goal){
      v.stage=stage;v.goal=goal;v.route=[];
      this.routeTo(v,goal);
      if(stage==='yard'&&this.mode==='joint'&&v.priority>=PRIORITY)this.urgentDispatch=true;
    }
    arrive(v){
      const resource=this.byResource.get(v.stage==='yard'?v.terminal:v.stage);
      if(!resource) return;
      v.phase='queued';v.queuedAt=this.t;v.planned=null;
      resource.queue.push(v);
      this.event('queue','Entrada a la cua',resource.label,v.id);
    }
    cancel(v){
      if(v.inStaging){this.staged--;v.inStaging=false;}
      for(const r of this.resources) r.queue.remove(v);
      v.phase='cancelled';v.route=[];v.retask=null;
      this.event('job','Ordre cancel·lada','Vehicle retirat de la simulació',v.id);
    }
    resourceCap(r){
      if(r.id==='central'&&this.craneOff) return Math.max(0,r.capacity-1);
      return r.capacity;
    }
    capacityAt(r){
      if(r.id==='navarra'&&this.t<this.vesselUntil) return 0;
      if(r.alert==='red'||r.alert==='recovery') return 0;
      const cap=this.resourceCap(r);
      return r.alert==='orange'?Math.ceil(cap/2):cap;
    }
    duration(v,r){
      if(r.id==='gate') return ACCESS[v.access||'card']+(v.kind==='inspection'?48:0);
      if(r.id==='accred') return ACCREDIT_SECONDS;
      if(r.id==='weigh') return v.kind==='inspection'?180:63;
      if(r.id==='out') return 42;
      return v.spec.seconds;
    }
    queueOrder(a,b){
      if(this.mode==='baseline') return a.queuedAt-b.queuedAt||a.id.localeCompare(b.id);
      if(this.mode==='independent') return b.priority-a.priority||a.queuedAt-b.queuedAt;
      if(this.mode==='joint'&&(a.priority>=PRIORITY)!==(b.priority>=PRIORITY))
        return a.priority>=PRIORITY?-1:1;
      if(this.mode==='joint'&&a.stage==='yard'&&b.stage==='yard'){
        // Within each priority band, give long waits precedence after one hour.
        if(this.t-Math.min(a.queuedAt,b.queuedAt)>=3600)return a.queuedAt-b.queuedAt;
        // Weighted shortest processing time with one extra point per 30 s of waiting.
        const rank=v=>(100+v.priority+(this.t-v.queuedAt)/30)/v.spec.seconds;
        return rank(b)-rank(a)||a.queuedAt-b.queuedAt;
      }
      const score=v=>v.priority+(this.t-v.queuedAt)/55+Math.max(0,720-(v.due-this.t))/45;
      return score(b)-score(a)||a.queuedAt-b.queuedAt;
    }
    serve(r){
      const cap=this.capacityAt(r);
      r.loss+=r.capacity-cap;
      r.active.slice(cap).forEach(item=>item.v.wait++);
      for(let i=0;i<Math.min(cap,r.active.length);i++){
        const item=r.active[i];
        item.remaining--;item.v.service++;
        r.busy++;
      }
      const finished=r.active.filter(x=>x.remaining<=0);
      r.active=r.active.filter(x=>x.remaining>0);
      for(const item of finished){
        const v=item.v;
        item.record.end=this.t;
        this.event('service','Operació completada',r.label,v.id);
        if(v.stage==='gate'){v.permit=true;if(this.needsCentre(v))this.changeStage(v,'accred',this.map.accred);else this.changeStage(v,'weigh',r.node);}
        else if(v.stage==='accred') this.changeStage(v,'weigh',this.map.gates.entry);
        else if(v.stage==='weigh') this.changeStage(v,'yard',this.pin.get(v.terminal)[2]);
        else if(v.stage==='yard') this.changeStage(v,'out',this.map.gates.exit);
        else {
          v.phase='done';v.finished=this.t;v.delay=Math.max(0,this.t-v.due);
          this.event('job','Transport completat',`${Math.round(v.dist)} m · ${Math.round(v.wait/60)} min d’espera`,v.id);
        }
      }
      while(r.active.length<cap){
        const v=r.queue.order(this.t,(a,b)=>this.queueOrder(a,b))[0];
        if(!v) break;
        r.queue.remove(v);
        if(r.id==='gate'&&v.gateWait===null)v.gateWait=this.t-v.queuedAt;
        if(r.id==='accred')v.centreWait=this.t-v.queuedAt;
        v.phase='servicing';
        const duration=this.duration(v,r);
        const record={v:v.id,from:this.t,estimate:this.t+duration,end:null};
        r.active.push({v,remaining:duration,record});
        r.history.push(record);
        this.event('service','Operació iniciada',r.label,v.id);
      }
      if(this.t%5!==0) return;
      const order=r.queue.order(this.t,(a,b)=>this.queueOrder(a,b)).slice(0,40);
      let free=Array.from({length:cap},(_,i)=>this.t+(r.active[i]?.remaining||0));
      for(const v of order){
        if(!free.length||v.manualHold){v.planned=null;continue;}
        free.sort((a,b)=>a-b);
        v.planned=[free[0],free[0]+this.duration(v,r)];
        free[0]=v.planned[1];
      }
    }
    movement(v){
      let remaining=1;
      for(let k=0;k<8&&remaining>.0001;k++){
        if(v.edge===null){
          if(v.retask==='cancel'){this.cancel(v);return;}
          if(v.manualHold){v.phase='hold';return;}
          if(v.node===v.goal){this.arrive(v);return;}
          if((v.routeCursor||0)>=v.route.length) this.routeTo(v,v.goal);
          if(v.phase!=='driving') return;
          const next=v.route[v.routeCursor||0];
          const e=this.map.edges[next];
          if((this.closed.get(e[2])||0)>this.t){
            if(this.mode==='joint'){v.wait+=remaining;return;}
            v.route=[];this.routeTo(v,v.goal);v.wait+=remaining;return;
          }
          if(!this.edgeUsers.has(next)) this.edgeUsers.set(next,new Set());
          const users=this.edgeUsers.get(next);
          const tail=this.edgeTail.get(next);
          if(users.size>=this.capacity(e)||(tail&&tail.edge===next&&tail.progress<Math.min(15,e[3]))) {v.wait+=remaining;return;}
          if(e[6]===1&&e[3]>15){
            const reverse=this.edgeReverse[next];
            if(reverse>=0&&this.edgeUsers.get(reverse)?.size){v.wait+=remaining;return;}
          }
          v.routeCursor=(v.routeCursor||0)+1;v.edge=next;v.progress=0;v.leader=tail?.edge===next?tail:null;
          users.add(v);this.edgeTail.set(next,v);
        }
        const e=this.map.edges[v.edge],users=this.edgeUsers.get(v.edge);
        const sight=this.weather.visibility<300?.5:this.weather.visibility<1000?.8:1;
      const speed=sight*Math.min(e[4],55)/3.6/(1+.35*((users.size-1)/this.capacity(e))**2);
        let advance=Math.min(e[3]-v.progress,speed*remaining);
        const leader=v.leader;
        if(leader?.edge===v.edge) advance=Math.min(advance,Math.max(0,leader.progress-v.progress-12));
        if(advance<.0001){v.wait+=remaining;return;}
        v.progress+=advance;v.dist+=advance;v.drive+=advance/speed;
        remaining-=advance/speed;
        if(v.progress+.0001<e[3]){v.wait+=Math.max(0,remaining);return;}
        users.delete(v);if(!users.size){this.edgeUsers.delete(v.edge);this.edgeTail.delete(v.edge);}
        v.node=e[1];v.previousNode=e[0];v.entryWay=e[2];
        v.edge=null;v.progress=0;
      }
    }
    step(seconds=1){
      for(let i=0;i<seconds&&this.t<this.horizon;i++){
        this.t++;
        for(const [way,until] of this.closed) if(until<=this.t){this.closed.delete(way);this.cache.clear();this.trees.clear();this.event('road','Via reoberta',this.map.ways[way][1]);}
        while(this.script.length&&this.script[0][0]<=this.t){
          const [,kind,value]=this.script.shift();
          this.apply(kind,value);
        }
        this.updateAlerts();
        this.handleRadio();
        if(this.stress) this.admit();
        for(const v of this.vehicles){
          if(v.phase==='scheduled'&&v.at<=this.t){
            this.event('job','Vehicle activat',v.spec.cargo,v.id);
            this.routeTo(v,v.goal);
          }
          if(v.phase==='blocked'&&this.t%20===0) this.routeTo(v,v.goal);
          if(v.phase==='driving') this.movement(v);
          else if(['queued','hold','blocked','staged'].includes(v.phase)) v.wait++;
        }
        for(const r of this.resources) this.serve(r);
        if(this.mode==='joint'&&(this.t%180===0||this.urgentDispatch)){
          this.rebalance(this.t%180!==0);
          this.urgentDispatch=false;
        }
        this.maxQueue=Math.max(this.maxQueue,this.resources.reduce((n,r)=>n+r.queue.length,0));
        this.gatePeak=Math.max(this.gatePeak||0,this.byResource.get('gate').queue.length);
        this.replayTick();
      }
    }
    preload(){
      const slots=[];
      const probe=this.vehicles[0];
      if(!probe){this.preloaded=0;return;}
      this.sharedShortest(probe,this.map.gates.entry);
      const tree=this.trees.get([this.map.gates.entry,probe.kind,0].join(':'));
      if(tree) for(let i=0;i<this.map.edges.length;i++){
        const e=this.map.edges[i],reverse=this.edgeReverse[i];
        if(!Number.isFinite(tree.dist[i])||e[5]||e[3]<45||(reverse>=0&&reverse<i))continue;
        // Seed an initial standing queue from front to back. Each road space
        // represents 22 metres including clearance, with opposing lanes free.
        for(let distance=e[3]-8;distance>=8;distance-=22)slots.push([i,distance]);
      }
      const occupied=new Map();
      for(const v of this.vehicles){
        if(!slots.length)break;
        const [i,progress]=slots.at(-1),e=this.map.edges[i];
        if(!this.canUse(e,v)){slots.pop();continue;}
        v.node=e[1];v.entryWay=e[2];v.previousNode=e[0];
        const route=this.sharedShortest(v,v.goal);
        if(!route&&v.node!==v.goal){slots.pop();continue;}
        slots.pop();v.route=route||[];v.routeCursor=0;
        v.edge=i;v.progress=progress;v.phase='driving';v.inStaging=false;this.staged--;
        if(!occupied.has(i))occupied.set(i,[]);
        occupied.get(i).push(v);
      }
      for(const [i,group] of occupied){
        group.sort((a,b)=>b.progress-a.progress);
        group.forEach((v,pos)=>v.leader=group[pos-1]||null);
        this.edgeUsers.set(i,new Set(group));this.edgeTail.set(i,group.at(-1));
      }
      this.preloaded=this.vehicles.length-this.staged;
      this.staging=this.staging.map(group=>group.filter(v=>v.phase==='staged'));
    }
    admit(){
      for(let i=0;i<this.staging.length;i++){
        const line=this.staging[i],limit=Math.min(line.length,this.stagingCursor[i]+2);
        while(this.stagingCursor[i]<limit){
          const v=line[this.stagingCursor[i]++];
          if(v.inStaging){this.staged--;v.inStaging=false;}
          if(v.phase==='staged')this.routeTo(v,v.goal);
        }
      }
    }
    compatible(v,terminal){
      return this.pin.has(terminal)&&v.spec.terminals.includes(terminal);
    }
    needsCentre(v){return v.access==='none'&&this.byResource.has('accred');}
    travel(v,node){
      if(v.node===node)return {seconds:0,metres:0,last:null};
      const route=this.closed.size&&!this.stress?this.shortest(v,node):this.sharedShortest(v,node);
      if(!route)return null;
      let seconds=0,metres=0,last=null;
      for(const i of route){
        const e=this.map.edges[i];
        seconds+=Math.max(0,(this.closed.get(e[2])||0)-this.t-seconds);
        seconds+=e[3]/(Math.min(e[4],55)/3.6)*(1+.7*((this.edgeUsers.get(i)?.size||0)/this.capacity(e))**2);
        metres+=e[3];last=e;
      }
      return {seconds,metres,last};
    }
    load(r){
      let work=0;
      for(const a of r.active)work+=a.remaining;
      for(const q of r.queue)if(!q.manualHold)work+=this.duration(q,r);
      return work;
    }
    priorityWork(r,v){
      // A priority truck can pass ordinary queued jobs but cannot preempt work in service.
      const slots=r.active.map(a=>a.remaining);
      while(slots.length<r.capacity)slots.push(0);
      for(const q of r.queue.order(this.t,(a,b)=>this.queueOrder(a,b))){
        if(q.id===v.id||q.priority<PRIORITY)break;
        slots[slots.indexOf(Math.min(...slots))]+=this.duration(q,r);
      }
      return Math.min(...slots)*this.resourceCap(r);
    }
    workAhead(r,v){
      let work=r.active.reduce((sum,a)=>sum+a.remaining,0);
      for(const q of r.queue.order(this.t,(a,b)=>this.queueOrder(a,b))){
        if(q.id===v.id)break;
        work+=this.duration(q,r);
      }
      return work;
    }
    // A single truck occupies one position even when several cranes are available.
    servicePause(r,start,seconds){
      let left=seconds;
      for(const [a,b,rate] of this.capacityTimeline(r)){
        if(!rate||b<=start)continue;
        const begin=Math.max(a,start);
        if(begin+left<=b)return Math.max(0,begin+left-start-seconds);
        left-=b-begin;
      }
      return Infinity;
    }
    waitEstimate(r,work,eta){
      if(!this.resourceCap(r))return Infinity;
      const arrive=this.t+eta,cleared=this.drainTime(r,work);
      const start=this.availableFrom(r,Math.max(arrive,cleared),true);
      return Number.isFinite(start)?start-arrive:Infinity;
    }
    terminalOptions(v,loads,includeRisk=true){
      if(!v||v.manualHold||['out'].includes(v.stage)||['done','cancelled','staged','servicing'].includes(v.phase))return [];
      let probe={...v},prefix=0,prefixM=0,preTravel=0,preWait=0,preService=0;
      if(v.edge!==null){
        const e=this.map.edges[v.edge];
        prefixM=e[3]-v.progress;prefix=preTravel=prefixM/(Math.min(e[4],55)/3.6);
        probe={...probe,node:e[1],entryWay:e[2],previousNode:e[0],edge:null};
      }
      // Stages still ahead before the yard: entry lane, the accreditation centre for occasional drivers, weighbridge.
      const ahead=v.stage==='gate'?['gate',...(this.needsCentre(v)?['accred']:[]),'weigh']:v.stage==='accred'?['accred','weigh']:v.stage==='weigh'?['weigh']:[];
      for(const stage of ahead){
        const r=this.byResource.get(stage),route=this.travel(probe,r.node);
        if(!route)return [];
        prefix+=route.seconds;prefixM+=route.metres;preTravel+=route.seconds;
        const work=this.workAhead(r,v);
        const wait=this.waitEstimate(r,work,prefix);
        prefix+=wait+this.duration(v,r);preWait+=wait;preService+=this.duration(v,r);
        probe={...probe,node:r.node,permit:probe.permit||stage==='gate',entryWay:route.last?.[2]??probe.entryWay,previousNode:route.last?.[0]??probe.previousNode};
      }
      const costs=this.scenario.costs;
      return this.map.terminals.map(([id])=>{
        if(!this.compatible(v,id))return {id,reason:'Incompatible cargo'};
        const r=this.byResource.get(id),haul=this.travel(probe,r.node);
        if(!haul)return {id,reason:'No road path'};
        const toYard=prefix+haul.seconds;
        const queuedWork=this.mode==='joint'&&v.priority>=PRIORITY?this.priorityWork(r,v):r.queue.items.has(v.id)?this.workAhead(r,v):(loads?.get(id)??this.load(r));
        const waiting=this.waitEstimate(r,queuedWork,toYard);
        if(!Number.isFinite(waiting))return {id,reason:'Resource closed'};
        const out=this.travel({...probe,node:r.node,entryWay:haul.last?.[2]??probe.entryWay,previousNode:haul.last?.[0]??probe.previousNode},this.map.gates.exit);
        if(!out)return {id,reason:'No exit path'};
        const pause=this.servicePause(r,this.t+toYard+waiting,this.duration(v,r));
        if(!Number.isFinite(pause))return {id,reason:'Resource closed'};
        const toExit=toYard+waiting+pause+this.duration(v,r)+out.seconds;
        const gate=this.byResource.get('out'),exitWait=this.waitEstimate(gate,this.load(gate),toExit);
        // A gate closed with no announced reopening has no finite completion: report it, never rank it.
        if(!Number.isFinite(prefix))return {id,reason:'Control d’entrada tancat'};
        if(!Number.isFinite(exitWait))return {id,reason:'Control de sortida tancat'};
        const finish=this.t+toExit+exitWait+this.duration(v,gate);
        const metres=prefixM+haul.metres+out.metres;
        const delay=Math.max(0,finish-v.due);
        const cost=costs.distance*metres/1000+costs.waiting*(preWait+waiting+pause+exitWait)/3600+
          costs.delay*(1+v.priority/100)*delay/3600+(id!==v.terminal?costs.change:0);
        const travel=preTravel+haul.seconds+out.seconds,wait=preWait+waiting+pause+exitWait,service=preService+this.duration(v,r)+this.duration(v,gate);
        return {id,arrival:this.t+toYard,finish,waiting,pause,metres,delay,cost,travel,wait,service,
          fuel:fuelLitres(v,metres,wait),risk:includeRisk?this.optionRisk(v,{id,travel,wait,service}):undefined};
      });
    }
    // Monte Carlo arrival risk. Mean-one log-normal noise per component; the noise levels are assumptions.
    optionRisk(v,{id,travel,wait,service},samples=400){
      let seed=2166136261;
      for(const ch of `${v.id}:${id}:${Math.floor(this.t/60)}`)seed=Math.imul(seed^ch.charCodeAt(0),16777619)>>>0;
      const uniform=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)+1)/4294967297;
      const factor=sigma=>Math.exp(sigma*Math.sqrt(-2*Math.log(uniform()))*Math.cos(2*Math.PI*uniform())-sigma*sigma/2);
      const finish=Array.from({length:samples},()=>this.t+travel*factor(RISK.travel)+wait*factor(RISK.wait)+service*factor(RISK.service)).sort((a,b)=>a-b);
      return {mean:finish.reduce((a,b)=>a+b,0)/samples,p95:finish[Math.ceil(.95*samples)-1],late:finish.filter(x=>x>v.due).length/samples};
    }
    rebalance(urgentOnly=false){
      const pool=this.resources.filter(r=>this.pin.has(r.id));
      const loads=new Map(pool.map(r=>[r.id,this.load(r)]));
      // Count inbound commitments even if a driver is still in the radio cooldown.
      const inbound=[];
      for(const v of this.vehicles){
        if(v.stage!=='yard'||v.manualHold||!['driving','queued','blocked'].includes(v.phase))continue;
        const r=this.byResource.get(v.terminal);
        if(v.phase==='driving')loads.set(r.id,loads.get(r.id)+this.duration(v,r));
        if((urgentOnly&&v.priority<PRIORITY)||v.spec.terminals.length<2||this.pending.has(v.id+':redirect'))continue;
        const disrupted=v.phase==='blocked'||!this.capacityAt(r);
        if(!disrupted&&(v.redirects||v.phase==='queued'))continue;
        if(this.t>=(v.nextRebalance||0)||disrupted)inbound.push(v);
      }
      inbound.sort((a,b)=>b.priority-a.priority||a.due-b.due||a.id.localeCompare(b.id));
      for(const v of inbound.slice(0,64)){
        const r=this.byResource.get(v.terminal);
        // Remove the candidate's own work before comparing destinations.
        if(v.phase==='driving')loads.set(r.id,loads.get(r.id)-this.duration(v,r));
        const options=this.terminalOptions(v,loads,false);
        const current=options.find(x=>x.id===v.terminal);
        const urgent=v.priority>=PRIORITY;
        const best=options.filter(x=>!x.reason).sort((a,b)=>
          (urgent?a.delay-b.delay:0)||a.cost-b.cost)[0];
        let target=r;
        // Require additional savings of half a change fee.
        const margin=this.scenario.costs.change*(.5+v.redirects);
        const improves=best&&best.id!==r.id&&(current.reason||
          (best.finish<current.finish&&(current.cost-best.cost>margin||(urgent&&best.delay<current.delay))));
        // The cost decision needs no Monte Carlo. Sample only alternatives recorded for a proposed move.
        if(improves)for(const o of options)if(!o.reason)o.risk=this.optionRisk(v,o);
        if(improves&&this.send(v.id,{action:'redirect',terminal:best.id,note:'Reequilibri de molles',
            decision:{at:this.t,from:r.id,to:best.id,options}}, {source:'Coordinació'})){
          v.nextRebalance=this.t+600;
          target=this.byResource.get(best.id);
          if(v.phase==='queued')loads.set(r.id,loads.get(r.id)-this.duration(v,r));
        }
        if(target!==r||v.phase==='driving')loads.set(target.id,loads.get(target.id)+this.duration(v,target));
      }
    }
    report(){
      const items=this.vehicles.filter(v=>v.at<=this.t).map(v=>({id:v.id,kind:v.kind,priority:v.priority,phase:v.phase,
        terminal:v.terminal,wait:v.wait,metres:v.dist,finished:v.finished,due:v.due,redirects:v.redirects,
        late:v.phase==='cancelled'?null:Math.max(0,(v.finished??this.t)-v.due)}));
      const waits=items.map(v=>v.wait).sort((a,b)=>a-b);
      const percentile=p=>waits[Math.max(0,Math.ceil(p*waits.length)-1)]??0;
      const byKind={};
      let late=0,lateSeconds=0,onTime=0,cancelled=0,redirects=0,priorityLateCount=0,cost=0,fuel=0;
      for(const v of this.vehicles)if(v.at<=this.t)fuel+=fuelLitres(v,v.dist,v.wait);
      for(const v of items){
        const k=byKind[v.kind]??={total:0,done:0,late:0,open:0,cancelled:0};
        k.total++;redirects+=v.redirects;
        if(v.phase==='done'){k.done++;if(v.late===0)onTime++;}
        else if(v.phase==='cancelled'){cancelled++;k.cancelled++;}
        else k.open++;
        if(v.late>0){late++;k.late++;lateSeconds+=v.late;}
        if(priorityLate(v,this.t))priorityLateCount++;
        cost+=this.scenario.costs.distance*v.metres/1000+this.scenario.costs.waiting*v.wait/3600+
          this.scenario.costs.delay*(1+v.priority/100)*(v.late??0)/3600+this.scenario.costs.change*v.redirects;
      }
      // Gate waits of trucks that reached the lane, plus open waits of trucks still queued at it.
      const gate=this.vehicles.filter(v=>v.at<=this.t).map(v=>v.gateWait??(v.stage==='gate'&&v.phase==='queued'?this.t-v.queuedAt:null)).filter(x=>x!==null).sort((a,b)=>a-b);
      const gateStats={gateMean:gate.length?gate.reduce((a,b)=>a+b,0)/gate.length:0,gateP95:gate[Math.max(0,Math.ceil(.95*gate.length)-1)]??0,
        gateMax:gate.at(-1)??0,gatePeak:this.gatePeak||0,
        centreServed:this.byResource.get('accred')?.history.length??0,
        centreTime:(()=>{const c=this.vehicles.filter(v=>v.centreWait!=null);return c.length?c.reduce((a,v)=>a+v.centreWait+ACCREDIT_SECONDS,0)/c.length:0;})(),access:Object.fromEntries(['card','none','pre'].map(k=>[k,this.vehicles.filter(v=>v.at<=this.t&&v.access===k).length]))};
      return {...this.summary(),...gateStats,items,byKind,median:percentile(.5),p95:percentile(.95),maxWait:percentile(1),
        late,lateSeconds,onTime,cancelled,redirects,priorityLate:priorityLateCount,cost,fuel,co2:fuel*FUEL.co2PerLitre,idleHours:items.reduce((a,v)=>a+v.wait,0)/3600,decisions:structuredClone(this.decisions)};
    }
    position(v){
      if(v.edge===null){
        const a=this.map.nodes[v.node], b=v.previousNode==null?null:this.map.nodes[v.previousNode];
        return [a[0],a[1],b?Math.atan2(a[1]-b[1],a[0]-b[0]):0];
      }
      const e=this.map.edges[v.edge],a=this.map.nodes[e[0]],b=this.map.nodes[e[1]],f=v.progress/e[3];
      return [a[0]+f*(b[0]-a[0]),a[1]+f*(b[1]-a[1]),Math.atan2(b[1]-a[1],b[0]-a[0])];
    }
    summary(){
      let released=0,done=0,active=0,wait=0,km=0,lateUrgent=0;
      for(const v of this.vehicles){
        if(v.at>this.t)continue;
        released++;
        if(v.phase==='done')done++;
        else if(v.phase!=='cancelled')active++;
        wait+=v.wait;km+=v.dist;
        if(priorityLate(v,this.t))lateUrgent++;
      }
      return {time:this.t,released,done,active,staged:this.staged,wait:released?wait/released:0,
        km:km/1000,maxQueue:this.maxQueue,lateUrgent,
        lostHours:this.resources.reduce((s,r)=>s+r.loss,0)/3600,
        busyHours:this.resources.reduce((s,r)=>s+r.busy,0)/3600,computeMs:this.cpuMs};
    }
  }
  // Counterfactual replay: the consequence of one incident is the difference between the full shift
  // and the same shift without that incident, at the same cutoff, with every other incident kept.
  const INCIDENTS=new Set(['closure','wind','weather','crane','ship','surge','urgent','arrival']);
  function incidentList(recording){
    const items=[];
    recording.scenario.script.forEach((e,index)=>{if(e[0]<=recording.cutoff&&INCIDENTS.has(e[1]))items.push({source:'script',index,t:e[0],kind:e[1],value:e[2]});});
    recording.actions.forEach((a,index)=>{if(a.type==='external'&&INCIDENTS.has(a.kind))items.push({source:'manual',index,t:a.t,kind:a.kind,value:a.value});});
    return items.sort((a,b)=>a.t-b.t);
  }
  // A removed demand incident still reserves its truck numbers, so later trucks and the orders sent to them keep their identity.
  const demand={surge:v=>v,urgent:()=>1,arrival:()=>1};
  function withoutIncident(recording,item){
    const scenario=structuredClone(recording.scenario),actions=structuredClone(recording.actions);
    const keep=demand[item.kind]?.(item.value);
    if(item.source==='script'){
      if(keep)scenario.script[item.index]=[item.t,'reserve',keep];else scenario.script.splice(item.index,1);
    }else if(keep)actions[item.index]={...actions[item.index],kind:'reserve',value:keep};
    else actions.splice(item.index,1);
    return {scenario,actions};
  }
  function impactRow(full,without){
    const pick=r=>({done:r.done,wait:r.wait,late:r.late,priorityLate:r.priorityLate,lostHours:r.lostHours,cost:r.cost});
    const a=pick(full),b=pick(without);
    return Object.fromEntries(Object.keys(a).map(k=>[k,a[k]-b[k]]));
  }
  function incidentImpact(map,recording){
    const run=({scenario,actions})=>{const s=new Shift(map,{mode:recording.mode,scenario,actions});s.step(recording.cutoff);return s.report();};
    const full=run(recording);
    return incidentList(recording).map(item=>({...item,delta:impactRow(full,run(withoutIncident(recording,item)))}));
  }
  const api={ACCESS,ACCREDIT_SECONDS,MIX,Shift,FUEL,RISK,fuelLitres,incidentList,withoutIncident,impactRow,incidentImpact,clock,vehicles,stages,validateScenario,defaultCosts,defaultPriorities,LEVELS,LEVEL_NAMES,RESTART};
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
  else root.PortSim=api;
})(globalThis);
