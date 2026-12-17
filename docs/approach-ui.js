'use strict';
(()=>{
  const T={
    back:['Challenges','Retos','Направления'],forecast:['Gate forecast','Previsión de accesos','Прогноз въезда'],
    kicker:['Challenge 2 · before arrival','Reto 2 · antes de llegar','Задание 2 · до прибытия'],
    title:['Will this truck make its slot?','¿Llegará este camión a su franja?','Успеет ли грузовик в свой слот?'],
    lead:['When a truck is 20 km from the port, we predict when it reaches the terminal and act before it joins the queue: wait outside, come in, or move to another slot.','Cuando un camión está a 20 km del puerto, predecimos cuándo llegará a la terminal y actuamos antes de que se ponga en la cola: esperar fuera, entrar o cambiar de franja.','Когда грузовик в 20 км от порта, мы прогнозируем, когда он будет на терминале, и действуем до того, как он встанет в очередь: подождать снаружи, ехать или сменить слот.'],
    mapnote:['Last 20 km of each approach to Eix Transversal. Routes: OSRM, © OpenStreetMap contributors.','Últimos 20 km de cada acceso hasta Eix Transversal. Rutas: OSRM, © colaboradores de OpenStreetMap.','Последние 20 км каждого подъезда к Eix Transversal. Маршруты: OSRM, © участники OpenStreetMap.'],
    from:['Truck is 20 km out, coming from','El camión está a 20 km, viene por','Грузовик в 20 км, едет со стороны'],
    slot:['SEA slot starts at (1 hour)','La franja SEA empieza a las (1 hora)','Слот SEA начинается в (1 час)'],
    queue:['Queue at the gate now, min','Cola en el control ahora, min','Очередь на КПП сейчас, мин'],
    inside:['Gate to terminal, min','Del control a la terminal, min','От КПП до терминала, мин'],
    traffic:['Traffic factor','Factor de tráfico','Коэффициент пробок'],
    refresh:['Get live traffic','Obtener tráfico en vivo','Взять пробки сейчас'],
    open:['Open this route in Google Maps with traffic','Abrir esta ruta en Google Maps con tráfico','Открыть этот маршрут в Google Картах с пробками'],
    estimate:['Estimate: free-flow time from OpenStreetMap × traffic factor. Not live.','Estimación: tiempo sin tráfico de OpenStreetMap × factor. No es en vivo.','Оценка: время без пробок по OpenStreetMap × коэффициент. Это не живые данные.'],
    live:['Live drive time with traffic','Tiempo de viaje en vivo con tráfico','Время в пути с учётом пробок, сейчас'],
    loading:['Asking for live traffic…','Consultando el tráfico…','Запрашиваю пробки…'],
    nokey:['Live traffic is not switched on yet (no Google key on the server). Showing the estimate.','El tráfico en vivo aún no está activado (no hay clave de Google en el servidor). Se muestra la estimación.','Живые пробки ещё не включены (на сервере нет ключа Google). Показана оценка.'],
    failed:['Live traffic did not answer. Showing the estimate.','El tráfico en vivo no respondió. Se muestra la estimación.','Сервис пробок не ответил. Показана оценка.'],
    early:['Early: wait outside {wait} min','Llega pronto: esperar fuera {wait} min','Рано: подождать снаружи {wait} мин'],
    on_time:['On time: come in','A tiempo: puede entrar','Вовремя: можно ехать'],
    late:['Late: move to the {next} slot','Llega tarde: pasar a la franja de las {next}','Опаздывает: перенести на слот {next}'],
    detail:['Drive {drive} min · at the gate {gate} · at the terminal {terminal}','Viaje {drive} min · en el control {gate} · en la terminal {terminal}','В пути {drive} мин · на КПП в {gate} · на терминале в {terminal}'],
    showTraffic:['Show traffic on the map','Ver el tráfico en el mapa','Показать пробки на карте'],
    refreshTraffic:['Refresh traffic','Actualizar el tráfico','Обновить пробки'],
    hide:['Back to the route picker','Volver a elegir la ruta','Вернуться к выбору маршрута'],
    normal:['free','fluido','свободно'],slow:['slow','lento','медленно'],jam:['jam','atasco','пробка'],
    mapLoading:['Loading the traffic map…','Cargando el mapa de tráfico…','Загружаю карту пробок…'],
    mapNotEnabled:['The Google key has no access to Maps Static API yet. Enable that API in Google Cloud.','La clave de Google aún no tiene acceso a Maps Static API. Actívala en Google Cloud.','У ключа Google ещё нет доступа к Maps Static API. Включите этот API в Google Cloud.'],
    mapFailed:['The traffic map is not available right now.','El mapa de tráfico no está disponible ahora.','Карта пробок сейчас недоступна.'],
    shipsTitle:['Do we need ships?','¿Hacen falta los barcos?','Нужны ли суда?'],
    ships1:['Yes, but only as one input. Agri-food truck peaks follow vessel calls: when a grain ship berths at Aragó or Navarra, trucks come to take the cargo, and when it is late the SEA slots behind it have to move.','Sí, pero solo como un dato de entrada. Los picos de camiones agroalimentarios siguen a las escalas: cuando atraca un granelero en Aragó o Navarra llegan los camiones a cargar, y si se retrasa hay que mover las franjas SEA.','Да, но только как один из входов. Пики агрогрузовиков идут за судозаходами: пришёл зерновоз к причалам Aragó или Navarra - едут грузовики за грузом, судно опоздало - нужно двигать слоты SEA.'],
    ships2:['The port already publishes announced calls and vessel positions in its GISWEB service, so tracking ships ourselves is not needed for a pilot. Integration: read the announced berth time, shift the slots of that terminal, notify the trucks already booked. This page does not read ship data yet.','El puerto ya publica las escalas anunciadas y la situación de los barcos en su servicio GISWEB, así que para un piloto no hace falta seguir barcos por nuestra cuenta. Integración: leer la hora de atraque anunciada, mover las franjas de esa terminal y avisar a los camiones ya citados. Esta página aún no lee datos de barcos.','Порт уже публикует объявленные судозаходы и положение судов в своём сервисе GISWEB, поэтому для пилота самим отслеживать суда не надо. Интеграция: читать объявленное время швартовки, сдвигать слоты этого терминала и предупреждать уже записанные грузовики. Эта страница данные о судах пока не читает.'],
    shipsLink:['Port of Tarragona · vessel situation and announced calls','Puerto de Tarragona · situación de buques y escalas anunciadas','Порт Таррагоны · положение судов и объявленные заходы']
  };
  const langs=['en','es','ru'],$=id=>document.getElementById(id),D=ApproachData;
  let lang='en';try{const l=localStorage.getItem('portlab.language.v2');if(langs.includes(l))lang=l;}catch{}
  const L=(k,v={})=>T[k][langs.indexOf(lang)].replace(/\{(\w+)\}/g,(_,x)=>v[x]);
  const API=location.hostname.endsWith('github.io')?'https://148-135-209-108.sslip.io:34171/port-lab/api/approach':'api/approach';
  let live=null,note='',request=0,traffic=null,trafficNote='',trafficAt=null;
  function renderTraffic(){
    $('traffic').hidden=$('traffic-hide').hidden=!traffic;
    $('map').hidden=$('mapnote').hidden=!!traffic;
    $('traffic-btn').textContent=L(traffic?'refreshTraffic':'showTraffic');
    $('traffic-state').textContent=trafficNote?L(trafficNote):'';
    if(traffic)$('traffic-time').textContent=trafficAt.toLocaleTimeString(lang,{hour:'2-digit',minute:'2-digit'});
  }
  function setTraffic(blob){
    if(traffic)URL.revokeObjectURL(traffic);
    traffic=blob?URL.createObjectURL(blob):null;
    if(traffic){$('traffic-img').src=traffic;trafficAt=new Date();}
  }
  $('traffic-btn').onclick=async()=>{
    $('traffic-btn').disabled=true;trafficNote='mapLoading';renderTraffic();
    try{
      const r=await fetch(API+'/map');
      if(r.ok){setTraffic(await r.blob());trafficNote='';}
      else trafficNote=r.status===424?'mapNotEnabled':'mapFailed';
    }catch{trafficNote='mapFailed';}
    $('traffic-btn').disabled=false;renderTraffic();
  };
  $('traffic-hide').onclick=()=>{setTraffic(null);renderTraffic();};
  const route=()=>D.approaches.find(a=>a.id===$('from').value);
  const now=()=>{const d=new Date();return d.getHours()*60+d.getMinutes();};
  function drawMap(){
    const pts=D.approaches.flatMap(a=>a.line),xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),k=Math.cos(41.1*Math.PI/180);
    const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),W=640,pad=70,s=(W-2*pad)/((x1-x0)*k),H=(y1-y0)*s+2*pad;
    const P=(lon,lat)=>[pad+(lon-x0)*k*s,H-pad-(lat-y0)*s];
    const g=P(D.gate[1],D.gate[0]);
    $('map').innerHTML=`<svg viewBox="0 0 ${W} ${H.toFixed(0)}" role="img">${D.approaches.map(a=>{
      const o=P(a.origin[1],a.origin[0]);
      return `<polyline data-id="${a.id}" class="${a.id===$('from').value?'on':''}" points="${a.line.map(p=>P(...p).map(n=>n.toFixed(1)).join(',')).join(' ')}"/><text x="${o[0].toFixed(0)}" y="${(o[1]-9).toFixed(0)}" text-anchor="middle">${a.name.split(' · ').pop()}</text>`;
    }).join('')}<circle cx="${g[0]}" cy="${g[1]}" r="7" fill="#f1f5fa"/><text x="${g[0]}" y="${g[1]+24}" text-anchor="middle">Port</text></svg>`;
  }
  function render(){
    const a=route(),f=Number($('factor').value);
    $('factor-out').textContent='×'+f.toFixed(2);
    $('factor-wrap').hidden=!!live;
    const seconds=live?live.seconds:a.freeSeconds*f;
    const src=$('source');src.replaceChildren();
    if(live){
      const b=document.createElement('span');b.className='gm';b.textContent='Google Maps';
      src.append(`${L('live')} · ${new Date(live.at).toLocaleTimeString(lang,{hour:'2-digit',minute:'2-digit'})} · `,b);
    }else src.textContent=(note?L(note)+' ':'')+L('estimate');
    $('gmaps').href=`https://www.google.com/maps/dir/?api=1&origin=${a.origin.join(',')}&destination=${D.gate.join(',')}&travelmode=driving`;
    const [h,m]=$('slot').value.split(':').map(Number);
    const v=$('verdict');
    if(!Number.isFinite(h)||!$('form').checkValidity()){v.hidden=true;return;}
    v.hidden=false;
    const t=now();let slotStart=h*60+m;if(slotStart<t-720)slotStart+=1440;
    const r=Approach.predict({now:t,driveSeconds:seconds,queueMin:+$('queue').value,insideMin:+$('inside').value,slotStart});
    v.dataset.s=r.status;
    const head=document.createElement('strong'),body=document.createElement('span');
    head.textContent=L(r.status,{wait:r.wait,next:r.next===null?'':Approach.hhmm(r.next)});
    body.textContent=L('detail',{drive:Math.round(seconds/60),gate:Approach.hhmm(r.gate),terminal:Approach.hhmm(r.terminal)});
    v.replaceChildren(head,body);
  }
  function apply(){
    document.documentElement.lang=lang;$('lang').value=lang;
    document.title='Tarragona Port Lab | '+L('title');
    for(const el of document.querySelectorAll('[data-l]'))el.textContent=L(el.dataset.l);
    renderTraffic();render();
  }
  $('from').replaceChildren(...D.approaches.map(a=>new Option(`${a.name} · ${a.km} km`,a.id)));
  $('slot').value=Approach.hhmm(Math.ceil((now()+45)/30)*30);
  $('lang').onchange=()=>{lang=$('lang').value;try{localStorage.setItem('portlab.language.v2',lang);}catch{}apply();};
  $('form').oninput=render;
  $('form').onsubmit=e=>e.preventDefault();
  $('from').onchange=()=>{live=null;note='';request++;drawMap();render();};
  $('map').onclick=e=>{const id=e.target.dataset?.id;if(id){$('from').value=id;$('from').onchange();}};
  $('live').onclick=async()=>{
    const mine=++request;live=null;$('source').textContent=L('loading');
    try{
      const r=await fetch(`${API}?id=${$('from').value}`);
      if(mine!==request)return;
      if(r.ok){const d=await r.json();if(mine!==request)return;live=d;note='';}
      else note=[503,404].includes(r.status)?'nokey':'failed';
    }catch{if(mine!==request)return;note='failed';}
    render();
  };
  drawMap();apply();setInterval(render,30000);
})();
