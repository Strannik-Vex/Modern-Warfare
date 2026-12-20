// Civilian medics, hireable civilian jobs, dragging wounded, cemeteries and burials.
const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),path=require('path');
const noop=()=>{};const grad={addColorStop:noop};
const gfx=new Proxy({createLinearGradient:()=>grad,createRadialGradient:()=>grad,createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),measureText:s=>({width:String(s).length*7})},{get:(t,p)=>p in t?t[p]:noop,set:(t,p,v)=>{t[p]=v;return true}});
function elem(tag='div'){return {tagName:tag,style:{},width:800,height:600,innerHTML:'',getContext:()=>gfx,getBoundingClientRect:()=>({left:0,top:0,width:800,height:600}),appendChild:noop,remove:noop,click:noop,setAttribute:noop,addEventListener:noop,captureStream:()=>({getTracks:()=>[{stop:noop}]})}}
const els={c:elem('canvas'),pn:elem(),mc:elem('canvas')};const spoken=[];
const ctx={document:{getElementById:id=>els[id]||(els[id]=elem()),createElement:elem,body:elem(),head:elem()},innerWidth:800,innerHeight:600,localStorage:{},performance:{now:()=>0},requestAnimationFrame:noop,setTimeout:()=>1,clearTimeout:noop,addEventListener:noop,removeEventListener:noop,alert:e=>{throw new Error(e)},console,Blob,URL:{createObjectURL:()=>'blob:t',revokeObjectURL:noop},MediaRecorder:class{static isTypeSupported(){return true}constructor(){this.state='inactive'}start(){}stop(){}}};
ctx.window=ctx;ctx.globalThis=ctx;vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../public/index.html'),'utf8').match(/<script>([\s\S]*?)<\/script>/)[1],ctx,{timeout:15000});
const run=x=>vm.runInContext(x,ctx,{timeout:15000});
ctx.setTimeout=f=>{f();return 1};ctx.speechSynthesis={speaking:false,getVoices:()=>[],cancel:noop,speak:u=>spoken.push(u.text)};ctx.SpeechSynthesisUtterance=class{constructor(t){this.text=t}};
const steps=(n,dt=.05)=>run(`for(let i=0;i<${n};i++)update(${dt})`);
run("newGame('assault');st='play'");
const free=(x,y)=>Array.from(run(`(q=>[q.x,q.y])(freePt(${x},${y}))`));
// 1) civilian medics and hireable workers appear
steps(5);
assert.equal(run("A.filter(o=>o.job=='cmed').length"),2,'two civilian medics');
for(const j of['hearse','mech','water','ammo'])assert.ok(run(`A.some(o=>o.job=='${j}'&&!o.hired)`),'hireable '+j);
// 2) civilian medic fully heals a wounded soldier (and then he is on his feet)
const med=free(run("POI.med[0]*T"),run("POI.med[1]*T+120"));
run(`P.x=${med[0]};P.y=${med[1]+300};A=A.filter(o=>o.job=='cmed');A.forEach((m,i)=>{m.x=${med[0]}+i*30;m.y=${med[1]}})`);
run(`{const w=mkA('a',${med[0]}+60,${med[1]}+40,'',{});w.st='w';w.hp=12;w.bl=0;globalThis.zWnd=w}`);
steps(220);
assert.equal(run("zWnd.st"),'');assert.equal(run("zWnd.hp"),100,'fully healed by civilian medic');
// 3) a plain soldier drags the wounded to the medical point, a military medic just raises him
run(`A=[];{const w=mkA('a',${med[0]+380},${med[1]},'',{mode:'hold'});w.st='w';w.hp=40;w.bl=0;const s=mkA('a',${med[0]+420},${med[1]},'',{mode:'hold',k:'assault'});globalThis.zWnd=w;globalThis.zSol=s}`);
const d0=run("dist(zWnd,{x:POI.med[0]*T,y:POI.med[1]*T})");steps(200);
assert.ok(run("dist(zWnd,{x:POI.med[0]*T,y:POI.med[1]*T})")<d0-80,'wounded was dragged toward the medical point');
run(`A=[];{const w=mkA('a',${med[0]+380},${med[1]},'',{mode:'hold'});w.st='w';w.hp=40;w.bl=0;const s=mkA('a',${med[0]+420},${med[1]},'',{mode:'hold',k:'medic'});globalThis.zWnd=w}`);steps(200);
assert.equal(run("zWnd.st"),'');assert.equal(run("zWnd.hp"),28,'military medic only gets him on his feet');
// 4) hired undertaker carries a corpse (any side) to the cemetery and buries it; unhired one does not work
const cm=free(run("CEM[0].x+260"),run("CEM[0].y-120"));
run(`A=[];P.x=${cm[0]};P.y=${cm[1]};{const c=mkA('e',${cm[0]+40},${cm[1]},'',{});c.st='d';const h=mkJob('hearse',${cm[0]},${cm[1]+30},0);globalThis.zCor=c;globalThis.zHrs=h}CEM[0].n=0;CEM[1].n=0`);
steps(120);assert.ok(!run("zCor.gone"),'unhired undertaker does not bury');
run("zHrs.hired=1");steps(500);assert.ok(run("zCor.gone"),'hired undertaker buried the corpse');assert.equal(run("CEM[0].n+CEM[1].n"),1);
// 5) soldiers bury their own dead behind their base
run(`A=[];CEM[0].n=0;{const c=mkA('a',${cm[0]+40},${cm[1]},'',{});c.st='d';const s=mkA('a',${cm[0]},${cm[1]+30},'',{mode:'hold',k:'assault'});globalThis.zCor=c;globalThis.zSol=s}`);
let ok=false;for(let k=0;k<12&&!ok;k++){steps(100);ok=run("zCor.gone")}assert.ok(ok,'soldier buried his comrade');assert.equal(run("CEM[0].n"),1);
// 6) hiring via talk costs money
run(`A=[];P.money=1000;{const h=mkJob('mech',P.x+20,P.y,0);globalThis.zHrs=h;jobTalk(h)}`);assert.equal(run("zHrs.hired"),1);assert.equal(run("P.money"),800);
console.log('JOBS PASS: civilian medics, hire jobs, dragging wounded, medic revive, undertaker, soldier burial, cemeteries');
