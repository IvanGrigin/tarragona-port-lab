const assert=require('node:assert/strict');
const {test}=require('node:test');
const {predict,hhmm}=require('./docs/approach.js');
const base={now:600,driveSeconds:1200,queueMin:5,insideMin:10,slotStart:660};
test('early truck is told how long to wait outside',()=>{
  const r=predict(base);
  assert.equal(r.terminal,635);assert.equal(r.status,'early');assert.equal(r.wait,10);
});
test('inside tolerance and inside the slot is on time',()=>{
  assert.equal(predict({...base,now:610}).status,'on_time');
  assert.equal(predict({...base,now:685}).status,'on_time');
});
test('late truck gets the first slot that contains its arrival',()=>{
  const r=predict({...base,now:700});
  assert.equal(r.status,'late');assert.equal(r.next,720);
  assert(r.terminal>=r.next&&r.terminal<=r.next+60);
  assert.equal(predict({...base,now:820}).next,840);
});
test('clock formatting wraps past midnight',()=>assert.equal(hhmm(1445),'00:05'));
