'use strict';
// Carrier operator account (T-0026): registers, bookings with slot load, induction and signed pass, receipts, stats.
(()=>{
const C=Cabinet,{L,el}=C,$=id=>document.getElementById(id);
C.add({
  nav_tracks:['Challenges','Retos','Задания'],kicker:['Challenge 2 · Carrier account','Reto 2 · Cuenta de transportista','Задание 2 · Кабинет перевозчика'],
  title:['Book, accredit, drive in','Reserva, acredita y entra','Забронировать, допустить, въехать'],
  intro:['Register the company once, add drivers and vehicles, book a terminal slot and send the driver a digital pass. Documents are checked before the truck leaves.',
    'Registra la empresa una vez, añade conductores y vehículos, reserva una franja de terminal y envía al conductor un pase digital. Los documentos se comprueban antes de salir.',
    'Компания регистрируется один раз, добавляет водителей и машины, бронирует слот на терминале и отправляет водителю цифровой пропуск. Документы проверяются до выезда машины.'],
  tab_bookings:['Bookings','Reservas','Брони'],tab_book:['New booking','Nueva reserva','Новая бронь'],tab_fleet:['Fleet and drivers','Flota y conductores','Машины и водители'],
  tab_messages:['Messages','Mensajes','Сообщения'],tab_stats:['Punctuality','Puntualidad','Пунктуальность'],
  day:['Day','Día','День'],today:['Today','Hoy','Сегодня'],tomorrow:['Tomorrow','Mañana','Завтра'],
  driver:['Driver','Conductor','Водитель'],vehicle:['Vehicle','Vehículo','Машина'],cargo:['Cargo','Carga','Груз'],terminal:['Terminal','Terminal','Терминал'],
  slotPick:['Pick an hour. Colour shows free places.','Elige una hora. El color indica plazas libres.','Выберите час. Цвет показывает свободные места.'],
  lg_free:['many free','muchas libres','много мест'],lg_mid:['filling up','llenándose','заполняется'],lg_low:['last place','última plaza','последнее место'],lg_full:['full','completo','мест нет'],
  sea:['SEA reference (optional)','Referencia SEA (opcional)','Номер SEA (необязательно)'],bookBtn:['Book slot','Reservar franja','Забронировать слот'],
  indTitle:['Driver safety induction','Inducción de seguridad del conductor','Инструктаж водителя по безопасности'],
  indNote:['Demo content, not official port rules. The driver answers on the phone before the trip; a correct induction issues the signed pass.',
    'Contenido de demostración, no son normas oficiales del puerto. El conductor responde en el móvil antes del viaje; si acierta, se emite el pase firmado.',
    'Демо-содержание, не официальные правила порта. Водитель отвечает с телефона до поездки; при верных ответах выдаётся подписанный пропуск.'],
  indBtn:['Finish induction and issue the pass','Terminar la inducción y emitir el pase','Завершить инструктаж и выдать пропуск'],
  q1:['Speed limit on port roads (demo)','Límite de velocidad en el puerto (demo)','Ограничение скорости в порту (демо)'],
  q2:['Outside the cab inside the terminal you wear','Fuera de la cabina en la terminal llevas','Вне кабины на терминале вы носите'],
  q3:['If you arrive more than 30 minutes early','Si llegas más de 30 minutos antes','Если вы приехали раньше чем за 30 минут'],
  a1:['30 km/h','30 km/h','30 км/ч'],a1b:['50 km/h','50 km/h','50 км/ч'],a1c:['70 km/h','70 km/h','70 км/ч'],
  a2:['high-visibility vest and safety shoes','chaleco reflectante y calzado de seguridad','светоотражающий жилет и защитную обувь'],a2b:['nothing special','nada especial','ничего особенного'],
  a3:['wait at a truck park outside the port','esperas en un aparcamiento fuera del puerto','ждёте на стоянке вне порта'],a3b:['queue in the gate lane','haces cola en el carril de acceso','встаёте в очередь на полосе КПП'],
  indWrong:['Some answers are not correct. Read the questions again.','Algunas respuestas no son correctas. Vuelve a leer las preguntas.','Есть неверные ответы. Прочитайте вопросы ещё раз.'],
  booked:['Booked. Now the driver completes the induction.','Reservado. Ahora el conductor completa la inducción.','Забронировано. Теперь водитель проходит инструктаж.'],
  issued:['Pass issued. Send the link to the driver.','Pase emitido. Envía el enlace al conductor.','Пропуск выдан. Отправьте ссылку водителю.'],
  company:['Company','Empresa','Компания'],coName:['Legal name','Razón social','Название'],vat:['VAT number','NIF/CIF','ИНН (VAT)'],country:['Country','País','Страна'],
  coSave:['Send for approval','Enviar para aprobación','Отправить на одобрение'],coPending:['The port reviews the company; bookings resume after approval.','El puerto revisa la empresa; las reservas se reanudan al aprobarla.','Порт проверяет компанию; бронировать можно после одобрения.'],
  addDriver:['Add driver','Añadir conductor','Добавить водителя'],dName:['Name as on the document','Nombre como en el documento','Имя как в документе'],docType:['Document','Documento','Документ'],
  docNumber:['Number','Número','Номер'],licence:['Licence','Permiso','Права'],licExp:['Licence valid until','Permiso válido hasta','Права действуют до'],dLang:['Language','Idioma','Язык'],
  gdprDoc:['Only the last four characters of the document are kept; the full number is stored as a one-way hash (GDPR data minimisation).',
    'Solo se guardan los cuatro últimos caracteres del documento; el número completo se guarda como hash irreversible (minimización RGPD).',
    'Хранятся только последние четыре символа документа; полный номер хранится как необратимый хеш (минимизация данных по GDPR).'],
  save:['Save and check','Guardar y comprobar','Сохранить и проверить'],addVehicle:['Add vehicle','Añadir vehículo','Добавить машину'],
  plate:['Tractor plate','Matrícula tractora','Номер тягача'],trailer:['Trailer plate','Matrícula remolque','Номер прицепа'],body:['Body','Carrocería','Кузов'],
  itv:['ITV valid until','ITV válida hasta','Техосмотр до'],ins:['Insurance valid until','Seguro válido hasta','Страховка до'],adr:['ADR equipped','Equipado ADR','Оснащена для ADR'],
  drivers:['Drivers','Conductores','Водители'],vehicles:['Vehicles','Vehículos','Машины'],status:['Status','Estado','Статус'],problems:['Problems','Problemas','Проблемы'],
  doc:['Document','Documento','Документ'],window:['Window','Franja','Окно'],receipt:['Exit receipt','Recibo de salida','Квитанция о выезде'],
  earlyTh:['Early','Pronto','Раньше'],devTh:['Entry vs slot, min','Entrada vs franja, min','Въезд от слота, мин'],rebookTh:['Moved','Movidas','Перенесены'],
  allowedStay:['allowed {0} min','permitido {0} min','норма {0} мин'],disputeBtn:['Dispute','Reclamar','Оспорить'],disputeAsk:['Why should this delay not count?','¿Por qué no debería contar esta demora?','Почему эта задержка не должна считаться?'],bonusLost:['punctuality bonus lost','bonificación de puntualidad perdida','бонус за пунктуальность потерян'],
  inAt:['in','entrada','въезд'],outAt:['out','salida','выезд'],minutes:['min inside','min dentro','мин на территории'],onTime:['on time','puntual','вовремя'],late:['late','tarde','с опозданием'],
  passTitle:['Digital pass','Pase digital','Цифровой пропуск'],checkCode:['Check code','Código de control','Проверочный код'],copy:['Copy code','Copiar código','Скопировать код'],
  driverLink:["Open on the driver's phone","Abrir en el móvil del conductor",'Открыть на телефоне водителя'],copied:['Copied','Copiado','Скопировано'],
  cancel:['Cancel','Cancelar','Отменить'],accredit:['Driver induction','Inducción','Инструктаж водителя'],none:['Nothing yet.','Nada todavía.','Пока ничего.'],
  netKg:['Cargo weight, kg (optional, checked on the weighbridge)','Peso de la carga, kg (opcional, se comprueba en báscula)','Вес груза, кг (необязательно, сверяется на весах)'],
  seal:['Seal number (optional, checked at the gate)','Número de precinto (opcional, se comprueba en el acceso)','Номер пломбы (необязательно, сверяется на КПП)'],
  overTh:['Voluntary delays','Demoras voluntarias','Задержки по своей воле'],feeTh:['Points lost','Puntos perdidos','Снято баллов'],
  carriersTh:['Carrier','Transportista','Перевозчик'],visitsTh:['Visits','Visitas','Визиты'],onTimeTh:['On time','Puntuales','Вовремя'],lateTh:['Late','Tarde','Опоздали'],
  noShowTh:['No-show','No presentados','Неявки'],cancelledTh:['Cancelled','Canceladas','Отменены'],turnTh:['Avg. time inside (min)','Tiempo medio dentro (min)','Среднее время внутри (мин)'],
  statsNote:['On time: admitted within the booked hour ±30 min. Late and no-show shares can limit peak-hour booking, as at HHLA Hamburg.',
    'Puntual: admitido en la hora reservada ±30 min. Los retrasos y no presentaciones pueden limitar las reservas en hora punta, como en HHLA Hamburgo.',
    'Вовремя: въезд в забронированный час ±30 мин. Доля опозданий и неявок может ограничивать бронь в часы пик, как в HHLA (Гамбург).'],
  whyTitle:['How this follows Asian and European ports','Cómo sigue a los puertos asiáticos y europeos','Как это повторяет порты Азии и Европы'],
  why1:['One-time company registration with drivers and vehicles, document checks before arrival, a booking tied to the plate and a phone pass follow Shanghai E-Truck, Ningbo Yigangtong, Qingdao Yungangtong and Singapore Portnet.',
    'El registro único de la empresa con conductores y vehículos, la comprobación de documentos antes de llegar, la reserva ligada a la matrícula y el pase en el móvil siguen a Shanghái E-Truck, Ningbo Yigangtong, Qingdao Yungangtong y Singapur Portnet.',
    'Разовая регистрация компании с водителями и машинами, проверка документов до приезда, бронь по номеру машины и пропуск в телефоне повторяют Шанхай (E-Truck), Нинбо (Yigangtong), Циндао (Yungangtong) и Сингапур (Portnet).'],
  why2:["Chinese gates also use face recognition. Biometric data are a special category under the GDPR, so here the gate officer compares the driver's document with the last four characters shown for the booking, and the plate camera plus the signed pass do the rest.",
    'Las puertas chinas usan además reconocimiento facial. Los datos biométricos son una categoría especial del RGPD, así que aquí el agente compara el documento del conductor con los cuatro últimos caracteres de la reserva, y la cámara de matrículas y el pase firmado hacen el resto.',
    'В Китае на КПП ещё и распознают лица. Биометрия по GDPR относится к особой категории данных, поэтому здесь сотрудник КПП сверяет документ водителя с последними четырьмя символами в брони, а остальное делают камера номеров и подписанный пропуск.'],
  back:['Back to the challenges','Volver a los retos','Назад к заданиям'],driverView:["Driver's pass","Pase del conductor",'Пропуск водителя'],
  driverHint:['Drive up to the Eix Transversal camera within the window. Show the check code only if asked.','Acércate a la cámara del Eix Transversal dentro de la franja. Muestra el código solo si te lo piden.','Подъезжайте к камере Eix Transversal в своё окно. Код показывайте, только если попросят.'],
  badPass:['This link does not contain a valid pass.','Este enlace no contiene un pase válido.','В ссылке нет действительного пропуска.'],
  sigOk:['Signature verified with the port key.','Firma verificada con la clave del puerto.','Подпись проверена ключом порта.'],
  e_unauthorised:['Sign in again.','Vuelve a entrar.','Войдите снова.'],'e_slot full':['That hour is full. Pick another.','Esa hora está completa. Elige otra.','Этот час заполнен. Выберите другой.'],
  'e_terminal not allowed for cargo':['This cargo is not handled at that terminal.','Esa terminal no admite esta carga.','Этот груз не принимают на этом терминале.'],
  'e_vehicle body does not suit cargo':['This vehicle body cannot carry that cargo.','Esta carrocería no sirve para esa carga.','Этот кузов не подходит для груза.'],
  'e_driver documents':['Driver documents are not valid for that day.','Los documentos del conductor no son válidos ese día.','Документы водителя недействительны на эту дату.'],
  'e_vehicle documents':['Vehicle documents are not valid for that day.','Los documentos del vehículo no son válidos ese día.','Документы машины недействительны на эту дату.'],
  'e_company not approved':['The company is waiting for port approval.','La empresa espera la aprobación del puerto.','Компания ждёт одобрения порта.'],
  'e_vehicle or driver already booked for this slot':['This vehicle or driver already has a booking in that hour.','Este vehículo o conductor ya tiene reserva en esa hora.','У машины или водителя уже есть бронь на этот час.'],
  e_slot:['Pick a future hour.','Elige una hora futura.','Выберите будущий час.'],'e_cannot cancel':['This booking can no longer be cancelled.','Esta reserva ya no se puede cancelar.','Эту бронь уже нельзя отменить.'],
  'e_cannot accredit':['The induction cannot be recorded for this booking.','No se puede registrar la inducción para esta reserva.','Для этой брони нельзя записать инструктаж.'],
  'e_invalid driver':['Check the driver fields.','Revisa los datos del conductor.','Проверьте данные водителя.'],'e_invalid vehicle':['Check the vehicle fields.','Revisa los datos del vehículo.','Проверьте данные машины.'],
  'e_invalid company':['Check the company fields.','Revisa los datos de la empresa.','Проверьте данные компании.']
});
const errText=err=>err.status===0?err.message:(C.L('e_'+err.message)!=='e_'+err.message?C.L('e_'+err.message):err.message);
const show=(out,text,kind='')=>{out.textContent=text;out.className='cab-msg '+kind;};
let cfg=null,reg={companies:[],drivers:[],vehicles:[]},tab='bookings',pending=null,slot=null;

function applyLang(){
  document.querySelectorAll('[data-l]').forEach(n=>{n.textContent=L(n.dataset.l);});
  document.title='Tarragona Port Lab | '+L('kicker');
  $('v-body').replaceChildren(...['curtain','tipper','tanker','reefer','van'].map(b=>new Option(L('b_'+b),b)));
}
$('lang').value=C.lang();
$('lang').onchange=()=>{C.setLang($('lang').value);applyLang();if(location.hash.startsWith('#pass='))driverView();else if(C.session('carrier'))refresh();};

// Driver view: opens from the link on the phone, needs no sign-in, verifies the signature when online.
async function driverView(){
  const token=decodeURIComponent(location.hash.slice(6)),box=$('driver-view'),d=PortPass.decode(token);
  box.hidden=false;$('login').hidden=true;$('app').hidden=true;
  if(!d){box.replaceChildren(el('p',{className:'cab-msg bad',textContent:L('badPass')}));return;}
  const p=d.payload,sig=el('p',{className:'cab-fine'});
  box.replaceChildren(el('div',{className:'cab-card'},[el('h2',{textContent:L('driverView')}),el('div',{className:'cab-plate',textContent:p.plate}),
    el('p',{textContent:`${L('window')}: ${C.fmtDateTime(p.from)} – ${C.fmtTime(p.to)} · ${L('t_'+p.terminal)} · ${p.gate}`}),
    el('p',{},[`${L('checkCode')}: `,el('span',{className:'cab-check',textContent:await PortPass.checkCode(token)})]),
    el('p',{className:'cab-fine',textContent:L('driverHint')}),sig]));
  try{const c=await C.config();const r=await PortPass.verify(token,c.publicKey,{now:new Date(p.from)});if(r.code==='VALID')sig.textContent='✓ '+L('sigOk');}catch{}
}

async function signIn(e){
  e.preventDefault();
  try{const me=await C.signIn('carrier',$('code').value);$('code').value='';await start(me);}
  catch(err){show($('login-msg'),err.status===401?L('badCode'):errText(err),'bad');}
}
async function start(me){
  $('login').hidden=true;$('app').hidden=false;
  $('who').textContent=`${L('carrier')}: ${me.carrier}`;
  cfg=await C.config();
  await refresh();
}
function selectTab(name){
  tab=name;
  document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.tab===name)));
  document.querySelectorAll('[data-panel]').forEach(p=>{p.hidden=p.dataset.panel!==name;});
  refresh();
}
document.querySelectorAll('[data-tab]').forEach(b=>{b.onclick=()=>selectTab(b.dataset.tab);});

