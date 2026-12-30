// End-to-end: two independent game clients talking through the real presence hub.
// Checks: shared enemies (host-authoritative), guest damage/kill rewards, friendly fire (bullets + explosions).
const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),path=require('path'),{pathToFileURL}=require('url');
const noop=()=>{};const grad={addColorStop:noop};
const gfx=new Proxy({createLinearGradient:()=>grad,createRadialGradient:()=>grad,createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),measureText:s=>({width:String(s).length*7})},{get:(t,p)=>p in t?t[p]:noop,set:(t,p,v)=>{t[p]=v;return true}});
function elem(tag='div'){return {tagName:tag,style:{},width:800,height:600,innerHTML:'',getContext:()=>gfx,getBoundingClientRect:()=>({left:0,top:0,width:800,height:600}),appendChild:noop,remove:noop,click:noop,setAttribute:noop,addEventListener:noop,captureStream:()=>({getTracks:()=>[{stop:noop}]})}}
const html=fs.readFileSync(path.join(__dirname,'../public/index.html'),'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
const online=fs.readFileSync(path.join(__dirname,'../public/js/online.js'),'utf8');
const tick=()=>new Promise(r=>setImmediate(r));

async function main(){
 const {createPresenceHub}=await import(pathToFileURL(path.join(__dirname,'../../backend/src/presence.js')).href);
 let T=1000000;const hub=createPresenceHub({verify:async t=>({id:t,name:'P'+t}),clock:()=>T});
 function client(tok){
  const els={c:elem('canvas'),pn:elem(),mc:elem('canvas')};let mono=0;const timers=[];const c={timers};
  const ctx={document:{getElementById:id=>els[id]||(els[id]=elem()),createElement:elem,body:elem(),head:elem()},innerWidth:800,innerHeight:600,localStorage:{},performance:{now:()=>mono},requestAnimationFrame:noop,setTimeout:()=>1,clearTimeout:noop,addEventListener:noop,removeEventListener:noop,alert:e=>{throw new Error('alert: '+e)},console,Blob,URL:{createObjectURL:()=> 'blob:t',revokeObjectURL:noop},MediaRecorder:class{static isTypeSupported(){return true}constructor(){this.state='inactive'}start(){}stop(){}}};
  ctx.window=ctx;ctx.globalThis=ctx;vm.createContext(ctx);vm.runInContext(html,ctx,{timeout:15000});
  c.run=x=>vm.runInContext(x,ctx,{timeout:15000});
  ctx.location={protocol:'https:',host:'t.local'};ctx.MWF={tok:()=>tok,api:()=>Promise.resolve({})};ctx.setInterval=f=>{timers.push(f);return 1};
  ctx.WebSocket=class{constructor(){this.readyState=1;this.bufferedAmount=0;const h={};const srv={readyState:1,bufferedAmount:0,on:(k,f)=>{h[k]=f},send:raw=>{this.onmessage&&this.onmessage({data:raw})},close(){}};
    this.send=raw=>h.message&&h.message(raw);this.close=()=>h.close&&h.close();c.ws=this;hub.attach(srv,'main')}};
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../public/js/bounty.js'),'utf8'),ctx);vm.runInContext(online,ctx);c.ctx=ctx;return c;
 }
 const c1=client('1'),c2=client('2');
 for(const c of [c1,c2]){c.run("newGame('assault');st='play'");c.ws.onopen();await tick();await tick()}
 // identical spot in the same sector, open ground
 const spot=c1.run("(()=>{for(let k=0;k<400;k++){const x=POI.base[0]*T+((k%20)-10)*140,y=POI.base[1]*T+90+(k/20|0)*140;let ok=true;for(let d=-60;d<=200;d+=10)if(blocked(x+d,y,12))ok=false;if(ok)return [x,y]}return null})()");
 assert.ok(spot,'no open ground found');
 const [sx,sy]=Array.from(spot);
 c1.run(`P.x=${sx};P.y=${sy}`);c2.run(`P.x=${sx+100};P.y=${sy}`);
 const pump=async(n=3)=>{for(let i=0;i<n;i++){T+=120;for(const c of [c1,c2])c.timers[0]();for(const c of [c1,c2])c.timers[1]();for(const c of [c1,c2])c.run('MWFNet.tick(.05)')}};
 c2.run("mkA('e',P.x+50,P.y+50,'',{uid:5555})"); // local-only enemy on the guest must vanish
 await pump(3);
 assert.equal(c1.run('NETG'),false,'lowest id must be host');assert.equal(c2.run('NETG'),true,'second player must be guest');
 assert.equal(c2.run("A.some(e=>e.uid===5555&&!e.ghost)"),false,'guest keeps no private enemies');
 // --- shared enemies ---
 c1.run("A=A.filter(e=>e.t!=='e');mkA('e',P.x+300,P.y,'',{uid:777001});mkA('e',P.x+340,P.y+40,'',{uid:777002})");
 await pump(3);
 const seen=c2.run("A.filter(e=>e.t==='e').map(e=>[e.uid,e.ghost?1:0,Math.round(e.x),Math.round(e.y)])");
 const host=c1.run("A.filter(e=>e.t==='e').map(e=>[e.uid,Math.round(e.x),Math.round(e.y)])");
 assert.equal(seen.length,2,'guest sees exactly the host enemies');
 for(const [u,g,x,y] of seen){const h=host.find(r=>r[0]===u);assert.ok(h,'same uid on both clients');assert.equal(g,1);assert.ok(Math.abs(h[1]-x)<=3&&Math.abs(h[2]-y)<=3,'same position')}
 // guest hurts a ghost -> host applies damage -> both agree
 const hp0=c1.run("A.find(e=>e.uid===777001).hp");
 c2.run("hurt(A.find(e=>e.uid===777001),30,'p')");await pump(3);
 assert.equal(c1.run("A.find(e=>e.uid===777001).hp"),hp0-30,'host applied guest damage');
 assert.equal(c2.run("A.find(e=>e.uid===777001).hp"),hp0-30,'guest sees updated hp');
 // guest kills it -> reward goes to guest only
 const b0=c2.run('P.bounty||0');const m0=c2.run('P.money'),k0=c2.run('cnt.kill'),hm0=c1.run('P.money');
 c2.run("hurt(A.find(e=>e.uid===777001),500,'p')");await pump(3);
 c2.run("hurt(A.find(e=>e.uid===777001),500,'p')");await pump(4); // a lethal hit may only wound; finish it
 assert.equal(c2.run('P.bounty'),b0+10,'guest receives bounty');assert.ok(c2.run('P.money')===m0+60&&c2.run('cnt.kill')===k0+1,'killer gets reward');assert.equal(c1.run('P.money'),hm0,'host gets no reward for guest kill');
 assert.equal(c2.run("A.find(e=>e.uid===777001).st"),'d','kill visible to guest');
 // Suppressed shots must retain the same sound on the guest.
 c2.run("globalThis.sounds=[];globalThis.originalSnd=snd;snd=k=>sounds.push(k)");
 c1.run("for(const w of [WPN.srs,WPN.ssitp,WPN.ar])MWFNet.shot(P.x,P.y,0,w,'e')");
 await pump(3);
 assert.equal(c2.run("sounds.join(',')"),'srs,ssitp,shot');
 c2.run("snd=originalSnd;BL=[]");
 // --- friendly fire: bullets ---
 c2.run('GODM=0;P.hp=100;P.dead=0;P.veh=null;BL=[]');c1.run('BL=[]');
 c1.run("bullet(P.x+20,P.y,0,WPN.ar,'p',P)");await pump(1);
 assert.ok(c2.run("BL.some(b=>b.t==='n')"),'guest receives the shot');
 for(let i=0;i<10;i++)c2.run('update(.02)');
 assert.ok(c2.run('P.hp')<100,'other player bullet hurts you (friendly fire)');
 assert.equal(c1.run('P.hp'),100,'shooter is not hurt by own bullet');
 // --- friendly fire: explosions ---
 c2.run('P.hp=100;P.dead=0');
 c1.run("boom(P.x+100,P.y,70,60,'p')");
 assert.ok(c2.run('P.hp')<100,'other player explosion hurts you');
 assert.equal(c1.run('P.hp'),100,'explosion outside radius leaves the thrower unharmed');
 // --- laboratory, monster and eternal night are shared ---
 c1.run("A=A.filter(e=>e.t!=='e');LAB.g=1;P.dead=0;P.hp=100");c2.run('P.dead=0;P.hp=100;GODM=1');c1.run('GODM=1');
 c1.run('P.x=LABX-40;P.y=LABY');c2.run('P.x=LABX+40;P.y=LABY');await pump(3);
 assert.equal(c1.run('LAB.cap'),0);
 for(let i=0;i<14;i++){c1.run('A=A.filter(e=>e.t!==\'e\'||e.boss);updLab(2)');await pump(1)}
 assert.equal(c1.run('LAB.cap'),1,'host captures the laboratory');
 await pump(3);
 assert.equal(c2.run('LAB.cap'),1,'guest sees the laboratory as captured');
 const lx=c1.run('LABX'),ly=c1.run('LABY');
 const boss=c1.run("(()=>{const b=A.find(e=>e.boss&&e.st!='d');return b&&[b.x,b.y,b.hp]})()");
 assert.ok(boss,'monster spawned');assert.ok(boss[0]<lx/2&&boss[1]<ly/2,'monster is in the opposite (north-west) corner');assert.equal(boss[2],5000);
 const gboss=c2.run("(()=>{const b=A.find(e=>e.boss&&e.st!='d');return b&&[b.ghost?1:0,b.hp,b.mhp]})()");
 assert.ok(gboss&&gboss[0]===1,'guest sees the monster');
 c1.run('updLab(.05)');c2.run('updLab(.05)');
 for(const c of [c1,c2]){assert.equal(c.run('NIGHT'),true,'eternal night on every client');c.run('tickWorld(.05,true)');assert.equal(c.run('clock'),0);assert.equal(c.run('dark()'),.85)}
 // the monster hunts the people who captured the lab and kills everything on the way
 c1.run("A.find(e=>e.boss).x=P.x+500;A.find(e=>e.boss).y=P.y");const civ=c1.run("(()=>{const b=A.find(e=>e.boss),c=mkA('c',b.x-200,b.y,'',{});c.hp=50;return c.uid})()");
 const d0=c1.run("Math.hypot(A.find(e=>e.boss).x-P.x,A.find(e=>e.boss).y-P.y)");
 for(let i=0;i<50;i++){c1.run('updLab(.1)');}
 assert.ok(c1.run("Math.hypot(A.find(e=>e.boss).x-P.x,A.find(e=>e.boss).y-P.y)")<d0-150,'monster walks toward the capturers');
 assert.ok(c1.run(`A.find(e=>e.uid===${civ}).st==='d'`),'monster kills whatever is in its path');
 // guest chips the monster down, host applies it
 const gm0=c2.run('P.money');
 for(let i=0;i<30;i++){c2.run("hurt(A.find(e=>e.boss),250,'p')");await pump(1);if(c1.run("LAB.dead"))break}
 await pump(4);
 assert.equal(c1.run('LAB.dead'),1,'monster dies on the host');
 assert.equal(c2.run('LAB.dead'),1,'guest knows the monster is dead');
 assert.equal(c2.run('P.money')-gm0,5000,'guest killer gets the full $5000');
 c1.run('updLab(.05)');c2.run('updLab(.05)');
 for(const c of [c1,c2])assert.equal(c.run('NIGHT'),false,'night ends when the monster dies');
 // a dead host must not freeze the laboratory
 c1.run('LAB.cap=0;LAB.dead=0;LAB.cp=0;P.dead=1;GODM=0');c1.run('A=A.filter(e=>!e.boss)');c2.run('P.x=LABX;P.y=LABY');await pump(3);
 c1.run('updLab(2)');assert.ok(c1.run('LAB.cp')>0,'guest alone can still capture while the host is dead');
 console.log('COOP WORLD PASS: shared enemies, guest damage + reward, friendly fire (bullets, explosions)');
}
main().catch(e=>{console.error(e);process.exit(1)});
