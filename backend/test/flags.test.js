import test from 'node:test';
import assert from 'node:assert/strict';
import {Arena} from '../src/flags.js';

test('balanced slots and disconnect while carrying',()=>{
 const a=new Arena();
 const p=a.join({id:1},0);
 assert.equal(a.join({id:1},1),null);
 for(let i=2;i<=20;i++)assert.ok(a.join({id:i},0));
 assert.equal(a.join({id:21},0),null);
 assert.equal(a.units.length,40);
 Object.assign(p,a.flags[1]);a.flagTick();assert.equal(a.flags[1].held,p.id);
 a.leave(p);assert.equal(a.flags[1].held,-1);assert.equal(a.flags[1].back,400);
 assert.ok(a.join({id:21},0));
});
test('one second mining, distance and all recipes',()=>{
 const a=new Arena(),p=a.join({id:1},0);
 for(const k of [0,1,2]){
  const ore=a.ore.find(o=>o.k===k);
  p.input=ore;p.x=0;p.y=0;a.mine(p);assert.equal(p.hits,0);
  p.x=ore.x;p.y=ore.y;
  for(let i=0;i<(k===1?4:2);i++){
   a.mine(p);a.tick+=19;a.mine(p);a.tick++;
   if(i<(k===1?3:1))assert.equal(p.bag[k],0);
  }
 }
 assert.deepEqual(p.bag,[1,1,1]);
 a.craft(p,3);assert.deepEqual(p.levels,[0,0]);
 a.craft(p,4);assert.deepEqual(p.bag,[1,0,1]);assert.equal(p.levels[1],1);
 p.bag=[30,5,6];for(let i=0;i<5;i++)a.craft(p,i);
 assert.equal(p.charges,1);assert.deepEqual(p.ammo,[120,54]);assert.deepEqual(p.levels,[1,2]);
 a.craft(p,4);a.craft(p,4);assert.equal(p.levels[1],3);
});
test('flags require home defence, drop and return, round reset',()=>{
 const a=new Arena(),p=a.join({id:1},0),q=a.join({id:2},1);
 const [blue,red]=a.flags.map(({x,y})=>({x,y}));
 Object.assign(p,red);Object.assign(q,blue);a.flagTick();
 Object.assign(p,blue);a.flagTick();assert.deepEqual(a.score,[0,0]);
 q.safe=0;a.damage(p,q,100);a.flagTick();assert.deepEqual(a.score,[1,0]);
 a.score[0]=2;Object.assign(p,red);a.flagTick();Object.assign(p,blue);a.step();
 assert.ok(a.end);a.tick=a.end-1;a.step();assert.equal(a.score[0],0);assert.equal(p.user.id,1);
});
test('movement and shots stop at the base wall',()=>{
 const a=new Arena(),p=a.join({id:1},0),q=a.join({id:2},1);
 Object.assign(p,{x:420,y:15*48+24,a:0});Object.assign(q,{x:500,y:p.y,safe:0});
 a.move(p,1,0);assert.equal(p.x,420);a.attack(p);assert.equal(q.hp,100);
 p.y=q.y=16*48+24;a.tick+=20;a.attack(p);assert.equal(q.hp,81);
 p.weapon=3;p.charges=1;p.input=q;a.tick+=20;a.attack(p);assert.equal(q.hp,0);assert.equal(p.charges,0);
});

test('movement after join, interrupted connection and resumption on both teams',async()=>{
 const {createFlagHub}=await import('../src/flags.js');
 const {EventEmitter}=await import('node:events');
 const hub=createFlagHub(async id=>({id,name:id}));
 const connect=async team=>{
  const s=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0});
  s.send=raw=>{const m=JSON.parse(raw);s[m.t]=m};
  s.close=()=>s.emit('close');
  hub(s);
  s.input=m=>s.listeners('message')[0](JSON.stringify(m));
  await s.input({t:'auth',token:'team'+team});
  await s.input({t:'join',team,resume:true});
  return s;
 };
 const delay=()=>new Promise(done=>setTimeout(done,180));
 for(const team of [0,1]){
  const s=await connect(team),id=s.map.id;
  await delay();const x=s.frame.units[id][0];
  const dx=team?-1:1;
  await s.input({t:'input',dx,dy:0,a:0,weapon:1,fire:true,x:100,y:100});
  await delay();
  assert.ok((s.frame.units[id][0]-x)*dx>0);
  assert.ok(s.frame.me.ammo[0]<90);
  s.close();
  const other=await connect(team);
  assert.equal(other.map.id,id);
  await delay();
  assert.ok(other.frame.tick>s.frame.tick);
  assert.ok(other.frame.me.ammo[0]<90);
  await other.input({t:'leave'});
 }
});

test('authenticated sockets share a single match and bots take empty seats',async()=>{
 const {createFlagHub}=await import('../src/flags.js');
 const {EventEmitter}=await import('node:events');
 const hub=createFlagHub(async token=>({id:token,name:token}));
 const sockets=[];
 const make=async i=>{
  const s=new EventEmitter();s.readyState=1;s.bufferedAmount=0;
  s.send=raw=>{const m=JSON.parse(raw);s[m.t]=m};
  s.close=()=>s.emit('close');
  sockets.push(s);hub(s);
  s.emit('message',JSON.stringify({t:'auth',token:'test'+i}));
  await new Promise(done=>setImmediate(done));
  s.emit('message',JSON.stringify({t:'join',team:i%2}));
  return s;
 };
 try{
  for(let i=0;i<40;i++)await make(i);
  const extra=await make(40);
  assert.deepEqual(extra.busy.counts,[20,20]);
  await new Promise(done=>setTimeout(done,210));
  const f=sockets[0].frame;
  assert.deepEqual(f.units,sockets[1].frame.units);
  assert.equal(f.units.filter(a=>a[5]).length,40);
  sockets[0].close();
  await new Promise(done=>setTimeout(done,130));
  assert.equal(sockets[1].frame.units[0][5],'');
  assert.equal(sockets[1].frame.units.length,40);
 }finally{for(const s of sockets)s.close()}
});