async function refresh(){
  try{
    reg=await C.api('carrier','/register');
    const co=reg.companies[0];
    $('who').textContent=`${L('carrier')}: ${co?.name||''} ${co?` · ${L('s_'+co.status)}`:''}`;
    if(tab==='bookings')await renderVisits();
    if(tab==='book'){fillBookForm();await renderSlots();}
    if(tab==='fleet')renderFleet();
    if(tab==='messages')await renderMessages();
    if(tab==='stats')await renderStats();
  }catch(err){if(err.status===401){C.signOut('carrier');location.reload();}}
}
const chip=s=>el('span',{className:'chip '+s,textContent:L('s_'+s)});
const driverName=id=>reg.drivers.find(d=>d.id===id)?.name||'';

function passBlock(v){
  const link=new URL('driver.html',location.href).href+'#pass='+encodeURIComponent(v.pass);
  const token=el('textarea',{className:'cab-token',readOnly:true,value:v.pass});
  const copy=el('button',{type:'button',textContent:L('copy')});
  copy.onclick=async()=>{try{await navigator.clipboard.writeText(v.pass);copy.textContent=L('copied');}catch{token.select();}};
  return el('div',{className:'cab-card'},[el('h3',{textContent:L('passTitle')}),el('div',{className:'cab-plate',textContent:v.plate}),
    el('p',{},[`${L('checkCode')}: `,el('span',{className:'cab-check',textContent:v.check})]),token,
    el('div',{className:'cab-row'},[copy,el('a',{href:link,target:'_blank',rel:'noopener',textContent:L('driverLink')})])]);
}
function disputeButton(v){
  const b=el('button',{type:'button',textContent:L('disputeBtn')});
  b.onclick=async()=>{
    const reason=(prompt(L('disputeAsk'))||'').trim();
    if(!reason)return;
    try{await C.api('carrier',`/delay/${v.id}`,{method:'POST',body:{decision:'dispute',reason}});}catch(err){alert(errText(err));}
    refresh();
  };
  return b;
}
async function renderVisits(){
  const visits=await C.api('carrier','/visits?day='+C.dayParam(Number($('day').value)));
  if(!visits.length){$('visits').replaceChildren(el('li',{textContent:L('none')}));return;}
  $('visits').replaceChildren(...visits.map(v=>{
    const actions=el('div',{className:'cab-row'});
    if(v.status==='booked'){const b=el('button',{type:'button',className:'primary',textContent:L('accredit')});b.onclick=()=>openInduction(v);actions.append(b);}
    if(v.status==='booked'||v.status==='accredited'){
      const b=el('button',{type:'button',textContent:L('cancel')});
      b.onclick=async()=>{try{await C.api('carrier',`/visits/${v.id}/cancel`,{method:'POST',body:{note:''}});}catch(err){alert(errText(err));}refresh();};
      actions.append(b);
    }
    return el('li',{},[
      el('div',{className:'cab-row'},[el('strong',{textContent:`${C.fmtTime(v.from)}–${C.fmtTime(v.to)} · ${v.plate}`}),chip(v.status)]),
      el('p',{className:'cab-fine',textContent:`${v.id} · ${L('c_'+v.cargo)} (${L('b_'+v.body)}) · ${L('t_'+v.terminal)} · ${driverName(v.driver)}${v.sea?' · '+v.sea:''}${v.late?' · '+L('late'):''}`}),
      v.pass&&v.status==='accredited'?passBlock(v):null,
      v.receipt?el('p',{textContent:`${L('receipt')}: ${L('inAt')} ${C.fmtTime(v.receipt.in)} · ${L('outAt')} ${C.fmtTime(v.receipt.out)} · ${v.receipt.minutes} ${L('minutes')} · ${L(v.receipt.onTime?'onTime':'late')}`+
        (v.receipt.allowedMinutes?` · ${L('allowedStay',v.receipt.allowedMinutes)}`:'')+''}):null,
      ...C.delayLines(v.receipt).map(t=>el('p',{className:'cab-fine',textContent:t})),
      v.receipt&&v.receipt.delay?disputeButton(v):null,
      actions]);
  }));
}

