'use strict';
// Team comments widget. Comments go to the Port Lab VPS and need the team code shared with teammates.
(()=>{
  if(location.protocol==='file:')return;
  const API=location.hostname.endsWith('github.io')?'https://148-135-209-108.sslip.io:34171/port-lab/api/comments':'api/comments';
  const T={
    open:['Comments','Comentarios','Комментарии'],title:['Team comments','Comentarios del equipo','Комментарии команды'],
    name:['Your name','Tu nombre','Ваше имя'],code:['Team code','Código del equipo','Код команды'],
    text:['What should change on this page?','¿Qué hay que cambiar en esta página?','Что поменять на этой странице?'],
    quote:['Selected text is attached','Se adjunta el texto seleccionado','Выделенный текст будет приложен'],
    send:['Send','Enviar','Отправить'],sent:['Sent. Thank you.','Enviado. Gracias.','Отправлено. Спасибо.'],
    bad:['Wrong team code.','Código de equipo incorrecto.','Неверный код команды.'],
    fail:['Could not send. Try again.','No se pudo enviar. Inténtalo de nuevo.','Не удалось отправить. Попробуйте ещё раз.'],
    many:['Too many comments in a minute.','Demasiados comentarios en un minuto.','Слишком много комментариев за минуту.'],
    page:['This page','Esta página','Эта страница'],all:['All pages','Todas las páginas','Все страницы'],
    none:['No comments yet.','Aún no hay comentarios.','Комментариев пока нет.'],
    state_open:['open','abierto','открыт'],state_working:['in progress','en curso','в работе'],
    state_done:['done','hecho','сделано'],state_declined:['declined','descartado','отклонено'],
    reply:['Reply','Respuesta','Ответ'],close:['Close','Cerrar','Закрыть'],
    need:['Enter the team code to see and send comments.','Introduce el código del equipo para ver y enviar comentarios.','Введите код команды, чтобы видеть и отправлять комментарии.']
  };
  const langs=['en','es','ru'];
  const lang=()=>{try{const l=localStorage.getItem('portlab.language.v2');return langs.includes(l)?l:'en';}catch{return 'en';}};
  const L=k=>T[k][langs.indexOf(lang())];
  const store={get:k=>{try{return localStorage.getItem(k)||'';}catch{return '';}},set:(k,v)=>{try{localStorage.setItem(k,v);}catch{}}};
  const css=`.pc-btn{position:fixed;right:14px;bottom:14px;z-index:50;background:#ffab65;color:#18202a;border:0;border-radius:20px;padding:9px 14px;font-weight:800;box-shadow:0 4px 14px #0007;cursor:pointer}
.pc-panel{position:fixed;right:14px;bottom:62px;z-index:50;width:min(360px,calc(100vw - 28px));max-height:min(72vh,620px);display:flex;flex-direction:column;background:#18222e;border:1px solid #354253;border-radius:8px;box-shadow:0 8px 28px #000a;color:#f1f5fa;font-size:.85rem}
.pc-panel[hidden]{display:none}.pc-panel header{display:flex;justify-content:space-between;align-items:center;padding:9px 11px;border-bottom:1px solid #354253}
.pc-panel form{display:grid;gap:6px;padding:9px 11px;border-bottom:1px solid #354253}
.pc-panel input,.pc-panel textarea{width:100%;box-sizing:border-box;background:#0b1118;color:#f1f5fa;border:1px solid #354253;border-radius:4px;padding:6px;font:inherit}
.pc-panel textarea{min-height:68px;resize:vertical}.pc-row{display:flex;gap:6px}.pc-row>*{flex:1}
.pc-list{overflow:auto;padding:6px 11px;margin:0;list-style:none}.pc-list li{border-bottom:1px solid #2a3644;padding:7px 0;white-space:pre-wrap;overflow-wrap:anywhere}
.pc-meta{color:#a9b8cb;font-size:.74rem}.pc-quote{border-left:2px solid #8accff;padding-left:6px;color:#a9b8cb;margin:3px 0}
.pc-state{font-size:.7rem;padding:1px 6px;border-radius:8px;background:#354253;margin-left:4px}.pc-state.done{background:#2f6b3f}.pc-state.working{background:#6b5a2f}
.pc-reply{color:#ffab65;margin-top:3px}.pc-tabs button,.pc-panel header button,.pc-send{background:#101a27;color:#f1f5fa;border:1px solid #354253;border-radius:4px;padding:5px 8px;cursor:pointer}
.pc-tabs{display:flex;gap:5px;padding:6px 11px 0}.pc-tabs button[aria-pressed=true],.pc-send{background:#ffab65;color:#18202a;border-color:#ffab65;font-weight:700}
.pc-out{min-height:1em;color:#a9b8cb}`;
  const style=document.createElement('style');style.textContent=css;document.head.append(style);
  const el=(tag,props={},kids=[])=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids);return n;};
  const btn=el('button',{type:'button',className:'pc-btn'});
  const panel=el('section',{className:'pc-panel',hidden:true});
  panel.setAttribute('role','dialog');
  document.body.append(btn,panel);
  let open=false,scope='page',items=null,quote='';
  const here=()=>location.pathname.split('/').pop()||'index.html';
  document.addEventListener('selectionchange',()=>{
    const sel=getSelection(),s=String(sel||'').trim();
    if(s&&!panel.contains(sel.anchorNode))quote=s.slice(0,500);
  });
  async function load(){
    const code=store.get('portlab.team.code');
    if(!code){items=null;return;}
    try{
      const r=await fetch(API+'?since=0',{headers:{'X-Team-Code':code}});
      items=r.ok?await r.json():null;
    }catch{items=null;}
  }
  function render(){
    const openCount=Array.isArray(items)?items.filter(c=>c.state==='open').length:0;
    btn.textContent=`💬 ${L('open')}${openCount?' · '+openCount:''}`;
    if(!open){panel.hidden=true;return;}
    panel.hidden=false;
    const name=el('input',{value:store.get('portlab.team.name'),placeholder:L('name'),maxLength:60,required:true});
    const code=el('input',{type:'password',value:store.get('portlab.team.code'),placeholder:L('code'),autocomplete:'off',required:true});
    const text=el('textarea',{placeholder:L('text'),maxLength:2000,required:true});
    name.setAttribute('aria-label',L('name'));code.setAttribute('aria-label',L('code'));text.setAttribute('aria-label',L('text'));
    const out=el('output',{className:'pc-out',textContent:quote?`${L('quote')}: “${quote.slice(0,80)}${quote.length>80?'…':''}”`:''});
    const form=el('form',{},[el('div',{className:'pc-row'},[name,code]),text,el('button',{type:'submit',className:'pc-send',textContent:L('send')}),out]);
    form.onsubmit=async e=>{
      e.preventDefault();
      store.set('portlab.team.name',name.value.trim());
      try{
        const r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json','X-Team-Code':code.value.trim()},
          body:JSON.stringify({name:name.value,page:here()+location.hash,quote,text:text.value})});
        if(r.status===401){out.textContent=L('bad');return;}
        if(r.status===429){out.textContent=L('many');return;}
        if(!r.ok)throw new Error(String(r.status));
        store.set('portlab.team.code',code.value.trim());
        quote='';await load();render();
        panel.querySelector('.pc-out').textContent=L('sent');
      }catch{out.textContent=L('fail');}
    };
    const close=el('button',{type:'button',textContent:'×',title:L('close')});close.onclick=()=>{open=false;render();};
    const tabs=el('div',{className:'pc-tabs'},['page','all'].map(k=>{
      const b=el('button',{type:'button',textContent:L(k)});b.setAttribute('aria-pressed',String(scope===k));
      b.onclick=()=>{scope=k;render();};return b;}));
    const list=el('ol',{className:'pc-list'});
    if(!Array.isArray(items))list.append(el('li',{textContent:L('need')}));
    else{
      const shown=items.filter(c=>scope==='all'||c.page.split('#')[0]===here()).slice().reverse();
      if(!shown.length)list.append(el('li',{textContent:L('none')}));
      for(const c of shown){
        const state=T['state_'+c.state]?c.state:'open';
        list.append(el('li',{},[
          el('div',{className:'pc-meta'},[`#${c.id} · ${c.name} · ${new Date(c.at).toLocaleString(lang(),{dateStyle:'short',timeStyle:'short'})}${scope==='all'?' · '+c.page:''}`,
            el('span',{className:'pc-state '+state,textContent:L('state_'+state)})]),
          ...(c.quote?[el('div',{className:'pc-quote',textContent:c.quote})]:[]),
          el('div',{textContent:c.text}),
          ...(c.reply?[el('div',{className:'pc-reply',textContent:`${L('reply')}: ${c.reply}`})]:[])
        ]));
      }
    }
    panel.replaceChildren(el('header',{},[el('strong',{textContent:L('title')}),close]),form,tabs,list);
  }
  btn.onclick=async()=>{open=!open;render();if(open){await load();render();}};
  document.addEventListener('change',e=>{if(e.target.matches?.('#lang,#language'))setTimeout(render,0);});
  const poll=async()=>{await load();if(!open||!panel.contains(document.activeElement))render();};
  poll();setInterval(poll,60000);
})();
