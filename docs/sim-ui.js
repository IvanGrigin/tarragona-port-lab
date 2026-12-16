'use strict';

const $=id=>document.getElementById(id);
const {Shift,clock,vehicles,stages}=PortSim;
const canvas=$('map'), ctx=canvas.getContext('2d');
const layer=document.createElement('canvas'), base=layer.getContext('2d');
const ortho=new Image();
ortho.src='tarragona-ortho.jpg';
let sim, running=false, timeCarry=0, selected='TG-001', hovered=null, last=performance.now();
let lastPanel=-1, lastVersion=-1, lastFleet='', baseDirty=true, bridgeKey='', bridgeBusy=false, syncedId=0, commandAck=0;
let width=0,height=0,dpr=1, roadMode=false, pointer=null;
let view={x:3320,y:3560,z:0};
const mapW=portMap.bbox[2]-portMap.bbox[0], mapH=portMap.bbox[3]-portMap.bbox[1];
const stack=new Map();
const color=v=>v.priority>=70?'#ffab65':v.phase==='queued'?'#f5f8fe':'#7fcaff';
const shown=v=>!['scheduled','done','cancelled'].includes(v.phase);
const status={scheduled:'Programat',driving:'En ruta',queued:'En cua',servicing:'En servei',hold:'Aturat',blocked:'Ruta tallada',done:'Completat',cancelled:'Cancel·lat'};
const [dest, fleet]=[$('destination'),$('fleet')];
dest.replaceChildren(...portMap.terminals.map(t=>new Option(t[1],t[0])));
$('policy').value='manual';

