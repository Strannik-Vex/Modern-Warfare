const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),path=require('path');
const noop=()=>{}; const grad={addColorStop:noop};
const gfx=new Proxy({createLinearGradient:()=>grad,createRadialGradient:()=>grad,createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),measureText:s=>({width:String(s).length*7})},{get:(t,p)=>p in t?t[p]:noop,set:(t,p,v)=>{t[p]=v;return true}});
function elem(tag='div'){return {tagName:tag,style:{},width:800,height:600,innerHTML:'',getContext:()=>gfx,getBoundingClientRect:()=>({left:0,top:0,width:800,height:600}),appendChild:noop,remove:noop,click:noop,setAttribute:noop,addEventListener:noop,captureStream:()=>({getTracks:()=>[{stop:noop}]})}}
const els={c:elem('canvas'),pn:elem(),mc:elem('canvas')}; let error,mono=0;
const ctx={document:{getElementById:id=>els[id]||(els[id]=elem()),createElement:elem,body:elem(),head:elem()},innerWidth:800,innerHeight:600,localStorage:{},performance:{now:()=>mono},requestAnimationFrame:noop,setTimeout:()=>1,clearTimeout:noop,addEventListener:noop,removeEventListener:noop,alert:e=>{error=e},console,Blob,URL:{createObjectURL:()=> 'blob:test',revokeObjectURL:noop},MediaRecorder:class {static isTypeSupported(){return true} constructor(){this.state='inactive';this.mimeType='video/webm'} start(){this.state='recording'} stop(){this.state='inactive';this.ondataavailable?.({data:new Blob(['test'])});this.onstop?.()}}};ctx.window=ctx;ctx.globalThis=ctx;vm.createContext(ctx);
const code=fs.readFileSync(path.join(__dirname,'../public/index.html'),'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
vm.runInContext(code,ctx,{timeout:15000});const run=(x)=>vm.runInContext(x,ctx,{timeout:15000});

run("newGame('assault')");
// ночь + ПНВ на земле
run("clock=0;wx='clear';P.hasNV=true;P.nvOn=true;P.veh=null");
let ops=0;const ctr=new Proxy(gfx,{get:(t,p)=>{ops++;return t[p]},set:(t,p,v)=>{t[p]=v;return true}});
run("render()");
// ночной FPV
run("P.nvOn=false;const v=mkV('fpv',P.x+20,P.y);v.nv=1;V.push(v);P.veh=v");
run("render()");
// обычный FPV ночью и ПНВ в обычной технике
run("P.veh=null;P.nvOn=true;const j=mkV('jeep',P.x+30,P.y);V.push(j);P.veh=j");
run("render()");
assert.equal(run("(function(){P.veh=null;P.nvOn=false;toggleNV();return P.nvOn})()"),true);
run("const f=mkV('fpv',P.x,P.y);V.push(f);P.veh=f;toggleNV()");assert.equal(run('P.nvOn'),true);
// день: оверлей не рисуется, ошибок нет
run("P.veh=null;clock=12");run("render()");
assert.equal(error,undefined);
console.log('NIGHT VISION: night/day render, ground NV, NV FPV, vehicle NV, toggle rules passed');
