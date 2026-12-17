'use strict';
const q=id=>document.getElementById(id);
const P=PortPass;
const text={
  tracks:['Challenges','Retos','Направления'],sea:['SEA slots','Franjas SEA','Слоты SEA'],road:['Road dispatch','Tráfico vial','Диспетчерская дорог'],
  kicker:['Challenge 2 · Accreditations','Reto 2 · Acreditaciones','Задание 2 · Аккредитация'],
  title:['Digital access pass','Pase digital de acceso','Цифровой пропуск'],
  intro:['An occasional driver is accredited before the trip. The terminal creates the visit, the driver completes a short induction on a phone, and the gate reads the plate. No plastic card to issue or return.',
    'El conductor ocasional se acredita antes del viaje. La terminal crea la visita, el conductor hace una breve formación en el móvil y el control lee la matrícula. Sin tarjeta física que emitir ni devolver.',
    'Разовый водитель проходит аккредитацию до поездки. Терминал создаёт визит, водитель проходит короткий инструктаж с телефона, а камера на КПП читает номер. Пластиковую карту не нужно ни выдавать, ни возвращать.'],
  tabTerminal:['1 · Terminal or carrier','1 · Terminal o transportista','1 · Терминал или перевозчик'],tabDriver:['2 · Driver','2 · Conductor','2 · Водитель'],tabGate:['3 · Gate','3 · Control de acceso','3 · КПП'],
  termHead:['Create a visit','Crear una visita','Создать визит'],plate:['Tractor plate','Matrícula de la tractora','Номер тягача'],trailer:['Trailer plate','Matrícula del remolque','Номер прицепа'],
  company:['Carrier company','Empresa transportista','Компания-перевозчик'],terminal:['Terminal','Terminal','Терминал'],gate:['Access gate','Acceso','Въезд'],
  seaRef:['SEA reference (optional)','Referencia SEA (opcional)','Номер SEA (необязательно)'],from:['Window from','Franja desde','Окно с'],to:['Window to','Franja hasta','Окно до'],
  west:['PIF inspection area','Zona de inspección PIF','Зона досмотра PIF'],central:['Central quay yard','Explanada del muelle central','Площадка центрального причала'],navarra:['Navarra quay yard','Explanada del muelle de Navarra','Площадка причала Navarra'],
  create:['Create visit and driver link','Crear visita y enlace del conductor','Создать визит и ссылку для водителя'],visitId:['Visit','Visita','Визит'],
  driverLink:['Driver link','Enlace del conductor','Ссылка для водителя'],copy:['Copy','Copiar','Копировать'],copied:['Copied','Copiado','Скопировано'],
  openLink:['Open as driver','Abrir como conductor','Открыть как водитель'],
  linkNote:['The link carries only visit data after the # sign, which browsers do not send to servers. It contains no name or document number.',
    'El enlace solo lleva datos de la visita tras el signo #, que el navegador no envía al servidor. No contiene nombre ni número de documento.',
    'Ссылка содержит только данные визита после знака #, браузер не отправляет их на сервер. Имени и номера документа в ней нет.'],
  badWindow:['The window must end after it starts.','La franja debe terminar después de empezar.','Окно должно заканчиваться позже, чем начинается.'],
  driverHead:['Accreditation before arrival','Acreditación antes de llegar','Аккредитация до приезда'],
  driverNone:['Open the driver link created in step 1.','Abre el enlace del conductor creado en el paso 1.','Откройте ссылку для водителя из шага 1.'],
  step1:['Identity','Identidad','Личность'],
  confirmId:['I confirm that my identity document is valid on the visit date.','Confirmo que mi documento de identidad es válido en la fecha de la visita.','Подтверждаю, что мой документ действителен на дату визита.'],
  identityNote:['Demo: nothing is stored or sent. In a pilot the port would check the document against its accreditation systems before the trip.',
    'Demostración: no se guarda ni se envía nada. En un piloto el puerto comprobaría el documento con sus sistemas de acreditación antes del viaje.',
    'Демо: ничего не сохраняется и не отправляется. В пилоте порт сверит документ со своими системами аккредитации до поездки.'],
  step2:['Safety induction · about 90 s','Formación de seguridad · unos 90 s','Инструктаж по безопасности · около 90 с'],
  ind1:['Speed limit inside the port: 20 km/h unless signs say otherwise.','Velocidad máxima en el puerto: 20 km/h salvo otra señalización.','Скорость в порту не выше 20 км/ч, если знаки не требуют иного.'],
  ind2:['Wear a high-visibility vest whenever you leave the cab.','Usa chaleco de alta visibilidad siempre que bajes de la cabina.','Выходя из кабины, всегда надевай светоотражающий жилет.'],
  ind3:['Never walk under suspended loads or inside crane and stacking areas.','No pases nunca bajo cargas suspendidas ni por zonas de grúas y apilado.','Никогда не проходи под подвешенным грузом и по зонам кранов и штабелей.'],
  ind4:['Follow the route to your terminal. Stay in the cab at the terminal unless staff instruct you.','Sigue la ruta hasta tu terminal. Quédate en la cabina salvo indicación del personal.','Едь по маршруту к своему терминалу. На терминале оставайся в кабине, если персонал не скажет иначе.'],
  inductionDemo:['Demo content, not official Port of Tarragona rules.','Contenido de demostración, no son normas oficiales del Puerto de Tarragona.','Демонстрационный текст, не официальные правила порта Таррагоны.'],
  step3:['Three questions','Tres preguntas','Три вопроса'],
  q1:['What is the speed limit inside the port?','¿Cuál es la velocidad máxima en el puerto?','Какая скорость разрешена в порту?'],
  q2:['When must you wear a high-visibility vest?','¿Cuándo debes llevar chaleco de alta visibilidad?','Когда нужно надевать светоотражающий жилет?'],
  q2a:['Whenever I leave the cab','Siempre que bajo de la cabina','Всегда, когда выхожу из кабины'],q2b:['Only at night','Solo de noche','Только ночью'],
  q3:['May you walk under a suspended load?','¿Puedes pasar bajo una carga suspendida?','Можно ли проходить под подвешенным грузом?'],
  no:['No','No','Нет'],yes:['Yes, if it is quick','Sí, si es rápido','Да, если быстро'],
  finish:['Finish and get the pass','Terminar y obtener el pase','Завершить и получить пропуск'],
  idFail:['Confirm your identity document first.','Confirma primero tu documento de identidad.','Сначала подтвердите документ.'],
  quizFail:['Some answers are wrong. Read the induction and try again.','Hay respuestas incorrectas. Lee la formación y vuelve a intentarlo.','Есть ошибки. Перечитайте инструктаж и попробуйте снова.'],
  passHead:['Single-use access pass','Pase de acceso de un solo uso','Одноразовый пропуск'],
  passNote:['Drive up to the Eix Transversal camera. The plate opens the gate. Use the code only if the camera cannot read the plate.',
    'Acércate a la cámara del Eix Transversal. La matrícula abre la barrera. Usa el código solo si la cámara no la lee.',
    'Подъезжайте к камере на Eix Transversal: шлагбаум откроется по номеру. Код нужен, только если камера не прочитала номер.'],
  passCode:['Pass code','Código del pase','Код пропуска'],checkCode:['Check code','Código de verificación','Проверочный код'],
  window:['Window','Franja','Окно'],gateLabel:['Gate','Acceso','Въезд'],issued:['Issued','Emitido','Выдан'],company2:['Carrier','Transportista','Перевозчик'],
  gateHead:['Gate check · Eix Transversal','Control de acceso · Eix Transversal','Проверка на КПП · Eix Transversal'],
  anpr:['Plate read by the camera (simulated)','Matrícula leída por la cámara (simulada)','Номер, прочитанный камерой (симуляция)'],
  token:['Pass code (optional fallback)','Código del pase (alternativa opcional)','Код пропуска (запасной вариант)'],
  check:['Check access','Comprobar acceso','Проверить доступ'],
  needInput:['Enter a plate or a pass code.','Introduce una matrícula o un código.','Введите номер или код пропуска.'],
  VALID:['Valid · open the barrier','Válido · abrir barrera','Действителен · открыть шлагбаум'],
  NOT_FOUND:['No pass for this plate · send to the accreditation office','Sin pase para esta matrícula · a la oficina de acreditación','Для этого номера пропуска нет · направить в бюро пропусков'],
  WRONG_PLATE:['Plate does not match the pass','La matrícula no coincide con el pase','Номер не совпадает с пропуском'],
  OUTSIDE_WINDOW:['Outside the time window','Fuera de la franja','Вне временного окна'],
  WRONG_GATE:['Pass issued for another gate','Pase emitido para otro acceso','Пропуск выдан на другой въезд'],
  ALREADY_USED:['Pass already used','Pase ya utilizado','Пропуск уже использован'],
  BAD_SIGNATURE:['Signature not valid · possible forgery','Firma no válida · posible falsificación','Подпись недействительна · возможна подделка'],
  MALFORMED:['Code not readable','Código ilegible','Код не читается'],
  early:['{n} min early','{n} min antes','на {n} мин раньше'],late:['{n} min late','{n} min tarde','на {n} мин позже'],
  laneHead:['Lane time per truck','Tiempo por camión en el carril','Время на полосе на одну машину'],
  lanePre:['Pass and plate camera','Pase y cámara de matrículas','Пропуск и камера номеров'],laneCard:['Port card holder','Con tarjeta del puerto','С картой порта'],
  laneNone:['Occasional driver without pass','Conductor ocasional sin pase','Разовый водитель без пропуска'],
  laneNote:['Assumed values, not measurements. Measured lane times need the port\'s In–Out records.','Valores supuestos, no medidos. Los tiempos reales requieren los registros In–Out del puerto.','Это допущения, а не замеры. Для реальных значений нужны записи In–Out порта.'],
  keyHead:['Issuer key','Clave del emisor','Ключ эмитента'],
  keyNote:['Demo key generated in this browser, not a production PKI. To check passes on another device, copy the public key there.','Clave de demostración generada en este navegador, no es una PKI de producción. Para verificar en otro dispositivo, copia allí la clave pública.','Демо-ключ создан в этом браузере, это не промышленная PKI. Чтобы проверять пропуска на другом устройстве, скопируйте туда открытый ключ.'],
  importKey:['Trust a pasted public key','Confiar en una clave pública pegada','Доверять вставленному открытому ключу'],
  keyImported:['Public key saved for gate checks.','Clave pública guardada para el control.','Открытый ключ сохранён для проверки.'],keyBad:['Not a valid public key.','No es una clave pública válida.','Это не открытый ключ.'],
  pastePrompt:['Paste the issuer public key (JSON)','Pega la clave pública del emisor (JSON)','Вставьте открытый ключ эмитента (JSON)'],
  infoHead:['How a pilot would work','Cómo funcionaría un piloto','Как это работало бы в пилоте'],
rule:["What happens today: the port's access regulation (SIT/SAP) says a driver without accreditation is identified at the gate and receives a provisional accreditation there, valid for one operation and free for the first three accesses in three months. This pass moves that same step to before the truck leaves.",
    "Qué pasa hoy: el reglamento de control de accesos del puerto (SIT/SAP) dice que al conductor sin acreditación se le identifica en la puerta y se le da allí una acreditación provisional, válida para una operación y gratuita los tres primeros accesos en tres meses. Este pase hace ese mismo paso antes de que el camión salga.",
    "Как сейчас: по регламенту доступа порта (SIT/SAP) водителя без аккредитации опознают на КПП и там же выдают временный пропуск на одну операцию, первые три въезда за три месяца бесплатно. Наш пропуск переносит этот же шаг на время до того, как грузовик выехал."],
    gdpr:['Data minimisation: the pass holds plate, trailer, gate, terminal, time window and visit number. Identity data stay in the port\'s accreditation system. Visit records are deleted a fixed number of days after the window.',
    'Minimización de datos: el pase contiene matrícula, remolque, acceso, terminal, franja y número de visita. Los datos de identidad quedan en el sistema de acreditación del puerto. Las visitas se borran un número fijo de días después de la franja.',
    'Минимум данных: в пропуске номер тягача и прицепа, въезд, терминал, окно и номер визита. Личные данные остаются в системе аккредитации порта. Записи о визитах удаляются через заданное число дней после окна.'],
  isps:['Security: identity is checked before arrival instead of at the barrier. The camera opens the gate only when plate, window and visit match. Police keep random and exception checks.',
    'Seguridad: la identidad se comprueba antes de llegar y no en la barrera. La cámara abre solo si coinciden matrícula, franja y visita. La policía mantiene controles aleatorios y de excepción.',
    'Безопасность: личность проверяется до приезда, а не у шлагбаума. Камера открывает въезд, только если совпали номер, окно и визит. Полиция оставляет выборочные проверки и разбор исключений.'],
  fallback:['No smartphone: the terminal or carrier prints the code or the check code; the plate camera still works without it.',
    'Sin smartphone: la terminal o el transportista imprime el código o el código de verificación; la cámara funciona igualmente con la matrícula.',
    'Нет смартфона: терминал или перевозчик печатает код или проверочный код; камера по номеру работает и без него.'],
  pays:['Costs and benefits: the Port Authority and terminals pay for the service and save counter time, lane queues and missed slots. Carriers save waiting time; occasional drivers no longer need a card.',
    'Costes y beneficios: la Autoridad Portuaria y las terminales financian el servicio y ahorran atención en oficina, colas y franjas perdidas. Los transportistas esperan menos; el conductor ocasional ya no necesita tarjeta.',
    'Затраты и выгода: Портовое управление и терминалы оплачивают сервис и экономят время бюро пропусков, очереди на полосах и сорванные слоты. Перевозчики меньше ждут, разовому водителю не нужна карта.'],
  integ:['Integration points to confirm with the port: accreditation systems (SIT, SAP), SEA bookings as the source of visits, and a plate camera at Eix Transversal.',
    'Puntos de integración a confirmar con el puerto: sistemas de acreditación (SIT, SAP), reservas SEA como origen de las visitas y una cámara de matrículas en el Eix Transversal.',
    'Точки интеграции, которые нужно подтвердить с портом: системы аккредитации (SIT, SAP), брони SEA как источник визитов и камера номеров на Eix Transversal.']
};
const languages=['en','es','ru'];
let lang=languages.includes(localStorage.getItem('portlab.language.v2'))?localStorage.getItem('portlab.language.v2'):'en';
const L=(k,n)=>(text[k]?.[languages.indexOf(lang)]??k).replace('{n}',n);
const store={
  get:(k,d)=>{try{return JSON.parse(localStorage.getItem('portlab.pass.'+k))??d;}catch{return d;}},
  set:(k,v)=>localStorage.setItem('portlab.pass.'+k,JSON.stringify(v))
};
const terminalName=id=>L(id),fmt=iso=>new Date(iso).toLocaleString(lang,{dateStyle:'short',timeStyle:'short'});
let lastGate=null,visit=null;