function xy([x,y]){return [width/2+(x-view.x)*view.z,height/2-(y-view.y)*view.z];}
function world(x,y){return [view.x+(x-width/2)/view.z,view.y-(y-height/2)/view.z];}
function sizeMap(){
  const bounds=canvas.getBoundingClientRect();
  width=bounds.width;height=bounds.height;
  dpr=Math.min(2,window.devicePixelRatio||1);
  canvas.width=layer.width=Math.round(width*dpr);
  canvas.height=layer.height=Math.round(height*dpr);
  if(!view.z) view.z=width/4800;
  baseDirty=true;
}
function resetCamera(){
  view={x:mapW/2,y:mapH/2,z:Math.min(width/mapW,height/mapH)*.96};
  baseDirty=true;
}
function zoom(factor,x=width/2,y=height/2){
  const before=world(x,y);
  view.z=Math.max(Math.min(width/mapW,height/mapH)*.68,Math.min(3,view.z*factor));
  const after=world(x,y);
  view.x+=before[0]-after[0];view.y+=before[1]-after[1];
  baseDirty=true;
}
function mapBase(){
  if(!baseDirty||!width) return;
  baseDirty=false;
  base.setTransform(dpr,0,0,dpr,0,0);
  base.fillStyle='#132a3e';base.fillRect(0,0,width,height);
  if(ortho.complete&&ortho.naturalWidth){
    const [x,y]=xy([0,mapH]);
    const imageW=mapW*view.z,imageH=mapH*view.z;
    base.save();
    base.beginPath();
    base.rect(x,y,imageW,imageH);
    // WMS has a no-data rectangle offshore in its lower-right corner.
    base.rect(x+imageW*1329/2350,y+imageH*2096/2457,imageW*(1-1329/2350),imageH*(1-2096/2457));
    base.clip('evenodd');
    base.drawImage(ortho,x,y,imageW,imageH);
    base.restore();
    base.fillStyle='#0b1c2a43';base.fillRect(0,0,width,height);
  }
  base.beginPath();
  for(const [a,b,,,,priv] of portMap.edges){
    if(priv&&view.z<.18) continue;
    const A=xy(portMap.nodes[a]),B=xy(portMap.nodes[b]);
    if((A[0]<0&&B[0]<0)||(A[1]<0&&B[1]<0)||(A[0]>width&&B[0]>width)||(A[1]>height&&B[1]>height)) continue;
    base.moveTo(...A);base.lineTo(...B);
  }
  base.strokeStyle=view.z>.35?'#c9e6ff5e':'#c9e6ff3b';base.lineWidth=view.z>.35?1.15:.8;base.stroke();
}
function polyline(points,stroke,lineWidth,dash=[]){
  if(points.length<2) return;
  ctx.beginPath();ctx.setLineDash(dash);ctx.strokeStyle=stroke;ctx.lineWidth=lineWidth;
  ctx.lineCap='round';ctx.lineJoin='round';
  points.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));
  ctx.stroke();ctx.setLineDash([]);
}
function label(text,x,y,tint='#f2f5fc',offset=10){
  ctx.font='700 11px Avenir Next, sans-serif';
  const w=ctx.measureText(text).width+11;
  const left=Math.max(2,Math.min(width-w-2,x-w/2));
  ctx.fillStyle='#091420ee';ctx.fillRect(left,y+offset,w,17);
  ctx.fillStyle=tint;ctx.fillText(text,left+5,y+offset+12);
}
function marker(point,name,tint,radius=5,offset=8){
  const [x,y]=xy(point);
  if(x < -50||y < -30||x>width+50||y>height+30) return;
  ctx.fillStyle=tint;ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#14202c';ctx.lineWidth=2;ctx.stroke();
  label(name,x,y,tint,offset);
}
function drawMap(){
  if(!width) return;
  mapBase();
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.drawImage(layer,0,0,width,height);
  if(sim.closed.size){
    for(const [a,b,way] of portMap.edges) if(sim.closed.has(way)) polyline([xy(portMap.nodes[a]),xy(portMap.nodes[b])],'#ff6c73',4,[5,3]);
  }
  const picked=sim.vehicles.find(v=>v.id===selected);
  if(picked&&shown(picked)){
    const path=[xy(sim.position(picked))];
    if(picked.edge!==null) path.push(xy(portMap.nodes[portMap.edges[picked.edge][1]]));
    for(const i of picked.route) path.push(xy(portMap.nodes[portMap.edges[i][1]]));
    polyline(path,'#081521',6);
    polyline(path,'#ffb778',3);
  }
  for(const [name,p] of portMap.pins) marker(p,name,'#f8f2e7',4);
  marker(portMap.nodes[portMap.gates.entry],'Control Eix · camions','#fff',6,-25);
  for(const [id,labelText,node] of portMap.terminals){
    const r=sim.byResource.get(id);
    marker(portMap.nodes[node],`${labelText} · ${r.queue.length}`,sim.capacityAt(r)?'#9ed7ff':'#ff9193',5);
  }
  stack.clear();
  const plot=[];
  for(const v of sim.vehicles){
    if(!shown(v)) continue;
    const pos=sim.position(v),[x,y]=xy(pos);
    if(x < -25||y < -25||x>width+25||y>height+25) continue;
    if(v.edge===null){
      const same=stack.get(v.node);
      if(same){same.count++;if(v.id===selected||v.id===hovered) same.v=v;continue;}
      const item={v,x,y,angle:-pos[2],count:1};
      stack.set(v.node,item);plot.push(item);
    }else plot.push({v,x,y,angle:-pos[2],count:1});
  }
  for(const item of plot){
    const {v,x,y,angle,count}=item;
    const pick=v.id===selected||v.id===hovered;
    const w=Math.max(pick?13:9,v.spec.size[1]*view.z),h=Math.max(pick?6:5,v.spec.size[2]*view.z);
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    ctx.fillStyle=color(v);ctx.strokeStyle='#122031';ctx.lineWidth=1.5;
    ctx.fillRect(-w*.5,-h*.5,w,h);ctx.strokeRect(-w*.5,-h*.5,w,h);
    ctx.fillStyle='#152a3a';ctx.fillRect(w*.20,-h*.34,w*.12,h*.68);
    if(pick){ctx.strokeStyle='#fff';ctx.lineWidth=1;ctx.strokeRect(-w*.5-2,-h*.5-2,w+4,h+4);}
    ctx.restore();
    if(count>1) label(String(count),x,y,'#fff',-20);
    else if(pick) label(v.id,x,y,'#ffbd87',10);
  }
  canvas.targets=plot;
  const tick=[10,20,50,100,200,500,1000,2000].find(x=>x*view.z>=56)||2000;
  $('scale').firstElementChild.style.width=`${Math.round(tick*view.z)}px`;
  $('scale').lastElementChild.textContent=`${tick} m`;
}
function nearestVehicle(x,y){
  let best=null,dist=14;
  for(const item of canvas.targets||[]){
    const d=Math.hypot(x-item.x,y-item.y);
    if(d<dist){dist=d;best=item;}
  }
  return best;
}
function nearestRoad(x,y){
  let best=null,dist=12;
  for(const [a,b,way] of portMap.edges){
    const A=xy(portMap.nodes[a]),B=xy(portMap.nodes[b]);
    const ux=B[0]-A[0],uy=B[1]-A[1],sq=ux*ux+uy*uy;
    if(!sq) continue;
    const f=Math.max(0,Math.min(1,((x-A[0])*ux+(y-A[1])*uy)/sq));
    const d=Math.hypot(x-A[0]-f*ux,y-A[1]-f*uy);
    if(d<dist){dist=d;best=way;}
  }
  return best;
}
function local(e){
  const r=canvas.getBoundingClientRect();
  return [e.clientX-r.left,e.clientY-r.top];
}
canvas.addEventListener('pointerdown',e=>{
  pointer={p:local(e),origin:local(e),moved:false};
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove',e=>{
  const [x,y]=local(e);
  if(pointer){
    if(Math.hypot(x-pointer.origin[0],y-pointer.origin[1])>4) pointer.moved=true;
    if(pointer.moved){
      view.x-=(x-pointer.p[0])/view.z;view.y+=(y-pointer.p[1])/view.z;baseDirty=true;
    }
    pointer.p=[x,y];
    $('tooltip').hidden=true;
    return;
  }
  const item=nearestVehicle(x,y);
  hovered=item?.v.id??null;
  const tip=$('tooltip');
  tip.hidden=!item||roadMode;
  if(item&&!roadMode){
    const v=item.v;
    tip.textContent=`${v.id} · ${status[v.phase]}\n${v.spec.cargo}\n${v.spec.mass} t · Prioritat ${v.priority}${item.count>1?' · grup '+item.count:''}`;
    tip.style.left=`${Math.min(x+12,width-158)}px`;tip.style.top=`${Math.max(3,Math.min(y+12,height-74))}px`;
  }
});
canvas.addEventListener('pointerleave',()=>{hovered=null;$('tooltip').hidden=true;});
canvas.addEventListener('pointercancel',()=>{pointer=null;});
canvas.addEventListener('pointerup',e=>{
  const action=pointer;pointer=null;
  if(!action||action.moved) return;
  const [x,y]=local(e);
  if(roadMode){
    const way=nearestRoad(x,y);
    if(way!==null){sim.apply('closure',{way,duration:900});lastPanel=-1;}
    return;
  }
  const item=nearestVehicle(x,y);
  if(item){selected=item.v.id;activeManifest();updatePanel();}
});
canvas.addEventListener('wheel',e=>{
  e.preventDefault();zoom(e.deltaY<0?1.19:1/1.19,...local(e));
},{passive:false});
$('zoom-in').onclick=()=>zoom(1.34);
$('zoom-out').onclick=()=>zoom(1/1.34);
$('fit').onclick=resetCamera;
$('road-tool').onclick=()=>{
  roadMode=!roadMode;
  $('road-tool').setAttribute('aria-pressed',String(roadMode));
  $('map-hint').hidden=!roadMode;
  $('map-hint').textContent='Tria una via del mapa. Torna a clicar-la per reobrir-la.';
};
ortho.onload=()=>{baseDirty=true;};
new ResizeObserver(sizeMap).observe(canvas);

