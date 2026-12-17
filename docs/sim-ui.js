'use strict';

const $=id=>document.getElementById(id);
const {Shift,clock,stages}=PortSim;
const L=PortLanguage.text, D=PortLanguage.detail;
const lang=$('language');
lang.value=PortLanguage.current();
PortLanguage.apply(lang.value);
const canvas=$('map'), ctx=canvas.getContext('2d');
const layer=document.createElement('canvas'), base=layer.getContext('2d');
const ortho=new Image();
ortho.src='tarragona-ortho.jpg';
let sim, running=false, timeCarry=0, selected='TG-001', hovered=null, last=performance.now();
let lastPanel=-1,lastVersion=-1,lastFleet='',baseDirty=true,bridgeKey='',bridgeBusy=false,syncedId=0;
let lastDraw='',spriteCache=null,detailTimer,detailTile=null,detailKey='';
let forcePaint=0,sessionId='';
let width=0,height=0,dpr=1, roadMode=false, pointer=null, pinch=null,lastConversation='';
const touches=new Map();
let view={x:3320,y:3560,z:0};
const mapW=portMap.bbox[2]-portMap.bbox[0], mapH=portMap.bbox[3]-portMap.bbox[1];
const stack=new Map();
const roadGrid=new Map(),cellSize=128;
function gridKey(x,y){return `${x}:${y}`;}
function gridRange(minX,minY,maxX,maxY,fn){
  for(let x=Math.floor(minX/cellSize);x<=Math.floor(maxX/cellSize);x++)
    for(let y=Math.floor(minY/cellSize);y<=Math.floor(maxY/cellSize);y++)fn(gridKey(x,y));
}
portMap.edges.forEach(([a,b],i)=>{
  const A=portMap.nodes[a], B=portMap.nodes[b];
  gridRange(Math.min(A[0],B[0]),Math.min(A[1],B[1]),Math.max(A[0],B[0]),Math.max(A[1],B[1]),key=>{
    if(!roadGrid.has(key)) roadGrid.set(key,[]);
    roadGrid.get(key).push(i);
  });
});
function nearbyRoads(x1,y1,x2,y2){
  const [minX,maxY]=world(x1,y1),[maxX,minY]=world(x2,y2);
  const items=new Set();
  gridRange(minX,minY,maxX,maxY,key=>roadGrid.get(key)?.forEach(i=>items.add(i)));
  return items;
}
// Colour shows the cargo class; priority 70+ is drawn as an orange outline.
const CARGO_COLORS={standard:'#8accff',grain:'#f2c94c',meal:'#c99a62',oil:'#8fdc7c',chilled:'#78e2ea',inspection:'#d3a4ff',urgent:'#ff8a8c'};
const color=v=>CARGO_COLORS[v.kind]||'#8accff';
function renderLegend(){
  $('cargo-legend').replaceChildren(...Object.entries(PortSim.vehicles).map(([kind,spec])=>{
    const item=document.createElement('span'),sw=document.createElement('i');
    sw.className='swatch';sw.style.background=CARGO_COLORS[kind];item.append(sw,' '+L(spec.cargo));return item;
  }));
}
const shown=v=>!['scheduled','staged','done','cancelled'].includes(v.phase);
const status={scheduled:'Programat',staged:'En espera exterior',driving:'En ruta',queued:'En cua',servicing:'En servei',hold:'Aturat',blocked:'Ruta tallada',done:'Completat',cancelled:'Cancel·lat'};
const [dest, fleet]=[$('destination'),$('fleet')];
dest.replaceChildren(...portMap.terminals.map(t=>new Option(L(t[1]),t[0])));
$('policy').value='manual';

