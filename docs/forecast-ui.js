'use strict';
const q=id=>document.getElementById(id);
const F=PortForecast;
const text={
  tracks:['Challenges','Retos','Направления'],sea:['SEA slots','Franjas SEA','Слоты SEA'],sim:['Gate simulator','Simulador de accesos','Симулятор въезда'],method:['Model and limits','Modelo y límites','Модель и ограничения'],
  kicker:['Challenge 2 · Arrival forecast','Reto 2 · Previsión de llegadas','Задание 2 · Прогноз прибытия'],
  title:['Gate congestion planner','Planificador de congestión en accesos','Планировщик загрузки въезда'],
  intro:['Forecast truck arrivals at the gate for the next 24 hours, see where demand exceeds capacity, plan lanes and Port Police staff, and spread flexible appointments to neighbouring hours.',
    'Prevé las llegadas de camiones al acceso en las próximas 24 horas, detecta dónde la demanda supera la capacidad, planifica carriles y agentes de la Policía Portuaria y reparte las citas flexibles a horas vecinas.',
    'Прогноз прибытия грузовиков на въезд на 24 часа: где спрос превышает пропускную способность, сколько полос и сотрудников полиции порта нужно и как перенести гибкие записи на соседние часы.'],
  peak:['Peak forecast','Pico previsto','Пик прогноза'],over:['Hours over capacity','Horas sobre capacidad','Часов сверх мощности'],
  queueM:['Queue, truck-minutes','Cola, camión·min','Очередь, машино-минуты'],diesel:['Idling diesel avoided','Gasóleo al ralentí evitado','Сэкономлено дизеля на холостом ходу'],co2:['CO₂ avoided','CO₂ evitado','Предотвращено CO₂'],
  settings:['Settings','Parámetros','Параметры'],start:['Forecast start','Inicio de la previsión','Начало прогноза'],access:['Access','Acceso','Въезд'],allAccess:['All accesses','Todos los accesos','Все въезды'],
  lanes:['Open lanes','Carriles abiertos','Открытых полос'],perLane:['Trucks per hour per lane','Camiones por hora y carril','Грузовиков в час на полосу'],
  capNote:['Capacity {c} trucks per hour · {s} s per truck','Capacidad {c} camiones por hora · {s} s por camión','Пропускная способность {c} грузовиков в час · {s} с на машину'],
  dataTitle:['In-Out records','Registros In-Out','Записи In-Out'],upload:['Load a CSV file','Cargar un archivo CSV','Загрузить CSV'],useDemo:['Use demo data','Usar datos de demostración','Демо-данные'],
  private:['The file is read in this browser only. Nothing is uploaded.','El archivo se lee solo en este navegador. No se envía nada.','Файл читается только в этом браузере. Ничего не отправляется.'],
  schemaT:['CSV format','Formato CSV','Формат CSV'],
  schema:['Header row with the columns timestamp, access, direction, vehicle. Comma or semicolon. Timestamp as local port time YYYY-MM-DDTHH:MM (a time-zone suffix is ignored). Access: Eix Transversal, Reus or Llevant. Direction: in or out (entrada, sortida). Vehicle: truck, car or pedestrian (camió, turisme, vianant). Only truck entries are forecast.',
    'Fila de cabecera con las columnas timestamp, access, direction, vehicle. Coma o punto y coma. Fecha y hora local del puerto AAAA-MM-DDTHH:MM (se ignora el sufijo de zona horaria). Acceso: Eix Transversal, Reus o Llevant. Dirección: in u out (entrada, sortida). Vehículo: truck, car o pedestrian (camió, turisme, vianant). Solo se prevén entradas de camiones.',
    'Первая строка с колонками timestamp, access, direction, vehicle. Разделитель запятая или точка с запятой. Время местное, ГГГГ-ММ-ДДTЧЧ:ММ (часовой пояс игнорируется). Въезд: Eix Transversal, Reus или Llevant. Направление: in или out (entrada, sortida). Транспорт: truck, car или pedestrian (camió, turisme, vianant). Прогнозируются только въезды грузовиков.'],
  demoBadge:['Demo data: published 2025 monthly truck entries of the Port of Tarragona spread with assumed weekday and hour profiles. Not measured hourly traffic.','Datos de demostración: entradas mensuales de 2025 publicadas por el Port de Tarragona repartidas con perfiles supuestos por día y hora. No es tráfico horario medido.','Демо-данные: опубликованные месячные въезды грузовиков порта Таррагоны за 2025 год, разложенные по дням и часам по допущенным профилям. Это не измеренный почасовой трафик.'],
  fileBadge:['Your file: {n} truck entries over {d} days. Forecast from real records.','Tu archivo: {n} entradas de camiones en {d} días. Previsión con registros reales.','Ваш файл: {n} въездов грузовиков за {d} дн. Прогноз по реальным записям.'],
  fileState:['{ok} rows read · {bad} rejected','{ok} filas leídas · {bad} rechazadas','Прочитано строк: {ok} · отклонено: {bad}'],
  noTrucks:['No truck entries for this access in the file. Demo data kept.','No hay entradas de camiones para este acceso en el archivo. Se mantienen los datos de demostración.','В файле нет въездов грузовиков для этого въезда. Оставлены демо-данные.'],
  line:['line','línea','строка'],
  r_timestamp:['bad timestamp','fecha y hora no válidas','неверное время'],r_access:['unknown access','acceso desconocido','неизвестный въезд'],r_direction:['unknown direction','dirección desconocida','неизвестное направление'],r_vehicle:['unknown vehicle','vehículo desconocido','неизвестный транспорт'],r_empty:['empty file','archivo vacío','пустой файл'],
  chartK:['Next 24 hours','Próximas 24 horas','Следующие 24 часа'],chartT:['Expected truck arrivals per hour','Llegadas de camiones previstas por hora','Ожидаемые въезды грузовиков по часам'],
  lBase:['Unbooked baseline','Base sin cita','Без записи'],lBook:['Booked','Con cita','По записи'],lBand:['P10–P90','P10–P90','P10–P90'],lCap:['Gate capacity','Capacidad del acceso','Пропускная способность'],lAfter:['After staggering','Tras escalonar','После переноса'],
  hour:['Hour','Hora','Час'],baseline:['Baseline','Base','Без записи'],booked:['Booked','Con cita','По записи'],forecast:['Forecast','Previsión','Прогноз'],band:['P10–P90','P10–P90','P10–P90'],
  capacity:['Capacity','Capacidad','Мощность'],status:['Status','Estado','Статус'],lanesNeeded:['Lanes or officers needed','Carriles o agentes necesarios','Нужно полос или сотрудников'],
  overTag:['Over capacity','Sobre capacidad','Перегрузка'],okTag:['Within capacity','Dentro de capacidad','В пределах'],
  bookK:['Announced appointments','Citas anunciadas','Объявленные записи'],bookT:['SEA and terminal bookings','Citas SEA y de terminal','Записи SEA и терминалов'],
  bookNote:['Booked trucks arrive around their slot with an assumed punctuality spread. Flexible bookings may be moved up to two hours.','Los camiones con cita llegan alrededor de su franja con una dispersión de puntualidad supuesta. Las citas flexibles pueden moverse hasta dos horas.','Машины по записи приезжают около своего слота с допущенным разбросом пунктуальности. Гибкие записи можно сдвинуть до двух часов.'],
  slot:['Slot','Franja','Слот'],flexible:['Flexible','Flexible','Гибкая'],add:['Add booking','Añadir cita','Добавить запись'],
  suggest:['Suggest staggering','Proponer escalonado','Предложить перенос'],apply:['Apply moves','Aplicar cambios','Применить переносы'],reset:['Reset demo bookings','Restablecer citas de demostración','Сбросить демо-записи'],
  booking:['Booking','Cita','Запись'],state:['State','Estado','Состояние'],active:['active','activa','активна'],cancelled:['cancelled','cancelada','отменена'],
  yes:['yes','sí','да'],no:['no','no','нет'],delay30:['+30 min','+30 min','+30 мин'],cancel:['Cancel','Cancelar','Отменить'],restore:['Restore','Restaurar','Вернуть'],delay:['Delay','Retraso','Задержка'],
  from:['From','De','Было'],to:['To','A','Стало'],shift:['Shift','Desplazamiento','Сдвиг'],
  movesNone:['No move fits within ±2 h without overloading another hour.','Ningún cambio cabe en ±2 h sin sobrecargar otra hora.','Нет переноса в пределах ±2 ч без перегрузки другого часа.'],
  movesFound:['{n} flexible bookings moved, {m} minutes in total. Queue {a} → {b} truck-minutes.','{n} citas flexibles movidas, {m} minutos en total. Cola {a} → {b} camión·min.','Перенесено гибких записей: {n}, всего {m} мин. Очередь {a} → {b} машино-минут.'],
  applied:['Moves applied to the booking list.','Cambios aplicados a la lista de citas.','Переносы применены к списку записей.'],
  noOverload:['No hour exceeds capacity.','Ninguna hora supera la capacidad.','Ни один час не превышает мощность.'],
  btK:['Validation on real public data','Validación con datos públicos reales','Проверка на реальных открытых данных'],btT:['Backtest on a proxy port','Prueba retrospectiva en un puerto de referencia','Ретроспективная проверка на другом порту'],
  btNote:['Tarragona In-Out records were not available to the team. The same weekday × time-slot profile was tested on Port de Barcelona open data: average gate access time per 20-minute slot at the BDPT container depot. Trained on January–February 2026, tested on March 2026.',
    'El equipo no dispone de los registros In-Out de Tarragona. El mismo perfil día × franja se probó con datos abiertos del Port de Barcelona: tiempo medio de acceso por franja de 20 minutos en el depósito de contenedores BDPT. Entrenado con enero–febrero de 2026 y probado con marzo de 2026.',
    'Записей In-Out Таррагоны у команды нет. Тот же профиль «день недели × интервал» проверен на открытых данных порта Барселоны: среднее время прохождения въезда за 20-минутный интервал в контейнерном депо BDPT. Обучение на январе–феврале 2026, проверка на марте 2026.'],
  btModel:['Method','Método','Метод'],btMae:['Mean absolute error, min','Error absoluto medio, min','Средняя абсолютная ошибка, мин'],
  btProfile:['Weekday × slot profile (this page)','Perfil día × franja (esta página)','Профиль «день × интервал» (эта страница)'],
  btNaive20:['Last observed value, 20 min ahead','Último valor observado, 20 min antes','Последнее значение, за 20 мин'],
  btNaive3h:['Last observed value, 3 h ahead','Último valor observado, 3 h antes','Последнее значение, за 3 ч'],
  btYesterday:['Same slot yesterday','Misma franja de ayer','Тот же интервал вчера'],
  btRead:['On {n} test slots (mean access time {m} min) the profile beats the 3-hour-ahead and same-slot-yesterday baselines but not the 20-minute-ahead last value. Use the profile for planning hours ahead and the live reading for the next minutes. The target is access time at another port, not truck counts in Tarragona.',
    'En {n} franjas de prueba (tiempo medio de acceso {m} min) el perfil mejora las referencias a 3 horas y de la misma franja de ayer, pero no el último valor a 20 minutos. El perfil sirve para planificar con horas de antelación y la lectura en vivo para los minutos siguientes. La variable es el tiempo de acceso en otro puerto, no camiones en Tarragona.',
    'На {n} тестовых интервалах (среднее время въезда {m} мин) профиль точнее прогноза «последнее значение за 3 часа» и «тот же интервал вчера», но уступает последнему значению за 20 минут. Профиль подходит для планирования на часы вперёд, текущее измерение для ближайших минут. Цель здесь время въезда в другом порту, а не число грузовиков в Таррагоне.'],
  m1:['Forecast per hour = trucks without a booking + booked arrivals. Past hourly entries count all trucks, and about half of them come with a SEA booking (Port de Tarragona, October 2024), so only half of the historical mean for the same weekday and hour is added to the bookings: no truck is counted twice. The band uses the larger of the observed spread and a Poisson spread, plus the variance of booked arrivals, with a normal approximation.',
    'Previsión por hora = camiones sin cita + llegadas con cita. Las entradas horarias pasadas cuentan todos los camiones y cerca de la mitad llega con cita SEA (Port de Tarragona, octubre de 2024); por eso solo se suma a las citas la mitad de la media histórica del mismo día y hora: ningún camión se cuenta dos veces. La banda usa la mayor dispersión entre la observada y la de Poisson, más la varianza de las llegadas con cita, con aproximación normal.',
    'Прогноз на час = грузовики без записи + приезды по записи. Прошлые почасовые въезды включают все грузовики, и примерно половина из них приезжает по записи SEA (Port de Tarragona, октябрь 2024). Поэтому к записям добавляется только половина исторического среднего за тот же день недели и час: ни один грузовик не учитывается дважды. Интервал строится по большему из наблюдаемого и пуассоновского разброса плюс дисперсия приездов по записи, в нормальном приближении.'],
  m2:['Staggering visits overloaded hours in time order and moves flexible bookings to the nearest hour, up to ±2 h, where expected demand stays within capacity. It is a greedy heuristic, not a proven minimum of moved minutes.',
    'El escalonado recorre las horas sobrecargadas en orden y mueve citas flexibles a la hora más cercana, hasta ±2 h, donde la demanda esperada no supera la capacidad. Es una heurística voraz, no un mínimo demostrado de minutos desplazados.',
    'Перенос проходит перегруженные часы по порядку и сдвигает гибкие записи на ближайший час в пределах ±2 ч, где ожидаемый спрос не превышает мощность. Это жадная эвристика, минимум сдвинутых минут не доказан.'],
  m3:['Demo data, labelled as such: published monthly truck entries of the Port of Tarragona for the twelve months of 2025 (823,137 movements in and out, source: the monthly reports of the port; all trucks use Eix Transversal), spread over days with assumed weekday weights and over hours with an assumed hour-of-day profile. Punctuality of bookings, lane throughput, 2.5 L/h idling and 2.68 kg CO₂ per litre are assumptions. With the organisers\' In-Out 2025 file the same page computes the profile from real records.',
    'Datos de demostración, señalados como tales: entradas mensuales publicadas de camiones del Port de Tarragona de los doce meses de 2025 (823.137 movimientos de entrada y salida, fuente: informes mensuales del puerto; todos los camiones usan Eix Transversal), repartidas por días con pesos supuestos y por horas con un perfil horario supuesto. La puntualidad de las citas, el rendimiento por carril, 2,5 L/h al ralentí y 2,68 kg de CO₂ por litro son supuestos. Con el archivo In-Out 2025 de los organizadores la página calcula el perfil con registros reales.',
    'Демо-данные помечены: опубликованные месячные въезды грузовиков порта Таррагоны за двенадцать месяцев 2025 года (823 137 движений туда и обратно, источник: месячные отчёты порта; все грузовики идут через Eix Transversal), разложенные по дням с допущенными весами дней недели и по часам с допущенным суточным профилем. Пунктуальность, пропускная способность полосы, 2,5 л/ч на холостом ходу и 2,68 кг CO₂ на литр являются допущениями. С файлом In-Out 2025 от организаторов страница строит профиль по реальным записям.'],
  srcMonthly:['Port de Tarragona · traffic statistics','Port de Tarragona · estadísticas de tráfico','Порт Таррагоны · статистика трафика'],
  month:['Month','Mes','Месяц'],entries:['Truck entries','Entradas de camiones','Въезды грузовиков'],movements:['Movements','Movimientos','Движения'],pdf:['Source','Fuente','Источник'],
  perH:['/h','/h','/ч'],at:['at','a las','в'],kg:['kg','kg','кг'],l:['L','L','л'],none:['—','—','—']
};
const languages=['en','es','ru'];
let lang=languages.includes(localStorage.getItem('portlab.language.v2'))?localStorage.getItem('portlab.language.v2'):'en';
const L=(k,vars)=>{let s=text[k]?.[languages.indexOf(lang)]??k;if(vars)for(const [a,b] of Object.entries(vars))s=s.replaceAll('{'+a+'}',b);return s;};
const num=(n,d=0)=>Number(n).toLocaleString(lang,{maximumFractionDigits:d,minimumFractionDigits:d});
const hhmm=m=>F.fmt(m).slice(11);

