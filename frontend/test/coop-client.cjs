const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),path=require('path');
const noop=()=>{}; const grad={addColorStop:noop};
const gfx=new Proxy({createLinearGradient:()=>grad,createRadialGradient:()=>grad,createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),measureText:s=>({width:String(s).length*7})},{get:(t,p)=>p in t?t[p]:noop,set:(t,p,v)=>{t[p]=v;return true}});
function elem(tag='div'){return {tagName:tag,style:{},width:800,height:600,innerHTML:'',getContext:()=>gfx,getBoundingClientRect:()=>({left:0,top:0,width:800,height:600}),appendChild:noop,remove:noop,click:noop,setAttribute:noop,addEventListener:noop,captureStream:()=>({getTracks:()=>[{stop:noop}]})}}
const els={c:elem('canvas'),pn:elem(),mc:elem('canvas')}; let error,mono=0;
const ctx={document:{getElementById:id=>els[id]||(els[id]=elem()),createElement:elem,body:elem(),head:elem()},innerWidth:800,innerHeight:600,localStorage:{},performance:{now:()=>mono},requestAnimationFrame:noop,setTimeout:()=>1,clearTimeout:noop,addEventListener:noop,removeEventListener:noop,alert:e=>{error=e},console,Blob,URL:{createObjectURL:()=> 'blob:test',revokeObjectURL:noop},MediaRecorder:class {static isTypeSupported(){return true} constructor(){this.state='inactive';this.mimeType='video/webm'} start(){this.state='recording'} stop(){this.state='inactive';this.ondataavailable?.({data:new Blob(['test'])});this.onstop?.()}}};ctx.window=ctx;ctx.globalThis=ctx;vm.createContext(ctx);
const code=fs.readFileSync(path.join(__dirname,'../public/index.html'),'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
vm.runInContext(code,ctx,{timeout:15000});const run=(x)=>vm.runInContext(x,ctx,{timeout:15000});

const timers=[];let socket;
ctx.location={protocol:'https:',host:'test.local'};
ctx.MWF={tok:()=> 'test-token',api:()=>Promise.resolve({})};
ctx.setInterval=f=>{timers.push(f);return 1};
ctx.WebSocket=class {constructor(url){this.url=url;this.readyState=1;this.bufferedAmount=0;this.sent=[];socket=this}send(raw){this.sent.push(JSON.parse(raw))}close(){}};
vm.runInContext(fs.readFileSync(path.join(__dirname,'../public/js/online.js'),'utf8'),ctx);
assert.equal(socket.url,'wss://test.local/ws?room=main');socket.onopen();assert.equal(socket.sent[0].t,'auth');
socket.onmessage({data:JSON.stringify({t:'hello',v:2,id:1,world:{ts:100000,clock:3,wx:'clear',nextWeatherAt:120000,nextWx:'rain'}})});
assert.equal(socket.sent.at(-1).t,'time');
run("newGame('sniper'); P.x=2222; P.y=3456; SX=2; SY=-1");
run('tickWorld(0,false)');assert.equal(run('clock'),3);mono=30000;run('tickWorld(0,false)');assert.equal(run('clock'),4);assert.equal(run('wx'),'rain');
mono=0;timers[0]();const packet=socket.sent.at(-1);assert.deepEqual([packet.x,packet.y,packet.sx,packet.sy,packet.sp],[2222,3456,2,-1,'sniper']);assert.equal(packet.squad.length,run("A.filter(e=>e.t==='a'&&!e.id&&!e.gone).length"));
let calls=[];ctx.calls=calls;run("const nativeMan=man;man=(a,p)=>{calls.push([a.x,a.y,a.k,a.netShadow]);nativeMan(a,p)}");
const msg={...packet,id:2,n:'Ally',color:1,seq:1,x:2300,y:3500};
socket.onmessage({data:JSON.stringify(msg)});
run('MWFNet.drawWorld(()=>true,()=>true)');
assert.equal(calls.length,packet.squad.length+1);assert.equal(run('MWFNet.visibleAllies(()=>true)'),packet.squad.length+1);assert.equal(JSON.stringify(calls.at(-1)),JSON.stringify([2300,3500,'sniper','#ffb64ca6']));
calls.length=0; socket.onmessage({data:JSON.stringify({...msg,sx:3,seq:2})});
run('MWFNet.drawWorld(()=>true,()=>true)');assert.equal(calls.length,0);assert.equal(run('MWFNet.visibleAllies(()=>true)'),0);
run('SX=3');run('MWFNet.drawWorld(()=>true,()=>true)');assert.equal(calls.length,packet.squad.length+1);
calls.length=0;socket.onmessage({data:JSON.stringify({t:'l',id:2})});run('MWFNet.drawWorld(()=>true,()=>true)');assert.equal(calls.length,0);
// The large map redraws even while the local player's simulation is paused.
run("let mapDraws=0;drawMapView=()=>{mapDraws++};render=()=>{};pan='map';loop(200);loop(250);loop(320)");assert.equal(run('mapDraws'),2);
// дельта-отправка: неизменный снимок не шлём чаще раза в секунду
mono=0;timers[0]();const n0=socket.sent.length;timers[0]();assert.equal(socket.sent.length,n0);mono=1500;timers[0]();assert.equal(socket.sent.length,n0+1);
// RTT-пинг и чат
timers[1]();assert.equal(socket.sent.at(-1).t,'ping');
socket.onmessage({data:JSON.stringify({t:'pong',n:1})});
socket.onmessage({data:JSON.stringify({t:'chat',id:2,n:'Ally',color:1,text:'привет'})});
socket.onmessage({data:JSON.stringify({t:'j',id:3,n:'New',color:2,players:3})});
run('MWFNet.drawStatus()');
console.log('COOP CLIENT: native sprites, colored shadows, live squad coordinates, sector filtering, leave passed');
