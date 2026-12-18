import { EventEmitter } from 'node:events';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPresenceHub, sanitizeSnapshot, worldAt, compactSnapshot } from '../src/presence.js';

class Socket extends EventEmitter {
  readyState=1; sent=[]; bufferedAmount=0;
  send(raw){this.sent.push(JSON.parse(raw))}
  receive(v){this.emit('message',Buffer.from(JSON.stringify(v)))}
  close(code){this.code=code;this.readyState=3;this.emit('close')}
  last(type){return this.sent.filter(m=>m.t===type).at(-1)}
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const snap=(over={})=>({t:'s',active:true,sx:2,sy:-1,x:6100,y:2345,a:1.5,hp:90,sp:'sniper',w:'snp',
  squad:[{uid:7,x:6075,y:2300,a:0,hp:75,sp:'medic',w:'smg',st:'w'}],
  vehicles:[{id:1,k:'jeep',x:6200,y:2350,a:2,hp:200,max:240}],...over});
test('two-way squad and sector synchronization; reconnect replay; departure',async()=>{
  let now=1000; const hub=createPresenceHub({verify:async token=>({id:token,name:'player-'+token}),clock:()=>now});
  const a=new Socket(),b=new Socket();
  hub.attach(a,'main');hub.attach(b,'main');
  a.receive({t:'auth',token:'a'});b.receive({t:'auth',token:'b'});await flush();
  assert.equal(hub.online(),2);assert.notEqual(a.last('hello').color,b.last('hello').color);
  a.receive(snap({id:999,n:'spoof',color:999}));const m=b.last('s');
  assert.equal(m.id,a.last('hello').id);assert.equal(m.n,'player-a');
  assert.equal(m.color,a.last('hello').color);assert.deepEqual([m.sx,m.sy,m.x,m.y],[2,-1,6100,2345]);
  assert.deepEqual([m.squad[0].uid,m.squad[0].x,m.squad[0].y,m.squad[0].sp,m.squad[0].st],[7,6075,2300,'medic','w']);
  assert.equal(m.vehicles[0].k,'jeep');
  b.receive(snap({x:888,y:444}));assert.equal(a.last('s').x,888);
  now+=100;a.receive(snap({sx:3,sy:0,x:32,y:5000,squad:[]}));assert.deepEqual([b.last('s').sx,b.last('s').sy,b.last('s').x],[3,0,32]);assert.equal(b.last('s').squad.length,0);
  const c=new Socket();hub.attach(c,'main','c');await flush();assert.equal(c.sent.filter(m=>m.t==='s').length,2);
  now+=100;a.receive({t:'s',active:false});assert.equal(b.last('s').active,0);
  a.close();assert.equal(b.last('l').id,m.id);assert.equal(hub.online(),2);
  b.close();c.close();assert.equal(hub.online(),0);
});
test('invalid authentication and malformed snapshots',async()=>{
  const hub=createPresenceHub({verify:async()=>{throw Error('bad token')}});
  const a=new Socket();hub.attach(a,'main');a.receive({t:'auth',token:'bad'});await flush();assert.equal(a.code,4401);
  assert.equal(sanitizeSnapshot(snap({x:'x'})),null);
  const s=sanitizeSnapshot(snap({x:99999,y:-999,squad:Array.from({length:100},(_,uid)=>({uid,x:20,y:30})),vehicles:[{k:'bad',x:1,y:2}]}));
  assert.equal(s.x,12288);assert.equal(s.y,0);assert.equal(s.squad.length,24);assert.equal(s.vehicles.length,0);
});

test('authoritative world time shared across clients and independent of local game',async()=>{
 let now=123456789; const hub=createPresenceHub({verify:async token=>({id:token,name:token}),clock:()=>now});
 const a=new Socket(),b=new Socket();hub.attach(a,'main','a');hub.attach(b,'main','b');await flush();
 assert.deepEqual(a.last('hello').world,b.last('hello').world);assert.deepEqual(a.last('hello').world,worldAt(now));
 now+=30000;a.receive({t:'time',nonce:7});b.receive({t:'time',nonce:8});
 assert.equal(a.last('world').nonce,7);assert.equal(b.last('world').nonce,8);assert.equal(a.last('world').clock,b.last('world').clock);assert.equal(a.last('world').wx,b.last('world').wx);
 assert.equal(worldAt(720000).clock,0);assert.equal(worldAt(119999).nextWeatherAt,120000);assert.equal(worldAt(119999).nextWx,worldAt(120000).wx);
 a.close();b.close();
});

test('v3 compact payload, interest filtering and server services',async()=>{
 let now=100000; const hub=createPresenceHub({verify:async token=>({id:token,name:token}),clock:()=>now});
 const a=new Socket(),b=new Socket();hub.attach(a,'main');hub.attach(b,'main');a.receive({t:'auth',token:'a',v:3});b.receive({t:'auth',token:'b',v:3});await flush();
 assert.equal(a.last('hello').v,3);
 const state=sanitizeSnapshot(snap({sx:0,sy:0})),wire=compactSnapshot(state);
 assert.ok(JSON.stringify(wire).length<JSON.stringify(state).length*.65);
 a.receive(wire);assert.equal(b.last('zone').sx,0);b.receive(wire);assert.equal(a.last('s3').p[1],6100);assert.equal(b.last('s3').s[0][1],6075);
 now+=50;a.receive(compactSnapshot(sanitizeSnapshot(snap({x:6110,sx:0,sy:0}))));assert.equal(b.last('s3').p[1],6110);
 now+=50;b.receive(compactSnapshot(sanitizeSnapshot(snap({sx:1,sy:0}))));assert.equal(a.last('zone').sx,1);
 a.receive({t:'chunks',sx:0,sy:0,cells:[[12,12],[12,12],[-1,0]]});assert.equal(a.last('chunks').items.length,1);assert.equal(a.last('chunks').items[0].tiles.length,256);
 a.receive({t:'terrain',sx:0,sy:0});assert.equal(a.last('terrain').runs.reduce((n,x)=>n+(x>>2),0),384*384);
 const ai={t:'ai',sx:0,sy:0,seq:9,actors:[[1,2,6144,11000,70,'',1],[2,0,6155,11000,100,'',1],[3,1,6190,11000,100,'',1]],q:[1],vis:1};
 a.receive(ai);assert.deepEqual(a.last('ai').items,[[1,2]]);
 a.close();b.close();
});
