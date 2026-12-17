const assert=require('node:assert/strict');
const {test}=require('node:test');
const P=require('./docs/pass.js');

const visit={id:'V-1',plate:' 1234-bcd ',trailer:'r-9876-xx',gate:'eix',terminal:'central',
  from:'2026-12-17T10:00:00Z',to:'2026-12-17T11:00:00Z'};
const inside=new Date('2026-12-17T10:30:00Z');

async function issued(){
  const keys=await P.generateKeys();
  const payload=P.payloadFor(visit,new Date('2026-12-17T09:00:00Z'));
  return {keys,payload,token:await P.sign(payload,keys.privateJwk)};
}

test('plates are normalised and the payload carries no personal data',async()=>{
  assert.equal(P.normPlate(' 1234-bcd '),'1234BCD');
  const {payload}=await issued();
  assert.deepEqual(Object.keys(payload),P.FIELDS);
  assert.equal(payload.plate,'1234BCD');
});

test('round trip is valid and the check code is stable',async()=>{
  const {keys,token}=await issued();
  const r=await P.verify(token,keys.publicJwk,{plate:'1234 BCD',gate:'eix',now:inside});
  assert.equal(r.code,'VALID');
  assert.match(await P.checkCode(token),/^[A-Z2-9]{6}$/);
  assert.equal(await P.checkCode(token),await P.checkCode(' '+token+' '));
});

test('every rejection code',async()=>{
  const {keys,token,payload}=await issued();
  const pub=keys.publicJwk;
  assert.equal((await P.verify('nonsense',pub)).code,'MALFORMED');
  assert.equal((await P.verify('a.b.c',pub)).code,'MALFORMED');
  assert.equal((await P.verify(token,(await P.generateKeys()).publicJwk,{now:inside})).code,'BAD_SIGNATURE');
  assert.equal((await P.verify(token,pub,{plate:'9999ZZZ',now:inside})).code,'WRONG_PLATE');
  assert.equal((await P.verify(token,pub,{gate:'llevant',now:inside})).code,'WRONG_GATE');
  const early=await P.verify(token,pub,{now:new Date('2026-12-17T09:45:00Z')});
  assert.equal(early.code,'OUTSIDE_WINDOW');assert.equal(early.early,15);
  const late=await P.verify(token,pub,{now:new Date('2026-12-17T11:20:00Z')});
  assert.equal(late.code,'OUTSIDE_WINDOW');assert.equal(late.late,20);
  assert.equal((await P.verify(token,pub,{now:inside,used:new Set([payload.nonce])})).code,'ALREADY_USED');
});

test('a tampered payload fails the signature',async()=>{
  const {keys,token}=await issued();
  const [body,sig]=token.split('.');
  const values=JSON.parse(new TextDecoder().decode(P.fromB64u(body)));
  values[2]='5555XYZ';
  const forged=P.toB64u(new TextEncoder().encode(JSON.stringify(values)))+'.'+sig;
  assert.equal((await P.verify(forged,keys.publicJwk,{now:inside})).code,'BAD_SIGNATURE');
});

test('plate lookup finds the issued pass or reports none',async()=>{
  const {keys,token}=await issued();
  assert.equal((await P.verifyPlate('1234bcd',[token],keys.publicJwk,{gate:'eix',now:inside})).code,'VALID');
  assert.equal((await P.verifyPlate('0000AAA',[token],keys.publicJwk,{now:inside})).code,'NOT_FOUND');
});
