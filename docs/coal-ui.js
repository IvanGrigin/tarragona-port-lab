'use strict';
const q=id=>document.getElementById(id);
const C=PortCoal;
const text={
  tracks:['Challenges','Retos','Направления'],crew:['Crew','Personal','Сотрудники'],road:['Road dispatch','Tráfico vial','Диспетчерская дорог'],method:['Model and limits','Modelo y límites','Модель и ограничения'],
  subtitle:['Moll de Catalunya · Demonstration shift','Moll de Catalunya · Turno de demostración','Moll de Catalunya · Демонстрационная смена'],
  title:['Coal operations control','Control de descarga de carbón','Управление разгрузкой угля'],
  intro:['Manage a 30,000 tonne vessel call from crane to stockyard under resource and weather limits.','Gestiona una descarga de 30.000 t desde la grúa hasta el acopio con límites de recursos y meteorología.','Проведи судно с 30 000 т угля от разгрузки кранами до склада с учётом погоды и ресурсов.'],
  start:['Start','Iniciar','Запуск'],pause:['Pause','Pausa','Пауза'],advance:['+30 min','+30 min','+30 мин'],reset:['Reset','Reiniciar','Сброс'],
  unloaded:['Unloaded from vessel','Descargado del buque','Снято с судна'],massleft:['Still on board','A bordo','Осталось на судне'],
  eta:['Projected completion','Fin previsto','Прогноз окончания'],delay:['Projected delay','Retraso previsto','Прогноз опоздания'],cost:['Cost to date','Coste acumulado','Расходы к текущему моменту'],
  station:['Terminal status','Estado de la terminal','Состояние терминала'],weather:['Weather and resources','Meteorología y recursos','Погода и ресурсы'],
  intervene:['Inject an incident','Añadir incidencia','Добавить событие'],storm:['Wind surge','Ráfagas de viento','Усиление ветра'],
  crane:['Crane failure','Avería de grúa','Отказ крана'],tanker:['Empty tanker','Cisterna vacía','Пустая поливальная машина'],
  belt:['Conveyor outage','Fallo de cinta','Отказ конвейера'],abs:['Absent operator','Operador ausente','Нет оператора'],
  flow:['Material flow','Flujo de material','Поток материала'],port:['Port of Tarragona','Puerto de Tarragona','Порт Таррагоны'],
  georef:['Tarragona orthophoto','Ortofoto de Tarragona','Ортофото Таррагоны'],schem:['Flow diagram is schematic','Esquema de flujo ilustrativo','Схематическое отображение потока'],
  planning:['Forward planning','Planificación anticipada','Планирование вперёд'],choices:['Compare plans','Comparar planes','Сравнение планов'],
  forecastNote:['Only weather already announced in this shift is used. Unannounced incidents are excluded.','Solo se usa el pronóstico ya anunciado durante el turno. Se excluyen las incidencias sin aviso.','Модель учитывает только уже объявленный прогноз. Необъявленные инциденты ей неизвестны.'],
  doForecast:['Forecast from now','Prever desde ahora','Прогноз из текущего состояния'],
  production:['Production and dust','Producción y polvo','Выработка и пыль'],journal:['Shift events','Eventos del turno','События смены'],
  plot:['Orange · cumulative coal offloaded. Blue · relative dust index. Dashed · simulated threshold.','Naranja · carbón descargado. Azul · índice de polvo. Discontinua · umbral simulado.','Оранжевый — выгруженный уголь. Синий — индекс пыли. Пунктир — порог модели.'],
  scenario:['Scenario settings','Configuración del escenario','Настройки сценария'],mass:['Coal (t)','Carbón (t)','Уголь (т)'],actual:['Arrival after 06:00 (min)','Llegada después de las 06:00 (min)','Прибытие после 06:00 (мин)'],
  deadline:['Deadline after 06:00 (min)','Plazo después de las 06:00 (min)','Дедлайн после 06:00 (мин)'],
  strategy:['Strategy','Estrategia','Стратегия'],forecastMode:['Forecast-led','Con pronóstico','С прогнозом'],reactive:['Reactive','Reactiva','Реактивная'],fixed:['Fixed plan','Plan fijo','Фиксированный план'],
  apply:['Start new scenario','Iniciar escenario nuevo','Начать новый сценарий'],repro:['Identical conditions','Condiciones idénticas','Одинаковые условия'],experiment:['Policy experiment','Experimento de políticas','Эксперимент со стратегиями'],
  experimentNote:['All three policies replay the same vessel, weather and failures. Manual operating decisions are excluded from the comparison.','Las tres políticas repiten el mismo buque, clima e incidencias. Las decisiones manuales quedan fuera de la comparación.','Все три стратегии воспроизводят одно судно, одну погоду и одни отказы. Ручные решения не участвуют в сравнении.'],
  replay:['Replay all policies','Repetir todas las políticas','Прогнать все стратегии'],export:['Export shift JSON','Exportar turno JSON','Скачать журнал JSON'],
  calc:['Mass is conserved across vessel, hopper, truck loads, loader buffer, stockyard and dispatched material. Cranes respect buffer capacity, a weather multiplier, qualified staffing and the simulated dust budget. The planner tests three policies on a clone and ranks feasible outcomes by modelled cost.','La masa se conserva entre buque, tolva, camiones, pulmón, acopio y material expedido. Las grúas respetan capacidad, clima, personal y límite simulado de polvo. El planificador prueba tres opciones y ordena los resultados admisibles por coste.','Масса сохраняется в судне, бункере, кузовах, буфере погрузчиков, на складе и в вывезенном угле. Краны ограничены ёмкостями, погодой, квалификацией и индексом пыли. Планировщик проверяет три режима на копии состояния и ранжирует допустимые варианты по стоимости.'],
  limits:['All fleet sizes, operating thresholds, the storage slice and cost rates are demonstration assumptions. The relative dust index is not PM10 or PM2.5. The selected plan is best only among tested controls with the available forecasts.','Los recursos, umbrales, espacio y costes son supuestos de demostración. El índice de polvo no es PM10 ni PM2.5. El plan es el mejor entre los controles evaluados.','Ресурсы, пороги, выделенная ёмкость и тарифы заданы для демонстрации. Показатель пыли безразмерный. Рекомендация лучшая среди проверенных вариантов при доступном прогнозе.'],
  source:['Tarragona Port Authority · Minerals','Autoridad Portuaria de Tarragona · Minerales','Порт Таррагоны · Минеральные грузы'],guide:['Bulk handling guide','Guía de manipulación de graneles','Руководство по сыпучим грузам'],
  wind:['Wind / gusts','Viento / rachas','Ветер / порывы'],humidity:['Humidity','Humedad','Влажность'],dust:['Dust index / limit','Índice de polvo / límite','Пыль / порог'],water:['Water stock','Reserva de agua','Запас воды'],diesel:['Diesel used','Gasóleo utilizado','Дизель израсходован'],
  cranes:['Cranes','Grúas','Краны'],staff:['Workers on tasks','Personal en tareas','Сотрудники на операциях'],loaders:['Loaders','Palas cargadoras','Погрузчики'],tankers:['Water trucks','Cisternas','Поливальные машины'],
  vessel:['Vessel','Buque','Судно'],hopper:['Hopper','Tolva','Бункер'],travel:['Truck loads','Cargas en ruta','Уголь в кузовах'],stock:['Processed','Procesado','Обработано'],
  waterPlan:['Early water and fuel','Agua y combustible por anticipado','Раннее пополнение воды и топлива'],reserve:['Water, fuel and relief operator','Agua, combustible y relevo','Вода, топливо и сменный оператор'],
  select:['Apply plan','Aplicar plan','Применить план'],recommended:['Recommended','Recomendado','Рекомендован'],mark:['Plan applied','Plan aplicado','План применён'],
  stop:['Finished','Finalizado','Завершено'],none:['No events yet','Aún sin eventos','Событий пока нет'],window:['Beyond planning window','Fuera del horizonte','За пределами горизонта'],
  forecastEvent:['Weather forecast announced','Pronóstico anunciado','Прогноз погоды объявлен'],
  late:['Delay','Retraso','Опоздание'],processed:['Processed coal','Carbón procesado','Уголь обработан'],
  euros:['Total cost','Coste total','Полная стоимость'],perT:['Cost per tonne','Coste por tonelada','Стоимость тонны'],
  maxq:['Peak truck queue','Cola máxima de camiones','Пиковая очередь'],limit:['Dust-limit intervals','Intervalos sobre el límite','Интервалы выше порога пыли'],
  shortage:['Stopped crane minutes','Minutos sin descarga','Минуты простоя разгрузки'],waterUsed:['Water used','Agua utilizada','Израсходовано воды'],
  roadEvent:['Haul road closed','Vía de acarreo cerrada','Перекрыта дорога вывоза'],ship:['Delay vessel','Retrasar buque','Задержать судно'],
  roster:['Shift roster and assignments','Turnos y asignaciones','Смены и назначения'],equipment:['Equipment','Equipo','Техника'],
  operator:['Operator','Operario','Оператор'],workers:['qualified workers','personas cualificadas','сотрудников в бригаде'],
  maintenance:['Maintenance','Mantenimiento','Техобслуживание'],fuel:['Fuel service','Repostaje','Заправка'],
  slow:['Loader slowdown','Ralentización de carga','Снижение скорости погрузчиков'],pauseEvent:['Scheduled break','Descanso programado','Плановый перерыв'],work:['Qualified assignments','Asignaciones cualificadas','Назначения по квалификации']
};
const languages=['en','es','ru'];
let lang=languages.includes(localStorage.getItem('portlab.language.v2'))?localStorage.getItem('portlab.language.v2'):'en';
const L=k=>text[k]?.[languages.indexOf(lang)]??k;
const number=(n,d=0)=>Number(n).toLocaleString(lang,{maximumFractionDigits:d});
const money=n=>new Intl.NumberFormat(lang,{style:'currency',currency:'EUR',maximumFractionDigits:0}).format(n);
const unit=(n,u,d=0)=>number(n,d)+' '+u;
const stamp=t=>t===null?L('window'):C.clock(t);
const options=['fixed','reactive','forecast'];
const keyFor=id=>id==='forecast'?'forecastMode':id==='water'?'waterPlan':id;
let s=C.create(),running=false,plans=null,comparison=null,lastPreview=C.forecast(s),clockMark=0;

