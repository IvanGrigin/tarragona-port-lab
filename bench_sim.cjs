const fs=require('node:fs');
const vm=require('node:vm');
const {performance}=require('node:perf_hooks');
const {Shift}=require('./docs/sim-engine.js');
const map=vm.runInThisContext(fs.readFileSync('docs/sim-map.js','utf8')+'\nportMap');
for(const [quantity,steps] of [[1000,600],[5000,600],[10000,600],[10000,7200]]){
  global.gc?.();
  const start=performance.now();
  const shift=new Shift(map,{mode:'joint',quantity,stress:true});
  const initialized=performance.now();
  shift.step(steps);
  const completed=performance.now();
  console.log(JSON.stringify({quantity,steps,initialOnRoad:shift.preloaded,
    initMs:Math.round(initialized-start),runMs:Math.round(completed-initialized),summary:shift.summary()}));
}
