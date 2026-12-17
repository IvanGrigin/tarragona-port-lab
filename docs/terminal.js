'use strict';
// Terminal (stevedore) operator app (T-0046): trucks inside heading to this terminal, loading start and finish,
// plan versus actual at the quay. Works on /api/cab/* with the terminal role.
(()=>{
  const C=Cabinet,L=C.L,el=C.el,$=id=>document.getElementById(id),ROLE='terminal';
  const TERMINALS=['central','navarra','west'];
  C.add({
    tracks:['Challenges','Retos','Направления'],kicker:['Challenge 2 · Terminal operator','Reto 2 · Operador de terminal','Задание 2 · Оператор терминала'],
    title:['Terminal quay','Muelle de la terminal','Причал терминала'],
    intro:['Trucks the gate has admitted for this terminal, in arrival order. Record when loading starts and ends: the port sees the real times, the carrier gets a punctuality record, and the SEA plan learns how long each cargo takes.',
      'Camiones admitidos en el acceso para esta terminal, por orden de llegada. Registra cuándo empieza y termina la carga: el puerto ve los tiempos reales, el transportista recibe su registro de puntualidad y el plan SEA aprende cuánto dura cada carga.',
      'Машины, пропущенные КПП на этот терминал, в порядке прибытия. Отмечайте начало и конец погрузки: порт видит реальное время, перевозчик получает запись о пунктуальности, а план SEA узнаёт, сколько длится каждый груз.'],
    loginIntro:['Sign in with the terminal code.','Entra con el código de la terminal.','Войдите с кодом терминала.'],
    pick:['Terminal','Terminal','Терминал'],inside:['At the quay now','En el muelle ahora','Сейчас у причала'],next:['Booked for later today','Reservados para más tarde','Забронированы на сегодня'],
    done:['Loaded today','Cargados hoy','Загружены сегодня'],start:['Start loading','Empezar carga','Начать погрузку'],finish:['Finish loading','Terminar carga','Закончить погрузку'],
    waiting:['waiting {0} min since the gate','espera {0} min desde el acceso','ждёт {0} мин после КПП'],loading:['loading for {0} min','cargando desde hace {0} min','грузится {0} мин'],
    none:['Nothing here.','Nada por aquí.','Пусто.'],kLoaded:['Loaded','Cargados','Загружено'],kWait:['Gate → loading, min','Acceso → carga, min','КПП → погрузка, мин'],
    kLoad:['Loading time, min','Tiempo de carga, min','Время погрузки, мин'],kOnTime:['Started in the booked hour','Empezaron en su hora','Начали в свой час'],
    hTruck:['Truck','Camión','Машина'],hBooked:['Booked','Reservado','Бронь'],hIn:['Gate','Acceso','КПП'],hStart:['Start','Inicio','Начало'],hEnd:['End','Fin','Конец'],
    hWait:['Wait, min','Espera, min','Ожидание, мин'],hLoad:['Loading, min','Carga, min','Погрузка, мин'],capacity:['Capacity this hour: {0}','Capacidad esta hora: {0}','Мощность в этот час: {0}'],
    e_unauthorised:['Session expired. Sign in again.','Sesión caducada. Vuelve a entrar.','Сессия истекла. Войдите снова.'],
    'e_cannot record loading':['That step is already recorded.','Ese paso ya está registrado.','Этот шаг уже отмечен.']
  });
  let data={visits:[],load:[]};
  const term=()=>$('term').value;
  const mins=(a,b)=>Math.max(0,Math.round((Date.parse(b)-Date.parse(a))/60000));
  const errText=err=>err.status===401?L('e_unauthorised'):(L('e_'+err.message)!=='e_'+err.message?L('e_'+err.message):err.message);
  function translate(){
    document.documentElement.lang=C.lang();$('lang').value=C.lang();
    for(const n of document.querySelectorAll('[data-l]'))n.textContent=L(n.dataset.l);
    document.title='Tarragona Port Lab | '+L('title');
    const t=term();$('term').replaceChildren(...TERMINALS.map(k=>el('option',{value:k,textContent:L('t_'+k)})));$('term').value=t||C.store.get('portlab.terminal')||'central';
  }
  async function act(v,action){
    try{await C.api(ROLE,`/visits/${v.id}/${action}`,{method:'POST',body:{}});$('err').textContent='';await refresh();}
    catch(err){$('err').textContent=errText(err);if(err.status===401){C.signOut(ROLE);location.reload();}}
  }
  function render(){
    translate();
    const t=term(),now=new Date().toISOString(),mine=data.visits.filter(v=>v.terminal===t);
    const inside=mine.filter(v=>v.status==='in'&&!v.loadEnd).sort((a,b)=>Date.parse(a.inAt)-Date.parse(b.inAt));
    $('inside').replaceChildren(...(inside.length?inside.map(v=>el('li',{className:'q'},[
      el('div',{},[el('b',{className:'pl',textContent:v.plate}),' ',el('span',{textContent:L('c_'+v.cargo)}),
        el('div',{className:'fine',textContent:v.loadStart?L('loading',mins(v.loadStart,now)):L('waiting',mins(v.inAt,now))})]),
      el('button',{type:'button',className:v.loadStart?'fin':'go',textContent:L(v.loadStart?'finish':'start'),onclick:()=>act(v,v.loadStart?'loadend':'loadstart')})])):[el('li',{textContent:L('none')})]));
    const next=mine.filter(v=>v.status==='booked'||v.status==='accredited');
    $('next').replaceChildren(...(next.length?next.map(v=>el('li',{},[el('span',{textContent:`${C.fmtTime(v.from)}–${C.fmtTime(v.to)}`}),el('b',{className:'pl',textContent:v.plate}),el('span',{textContent:L('c_'+v.cargo)})])):[el('li',{textContent:L('none')})]));
    const done=mine.filter(v=>v.loadEnd);
    const avg=xs=>xs.length?Math.round(xs.reduce((a,b)=>a+b,0)/xs.length):'—';
    const onTime=done.filter(v=>Date.parse(v.loadStart)<Date.parse(v.to)).length;
    $('k-loaded').textContent=done.length;$('k-wait').textContent=avg(done.map(v=>mins(v.inAt,v.loadStart)));
    $('k-load').textContent=avg(done.map(v=>mins(v.loadStart,v.loadEnd)));$('k-ontime').textContent=done.length?`${Math.round(100*onTime/done.length)} %`:'—';
    const head=el('tr',{},['hTruck','hBooked','hIn','hStart','hEnd','hWait','hLoad'].map(k=>el('th',{scope:'col',textContent:L(k)})));
    $('done').replaceChildren(el('thead',{},head),el('tbody',{},done.length?done.map(v=>el('tr',{},[el('th',{scope:'row',textContent:v.plate}),
      ...[C.fmtTime(v.from),C.fmtTime(v.inAt),C.fmtTime(v.loadStart),C.fmtTime(v.loadEnd),mins(v.inAt,v.loadStart),mins(v.loadStart,v.loadEnd)].map(x=>el('td',{textContent:String(x)}))])):[el('tr',{},el('td',{colSpan:7,textContent:L('none')}))]));
    const nowHour=data.load.find(c=>c.terminal===t&&Date.parse(c.hour)<=Date.now()&&Date.parse(c.hour)+3600e3>Date.now());
    $('cap').textContent=nowHour?L('capacity',`${nowHour.booked}/${nowHour.capacity}`):'';
  }
  async function refresh(){
    try{
      const day=C.dayParam(0);
      const [visits,load]=await Promise.all([C.api(ROLE,'/visits?day='+day),C.api(ROLE,'/load?day='+day)]);
      // Go sends an unset time as 0001-01-01: treat it as absent.
      for(const v of visits)for(const k of ['inAt','stayUntil','loadStart','loadEnd'])if(String(v[k]||'').startsWith('0001-'))delete v[k];
      data={visits,load};render();
    }catch(err){$('err').textContent=errText(err);if(err.status===401){C.signOut(ROLE);location.reload();}}
  }
  $('lang').onchange=()=>{C.setLang($('lang').value);render();};
  $('term').onchange=()=>{C.store.set('portlab.terminal',term());render();};
  $('signout').onclick=()=>{C.signOut(ROLE);location.reload();};
  $('login').onsubmit=async e=>{e.preventDefault();try{await C.signIn(ROLE,$('code').value);location.reload();}catch(err){$('login-err').textContent=err.status===401?L('badCode'):errText(err);}};
  translate();
  if(C.session(ROLE)){$('login').hidden=true;$('app').hidden=false;$('signout').hidden=false;refresh();setInterval(refresh,15000);}
  else $('login').hidden=false;
})();
