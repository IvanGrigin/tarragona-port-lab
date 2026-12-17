'use strict';
// Digital one-use access pass: canonical payload, ECDSA P-256 signature, offline verification.
// Demo keys are generated in the browser; a real deployment signs on the issuer server.
(function(root){
  const subtle=()=>globalThis.crypto.subtle;
  const ALG={name:'ECDSA',namedCurve:'P-256'},SIG={name:'ECDSA',hash:'SHA-256'};
  const FIELDS=['v','visit','plate','trailer','gate','terminal','from','to','issued','nonce'];
  const CODES=['VALID','NOT_FOUND','WRONG_PLATE','OUTSIDE_WINDOW','WRONG_GATE','ALREADY_USED','BAD_SIGNATURE','MALFORMED'];
  const ALPHABET='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  const toB64u=bytes=>{let s='';for(const b of new Uint8Array(bytes))s+=String.fromCharCode(b);
    return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');};
  const fromB64u=text=>{
    if(!/^[A-Za-z0-9_-]+$/.test(text))throw new Error('base64url');
    const s=atob(text.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((text.length+3)%4));
    return Uint8Array.from(s,c=>c.charCodeAt(0));
  };
  const utf8=s=>new TextEncoder().encode(s);
  const normPlate=p=>String(p??'').toUpperCase().replace(/[^A-Z0-9]/g,'');
  const canonical=p=>JSON.stringify(FIELDS.map(k=>p[k]??null));

  function nonce(){return toB64u(globalThis.crypto.getRandomValues(new Uint8Array(12)));}
  async function generateKeys(){
    const pair=await subtle().generateKey(ALG,true,['sign','verify']);
    return {privateJwk:await subtle().exportKey('jwk',pair.privateKey),publicJwk:await subtle().exportKey('jwk',pair.publicKey)};
  }
  const importPrivate=jwk=>subtle().importKey('jwk',jwk,ALG,false,['sign']);
  const importPublic=jwk=>subtle().importKey('jwk',{kty:jwk.kty,crv:jwk.crv,x:jwk.x,y:jwk.y},ALG,false,['verify']);

  function payloadFor(visit,now=new Date()){
    return {v:1,visit:visit.id,plate:normPlate(visit.plate),trailer:normPlate(visit.trailer),gate:visit.gate,
      terminal:visit.terminal,from:new Date(visit.from).toISOString(),to:new Date(visit.to).toISOString(),
      issued:now.toISOString(),nonce:nonce()};
  }
  async function sign(payload,privateJwk){
    const body=utf8(canonical(payload));
    const signature=await subtle().sign(SIG,await importPrivate(privateJwk),body);
    return toB64u(body)+'.'+toB64u(signature);
  }
  function decode(token){
    const parts=String(token??'').trim().split('.');
    if(parts.length!==2)return null;
    try{
      const body=fromB64u(parts[0]),values=JSON.parse(new TextDecoder().decode(body));
      if(!Array.isArray(values)||values.length!==FIELDS.length||values[0]!==1)return null;
      const payload=Object.fromEntries(FIELDS.map((k,i)=>[k,values[i]]));
      if(Number.isNaN(Date.parse(payload.from))||Number.isNaN(Date.parse(payload.to))||!payload.nonce)return null;
      return {payload,body,signature:fromB64u(parts[1])};
    }catch{return null;}
  }
  // Six characters a driver can read aloud when the code cannot be scanned.
  async function checkCode(token){
    const hash=new Uint8Array(await subtle().digest('SHA-256',utf8(String(token).trim())));
    return Array.from(hash.slice(0,6),b=>ALPHABET[b%ALPHABET.length]).join('');
  }
  // Checks in order: format, signature, plate, gate, window, single use. Never mutates `used`.
  async function verify(token,publicJwk,{plate,gate,now=new Date(),used=new Set()}={}){
    const decoded=decode(token);
    if(!decoded)return {code:'MALFORMED'};
    const {payload,body,signature}=decoded;
    let ok=false;
    try{ok=await subtle().verify(SIG,await importPublic(publicJwk),signature,body);}catch{ok=false;}
    if(!ok)return {code:'BAD_SIGNATURE'};
    if(plate!=null&&normPlate(plate)!==payload.plate)return {code:'WRONG_PLATE',payload};
    if(gate!=null&&gate!==payload.gate)return {code:'WRONG_GATE',payload};
    const t=now.getTime(),from=Date.parse(payload.from),to=Date.parse(payload.to);
    if(t<from)return {code:'OUTSIDE_WINDOW',payload,early:Math.ceil((from-t)/60000)};
    if(t>to)return {code:'OUTSIDE_WINDOW',payload,late:Math.ceil((t-to)/60000)};
    if(used.has(payload.nonce))return {code:'ALREADY_USED',payload};
    return {code:'VALID',payload};
  }
  // Simulated ANPR: pick a pass issued for this plate, preferring one that verifies.
  async function verifyPlate(plate,tokens,publicJwk,options={}){
    const target=normPlate(plate),results=[];
    for(const token of tokens){
      const decoded=decode(token);
      if(decoded?.payload.plate!==target)continue;
      results.push({token,...await verify(token,publicJwk,{...options,plate:target})});
    }
    if(!results.length)return {code:'NOT_FOUND'};
    const rank=r=>r.code==='VALID'?0:r.code==='OUTSIDE_WINDOW'?1:r.code==='ALREADY_USED'?2:3;
    return results.sort((a,b)=>rank(a)-rank(b))[0];
  }

  const api={FIELDS,CODES,normPlate,canonical,payloadFor,generateKeys,sign,decode,verify,verifyPlate,checkCode,toB64u,fromB64u};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PortPass=api;
})(globalThis);