async function keys(){
  let k=store.get('keys',null);
  if(!k){k=await P.generateKeys();store.set('keys',k);}
  return k;
}
const gateKey=async()=>store.get('trusted',null)??(await keys()).publicJwk;

function applyLanguage(){
  document.documentElement.lang=lang;
  document.title='Tarragona Port Lab | '+L('title');
  for(const el of document.querySelectorAll('[data-l]'))el.textContent=L(el.dataset.l);
  if(visit)showVisit();
  if(lastGate)showGate(lastGate);
  renderPass();
}
q('lang').value=lang;
q('lang').onchange=()=>{lang=q('lang').value;localStorage.setItem('portlab.language.v2',lang);applyLanguage();};

function selectTab(name){
  for(const b of document.querySelectorAll('[data-tab]')){
    const on=b.dataset.tab===name;b.setAttribute('aria-selected',String(on));q(b.dataset.tab).hidden=!on;
  }
}
for(const b of document.querySelectorAll('[data-tab]'))b.onclick=()=>selectTab(b.dataset.tab);

// datetime-local wants local time without zone
const localInput=d=>new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);
{const now=new Date();now.setSeconds(0,0);q('v-from').value=localInput(new Date(now.getTime()-15*60000));q('v-to').value=localInput(new Date(now.getTime()+105*60000));}

