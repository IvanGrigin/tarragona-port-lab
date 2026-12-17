// End to end (T-0051): one truck through the five apps, at 390 and 1440 px, against a throwaway local server.
//   PLAYWRIGHT=/path/to/node_modules/playwright node tests/e2e/trip.e2e.cjs     (uses the installed Google Chrome)
// The server is started here with PORTLAB_OPEN_DEMO=1 and no data file: nothing real and nothing public is touched.
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
const {execFileSync,spawn}=require('node:child_process');
const assert=require('node:assert/strict'),path=require('node:path'),os=require('node:os'),fs=require('node:fs');
const root=path.resolve(__dirname,'../..'),port=18951,base=`http://127.0.0.1:${port}/`;
const bin=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'portlab-e2e-')),'portlab');
execFileSync('go',['build','-o',bin,'.'],{cwd:path.join(root,'server')});
const server=spawn(bin,{stdio:'ignore',env:{PATH:process.env.PATH,PORTLAB_OPEN_DEMO:'1',PORTLAB_LISTEN:`127.0.0.1:${port}`,PORTLAB_SITE:path.join(root,'docs')}});
let checks=0;
const ok=(cond,what)=>{assert.ok(cond,what);checks++;console.log('  ✓ '+what);};
const api=async(box,role,p,body)=>{
  const r=await fetch(base+'api/cab/'+p,{method:body?'POST':'GET',headers:{'X-Role-Code':'demo-'+role,'X-Demo-Box':box,'Content-Type':'application/json'},body:body&&JSON.stringify(body)});
  const data=await r.json();assert.ok(r.ok,`${role} ${p}: ${r.status} ${JSON.stringify(data)}`);return data;
};
async function visit(box,id,role='dispatcher'){
  const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Madrid'}).format(new Date());
  return (await api(box,role,'visits?day='+day)).find(v=>v.id===id);
}
async function run(browser,width,height){
  console.log(`\n${width} px`);
  const box='e2e-sandbox-'+width+'-'+Date.now();
  const ctx=await browser.newContext({viewport:{width,height}});
  await ctx.addInitScript(()=>localStorage.setItem('portlab.language.v2','en'));
  const page=await ctx.newPage();
  const open=async name=>{await page.goto(`${base}${name}.html?box=${box}`);};
  const plate=width+'EZE',exp=new Date(Date.now()+400*864e5).toISOString();
  const d=await api(box,'carrier','register/driver',{name:'Test E2E',docType:'PASSPORT',docNumber:'XX1234567',licence:'CE',licenceExpiry:exp});
  const t=await api(box,'carrier','register/vehicle',{plate,trailer:'R7777',body:'curtain',itvExpiry:exp,insuranceExpiry:exp});
  await api(box,'dispatcher','register/approve',{driver:d.id,status:'approved'});
  await api(box,'dispatcher','register/approve',{vehicle:t.id,status:'approved'});

  // 1. Carrier books in the app and completes the induction.
  await open('carrier');
  await page.click('[data-tab=book]');
  await page.waitForSelector(`#b-driver option[value="${d.id}"]`,{state:'attached'});
  await page.selectOption('#b-driver',d.id);
  await page.selectOption('#b-vehicle',t.id);
  await page.selectOption('#b-cargo','standard');
  await page.selectOption('#b-terminal','central');
  await page.locator('#slots button:not([disabled])').first().click();
  await page.click('#book button.primary, #book button[data-l=bookBtn]');
  await page.waitForSelector('#induction:not([hidden])');
  for(const i of [0,1,2])await page.check(`input[name=q${i}][value="0"]`);
  await page.locator('#induction button[type=submit], #induction button:not([type=button])').first().click();
  let v;
  for(let i=0;i<20&&v?.status!=='accredited';i++){
    await page.waitForTimeout(300);
    v=(await api(box,'dispatcher','visits')).find(x=>x.plate===plate);
  }
  ok(v&&v.status==='accredited','carrier booked the slot and the induction issued a pass');
  const id=v.id;

  // 2. Driver sees the pass, reserves a space and arrives at the parking.
  await open('driver');
  await page.selectOption('#truck',id);
  await page.waitForSelector('.check');
  ok((await page.textContent('.check')).trim()===v.check,'driver sees the same check code as the port');
  await page.click('button:has-text("Reserve a parking space")');
  await page.click('button:has-text("I am at the parking")');
  await page.waitForSelector('text=waiting at the parking');
  ok((await visit(box,id)).parking==='parked','driver reserved a space and arrived');

  // 3. Dispatcher calls the truck in.
  await open('dispatcher');
  await page.locator('#visits tr',{hasText:plate}).locator('button:has-text("Call in")').click();
  await page.locator('#visits tr',{hasText:plate}).locator('text=called to the gate').waitFor();
  ok((await visit(box,id)).parking==='called','dispatcher called the truck from the parking');

  // 4. Driver receives the call.
  await open('driver');
  await page.selectOption('#truck',id);
  await page.waitForSelector('text=The port called you in');
  ok(true,'driver app shows the call');

  // 5. Gate admits after checking the document and the trailer.
  await open('gate');
  await page.fill('#plate',plate);
  await page.click('#check');
  await page.waitForSelector('#v-body input');
  await page.locator('#v-body input').nth(0).fill('4567');
  await page.locator('#v-body input').nth(1).fill('R7777');
  await page.click('#v-actions .yes');
  await page.locator('#v-title',{hasText:/admit/i}).waitFor();
  v=await visit(box,id);
  ok(v.status==='in'&&!v.parking,'gate admitted the truck and the parking space was released');
  const inAt=v.inAt;
  ok((await visit(box,id,'carrier')).inAt===inAt&&(await visit(box,id,'gate')).inAt===inAt,'carrier, gate and dispatcher see the same entry time');

  // 6. Terminal records the start and the end of loading.
  await open('terminal');
  await page.selectOption('#term','central');
  await page.locator('#inside li',{hasText:plate}).locator('button.go').click();
  await page.locator('#inside li',{hasText:plate}).locator('button.fin').click();
  for(let i=0;i<20;i++){v=await visit(box,id,'terminal');if(v.loadEnd&&!v.loadEnd.startsWith('0001'))break;await page.waitForTimeout(300);}
  ok(!v.loadEnd.startsWith('0001')&&Date.parse(v.loadEnd)>=Date.parse(v.loadStart),'terminal recorded loading start and end, in that order');

  // 7. Driver is told that loading is over.
  await open('driver');
  await page.selectOption('#truck',id);
  await page.waitForSelector('text=Loading is finished');
  ok(true,'driver app says loading is finished and offers a space outside');

  // 8. Gate lets the truck out; the receipt has no fee and no open delay.
  await open('gate');
  await page.click('#mode-out');
  await page.fill('#plate',plate);
  await page.click('#check');
  await page.waitForSelector('text=E-receipt');
  v=await visit(box,id);
  ok(v.status==='out'&&v.receipt&&!v.receipt.bonusLost&&!v.receipt.delay&&!('surchargeEUR' in v.receipt),'exit receipt issued: bonus kept, no delay to review, no fee');

  // 9. Delay review (T-0048) on the finished demo visit that left 35 minutes late.
  const late=(await api(box,'dispatcher','visits')).find(x=>x.plate==='6060DEM');
  ok(late.receipt.delay.status==='review'&&!late.receipt.bonusLost,'a long stay waits for a decision and nothing is deducted yet');
  await open('dispatcher');
  const row=()=>page.locator('#visits tr',{hasText:'6060DEM'});
  await row().locator('button:has-text("Confirm voluntary delay")').click();
  await row().locator('text=−15 points').waitFor();
  ok((await visit(box,late.id)).receipt.bonusLost,'dispatcher confirmed it: minus 15 points, bonus suspended');
  await open('carrier');
  page.once('dialog',dlg=>dlg.accept('the crane was down'));
  await page.locator('#visits li',{hasText:'6060DEM'}).locator('button:has-text("Dispute")').click();
  await page.locator('#visits li',{hasText:'6060DEM'}).locator('text=the crane was down').waitFor();
  ok((await visit(box,late.id)).receipt.delay.dispute==='the crane was down','carrier disputed the decision');
  await open('dispatcher');
  await row().locator('select.act').selectOption('terminal');
  await row().locator('small',{hasText:'Delay excused'}).waitFor();
  const excused=await visit(box,late.id);
  ok(excused.receipt.delay.points===0&&!excused.receipt.bonusLost,'dispatcher excused it: points and bonus restored');

  // 10. Cancelling frees the slot, and the same slot can be taken again.
  const booked=async()=>(await api(box,'carrier','load')).find(c=>c.terminal==='central'&&c.hour===v.from).booked;
  const body={driver:d.id,vehicle:t.id,cargo:'standard',terminal:'central',from:new Date(Math.ceil((Date.now()+1)/36e5)*36e5).toISOString()};
  const second=await api(box,'carrier','visits',body);
  const loadOf=async()=>(await api(box,'dispatcher','visits')).filter(x=>x.terminal==='central'&&x.from===second.from&&['booked','accredited'].includes(x.status)).length;
  const before=await loadOf();
  await api(box,'carrier',`visits/${second.id}/cancel`,{note:''});
  ok(await loadOf()===before-1,'cancelling a booking frees its place in the slot');
  const third=await api(box,'carrier','visits',body);
  ok(third.status==='booked'&&third.id!==second.id&&await loadOf()===before,'the freed slot can be booked again');

  // 11. A second browser with the shared link sees this trip; one without the link does not.
  const shared=await browser.newContext({viewport:{width,height}}),alone=await browser.newContext({viewport:{width,height}});
  const p2=await shared.newPage();
  await p2.goto(`${base}dispatcher.html?box=${box}`);
  await p2.locator('#visits tr',{hasText:plate}).first().waitFor();
  ok(true,'another browser with the shared link sees the same trip');
  const p3=await alone.newPage();
  await p3.goto(`${base}dispatcher.html`);
  await p3.locator('#visits tr',{hasText:'5050DEM'}).waitFor();
  ok(await p3.locator('#visits tr',{hasText:plate}).count()===0,'a browser without the link gets its own day and does not see the trip');
  await Promise.all([ctx.close(),shared.close(),alone.close()]);
}
(async()=>{
  let browser;
  try{
    for(let i=0;i<40;i++){try{await fetch(base);break;}catch{await new Promise(r=>setTimeout(r,250));}}
    browser=await chromium.launch({channel:'chrome'});
    await run(browser,1440,1000);
    await run(browser,390,844);
    console.log(`\nall ${checks} checks passed`);
  }catch(err){console.error('\nFAILED: '+(err.stack||err));process.exitCode=1;}
  finally{await browser?.close();server.kill();}
})();
