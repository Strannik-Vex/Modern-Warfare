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

assert.equal(socket.url,'wss://test.local/ws?room=main');socket.onopen();
assert.equal(socket.sent[0].v,3);
socket.onmessage({data:JSON.stringify({t:'hello',v:3,id:1,world:{ts:100000,clock:3,wx:'clear',nextWeatherAt:120000,nextWx:'rain'}})});
run("newGame('sniper');SX=0;SY=0; P.x=1000;P.y=1000");
const capture=[];ctx.capture=capture;run("man=(actor,local)=>{if(actor.netShadow)capture.push(actor.x)}");
const actor=x=>[0,x,1000,0,100,'sniper','snp',0,0,1,0,0,0,0,'','','','',0];
const arrivals=[0,74,108,177,206,273,309,365,409,478,507,563,606,669,717,775,812,869,920,965,1010];
let idx=0,previous=null,maxStep=0,frames=0;
for(mono=0;mono<=1080;mono+=1000/60){
 while(idx<arrivals.length&&arrivals[idx]<=mono){socket.onmessage({data:JSON.stringify({t:'s3',id:2,n:'Ally',color:1,active:1,sx:0,sy:0,seq:idx+1,ts:100000+idx*50,p:actor(1000+idx*6),s:[],vh:[]})});idx++}
 capture.length=0;run("MWFNet.drawWorld(()=>true,()=>true)");if(capture.length){const x=capture.at(-1);if(previous!==null){assert.ok(x>=previous-.01,'motion reversed from '+previous+' to '+x);maxStep=Math.max(maxStep,x-previous)}previous=x;frames++}
}
assert.ok(maxStep<5,'large movement step '+maxStep);assert.ok(previous>1090);assert.ok(frames>50);
socket.onmessage({data:JSON.stringify({t:'zone',id:2,n:'Ally',active:1,sx:1,sy:0,seq:100,ts:101100})});capture.length=0;run("MWFNet.drawWorld(()=>true,()=>true)");assert.equal(capture.length,0);
console.log('JITTER BUFFER PASS: '+frames+' frames, largest motion step '+maxStep.toFixed(2)+' world units, no backwards correction');