function xy([x,y]){return [width/2+(x-view.x)*view.z,height/2-(y-view.y)*view.z];}
function world(x,y){return [view.x+(x-width/2)/view.z,view.y-(y-height/2)/view.z];}
function sizeMap(){
  const bounds=canvas.getBoundingClientRect();
  width=bounds.width;height=bounds.height;
  dpr=Math.min(2,window.devicePixelRatio||1);
  canvas.width=layer.width=Math.round(width*dpr);
  canvas.height=layer.height=Math.round(height*dpr);
  if(!view.z) view.z=minZoom();
  clampView();scheduleTile();
}
// The map always covers the canvas: no zooming out past the port, no dragging into empty space,
// and no zooming in beyond the street-detail scale (about 24 m across the shorter side).
function minZoom(){return Math.max(width/mapW,height/mapH);}
function maxZoom(){return Math.max(minZoom(),Math.min(width,height)/24);}
function clampView(){
  if(!width||!height)return;
  view.z=Math.min(maxZoom(),Math.max(minZoom(),view.z||minZoom()));
  const hw=width/2/view.z,hh=height/2/view.z;
  view.x=Math.min(mapW-hw,Math.max(hw,view.x));
  view.y=Math.min(mapH-hh,Math.max(hh,view.y));
  baseDirty=true;
}
// Back to the overview scale; a selected truck on the road stays in view.
function resetCamera(){
  const v=sim?.fleet.get(selected);
  const [x,y]=v&&shown(v)?sim.position(v):[mapW/2,mapH/2];
  view={x,y,z:minZoom()};
  clampView();scheduleTile();
}
function zoom(factor,x=width/2,y=height/2){
  const before=world(x,y);
  view.z=Math.max(minZoom(),Math.min(maxZoom(),view.z*factor));
  const after=world(x,y);
  view.x+=before[0]-after[0];view.y+=before[1]-after[1];
  clampView();scheduleTile();
}
function scheduleTile(){
  clearTimeout(detailTimer);
  if(location.protocol==='file:'||!width||view.z<.72||view.z>9)return;
  detailTimer=setTimeout(()=>{
    const [left,top]=world(-80,-80),[right,bottom]=world(width+80,height+80);
    const box=[left,bottom,right,top].map(x=>Math.round(x/8)*8);
    const key=box.join(':');
    if(key===detailKey)return;
    detailKey=key;
    const metres=box[2]-box[0],northing=box[3]-box[1];
    if(metres<=0||northing<=0)return;
    const scale=Math.min(4,1600/metres,1600/northing);
    const bbox=box.map((v,i)=>v+portMap.bbox[i%2]);
    const query=new URLSearchParams({SERVICE:'WMS',VERSION:'1.3.0',REQUEST:'GetMap',
      LAYERS:'ortofoto_25cm_color_2025',STYLES:'',CRS:'EPSG:25831',BBOX:bbox.join(','),
      WIDTH:Math.max(1,Math.round(metres*scale)),HEIGHT:Math.max(1,Math.round(northing*scale)),FORMAT:'image/jpeg'});
    const img=new Image();
    img.onload=()=>{if(key===detailKey){detailTile={img,box};baseDirty=true;}};
    img.onerror=()=>{if(key===detailKey)detailKey='';};
    img.src='https://geoserveis.icgc.cat/servei/catalunya/orto-territorial/wms?'+query;
  },210);
}
function mapBase(){
  if(!baseDirty||!width) return;
  baseDirty=false;
  base.setTransform(dpr,0,0,dpr,0,0);
  base.fillStyle='#132a3e';base.fillRect(0,0,width,height);
  if(view.z<9&&ortho.complete&&ortho.naturalWidth){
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
    if(detailTile) {
      const [l,b,r,t]=detailTile.box,[px,py]=xy([l,t]);
      base.drawImage(detailTile.img,px,py,(r-l)*view.z,(t-b)*view.z);
    }
    base.fillStyle='#0b1c2a43';base.fillRect(0,0,width,height);
  }
  const roads=nearbyRoads(-width*.55,-width*.55,width*1.55,height+width*.55);
  const seen=new Set(),features=[];
  for(const i of roads){
    const [a,b,w,,,priv,lanes]=portMap.edges[i];
    if(priv&&view.z<.18)continue;
    const key=a<b?`${a}:${b}`:`${b}:${a}`;
    if(seen.has(key))continue;
    seen.add(key);
    const effective=Math.max(lanes,sim.edgeReverse[i]>=0?2:1);
    features.push([xy(portMap.nodes[a]),xy(portMap.nodes[b]),effective,priv]);
  }
  const close=view.z>=1.8;
  function paintRoads(stroke,weight,dash=[],multilane=false){
    base.strokeStyle=stroke;base.lineCap=dash.length?'butt':'round';base.setLineDash(dash);
    if(!close){
      base.lineWidth=weight;base.beginPath();
      for(const [a,b] of features){base.moveTo(...a);base.lineTo(...b);}
      base.stroke();
    }else{
      for(const [a,b,lanes] of features){
        if(multilane&&lanes<2)continue;
        base.lineWidth=weight>1?(lanes*3.25+weight-2)*view.z:Math.max(1,view.z*.10);
        base.beginPath();base.moveTo(...a);base.lineTo(...b);base.stroke();
      }
    }
    base.setLineDash([]);
  }
  if(close){
    if(view.z>=9){base.fillStyle='#152333';base.fillRect(0,0,width,height);}
    paintRoads('#8d9ba4',3.3);
    paintRoads('#313f4b',2);
    paintRoads('#e4e6d9',.1,[2.7*view.z,5.4*view.z],true);
  } else paintRoads(view.z>.35?'#c9e6ff5e':'#c9e6ff3b',view.z>.35?1.15:.8);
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
  const picked=sim.fleet.get(selected);
  if(picked&&shown(picked)){
    const path=[xy(sim.position(picked))];
    if(picked.edge!==null) path.push(xy(portMap.nodes[portMap.edges[picked.edge][1]]));
    for(const i of picked.route.slice(picked.routeCursor||0)) path.push(xy(portMap.nodes[portMap.edges[i][1]]));
    polyline(path,'#081521',6);
    polyline(path,'#ffb778',3);
  }
  for(const [name,p] of portMap.pins) marker(p,name.includes('(D)')?`${L(name)} · ${L('posició aproximada')}`:L(name),name.includes('(D)')?'#ffd166':'#f8f2e7',4);
  marker(portMap.nodes[portMap.gates.entry],L('Control Eix · camions'),'#fff',6,-25);
  if(sim.stress&&view.z<.8)portMap.origins.forEach(([name,node],i)=>{
    const staged=Math.max(0,sim.staging[i].length-sim.stagingCursor[i]);
    if(staged)marker(portMap.nodes[node],`${name} · ${staged.toLocaleString(PortLanguage.current())}`,'#ffd7a7',5,-20);
  });
  for(const [id,labelText,node] of portMap.terminals){
    const r=sim.byResource.get(id);
    marker(portMap.nodes[node],`${L(labelText)} · ${r.queue.length}`,sim.capacityAt(r)?'#9ed7ff':'#ff9193',5);
  }
  stack.clear();
  const plot=[];
  if(!spriteCache||spriteCache.tick!==sim.t||spriteCache.sim!==sim){
    const index=new Map();
    for(const v of sim.vehicles){
      if(!shown(v))continue;
      const pos=sim.position(v),key=gridKey(Math.floor(pos[0]/cellSize),Math.floor(pos[1]/cellSize));
      if(!index.has(key))index.set(key,[]);
      index.get(key).push([v,pos]);
    }
    spriteCache={tick:sim.t,sim,index};
  }
  const [left,top]=world(-50,-50),[right,bottom]=world(width+50,height+50);
  const visible=[];
  gridRange(left,bottom,right,top,key=>spriteCache.index.get(key)?.forEach(item=>visible.push(item)));
  for(const [v,pos] of visible){
    const [x,y]=xy(pos);
    if(x < -25||y < -25||x>width+25||y>height+25) continue;
    if(v.edge===null||(sim.stress&&view.z<.65)){
      const key=v.edge===null?'node'+v.node:`screen:${Math.floor(x/28)}:${Math.floor(y/28)}`;
      const same=stack.get(key);
      if(same){same.count++;if(v.id===selected||v.id===hovered) same.v=v;continue;}
      const item={v,x,y,angle:-pos[2],count:1};
      stack.set(key,item);plot.push(item);
    }else plot.push({v,x,y,angle:-pos[2],count:1});
  }
  for(const item of plot){
    const {v,x,y,angle,count}=item;
    const pick=v.id===selected||v.id===hovered;
    const w=Math.max(pick?13:9,v.spec.size[1]*view.z),h=Math.max(pick?6:5,v.spec.size[2]*view.z);
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    ctx.fillStyle=color(v);ctx.strokeStyle='#122031';ctx.lineWidth=1.5;
    if(view.z>=3){
      ctx.fillStyle='#101922';
      for(const axle of [-.35,.20,.35]){
        ctx.fillRect(w*axle-h*.22,-h*.59,h*.44,h*.19);
        ctx.fillRect(w*axle-h*.22,h*.40,h*.44,h*.19);
      }
      ctx.fillStyle=color(v);
      ctx.fillRect(-w*.5,-h*.5,w*.72,h);
      ctx.fillRect(w*.26,-h*.46,w*.24,h*.92);
      ctx.fillStyle='#263a49';ctx.fillRect(w*.38,-h*.33,w*.06,h*.66);
    }else {ctx.fillRect(-w*.5,-h*.5,w,h);ctx.strokeRect(-w*.5,-h*.5,w,h);}
    ctx.fillStyle='#152a3a';ctx.fillRect(w*.20,-h*.34,w*.12,h*.68);
    if(v.priority>=70){ctx.strokeStyle='#ffab65';ctx.lineWidth=2;ctx.strokeRect(-w*.5-1,-h*.5-1,w+2,h+2);}
    if(pick){ctx.strokeStyle='#fff';ctx.lineWidth=1;ctx.strokeRect(-w*.5-3,-h*.5-3,w+6,h+6);}
    ctx.restore();
    if(count>1) label(String(count),x,y,'#fff',-20);
    else if(pick) label(v.id,x,y,'#ffbd87',10);
  }
  canvas.targets=plot;
  const tick=[.25,.5,1,2,5,10,20,50,100,200,500,1000,2000].find(x=>x*view.z>=56)||2000;
  $('scale').firstElementChild.style.width=`${Math.round(tick*view.z)}px`;
  $('map-layer').textContent=' '+L(view.z>=9?'Detall vectorial · metres':'Ortofoto 2025 · ETRS89 / UTM 31N');
  $('scale').lastElementChild.textContent=view.z>=9?`${tick} m · ${L('Detall vectorial · metres')}`:`${tick} m`;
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
  for(const edge of nearbyRoads(x-18,y-18,x+18,y+18)){
    const [a,b,way]=portMap.edges[edge];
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
// Cooperative gestures: the page keeps one-finger and plain-wheel scrolling;
// the map moves with a mouse drag or two fingers and zooms with Ctrl/⌘ + wheel, pinch or buttons.
let hintTimer;
function gestureHint(key){
  const h=$('gesture-hint');h.textContent=L(key);h.hidden=false;
  clearTimeout(hintTimer);hintTimer=setTimeout(()=>{h.hidden=true;},1600);
}
canvas.addEventListener('touchstart',e=>{if(e.touches.length>1)e.preventDefault();},{passive:false});
canvas.addEventListener('touchmove',e=>{if(e.touches.length>1)e.preventDefault();},{passive:false});
canvas.addEventListener('pointerdown',e=>{
  const point=local(e);
  touches.set(e.pointerId,point);
  if(touches.size===1)pointer={p:point,origin:point,moved:false,touch:e.pointerType==='touch'};
  if(touches.size===2){
    const [a,b]=[...touches.values()];
    pinch={span:Math.hypot(a[0]-b[0],a[1]-b[1]),mid:[(a[0]+b[0])/2,(a[1]+b[1])/2]};
    if(pointer)pointer.moved=true;
  }
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove',e=>{
  const [x,y]=local(e);
  if(touches.has(e.pointerId))touches.set(e.pointerId,[x,y]);
  if(pinch&&touches.size===2){
    const [a,b]=[...touches.values()];
    const span=Math.hypot(a[0]-b[0],a[1]-b[1]),mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
    view.x-=(mid[0]-pinch.mid[0])/view.z;view.y+=(mid[1]-pinch.mid[1])/view.z;clampView();
    if(pinch.span>0&&span>0)zoom(span/pinch.span,...mid);
    pinch={span,mid};return;
  }
  if(pointer){
    if(Math.hypot(x-pointer.origin[0],y-pointer.origin[1])>4) pointer.moved=true;
    if(pointer.touch){
      if(pointer.moved&&!pointer.hinted){pointer.hinted=true;gestureHint('Fes servir dos dits per moure el mapa.');}
    }else if(pointer.moved){
      view.x-=(x-pointer.p[0])/view.z;view.y+=(y-pointer.p[1])/view.z;clampView();scheduleTile();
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
    tip.textContent=`${v.id} · ${L(status[v.phase])}\n${L(v.spec.cargo)} · ${L(v.spec.body)}\n${v.spec.mass} t · ${L('Prioritat')} ${v.priority}${item.count>1?' · '+L('grup')+' '+item.count:''}`;
    tip.style.left=`${Math.min(x+12,width-158)}px`;tip.style.top=`${Math.max(3,Math.min(y+12,height-74))}px`;
  }
});
canvas.addEventListener('pointerleave',()=>{hovered=null;$('tooltip').hidden=true;});
canvas.addEventListener('pointercancel',e=>{touches.delete(e.pointerId);pointer=null;pinch=null;});
canvas.addEventListener('pointerup',e=>{
  const action=pointer;pointer=null;
  touches.delete(e.pointerId);
  if(pinch){pinch=null;return;}
  if(!action||action.moved) return;
  const [x,y]=local(e);
  if(roadMode){
    const way=nearestRoad(x,y);
    if(way!==null){sim.external('closure',{way,duration:900});lastPanel=-1;}
    return;
  }
  const item=nearestVehicle(x,y);
  if(item){selected=item.v.id;activeManifest();updatePanel();}
});
canvas.addEventListener('wheel',e=>{
  if(!(e.ctrlKey||e.metaKey)){gestureHint('Per fer zoom: Ctrl o ⌘ + roda, pessic o botons +/−.');return;}
  e.preventDefault();
  // Zoom in proportion to the wheel distance, limited per event, so a trackpad burst stays smooth.
  const px=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?height:1);
  const step=Math.max(-120,Math.min(120,px));
  zoom(Math.exp(-step/(Math.abs(px)<50?150:400)),...local(e));
},{passive:false});
$('zoom-in').onclick=()=>zoom(1.34);
$('zoom-out').onclick=()=>zoom(1/1.34);
$('fit').onclick=resetCamera;
function focusVehicle(detail){
  const v=sim.fleet.get(selected);
  const [x,y]=v?sim.position(v):portMap.nodes[portMap.gates.entry];
  view={x,y,z:detail?maxZoom():Math.min(maxZoom(),Math.max(view.z,width/850))};
  clampView();scheduleTile();
}
$('detail').onclick=()=>focusVehicle(true);
$('focus-vehicle').onclick=()=>focusVehicle(false);
$('road-tool').onclick=()=>{
  roadMode=!roadMode;
  $('road-tool').setAttribute('aria-pressed',String(roadMode));
  $('map-hint').hidden=!roadMode;
  $('map-hint').textContent=L('Tria una via del mapa. Torna a clicar-la per reobrir-la.');
};
ortho.onload=()=>{baseDirty=true;};
new ResizeObserver(sizeMap).observe(canvas);

let customScenario=null,runId=0;
function restart(){
  runId++;benchmarkRuns=null;$('comparison').hidden=true;$('distance-detail').hidden=true;$('category-detail').hidden=true;
  accessRun++;$('access-table').hidden=true;$('access-state').textContent='';$('access-compare').disabled=false;
  impactRun++;$('impact-table').hidden=true;$('impact-table').replaceChildren();$('impact-state').textContent='';$('impact').disabled=false;
  $('bench-state').textContent='';forecastStamp='';alternativesStamp='';
  const quantity=Number($('workload').value);
  sim=new Shift(portMap,{mode:$('policy').value,quantity,stress:quantity===10000,scenario:customScenario??undefined});
  spriteCache=null;forcePaint++;sessionId=globalThis.crypto?.randomUUID?.()||`shift-${Date.now()}-${Math.random()}`;
  sim.step(Math.min(sim.horizon,38));selected='TG-001';running=false;timeCarry=0;
  lastVersion=-1;lastPanel=-1;lastFleet='';syncedId=0;
  $('play').textContent=L('Inicia el torn');
  $('radio-state').textContent='';
  activeManifest();
  updatePanel();
}
function activeManifest(){
  lastPanel=-1;lastConversation='';selected=selected||sim.vehicles[0]?.id;
  const v=sim.fleet.get(selected);
  if(v){$('priority').value=v.priority;$('destination').value=v.terminal;}
}
function selectAction(){
  $('priority-wrap').hidden=$('action').value!=='priority';
  $('destination-wrap').hidden=$('action').value!=='redirect';
}
$('action').onchange=selectAction;selectAction();
fleet.onchange=()=>{selected=fleet.value;activeManifest();};
$('fleet-search').oninput=()=>{
  const value=$('fleet-search').value.trim().toUpperCase();
  if(sim.fleet.has(value)){selected=value;activeManifest();}
  lastFleet='';lastPanel=-1;
};
lang.onchange=()=>{
  PortLanguage.apply(lang.value);
  $('play').textContent=L(sim.t>=sim.horizon?'Torn acabat':running?'Pausa':sim.t===38?'Inicia el torn':'Continua');
  dest.replaceChildren(...portMap.terminals.map(t=>new Option(L(t[1]),t[0])));
  activeManifest();lastFleet='';lastVersion=-1;forcePaint++;
  renderLogs();
  syncMathLinks();
  renderLegend();
};
$('radio').onsubmit=e=>{
  e.preventDefault();
  const m=sim.operator(selected,{action:$('action').value,priority:Number($('priority').value),
    terminal:dest.value,note:$('note').value.trim()},{latency:Number($('latency').value)});
  $('radio-state').textContent=m?`${m.id} · ${L('en trànsit')} · ${clock(m.received)}`:L('No es pot enviar l’ordre al vehicle seleccionat.');
  if(m) $('note').value='';
  lastPanel=-1;
};
$('play').onclick=()=>{
  if(sim.t>=sim.horizon)return;
  running=!running;$('play').textContent=L(running?'Pausa':'Continua');
};
$('step').onclick=()=>{sim.step(60);lastPanel=-1;};
$('chat-form').onsubmit=e=>{
  e.preventDefault();
  const field=$('chat-message');
  const note=field.value.trim();
  if(!note)return;
  const message=sim.operator(selected,{action:'message',note},{latency:Number($('latency').value)||12});
  if(message){field.value='';lastPanel=-1;renderConversation();}
  else $('radio-state').textContent=L('No es pot enviar l’ordre al vehicle seleccionat.');
};
function syncMathLinks(){
  document.querySelectorAll('.math-link').forEach(a=>a.href='models.html?lang='+PortLanguage.current());
}
syncMathLinks();
function renderConversation(){
  const messages=sim.conversations.get(selected)||[];
  const state=`${selected}:${PortLanguage.current()}:${sim.sequence}:${messages.length}`;
  if(state===lastConversation)return;
  lastConversation=state;
  const list=$('conversation');
  const rows=[];
  const bubble=(who,time,body,reply=false)=>{
    const row=document.createElement('li'),from=document.createElement('strong');
    if(reply)row.className='reply';
    from.textContent=`${L(who)} · ${clock(time)}`;
    row.append(from,document.createTextNode(body));return row;
  };
  if(!messages.length){
    const empty=document.createElement('li');
    empty.textContent=L('Encara no hi ha missatges amb aquest vehicle.');rows.push(empty);
  }
  for(const m of messages.slice(-12)){
    const action=D(m.order.action);
    rows.push(bubble('Despatx',m.sent,m.order.action==='message'?(m.order.note||action):
      [action,m.order.action==='priority'?m.order.priority:null,m.order.action==='redirect'?D(m.order.terminal):null,m.order.note||null]
        .filter(x=>x!=null).join(' · ')));
    if(m.state==='acknowledged'||m.state==='declined'){
      const reply=m.state==='declined'?'No puc executar aquesta ordre.':m.order.action==='message'?
        'He rebut el teu missatge.':'Entès. Ordre rebuda.';
      rows.push(bubble('Conductor',m.ackAt,L(reply),true));
    }
  }
  const sticky=list.scrollHeight-list.scrollTop-list.clientHeight<45;
  list.replaceChildren(...rows);
  if(sticky)list.scrollTop=list.scrollHeight;
}
$('reset').onclick=restart;
$('policy').onchange=restart;
$('workload').onchange=()=>{customScenario=null;restart();};
$('wind').onclick=()=>sim.external('wind',sim.wind>=20?16:24);
$('gust').onclick=()=>{const w=sim.weather;sim.external('weather',w.gust>=30?{...w,wind:Math.min(w.wind,16),gust:Math.min(w.wind,16)}:{...w,wind:Math.max(w.wind,18),gust:32});};
$('fog').onclick=()=>{const w=sim.weather;sim.external('weather',{...w,visibility:w.visibility<500?10000:150});};
$('announce').onclick=()=>sim.external('forecast',[{at:sim.t+1800,wind:23,gust:33,visibility:7000},{at:sim.t+4200,wind:15,gust:20,visibility:10000}]);
$('crane').onclick=()=>sim.external('crane',!sim.craneOff);
$('ship').onclick=()=>sim.external('ship',780);
$('add').onclick=()=>sim.external('urgent',1);
$('batch').onclick=()=>sim.operatorReplan(+($('latency').value||12));

function updatePanel(){
  const stats=sim.summary();
  $('clock').textContent=clock(sim.t);
  $('active').textContent=stats.active;
  $('done').textContent=stats.done;
  $('staged').textContent=stats.staged;
  const w=sim.weather;
  $('wind-state').textContent=`${w.wind}/${w.gust} km/h · ${(w.visibility/1000).toFixed(1)} km`;
  const query=$('fleet-search').value.trim().toUpperCase();
  const marker=`${stats.released}:${selected}:${query}:${PortLanguage.current()}`;
  if(marker!==lastFleet){
    lastFleet=marker;
    const live=[];
    for(const v of sim.vehicles){
      if((v.phase==='scheduled'&&v.id!==selected)||query&&!v.id.includes(query))continue;
      live.push(v);if(live.length>=100)break;
    }
    const picked=sim.fleet.get(selected);
    if(picked&&!live.includes(picked))live.push(picked);
    fleet.replaceChildren(...live.map(v=>new Option(`${v.id} · ${L(v.spec.cargo)}`,v.id)));
  }
  fleet.value=selected;
  const v=sim.fleet.get(selected);
  if(v){
    const manifest=$('manifest'),title=document.createElement('strong');
    const cargo=document.createElement('p'),line=document.createElement('p'),notes=document.createElement('p');
    title.textContent=`${v.id} · ${L(status[v.phase])}`;
    cargo.textContent=`${L(v.spec.cargo)} · ${L(v.spec.body)} · ${v.spec.mass} t`;
    const edge=v.edge===null?null:portMap.edges[v.edge];
    line.textContent=`P${v.priority} · ${L(stages[v.stage])} · ${L(sim.pin.get(v.terminal)[1])} · ${Math.round(v.dist)} m`;
    notes.className='manifest-note';
    const stagePlan=v.planned&&v.phase==='queued'?`${L('Servei previst')} ${clock(v.planned[0])}`:'';
    const street=edge?portMap.ways[edge[2]][1]:'';
    notes.textContent=[street,stagePlan,v.note].filter(Boolean).join(' · ');
    manifest.replaceChildren(title,cargo,line,notes);
    $('issue').disabled=['done','cancelled'].includes(v.phase);
    const msg=sim.lastMessage.get(selected);
    if(msg) $('radio-state').textContent=`${msg.id} · ${
      {pending:`${L('en trànsit')} · ${clock(msg.received)}`,applied:L('rebuda · confirmació en trànsit'),acknowledged:L('confirmada'),
      rejected:L('rebutjada · resposta en trànsit'),declined:L('rebutjada')}[msg.state]}`;
    else $('radio-state').textContent='';
  }
  renderConversation();
  renderAlternatives();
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
    label.textContent=L(resource.label);
    const cap=sim.capacityAt(resource);
    count.textContent=`${resource.queue.length} ${L('cua')} · ${cap}/${resource.capacity} · ${L(PortSim.LEVEL_NAMES[resource.alert])}`;
    row.dataset.alert=resource.alert;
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
  renderForecast();
}
let forecastStamp='';
function renderForecast(){
  const offsets=[0,1800,3600,10800];
  const stamp=`${Math.floor(sim.t/30)}:${sim.sequence}:${PortLanguage.current()}`;
  if(stamp===forecastStamp)return;
  forecastStamp=stamp;
  tableRows($('forecast-table'),['Recurs','Ara','+30 min','+1 h','+3 h'],sim.resources.map(r=>[
    L(r.label),...offsets.map(dt=>L(PortSim.LEVEL_NAMES[sim.alertAt(r,sim.t+dt)]))
  ]));
  for(const row of $('forecast-table').tBodies[0].rows)for(const [i,cell] of [...row.cells].entries())if(i){
    const level=Object.keys(PortSim.LEVEL_NAMES).find(k=>L(PortSim.LEVEL_NAMES[k])===cell.textContent);
    cell.dataset.alert=level;
  }
}
function renderLogs(){
  lastVersion=sim.sequence;
  const filter=$('filter').value;
  const items=[];
  for(let i=sim.events.length-1;i>=0&&items.length<45;i--){const e=sim.events[i];if(!filter||e.type===filter)items.push(e);}
  $('logs').replaceChildren(...items.map(e=>{
    const li=document.createElement('li'),time=document.createElement('time'),meta=document.createElement('div'),
      heading=document.createElement('strong'),desc=document.createElement('span');
    time.textContent=clock(e.t);heading.textContent=[e.vehicle,L(e.title)].filter(Boolean).join(' · ');
    desc.textContent=D(e.detail);meta.append(heading,desc);li.append(time,meta);return li;
  }));
}
$('filter').onchange=renderLogs;
$('export').onclick=()=>{
  const data={schema:1,language:PortLanguage.current(),policy:sim.mode,summary:sim.summary(),
    recording:sim.recording(),decisions:sim.decisions,events:sim.events.map(event=>({...event,sourceTitle:event.title,title:L(event.title),detail:D(event.detail)})),commands:sim.messages,
    assumptions:{unit:'metre/second',epsg:25831,traffic:'simulated',orthophoto:'ICGC 2025',roads:'OSM'}};
  const link=document.createElement('a');
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  link.href=url;link.download='tarragona-shift.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
};
let benchmarkRuns=null, comparisonCutoff=0, alternativesStamp='';
function translateReason(reason){return L(reason);}
$('vehicle-options').ontoggle=()=>{alternativesStamp='';renderAlternatives();};
$('risk-limit').onchange=()=>{alternativesStamp='';renderAlternatives();};
function renderAlternatives(){
  if(!$('vehicle-options').open)return;
  const stamp=`${selected}:${Math.floor(sim.t/15)}:${PortLanguage.current()}:${$('risk-limit').value}`;
  if(stamp===alternativesStamp)return;
  alternativesStamp=stamp;
  const v=sim.fleet.get(selected);
  const items=sim.terminalOptions(v);
  const feasible=items.filter(o=>!o.reason),limit=Number($('risk-limit').value);
  const within=feasible.filter(o=>o.risk.late<=limit);
  const pick=(within.length?within.sort((a,b)=>a.cost-b.cost):feasible.sort((a,b)=>a.risk.late-b.risk.late||a.cost-b.cost))[0];
  $('alternatives').replaceChildren(...items.map(option=>{
    const row=document.createElement('div'),heading=document.createElement('strong'),note=document.createElement('div');
    row.className='terminal-option';
    heading.textContent=L(sim.pin.get(option.id)[1])+(option===pick?` · ★ ${L(within.length?'Recomanat dins del risc':'El menys arriscat')}`:'');
    note.textContent=option.reason?translateReason(option.reason):`${L('Arribada')} ${clock(option.arrival)} · ${L('Final')} ${clock(option.finish)} · ${(option.metres/1000).toFixed(1)} km · €${option.cost.toFixed(1)}`;
    row.append(heading,note);
    if(!option.reason){
      const risk=document.createElement('div');risk.className='option-risk';
      risk.textContent=`${L('Mitjana')} ${clock(option.risk.mean)} · P95 ${clock(option.risk.p95)} · ${L('Risc de retard')} ${Math.round(option.risk.late*100)} % · ${option.fuel.toFixed(1)} L · ${(option.fuel*PortSim.FUEL.co2PerLitre).toFixed(1)} kg CO₂`;
      row.append(risk);
    }
    if(!option.reason&&option.id!==v.terminal){
      const button=document.createElement('button');button.type='button';button.textContent=L('Canvia el destí');
      button.onclick=()=>{
        sim.operator(v.id,{action:'redirect',terminal:option.id,decision:{at:sim.t,from:v.terminal,to:option.id,options:items}},
          {latency:Number($('latency').value)||12});
        alternativesStamp='';
      };
      row.append(button);
    }
    return row;
  }));
  if(!items.length)$('alternatives').textContent=L('Sense estimació per a aquesta fase.');
}
function tableRows(target,heads,data){
  const head=document.createElement('thead'),body=document.createElement('tbody');
  for(const name of heads){
    const row=head.rows[0]??head.insertRow(),th=document.createElement('th');
    th.scope='col';th.textContent=L(name);row.append(th);
  }
  for(const values of data){
    const row=body.insertRow();
    values.forEach((value,i)=>{
      const cell=document.createElement(i===0?'th':'td');if(!i)cell.scope='row';cell.textContent=value;row.append(cell);
    });
  }
  target.replaceChildren(head,body);
}
function displayMins(value){return (value/60).toFixed(1);}
function renderComparison(){
  if(!benchmarkRuns)return;
  const cols=benchmarkRuns;
  const rows=[
    ['Vehicles actius al torn',x=>x.released],['Completats',x=>x.done],['Pendent al tall',x=>x.active],
    ['Cancel·lats',x=>x.cancelled],['Dins termini',x=>x.onTime],['Fora de termini',x=>x.late],
    ['Prioritaris fora de termini',x=>x.priorityLate],['Retard acumulat (min)',x=>displayMins(x.lateSeconds)],
    ['Espera mitjana (min, incl. oberts)',x=>displayMins(x.wait)],['P50 / P95 / màx. espera (min)',x=>[x.median,x.p95,x.maxWait].map(displayMins).join(' / ')],
    ['Cua màxima',x=>x.maxQueue],['Reassignacions',x=>x.redirects],['Distància total (km)',x=>x.km.toFixed(1)],
    ['Cost simulat (€)',x=>x.cost.toFixed(0)],['Gasoil estimat (L)',x=>x.fuel.toFixed(0)],['CO₂ estimat (kg)',x=>x.co2.toFixed(0)],['Hores al ralentí',x=>x.idleHours.toFixed(1)],['Final de drenatge',x=>x.drainOpen?('> '+clock(x.drainAt)+' · '+x.drainOpen):clock(x.drainAt)]
  ];
  tableRows($('comparison'),['Mètrica','Arribada','Prioritat local','Coordinació','El teu torn'],rows.map(([name,render])=>[L(name),...cols.map(render)]));
  const baseline=new Map(cols[0].items.map(v=>[v.id,v]));
  const decisions=new Map(cols[2].decisions.map(d=>[d.vehicle,d]));
  const rowsByDistance=cols[2].items.map(v=>{
    const prior=baseline.get(v.id);
    return {v,prior,delta:v.metres-(prior?.metres??0),decision:decisions.get(v.id)};
  }).filter(x=>x.prior).sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta)).slice(0,20);
  tableRows($('distance-table'),['Vehicle','FIFO (km)','Coordinació (km)','Δ km','Decisió'],rowsByDistance.map(({v,prior,delta,decision})=>[
    v.id,(prior.metres/1000).toFixed(1),(v.metres/1000).toFixed(1),(delta/1000).toFixed(1),
    decision?`${decision.from} → ${decision.to} · ${clock(decision.appliedAt)}`:'—'
  ]));
  const classes=Object.keys(PortSim.defaultPriorities);
  tableRows($('category-table'),['Categoria','Arribada','Prioritat local','Coordinació','El teu torn'],classes.map(kind=>[
    L(PortSim.vehicles[kind].cargo),...cols.map(x=>{const k=x.byKind[kind];return k?`${k.done}/${k.total} · ${L('Fora de termini')} ${k.late}`:'—';})
  ]));
  $('bench-state').textContent=`${L('Tall de la comparació')} ${clock(comparisonCutoff)}`;
}
function scenarioToEditor(){$('scenario-json').value=JSON.stringify(sim.scenario,null,2);}
$('dispatch-scenario').ontoggle=()=>{if(!$('scenario-json').value)scenarioToEditor();};
$('scenario-default').onclick=scenarioToEditor;
$('apply-scenario').onclick=()=>{
  try{
    customScenario=PortSim.validateScenario(JSON.parse($('scenario-json').value),portMap);
    restart();$('scenario-state').textContent=L('Escenari aplicat.');
  }catch{$('scenario-state').textContent=L('Escenari no vàlid.');}
};
$('benchmark').onclick=async()=>{
  const id=++runId;
  running=false;
  $('play').textContent=L('Continua');
  const frozen=sim.recording();comparisonCutoff=frozen.cutoff;
  $('benchmark').disabled=true;$('bench-state').textContent=L('Executant quatre repeticions…');
  const external=frozen.actions.filter(a=>a.type==='external');
  const runs=[];
  try{
    for(const [index,mode] of ['baseline','independent','joint',frozen.mode].entries()){
      const trial=new Shift(portMap,{mode,scenario:frozen.scenario,actions:index===3?frozen.actions:external});
      while(trial.t<frozen.cutoff){
        if(id!==runId)return;
        trial.step(Math.min(trial.stress?40:240,frozen.cutoff-trial.t));
        await new Promise(r=>setTimeout(r,0));
      }
      const result=trial.report();
      trial.stopIntake();
      let active=result.active;
      while(active&&trial.t<trial.horizon){
        if(id!==runId)return;
        trial.step(trial.stress?20:120);
        active=trial.vehicles.some(v=>!['done','cancelled'].includes(v.phase));
        await new Promise(r=>setTimeout(r,0));
      }
      const after=trial.summary();
      result.drainAt=after.active?trial.t:Math.max(frozen.cutoff,...trial.vehicles.map(v=>v.finished??0));
      result.drainOpen=after.active;runs.push(result);
    }
    if(id===runId){
      benchmarkRuns=runs;renderComparison();$('comparison').hidden=false;
      $('distance-detail').hidden=false;$('category-detail').hidden=false;
    }
  }finally{$('benchmark').disabled=false;}
};
const incidentNames={closure:'Via tancada',wind:'Actualització de vent',weather:'Actualització meteorològica',ship:'Vaixell endarrerit',
  surge:'Pic de demanda',urgent:'+ Camió urgent',arrival:'Nova ordre de transport'};
