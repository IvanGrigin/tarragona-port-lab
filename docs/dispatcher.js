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
    hOver:['Overstays','Excesos','Простои'],hFee:['Surcharge, €','Recargo, €','Доплата, €'],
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
    e_other:['Request failed ({0}).','La solicitud falló ({0}).','Запрос не выполнен ({0}).'],problemDriver:['Driver {0} ({1}): {2}','Conductor {0} ({1}): {2}','Водитель {0} ({1}): {2}'],problemVehicle:['Vehicle {0} ({1}): {2}','Vehículo {0} ({1}): {2}','Машина {0} ({1}): {2}']
  });
  const TERMINALS=['central','navarra','west'],CARGO=['standard','grain','meal','oil','chilled','inspection','urgent'],STATUS=['booked','accredited','in','out','noshow','cancelled'];
  let data={visits:[],load:[],events:[],messages:[],reg:{companies:[],drivers:[],vehicles:[]},stats:[],ratings:[]},timer=0;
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
      const hist=el('details',{className:'hist'},[el('summary',{textContent:L('history')}),
        el('ol',{},(v.history||[]).map(h=>el('li',{textContent:`${C.fmtTime(h.at)} · ${h.by} · ${h.what}`})))]);
      return el('tr',{},[el('td',{textContent:`${C.fmtTime(v.from)}–${C.fmtTime(v.to)}`}),
        el('th',{scope:'row',textContent:`${v.plate}${v.trailer?' / '+v.trailer:''}`}),el('td',{textContent:company(v.carrier)}),
        el('td',{textContent:`${L('c_'+v.cargo)} · ${L('b_'+v.body)}`}),el('td',{textContent:L('t_'+v.terminal)}),
        el('td',{},[chip(v),v.late?el('span',{className:'chip late',textContent:' '+L('late')}):null]),el('td',{},[...acts,hist])]);
    }):[el('tr',{},el('td',{colSpan:7,textContent:L('noVisits')}))];
    $('visits').replaceChildren(el('thead',{},head),el('tbody',{},body));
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
    const head=el('tr',{},['hCarrier','hVisits','hOnTime','hLateN','hNoshow','hNoshowRate','hCancelled','hTurn','hOver','hFee'].map(k=>el('th',{scope:'col',textContent:L(k)})));
    $('stats').replaceChildren(el('thead',{},head),el('tbody',{},rows.map(r=>el('tr',{},[el('th',{scope:'row',textContent:company(r.carrier)}),
      ...[r.visits,r.onTime,r.late,r.noShow,`${Math.round(100*r.noShow/Math.max(1,r.visits))} %`,r.cancelled,r.turnroundMinutes?r.turnroundMinutes.toFixed(0):'—',r.overstays||0,r.surchargeEUR||0].map(x=>el('td',{textContent:String(x)}))]))));
    $('risk').replaceChildren(el('thead',{},el('tr',{},['hWho','hRisk','hWhy'].map(k=>el('th',{scope:'col',textContent:L(k)})))),
      el('tbody',{},data.ratings.slice(0,12).map(r=>el('tr',{},[el('th',{scope:'row',textContent:r.label}),
        el('td',{textContent:r.risk+(r.blocked?' · ⛔':'')}),el('td',{textContent:(r.reasons||[]).join('; ')||'—'})]))));
  }
  function render(){translateStatic();renderKpis();renderHeat();renderVisits();renderLog();renderRegistrations();renderMessages();renderStats();}
  async function refresh(){
    const day=C.dayParam(0);
    try{
      const [visits,load,events,messages,reg,stats,ratings]=await Promise.all([C.api(ROLE,'/visits?day='+day),C.api(ROLE,'/load?day='+day),
        C.api(ROLE,'/events?day='+day),C.api(ROLE,'/messages'),C.api(ROLE,'/register'),C.api(ROLE,'/stats'),C.api(ROLE,'/ratings')]);
      data={visits,load,events,messages,reg,stats,ratings};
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
