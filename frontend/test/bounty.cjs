// Tactics: special-forces fireteam behaviour of military NPCs.
const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),path=require('path');
const noop=()=>{};const grad={addColorStop:noop};
const gfx=new Proxy({createLinearGradient:()=>grad,createRadialGradient:()=>grad,createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),measureText:s=>({width:String(s).length*7})},{get:(t,p)=>p in t?t[p]:noop,set:(t,p,v)=>{t[p]=v;return true}});
function elem(tag='div'){return {tagName:tag,style:{},width:800,height:600,innerHTML:'',getContext:()=>gfx,getBoundingClientRect:()=>({left:0,top:0,width:800,height:600}),appendChild:noop,remove:noop,click:noop,setAttribute:noop,addEventListener:noop,captureStream:()=>({getTracks:()=>[{stop:noop}]})}}
const els={c:elem('canvas'),pn:elem(),mc:elem('canvas')};const spoken=[];
const ctx={document:{getElementById:id=>els[id]||(els[id]=elem()),createElement:elem,body:elem(),head:elem()},innerWidth:800,innerHeight:600,localStorage:{},performance:{now:()=>0},requestAnimationFrame:noop,setTimeout:()=>1,clearTimeout:noop,addEventListener:noop,removeEventListener:noop,alert:e=>{throw new Error(e)},console,Blob,URL:{createObjectURL:()=>'blob:t',revokeObjectURL:noop},MediaRecorder:class{static isTypeSupported(){return true}constructor(){this.state='inactive'}start(){}stop(){}}};
let roll;ctx.Math=Object.create(Math);ctx.Math.random=()=>roll??Math.random();
ctx.window=ctx;ctx.globalThis=ctx;vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../public/index.html'),'utf8').match(/<script>([\s\S]*?)<\/script>/)[1],ctx,{timeout:15000});
const run=x=>vm.runInContext(x,ctx,{timeout:15000});
ctx.setTimeout=f=>{f();return 1};ctx.speechSynthesis={speaking:false,getVoices:()=>[],cancel:noop,speak:u=>spoken.push(u.text)};ctx.SpeechSynthesisUtterance=class{constructor(t){this.text=t}};
const steps=(n,dt=.05)=>run(`for(let i=0;i<${n};i++)update(${dt})`);
for(const n of ['rural','damage','gas','world','tactics'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../public/js/'+n+'.js'),'utf8'),ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../public/js/bounty.js'),'utf8'),ctx);
run("newGame('assault');st='play'");run("wx='clear';clock=12");steps(5);
run("P.bounty=0;P.dead=0;P.hp=1e6");
const killIt=(cmd)=>run(`(()=>{const e=${cmd};for(let i=0;i<6&&e.st!='d';i++)hurt(e,9999,P);return e.st})()`);
run("A=A.filter(o=>o.job)");
assert.equal(killIt("mkA('e',P.x+300,P.y,'',{})"),'d');assert.equal(run('P.bounty'),10,'soldier +10');
killIt("mkA('e',P.x+300,P.y,'',{off:1,hp:150})");assert.equal(run('P.bounty'),110,'officer +100');
// ally kills do not count
run("{const al=mkA('a',P.x,P.y,'',{});globalThis.zal=al}");killIt("mkA('e',P.x+300,P.y,'',{})".replace("{})","{})"));
const before=run('P.bounty');run("{const e=mkA('e',P.x+400,P.y,'',{});for(let i=0;i<6&&e.st!='d';i++)hurt(e,9999,zal)}");assert.equal(run('P.bounty'),before,'ally kill not counted');
// vehicle
run("V.push({team:'e',hp:0,k:'jeep',x:P.x+500,y:P.y,lastP:bt,pass:[],max:100})");run("Bounty.tick(.05)");assert.equal(run('P.bounty'),before+50,'vehicle +50');
run("V.push({team:'e',hp:0,k:'jeep',x:P.x+500,y:P.y,lastP:-99,pass:[],max:100})");run("Bounty.tick(.05)");assert.equal(run('P.bounty'),before+50,'not by player: no reward');
run("V=V.filter(v=>v.hp>0)");
// scaling
run("A=[];Bounty.reset();P.bounty=49;Bounty.tick(.05)");
assert.equal(run('Bounty.alive().length'),0);
run("P.bounty=50;Bounty.tick(.05)");
assert.equal(run('Bounty.alive().length'),2);
for(const [price,count] of [[599,0],[600,1],[1200,2]]){
 run("A=[];Bounty.reset();P.bounty="+price+";Bounty.tick(.05)");
 assert.equal(run("Bounty.alive().filter(e=>e.w==='m82'&&e.mag===WPN.m82.mag).length"),count);
}
for(const bleed of [false,true]){
 run("A=[];V=[];Bounty.reset();P.money=P.kills=P.bounty=0;globalThis.victim=mkA('e',P.x+400,P.y,'', {lastBy:123});P.veh=mkV('fpv',victim.x,victim.y);P.veh.fuel=0");
 roll=bleed?.3:.8;
 run("fpv(P.veh,0,0,.05)");
 roll=undefined;
 if(bleed){
  assert.equal(run('victim.st'),'w');
  assert.equal(run('P.money'),0);
  run("victim.hp=.001;think(victim,.05)");
 }
 run("think(victim,.05);hurt(victim,100,'p')");
 assert.equal(run('victim.st'),'d');
 assert.equal(run('P.money'),60);
 assert.equal(run('P.kills'),1);
 assert.equal(run('P.bounty'),10);
}
let previous;
for(let level=1;level<=45;level++){
 const price=level*50;
 run("A=[];Bounty.reset();P.bounty="+price+";Bounty.tick(.05)");
 const gear=JSON.parse(run("JSON.stringify(Bounty.alive().filter(e=>!e.nest).map(e=>e.w))"));
 assert.equal(gear.length,Math.min(40,level+1));
 assert.equal(run("Bounty.size("+(price+49)+")"),gear.length);
 assert.notDeepEqual(gear,previous);
 assert.ok(gear.includes('ssitp'));
 if(level>=2)assert.ok(gear.includes('srs'));
 previous=gear;
}
run("buyW('srs');buyW('ssitp')");
assert.ok(run("['srs','ssitp'].every(w=>!WSHOP.includes(w)&&!P.w.includes(w))"));
const rows=[];
for(const b of [150,700,1500,3200,9000]){
 run(`A=A.filter(o=>o.job);Bounty.mines.length=0;Bounty.nests.length=0;Bounty.teams.length=0;P.bounty=${b};Bounty.next=0;Bounty.spawn()`);
 rows.push(JSON.parse(run("JSON.stringify({n:A.filter(e=>e.merc&&!e.nest).length,nests:A.filter(e=>e.nest).length,mines:Bounty.mines.length,tier:Bounty.tier(),hp:Math.max(...A.filter(e=>e.merc).map(e=>e.mhp)),inHome:A.filter(e=>e.merc&&!e.nest).filter(e=>[...Rural.layout().values()].some(s=>!s.shop&&Rural.inside(s,e.x,e.y))).length})")));
}
console.log(JSON.stringify(rows));
assert.ok(rows.every((r,i)=>i==0||r.n>=rows[i-1].n&&r.tier>=rows[i-1].tier&&r.hp>=rows[i-1].hp),'strength grows with bounty');
assert.equal(rows[4].n,40,'cap of 40 soldiers');assert.ok(rows[0].n<rows[4].n&&rows[0].nests==0&&rows[4].nests>=3&&rows[4].mines>=6);
assert.ok(rows[3].inHome>=1,'mercs wait inside a house');
// mercs have better kit
assert.ok(run("A.filter(e=>e.merc&&!e.nest).some(e=>['scr','rpk','vss'].includes(e.w))"));
// mine blows up the player
run("A=A.filter(o=>o.job);st='play';P.dead=0;Bounty.next=1e9;Bounty.mines.length=0;P.hp=150;Bounty.mines.push({x:P.x,y:P.y});Bounty.tick(.05)");
assert.ok(run('Bounty.mines.length')==0&&run('P.hp')<100,'enemy mine hurts the player');
const labels=[];
gfx.fillText=text=>labels.push(text);
run("P.bounty=0;hud();P.bounty=401;hud()");
assert.ok(labels.some(s=>String(s).includes('НАГРАДА ЗА ВАШУ ГОЛОВУ  $0')));
assert.ok(labels.some(s=>String(s).includes('НАГРАДА ЗА ВАШУ ГОЛОВУ  $401')));
// One payment per death, capped at the balance before halving the bounty.
for(const [money,price,left] of [[500,401,99],[50,400,0],[400,400,0],[0,400,0],[500,0,500]]){
 run("P.dead=0;st='play';P.money="+money+";P.bounty="+price+";die();die()");
 assert.equal(run('P.money'),left);
 assert.equal(run('P.bounty'),Math.floor(price/2));
 assert.ok(run('pn.innerHTML').includes('−$'+(money-left)));
}
console.log('BOUNTY PASS: +10/+100/+50 per player kill, mercenary squads up to 40 scale with bounty, house ambush, mines, nests');
