'use strict';

const select=document.getElementById('model-language');
const requested=new URLSearchParams(location.search).get('lang');
function show(language){
  const next=['en','es','ru'].includes(language)?language:'en';
  select.value=next;
  PortLanguage.apply(next);
  document.title='Tarragona Port Lab | '+PortLanguage.text('Models');
  for(const article of document.querySelectorAll('[data-locale]')){
    article.hidden=article.dataset.locale!==next;
  }
}
show(requested||PortLanguage.current());
select.addEventListener('change',()=>show(select.value));