function applyLanguage(){
  document.documentElement.lang=lang;
  document.title='Tarragona Port Lab | '+L('title');
  for(const el of document.querySelectorAll('[data-l]'))el.textContent=L(el.dataset.l);
  q('lang').value=lang;
}
q('lang').onchange=()=>{
  lang=q('lang').value; localStorage.setItem('portlab.language.v2',lang);
  applyLanguage();render();
};

function fillList(id,rows){
  q(id).replaceChildren(...rows.flatMap(([label,value])=>{
    const dt=document.createElement('dt'),dd=document.createElement('dd');
    dt.textContent=L(label);dd.textContent=value;return [dt,dd];
  }));
}

function draw(){
  const c=q('chart'), rect=c.getBoundingClientRect();
  if(rect.width<30)return;
  const scale=Math.min(2,window.devicePixelRatio||1),w=rect.width,h=rect.height;
  c.width=w*scale;c.height=h*scale;
  const ctx=c.getContext('2d');ctx.scale(scale,scale);
  const x=at=>42+at/Math.max(1500,s.t)*(w-79);
  const y=ratio=>h-22-ratio*(h-33);
  for(const k of [0,.25,.5,.75,1]){
    ctx.strokeStyle='#354253';ctx.beginPath();ctx.moveTo(42,y(k));ctx.lineTo(w-37,y(k));ctx.stroke();
    ctx.fillStyle='#a9b8cb';ctx.font='10px sans-serif';ctx.fillText(number(s.c.mass*k),0,y(k)+3);
    ctx.fillText(number(k*120),w-32,y(k)+3);
  }
  ctx.strokeStyle='#9fb5cb';ctx.setLineDash([5,4]);ctx.beginPath();ctx.moveTo(42,y(s.c.dustLimit/120));ctx.lineTo(w-37,y(s.c.dustLimit/120));ctx.stroke();ctx.setLineDash([]);
  for(const [color,f] of [['#ffab65',p=>p.unloaded/s.c.mass],['#8accff',p=>p.dust/120]]){
    ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x(0),y(0));
    for(const p of s.history)ctx.lineTo(x(p.at),y(f(p)));
    ctx.stroke();
  }
  ctx.fillStyle='#a9b8cb';ctx.fillText('06:00',42,h-4);ctx.fillText(C.clock(Math.max(1500,s.t)),w-83,h-4);
  c.setAttribute('aria-label',L('plot'));
}
new ResizeObserver(draw).observe(q('chart'));

