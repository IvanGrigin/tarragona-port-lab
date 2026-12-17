'use strict';
const el=id=>document.getElementById(id);
const roles=[
 ['carrier',tr('Transportista'),tr('Registra la flota, reserva una franja según la carga y entrega el pase al conductor tras la formación.')],
 ['driver',tr('Conductor'),tr('Ve en el móvil su pase, su franja y los avisos del puerto, por ejemplo cuándo salir del aparcamiento hacia el acceso.')],
 ['gate',tr('Control de acceso'),tr('Comprueba matrícula o pase y registra la entrada y la salida en el mismo puesto.')],
 ['terminal',tr('Terminal'),tr('Registra cuándo empieza y cuándo termina la carga de cada camión admitido.')],
 ['dispatcher',tr('Despachador'),tr('Consulta la ocupación por terminal, las ausencias y los eventos de entrada y salida.')]
];
let current=0,mobile=false;
function showRole(i){
  current=i;
  const [file,name,description]=roles[i];
  [...el('tabs').children].forEach((b,j)=>b.setAttribute('aria-pressed',j===i));
  el('desc').textContent=description;
  el('device').textContent=mobile?tr('Ver en ordenador'):tr('Ver en móvil');
  el('screen').alt=name+tr(' · ampliar captura');
  el('zoom').href=el('screen').src='tour/'+file+(mobile?'mob':'')+'.png';
  el('open').hidden=true;
  if(location.protocol!=='file:') fetch(file+'.html',{method:'HEAD'}).then(r=>{
    if(current===i && r.ok){el('open').href=file+'.html';el('open').hidden=false;}
  }).catch(()=>{});
}
roles.forEach(([,name],i)=>{
  const button=document.createElement('button');
  button.textContent='0'+(i+1)+'　'+name;
  button.onclick=()=>showRole(i);
  el('tabs').append(button);
});
el('device').onclick=()=>{mobile=!mobile;showRole(current);};
showRole(0);
let pair,timer;
const clockInput=el('clock');
const fmt=x=>x.toLocaleString({es:'es-ES',en:'en-GB',ru:'ru-RU'}[portLang],{maximumFractionDigits:1});
function draw(){
  const svg=el('plot'), w=svg.clientWidth||600, t=+clockInput.value, end=+clockInput.max;
  const key=el('measure').value;
  const grouped=key==='time';
  // Group by the same readiness minute, including visits completed after the horizon.
  const groups=grouped?pair.map(r=>Array.from({length:11},(_,i)=>{
    const rows=r.finished.filter(x=>Math.floor(x.ready/10)===i);
    return rows.length?rows.reduce((s,x)=>s+x.exit-x.ready,0)/rows.length:null;
  })):[];
  el('chartTitle').textContent=grouped?tr('Minutos por grupo de disponibilidad'):tr('Camiones por minuto del turno');
  svg.setAttribute('aria-label',el('chartTitle').textContent);
  clockInput.parentElement.style.display=grouped?'none':'flex';
  const value=h=>key==='all'?h.queue+h.remote+h.park:h[key];
  const top=Math.max(4,4*Math.ceil(Math.max(...(grouped?groups.flat():pair.flatMap(r=>r.history.map(value))))/4));
  const X=i=>34+(w-56)*i/end,Y=v=>220-205*v/top;
  let html='';
  for(let i=0;i<=4;i++){
    const y=Y(i*top/4),m=Math.round((grouped?110:end)*i/4);
    html+='<path stroke="#d6e0e5" d="M32 '+y+'H'+(w-20)+'"/><text x="0" y="'+(y+4)+'">'+i*top/4+'</text><text text-anchor="middle" x="'+X(grouped?end*i/4:m)+'" y="243">'+m+'</text>';
  }
  if(grouped){
    const step=(w-56)/11;
    groups.forEach((g,j)=>g.forEach((v,i)=>{
      if(v==null)return;
      html+='<rect x="'+(34+step*(i+.1+.4*j))+'" y="'+Y(v)+'" width="'+step*.38+'" height="'+(220-Y(v))+'" fill="'+(j?'#00756b':'#bb510a')+'"><title>'+i*10+'–'+(i*10+9)+' '+tr('min')+' · '+fmt(v)+' '+tr('min')+'</title></rect>';
    }));
    svg.innerHTML='<g font-size="12" fill="#334e60">'+html+'</g>';
    el('snapshot').textContent=tr('Cada pareja agrupa los mismos viajes disponibles en un intervalo de diez minutos. La altura indica el tiempo medio hasta salir.');
    return;
  }
  const snapshots=pair.map((r,j)=>{
    const at=i=>r.history[Math.min(i,r.history.length-1)];
    const points=Array.from({length:t+1},(_,i)=>X(i)+','+Y(value(at(i))));
    const color=j?'#00756b':'#bb510a';
    html+='<polyline fill="none" stroke="'+color+'" stroke-width="2.6" stroke-dasharray="'+(j?'none':'6 4')+'" points="'+points.join(' ')+'"/><circle fill="'+color+'" cx="'+X(t)+'" cy="'+Y(value(at(t)))+'" r="4"/>';
    return at(t);
  });
  svg.innerHTML='<g font-size="12" fill="#334e60">'+html+'</g>';
  el('minute').value=t+' '+tr('min');
  const [a,b]=snapshots;
  el('snapshot').textContent=tr('Actual: ')+value(a)+tr(' camiones · Port Lab: ')+value(b)+tr(' camiones. En el aparcamiento exterior: ')+b.park+tr(' · En origen: ')+b.remote+'.';
}
function pause(){
  clearInterval(timer);timer=null;el('play').textContent=tr('▶ Reproducir');
}
function play(){
  if(timer)return pause();
  if(clockInput.value===clockInput.max)clockInput.value=0;
  el('play').textContent=tr('Ⅱ Pausa');
  timer=setInterval(()=>{
    clockInput.value=+clockInput.value+2;draw();
    if(clockInput.value===clockInput.max)pause();
  },50);
}
function execute(event){
  event?.preventDefault();pause();
  const values=['seed','count','spaces','response'].map(id=>+el(id).value);
  const measures=Object.fromEntries(['pre','sea','parking','notify'].map(k=>[k,el('m-'+k).checked]));
  pair=comparePort.experiment(...values,measures,{originTravel:+el('originTravel').value,parkTravel:+el('parkTravel').value});
  const [a,b]=pair;
  el('status').textContent=tr('Resultado del turno completo · Semilla ')+values[0]+' · '+values[1]+tr(' viajes · ')+values[2]+tr(' plazas · ')+values[3]+tr(' % de respuesta');
  el('metrics').innerHTML=[['time',tr('Tiempo medio total'),tr('min')],['gateWait',tr('Espera en la puerta'),tr('min')],['queue',tr('Cola máxima en puerta'),tr('camiones')],['waiting',tr('Máximo de camiones esperando en total'),tr('camiones')],['rate',tr('Salidas en las primeras 3 h'),tr('camiones/h')]].map(([key,title,unit])=>{
    const change=a[key]?100*(b[key]/a[key]-1):null;
    return '<article>'+title+'<strong>'+fmt(a[key])+' → '+fmt(b[key])+'</strong><em>'+(change===null?'—':(change>0?'+':'')+fmt(change)+' %')+'</em> '+unit+'</article>';
  }).join('');
  const total=r=>Math.max(...r.history.map(h=>h.queue+h.remote+h.park));
  el('lot').textContent=tr('Pico total antes del control: ')+total(a)+' → '+total(b)+tr(' camiones. Ocupación máxima del aparcamiento: ')+b.park+tr(' de ')+values[2]+'. '+b.overflow+tr(' viajes esperaron en origen por falta de plaza. La espera cuenta en el tiempo medio.');
  clockInput.max=Math.max(a.history.length,b.history.length)-1;
  clockInput.value=clockInput.max;draw();
  if(event && el('measure').value!=='time' && !matchMedia('(prefers-reduced-motion: reduce)').matches)play();
}
function runStudy(){
  const names={none:'Nada',pre:'Solo acreditación previa',sea:'Solo citas SEA',seaParking:'SEA + aparcamiento',notify:'Solo aviso de salida',notifyParking:'Aviso + aparcamiento',noSea:'Todo menos SEA',all:'Todas las medidas'};
  const rows=comparePort.study(30,+el('count').value,{spaces:+el('spaces').value,response:+el('response').value,originTravel:+el('originTravel').value,parkTravel:+el('parkTravel').value});
  const pct=x=>(x=Math.round(x*10)/10||0,(x>0?'+':'')+fmt(x)+' %');
  const head=['Variante','Tiempo medio, min','Cambio (mediana)','Peor y mejor turno','Espera en la puerta, min','Espera p95, min','Cola en puerta','Esperando en total','Salidas en 3 h'];
  const td=(x,h)=>'<'+(h?'th':'td')+' style="padding:7px 9px;border-bottom:1px solid #d1dfe5;text-align:'+(h?'left':'right')+'">'+x+'</'+(h?'th':'td')+'>';
  el('studyOut').innerHTML='<table style="border-collapse:collapse;min-width:760px;font-size:14px;margin-top:10px"><thead><tr>'+head.map(x=>td(tr(x),1)).join('')+'</tr></thead><tbody>'+
    rows.map(r=>'<tr>'+td(tr(names[r.key]),1)+[fmt(r.time),pct(r.change),pct(r.max)+' … '+pct(r.min),fmt(r.gateWait),fmt(r.waitP95),fmt(r.queue),fmt(r.waiting),fmt(r.out)].map(x=>td(x)).join('')+'</tr>').join('')+
    '</tbody></table><p style="font-size:14px">'+tr('Medianas de 30 turnos con los mismos camiones en todas las variantes. Es una simulación con supuestos, no una medición.')+'</p>';
}
el('study').onclick=()=>{el('studyOut').textContent=tr('Calculando…');setTimeout(runStudy,30);};
el('settings').onsubmit=execute;
el('play').onclick=play;
clockInput.oninput=()=>{pause();draw();};
el('measure').onchange=()=>{pause();draw();};
window.addEventListener('resize',draw);
function decide(){
  const minutes=el('extra');
  if(!minutes.value || !minutes.validity.valid){el('decision').textContent=tr('Indica de 0 a 1440 minutos.');return;}
  const r=comparePort.review(+minutes.value,el('reason').value,el('verified').checked);
  el('decision').textContent=tr('Matrícula de prueba · ')+r.score+tr('/100 · Bonificación ')+tr(r.bonus?'conservada':'suspendida');
}
el('policy').oninput=decide;
execute();decide();