function restart(){
  sim=new Shift(portMap,{mode:$('policy').value});
  sim.step(38);selected='TG-001';running=false;timeCarry=0;
  lastVersion=-1;lastPanel=-1;lastFleet='';syncedId=0;
  $('play').textContent='Inicia el torn';
  $('radio-state').textContent='';
  activeManifest();
  updatePanel();
}
function activeManifest(){
  lastPanel=-1;selected=selected||sim.vehicles[0]?.id;
  const v=sim.vehicles.find(v=>v.id===selected);
  if(v){$('priority').value=v.priority;$('destination').value=v.terminal;}
}
function selectAction(){
  $('priority-wrap').hidden=$('action').value!=='priority';
  $('destination-wrap').hidden=$('action').value!=='redirect';
}
$('action').onchange=selectAction;selectAction();
fleet.onchange=()=>{selected=fleet.value;activeManifest();};
$('radio').onsubmit=e=>{
  e.preventDefault();
  const m=sim.send(selected,{action:$('action').value,priority:Number($('priority').value),
    terminal:dest.value,note:$('note').value.trim()},{latency:Number($('latency').value)});
  $('radio-state').textContent=m?`${m.id} · en trànsit fins a les ${clock(m.received)}`:'No es pot enviar l’ordre al vehicle seleccionat.';
  if(m) $('note').value='';
  lastPanel=-1;
};
$('play').onclick=()=>{
  if(sim.t>=sim.horizon)return;
  running=!running;$('play').textContent=running?'Pausa':'Continua';
};
$('step').onclick=()=>{sim.step(60);lastPanel=-1;};
$('reset').onclick=restart;
$('policy').onchange=restart;
$('wind').onclick=()=>sim.apply('wind',sim.wind>=20?16:24);
$('crane').onclick=()=>sim.apply('crane',!sim.craneOff);
$('ship').onclick=()=>sim.apply('ship',780);
$('add').onclick=()=>sim.apply('urgent',1);
$('batch').onclick=()=>sim.batchReplan('Ordre del despatx',+($('latency').value||12));