function renderOptions(){
  q('options').replaceChildren(...(plans??[]).map((p,i)=>{
    const row=document.createElement('div'),title=document.createElement('strong'),meta=document.createElement('span'),button=document.createElement('button');
    row.className='coal-choice';title.textContent=L(keyFor(p.id))+(i===0?' ★ '+L('recommended'):'');
    meta.textContent=`${stamp(p.finish)} · ${money(p.cost)} · ${L('late')}: ${p.delay===null?'—':unit(p.delay,'min')}`;
    button.textContent=L('select');button.type='button';
    button.onclick=()=>{
      s.activePlan=C.plans[p.id];s.manualPlanUntil=s.t+120;
      s.decisions.push({at:s.t,manual:true,selected:p.id,choices:structuredClone(plans)});
      s.journal.push({at:s.t,type:'decision',text:p.id});plans=null;lastPreview=null;render();
    };
    const issue=document.createElement('a');issue.href='crew.html?brief='+encodeURIComponent(L(keyFor(p.id))+' · '+stamp(p.finish));issue.textContent=L('crew');issue.className='send-crew';
    row.append(title,meta,button,issue);return row;
  }));
}

function renderReport(){
  if(!comparison)return;
  const table=q('report');table.hidden=false;
  const head=document.createElement('thead'),body=document.createElement('tbody');
  const top=head.insertRow();
  for(const label of ['strategy',...options.map(keyFor)]){
    const th=document.createElement('th');th.scope='col';th.textContent=L(label);top.append(th);
  }
  const metrics=[
    ['eta',r=>stamp(r.finish)],['processed',r=>unit(r.processed,'t')],['delay',r=>r.delay===null?'—':unit(r.delay,'min')],
    ['diesel',r=>unit(r.litres,'L')],['waterUsed',r=>unit(r.water/1000,'m³',1)],['shortage',r=>unit(r.unavailable,'min')],
    ['maxq',r=>number(r.maxQueue)],['limit',r=>number(r.violations)],['euros',r=>money(r.cost)],
    ['perT',r=>r.perT===null?'—':unit(r.perT,'€/t',2)]
  ];
  for(const [label,format] of metrics){
    const row=body.insertRow(),th=document.createElement('th');th.scope='row';th.textContent=L(label);row.append(th);
    for(const r of comparison)row.insertCell().textContent=format(r);
  }
  table.replaceChildren(head,body);
}