q('visit-form').onsubmit=e=>{
  e.preventDefault();
  const from=new Date(q('v-from').value),to=new Date(q('v-to').value);
  if(!(to>from)){q('visit-state').textContent=L('badWindow');return;}
  const v={id:'V-'+P.toB64u(crypto.getRandomValues(new Uint8Array(4))).toUpperCase().slice(0,6),
    plate:P.normPlate(q('v-plate').value),trailer:P.normPlate(q('v-trailer').value),company:q('v-company').value.trim().slice(0,60),
    terminal:q('v-terminal').value,gate:q('v-gate').value,sea:q('v-sea').value.trim().slice(0,20),from:from.toISOString(),to:to.toISOString()};
  const link=location.href.split('#')[0]+'#driver='+P.toB64u(new TextEncoder().encode(JSON.stringify(v)));
  q('visit-state').textContent='';q('visit-out').hidden=false;q('visit-id').textContent=v.id;
  q('driver-link').value=link;q('open-link').href=link;
};
async function copy(id,button){await navigator.clipboard?.writeText(q(id).value).catch(()=>{});button.textContent=L('copied');setTimeout(()=>button.textContent=L('copy'),1200);}
q('copy-link').onclick=e=>copy('driver-link',e.target);
q('copy-token').onclick=e=>copy('pass-token',e.target);
q('copy-key').onclick=e=>copy('pub-key',e.target);
q('open-link').onclick=e=>{e.preventDefault();location.hash=new URL(q('open-link').href).hash;};

