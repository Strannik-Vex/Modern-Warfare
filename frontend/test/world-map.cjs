const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),path=require('path');
const noop=()=>{}; const grad={addColorStop:noop};
const gfx=new Proxy({createLinearGradient:()=>grad,createRadialGradient:()=>grad,createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),measureText:s=>({width:String(s).length*7})},{get:(t,p)=>p in t?t[p]:noop,set:(t,p,v)=>{t[p]=v;return true}});
function elem(tag='div'){return {tagName:tag,style:{},width:800,height:600,innerHTML:'',getContext:()=>gfx,getBoundingClientRect:()=>({left:0,top:0,width:800,height:600}),appendChild:noop,remove:noop,click:noop,setAttribute:noop,addEventListener:noop,captureStream:()=>({getTracks:()=>[{stop:noop}]})}}
const els={c:elem('canvas'),pn:elem(),mc:elem('canvas')}; let error,mono=0;
const ctx={document:{getElementById:id=>els[id]||(els[id]=elem()),createElement:elem,body:elem(),head:elem()},innerWidth:800,innerHeight:600,localStorage:{},performance:{now:()=>mono},requestAnimationFrame:noop,setTimeout:()=>1,clearTimeout:noop,addEventListener:noop,removeEventListener:noop,alert:e=>{error=e},console,Blob,URL:{createObjectURL:()=> 'blob:test',revokeObjectURL:noop},MediaRecorder:class {static isTypeSupported(){return true} constructor(){this.state='inactive';this.mimeType='video/webm'} start(){this.state='recording'} stop(){this.state='inactive';this.ondataavailable?.({data:new Blob(['test'])});this.onstop?.()}}};ctx.window=ctx;ctx.globalThis=ctx;vm.createContext(ctx);
const code=fs.readFileSync(path.join(__dirname,'../public/index.html'),'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
vm.runInContext(code,ctx,{timeout:15000});const run=(x)=>vm.runInContext(x,ctx,{timeout:15000});

function independent(seed){
 const other={...ctx,document:ctx.document,localStorage:{},performance:{now:()=>0}};other.window=other;other.globalThis=other;
 vm.createContext(other);vm.runInContext('let seed='+seed+';Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)',other);vm.runInContext(code,other);
 return x=>vm.runInContext(x,other,{timeout:15000});
}
const a=independent(991),b=independent(841);const script="JSON.stringify([chunk(12,12),chunk(21,12),chunk(12,21),chunk(4,12),chunk(9,20)].map(c=>c.o.filter(o=>['b','t','r','s'].includes(o.t)).map(o=>[o.t,o.id,o.x,o.y,o.r,o.w,o.h,o.col])))";
a("newGame('scout');SX=2;SY=-1;SEC=sectorSeed(SX,SY);chunks.clear();");
b("newGame('medic');SX=2;SY=-1;SEC=sectorSeed(SX,SY);chunks.clear();chunk(9,20);dug.add('192,192');bhp.set('12,12,0',10);chunk(21,12);");
assert.equal(a(script),b(script));assert.notEqual(a('sectorSeed(13,-7)'),a('sectorSeed(0,0)'));
console.log('WORLD MAP PASS: identical static geometry across two independently randomized clients, order, terrain modifications and saved damage');

(async()=>{const {worldChunk,worldTiles}=await import('../../backend/src/world.js');
 const online=independent(321);
 const sample=[[12,12],[21,12],[12,21],[4,12],[9,20]];
 const supplied=new Map(sample.map(([x,y])=>[x+','+y,worldChunk(2,-1,x,y)]));
 const runs=worldTiles(2,-1);const terrain=new Uint8Array(384*384);let cursor=0;for(const code of runs){const n=code>>2;terrain.fill(code&3,cursor,cursor+n);cursor+=n}
 assert.equal(cursor,terrain.length);
 online("newGame('medic');SX=2;SY=-1;SEC=sectorSeed(SX,SY);chunks.clear();");
 // Install actual backend-generated geometry into a third VM.
 online("window.MWFNet={getChunk:(sx,sy,x,y)=>serverChunks[x+','+y],getTerrain:()=>serverTerrain}");
 online("globalThis.serverChunks="+JSON.stringify(Object.fromEntries(supplied)));
 online("globalThis.serverTerrain=Uint8Array.from("+JSON.stringify([...terrain])+");refreshTiles()");
 assert.equal(a(script),online(script));
 console.log('SERVER WORLD CACHE PASS: same static geometry as offline fallback; full terrain decoded');
})().catch(e=>{console.error(e);process.exitCode=1});
