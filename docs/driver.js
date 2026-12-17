'use strict';
// Driver app (T-0046): one truck's day on a phone. The signed pass and its check code, the window and terminal,
// live status, messages from the port (moved slot, called in from the parking), arrival at 20 km and the exit receipt.
// A pass link (#pass=) works without any account; the demo picks a truck of the demo carrier.
(()=>{
  const C=Cabinet,L=C.L,el=C.el,$=id=>document.getElementById(id),ROLE='carrier';
  C.add({
    tracks:['Challenges','Retos','Направления'],kicker:['Challenge 2 · Driver','Reto 2 · Conductor','Задание 2 · Водитель'],title:['My trip to the port','Mi viaje al puerto','Моя поездка в порт'],
    intro:['Everything the driver needs on the phone: the pass to show at Eix Transversal, the booked window and terminal, and what the port says on the way.','Todo lo que el conductor necesita en el móvil: el pase para Eix Transversal, la franja y la terminal reservadas y lo que el puerto le dice por el camino.','Всё, что нужно водителю в телефоне: пропуск для КПП Eix Transversal, забронированное окно и терминал и сообщения порта по дороге.'],
    pick:['I drive','Conduzco','Я веду машину'],noTrucks:['No trucks booked today for this carrier.','Este transportista no tiene camiones reservados hoy.','У перевозчика на сегодня нет броней.'],
    window:['Window','Franja','Окно'],terminal:['Terminal','Terminal','Терминал'],status:['Status','Estado','Статус'],checkCode:['Check code for the gate','Código de control para el acceso','Код проверки для КПП'],
    noPass:['No pass yet: the carrier completes the induction and the pass appears here.','Aún sin pase: el transportista completa la inducción y el pase aparece aquí.','Пропуска пока нет: перевозчик проходит инструктаж, и пропуск появится здесь.'],
    sigOk:['Signature checked offline','Firma verificada sin conexión','Подпись проверена офлайн'],badPass:['This pass link is damaged.','El enlace del pase está dañado.','Ссылка на пропуск повреждена.'],
    calledIn:['The port called you in: leave the parking and drive to the gate now.','El puerto te ha llamado: sal del aparcamiento y ve al acceso ahora.','Порт вызвал вас: выезжайте с парковки к КПП.'],
    moved:['Your slot was moved: check the new window above.','Tu franja ha cambiado: mira la nueva arriba.','Ваш слот перенесли: новое окно указано выше.'],
    messages:['Messages from the port','Mensajes del puerto','Сообщения порта'],none:['No messages.','Sin mensajes.','Сообщений нет.'],
    eta:['Arrival at 20 km: am I on time?','Llegada a 20 km: ¿llego a tiempo?','Прибытие за 20 км: успеваю?'],
    receipt:['Exit receipt','Recibo de salida','Квитанция о выезде'],inside:['{0} min inside, allowed {1}','{0} min dentro, permitido {1}','{0} мин внутри, норма {1}'],
    parkReserve:['Reserve a parking space','Reservar plaza en el aparcamiento','Забронировать место на парковке'],
    parkArrive:['I am at the parking','Estoy en el aparcamiento','Я на парковке'],parkLeave:['Release my space','Liberar mi plaza','Освободить место'],
    parkAfter:['Loading is finished. Need to wait? Reserve a space outside.','La carga ha terminado. ¿Necesitas esperar? Reserva plaza fuera.','Погрузка закончена. Нужно подождать? Забронируйте место снаружи.'],
    parkFull:['No free spaces. If you have not left yet, wait at your base. If you are already on the road, ask the port for an alternative.','No hay plazas libres. Si aún no has salido, espera en origen. Si ya estás en ruta, pide una alternativa al puerto.','Свободных мест нет. Если ещё не выехали, ждите у себя. Если уже в пути, попросите у порта альтернативу.'],
    parkAsk:['I am on the road: ask for an alternative','Estoy en ruta: pedir alternativa','Я уже в пути: попросить альтернативу'],
    gateNote:['At the gate: plate, document (last 4 characters) and trailer are checked against this pass.','En el acceso se comprueban la matrícula, el documento (últimos 4 caracteres) y el remolque frente a este pase.','На КПП номер машины, документ (последние 4 символа) и прицеп сверяются с этим пропуском.'],
    e_unauthorised:['Session expired. Sign in again.','Sesión caducada. Vuelve a entrar.','Сессия истекла. Войдите снова.']
  });
  let visits=[],messages=[],lot={spaces:0,used:0},full='';
  async function park(v,action){
    full='';
    try{await C.api(ROLE,'/parking/'+v.id,{method:'POST',body:{action}});}
    catch(err){if(err.message==='parking full')full=v.id;}
    await refresh();
  }
  function parkingBlock(v){
    const loaded=v.loadEnd&&!v.loadEnd.startsWith('0001')&&(v.status==='in'||v.status==='out');
    if(v.status!=='accredited'&&!loaded&&!v.parking)return null;
    const b=(key,action)=>el('button',{type:'button',className:'cta',style:'width:100%;border:0;font:inherit;font-weight:800',textContent:L(key),onclick:()=>park(v,action)});
    const kids=[el('p',{className:'fine',textContent:L('parkUse',lot.used,lot.spaces)+(v.parking?' · '+L('p_'+v.parking):'')})];
    if(!v.parking||v.parking==='alternative'){
      if(loaded)kids.push(el('p',{textContent:L('parkAfter')}));
      kids.push(b('parkReserve','reserve'));
      if(full===v.id&&v.parking!=='alternative')kids.push(el('p',{className:'alert',textContent:L('parkFull')}),b('parkAsk','alternative'));
    }else{
      if(v.parking==='reserved')kids.push(b('parkArrive','arrive'));
      kids.push(b('parkLeave','leave'));
    }
    return el('div',{},kids);
  }
  const pick=()=>$('truck').value;
  function translate(){
    document.documentElement.lang=C.lang();$('lang').value=C.lang();
    for(const n of document.querySelectorAll('[data-l]'))n.textContent=L(n.dataset.l);
    document.title='Tarragona Port Lab | '+L('title');
  }
  async function passBlock(token){
    if(!token)return el('p',{className:'fine',textContent:L('noPass')});
    const sig=el('p',{className:'fine'});
    const box=el('div',{className:'pass'},[el('p',{textContent:L('checkCode')}),el('div',{className:'check',textContent:await PortPass.checkCode(token)}),el('p',{className:'fine',textContent:L('gateNote')}),sig]);
    try{const cfg=await C.config(),d=PortPass.decode(token),r=await PortPass.verify(token,cfg.publicKey,{now:new Date(d.payload.from)});if(r.code==='VALID')sig.textContent='✓ '+L('sigOk');}catch{}
    return box;
  }
  async function render(){
    translate();
    const v=visits.find(x=>x.id===pick());
    if(!v){$('trip').replaceChildren(el('p',{textContent:L('noTrucks')}));return;}
    const hist=v.history||[],called=hist.some(h=>/called in/.test(h.what)),moved=hist.some(h=>/^moved /.test(h.what));
    const mine=messages.filter(m=>m.text.includes(v.id)||m.text.includes(v.plate)).slice(-6).reverse();
    const r=v.receipt;
    $('trip').replaceChildren(...[
      called&&v.status==='accredited'?el('p',{className:'alert',textContent:L('calledIn')}):null,
      moved?el('p',{className:'note',textContent:L('moved')}):null,
      el('div',{className:'plate',textContent:v.plate+(v.trailer?' / '+v.trailer:'')}),
      el('dl',{},[el('dt',{textContent:L('window')}),el('dd',{textContent:`${C.fmtTime(v.from)}–${C.fmtTime(v.to)}`}),
        el('dt',{textContent:L('terminal')}),el('dd',{textContent:L('t_'+v.terminal)}),
        el('dt',{textContent:L('status')}),el('dd',{textContent:L('s_'+v.status)})]),
      await passBlock(v.pass),
      r?el('p',{className:'note',textContent:`${L('receipt')}: ${L('inside',r.minutes,r.allowedMinutes||'—')}`}):null,
      ...C.delayLines(r).map(t=>el('p',{className:'note',textContent:t})),
      parkingBlock(v),
      el('a',{className:'cta',href:'approach.html',textContent:L('eta')}),
      el('h2',{textContent:L('messages')}),
      el('ul',{className:'msgs'},mine.length?mine.map(m=>el('li',{},[el('span',{className:'fine',textContent:C.fmtTime(m.at)+' '}),m.text])):[el('li',{textContent:L('none')})])
    ].filter(Boolean));
  }
  async function refresh(){
    try{
      [visits,messages,lot]=await Promise.all([C.api(ROLE,'/visits?day='+C.dayParam(0)),C.api(ROLE,'/messages'),C.api(ROLE,'/parking')]);
      const keep=pick()||C.store.get('portlab.driver.visit');
      const live=visits.filter(v=>v.status!=='cancelled');
      $('truck').replaceChildren(...live.map(v=>el('option',{value:v.id,textContent:`${v.plate} · ${C.fmtTime(v.from)} · ${L('s_'+v.status)}`})));
      const first=live.find(v=>v.parking==='parked'||v.parking==='called')||live.find(v=>v.status==='booked'||v.status==='accredited')||live[0];
      $('truck').value=live.some(v=>v.id===keep)?keep:(first?.id||'');
      await render();
    }catch(err){$('trip').replaceChildren(el('p',{className:'alert',textContent:err.status===401?L('e_unauthorised'):err.message}));}
  }
  async function passOnly(){
    const token=decodeURIComponent(location.hash.slice(6)),d=PortPass.decode(token);
    $('app').hidden=false;$('picker').hidden=true;
    if(!d){$('trip').replaceChildren(el('p',{className:'alert',textContent:L('badPass')}));return;}
    const p=d.payload;
    $('trip').replaceChildren(el('div',{className:'plate',textContent:p.plate+(p.trailer?' / '+p.trailer:'')}),
      el('dl',{},[el('dt',{textContent:L('window')}),el('dd',{textContent:`${C.fmtDateTime(p.from)}–${C.fmtTime(p.to)}`}),el('dt',{textContent:L('terminal')}),el('dd',{textContent:L('t_'+p.terminal)})]),
      await passBlock(token),el('a',{className:'cta',href:'approach.html',textContent:L('eta')}));
  }
  $('lang').onchange=()=>{C.setLang($('lang').value);location.hash.startsWith('#pass=')?passOnly():render();};
  $('truck').onchange=()=>{C.store.set('portlab.driver.visit',pick());render();};
  translate();
  if(location.hash.startsWith('#pass='))passOnly();
  else if(C.session(ROLE)){$('app').hidden=false;refresh();setInterval(refresh,15000);}
  else{$('app').hidden=false;$('picker').hidden=true;$('trip').replaceChildren(el('p',{textContent:L('noPass')}));}
})();