function fillBookForm(){
  const keep=id=>$(id).value;
  const [d,v]=[keep('b-driver'),keep('b-vehicle')];
  $('b-driver').replaceChildren(...reg.drivers.filter(x=>x.status==='verified').map(x=>new Option(`${x.name} · ${x.docType} ···${x.docLast4} · ${x.licence}`,x.id)));
  $('b-vehicle').replaceChildren(...reg.vehicles.filter(x=>x.status==='verified').map(x=>new Option(`${x.plate}${x.trailer?' + '+x.trailer:''} · ${L('b_'+x.body)}`,x.id)));
  if(d)$('b-driver').value=d;if(v)$('b-vehicle').value=v;
  fillCargo();
}
function fillCargo(){
  const veh=reg.vehicles.find(x=>x.id===$('b-vehicle').value),prev=$('b-cargo').value;
  const classes=(cfg?.cargo||[]).filter(c=>veh&&(c.key==='urgent'||c.body===veh.body));
  $('b-cargo').replaceChildren(...classes.map(c=>new Option(L('c_'+c.key),c.key)));
  if(classes.some(c=>c.key===prev))$('b-cargo').value=prev;
  fillTerminal();
}
function fillTerminal(){
  const cls=(cfg?.cargo||[]).find(c=>c.key===$('b-cargo').value),prev=$('b-terminal').value;
  $('b-terminal').replaceChildren(...(cls?.terminals||[]).map(t=>new Option(L('t_'+t),t)));
  if(cls?.terminals.includes(prev))$('b-terminal').value=prev;
}
$('b-vehicle').onchange=()=>{fillCargo();renderSlots();};
$('b-cargo').onchange=()=>{fillTerminal();renderSlots();};
$('b-terminal').onchange=renderSlots;$('b-day').onchange=renderSlots;
async function renderSlots(){
  slot=null;
  const terminal=$('b-terminal').value;
  if(!terminal){$('slots').replaceChildren();return;}
  const cells=(await C.api('carrier','/load?day='+C.dayParam(Number($('b-day').value)))).filter(c=>c.terminal===terminal);
  const now=Date.now();
  $('slots').replaceChildren(...cells.map(c=>{
    const free=Math.max(0,c.capacity-c.booked),past=Date.parse(c.hour)<now-3600e3+1;
    const cls=!free||past?'full':free===1?'low':free/c.capacity<.5?'mid':'free';
    const b=el('button',{type:'button',className:cls,disabled:!free||past,innerHTML:''});
    b.append(el('b',{textContent:C.fmtTime(c.hour)}),el('br'),`${free}/${c.capacity}`);
    b.title=`${free}/${c.capacity}`;b.setAttribute('aria-pressed','false');
    b.onclick=()=>{slot=c.hour;$('slots').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));};
    return b;
  }));
}
$('book').onsubmit=async e=>{
  e.preventDefault();
  if(!slot){show($('book-msg'),L('slotPick'),'bad');return;}
  try{
    const v=await C.api('carrier','/visits',{method:'POST',body:{driver:$('b-driver').value,vehicle:$('b-vehicle').value,netKg:parseInt($('b-net').value,10)||0,seal:$('b-seal').value.trim(),cargo:$('b-cargo').value,
      terminal:$('b-terminal').value,from:slot,sea:$('b-sea').value}});
    show($('book-msg'),`${v.id} · ${L('booked')}`,'good');$('b-sea').value='';openInduction(v);renderSlots();
  }catch(err){show($('book-msg'),errText(err),'bad');}
};

