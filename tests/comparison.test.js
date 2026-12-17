const test=require('node:test'),assert=require('node:assert/strict');
const {experiment,review}=require('../docs/comparison');
test('slide values, repeatability',()=>{
  const results=experiment();
  assert.deepEqual(results,experiment());
  assert.deepEqual(results.map(r=>[r.time,r.queue,r.rate*3,r.overflow,Math.max(...r.history.map(h=>h.queue+h.remote+h.park))]),[[109.79,58,58,0,58],[88.12,8,68,55,52]]);
});
test('same visits, finite capacity, all leave',()=>{
  for(const n of [10,100,200])for(const spaces of [0,20,200]){
    const [a,b]=experiment(32,n,spaces,0);
    const tape=r=>r.finished.map(({id,ready,work,hold,extra,occasional})=>[id,ready,work,hold,extra,occasional]).sort();
    assert.deepEqual(tape(a),tape(b));
    for(const r of [a,b]){
      assert.equal(r.finished.length,n);
      assert.ok(r.history.every(h=>h.inside<=20&&h.park<=spaces));
      assert.ok(r.finished.every(x=>x.enter>=x.ready && x.exit===x.end+5+x.extra));
    }
  }
});
test('review exceptions, cap and grace',()=>{
  assert.equal(review(35,'voluntary',true).score,85);
  assert.equal(review(99,'voluntary',true).loss,20);
  assert.ok(review(10,'voluntary',true).bonus && review(35,'voluntary',false).bonus && review(35,'control',true).bonus);
});
