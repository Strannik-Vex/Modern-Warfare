import { EventEmitter } from 'node:events';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPresenceHub, sanitizeSnapshot, sanitizeEn, worldAt } from '../src/presence.js';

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

test('shared enemies: only the sector host may publish; events relay and unicast', async () => {
  let now=1000; const hub=createPresenceHub({verify:async token=>({id:token,name:'player-'+token}),clock:()=>now});
  const a=new Socket(),b=new Socket(),c=new Socket();
  for(const [s,t] of [[a,'a'],[b,'b'],[c,'c']]){hub.attach(s,'main');s.receive({t:'auth',token:t});await flush()}
  const snap=(sx,sy)=>({t:'s',v:2,active:true,sx,sy,x:10,y:10,a:0,hp:100,sp:'assault',w:'ar',squad:[],vehicles:[]});
  now+=100;a.receive(snap(0,0));b.receive(snap(0,0));c.receive(snap(5,5));
  const en={t:'en',e:[[1,10,10,0,70,0,'assault','ar',0,0,0,'#444',0]],v:[],own:{base:'a',bad:'x'}};
  b.receive(en);assert.equal(a.last('en'),undefined);           // b is not the host (a has lower id)
  now+=100;a.receive(en);const got=b.last('en');assert.ok(got);assert.equal(got.id,a.last('hello').id);assert.equal(got.e.length,1);assert.deepEqual(got.own,{base:'a'});
  assert.equal(c.last('en')?.id,a.last('hello').id);              // relayed to the room, clients filter by sector
  now+=100;b.receive({t:'ev',k:'hit',sx:0,sy:0,to:a.last('hello').id,d:{e:[[1,5]],v:[]}});
  assert.equal(a.last('ev').k,'hit');assert.equal(a.last('ev').from,b.last('hello').id);assert.equal(c.last('ev'),undefined);
  b.receive({t:'ev',k:'evil',sx:0,sy:0,d:{}});assert.equal(a.sent.filter(m=>m.t==='ev').length,1);
});

test('laboratory state rides along with the host enemy packet and is clamped',()=>{
  assert.deepEqual(sanitizeEn({t:'en',e:[],v:[],lab:[1,0,55.4,1]}).lab,[1,0,55,1]);
  assert.deepEqual(sanitizeEn({t:'en',e:[],v:[],lab:[9,'x',5000,1,7,7]}).lab,[9,0,100,1]);
  assert.equal(sanitizeEn({t:'en',e:[],v:[],lab:'bad'}).lab,undefined);
});