// Three demo questions; correct answers are the first option of each.
const QUIZ=[['q1',['a1','a1b','a1c']],['q2',['a2','a2b']],['q3',['a3','a3b']]];
function openInduction(v){
  pending=v;
  if(tab!=='book')selectTab('book');
  $('induction').hidden=false;show($('ind-msg'),`${v.id} · ${v.plate}`);
  $('quiz').replaceChildren(...QUIZ.map(([q,answers],i)=>el('div',{className:'cab-form'},[el('strong',{textContent:L(q)}),
    ...answers.map((a,j)=>{const r=el('input',{type:'radio',name:'q'+i,value:String(j),required:true});return el('label',{className:'cab-row'},[el('span',{},[r,' ',L(a)])]);})])));
  $('induction').scrollIntoView({behavior:'smooth',block:'start'});
}
$('induction').onsubmit=async e=>{
  e.preventDefault();
  const ok=QUIZ.every((_,i)=>document.querySelector(`input[name=q${i}]:checked`)?.value==='0');
  if(!ok){show($('ind-msg'),L('indWrong'),'bad');return;}
  try{
    const v=await C.api('carrier',`/visits/${pending.id}/accredit`,{method:'POST',body:{induction:true}});
    show($('ind-msg'),L('issued'),'good');$('induction').hidden=true;$('day').value=String(Date.parse(v.from)>Date.parse(C.madridHour(1,0))?1:0);selectTab('bookings');
  }catch(err){show($('ind-msg'),errText(err),'bad');}
};