let records=null,prof=F.profile(F.demoSeries()),start=F.parseTime(q('start').value);
let bookings=F.demoBookings(start,F.usualBooked(prof,start)),proposal=null;

function setProfile(){
  const access=q('access').value;
  if(records){
    const series=F.hourlyCounts(records,access);
    if(series.length){
      prof=F.profile(series);
      q('data-badge').textContent=L('fileBadge',{n:num(series.reduce((a,[,c])=>a+c,0)),d:num(series.length/24)});
      q('data-badge').classList.add('real');return;
    }
    q('file-state').textContent=L('noTrucks');
  }
  prof=F.profile(F.demoSeries());
  q('data-badge').textContent=L('demoBadge');q('data-badge').classList.remove('real');
}
const cap=()=>F.capacity(Number(q('lanes').value)||0,Number(q('per-lane').value)||0);
const service=()=>3600/Math.max(1,Number(q('per-lane').value)||1);

function render(){
  const c=cap(),rows=F.forecast(prof,start,bookings);
  const after=proposal?F.forecast(prof,start,proposal.plan):null;
  q('cap-note').textContent=L('capNote',{c:num(c),s:num(service())});
  const peak=rows.reduce((a,r)=>r.mean>a.mean?r:a,rows[0]);
  q('m-peak').textContent=`${num(peak.mean)}${L('perH')} · ${hhmm(peak.t)}`;
  q('m-over').textContent=num(rows.filter(r=>r.mean>c+1e-9).length);
  const qb=F.queue(rows.map(r=>r.mean),c),qa=after?F.queue(after.map(r=>r.mean),c):null;
  q('m-queue').textContent=qa?`${num(qb.truckMinutes)} → ${num(qa.truckMinutes)}`:num(qb.truckMinutes);
  q('m-diesel').textContent=qa?`${num(qb.idleLitres-qa.idleLitres)} ${L('l')}`:L('none');
  q('m-co2').textContent=qa?`${num(qb.co2-qa.co2)} ${L('kg')}`:L('none');
  table(q('hours'),['hour','baseline','booked','forecast','band','capacity','lanesNeeded','status'],rows.map(r=>{
    const over=r.mean>c+1e-9;
    return [hhmm(r.t),num(r.baseline,1),num(r.booked,1),num(r.mean,1),`${num(r.p10)}–${num(r.p90)}`,num(c),num(F.lanesNeeded(r.mean,service())),{text:L(over?'overTag':'okTag'),cls:over?'over':'ok'}];
  }));
  renderBookings();chart(rows,after,c);
}
function table(el,heads,rows,rowClass){
  const head=document.createElement('thead'),tr=head.insertRow();
  for(const h of heads){const th=document.createElement('th');th.scope='col';th.textContent=L(h);tr.append(th);}
  const body=document.createElement('tbody');
  rows.forEach((cells,i)=>{
    const row=body.insertRow();if(rowClass)row.className=rowClass(i);
    cells.forEach((v,j)=>{
      const cell=document.createElement(j===0?'th':'td');if(!j)cell.scope='row';
      if(v instanceof Node)cell.append(v);else if(v&&typeof v==='object'){cell.textContent=v.text;cell.className=v.cls;}else cell.textContent=v;
      row.append(cell);
    });
  });
  el.replaceChildren(head,body);
}
function button(label,fn){const b=document.createElement('button');b.type='button';b.textContent=L(label);b.onclick=fn;return b;}
function renderBookings(){
  table(q('bookings'),['booking','slot','flexible','delay','state',''],bookings.map(b=>{
    const tools=document.createElement('span');
    tools.append(button('delay30',()=>{b.delay=(b.delay||0)+30;changed();}),' ',button(b.status==='cancelled'?'restore':'cancel',()=>{b.status=b.status==='cancelled'?'active':'cancelled';changed();}));
    return [b.id,F.fmt(b.slot),L(b.flexible?'yes':'no'),b.delay?`+${b.delay} min`:'0',L(b.status),tools];
  }),i=>bookings[i].status==='cancelled'?'cancelled':'');
}
function changed(){proposal=null;q('apply').disabled=true;q('moves').replaceChildren();q('moves-state').textContent='';render();}
function chart(rows,after,c){
  const cv=q('chart'),r=cv.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1);
  cv.width=Math.round(r.width*dpr);cv.height=Math.round(r.height*dpr);
  const g=cv.getContext('2d');g.scale(dpr,dpr);
  const W=r.width,H=r.height,pad={l:34,r:8,t:10,b:22};
  const top=Math.max(c,...rows.map(x=>x.p90),...(after||[]).map(x=>x.mean))*1.08||1;
  const X=i=>pad.l+i*(W-pad.l-pad.r)/rows.length,Y=v=>H-pad.b-v/top*(H-pad.t-pad.b),bw=(W-pad.l-pad.r)/rows.length*.72;
  g.clearRect(0,0,W,H);g.font='11px ui-monospace,monospace';g.fillStyle='#a9b8cb';g.strokeStyle='#2a3a4c';
  for(let k=0;k<=4;k++){const v=top*k/4;g.beginPath();g.moveTo(pad.l,Y(v));g.lineTo(W-pad.r,Y(v));g.stroke();g.fillText(Math.round(v),2,Y(v)+4);}
  rows.forEach((x,i)=>{
    g.fillStyle='#ffffff22';g.fillRect(X(i),Y(x.p90),bw,Y(x.p10)-Y(x.p90));
    g.fillStyle='#5aa9e6';g.fillRect(X(i)+bw*.15,Y(x.baseline),bw*.7,Y(0)-Y(x.baseline));
    g.fillStyle='#ffab65';g.fillRect(X(i)+bw*.15,Y(x.mean),bw*.7,Y(x.baseline)-Y(x.mean));
    if(i%3===0){g.fillStyle='#a9b8cb';g.fillText(hhmm(x.t),X(i),H-6);}
  });
  g.strokeStyle='#ff7f80';g.setLineDash([6,4]);g.lineWidth=2;g.beginPath();g.moveTo(pad.l,Y(c));g.lineTo(W-pad.r,Y(c));g.stroke();g.setLineDash([]);
  if(after){g.strokeStyle='#fff';g.beginPath();after.forEach((x,i)=>{const px=X(i)+bw/2,py=Y(x.mean);i?g.lineTo(px,py):g.moveTo(px,py);});g.stroke();}
  cv.setAttribute('aria-label',`${L('chartT')}. ${L('lCap')} ${num(c)}.`);
}
function applyLanguage(){
  document.documentElement.lang=lang;document.title='Tarragona Port Lab | '+L('title');
  for(const el of document.querySelectorAll('[data-l]'))el.textContent=L(el.dataset.l);
  q('lang').value=lang;
  const B=F.BACKTEST;
  table(q('backtest'),['btModel','btMae'],[['btProfile',B.mae.profile],['btNaive20',B.mae.naiveLast20],['btNaive3h',B.mae.naiveLast3h],['btYesterday',B.mae.yesterday]].map(([k,v])=>[L(k),num(v,2)]));
  q('bt-read').textContent=L('btRead',{n:num(B.testSlots),m:num(B.meanMinutes,2)});
  q('bt-src').textContent=B.source;q('bt-src').href=B.url;q('src-monthly').href=F.SOURCE;
  table(q('monthly'),['month','entries','movements'],F.MONTHLY.filter(r=>r[0].startsWith('2025-')).map(([m,e,v])=>[m,e===null?'—':num(e),num(v)]));
  setProfile();
  if(proposal)showMoves();
  render();
}
function showMoves(){
  const c=cap(),before=F.queue(F.forecast(prof,start,bookings).map(r=>r.mean),c),after=F.queue(F.forecast(prof,start,proposal.plan).map(r=>r.mean),c);
  q('moves-state').textContent=proposal.moves.length?L('movesFound',{n:proposal.moves.length,m:proposal.movedMinutes,a:num(before.truckMinutes),b:num(after.truckMinutes)}):
    (F.forecast(prof,start,bookings).some(r=>r.mean>c+1e-9)?L('movesNone'):L('noOverload'));
  table(q('moves'),['booking','from','to','shift'],proposal.moves.map(m=>[m.id,F.fmt(m.from),F.fmt(m.to),`${m.to>m.from?'+':'−'}${m.minutes} min`]));
}
q('lang').onchange=()=>{lang=q('lang').value;localStorage.setItem('portlab.language.v2',lang);applyLanguage();};
q('start').onchange=()=>{const t=F.parseTime(q('start').value);if(t===null)return;const shift=t-start;start=t;bookings.forEach(b=>b.slot+=shift);changed();};
for(const id of ['lanes','per-lane'])q(id).oninput=changed;
q('access').onchange=()=>{setProfile();changed();};
q('file').onchange=()=>{
  const file=q('file').files[0];if(!file)return;
  const reader=new FileReader();
  reader.onload=()=>{
    const r=F.parseCSV(reader.result);
    records=r.records;
    const shown=r.errors.slice(0,5).map(e=>`${L('line')} ${e.line}: ${L('r_'+e.reason)!=='r_'+e.reason?L('r_'+e.reason):e.reason}`).join(' · ');
    q('file-state').textContent=L('fileState',{ok:num(r.records.length),bad:num(r.errorCount)})+(shown?' · '+shown:'');
    setProfile();changed();
  };
  reader.readAsText(file);
};
q('demo').onclick=()=>{records=null;q('file').value='';q('file-state').textContent='';setProfile();changed();};
q('add').onsubmit=e=>{
  e.preventDefault();const t=F.parseTime(q('add-slot').value);if(t===null)return;
  bookings.push({id:'NEW-'+String(bookings.length+1).padStart(3,'0'),slot:t,flexible:q('add-flex').checked,status:'active',delay:0});
  bookings.sort((a,b)=>a.slot-b.slot||a.id.localeCompare(b.id));changed();
};
q('suggest').onclick=()=>{proposal=F.stagger(prof,start,bookings,cap());q('apply').disabled=!proposal.moves.length;showMoves();render();};
q('apply').onclick=()=>{if(!proposal)return;bookings=proposal.plan.map(({moved,...b})=>b);proposal=null;q('apply').disabled=true;q('moves').replaceChildren();render();q('moves-state').textContent=L('applied');};
q('reset').onclick=()=>{bookings=F.demoBookings(start,F.usualBooked(prof,start));changed();};
new ResizeObserver(()=>render()).observe(q('chart'));
applyLanguage();