function updatePanel(){
  const stats=sim.summary();
  $('clock').textContent=clock(sim.t);
  $('active').textContent=stats.active;
  $('done').textContent=stats.done;
  $('wind-state').textContent=`${sim.wind} km/h`;
  const live=sim.vehicles.filter(v=>v.phase!=='scheduled'||v.id===selected);
  const marker=live.map(v=>v.id).join();
  if(marker!==lastFleet){
    lastFleet=marker;
    fleet.replaceChildren(...live.map(v=>new Option(`${v.id} · ${v.spec.cargo}`,v.id)));
  }
  fleet.value=selected;
  const v=sim.vehicles.find(v=>v.id===selected);
  if(v){
    const manifest=$('manifest'),title=document.createElement('strong');
    const cargo=document.createElement('p'),line=document.createElement('p'),notes=document.createElement('p');
    title.textContent=`${v.id} · ${status[v.phase]}`;
    cargo.textContent=`${v.spec.cargo} · ${v.spec.mass} t`;
    const edge=v.edge===null?null:portMap.edges[v.edge];
    line.textContent=`P${v.priority} · ${stages[v.stage]} · ${sim.pin.get(v.terminal)[1]} · ${Math.round(v.dist)} m`;
    notes.className='manifest-note';
    const stagePlan=v.planned&&v.phase==='queued'?`Servei previst ${clock(v.planned[0])}`:'';
    const street=edge?portMap.ways[edge[2]][1]:'';
    notes.textContent=[street,stagePlan,v.note].filter(Boolean).join(' · ');
    manifest.replaceChildren(title,cargo,line,notes);
    $('issue').disabled=['done','cancelled'].includes(v.phase);
    const msg=sim.messages.findLast(m=>m.vehicle===selected);
    if(msg) $('radio-state').textContent=`${msg.id} · ${
      {pending:`en trànsit · ${clock(msg.received)}`,applied:'rebuda · confirmació en trànsit',acknowledged:'confirmada',
      rejected:'rebutjada · resposta en trànsit',declined:'rebutjada'}[msg.state]}`;
    else $('radio-state').textContent='';
  }
  renderSchedule();
  if(lastVersion!==sim.sequence)renderLogs();
  if(benchmarkRuns) renderComparison();
}
function renderSchedule(){
  const from=sim.t-360, window=1800;
  const rows=sim.resources.map(resource=>{
    const row=document.createElement('div'), label=document.createElement('strong'),track=document.createElement('div'),
      count=document.createElement('span');
    row.className='resource';track.className='timeline';count.className='num';
    label.textContent=resource.label;
    const cap=sim.capacityAt(resource);
    count.textContent=`${resource.queue.length} cua · ${cap}/${resource.capacity}`;
    function bar(start,end,lane,cls,id){
      if(end<=from||start>=from+window) return;
      const l=Math.max(0,(start-from)/window*100),r=Math.min(100,(end-from)/window*100);
      const item=document.createElement('i');item.className=cls;item.style.left=`${l}%`;
      item.style.width=`${r-l}%`;item.style.top=`${2+lane%3*7}px`;item.title=`${id} · ${clock(start)} → ${clock(end)}`;
      track.append(item);
    }
    resource.history.slice(-18).forEach((r,i)=>{
      const active=resource.active.find(a=>a.record===r);
      bar(r.from,r.end??sim.t+(active?.remaining||0),i,'work',r.v);
    });
    resource.queue.slice(0,18).forEach((v,i)=>{if(v.planned) bar(...v.planned,i,'future',v.id);});
    const now=document.createElement('i');now.className='now';now.style.left='20%';track.append(now);
    row.append(label,track,count);return row;
  });
  $('resources').replaceChildren(...rows);
}
function renderLogs(){
  lastVersion=sim.sequence;
  const filter=$('filter').value;
  const items=sim.events.filter(e=>!filter||e.type===filter).slice(-45).reverse();
  $('logs').replaceChildren(...items.map(e=>{
    const li=document.createElement('li'),time=document.createElement('time'),meta=document.createElement('div'),
      heading=document.createElement('strong'),desc=document.createElement('span');
    time.textContent=clock(e.t);heading.textContent=[e.vehicle,e.title].filter(Boolean).join(' · ');
    desc.textContent=e.detail;meta.append(heading,desc);li.append(time,meta);return li;
  }));
}
$('filter').onchange=renderLogs;
$('export').onclick=()=>{
  const data={schema:1,policy:sim.mode,summary:sim.summary(),events:sim.events,commands:sim.messages,
    assumptions:{unit:'metre/second',epsg:25831,traffic:'simulated',orthophoto:'ICGC 2025',roads:'OSM'}};
  const link=document.createElement('a');
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  link.href=url;link.download='tarragona-shift.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
};
let benchmarkRuns=null;
function renderComparison(){
  const cols=[...benchmarkRuns,sim.summary()];
  const rows=[
    ['Vehicles actius al torn',x=>x.released],['Completats',x=>x.done],
    ['Espera mitjana (min, incl. oberts)',x=>(x.wait/60).toFixed(1)],['Cua màxima',x=>x.maxQueue],
    ['Urgents fora de termini',x=>x.lateUrgent],['Distància total (km)',x=>x.km.toFixed(1)],
    ['Hores-recurs indisponibles',x=>x.lostHours.toFixed(2)],['Càlcul de rutes (ms)',x=>Math.round(x.computeMs)]
  ];
  $('comparison').querySelector('tbody').replaceChildren(...rows.map(([name,render])=>{
    const tr=document.createElement('tr');const th=document.createElement('th');
    th.scope='row';th.textContent=name;tr.append(th);
    cols.forEach(x=>tr.insertCell().textContent=render(x));return tr;
  }));
}
$('benchmark').onclick=async()=>{
  $('benchmark').disabled=true;$('bench-state').textContent='Executant tres torns…';
  const runs=[];
  for(const mode of ['baseline','independent','joint']){
    const trial=new Shift(portMap,{mode});
    while(trial.t<trial.horizon){trial.step(180);await new Promise(r=>setTimeout(r,0));}
    runs.push(trial.summary());
  }
  benchmarkRuns=runs;renderComparison();$('comparison').hidden=false;
  $('bench-state').textContent=`Tres torns de 120 min · el teu torn: ${clock(sim.t)}`;
  $('benchmark').disabled=false;
};
$('bridge-form').onsubmit=e=>{
  e.preventDefault();
  if(location.protocol==='file:'||location.hostname.endsWith('github.io')){
    $('bridge-state').textContent='Connexió disponible a la instància del servidor Go.';
    return;
  }
  bridgeKey=$('bridge-key').value.trim();$('bridge-key').value='';
  syncedId=0;commandAck=0;void bridge();
};
async function bridge(){
  if(!bridgeKey||bridgeBusy)return;
  bridgeBusy=true;
  const activeSim=sim;
  try{
    const events=activeSim.events.filter(e=>e.id>syncedId).slice(0,140);
    const response=await fetch('api/sync',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+bridgeKey},
      body:JSON.stringify({summary:activeSim.summary(),events,ack:commandAck})});
    if(!response.ok) throw new Error(`HTTP ${response.status}`);
    const data=await response.json();
    if(activeSim===sim){
      if(events.length)syncedId=events.at(-1).id;
      for(const c of data.commands||[]){
        if(c.id<=commandAck) continue;
        const m=sim.send(c.vehicle,c,{latency:c.latency||12,source:'Telegram'});
        if(!m) sim.event('radio','Ordre Telegram rebutjada','Vehicle o ordre no disponible',c.vehicle);
        commandAck=c.id;
      }
    }
    $('bridge-state').textContent=data.telegram?'Despatx i Telegram connectats.':'Despatx connectat. Bot Telegram pendent de configuració.';
  }catch(err){
    $('bridge-state').textContent=`Connexió no disponible (${err.message}).`;
    bridgeKey='';
  }finally{bridgeBusy=false;}
}
setInterval(()=>void bridge(),4000);

restart();
function animate(now){
  const dt=Math.min(.10,(now-last)/1000);
  last=now;
  if(running){
    timeCarry+=dt*Number($('speed').value);
    const advance=Math.floor(timeCarry);
    if(advance){sim.step(advance);timeCarry-=advance;}
    if(sim.t>=sim.horizon){running=false;$('play').textContent='Torn acabat';}
  }
  drawMap();
  if(lastPanel<0||now-lastPanel>280){lastPanel=now;updatePanel();}
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
