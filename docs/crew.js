'use strict';
const q=id=>document.getElementById(id);
let lang=localStorage.getItem('portlab.language.v2')??'en';
const surface=location.protocol==='https:'&&!location.hostname.endsWith('github.io');
const words={
 kicker:['Cross-device shift demo','Demostración entre dispositivos','Связь между устройствами'],
 intro:['Assignments are shared through the VPS. Work orders are temporary and intended for the simulation.','Las tareas se comparten por el VPS. Son temporales y pertenecen a la simulación.','Задания передаются через VPS. Они временные и предназначены для симуляции.'],
 dispatch:['Issue an assignment','Emitir una tarea','Выдать задание'],key:['Dispatcher key','Clave del despacho','Ключ диспетчерской'],
 kind:['Operation','Operación','Операция'],water:['Water tanker','Cisterna','Поливальная машина'],crane:['Crane','Grúa','Кран'],gate:['Gate','Acceso','КПП'],
 transport:['Transport','Transporte','Транспорт'],brief:['Assignment','Tarea','Задание'],deadline:['Local deadline or shift milestone','Plazo local o hito del turno','Срок по местному времени'],
 create:['Create private task link','Crear enlace privado','Создать закрытую ссылку'],
 share:['Open this link on the employee’s phone. Anyone with the link can update this specific assignment.','Abre el enlace en el móvil del operario. Permite actualizar esta tarea concreta.','Откройте ссылку на телефоне сотрудника. Она даёт доступ только к этому заданию.'],
 workerLink:['Open employee link','Abrir enlace del operario','Открыть экран сотрудника'],copy:['Copy link','Copiar enlace','Скопировать ссылку'],
 reply:['Update for dispatch','Mensaje para el despacho','Комментарий для диспетчера'],
 accept:['Confirm receipt','Confirmar recepción','Подтвердить получение'],
 complete:['Confirm completion','Confirmar finalización','Подтвердить выполнение'],
 assigned:['Assigned','Asignada','Назначено'],accepted:['Accepted','Aceptada','Принято'],completed:['Completed','Completada','Выполнено'],
 worker:['Employee assignment','Tarea del operario','Задание сотрудника'],desk:['Crew console','Consola del personal','Работа со сменой'],
 vps:['Open the shared VPS console','Abrir la consola compartida del VPS','Открыть общую диспетчерскую на VPS'],
 failure:['Could not sync task','No se pudo sincronizar la tarea','Не удалось синхронизировать задание']
};
const languages=['en','es','ru'];
const L=k=>words[k]?.[Math.max(0,languages.indexOf(lang))]??k;
const fragment=new URLSearchParams(location.hash.slice(1));
let token=fragment.get('task'),work=null,link='';
const employee=!!token;
if(employee){
  try{sessionStorage.setItem('portlab.crew.task',token);}catch{}
  history.replaceState(null,'',location.pathname+'?worker=1');
}else if(new URLSearchParams(location.search).has('worker')){
  token=sessionStorage.getItem('portlab.crew.task');
}
const worker=!!token;
const briefing=new URLSearchParams(location.search).get('brief');
if(briefing)q('brief').value=briefing.slice(0,240);
q('offline').hidden=surface;q('dispatch').hidden=!surface||worker;q('employee').hidden=!surface||!worker;
function render(){
  document.documentElement.lang=lang;q('lang').value=lang;q('heading').textContent=L(worker?'worker':'desk');
  for(const node of document.querySelectorAll('[data-l]'))node.textContent=L(node.dataset.l);
  if(!work)return;
  if(worker){
    q('role').textContent=L(work.Kind?.toLowerCase()??work.kind.toLowerCase());
    q('assignment').textContent=work.brief;q('due').textContent=work.deadline;q('state').textContent=L(work.state);
    q('accept').disabled=work.state!=='assigned';q('complete').disabled=work.state!=='accepted';
  } else {
    q('dispatch-state').textContent=[L(work.state),work.reply].filter(Boolean).join(' · ');
  }
}
async function request(path,bearer,body){
  const res=await fetch('api/team/'+path,{method:'POST',headers:{Authorization:'Bearer '+bearer,'Content-Type':'application/json'},body:JSON.stringify(body)});
  if(!res.ok)throw Error(res.status);
  return res.json();
}
async function refresh(state=''){
  if(!token||!surface)return;
  try{
    work=await request('task',token,{state,reply:state?q('reply').value:''});
    q('error').textContent='';render();
  }catch(e){q('error').textContent=L('failure')+' · '+e.message;}
}
q('create').onsubmit=async e=>{
  e.preventDefault();
  try{
    work=await request('dispatch',q('key').value.trim(),{kind:q('kind').value,brief:q('brief').value,deadline:q('deadline').value});
    q('key').value='';token=work.id;
    link=new URL('crew.html#task='+encodeURIComponent(token),location.href).href;
    q('worker-link').href=link;q('dispatch-result').hidden=false;q('error').textContent='';render();
  }catch(e){q('error').textContent=L('failure')+' · '+e.message;}
};
q('accept').onclick=()=>refresh('accepted');q('complete').onclick=()=>refresh('completed');
q('copy').onclick=()=>navigator.clipboard.writeText(link).catch(()=>{});
q('lang').onchange=()=>{lang=q('lang').value;localStorage.setItem('portlab.language.v2',lang);render();};
render();void refresh();setInterval(()=>void refresh(),2500);