function render(){
  const r=C.result(s);
  q('time').textContent=C.clock(s.t);q('run').textContent=L(s.finish!==null?'stop':running?'pause':'start');
  q('run').disabled=s.finish!==null||s.t>=C.END;q('advance').disabled=q('run').disabled;
  for(const button of document.querySelectorAll('[data-event]'))button.disabled=q('run').disabled||(button.dataset.event==='ship'&&s.t>=s.release);
  q('unloaded').textContent=unit(r.unloaded,'t');q('left').textContent=unit(r.remaining,'t');
  const current=s.finish??lastPreview?.[0]?.finish;
  q('eta').textContent=current===undefined?'—':stamp(current);
  q('delay').textContent=Number.isFinite(current)?unit(Math.max(0,current-s.c.deadline),'min'):'—';
  q('total').textContent=money(r.cost);q('rate').textContent=unit(s.last?.rate??0,'t/h');
  q('shift-roster').replaceChildren(...[0,1,2].map(shift=>{
    const item=document.createElement('div'),label=document.createElement('strong'),meta=document.createElement('small');
    label.textContent=C.clock(shift*480)+'–'+C.clock((shift+1)*480);
    meta.textContent=s.workers.filter(w=>w.shift===shift).length+' '+L('workers');
    item.append(label,meta);return item;
  }));
  const schedule=q('equipment-crew'),scheduleRows=document.createElement('tbody');
  for(const [unit,operator] of Object.entries(s.last?.allocated??{})){
    const row=scheduleRows.insertRow();row.insertCell().textContent=unit;row.insertCell().textContent=operator;
  }
  const header=document.createElement('thead'),headerRow=header.insertRow();
  for(const name of ['equipment','operator']){
    const th=document.createElement('th');th.scope='col';th.textContent=L(name);headerRow.append(th);
  }
  schedule.replaceChildren(header,scheduleRows);
  q('bearing').style.transform=`rotate(${s.weather.direction}deg)`;
  fillList('resources-coal',[
    ['wind',`${s.weather.wind} / ${s.weather.gust} km/h`],['humidity',unit(s.weather.humidity,'%')],
    ['dust',`${number(s.dust,1)} / ${s.c.dustLimit}`],['water',unit(s.stock/1000,'m³',1)],
    ['diesel',unit(s.totals.litres,'L')],['cranes',`${s.last?.cranes??0}/3`],['loaders',`${s.last?.loaders??0}/5`],
    ['tankers',`${s.last?.water??0}/4`],['staff',`${s.last?.workers??0}/36`]]);
  const flow=[['vessel',s.remaining],['hopper',s.hopper],['travel',s.trucks.reduce((a,t)=>a+t.cargo,0)],['stock',r.processed]];
  q('flow').replaceChildren(...flow.map(([k,v])=>{
    const div=document.createElement('div'),label=document.createElement('small'),value=document.createElement('b');
    label.textContent=L(k);value.textContent=unit(v,'t');div.append(label,value);return div;
  }));
  const eventKey={forecast:'forecastEvent',weather:'wind',crane:'crane',conveyor:'belt',water:'tanker',fuel:'fuel',slow:'slow',absence:'abs',pause:'pauseEvent',ship:'ship',road:'roadEvent'};
  q('coal-log').replaceChildren(...s.journal.slice(-20).reverse().map(e=>{
    const li=document.createElement('li'),time=document.createElement('time'),content=document.createElement('span');
    time.textContent=C.clock(e.at);content.textContent=e.type==='event'?L(eventKey[e.text]??e.text):e.type==='decision'?
      L('mark')+' · '+L(keyFor(e.text)):`${L(e.type==='water'?'tankers':e.type)} · ${e.text}`;li.append(time,content);return li;
  }));
  if(!s.journal.length)q('coal-log').textContent=L('none');
  q('graph-data').textContent=`${L('dust')}: ${number(s.dust,1)} / ${s.c.dustLimit} · ${L('waterUsed')}: ${unit(r.water/1000,'m³',1)}`;
  renderOptions();renderReport();draw();
}
q('run').onclick=()=>{running=!running;render();};
q('advance').onclick=()=>{running=false;C.advance(s,30);lastPreview=C.forecast(s);plans=null;render();};
q('reset-coal').onclick=()=>{running=false;s=C.create(s.c,s.mode);plans=comparison=null;lastPreview=C.forecast(s);q('report').hidden=true;render();};
q('scenario').onsubmit=e=>{
  e.preventDefault();running=false;
  s=C.create({...s.c,mass:+q('mass').value,arrival:+q('arrival').value,deadline:+q('deadline').value,events:C.events},q('strategy').value);
  plans=comparison=null;lastPreview=C.forecast(s);q('report').hidden=true;render();
};
q('forecast').onclick=()=>{lastPreview=plans=C.forecast(s);render();};
for(const b of document.querySelectorAll('[data-event]'))b.onclick=()=>{
  const kind=b.dataset.event, value=kind==='weather'?{wind:32,gust:44,humidity:43,rain:0,direction:105}:kind==='ship'?30:kind==='absence'?1:0;
  C.intervention(s,{kind,value,until:Math.min(C.END,s.t+90)});C.advance(s,5);plans=comparison=null;lastPreview=C.forecast(s);q('report').hidden=true;render();
};
q('compare').onclick=()=>{
  comparison=options.map(mode=>{const trial=C.create(s.c,mode);C.advance(trial,C.END);return C.result(trial);});render();
};
q('save').onclick=()=>{
  const link=document.createElement('a'),payload={scenario:s.c,mode:s.mode,result:C.result(s),history:s.history,events:s.journal,decisions:s.decisions,comparison};
  const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));
  link.href=url;link.download='tarragona-coal-shift.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
function loop(now){
  if(running&&now-clockMark>130){
    clockMark=now;C.advance(s,5);
    if(s.t%30===0||s.finish){lastPreview=C.forecast(s);plans=null;}
    if(s.finish!==null||s.t>=C.END)running=false;
    render();
  }
  requestAnimationFrame(loop);
}
applyLanguage();render();requestAnimationFrame(loop);
