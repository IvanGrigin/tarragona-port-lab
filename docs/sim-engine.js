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
        if (a[p][0]<=item[0]) break;
        a[i]=a[p]; i=p;
      }
      a[i]=item;
    }
    pop() {
      const a=this.items, min=a[0], last=a.pop();
      if (!a.length) return min;
      let i=0;
      for (;;) {
        let c=2*i+1;
        if (c>=a.length) break;
        if (c+1<a.length && a[c+1][0]<a[c][0]) c++;
        if (a[c][0]>=last[0]) break;
        a[i]=a[c]; i=c;
      }
      a[i]=last;
      return min;
    }
  }

  const clock=t=>{
    const secs=Math.max(0,Math.floor(t))+8*3600;
    return [Math.floor(secs/3600),Math.floor(secs/60)%60,secs%60]
      .map(x=>String(x).padStart(2,'0')).join(':');
  };
  const vehicles={
    standard:{cargo:'Contenidor estàndard', priority:40, mass:34, size:[4,16.5,2.55], seconds:300},
    chilled:{cargo:'Mercaderia refrigerada', priority:60, mass:36, size:[4,16.5,2.55], seconds:260},
    grain:{cargo:'Cereal a granel', priority:45, mass:39, size:[3.8,15.2,2.55], seconds:380},
    inspection:{cargo:'Contenidor pendent d’inspecció', priority:50, mass:32, size:[3.9,15.4,2.5], seconds:430},
    urgent:{cargo:'Recanvis d’operació urgents', priority:90, mass:20, size:[3.5,12,2.45], seconds:220}
  };
  const phases = new Set(['scheduled','driving','queued','servicing','hold','blocked','done','cancelled']);
  const stages = {gate:'Control d’entrada',weigh:'Bàscula',yard:'Operació al moll',out:'Control de sortida'};

  class Shift {
    constructor(map,{mode='manual',seed=723,script=true,seconds=7200,quantity=100}={}) {
      this.map=map; this.mode=mode; this.t=0; this.horizon=seconds; this.seed=seed;
      this.vehicles=[]; this.events=[]; this.commands=[]; this.messages=[];
      this.sequence=0; this.closed=new Map(); this.edgeUsers=new Map(); this.cache=new Map();
      this.pin=new Map(map.terminals.map(t=>[t[0],t]));
      this.wind=16; this.vesselUntil=0; this.craneOff=false; this.maxQueue=0; this.cpuMs=0;
      this.resources=[
        {id:'gate',label:'Eix · entrada',node:map.gates.entry,capacity:2},
        {id:'weigh',label:'Control documental + bàscula',node:map.gates.entry,capacity:2},
        ...map.terminals.map(([id,label,node,wind,capacity])=>({id,label,node,wind,capacity})),
        {id:'out',label:'Eix · sortida',node:map.gates.exit,capacity:2}
      ].map(r=>({...r,active:[],queue:[],history:[],busy:0,loss:0}));
      this.byResource=new Map(this.resources.map(r=>[r.id,r]));
      this.graph=Array.from({length:map.nodes.length},()=>[]);
      map.edges.forEach((v,i)=>this.graph[v[0]].push(i));
      this.turns=new Map();
      for (const [node,from,to,kind] of map.restrictions) {
        const key=node*map.ways.length+from;
        if (!this.turns.has(key)) this.turns.set(key,[]);
        this.turns.get(key).push([to,kind]);
      }
      if(script) this.script=[
        [900,'ship',780],[1500,'closure',map.incidentWay],[1800,'surge',10],
        [2400,'wind',23],[2700,'crane',true],[3600,'urgent',1],
        [4500,'wind',17],[4800,'crane',false]
      ]; else this.script=[];
      this.event('shift', 'Comença el torn', mode);
      for(let i=0;i<quantity;i++) this.add({at:i<6?i*6:Math.floor(i*58+this.random()*25),quiet:true});
    }

    random() {
      this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;
      return this.seed/4294967296;
    }
    event(type,title,detail='',vehicle='') {
      this.events.push({id:++this.sequence,t:this.t,type,title,detail,vehicle});
    }
    add({at=this.t,kind,terminal,due,origin,quiet=false}={}) {
      const seq=this.vehicles.length;
      const kinds=['standard','grain','chilled','standard','inspection'];
      const type=kind||kinds[seq%kinds.length];
      const spec=vehicles[type];
      const start=this.map.origins[origin??seq%this.map.origins.length][1];
      const target=terminal||(type==='inspection'?'west':this.map.terminals[seq%this.map.terminals.length][0]);
      const v={id:`TG-${String(seq+1).padStart(3,'0')}`,kind:type,spec,priority:spec.priority,terminal:target,
        start,node:start,at,due:due??at+(type==='urgent'?1150:1800+seq%5*60),phase:'scheduled',stage:'gate',
        goal:this.map.gates.entry,route:[],edge:null,entryWay:null,previousNode:null,
        progress:0,dist:0,wait:0,drive:0,service:0,planned:null,note:'',manualHold:false,
        blockedLog:false,retask:null,finished:null,delay:0,permit:false,updates:[]};
      this.vehicles.push(v);
      if(!quiet) this.event('job','Nova ordre de transport',`${spec.cargo} · ${target}`,v.id);
      return v;
    }
    apply(kind,value) {
      if(kind==='closure') {
        const id=typeof value==='object'?value.way:value;
        if(!this.map.ways[id]) return;
        const reopen=typeof value==='object'?value.reopen:false;
        if(reopen || this.closed.has(id)) this.closed.delete(id);
        else this.closed.set(id,this.t+(typeof value==='object'?value.duration:900));
        this.cache.clear();
        this.event('road',this.closed.has(id)?'Via tancada':'Via oberta',`${this.map.ways[id][1]} · OSM ${this.map.ways[id][0]}`);
        if(this.mode==='joint') this.batchReplan('Canvi de xarxa');
      }
      if(kind==='wind'){
        this.wind=Number(value);
        this.event('weather','Actualització de vent',`${value} km/h · entrada d’escenari`);
        if(this.mode==='joint') this.batchReplan('Restriccions de vent');
      }
      if(kind==='crane'){
        this.craneOff=Boolean(value);
        this.event('resource',value?'Grua central fora de servei':'Grua central restablerta','Moll central · recurs simulat');
      }
      if(kind==='ship'){
        this.vesselUntil=this.t+Number(value);
        this.event('resource','Vaixell endarrerit',`Recepció a Navarra a les ${clock(this.vesselUntil)}`);
      }
      if(kind==='surge') for(let i=0;i<value;i++) this.add({at:this.t+i*13,quiet:i!==0});
      if(kind==='urgent') this.add({kind:'urgent',terminal:'central'});
    }
    send(id,order,{latency=12,readback=5,source='Web'}={}) {
      const vehicle=this.vehicles.find(v=>v.id===id);
      if(!vehicle||['cancelled','done'].includes(vehicle.phase)) return null;
      const actions=new Set(['priority','redirect','reroute','hold','resume','cancel','message']);
      if(!actions.has(order.action)) return null;
      if(order.action==='redirect'&&!this.pin.has(order.terminal)) return null;
      if(order.action==='priority'&&(!Number.isInteger(order.priority)||order.priority<0||order.priority>100)) return null;
      const sent=this.t,received=sent+Math.max(1,Math.round(Number(latency)||1));
      const m={id:`C-${this.messages.length+1}`,vehicle:id,order,sent,received,
        ackDelay:Math.max(1,Math.round(Number(readback)||1)),source,state:'pending'};
      this.messages.push(m);
      this.commands.push(m);
      this.event('radio','Missatge enviat',`${m.id} · ${source} · ${order.action} · recepció ${clock(received)}`,id);
      return m;
    }
    batchReplan(reason,latency=12) {
      for(const v of this.vehicles) {
        if(['driving','blocked'].includes(v.phase)&&!this.commands.some(m=>m.vehicle===v.id&&m.order.action==='reroute'&&m.state==='pending')) {
          this.send(v.id,{action:'reroute',note:reason},{latency,source:'Dispatch'});
        }
      }
    }
    handleRadio() {
      const pending=[];
      for(const m of this.commands) {
        if(m.state==='applied'||m.state==='rejected'){
          if(this.t<m.ackAt){pending.push(m);continue;}
          m.state=m.state==='applied'?'acknowledged':'declined';
          this.event('radio','Confirmació rebuda',`${m.id} · ${m.state}`,m.vehicle);
          continue;
        }
        if(this.t<m.received){pending.push(m);continue;}
        const v=this.vehicles.find(v=>v.id===m.vehicle);
        m.state='applied';
        const {action,terminal,priority,note}=m.order;
        const active=v&&phases.has(v.phase)&&!['done','cancelled'].includes(v.phase);
        if(!active || (['redirect','cancel'].includes(action)&&v.phase==='servicing')) m.state='rejected';
        else {
          if(note) v.note=String(note).slice(0,160);
          if(action==='priority') v.priority=priority;
          if(action==='hold') v.manualHold=true;
          if(action==='resume') {
            v.manualHold=false;
            if(v.phase==='hold') this.routeTo(v,v.goal);
          }
          if(action==='cancel') {
            if(v.edge!==null) v.retask='cancel';
            else this.cancel(v);
          }
          if(action==='redirect'&&v.stage!=='out'&&this.pin.has(terminal)) {
            const previous=v.terminal;
            v.terminal=terminal;
            if(v.stage==='yard') {
              this.byResource.get(previous).queue=this.byResource.get(previous).queue.filter(item=>item!==v);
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
        pending.push(m);
      }
      this.commands=pending;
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
        if(this.cache.size>380) this.cache.clear();
        this.cache.set(key,this.shortest(v,goal));
      }
      const result=this.cache.get(key);
      this.cpuMs+=(typeof performance==='undefined'?0:performance.now())-startTime;
      v.route=result?result.slice():[];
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
    }
    arrive(v){
      const resource=this.byResource.get(v.stage==='yard'?v.terminal:v.stage);
      if(!resource) return;
      v.phase='queued';v.queuedAt=this.t;v.planned=null;
      resource.queue.push(v);
      this.event('queue','Entrada a la cua',resource.label,v.id);
    }
    cancel(v){
      for(const r of this.resources) r.queue=r.queue.filter(x=>x!==v);
      v.phase='cancelled';v.route=[];v.retask=null;
      this.event('job','Ordre cancel·lada','Vehicle retirat de la simulació',v.id);
    }
    resourceCap(r){
      if(r.id==='central'&&this.craneOff) return Math.max(0,r.capacity-1);
      return r.capacity;
    }
    capacityAt(r){
      if((r.wind&&this.wind>=r.wind)||(r.id==='navarra'&&this.t<this.vesselUntil)) return 0;
      return this.resourceCap(r);
    }
    duration(v,r){
      if(r.id==='gate') return v.kind==='inspection'?95:47;
      if(r.id==='weigh') return v.kind==='inspection'?180:63;
      if(r.id==='out') return 42;
      return v.spec.seconds;
    }
    queueOrder(a,b){
      if(this.mode==='baseline') return a.queuedAt-b.queuedAt||a.id.localeCompare(b.id);
      if(this.mode==='independent') return b.priority-a.priority||a.queuedAt-b.queuedAt;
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
        if(v.stage==='gate'){v.permit=true;this.changeStage(v,'weigh',r.node);}
        else if(v.stage==='weigh') this.changeStage(v,'yard',this.pin.get(v.terminal)[2]);
        else if(v.stage==='yard') this.changeStage(v,'out',this.map.gates.exit);
        else {
          v.phase='done';v.finished=this.t;v.delay=Math.max(0,this.t-v.due);
          this.event('job','Transport completat',`${Math.round(v.dist)} m · ${Math.round(v.wait/60)} min d’espera`,v.id);
        }
      }
      while(r.active.length<cap){
        const candidates=r.queue.filter(v=>!v.manualHold);
        if(!candidates.length) break;
        candidates.sort((a,b)=>this.queueOrder(a,b));
        const v=candidates[0];
        r.queue.splice(r.queue.indexOf(v),1);
        v.phase='servicing';
        const duration=this.duration(v,r);
        const record={v:v.id,from:this.t,estimate:this.t+duration,end:null};
        r.active.push({v,remaining:duration,record});
        r.history.push(record);
        this.event('service','Operació iniciada',r.label,v.id);
      }
      const order=r.queue.slice().sort((a,b)=>this.queueOrder(a,b));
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
          if(!v.route.length) this.routeTo(v,v.goal);
          if(v.phase!=='driving') return;
          const next=v.route[0];
          const e=this.map.edges[next];
          if((this.closed.get(e[2])||0)>this.t){
            if(this.mode==='joint'){v.wait+=remaining;return;}
            v.route=[];this.routeTo(v,v.goal);v.wait+=remaining;return;
          }
          if(!this.edgeUsers.has(next)) this.edgeUsers.set(next,new Set());
          const users=this.edgeUsers.get(next);
          if(users.size>=this.capacity(e)||[...users].some(x=>x.progress<Math.min(15,e[3]))) {v.wait+=remaining;return;}
          if(e[6]===1&&e[3]>15){
            const reverse=this.graph[e[1]].find(i=>this.map.edges[i][1]===e[0]&&this.map.edges[i][2]===e[2]);
            if(reverse!==undefined&&this.edgeUsers.get(reverse)?.size){v.wait+=remaining;return;}
          }
          v.route.shift();v.edge=next;v.progress=0;users.add(v);
        }
        const e=this.map.edges[v.edge],users=this.edgeUsers.get(v.edge);
        const speed=Math.min(e[4],55)/3.6/(1+.35*((users.size-1)/this.capacity(e))**2);
        let advance=Math.min(e[3]-v.progress,speed*remaining);
        for(const other of users){
          const gap=other.progress-v.progress;
          if(other!==v&&(gap>0||(gap===0&&other.id<v.id))) advance=Math.min(advance,Math.max(0,gap-12));
        }
        if(advance<.0001){v.wait+=remaining;return;}
        v.progress+=advance;v.dist+=advance;v.drive+=advance/speed;
        remaining-=advance/speed;
        if(v.progress+.0001<e[3]){v.wait+=Math.max(0,remaining);return;}
        users.delete(v);
        v.node=e[1];v.previousNode=e[0];v.entryWay=e[2];
        v.edge=null;v.progress=0;
      }
    }
    step(seconds=1){
      for(let i=0;i<seconds&&this.t<this.horizon;i++){
        this.t++;
        for(const [way,until] of this.closed) if(until<=this.t){this.closed.delete(way);this.cache.clear();this.event('road','Via reoberta',this.map.ways[way][1]);}
        while(this.script.length&&this.script[0][0]<=this.t){
          const [,kind,value]=this.script.shift();
          this.apply(kind,value);
        }
        this.handleRadio();
        for(const v of this.vehicles){
          if(v.phase==='scheduled'&&v.at<=this.t){
            this.event('job','Vehicle activat',v.spec.cargo,v.id);
            this.routeTo(v,v.goal);
          }
          if(v.phase==='blocked'&&this.t%20===0) this.routeTo(v,v.goal);
          if(v.phase==='driving') this.movement(v);
          else if(['queued','hold','blocked'].includes(v.phase)) v.wait++;
        }
        for(const r of this.resources) this.serve(r);
        if(this.mode==='joint'&&this.t%90===0) this.rebalance();
        this.maxQueue=Math.max(this.maxQueue,this.resources.reduce((n,r)=>n+r.queue.length,0));
      }
    }
    rebalance(){
      const pool=this.resources.filter(r=>this.pin.has(r.id)&&this.capacityAt(r)>0);
      if(!pool.length) return;
      const loads=new Map(pool.map(r=>[r.id,
        [...r.active.map(x=>x.remaining),...r.queue.map(v=>this.duration(v,r))]
          .reduce((a,b)=>a+b,0)/this.capacityAt(r)]));
      for(const v of this.vehicles){
        if(v.stage!=='yard'||v.kind==='inspection'||v.manualHold||
          !['driving','queued','blocked'].includes(v.phase)||
          this.t<(v.nextRebalance||0)||this.commands.some(m=>m.vehicle===v.id&&m.order.action==='redirect')) continue;
        const here=this.map.nodes[v.node];
        const predict=r=>{
          const there=this.map.nodes[r.node];
          return (loads.get(r.id)??Infinity)+Math.hypot(here[0]-there[0],here[1]-there[1])/9;
        };
        const target=pool.reduce((a,b)=>predict(a)<=predict(b)?a:b);
        const current=this.byResource.get(v.terminal);
        if(target.id!==v.terminal&&predict(current)-predict(target)>520){
          this.send(v.id,{action:'redirect',terminal:target.id,note:'Reequilibri de molles'},
            {source:'Coordinació'});
          v.nextRebalance=Infinity;
          loads.set(target.id,loads.get(target.id)+this.duration(v,target)/this.capacityAt(target));
        }
      }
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
      const released=this.vehicles.filter(v=>v.at<=this.t);
      const done=released.filter(v=>v.phase==='done');
      return {time:this.t,released:released.length,done:done.length,
        active:released.filter(v=>!['done','cancelled'].includes(v.phase)).length,
        wait:released.length?released.reduce((s,v)=>s+v.wait,0)/released.length:0,
        km:released.reduce((s,v)=>s+v.dist,0)/1000,maxQueue:this.maxQueue,
        lateUrgent:released.filter(v=>v.kind==='urgent'&&v.due<(v.finished??this.t)).length,
        lostHours:this.resources.reduce((s,r)=>s+r.loss,0)/3600,
        busyHours:this.resources.reduce((s,r)=>s+r.busy,0)/3600,
        computeMs:this.cpuMs};
    }
  }
  const api={Shift,clock,vehicles,stages};
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
  else root.PortSim=api;
})(globalThis);
