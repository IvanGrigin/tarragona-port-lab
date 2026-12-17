'use strict';
// Shared client for the carrier, dispatcher and gate accounts (T-0026): API calls, sign-in by role code,
// EN/ES/RU texts, cargo, terminal and status labels, Europe/Madrid times.
(function(root){
  const onPages=location.hostname.endsWith('github.io');
  const BASE=onPages?'https://148-135-209-108.sslip.io:34171/port-lab/api/cab':'api/cab';
  const LANGS=['en','es','ru'];
  const store={get:k=>{try{return localStorage.getItem(k)||'';}catch{return '';}},set:(k,v)=>{try{localStorage.setItem(k,v);}catch{}},
    del:k=>{try{localStorage.removeItem(k);}catch{}}};
  let lang=LANGS.includes(store.get('portlab.language.v2'))?store.get('portlab.language.v2'):'en';
  const T={
    signIn:['Sign in','Entrar','Войти'],signOut:['Sign out','Salir','Выйти'],code:['Access code','Código de acceso','Код доступа'],
    badCode:['This code is not valid for this account.','El código no es válido para esta cuenta.','Код не подходит для этого кабинета.'],
    offline:['Server not reachable. Try again.','Servidor no disponible. Inténtalo de nuevo.','Сервер недоступен. Попробуйте ещё раз.'],
    demoNote:['Synthetic demo data. Codes for the demo are given by the team.','Datos sintéticos de demostración. Los códigos los facilita el equipo.','Синтетические демо-данные. Коды для демонстрации выдаёт команда.'],
    carrier:['Carrier','Transportista','Перевозчик'],dispatcher:['Dispatcher','Despachador','Диспетчер'],gate:['Gate','Control de acceso','КПП'],
    // Cargo classes: frozen keys shared with the simulator and the server.
    c_standard:['Container or general cargo','Contenedor o carga general','Контейнер или генеральный груз'],
    c_grain:['Cereal in bulk','Cereal a granel','Зерно навалом'],c_meal:['Oilseed meal','Harina de oleaginosas','Шрот масличных'],
    c_oil:['Vegetable oil','Aceite vegetal','Растительное масло'],c_chilled:['Fruit and perishables','Fruta y perecederos','Фрукты и скоропортящиеся'],
    c_inspection:['Pending PIF inspection','Pendiente de inspección PIF','Ожидает досмотра PIF'],c_urgent:['Urgent spare parts','Recambios urgentes','Срочные запчасти'],
    b_curtain:['curtain-sider','lona','тент'],b_tipper:['tipper','volquete','самосвал'],b_tanker:['tanker','cisterna','цистерна'],
    b_reefer:['reefer','frigorífico','рефрижератор'],b_van:['van','furgoneta','фургон'],
    t_central:['Moll de Castella · agri-food','Moll de Castella · agroalimentario','Моль-де-Кастелья · агро'],
    t_navarra:['Moll d’Aragó i Navarra · agri-food and bulk','Moll d’Aragó i Navarra · agroalimentario y granel','Моль-д’Араго и Наварра · агро и навалочные'],
    t_west:['Border inspection post (PIF)','Puesto de inspección fronteriza (PIF)','Пункт пограничного досмотра (PIF)'],
    // External parking (T-0049) and delay review (T-0048).
    p_reserved:['space reserved','plaza reservada','место забронировано'],p_parked:['waiting at the parking','esperando en el aparcamiento','ждёт на парковке'],
    p_called:['called to the gate','llamado al acceso','вызван к КПП'],p_alternative:['asks for an alternative','pide una alternativa','просит альтернативу'],
    parkUse:['External parking: {0} of {1} spaces taken','Aparcamiento exterior: {0} de {1} plazas ocupadas','Парковка снаружи: занято {0} из {1} мест'],
    d_review:['Long stay, waiting for the dispatcher’s decision. Nothing is deducted.','Estancia larga, pendiente de la decisión del despachador. No se descuenta nada.','Долгое пребывание, ждёт решения диспетчера. Ничего не списано.'],
    d_extra:['{0} min between the end of loading and the exit, beyond the normal drive out','{0} min entre el fin de carga y la salida, por encima del trayecto normal','{0} мин между концом погрузки и выездом сверх обычного пути'],
    d_noLoadEnd:['The terminal did not record the end of loading, so the delay cannot be calculated','La terminal no registró el fin de carga, así que la demora no se puede calcular','Терминал не отметил конец погрузки, поэтому задержку посчитать нельзя'],
    d_confirmed:['Voluntary delay confirmed: −{0} points, trip bonus suspended. No fee.','Demora voluntaria confirmada: −{0} puntos, bono del viaje suspendido. Sin recargo.','Добровольная задержка подтверждена: −{0} баллов, бонус за рейс снят. Денег не списываем.'],
    d_confirmedZero:['Voluntary delay confirmed, within the grace period: no points lost.','Demora voluntaria confirmada, dentro de la cortesía: sin puntos perdidos.','Задержка подтверждена, но в пределах льготного времени: баллы не сняты.'],
    d_excused:['Delay excused ({0}). No points lost, bonus kept.','Demora justificada ({0}). Sin puntos perdidos, bono conservado.','Задержка признана обоснованной ({0}). Баллы и бонус сохранены.'],
    d_dispute:['Carrier disputes: {0}','El transportista reclama: {0}','Перевозчик оспаривает: {0}'],
    r_voluntary:['voluntary','voluntaria','по своей воле'],r_terminal:['terminal delay','retraso de la terminal','задержка терминала'],r_control:['inspection or safety','control o seguridad','проверка или безопасность'],
    r_rest:['mandatory rest','descanso obligatorio','обязательный отдых'],r_breakdown:['breakdown','avería','поломка'],r_other:['other justified reason','otro motivo justificado','другая уважительная причина'],
    s_booked:['booked','reservado','забронирован'],s_accredited:['accredited','acreditado','допущен'],s_in:['inside','dentro','на территории'],
    s_out:['left','salió','выехал'],s_cancelled:['cancelled','cancelado','отменён'],s_noshow:['no-show','no presentado','неявка'],
    s_verified:['verified','verificado','проверен'],s_rejected:['rejected','rechazado','отклонён'],s_pending:['pending','pendiente','на проверке'],s_approved:['approved','aprobado','одобрен']
  };
  const L=(key,...args)=>{const row=T[key];let s=row?row[LANGS.indexOf(lang)]:key;args.forEach((a,i)=>{s=s.replace('{'+i+'}',a);});return s;};
  const add=table=>Object.assign(T,table);
  const setLang=next=>{if(LANGS.includes(next)){lang=next;store.set('portlab.language.v2',next);document.documentElement.lang=next;}};
  const fmtTime=t=>new Date(t).toLocaleTimeString(lang,{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Madrid'});
  const fmtDate=t=>new Date(t).toLocaleDateString(lang,{day:'2-digit',month:'short',timeZone:'Europe/Madrid'});
  const fmtDateTime=t=>`${fmtDate(t)} ${fmtTime(t)}`;
  // Start of a Europe/Madrid hour, dayOffset days from today, as a UTC ISO string.
  function madridHour(dayOffset,hour){
    const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    const guess=new Date(today+'T00:00:00Z');guess.setUTCDate(guess.getUTCDate()+dayOffset);guess.setUTCHours(hour);
    const offset=new Date(guess.toLocaleString('en-US',{timeZone:'Europe/Madrid'}))-new Date(guess.toLocaleString('en-US',{timeZone:'UTC'}));
    return new Date(guess.getTime()-offset).toISOString();
  }
  // The server works on Europe/Madrid days; the account pages ask for today's Madrid date.
  const dayParam=(offset=0)=>madridHour(offset,12).slice(0,10);
  class ApiError extends Error{constructor(status,reason){super(reason||String(status));this.status=status;}}
  const session=role=>store.get('portlab.cab.'+role);
  // Open demo sandbox (T-0046): one id per browser, shared by all roles here; ?box= in a link joins another device's sandbox.
  const BOX=(()=>{
    const fromLink=new URLSearchParams(location.search).get('box');
    if(fromLink&&/^[A-Za-z0-9_-]{12,64}$/.test(fromLink)){store.set('portlab.box',fromLink);return fromLink;}
    let id=store.get('portlab.box');
    if(!/^[A-Za-z0-9_-]{12,64}$/.test(id)){id=Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>b.toString(36).padStart(2,'0')).join('');store.set('portlab.box',id);}
    return id;
  })();
  const boxHeader=code=>(!code||code.startsWith('demo-'))?{'X-Demo-Box':BOX}:{};
  async function api(role,path,{method='GET',body}={}){
    let response;
    try{
      response=await fetch(BASE+path,{method,headers:{'X-Role-Code':session(role),...boxHeader(session(role)),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});
    }catch{throw new ApiError(0,L('offline'));}
    if(response.headers.get('Content-Type')?.includes('text/csv'))return response.text();
    const data=await response.json().catch(()=>({}));
    if(!response.ok)throw new ApiError(response.status,data.error);
    return data;
  }
  async function signIn(role,code){
    store.set('portlab.cab.'+role,code.trim());
    try{const me=await api(role,'/me');if(me.role!==role)throw new ApiError(401,'role');return me;}
    catch(err){store.del('portlab.cab.'+role);throw err;}
  }
  const signOut=role=>{store.del('portlab.cab.'+role);store.set('portlab.noauto.'+role,'1');};
  async function config(){const r=await fetch(BASE+'/config',{headers:boxHeader('')});if(!r.ok)throw new ApiError(r.status);return r.json();}
  const el=(tag,props={},kids=[])=>{const n=Object.assign(document.createElement(tag),props);n.append(...[].concat(kids).filter(k=>k!=null));return n;};
  // Open demo (T-0039, T-0046): while the server allows it, every account opens straight into the visitor's sandbox;
  // after a deliberate sign-out the form keeps a one-tap button instead.
  const demoRole=(location.pathname.match(/(carrier|dispatcher|gate|terminal|driver)\.html$/)||[])[1];
  const apiRole=demoRole==='driver'?'carrier':demoRole;
  if(demoRole)config().then(async cfg=>{
    if(!cfg.open)return;
    if(!session(apiRole)&&!store.get('portlab.noauto.'+apiRole)){try{await signIn(apiRole,'demo-'+apiRole);location.reload();return;}catch{}}
    if(session(apiRole).startsWith('demo-'))demoBar();
    const form=document.getElementById('code')?.closest('form');
    if(!form)return;
    const label=()=>({en:'Enter without a code (demo)',es:'Entrar sin código (demo)',ru:'Войти без кода (демо)'})[lang];
    const b=el('button',{type:'button',textContent:label()});
    b.style.cssText='display:block;width:100%;min-height:48px;margin-top:12px;background:#ffab65;color:#18202a;border:0;border-radius:6px;font:inherit;font-weight:800;cursor:pointer';
    b.onclick=async()=>{store.del('portlab.noauto.'+apiRole);try{await signIn(apiRole,'demo-'+apiRole);location.reload();}catch(err){b.textContent=L('offline');}};
    new MutationObserver(()=>{b.textContent=label();}).observe(document.documentElement,{attributeFilter:['lang']});
    form.append(b);
  }).catch(()=>{});
  // The demo bar: which sandbox this is, the other participants' apps, a link for another device, and a reset.
  const APPS=[['carrier','carrier.html'],['driver','driver.html'],['gate','gate.html'],['terminal','terminal.html'],['dispatcher','dispatcher.html']];
  add({demoBar:['Open demo · your own sandbox: changes here are seen only by this browser and by devices you share the link with.','Demo abierta · tu propio entorno: los cambios solo los ve este navegador y los dispositivos con los que compartas el enlace.','Открытое демо · ваша песочница: изменения видит только этот браузер и устройства, которым вы дали ссылку.'],
    share:['Copy link for another device','Copiar enlace para otro dispositivo','Ссылка для другого устройства'],copied:['Link copied','Enlace copiado','Ссылка скопирована'],
    resetBox:['Reset sandbox','Restablecer entorno','Сбросить песочницу'],resetBoxQ:['Restore the demo day in this sandbox?','¿Restaurar el día de demostración en este entorno?','Вернуть демо-день в этой песочнице?'],
    driver:['Driver','Conductor','Водитель'],terminal:['Terminal','Terminal','Терминал'],apps:['Apps','Aplicaciones','Приложения']});
  function demoBar(){
    if(document.getElementById('demo-bar'))return;
    const bar=el('div',{id:'demo-bar'});
    bar.style.cssText='background:#2a2113;border-bottom:1px solid #ffab65;color:#ffe2c4;padding:8px 12px;font-size:14px;display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center';
    const btn=(text,fn)=>{const b=el('button',{type:'button',textContent:text,onclick:fn});b.style.cssText='min-height:40px;padding:4px 10px;border-radius:6px;border:1px solid #ffab65;background:transparent;color:inherit;font:inherit;cursor:pointer';return b;};
    const nav=el('span',{},APPS.map(([r,href])=>{const a=el('a',{href,textContent:L(r)});a.style.cssText='color:#ffab65;margin-right:10px;display:inline-block;min-height:32px;line-height:32px'+(r===demoRole?';font-weight:800;text-decoration:none':'');return a;}));
    const share=btn(L('share'),async()=>{const link=location.origin+location.pathname+'?box='+BOX;try{await navigator.clipboard.writeText(link);share.textContent=L('copied');}catch{prompt(L('share'),link);}});
    const reset=btn(L('resetBox'),async()=>{if(!confirm(L('resetBoxQ')))return;await fetch(BASE+'/reset',{method:'POST',headers:{'X-Role-Code':'demo-dispatcher','X-Demo-Box':BOX}});location.reload();});
    bar.append(el('span',{textContent:L('demoBar')}),nav,share,reset);
    document.querySelector('header')?.after(bar);
  }
  // One rendering of the delay decision for every app that shows a receipt.
  function delayLines(receipt){
    const d=receipt&&receipt.delay;
    if(!d)return [];
    const out=[d.extraMinutes<0?L('d_noLoadEnd'):L('d_extra',d.extraMinutes)];
    out.push(d.status==='confirmed'?(d.points?L('d_confirmed',d.points):L('d_confirmedZero')):d.status==='excused'?L('d_excused',L('r_'+d.reason)):L('d_review'));
    if(d.dispute)out.push(L('d_dispute',d.dispute));
    return out;
  }
  root.Cabinet={delayLines,BOX,BASE,L,add,setLang,lang:()=>lang,LANGS,api,signIn,signOut,session,config,fmtTime,fmtDate,fmtDateTime,madridHour,dayParam,el,ApiError,store};
})(globalThis);
