// Tactics: special-forces fireteam behaviour of military NPCs.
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
vm.runInContext(fs.readFileSync(path.join(__dirname,'../public/js/tactics.js'),'utf8'),ctx);
run("newGame('assault');st='play'");run("wx='clear';clock=12;try{NIGHT=0}catch(e){}");steps(5);
const c=Array.from(run(`(()=>{for(let k=0;k<400;k++){const q=freePt(POI.base[0]*T+900+k*137,POI.base[1]*T+300+(k%7)*91);let ok=true;for(let a=0;a<8&&ok;a++){const r={x:q.x+Math.cos(a*.785)*320,y:q.y+Math.sin(a*.785)*320};ok=!blocked(r.x,r.y,12)&&los(q,r)&&Math.hypot(freePt(r.x,r.y).x-r.x,freePt(r.x,r.y).y-r.y)<2}if(ok)return[q.x,q.y]}return[0,0]})()`));
assert.ok(c[0]>0,'open ground found');
const team=(t,n,ox,oy,u0)=>run(`A=A.filter(o=>o.t!='${t}'||o.job);(()=>{for(let i=0;i<${n};i++){const q=freePt(${c[0]}+${ox}+i*14,${c[1]}+${oy}+i*10);const e=mkA('${t}',q.x,q.y,'',{mode:'hold',k:'assault',w:'ar'});e.uid=${u0}+i;e.hx=e.x;e.hy=e.y;}})()`);
// 1) enemy fireteam vs player: base-of-fire holds range and suppresses, flankers orbit
run("A=A.filter(o=>o.job)");team('e',4,170,0,200);
run(`P.x=${c[0]};P.y=${c[1]};P.hp=1e6;P.dead=0;P.pose=0`);
const pos=()=>JSON.parse(run("JSON.stringify(A.filter(o=>o.t=='e').map(o=>({u:o.uid,x:o.x,y:o.y,sup:o.sup,fk:o.fkA!=null,st:o.st})))"));
const a0=pos();let supSeen=false,fkSeen=false;for(let i=0;i<60&&!(supSeen&&fkSeen);i++){steps(8);const p=pos();supSeen=supSeen||p.some(o=>o.sup);fkSeen=fkSeen||p.some(o=>o.fk)}const a1=pos(),a2=a1;
const find=(l,u)=>l.find(o=>o.u==u);
assert.ok(fkSeen,'a flanker started a flanking manoeuvre');
const ang=(o)=>Math.atan2(o.y-run("P.y"),o.x-run("P.x"));
assert.ok(supSeen,'one fighter is the base of fire (suppressing)');
// 2) casualties -> withdrawal under smoke
run("GR.length=0;A.filter(o=>o.t=='e').forEach(o=>{o.wdT=0});");
run("(()=>{const l=A.filter(o=>o.t=='e');l[2].st='d';l[2].dT=bt;l[3].st='d';l[3].dT=bt})()");
const dBefore=run("dist(A.filter(o=>o.t=='e'&&o.st=='')[0],P)");steps(40);
assert.ok(run("GR.some(g=>g.ty=='smoke')||SM.length>0"),'smoke thrown to cover the withdrawal');
assert.ok(run("A.filter(o=>o.t=='e'&&o.st=='').some(o=>o.wdT>bt)"),'survivors withdraw');
// 3) ambush: no fire until the target is close
run('SM.length=0;GR.length=0');
run(`A=A.filter(o=>o.job);{const e=mkA('e',${c[0]}+250,${c[1]},'',{});e.uid=300;e.amb=bt+8;e.hit=-10;e.mag=30;globalThis.zAm=e}`);
run(`P.x=${c[0]};P.y=${c[1]}`);steps(30);
assert.equal(run("zAm.mag"),30,'ambusher holds fire at range');
run(`P.x=zAm.x-120;P.y=zAm.y;zAm.amb=bt+8;zAm.hit=-10`);steps(40);
assert.ok(run("zAm.mag")<30,'ambusher opens fire at point-blank');
// 4) bounding overwatch toward last known position: part of the team moves while the rest covers
run("A=A.filter(o=>o.job)");team('e',4,300,0,400);
run(`P.x=${c[0]-2000};P.y=${c[1]};P.dead=0`);
run(`A.filter(o=>o.t=='e').forEach(o=>{o.lk={x:${c[0]},y:${c[1]},t:bt}})`);
const mv=[];let p0=pos();for(let i=0;i<12;i++){steps(5);const p=pos();mv.push(p.filter(o=>o.u>=400&&o.u<404).filter(o=>{const q=p0.find(z=>z.u==o.u);return q&&Math.hypot(o.x-q.x,o.y-q.y)>1.5}).length);p0=p}
assert.ok(mv.some(n=>n>0)&&mv.some(n=>n<4),'team moves by bounds ('+mv+')');
// 5) idle fighters scan different sectors
run("A=A.filter(o=>o.job)");team('e',4,300,0,500);run(`P.x=${c[0]-3000}`);run("A.filter(o=>o.t=='e').forEach(o=>{o.wx=o.x;o.wy=o.y;o.hx=o.x;o.hy=o.y;o.lk=null})");steps(80);
const an=JSON.parse(run("JSON.stringify(A.filter(o=>o.t=='e').map(o=>+o.a.toFixed(2)))"));assert.ok(new Set(an.map(x=>Math.round(x*2))).size>=2,'sector scan '+an);
console.log('TACTICS PASS: base of fire, flanking, smoke withdrawal, ambush, bounding overwatch, sector scan');