function table(target,heads,rows){
  const head=el('thead',{},el('tr',{},heads.map(h=>el('th',{scope:'col',textContent:L(h)}))));
  target.replaceChildren(head,el('tbody',{},rows.map(r=>el('tr',{},r.map(c=>el('td',{},c))))));
}
const fmtYear=t=>new Date(t).toLocaleDateString(C.lang(),{day:'2-digit',month:'short',year:'numeric',timeZone:'Europe/Madrid'});
function renderFleet(){
  const co=reg.companies[0];
  $('company').replaceChildren(co?el('p',{},[`${co.name} · ${co.vat} · ${co.country} `,chip(co.status)]):el('p',{textContent:L('none')}),
    co&&co.status==='pending'?el('p',{className:'cab-fine',textContent:L('coPending')}):null);
  if(co&&!$('co-name').value){$('co-name').value=co.name;$('co-vat').value=co.vat;$('co-country').value=co.country;}
  const probs=x=>(x.problems||[]).join(', ')||'—';
  table($('t-drivers'),['driver','doc','licence','licExp','status','problems'],reg.drivers.map(d=>[d.name,`${d.docType} ···${d.docLast4}`,d.licence,fmtYear(d.licenceExpiry),chip(d.status),probs(d)]));
  table($('t-vehicles'),['plate','trailer','body','itv','ins','status','problems'],reg.vehicles.map(v=>[v.plate,v.trailer||'—',L('b_'+v.body),fmtYear(v.itvExpiry),fmtYear(v.insuranceExpiry),chip(v.status),probs(v)]));
}
const dateISO=id=>new Date($(id).value+'T12:00:00Z').toISOString();
$('f-company').onsubmit=async e=>{e.preventDefault();
  try{await C.api('carrier','/register/company',{method:'POST',body:{name:$('co-name').value,vat:$('co-vat').value,country:$('co-country').value}});show($('co-msg'),L('coPending'),'good');refresh();}
  catch(err){show($('co-msg'),errText(err),'bad');}};
