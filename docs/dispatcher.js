'use strict';
// Dispatcher account (T-0026): port control room over /api/cab/*.
(()=>{
  const C=Cabinet,L=C.L,el=C.el,$=id=>document.getElementById(id),ROLE='dispatcher';
  C.add({
    tracks:['Challenges','Retos','Направления'],forecastNav:['Gate forecast','Previsión de acceso','Прогноз въезда'],gateNav:['Gate','Control de acceso','КПП'],carrierNav:['Carrier','Transportista','Перевозчик'],
    kicker:['Challenge 2 · Port control room','Reto 2 · Sala de control del puerto','Задание 2 · Диспетчерская порта'],title:['Dispatcher','Despachador','Диспетчер'],
    intro:["Today's visits, terminal load against capacity, gate events, carrier registrations and punctuality in one place.",'Visitas de hoy, carga de terminales frente a capacidad, eventos de acceso, registros de transportistas y puntualidad en un solo lugar.','Визиты на сегодня, загрузка терминалов против мощности, события КПП, регистрация перевозчиков и пунктуальность в одном месте.'],
    signInTitle:['Dispatcher sign-in','Acceso del despachador','Вход диспетчера'],
    kBooked:['Booked','Reservados','Забронировано'],kAccredited:['Accredited','Acreditados','Допущено'],kIn:['Inside','Dentro','На территории'],kOut:['Left','Salieron','Выехали'],kNoshow:['No-shows','No presentados','Неявки'],kLate:['Late arrivals','Llegadas tarde','Опоздания'],
    loadKicker:['Slots · Europe/Madrid time','Franjas · hora de Madrid','Слоты · время Мадрида'],loadTitle:['Terminal load by hour','Carga de terminales por hora','Загрузка терминалов по часам'],
    loadNote:['Booked trucks / capacity per hour. Click a cell to change the capacity of that hour.','Camiones reservados / capacidad por hora. Pulsa una celda para cambiar la capacidad de esa hora.','Забронировано / мощность по часам. Нажмите на ячейку, чтобы изменить мощность этого часа.'],
    visitsKicker:['Today','Hoy','Сегодня'],visitsTitle:['Visits','Visitas','Визиты'],
    logKicker:['Eix Transversal · refresh 15 s','Eix Transversal · cada 15 s','Eix Transversal · обновление 15 с'],logTitle:['Gate events','Eventos de acceso','События КПП'],
    csv:['Export In-Out CSV','Exportar CSV In-Out','Выгрузить CSV In-Out'],openForecast:['Open in forecast','Abrir en la previsión','Открыть в прогнозе'],
    csvNote:['The CSV uses the forecast.html import format: timestamp, access, direction, vehicle.','El CSV usa el formato de importación de forecast.html: timestamp, access, direction, vehicle.','CSV в формате импорта forecast.html: timestamp, access, direction, vehicle.'],
    regKicker:['One-time registration','Registro único','Единая регистрация'],regTitle:['Companies, drivers and vehicles','Empresas, conductores y vehículos','Компании, водители и машины'],
    pendingTitle:['Companies','Empresas','Компании'],problemsTitle:['Document problems','Problemas de documentación','Проблемы с документами'],
    reviewTitle:['Drivers and vehicles to approve','Conductores y vehículos por aprobar','Водители и машины на одобрение'],
    noReview:['Nothing waiting for approval.','Nada pendiente de aprobación.','Ничего не ждёт одобрения.'],
    reviewDriver:['Driver {0} · {1} …{2} · licence {3} · {4}','Conductor {0} · {1} …{2} · permiso {3} · {4}','Водитель {0} · {1} …{2} · права {3} · {4}'],
    reviewVehicle:['Tractor {0} · trailer {1} · {2} · {3}','Tractora {0} · remolque {1} · {2} · {3}','Тягач {0} · прицеп {1} · {2} · {3}'],noProblems:['No document problems.','Sin problemas de documentación.','Проблем с документами нет.'],
    msgKicker:['To carriers','A transportistas','Перевозчикам'],msgTitle:['Messages','Mensajes','Сообщения'],msgTo:['Recipient','Destinatario','Кому'],msgText:['Message','Mensaje','Текст'],send:['Send','Enviar','Отправить'],all:['All carriers','Todos los transportistas','Всем перевозчикам'],noMsgs:['No messages yet.','Aún no hay mensajes.','Сообщений пока нет.'],
    hEarly:['Early','Pronto','Раньше'],hDev:['Entry vs slot, min','Entrada vs franja, min','Въезд от слота, мин'],hRebook:['Moved','Movidas','Перенесены'],
    callIn:['Call in','Llamar','Вызвать'],callInDone:['Called in: the carrier got a message to leave the parking.','Llamado: el transportista recibió el aviso para salir del aparcamiento.','Вызван: перевозчик получил сообщение выехать с парковки.'],
    overTag:['over stay by {0} min','excede {0} min','сверх нормы {0} мин'],insideUntil:['inside, allowed until {0}','dentro, permitido hasta {0}','внутри, норма до {0}'],
    hOver:['Voluntary delays','Demoras voluntarias','Задержки по своей воле'],hFee:['Points lost','Puntos perdidos','Снято баллов'],hRel:['Reliability','Fiabilidad','Надёжность'],
    spaces:['Spaces (demo parameter)','Plazas (parámetro de la demo)','Мест (параметр демо)'],delayConfirm:['Confirm voluntary delay','Confirmar demora voluntaria','Подтвердить задержку по своей воле'],
    delayExcuse:['Excuse…','Justificar…','Признать обоснованной…'],
    riskTitle:['Risk rating: who to inspect first','Riesgo: a quién inspeccionar primero','Рейтинг риска: кого досматривать первым'],
    hWho:['Company, driver or truck','Empresa, conductor o camión','Компания, водитель или машина'],hRisk:['Risk 0–100','Riesgo 0–100','Риск 0–100'],hWhy:['Why','Motivos','Почему'],
    statsKicker:['All recorded visits','Todas las visitas registradas','Все записанные визиты'],statsTitle:['Punctuality by carrier','Puntualidad por transportista','Пунктуальность по перевозчикам'],
    hhla:["Possible incentive, not a Tarragona rule: HHLA in Hamburg counts each haulier's unused bookings and limits its peak-hour bookings the following week when no-shows are too frequent, while off-peak slots stay open.",'Posible incentivo, no es una norma de Tarragona: HHLA en Hamburgo cuenta las reservas no usadas de cada transportista y, si hay demasiadas, limita sus reservas en horas punta la semana siguiente; las horas valle siguen abiertas.','Возможный стимул, а не правило Таррагоны: HHLA в Гамбурге считает неиспользованные брони каждого перевозчика и при частых неявках ограничивает ему брони в часы пик на следующей неделе, непиковые часы остаются доступны.'],
    demoTitle:['Demo day','Día de demostración','Демо-день'],resetNote:['Restore the synthetic demo day before a presentation. All bookings, gate events, messages and registrations are replaced.','Restaura el día sintético de demostración antes de una presentación. Se sustituyen todas las reservas, eventos, mensajes y registros.','Восстановить синтетический демо-день перед показом. Все брони, события КПП, сообщения и регистрации будут заменены.'],
    reset:['Reset demo data','Restablecer datos de demostración','Сбросить демо-данные'],resetConfirm:['Replace all data with the synthetic demo day?','¿Sustituir todos los datos por el día de demostración?','Заменить все данные синтетическим демо-днём?'],
    close:['Close','Cerrar','Закрыть'],confirm:['Confirm','Confirmar','Подтвердить'],
    allStatus:['All statuses','Todos los estados','Все статусы'],allTerminals:['All terminals','Todas las terminales','Все терминалы'],allCargo:['All cargo','Toda la carga','Все грузы'],allCarriers:['All carriers','Todos los transportistas','Все перевозчики'],
    hTime:['Slot','Franja','Слот'],hPlate:['Truck','Camión','Машина'],hCarrier:['Carrier','Transportista','Перевозчик'],hCargo:['Cargo','Carga','Груз'],hTerminal:['Terminal','Terminal','Терминал'],hStatus:['Status','Estado','Статус'],hActions:['Actions','Acciones','Действия'],
    move:['Move','Mover','Перенести'],cancel:['Cancel','Cancelar','Отменить'],history:['History','Historial','История'],late:['late','tarde','опоздание'],
    moveTitle:['Move {0} to another hour','Mover {0} a otra hora','Перенести {0} на другой час'],moveHour:['New hour (free capacity only)','Nueva hora (solo con capacidad libre)','Новый час (только со свободной мощностью)'],
    moveNote:['Note to the carrier','Nota para el transportista','Записка перевозчику'],noFree:['No free hour left today at this terminal.','No quedan horas libres hoy en esta terminal.','Сегодня на этом терминале свободных часов нет.'],
    cancelTitle:['Cancel visit {0}?','¿Cancelar la visita {0}?','Отменить визит {0}?'],reason:['Reason','Motivo','Причина'],
    capTitle:['Capacity · {0} · {1}','Capacidad · {0} · {1}','Мощность · {0} · {1}'],capLabel:['Trucks per hour (0–50)','Camiones por hora (0–50)','Машин в час (0–50)'],
    approve:['Approve','Aprobar','Одобрить'],reject:['Reject','Rechazar','Отклонить'],hCompany:['Company','Empresa','Компания'],hVat:['VAT','NIF','ИНН (VAT)'],
    hVisits:['Visits','Visitas','Визиты'],hOnTime:['On time','A tiempo','Вовремя'],hLateN:['Late','Tarde','Опоздали'],hNoshow:['No-show','No presentado','Неявки'],hCancelled:['Cancelled','Cancelado','Отменено'],hTurn:['Avg. turnaround, min','Estancia media, min','Среднее время в порту, мин'],hNoshowRate:['No-show rate','Tasa de no presentación','Доля неявок'],
    noVisits:['No visits match the filters.','Ninguna visita coincide con los filtros.','Нет визитов по этим фильтрам.'],noEvents:['No gate events today.','Hoy no hay eventos de acceso.','Сегодня событий КПП нет.'],
    d_in:['in','entrada','въезд'],d_out:['out','salida','выезд'],
    g_ADMIT:['admitted','admitido','пропущен'],g_EXIT:['exit','salida','выезд'],g_EARLY:['too early ({0} min)','demasiado pronto ({0} min)','слишком рано ({0} мин)'],g_LATE:['late ({0} min)','tarde ({0} min)','опоздание ({0} мин)'],
    g_NOT_FOUND:['no booking','sin reserva','нет брони'],g_NOT_ACCREDITED:['not accredited','sin acreditar','без допуска'],g_ALREADY_INSIDE:['already inside','ya dentro','уже внутри'],
    g_NO_ACTIVE_BOOKING:['no active booking','sin reserva activa','нет активной брони'],g_NOT_INSIDE:['not inside','no está dentro','не на территории'],
    e_unauthorised:['Session expired. Sign in again.','Sesión caducada. Vuelve a entrar.','Сессия истекла. Войдите снова.'],'e_slot full':['That hour is full.','Esa hora está completa.','Этот час заполнен.'],
    'e_cannot move':['This visit can no longer be moved.','Esta visita ya no se puede mover.','Этот визит уже нельзя перенести.'],'e_cannot cancel':['This visit can no longer be cancelled.','Esta visita ya no se puede cancelar.','Этот визит уже нельзя отменить.'],
    'e_invalid capacity':['Capacity must be 0 to 50.','La capacidad debe estar entre 0 y 50.','Мощность должна быть от 0 до 50.'],'e_invalid message':['Write a message of up to 500 characters.','Escribe un mensaje de hasta 500 caracteres.','Напишите сообщение до 500 символов.'],
    gfKicker:['Eix Transversal · today, Europe/Madrid','Eix Transversal · hoy, hora de Madrid','Eix Transversal · сегодня, время Мадрида'],gfTitle:["Gate forecast from today's bookings",'Previsión del acceso con las reservas de hoy','Прогноз въезда по сегодняшним броням'],
    gfNote:['Forecast per hour = trucks without a booking (half of the 2025 hourly profile, since about half of the trucks use SEA) + the {0} bookings in the system, spread by the assumed punctuality. A usual day carries about {1} bookings, so while the system holds fewer the forecast is low. Gate capacity {2} trucks/h (3 lanes × 42).',
      'Previsión por hora = camiones sin cita (la mitad del perfil horario de 2025, porque cerca de la mitad usa SEA) + las {0} reservas del sistema, repartidas según la puntualidad supuesta. Un día normal tiene unas {1} reservas; mientras el sistema tenga menos, la previsión sale baja. Capacidad del acceso {2} camiones/h (3 carriles × 42).',
      'Прогноз на час = грузовики без записи (половина почасового профиля 2025 года, так как примерно половина машин работает через SEA) + {0} броней в системе, распределённых по принятой пунктуальности. В обычный день около {1} броней; пока их в системе меньше, прогноз занижен. Пропускная способность въезда {2} машин/ч (3 полосы × 42).'],
    seaKicker:['SEA · 20-minute loading periods','SEA · periodos de carga de 20 minutos','SEA · 20-минутные периоды погрузки'],seaTitle:['Plan loading periods for a terminal','Planificar periodos de carga de una terminal','Спланировать периоды погрузки терминала'],
    seaNote:['A booking holds a one-hour gate window; the terminal loads in three 20-minute periods per hour. The SEA optimiser (min-cost flow) first serves as many trucks as possible, then minimises weighted delay; a truck may slip to the next hour, urgent cargo weighs three times more.',
      'Una reserva ocupa una franja de acceso de una hora; la terminal carga en tres periodos de 20 minutos por hora. El optimizador SEA (flujo de coste mínimo) atiende primero al máximo de camiones y después minimiza el retraso ponderado; un camión puede pasar a la hora siguiente y la carga urgente pesa el triple.',
      'Бронь занимает часовое окно въезда; терминал грузит тремя 20-минутными периодами в час. Оптимизатор SEA (поток минимальной стоимости) сначала обслуживает как можно больше машин, затем минимизирует взвешенную задержку; машина может сдвинуться на следующий час, срочный груз весит втрое больше.'],
    seaRun:['Plan loading periods','Planificar periodos','Спланировать периоды'],seaPeriod:['Loading period','Periodo de carga','Период погрузки'],seaBooked:['Booked hour','Hora reservada','Забронированный час'],
    seaApply:['Move to {0}','Mover a {0}','Перенести на {0}'],seaKeep:['keeps its hour','mantiene su hora','остаётся в своём часе'],seaNone:['not served today','sin atender hoy','сегодня не обслуживается'],
    seaSum:['{0} trucks · {1} served · {2} moved to the next hour · weighted delay {3} min','{0} camiones · {1} atendidos · {2} pasan a la hora siguiente · retraso ponderado {3} min','{0} машин · {1} обслужено · {2} сдвигаются на следующий час · взвешенная задержка {3} мин'],
    seaEmpty:['No future bookings at this terminal today.','No hay reservas futuras hoy en esta terminal.','На этом терминале сегодня нет будущих броней.'],
    gfHour:['Hour','Hora','Час'],gfBase:['Without booking','Sin cita','Без записи'],gfBooked:['Booked','Con cita','По записи'],gfMean:['Forecast','Previsión','Прогноз'],gfP90:['P90','P90','P90'],gfStatus:['Gate','Acceso','Въезд'],gfOver:['over capacity','supera capacidad','перегрузка'],gfOk:['ok','ok','норма'],
    e_other:['Request failed ({0}).','La solicitud falló ({0}).','Запрос не выполнен ({0}).'],problemDriver:['Driver {0} ({1}): {2}','Conductor {0} ({1}): {2}','Водитель {0} ({1}): {2}'],problemVehicle:['Vehicle {0} ({1}): {2}','Vehículo {0} ({1}): {2}','Машина {0} ({1}): {2}']
  });
  const TERMINALS=['central','navarra','west'],CARGO=['standard','grain','meal','oil','chilled','inspection','urgent'],STATUS=['booked','accredited','in','out','noshow','cancelled'];
  let data={visits:[],load:[],events:[],messages:[],reg:{companies:[],drivers:[],vehicles:[]},stats:[],ratings:[],parking:{spaces:0,used:0}},timer=0;
  const errText=err=>err.status===401?L('e_unauthorised'):(L('e_'+err.message)!=='e_'+err.message?L('e_'+err.message):err.message===L('offline')?err.message:L('e_other',err.message));
  const show=(id,err)=>{$(id).textContent=err?errText(err):'';if(err?.status===401)signOut();};
  function translateStatic(){
    document.documentElement.lang=C.lang();$('lang').value=C.lang();
    for(const n of document.querySelectorAll('[data-l]'))n.textContent=L(n.dataset.l);
    document.title='Tarragona Port Lab | '+L('title');
  }
  function fillSelect(sel,first,items,label){
    const keep=sel.value;sel.replaceChildren(new Option(L(first),''),...items.map(k=>new Option(label(k),k)));sel.value=items.includes(keep)?keep:'';
  }
  const carriers=()=>[...new Set([...data.reg.companies.map(c=>c.id),...data.visits.map(v=>v.carrier)])].sort();
  const company=id=>data.reg.companies.find(c=>c.id===id)?.name||id;
  const chip=v=>el('span',{className:'chip '+v.status,textContent:L('s_'+v.status)});
  function renderKpis(){
    const n=s=>data.visits.filter(v=>v.status===s).length;
    $('k-booked').textContent=data.visits.filter(v=>v.status!=='cancelled').length;$('k-accredited').textContent=n('accredited');
    $('k-in').textContent=n('in');$('k-out').textContent=n('out');$('k-noshow').textContent=n('noshow');$('k-late').textContent=data.visits.filter(v=>v.late).length;
  }
  function renderHeat(){
    const hours=[...new Set(data.load.map(c=>c.hour))].sort(),now=Date.now();
    const head=el('tr',{},[el('th',{scope:'col',textContent:L('hTerminal')}),...hours.map(h=>el('th',{scope:'col',textContent:C.fmtTime(h)}))]);
    const rows=TERMINALS.map(t=>el('tr',{},[el('th',{scope:'row',textContent:L('t_'+t)}),...hours.map(h=>{
      const c=data.load.find(x=>x.terminal===t&&x.hour===h),r=c.capacity?c.booked/c.capacity:(c.booked?2:0);
      const b=el('button',{type:'button',textContent:`${c.booked}/${c.capacity}`,className:(r>=1?'l3':r>=.75?'l2':r>0?'l1':'')+(Date.parse(h)+3600e3<now?' past':'')});
      b.title=`${L('t_'+t)} · ${C.fmtTime(h)}`;b.onclick=()=>editCapacity(c);
      return el('td',{},b);})]));
    $('heat').replaceChildren(el('thead',{},head),el('tbody',{},rows));
  }
  // Gate forecast (T-0041): the same model as the forecast page, fed with this day's bookings from the accounts.
  const GATE_CAP=3*42;
  const localMin=t=>PortForecast.parseTime(new Date(t).toLocaleString('sv-SE',{timeZone:'Europe/Madrid'}));
  function renderGateForecast(){
    if(typeof PortForecast==='undefined'||!data.load.length)return;
    const hours=[...new Set(data.load.map(c=>c.hour))].sort(),start=localMin(hours[0]),n=hours.length;
    const prof=gfProfile||(gfProfile=PortForecast.profile(PortForecast.demoSeries()));
    const bookings=data.visits.filter(v=>v.status!=='cancelled'&&v.status!=='noshow').map(v=>({id:v.id,slot:localMin(v.from),status:'active'}));
    const rows=PortForecast.forecast(prof,start,bookings,n);
    $('gf-note').textContent=L('gfNote',bookings.length,PortForecast.usualBooked(prof,start,n),GATE_CAP);
    const head=el('tr',{},['gfHour','gfBase','gfBooked','gfMean','gfP90','gfStatus'].map(k=>el('th',{scope:'col',textContent:L(k)})));
    $('gf').replaceChildren(el('thead',{},head),el('tbody',{},rows.map((r,i)=>{
      const over=r.mean>GATE_CAP,f=x=>x.toFixed(0);
      return el('tr',{},[el('th',{scope:'row',textContent:C.fmtTime(hours[i])}),...[f(r.baseline),r.booked.toFixed(1),f(r.mean),f(r.p90)].map(x=>el('td',{textContent:x})),
        el('td',{},el('button',{type:'button',disabled:true,className:over?'l3':r.p90>GATE_CAP?'l2':'l1',textContent:L(over?'gfOver':'gfOk')}))]);})));
  }
  let gfProfile=null;
  // SEA loading periods (T-0043): the account bookings of one terminal through planSEA, one time model for both.
  function planTerminal(){
    const t=$('sea-terminal').value,hours=[...new Set(data.load.map(c=>c.hour))].sort(),now=Date.now();
    const caps=hours.map(h=>data.load.find(c=>c.terminal===t&&c.hour===h)?.capacity||0);
    const visits=data.visits.filter(v=>v.terminal===t&&(v.status==='booked'||v.status==='accredited')&&Date.parse(v.from)+3600e3>now&&hours.includes(v.from));
    if(!visits.length){$('sea-sum').textContent=L('seaEmpty');$('sea').replaceChildren();return;}
    const {jobs,terminal,gate}=accountsToSEA(visits,caps,v=>hours.indexOf(v.from),GATE_CAP);
    const plan=planSEA(jobs,terminal,gate),at=p=>Date.parse(hours[0])+p*20*60e3;
    const moved=plan.slots.filter((p,i)=>p!==null&&Math.floor(p/3)!==jobs[i].start/3).length;
    $('sea-sum').textContent=L('seaSum',visits.length,plan.count,moved,plan.delay);
    const head=el('tr',{},['hPlate','hCargo','seaBooked','seaPeriod','hActions'].map(k=>el('th',{scope:'col',textContent:L(k)})));
    $('sea').replaceChildren(el('thead',{},head),el('tbody',{},visits.map((v,i)=>{
      const p=plan.slots[i],hour=p===null?null:hours[Math.floor(p/3)];
      const act=p===null?L('seaNone'):hour===v.from?L('seaKeep'):el('button',{type:'button',className:'act',textContent:L('seaApply',C.fmtTime(hour)),
        onclick:async()=>{try{await C.api(ROLE,`/visits/${v.id}/move`,{method:'POST',body:{from:hour,note:'SEA loading period plan'}});await refresh();planTerminal();}catch(err){show('visit-err',err);}}});
      return el('tr',{},[el('th',{scope:'row',textContent:v.plate}),el('td',{textContent:L('c_'+v.cargo)}),el('td',{textContent:C.fmtTime(v.from)}),
        el('td',{textContent:p===null?'—':`${C.fmtTime(at(p))}–${C.fmtTime(at(p+1))}`}),el('td',{},act)]);})));
  }
  function fillSea(){$('sea-terminal').replaceChildren(...TERMINALS.map(t=>el('option',{value:t,textContent:L('t_'+t)})));}
  function renderVisits(){
    fillSelect($('f-status'),'allStatus',STATUS,k=>L('s_'+k));fillSelect($('f-terminal'),'allTerminals',TERMINALS,k=>L('t_'+k));
    fillSelect($('f-cargo'),'allCargo',CARGO,k=>L('c_'+k));fillSelect($('f-carrier'),'allCarriers',carriers(),company);
    const f={status:$('f-status').value,terminal:$('f-terminal').value,cargo:$('f-cargo').value,carrier:$('f-carrier').value};
    const list=data.visits.filter(v=>Object.entries(f).every(([k,x])=>!x||v[k]===x));
    const head=el('tr',{},['hTime','hPlate','hCarrier','hCargo','hTerminal','hStatus','hActions'].map(k=>el('th',{scope:'col',textContent:L(k)})));
    const body=list.length?list.map(v=>{
      const acts=[];
      if(v.status==='booked'||v.status==='accredited'){
        acts.push(el('button',{type:'button',className:'act',textContent:L('move'),onclick:()=>moveVisit(v)}),
          el('button',{type:'button',className:'act',textContent:L('cancel'),onclick:()=>cancelVisit(v)}));
      }
      // Trucks waiting at the external parking are called in when the terminal is ready (T-0034).
      if(v.status==='accredited'&&v.parking==='parked')acts.push(el('button',{type:'button',className:'act',textContent:L('callIn'),onclick:()=>callIn(v)}));
      const d=v.receipt&&v.receipt.delay;
      if(d){
        if(d.status!=='confirmed'&&d.extraMinutes>=0)acts.push(el('button',{type:'button',className:'act',textContent:L('delayConfirm'),onclick:()=>decideDelay(v,'confirm','voluntary')}));
        const why=el('select',{className:'act','ariaLabel':L('delayExcuse')},[el('option',{value:'',textContent:L('delayExcuse')}),...['terminal','control','rest','breakdown','other'].map(k=>el('option',{value:k,textContent:L('r_'+k)}))]);
        why.onchange=()=>{if(why.value)decideDelay(v,'excuse',why.value);};
        acts.push(why,...C.delayLines(v.receipt).map(t=>el('small',{style:'display:block;max-width:320px',textContent:t})));
      }
      const hist=el('details',{className:'hist'},[el('summary',{textContent:L('history')}),
        el('ol',{},(v.history||[]).map(h=>el('li',{textContent:`${C.fmtTime(h.at)} · ${h.by} · ${h.what}`})))]);
      return el('tr',{},[el('td',{textContent:`${C.fmtTime(v.from)}–${C.fmtTime(v.to)}`}),
        el('th',{scope:'row',textContent:`${v.plate}${v.trailer?' / '+v.trailer:''}`}),el('td',{textContent:company(v.carrier)}),
        el('td',{textContent:`${L('c_'+v.cargo)} · ${L('b_'+v.body)}`}),el('td',{textContent:L('t_'+v.terminal)}),
        el('td',{},[chip(v),v.parking?el('span',{className:'chip',textContent:' '+L('p_'+v.parking)}):null,v.late?el('span',{className:'chip late',textContent:' '+L('late')}):null,stayTag(v)]),el('td',{},[...acts,hist])]);
    }):[el('tr',{},el('td',{colSpan:7,textContent:L('noVisits')}))];
    $('visits').replaceChildren(el('thead',{},head),el('tbody',{},body));
  }
  // Live overstay: a truck inside past its allowed stay for its cargo class.
  function stayTag(v){
    if(v.status!=='in'||!v.stayUntil)return null;
    const over=Math.floor((Date.now()-Date.parse(v.stayUntil))/60000);
    return el('span',{className:'chip '+(over>0?'late':''),textContent:' '+(over>0?L('overTag',over):L('insideUntil',C.fmtTime(v.stayUntil)))});
  }
  async function decideDelay(v,decision,reason){
    try{await C.api(ROLE,`/delay/${v.id}`,{method:'POST',body:{decision,reason}});await refresh();}
    catch(err){show('visit-err',err);}
  }
  function renderParking(){
    const input=el('input',{type:'number',min:0,max:500,value:data.parking.spaces,style:'width:6rem','ariaLabel':L('spaces')});
    input.onchange=async()=>{try{await C.api(ROLE,'/parking',{method:'POST',body:{spaces:Number(input.value)}});await refresh();}catch(err){show('visit-err',err);}};
    if($('parking').contains(document.activeElement))return;
    $('parking').replaceChildren(el('strong',{textContent:L('parkUse',data.parking.used,data.parking.spaces)+' '}),el('label',{},[L('spaces')+' ',input]));
  }
  async function callIn(v){
    try{await C.api(ROLE,`/visits/${v.id}/callin`,{method:'POST',body:{}});await refresh();$('visit-err').textContent=L('callInDone');}
    catch(err){show('visit-err',err);}
  }
  function renderLog(){
    const list=[...data.events].reverse();
    $('log').replaceChildren(...(list.length?list.map(e=>{
      const ok=e.decision==='ADMIT'||e.decision==='EXIT';
      return el('li',{},[`${C.fmtTime(e.at)} · ${e.plate||'—'} · ${L('d_'+e.direction)} · `,el('b',{className:ok?'ok':'no',textContent:L('g_'+e.decision,e.minutes||0)})]);
    }):[el('li',{textContent:L('noEvents')})]));
  }
  function renderRegistrations(){
    const head=el('tr',{},['hCompany','hVat','hStatus','hActions'].map(k=>el('th',{scope:'col',textContent:L(k)})));
    const rows=data.reg.companies.map(c=>el('tr',{},[el('th',{scope:'row',textContent:c.name}),el('td',{textContent:`${c.vat} · ${c.country}`}),
      el('td',{},el('span',{className:'chip '+(c.status==='approved'?'in':c.status==='rejected'?'noshow':''),textContent:L('s_'+c.status)})),
      el('td',{},c.status==='pending'?[el('button',{type:'button',className:'act',textContent:L('approve'),onclick:()=>approve(c.id,'approved')}),
        el('button',{type:'button',className:'act',textContent:L('reject'),onclick:()=>approve(c.id,'rejected')})]:[])]));
    $('companies').replaceChildren(el('thead',{},head),el('tbody',{},rows));
    const problems=[...data.reg.drivers.filter(d=>d.problems?.length).map(d=>L('problemDriver',d.name,company(d.carrier),d.problems.join(', '))),
      ...data.reg.vehicles.filter(v=>v.problems?.length).map(v=>L('problemVehicle',v.plate,company(v.carrier),v.problems.join(', ')))];
    $('problems').replaceChildren(...(problems.length?problems:[L('noProblems')]).map(t=>el('li',{textContent:t})));
    // Drivers and vehicles that passed the automatic document check wait for the port before their first booking.
    const waiting=[...data.reg.drivers.filter(d=>d.status==='pending').map(d=>({kind:'driver',id:d.id,text:L('reviewDriver',d.name,d.docType,d.docLast4,d.licence,company(d.carrier))})),
      ...data.reg.vehicles.filter(v=>v.status==='pending').map(v=>({kind:'vehicle',id:v.id,text:L('reviewVehicle',v.plate,v.trailer||'–',C.L('b_'+v.body),company(v.carrier))}))];
    $('review').replaceChildren(...(waiting.length?waiting.map(x=>el('li',{},[el('span',{textContent:x.text+' '}),
      el('button',{type:'button',className:'act',textContent:L('approve'),onclick:()=>approveItem(x.kind,x.id,'approved')}),
      el('button',{type:'button',className:'act',textContent:L('reject'),onclick:()=>approveItem(x.kind,x.id,'rejected')})])):[el('li',{textContent:L('noReview')})]));
  }
  function renderMessages(){
    fillSelect($('msg-to'),'all',carriers(),company);$('msg-to').options[0].value='all';
    const list=[...data.messages].reverse();
    $('msgs').replaceChildren(...(list.length?list.map(m=>el('li',{textContent:`${C.fmtDateTime(m.at)} → ${m.to==='all'?L('all'):company(m.to)}\n${m.text}`})):[el('li',{textContent:L('noMsgs')})]));
  }
  function renderStats(){
    const rows=[...data.stats].sort((a,b)=>b.noShow/Math.max(1,b.visits)-a.noShow/Math.max(1,a.visits)||b.late-a.late);
    const head=el('tr',{},['hCarrier','hVisits','hOnTime','hEarly','hLateN','hNoshow','hNoshowRate','hDev','hRebook','hCancelled','hTurn','hOver','hFee'].map(k=>el('th',{scope:'col',textContent:L(k)})));
    $('stats').replaceChildren(el('thead',{},head),el('tbody',{},rows.map(r=>el('tr',{},[el('th',{scope:'row',textContent:company(r.carrier)}),
      ...[r.visits,r.onTime,r.early||0,r.late,r.noShow,`${Math.round(100*r.noShow/Math.max(1,r.visits))} %`,r.absDeviationMinutes?`${r.deviationMinutes>0?'+':''}${r.deviationMinutes} (±${r.absDeviationMinutes})`:'—',r.rebooked||0,r.cancelled,r.turnroundMinutes?r.turnroundMinutes.toFixed(0):'—',r.overstays||0,r.delayPoints||0].map(x=>el('td',{textContent:String(x)}))]))));
    $('risk').replaceChildren(el('thead',{},el('tr',{},['hWho','hRisk','hRel','hWhy'].map(k=>el('th',{scope:'col',textContent:L(k)})))),
      el('tbody',{},data.ratings.slice(0,12).map(r=>el('tr',{},[el('th',{scope:'row',textContent:r.label}),
        el('td',{textContent:r.risk+(r.blocked?' · ⛔':'')}),el('td',{textContent:String(r.reliability)}),el('td',{textContent:(r.reasons||[]).join('; ')||'—'})]))));
  }
  function render(){translateStatic();renderKpis();renderParking();renderHeat();renderGateForecast();
    if(!$('sea-terminal').options.length){fillSea();$('sea-run').onclick=planTerminal;}renderVisits();renderLog();renderRegistrations();renderMessages();renderStats();}
  async function refresh(){
    const day=C.dayParam(0);
    try{
      const [visits,load,events,messages,reg,stats,ratings,parking]=await Promise.all([C.api(ROLE,'/visits?day='+day),C.api(ROLE,'/load?day='+day),
        C.api(ROLE,'/events?day='+day),C.api(ROLE,'/messages'),C.api(ROLE,'/register'),C.api(ROLE,'/stats'),C.api(ROLE,'/ratings'),C.api(ROLE,'/parking')]);
      data={visits,load,events,messages,reg,stats,ratings,parking};
      if(!$('dlg').open)render();else renderLog();
      show('visit-err');
    }catch(err){show('visit-err',err);}
  }
  // One dialog for capacity, move, cancel and reset; the action keeps it open on error.
  function dialog(title,body,action){
    const d=$('dlg');$('dlg-title').textContent=title;$('dlg-body').replaceChildren(...body);$('dlg-err').textContent='';
    $('dlg-form').onsubmit=async e=>{
      if(e.submitter?.value!=='ok')return;
      e.preventDefault();$('dlg-ok').disabled=true;
      try{await action();d.close();await refresh();}catch(err){show('dlg-err',err);}finally{$('dlg-ok').disabled=false;}
    };
    d.showModal();
  }
  function editCapacity(c){
    const input=el('input',{type:'number',min:0,max:50,value:c.capacity,required:true});
    dialog(L('capTitle',L('t_'+c.terminal),C.fmtTime(c.hour)),[el('label',{},[L('capLabel'),input])],
      ()=>C.api(ROLE,'/capacity',{method:'POST',body:{terminal:c.terminal,hour:c.hour,capacity:Number(input.value)}}));
  }
  function moveVisit(v){
    const now=Date.now(),free=data.load.filter(c=>c.terminal===v.terminal&&c.hour!==v.from&&Date.parse(c.hour)>=now-3600e3&&c.booked<c.capacity);
    const sel=el('select',{required:true},free.map(c=>new Option(`${C.fmtTime(c.hour)} · ${c.booked}/${c.capacity}`,c.hour)));
    const note=el('input',{maxLength:300});
    dialog(L('moveTitle',v.plate),free.length?[el('label',{},[L('moveHour'),sel]),el('label',{},[L('moveNote'),note])]:[el('p',{textContent:L('noFree')})],
      ()=>free.length?C.api(ROLE,`/visits/${v.id}/move`,{method:'POST',body:{from:sel.value,note:note.value}}):Promise.resolve());
  }
  function cancelVisit(v){
    const note=el('input',{maxLength:300});
    dialog(L('cancelTitle',v.plate),[el('label',{},[L('reason'),note])],()=>C.api(ROLE,`/visits/${v.id}/cancel`,{method:'POST',body:{note:note.value}}));
  }
  async function approveItem(kind,id,status){
    try{await C.api(ROLE,'/register/approve',{method:'POST',body:{[kind]:id,status}});show('reg-err');await refresh();}catch(err){show('reg-err',err);}
  }
  async function approve(id,status){
    try{await C.api(ROLE,'/register/approve',{method:'POST',body:{company:id,status}});show('reg-err');await refresh();}catch(err){show('reg-err',err);}
  }
  $('msg-form').onsubmit=async e=>{
    e.preventDefault();
    try{await C.api(ROLE,'/messages',{method:'POST',body:{to:$('msg-to').value||'all',text:$('msg-text').value}});$('msg-text').value='';show('msg-err');await refresh();}
    catch(err){show('msg-err',err);}
  };
  $('csv').onclick=async()=>{
    try{
      const text=await C.api(ROLE,'/events?format=csv&day='+C.dayParam(0));
      const a=el('a',{href:URL.createObjectURL(new Blob([text],{type:'text/csv'})),download:`in-out-${C.dayParam(0)}.csv`});
      document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2000);show('visit-err');
    }catch(err){show('visit-err',err);}
  };
  $('reset').onclick=()=>dialog(L('reset'),[el('p',{textContent:L('resetConfirm')})],()=>C.api(ROLE,'/reset',{method:'POST'}));
  for(const id of ['f-status','f-terminal','f-cargo','f-carrier'])$(id).onchange=renderVisits;
  $('lang').onchange=()=>{C.setLang($('lang').value);if($('app').hidden)translateStatic();else render();};
  function signOut(){C.signOut(ROLE);clearInterval(timer);$('app').hidden=true;$('login').hidden=false;$('signout').hidden=true;}
  $('signout').onclick=signOut;
  async function enter(){
    $('login').hidden=true;$('app').hidden=false;$('signout').hidden=false;
    await refresh();clearInterval(timer);timer=setInterval(refresh,15000);
  }
  $('login-form').onsubmit=async e=>{
    e.preventDefault();
    try{await C.signIn(ROLE,$('code').value);$('code').value='';$('login-err').textContent='';await enter();}
    catch(err){$('login-err').textContent=err.status===401?L('badCode'):errText(err);}
  };
  translateStatic();
  if(C.session(ROLE))C.api(ROLE,'/me').then(me=>me.role===ROLE?enter():signOut()).catch(()=>signOut());
})();