function readVisit(){
  const m=location.hash.match(/^#driver=([A-Za-z0-9_-]+)$/);
  if(!m)return null;
  try{const v=JSON.parse(new TextDecoder().decode(P.fromB64u(m[1])));return v?.id&&v.plate&&v.from&&v.to?v:null;}catch{return null;}
}
function rows(target,pairs){
  target.replaceChildren(...pairs.flatMap(([k,v])=>{const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=k;dd.textContent=v;return [dt,dd];}));
}
function showVisit(){
  rows(q('visit-summary'),[[L('visitId'),visit.id],[L('plate'),visit.plate],[L('trailer'),visit.trailer||'—'],[L('company2'),visit.company||'—'],
    [L('terminal'),terminalName(visit.terminal)],[L('gateLabel'),'Eix Transversal'],[L('window'),fmt(visit.from)+' – '+fmt(visit.to)],...(visit.sea?[['SEA',visit.sea]]:[])]);
}
function route(){
  visit=readVisit();
  q('driver-none').hidden=!!visit;q('driver-flow').hidden=!visit;
  if(visit){showVisit();selectTab('driver');renderPass();}
}
window.addEventListener('hashchange',route);

function renderPass(){
  const issued=visit&&store.get('issued',[]).find(t=>P.decode(t)?.payload.visit===visit.id);
  q('pass-card').hidden=!issued;q('driver-form').hidden=!!issued;
  if(!issued)return;
  const p=P.decode(issued).payload;
  q('pass-plate').textContent=p.plate;
  rows(q('pass-details'),[[L('window'),fmt(p.from)+' – '+fmt(p.to)],[L('terminal'),terminalName(p.terminal)],[L('gateLabel'),'Eix Transversal'],[L('visitId'),p.visit],[L('issued'),fmt(p.issued)]]);
  q('pass-token').value=issued;
  P.checkCode(issued).then(c=>{q('check-code').textContent=c;});
}
q('driver-form').onsubmit=async e=>{
  e.preventDefault();
  if(!q('id-ok').checked){q('driver-state').textContent=L('idFail');return;}
  const answers=['q1','q2','q3'].map(n=>document.querySelector(`input[name=${n}]:checked`)?.value);
  if(answers.some(a=>a!=='a')){q('driver-state').textContent=L('quizFail');return;}
  q('driver-state').textContent='';
  // ponytail: the demo issuer signs in the browser; a pilot signs on the port server after its own identity check.
  const token=await P.sign(P.payloadFor(visit),(await keys()).privateJwk);
  store.set('issued',[...store.get('issued',[]).filter(t=>P.decode(t)?.payload.visit!==visit.id),token].slice(-50));
  renderPass();
};

function showGate(r){
  const out=q('gate-result');out.hidden=false;out.dataset.ok=String(r.code==='VALID');
  const detail=r.early?L('early',r.early):r.late?L('late',r.late):'';
  const p=r.payload;
  out.replaceChildren(document.createTextNode(L(r.code)+(detail?' · '+detail:'')));
  if(p){const small=document.createElement('small');small.textContent=`${p.plate} · ${terminalName(p.terminal)} · ${fmt(p.from)} – ${fmt(p.to)} · ${p.visit}`;out.append(small);}
}
q('gate-form').onsubmit=async e=>{
  e.preventDefault();
  const plate=q('g-plate').value.trim(),token=q('g-token').value.trim();
  if(!plate&&!token){q('gate-result').hidden=false;q('gate-result').dataset.ok='false';q('gate-result').textContent=L('needInput');lastGate=null;return;}
  const options={gate:'eix',now:new Date(),used:new Set(store.get('used',[]))},key=await gateKey();
  const r=token?await P.verify(token,key,{...options,plate:plate||null}):await P.verifyPlate(plate,store.get('issued',[]),key,options);
  if(r.code==='VALID')store.set('used',[...store.get('used',[]),r.payload.nonce].slice(-500));
  lastGate=r;showGate(r);
};
q('import-key').onclick=()=>{
  const pasted=prompt(L('pastePrompt'));
  if(!pasted)return;
  try{const jwk=JSON.parse(pasted);if(jwk.kty!=='EC'||jwk.crv!=='P-256'||!jwk.x||!jwk.y)throw 0;
    store.set('trusted',{kty:'EC',crv:'P-256',x:jwk.x,y:jwk.y});q('key-state').textContent=L('keyImported');q('pub-key').value=pasted;}
  catch{q('key-state').textContent=L('keyBad');}
};

(async()=>{
  q('pub-key').value=JSON.stringify(await gateKey());
  selectTab('terminal');route();applyLanguage();
})();