$('f-driver').onsubmit=async e=>{e.preventDefault();
  try{const d=await C.api('carrier','/register/driver',{method:'POST',body:{name:$('d-name').value,docType:$('d-doctype').value,docNumber:$('d-doc').value,
      licence:$('d-lic').value,licenceExpiry:dateISO('d-exp'),lang:$('d-lang').value}});
    $('d-doc').value='';show($('d-msg'),`${d.name}: ${L('s_'+d.status)}${d.problems?.length?' · '+d.problems.join(', '):''}`,d.status==='verified'?'good':'bad');refresh();}
  catch(err){show($('d-msg'),errText(err),'bad');}};
$('f-vehicle').onsubmit=async e=>{e.preventDefault();
  try{const v=await C.api('carrier','/register/vehicle',{method:'POST',body:{plate:$('v-plate').value,trailer:$('v-trailer').value,body:$('v-body').value,
      itvExpiry:dateISO('v-itv'),insuranceExpiry:dateISO('v-ins'),adr:$('v-adr').checked}});
    show($('v-msg'),`${v.plate}: ${L('s_'+v.status)}${v.problems?.length?' · '+v.problems.join(', '):''}`,v.status==='verified'?'good':'bad');refresh();}
  catch(err){show($('v-msg'),errText(err),'bad');}};

