'use strict';
// Pure slot logic. All times are minutes since local midnight.
(root=>{
  function predict({now,driveSeconds,queueMin,insideMin,slotStart,slotLength=60,early=15}){
    const gate=now+driveSeconds/60, terminal=gate+queueMin+insideMin;
    const end=slotStart+slotLength;
    let status='on_time', wait=0, next=null;
    if(terminal<slotStart-early){status='early';wait=Math.round(slotStart-early-terminal);}
    else if(terminal>end){status='late';next=slotStart+Math.ceil((terminal-end)/slotLength)*slotLength;}
    return {gate,terminal,status,wait,next};
  }
  const hhmm=m=>{const t=((Math.round(m)%1440)+1440)%1440;return String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');};
  const api={predict,hhmm};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Approach=api;
})(globalThis);
