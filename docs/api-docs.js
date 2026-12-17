'use strict';
const SANDBOX=crypto.randomUUID();
(()=>{
  const T={
    back:['Challenges','Retos','Направления'],
    kicker:['Challenge 2 · integration','Reto 2 · integración','Задание 2 · интеграция'],
    title:['One truck, one visit, one API','Un camión, una visita, una API','Один грузовик, один визит, один API'],
    lead:['We do not replace SIT, SAP or SEA. We connect them. Every system reads or completes its part of the same visit record.','No sustituimos SIT, SAP ni SEA. Los conectamos. Cada sistema lee o completa su parte de la misma visita.','Мы не заменяем SIT, SAP и SEA. Мы их соединяем. Каждая система читает или дополняет свою часть одной и той же записи о визите.'],
    tryTitle:['Try it','Pruébalo','Попробуйте'],
    tryText:['The button sends real HTTP requests to the sandbox and prints each request and answer.','El botón envía peticiones HTTP reales al sandbox y muestra cada petición y su respuesta.','Кнопка отправляет настоящие HTTP-запросы в песочницу и показывает каждый запрос и ответ.'],
    run:['Run a truck through','Pasar un camión','Провести грузовик'],
    running:['Running…','En marcha…','Идёт…'],
    done:['Done. The truck went from booking to departure.','Listo. El camión pasó de la reserva a la salida.','Готово. Грузовик прошёл путь от брони до выезда.'],
    offline:['The sandbox server does not answer yet. The reference below shows the same calls.','El servidor de pruebas todavía no responde. La referencia de abajo muestra las mismas llamadas.','Сервер песочницы пока не отвечает. Ниже в справочнике те же самые запросы.'],
    s1:['The carrier checks free slots','El transportista mira las franjas libres','Перевозчик смотрит свободные слоты'],
    s2:['The carrier books a visit','El transportista reserva la visita','Перевозчик бронирует визит'],
    s3:['The truck is 20 km out and reports its ETA','El camión está a 20 km y envía su ETA','Грузовик в 20 км и передаёт время прибытия'],
    s4:['The gate camera reads the plate','La cámara del acceso lee la matrícula','Камера на КПП читает номер'],
    s5:['The terminal starts loading','La terminal empieza la carga','Терминал начинает погрузку'],
    s6:['The truck leaves','El camión sale','Грузовик выезжает'],
    s7:['A truck without a booking tries to enter','Un camión sin reserva intenta entrar','Грузовик без брони пытается въехать'],
    authorised:['authorised','autorizado','допущен'],approaching:['20 km out','a 20 km','в 20 км'],at_gate:['at the gate','en el acceso','на КПП'],loading:['loading','cargando','погрузка'],departed:['departed','salió','выехал'],
    archTitle:['Architecture','Arquitectura','Архитектура'],refTitle:['Reference','Referencia','Справочник'],base:['Base URL:','URL base:','Базовый адрес:'],
    who1:['carrier','transportista','перевозчик'],who2:['terminal (TOS)','terminal (TOS)','терминал (TOS)'],who3:['carrier or its TMS','transportista o su TMS','перевозчик или его TMS'],who4:['anyone involved','cualquier implicado','любой участник'],who5:['GPS, terminal','GPS, terminal','GPS, терминал'],who6:['gate camera','cámara del acceso','камера на КПП'],who7:['port, port police','puerto, Policía Portuaria','порт, полиция порта'],
    planTitle:['How it connects to the port','Cómo se conecta con el puerto','Как это подключается к порту'],
    p1:['Month 1: the port sends In-Out and SEA exports as files. We forecast and measure the error.','Mes 1: el puerto envía exportaciones In-Out y SEA en ficheros. Prevemos y medimos el error.','Месяц 1: порт присылает выгрузки In-Out и SEA файлами. Мы делаем прогноз и меряем ошибку.'],
    p2:['Months 2–3: read-only connection to SIT, SAP and SEA.','Meses 2–3: conexión de solo lectura con SIT, SAP y SEA.','Месяцы 2–3: подключение к SIT, SAP и SEA только на чтение.'],
    p3:['Months 4–6: pilot with one terminal and one lane. If we go down, the gate works as it does today.','Meses 4–6: piloto con una terminal y un carril. Si caemos, el acceso funciona como hoy.','Месяцы 4–6: пилот на одном терминале и одной полосе. Если мы упали, КПП работает как сейчас.'],
    p4:['Then: write back to SEA and SIT, add webhooks, connect the other terminals.','Después: escritura en SEA y SIT, webhooks y el resto de terminales.','Дальше: запись в SEA и SIT, вебхуки, остальные терминалы.'],
    limitsTitle:['What this is today','Qué es esto hoy','Что это сейчас'],
    limits:['A sandbox on synthetic data. Every caller works in its own sandbox: send a random token of 16-64 characters in the X-Sandbox header or the sandbox query parameter. Visits are kept in memory, there are no user accounts and it is not connected to any system of the Port of Tarragona. Do not send real plates or company data. A pilot needs access rights, authentication, a database and a data protection review.','Un sandbox con datos sintéticos. Cada cliente trabaja en su propio sandbox: envía un token aleatorio de 16-64 caracteres en la cabecera X-Sandbox o en el parámetro sandbox. Las visitas se guardan en memoria, no hay cuentas de usuario y no está conectado a ningún sistema del Port de Tarragona. No envíes matrículas ni datos reales. Un piloto necesita permisos de acceso, autenticación, base de datos y una revisión de protección de datos.','Песочница на синтетических данных. У каждого клиента своя песочница: передайте случайный токен из 16-64 символов в заголовке X-Sandbox или в параметре sandbox. Визиты хранятся в памяти, учётных записей нет, ни к одной системе порта Таррагоны она не подключена. Не отправляйте настоящие номера и данные компаний. Для пилота нужны доступы, авторизация, база данных и проверка по защите данных.']
  };
  const langs=['en','es','ru'],$=id=>document.getElementById(id);
  let lang='en';try{const l=localStorage.getItem('portlab.language.v2');if(langs.includes(l))lang=l;}catch{}
  const L=k=>T[k][langs.indexOf(lang)];
  const API=location.hostname.endsWith('github.io')?'https://148-135-209-108.sslip.io:34171/port-lab/api/v1/':new URL('api/v1/',location.href).href;
  const endpoints=[
    ['GET','slots?terminal=navarra','who1',null,'{"terminal":"navarra","slots":[{"slot":"10:00","free":6}]}'],
    ['PUT','capacity','who2','{"terminal":"navarra","trucks_per_hour":6}','{"terminal":"navarra","trucks_per_hour":6}'],
    ['POST','visits','who3','{"company":"Demo SL","plate":"1234KLM","terminal":"navarra","cargo":"maize","slot":"10:00"}','201 {"id":"V-20261217-0001","state":"authorised", ...}\n409 {"error":"slot is full"}'],
    ['GET','visits/{id}','who4',null,'{"id":"V-20261217-0001","plate":"1234KLM","slot":"10:00","state":"at_gate"}\n404 {"error":"visit not found"}'],
    ['POST','events','who5','{"visit":"V-20261217-0001","type":"approaching","eta":"10:05"}\n\ntype: approaching | loading_start | departed','{"id":"V-20261217-0001","state":"approaching","eta":"10:05", ...}\n409 {"error":"event not allowed in state authorised"}'],
    ['POST','gate/check','who6','{"plate":"1234KLM","gate":"eix-transversal"}','{"open":true,"visit":"V-20261217-0001","terminal":"navarra","slot":"10:00"}\n{"open":false,"reason":"no authorised visit for this plate"}'],
    ['GET','forecast','who7',null,'{"expected_trucks":[{"slot":"10:00","navarra":4,"arago":2}]}']
  ];
  const states=['authorised','approaching','at_gate','loading','departed'];
  let state=null,busy=false,message='';
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
  function render(){
    document.documentElement.lang=lang;$('lang').value=lang;
    for(const n of document.querySelectorAll('[data-l]'))n.textContent=L(n.dataset.l);
    $('base').textContent=API;
    $('states').replaceChildren(...states.map(s=>el('span',L(s),s===state?'on':'')));
    $('status').textContent=message?L(message):'';
    $('run').disabled=busy;
    $('plan').replaceChildren(...['p1','p2','p3','p4'].map(k=>el('li',L(k))));
    $('endpoints').replaceChildren(...endpoints.map(([m,path,who,req,res])=>{
      const d=el('details',undefined,'ep'),s=el('summary'),b=el('div');
      s.append(el('span',m,'m'),el('code','/api/v1/'+path),el('span',L(who),'who'));
      if(req)b.append(el('pre',req));
      b.append(el('pre',res));d.append(s,b);return d;
    }));
  }
  async function call(key,method,path,body){
    const r=await fetch(API+path+(path.includes('?')?'&':'?')+'sandbox='+SANDBOX,{method,headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});
    const data=await r.json();
    const li=el('li');li.append(el('strong',L(key)),el('pre',`${method} /api/v1/${path}${body?'\n'+JSON.stringify(body,null,1):''}\n\n← ${r.status}\n${JSON.stringify(data,null,1)}`));
    $('log').append(li);
    if(data.state)state=data.state;
    render();
    await new Promise(done=>setTimeout(done,700));
    return {status:r.status,data};
  }
  $('run').onclick=async()=>{
    busy=true;state=null;message='running';$('log').replaceChildren();render();
    const plate='DEMO'+Math.floor(Math.random()*9000+1000);
    try{
      const free=await call('s1','GET','slots?terminal=navarra');
      const slot=free.data.slots.find(s=>s.free>0).slot;
      const v=await call('s2','POST','visits',{company:'Demo SL',plate,terminal:'navarra',cargo:'maize',slot});
      if(v.status!==201)throw new Error('booking failed');
      await call('s3','POST','events',{visit:v.data.id,type:'approaching',eta:slot});
      const gate=await call('s4','POST','gate/check',{plate,gate:'eix-transversal'});
      if(gate.data.open){state='at_gate';render();}
      await call('s5','POST','events',{visit:v.data.id,type:'loading_start'});
      await call('s6','POST','events',{visit:v.data.id,type:'departed'});
      await call('s7','POST','gate/check',{plate:'0000XXX',gate:'eix-transversal'});
      message='done';
    }catch{message='offline';}
    busy=false;render();
  };
  $('lang').onchange=()=>{lang=$('lang').value;try{localStorage.setItem('portlab.language.v2',lang);}catch{}render();};
  render();
})();
