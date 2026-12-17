// Paste into the browser console (or run through a test driver) on a page at phone width.
// Returns overflow, small touch targets and small text; empty arrays mean the page passes.
(()=>{
  const W=innerWidth,visible=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none';};
  const clipped=e=>{for(let p=e.parentElement;p;p=p.parentElement){const s=getComputedStyle(p);if(/(auto|scroll|hidden)/.test(s.overflowX)&&p!==document.body&&p!==document.documentElement)return true;}return false;};
  const name=e=>e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(e.className&&typeof e.className==='string'?'.'+e.className.trim().split(/\s+/).slice(0,2).join('.'):'');
  const wide=[...document.querySelectorAll('body *')].filter(e=>visible(e)&&e.getBoundingClientRect().right>W+1&&!clipped(e)).slice(0,12).map(e=>`${name(e)} ${Math.round(e.getBoundingClientRect().right)}px`);
  const inlineLink=e=>e.tagName==='A'&&getComputedStyle(e).display==='inline'&&e.parentElement&&/^(P|LI|SPAN|SMALL|TD|DD|FIGCAPTION)$/.test(e.parentElement.tagName);
  const small=[...document.querySelectorAll('a,button,select,input:not([type=hidden]),summary,[role=button]')].filter(e=>visible(e)&&!inlineLink(e)&&!e.closest('canvas'))
    .filter(e=>{const r=e.getBoundingClientRect();return (e.type==='checkbox'||e.type==='radio'||e.type==='range')?r.height<24:r.height<44||r.width<44;}).slice(0,15).map(e=>{const r=e.getBoundingClientRect();return `${name(e)} ${Math.round(r.width)}×${Math.round(r.height)} "${(e.innerText||e.value||'').trim().slice(0,20)}"`;});
  const tiny=[...document.querySelectorAll('body *')].filter(e=>visible(e)&&[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim().length>2)&&parseFloat(getComputedStyle(e).fontSize)<13).slice(0,12).map(e=>`${name(e)} ${getComputedStyle(e).fontSize} "${e.textContent.trim().slice(0,24)}"`);
  const inputs=[...document.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=range]),select,textarea')].filter(e=>visible(e)&&parseFloat(getComputedStyle(e).fontSize)<16).slice(0,10).map(e=>`${name(e)} ${getComputedStyle(e).fontSize}`);
  return {page:location.pathname.split('/').pop(),width:W,scrollWidth:document.documentElement.scrollWidth,wide,small,tiny,inputs};
})()
