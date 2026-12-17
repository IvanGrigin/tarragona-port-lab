'use strict';
// Gate staff account (T-0026): plate or pass check at Eix Transversal, driver document check, exit receipt, offline pass check.
(()=>{
  const C=Cabinet,L=C.L,$=id=>document.getElementById(id),el=C.el;
  const ROLE='gate',KEY='portlab.gate.publicKey';
  C.add({
    tracks:['Challenges','Retos','Направления'],kicker:['Challenge 2 · Gate staff','Reto 2 · Personal de control','Задание 2 · Сотрудник КПП'],
    title:['Eix Transversal gate','Control Eix Transversal','КПП Eix Transversal'],
    loginIntro:['Sign in with the gate staff code.','Entra con el código del personal de control.','Войдите по коду сотрудника КПП.'],
    entry:['Entry','Entrada','Въезд'],exit:['Exit','Salida','Выезд'],
    plate:['Plate (camera reading)','Matrícula (lectura de cámara)','Номер (как прочитала камера)'],
    orToken:['Or paste the pass code','O pega el código del pase','Или вставьте код пропуска'],check:['Check','Comprobar','Проверить'],
    needInput:['Enter a plate or a pass code.','Introduce una matrícula o un código de pase.','Введите номер или код пропуска.'],
    needPlate:['Enter the plate read by the camera together with the pass code.','Introduce también la matrícula leída por la cámara.','Вместе с кодом пропуска введите номер, прочитанный камерой.'],
    expected:['Expected in the next 2 hours','Previstos en las próximas 2 horas','Ожидаются в ближайшие 2 часа'],log:['Shift log','Registro del turno','Журнал смены'],
    none:['Nothing yet.','Nada todavía.','Пока ничего.'],
    gdpr:['Identity check: the officer compares the driver card with the document. Some Chinese ports use face recognition at the gate; in the EU biometrics are a special category of personal data under the GDPR, so this prototype uses the signed pass plus a visual document check instead.',
      'Control de identidad: el agente compara la ficha del conductor con su documento. Algunos puertos chinos usan reconocimiento facial; en la UE la biometría es una categoría especial de datos según el RGPD, por eso este prototipo usa el pase firmado y una comprobación visual del documento.',
      'Проверка личности: сотрудник сверяет карточку водителя с документом. В некоторых портах Китая на КПП распознают лица, но в ЕС биометрия относится к особой категории данных по GDPR, поэтому здесь подписанный пропуск и визуальная сверка документа.'],
    online:['Online · server decisions','En línea · decide el servidor','Онлайн · решение сервера'],
    offlineMode:['Offline · only pass codes can be checked, signature verified on this device','Sin conexión · solo códigos de pase, firma comprobada en este dispositivo','Нет связи · проверяются только коды пропусков, подпись на этом устройстве'],
    noKey:['No public key cached yet. Connect once to download it.','Aún no hay clave pública guardada. Conéctate una vez para descargarla.','Открытый ключ ещё не сохранён. Подключитесь хотя бы раз.'],
    v_ADMIT:['Admit','Pasa','Пропустить'],v_EARLY:['Too early','Demasiado pronto','Слишком рано'],v_LATE:['Late','Tarde','Опоздание'],
    v_NOT_ACCREDITED:['Not accredited','Sin acreditar','Нет допуска'],v_NOT_FOUND:['No booking','Sin reserva','Нет брони'],
    v_ALREADY_INSIDE:['Already inside','Ya está dentro','Уже на территории'],v_NO_ACTIVE_BOOKING:['No active booking','Sin reserva activa','Нет действующей брони'],
    v_EXIT:['Exit registered','Salida registrada','Выезд зарегистрирован'],v_NOT_INSIDE:['Not inside','No está dentro','Нет на территории'],
    v_WRONG_PLATE:['Plate does not match the pass','La matrícula no coincide con el pase','Номер не совпадает с пропуском'],
    h_WRONG_PLATE:['The pass was issued for another vehicle. Do not admit; check the plate reading and call the dispatcher.','El pase es de otro vehículo. No dejar pasar; comprueba la lectura y avisa al despachador.','Пропуск выдан на другую машину. Не пропускать: проверьте чтение номера и вызовите диспетчера.'],
    tooMany:['Too many wrong codes. Wait 15 minutes.','Demasiados códigos erróneos. Espera 15 minutos.','Слишком много неверных кодов. Подождите 15 минут.'],
    v_OFFLINE_VALID:['Pass valid (offline)','Pase válido (sin conexión)','Пропуск действителен (офлайн)'],
    v_OFFLINE_BAD:['Pass not valid (offline)','Pase no válido (sin conexión)','Пропуск недействителен (офлайн)'],
    h_EARLY:['Entry opens in {0} min (30 min before the slot). Send to the waiting area.','La entrada se abre en {0} min (30 min antes de la franja). Enviar a la zona de espera.','Въезд откроется через {0} мин (за 30 мин до слота). Направить в зону ожидания.'],
    h_LATE:['{0} min after the window. The dispatcher decides: new slot or entry at low priority.','{0} min después de la franja. Decide el despachador: nueva franja o entrada con baja prioridad.','{0} мин после окна. Решает диспетчер: новый слот или въезд с низким приоритетом.'],
    h_NOT_ACCREDITED:['Booking exists but the driver has not completed accreditation. Do not admit; the carrier completes it from its account.','Hay reserva pero el conductor no ha completado la acreditación. No dejar pasar; el transportista la completa desde su cuenta.','Бронь есть, но водитель не прошёл аккредитацию. Не пропускать: перевозчик оформит её в своём кабинете.'],
    h_NOT_FOUND:['No booking for this plate. Do not admit; the driver contacts the carrier or the accreditation centre.','No hay reserva para esta matrícula. No dejar pasar; el conductor contacta con su transportista o el centro de acreditación.','Для этого номера нет брони. Не пропускать: водитель обращается к перевозчику или в центр аккредитации.'],
    h_ALREADY_INSIDE:['The truck is registered inside. Check the plate reading.','El camión ya consta dentro. Comprueba la lectura de la matrícula.','Машина уже числится на территории. Проверьте чтение номера.'],
    h_NO_ACTIVE_BOOKING:['The booking was cancelled or already used.','La reserva fue cancelada o ya se usó.','Бронь отменена или уже использована.'],
    h_NOT_INSIDE:['No entry registered for this plate.','No consta entrada para esta matrícula.','Въезд для этого номера не зарегистрирован.'],
    h_OFFLINE:['Verified on this device. Register the passage in the system when the connection is back.','Comprobado en este dispositivo. Registra el paso en el sistema cuando vuelva la conexión.','Проверено на этом устройстве. Зарегистрируйте проезд в системе, когда появится связь.'],
    driverCard:['Driver card · compare with the document','Ficha del conductor · comparar con el documento','Карточка водителя · сверить с документом'],
    v_CHECK_DOCUMENT:['Check the document','Comprobar el documento','Сверьте документ'],v_WRONG_DRIVER:['Wrong driver','Conductor no coincide','Не тот водитель'],
    v_WRONG_TRAILER:['Wrong trailer','Remolque no coincide','Не тот прицеп'],v_BLOCKED:['Driver blocked','Conductor bloqueado','Водитель заблокирован'],
    h_WRONG_DRIVER:['The document does not match the registered driver. Do not open; the incident is recorded.','El documento no coincide con el conductor registrado. No abrir; incidencia registrada.','Документ не совпадает с зарегистрированным водителем. Не открывать, инцидент записан.'],
    h_WRONG_TRAILER:['The trailer is not the one booked. Do not open; the incident is recorded.','El remolque no es el reservado. No abrir; incidencia registrada.','Прицеп не тот, что в брони. Не открывать, инцидент записан.'],
    h_BLOCKED:['Third misuse under the SIT/SAP rules: entry refused, call the accreditation centre.','Tercer uso indebido según el reglamento SIT/SAP: acceso denegado, avisar al centro de acreditaciones.','Третье нарушение по регламенту SIT/SAP: въезд запрещён, вызвать центр аккредитации.'],
    typeDoc:['Last 4 characters of the document shown','Últimos 4 caracteres del documento','Последние 4 символа документа'],
    typeTrailer:['Trailer plate read','Matrícula del remolque','Номер прицепа'],confirmEntry:['Confirm entry','Confirmar entrada','Подтвердить въезд'],
    allowed:['Allowed stay','Estancia permitida','Норма пребывания'],overstay:['Overstay','Exceso de estancia','Превышение'],
    bonusLost:['punctuality bonus lost','bonificación perdida','бонус за пунктуальность снят'],
    parkingTitle:['Wait at the external parking','Esperar en el aparcamiento exterior','Ожидание на внешней парковке'],
    parkingText:['{0}. The truck is called in when the terminal is ready; it does not queue on the access road.','{0}. Se llama al camión cuando la terminal está lista; no hace cola en el acceso.','{0}. Машину вызовут, когда терминал будет готов; в очереди на подъезде она не стоит.'],
    directions:['Directions','Cómo llegar','Как проехать'],
    inspectYes:['Selected for inspection: drive to the inspection post','Seleccionado para inspección: ir al puesto de inspección','Выбран для досмотра: проехать на пост досмотра'],
    inspectNo:['No inspection this time','Sin inspección esta vez','Досмотр не назначен'],
    inspectWhy:['Random draw with probability {0}% from risk {1}/100 ({2}).','Sorteo aleatorio con probabilidad {0}% según riesgo {1}/100 ({2}).','Случайный выбор с вероятностью {0}% по риску {1}/100 ({2}).'],
    docMatches:['Document matches · open barrier','El documento coincide · abrir barrera','Документ совпадает · открыть шлагбаум'],
    docNoMatch:['Document does not match','El documento no coincide','Документ не совпадает'],
    mismatch:['Keep the barrier closed, keep the driver at the gate and call the Port Police and the dispatcher. The entry has already been recorded by the system; the dispatcher must correct it.','Mantén la barrera cerrada, retén al conductor y avisa a la Policía Portuaria y al despachador. El sistema ya registró la entrada; el despachador debe corregirla.','Шлагбаум не открывать, водителя задержать у КПП, вызвать полицию порта и диспетчера. Въезд уже записан системой, диспетчер должен его исправить.'],
    opened:['Barrier opened.','Barrera abierta.','Шлагбаум открыт.'],next:['Next truck','Siguiente camión','Следующая машина'],
    company:['Company','Empresa','Компания'],cargo:['Cargo','Carga','Груз'],terminal:['Terminal','Terminal','Терминал'],window:['Window','Franja','Окно'],
    name:['Name','Nombre','Имя'],doc:['Document','Documento','Документ'],last4:['last 4','últimos 4','последние 4'],licence:['Licence','Permiso','Права'],
    receipt:['E-receipt','Recibo electrónico','Электронная квитанция'],inAt:['In','Entrada','Въезд'],outAt:['Out','Salida','Выезд'],
    minutes:['Time in port','Tiempo en puerto','Время в порту'],min:['min','min','мин'],onTime:['On time','A tiempo','Вовремя'],late:['Late','Tarde','С опозданием'],
    yes:['yes','sí','да'],no:['no','no','нет'],
    typeGross:['Weighbridge reading, kg (declared cargo {0} kg)','Peso en báscula, kg (carga declarada {0} kg)','Показание весов, кг (заявлен груз {0} кг)'],
    typeSeal:['Seal number on the truck','Número de precinto en el camión','Номер пломбы на машине'],
    v_SEAL_MISMATCH:['Seal does not match','El precinto no coincide','Пломба не та'],
    v_WEIGHT_MISMATCH:['Weight does not match','El peso no coincide','Вес не сходится'],
    h_SEAL_MISMATCH:['Do not admit. Hold the truck for inspection. The incident is recorded.','No admitir. Retener el camión para inspección. El incidente queda registrado.','Не впускать. Задержать машину для досмотра. Инцидент записан.'],
    h_WEIGHT_MISMATCH:['More than 5 % away from the declared cargo. Hold for inspection. The incident is recorded.','Más de un 5 % de diferencia con la carga declarada. Retener para inspección. El incidente queda registrado.','Расхождение с заявленным грузом больше 5 %. Задержать для досмотра. Инцидент записан.']
  });
  let mode='in';

  function translate(){
    document.querySelectorAll('[data-l]').forEach(n=>{n.textContent=L(n.dataset.l);});
    document.title='Tarragona Port Lab | '+L('title');
    $('plate').placeholder='1234 ABC';
  }
  const tone=d=>d==='ADMIT'||d==='EXIT'||d==='OFFLINE_VALID'?'ok':d==='EARLY'||d==='LATE'||d==='ALREADY_INSIDE'||d==='CHECK_DOCUMENT'?'warn':'no';
  let lastQuery=null;
  const windowText=v=>`${C.fmtTime(v.from)}–${C.fmtTime(v.to)}`;
  const dl=pairs=>el('dl',{},pairs.filter(([,v])=>v!=null&&v!=='').flatMap(([k,v])=>[el('dt',{textContent:L(k)}),el('dd',{textContent:v})]));

  function closeVerdict(){$('verdict').hidden=true;$('plate').value='';$('token').value='';$('plate').focus();refresh();}
  function showVerdict(decision,{visit,driver,company,minutes,payload,inspect,inspectProbability,risk,riskReasons,parking}={}){
    const v=$('verdict');v.className='verdict '+tone(decision);
    // Unknown server codes are shown as they are, in red.
    const title=L('v_'+decision);
    $('v-title').textContent=title==='v_'+decision?decision:title;
    const body=[];
    const plate=visit?.plate??payload?.plate;
    if(plate)body.push(el('div',{className:'plate',textContent:plate}));
    if(visit)body.push(dl([['company',company],['cargo',L('c_'+visit.cargo)],['terminal',L('t_'+visit.terminal)],['window',windowText(visit)]]));
    else if(payload)body.push(dl([['terminal',L('t_'+payload.terminal)],['window',`${C.fmtTime(payload.from)}–${C.fmtTime(payload.to)}`]]));
    const hint={EARLY:'h_EARLY',LATE:'h_LATE',NOT_ACCREDITED:'h_NOT_ACCREDITED',NOT_FOUND:'h_NOT_FOUND',ALREADY_INSIDE:'h_ALREADY_INSIDE',
      NO_ACTIVE_BOOKING:'h_NO_ACTIVE_BOOKING',NOT_INSIDE:'h_NOT_INSIDE',WRONG_PLATE:'h_WRONG_PLATE',OFFLINE_VALID:'h_OFFLINE',
      SEAL_MISMATCH:'h_SEAL_MISMATCH',WEIGHT_MISMATCH:'h_WEIGHT_MISMATCH',WRONG_DRIVER:'h_WRONG_DRIVER',WRONG_TRAILER:'h_WRONG_TRAILER',BLOCKED:'h_BLOCKED'}[decision];
    if(hint)body.push(el('p',{textContent:L(hint,String(Math.max(0,minutes||0)))}));
    if(decision==='EXIT'&&visit?.receipt){
      const r=visit.receipt;
      body.push(el('div',{className:'card'},[el('strong',{textContent:L('receipt')+' · '+visit.id}),
        dl([['inAt',C.fmtTime(r.in)],['outAt',C.fmtTime(r.out)],['minutes',`${r.minutes} ${L('min')}`],['allowed',`${r.allowedMinutes} ${L('min')}`],
          ['onTime',L(r.onTime?'yes':'no')],['overstay',r.overstayMinutes?`${r.overstayMinutes} ${L('min')} · +€${r.surchargeEUR} · ${L('bonusLost')}`:L('no')],['name',r.driver]])]));
    }
    if(decision==='EARLY'&&parking){
      // Early trucks wait at the external parking and are called in; they do not queue on the access road.
      const link=el('a',{href:`https://www.google.com/maps/search/?api=1&query=${parking.lat},${parking.lon}`,target:'_blank',rel:'noopener',textContent:L('directions')});
      body.push(el('div',{className:'card'},[el('strong',{textContent:L('parkingTitle')}),el('p',{textContent:L('parkingText',parking.name)}),link]));
    }
    if(decision==='ADMIT'&&inspect!==undefined){
      body.push(el('div',{className:'card'},[el('strong',{textContent:L(inspect?'inspectYes':'inspectNo')}),
        el('p',{className:'fine',textContent:L('inspectWhy',String(Math.round((inspectProbability||0)*100)),String(risk??0),(riskReasons||[]).join('; ')||'—')})]));
    }
    const actions=[];
    if(decision==='CHECK_DOCUMENT'){
      // The server keeps the document's last characters; the officer types what the document and trailer show.
      if(driver)body.push(el('div',{className:'card'},[el('strong',{textContent:L('driverCard')}),dl([['name',driver.name],['doc',driver.docType],['licence',driver.licence]])]));
      const doc=el('input',{maxLength:6,autocomplete:'off',className:'plate-input'}),trailer=el('input',{maxLength:12,autocomplete:'off',className:'plate-input'});
      const gross=el('input',{type:'number',min:1,max:100000,inputMode:'numeric',className:'plate-input'}),seal=el('input',{maxLength:30,autocomplete:'off',className:'plate-input'});
      body.push(el('label',{},[el('span',{textContent:L('typeDoc')}),doc]),el('label',{},[el('span',{textContent:L('typeTrailer')}),trailer]));
      if(visit?.netKg)body.push(el('label',{},[el('span',{textContent:L('typeGross',String(visit.netKg))}),gross]));
      if(visit?.sealed)body.push(el('label',{},[el('span',{textContent:L('typeSeal')}),seal]));
      const go=el('button',{type:'button',className:'yes',textContent:L('confirmEntry')});
      go.onclick=async()=>{
        go.disabled=true;
        try{const r=await C.api(ROLE,'/gate',{method:'POST',body:{...lastQuery,docLast4:doc.value.trim(),trailer:trailer.value.trim(),grossKg:parseInt(gross.value,10)||0,seal:seal.value.trim()}});showVerdict(r.decision,r);}
        catch(err){go.disabled=false;$('v-body').append(el('p',{textContent:err.message}));}
      };
      const cancel=el('button',{type:'button',textContent:L('next')});cancel.onclick=closeVerdict;
      actions.push(go,cancel);
      $('v-body').replaceChildren(...body);$('v-actions').replaceChildren(...actions);v.hidden=false;doc.focus();return;
    }else{
      const next=el('button',{type:'button',className:'yes',textContent:L('next')});next.onclick=closeVerdict;actions.push(next);
    }
    $('v-body').replaceChildren(...body);$('v-actions').replaceChildren(...actions);
    v.hidden=false;actions[0]?.focus();
  }

  async function offlineCheck(token){
    const raw=C.store.get(KEY);
    if(!raw){$('check-state').textContent=L('noKey');return;}
    const r=await PortPass.verify(token,JSON.parse(raw),{gate:'Eix Transversal',plate:$('plate').value.trim()});
    showVerdict(r.code==='VALID'?'OFFLINE_VALID':'OFFLINE_BAD',{payload:r.payload,minutes:r.early||r.late});
    if(r.code!=='VALID')$('v-body').append(el('p',{textContent:r.code}));
  }

  async function check(e){
    e.preventDefault();
    const plate=$('plate').value.trim(),token=$('token').value.trim();
    $('check-state').textContent='';
    if(!plate&&!token){$('check-state').textContent=L('needInput');return;}
    // The pass must belong to the vehicle at the barrier, so a code alone is not enough.
    if(token&&!plate){$('check-state').textContent=L('needPlate');return;}
    $('check').disabled=true;
    try{
      lastQuery={plate,token,direction:mode};
      const r=await C.api(ROLE,'/gate',{method:'POST',body:lastQuery});
      setNet(true);showVerdict(r.decision,r);
    }catch(err){
      if(err.status===0){setNet(false);if(token&&mode==='in')await offlineCheck(token);else $('check-state').textContent=L('offlineMode');}
      else if(err.status===401)signedOut();
      else $('check-state').textContent=err.message;
    }finally{$('check').disabled=false;}
  }

  function setNet(ok){$('net').textContent=L(ok?'online':'offlineMode');}

  async function refresh(){
    if(!C.session(ROLE))return;
    try{
      const [visits,events]=await Promise.all([C.api(ROLE,'/visits?day='+C.dayParam()),C.api(ROLE,'/events?day='+C.dayParam())]);
      setNet(true);
      const now=Date.now(),soon=visits.filter(v=>['booked','accredited'].includes(v.status)&&Date.parse(v.to)>=now&&Date.parse(v.from)<=now+2*3600e3);
      $('expected').replaceChildren(...(soon.length?soon.map(v=>el('li',{},[el('span',{className:'pl',textContent:v.plate}),
        el('span',{textContent:`${windowText(v)} · ${L('c_'+v.cargo)}`}),el('span',{className:'tag '+(v.status==='accredited'?'ok':'warn'),textContent:L('s_'+v.status)})])):[el('li',{textContent:L('none')})]));
      const recent=events.slice(-30).reverse();
      $('log').replaceChildren(...(recent.length?recent.map(ev=>el('li',{},[el('span',{textContent:C.fmtTime(ev.at)}),el('span',{className:'pl',textContent:ev.plate||'—'}),
        el('span',{className:'tag '+tone(ev.decision),textContent:`${L(ev.direction==='in'?'entry':'exit')} · ${L('v_'+ev.decision)==='v_'+ev.decision?ev.decision:L('v_'+ev.decision)}`})])):[el('li',{textContent:L('none')})]));
    }catch(err){if(err.status===0)setNet(false);else if(err.status===401)signedOut();}
  }

  function signedOut(){C.signOut(ROLE);$('desk').hidden=true;$('login').hidden=false;$('signout').hidden=true;}
  function signedIn(){$('login').hidden=true;$('desk').hidden=false;$('signout').hidden=false;refresh();$('plate').focus();}

  $('login-form').onsubmit=async e=>{
    e.preventDefault();$('login-state').textContent='';
    try{await C.signIn(ROLE,$('code').value);$('code').value='';signedIn();}
    catch(err){$('login-state').textContent=err.status===0?L('offline'):err.status===429?L('tooMany'):L('badCode');}
  };
  $('signout').onclick=signedOut;
  for(const [id,m] of [['mode-in','in'],['mode-out','out']])$(id).onclick=()=>{mode=m;$('mode-in').setAttribute('aria-pressed',String(m==='in'));$('mode-out').setAttribute('aria-pressed',String(m==='out'));$('plate').focus();};
  $('check-form').onsubmit=check;
  $('lang').value=C.lang();
  $('lang').onchange=()=>{C.setLang($('lang').value);translate();refresh();};
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('verdict').hidden)closeVerdict();});
  translate();
  // The public key lets the gate verify passes without a connection.
  C.config().then(cfg=>{if(cfg.publicKey)C.store.set(KEY,JSON.stringify(cfg.publicKey));}).catch(()=>{});
  if(C.session(ROLE))signedIn();
  setInterval(refresh,30000);
  if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