function incidentName(item){
  const name=item.kind==='crane'?(item.value?'Grua central fora de servei':'Grua central restablerta'):incidentNames[item.kind];
  return `${clock(item.t)} · ${L(name)}${item.source==='manual'?' · '+L('Manual'):''}`;
}
let impactRun=0;
$('impact').onclick=async()=>{
  const id=++impactRun;
  running=false;$('play').textContent=L('Continua');
  const recording=sim.recording(),items=PortSim.incidentList(recording);
  $('impact').disabled=true;
  const run=async({scenario,actions})=>{
    const trial=new Shift(portMap,{mode:recording.mode,scenario,actions});
    while(trial.t<recording.cutoff){
      if(id!==impactRun)throw new Error('superseded');
      trial.step(Math.min(trial.stress?40:300,recording.cutoff-trial.t));
      await new Promise(r=>setTimeout(r,0));
    }
    return trial.report();
  };
  try{
    $('impact-state').textContent='…';
    const full=await run(recording),rows=[];
    for(const [i,item] of items.entries()){
      $('impact-state').textContent=`${i+1}/${items.length}`;
      rows.push({item,delta:PortSim.impactRow(full,await run(PortSim.withoutIncident(recording,item)))});
    }
    if(id!==impactRun)return;
    const sign=(n,d=0)=>(n>0?'+':'')+n.toFixed(d);
    tableRows($('impact-table'),['Incidència','Completats','Espera mitjana (min)','Fora de termini','Hores de recurs perdudes','Cost simulat (€)'],
      rows.map(({item,delta})=>[incidentName(item),sign(delta.done),sign(delta.wait/60,1),sign(delta.late),sign(delta.lostHours,1),sign(delta.cost)]));
    $('impact-table').hidden=false;
    $('impact-state').textContent=items.length?`${L('Tall de la comparació')} ${clock(recording.cutoff)}`:L('Sense incidències fins al tall.');
  }catch(err){if(err.message!=='superseded')$('impact-state').textContent=err.message;}
  finally{if(id===impactRun)$('impact').disabled=false;}
};
const share=()=>({occasional:Number($('occasional').value)/100,pre:Number($('pre-share').value)/100});
for(const [input,out] of [['occasional','occasional-out'],['pre-share','pre-out']])$(input).oninput=()=>{$(out).textContent=`${$(input).value} %`;};
let accessRun=0;
$('access-compare').onclick=async()=>{
  const id=++accessRun,mode=sim.mode,horizon=Math.min(sim.scenario.seconds,7200),chosen=share();
  running=false;$('play').textContent=L('Continua');$('access-compare').disabled=true;
  const run=async accreditation=>{
    const trial=new Shift(portMap,{mode,scenario:{...sim.scenario,accreditation}});
    while(trial.t<horizon){
      if(id!==accessRun)throw new Error('superseded');
      trial.step(Math.min(trial.stress?40:300,horizon-trial.t));
      $('access-state').textContent=`${Math.round(trial.t/horizon*100)} %`;
      await new Promise(r=>setTimeout(r,0));
    }
    return trial.report();
  };
  try{
    const before=await run({occasional:chosen.occasional,pre:0}),after=await run(chosen);
    if(id!==accessRun)return;
    const m=x=>(x/60).toFixed(1);
    tableRows($('access-table'),['Mètrica','Sense acreditació prèvia',`${L('Acreditats abans d’arribar')} ${Math.round(chosen.pre*100)} %`],[
      [L('Espera al control d’entrada, mitjana (min)'),m(before.gateMean),m(after.gateMean)],
      [L('Espera al control d’entrada, P95 / màx. (min)'),`${m(before.gateP95)} / ${m(before.gateMax)}`,`${m(after.gateP95)} / ${m(after.gateMax)}`],
      [L('Cua màxima al control d’entrada'),before.gatePeak,after.gatePeak],
      [L('Conductors atesos al centre d’acreditació (D)'),before.centreServed,after.centreServed],
      [L('Temps al centre d’acreditació, mitjana (min)'),m(before.centreTime),m(after.centreTime)],
      [L('Distància total (km)'),before.km.toFixed(0),after.km.toFixed(0)],
      [L('Completats'),before.done,after.done],
      [L('Espera mitjana (min, incl. oberts)'),m(before.wait),m(after.wait)],
      [L('Gasoil estimat (L)'),before.fuel.toFixed(0),after.fuel.toFixed(0)],
      [L('Targeta / ocasional / digital'),`${before.access.card} / ${before.access.none} / ${before.access.pre}`,`${after.access.card} / ${after.access.none} / ${after.access.pre}`]
    ]);
    $('access-table').hidden=false;$('access-state').textContent=`${L('Tall de la comparació')} ${clock(horizon)}`;
  }catch(err){if(err.message!=='superseded')$('access-state').textContent=err.message;}
  finally{if(id===accessRun)$('access-compare').disabled=false;}
};
$('access-apply').onclick=()=>{customScenario={...sim.scenario,accreditation:share()};restart();};
$('bridge-form').onsubmit=e=>{
  e.preventDefault();
  if(location.protocol==='file:'||location.hostname.endsWith('github.io')){
    $('bridge-state').textContent='Connexió disponible a la instància del servidor Go.';
    return;
  }
  bridgeKey=$('bridge-key').value.trim();$('bridge-key').value='';
  syncedId=0;void bridge();
};
async function bridge(){
  if(!bridgeKey||bridgeBusy)return;
  bridgeBusy=true;
  const activeSim=sim;
  try{
    const events=activeSim.events.slice(syncedId,syncedId+140);
    const response=await fetch('api/sync',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+bridgeKey},
      body:JSON.stringify({summary:activeSim.summary(),events,session:sessionId})});
    if(!response.ok) throw new Error(`HTTP ${response.status}`);
    const data=await response.json();
    if(activeSim===sim){
      if(events.length)syncedId=events.at(-1).id;

    }
    $('bridge-state').textContent=data.telegram?L('Sessió connectada. Les incidències s’envien a Telegram.'):L('Telegram està desactivat. La integració és només per enviar alertes.');
  }catch(err){
    $('bridge-state').textContent=`Connexió no disponible (${err.message}).`;
    bridgeKey='';
  }finally{bridgeBusy=false;}
}
if(location.protocol==='https:'&&!location.hostname.endsWith('github.io')){
  fetch('api/capabilities').then(r=>r.ok?r.json():{}).then(c=>{
    $('bridge-form').hidden=!c.alerts;
  }).catch(()=>{});
}
setInterval(()=>void bridge(),4000);

renderLegend();
restart();
function animate(now){
  const dt=Math.min(.10,(now-last)/1000);
  last=now;
  if(running){
    timeCarry+=dt*Number($('speed').value);
    const began=performance.now();
    while(timeCarry>=1&&sim.t<sim.horizon&&performance.now()-began<9){sim.step();timeCarry--;}
    timeCarry=Math.min(180,timeCarry);
    if(sim.t>=sim.horizon){running=false;$('play').textContent=L('Torn acabat');}
  }
  const signature=`${sim.t}:${sim.sequence}:${selected}:${hovered}:${forcePaint}`;
  if(baseDirty||lastDraw!==signature){lastDraw=signature;drawMap();}
  if(lastPanel<0||now-lastPanel>280){lastPanel=now;updatePanel();}
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