async function renderMessages(){
  const list=(await C.api('carrier','/messages')).slice().reverse();
  $('messages').replaceChildren(...(list.length?list.map(m=>el('li',{},[el('div',{className:'cab-fine',textContent:C.fmtDateTime(m.at)}),el('div',{textContent:m.text})])):[el('li',{textContent:L('none')})]));
}
async function renderStats(){
  const rows=await C.api('carrier','/stats');
  table($('t-stats'),['carriersTh','visitsTh','onTimeTh','earlyTh','lateTh','noShowTh','devTh','rebookTh','cancelledTh','turnTh','overTh','feeTh'],rows.map(r=>[r.carrier,r.visits,r.onTime,r.early||0,r.late,r.noShow,r.absDeviationMinutes?`${r.deviationMinutes>0?'+':''}${r.deviationMinutes} (±${r.absDeviationMinutes})`:'—',r.rebooked||0,r.cancelled,r.turnroundMinutes?r.turnroundMinutes.toFixed(0):'—',r.overstays||0,r.delayPoints||0]));
}

$('day').onchange=refresh;
$('signout').onclick=()=>{C.signOut('carrier');location.reload();};
$('login').onsubmit=signIn;
applyLang();
if(location.hash.startsWith('#pass='))driverView();
else if(C.session('carrier'))C.api('carrier','/me').then(start).catch(()=>{C.signOut('carrier');$('login').hidden=false;});
else $('login').hidden=false;
document.querySelector('[data-tab="bookings"]').setAttribute('aria-selected','true');
const soon=new Date(Date.now()+365*864e5).toISOString().slice(0,10);
for(const id of ['d-exp','v-itv','v-ins'])$(id).value=soon;
setInterval(()=>{if(!$('app').hidden&&tab==='bookings')refresh();},30000);
})();
