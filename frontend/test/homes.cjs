const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),path=require('path');
const noop=()=>{}; const grad={addColorStop:noop};
const gfx=new Proxy({createLinearGradient:()=>grad,createRadialGradient:()=>grad,createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),measureText:s=>({width:String(s).length*7})},{get:(t,p)=>p in t?t[p]:noop,set:(t,p,v)=>{t[p]=v;return true}});
function elem(tag='div'){return {tagName:tag,style:{},width:800,height:600,innerHTML:'',getContext:()=>gfx,getBoundingClientRect:()=>({left:0,top:0,width:800,height:600}),appendChild:noop,remove:noop,click:noop,setAttribute:noop,addEventListener:noop,captureStream:()=>({getTracks:()=>[{stop:noop}]})}}
const els={c:elem('canvas'),pn:elem(),mc:elem('canvas')}; let error,mono=0;
const ctx={document:{getElementById:id=>els[id]||(els[id]=elem()),createElement:elem,body:elem(),head:elem()},innerWidth:800,innerHeight:600,localStorage:{},performance:{now:()=>mono},requestAnimationFrame:noop,setTimeout:()=>1,clearTimeout:noop,addEventListener:noop,removeEventListener:noop,alert:e=>{error=e},console,Blob,URL:{createObjectURL:()=> 'blob:test',revokeObjectURL:noop},MediaRecorder:class {static isTypeSupported(){return true} constructor(){this.state='inactive';this.mimeType='video/webm'} start(){this.state='recording'} stop(){this.state='inactive';this.ondataavailable?.({data:new Blob(['test'])});this.onstop?.()}}};ctx.window=ctx;ctx.globalThis=ctx;vm.createContext(ctx);
const code=fs.readFileSync(path.join(__dirname,'../public/index.html'),'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
const run=x=>vm.runInContext(x,ctx,{timeout:15000});
const dir=path.join(__dirname,'../public/js/'),load=f=>vm.runInContext(fs.readFileSync(dir+f,'utf8'),ctx,{timeout:15000});
vm.runInContext(code,ctx,{timeout:15000});
for(const f of ['damage.js','world.js','homes.js'])load(f);
run("newGame('scout');st='play';pan=null;SX=0;SY=0;SEC=sectorSeed(0,0);chunks.clear();");
// 1) дома стоят в глуши, далеко от всех точек, и их немало
const spots=JSON.parse(run("JSON.stringify(Homes.spots().map(s=>[s.id,s.x,s.y,s.w,s.h]))"));
assert.ok(spots.length>=15,'many remote houses: '+spots.length);assert.equal(new Set(spots.map(s=>s[0])).size,spots.length);
assert.equal(run("Homes.spots().every(s=>Object.values(POI).every(p=>Math.hypot(s.x/T-p[0],s.y/T-p[1])>=p[2]+27))"),true,'every house is far from every point');
assert.ok(spots.every(s=>s[3]<=200&&s[4]<=150),'houses are small');
// 2) создание дома: интерьер и семья
const sp=run("Homes.spots()[0]");run(`chunk(${sp.cx},${sp.cy})`);
const info=JSON.parse(run(`(()=>{const o=Homes.house('${sp.id}');return JSON.stringify({t:o.t,hp:o.hp,k:o.home.furn.map(f=>f.k),fam:A.filter(a=>a.hid==='${sp.id}').map(a=>a.k)})})()`));
assert.equal(info.t,'b');for(const k of ['stove','sink','fridge','bed','table'])assert.ok(info.k.includes(k),'has '+k);
assert.ok(info.fam.length>=3&&info.fam.length<=6,'family of 3-6: '+info.fam);assert.ok(info.fam.includes('child')&&info.fam.includes('man')&&info.fam.includes('woman'));
// 3) блок ломается целиком, когда кончилось здоровье, и перестаёт мешать
run(`F=Homes.house('${sp.id}').home.furn;stove=F.find(f=>f.k==='stove');P.x=stove.x;P.y=stove.y+60;P.hp=100;A=A.filter(a=>a.t!=='e')`);
assert.ok(run("!!blocked(stove.x,stove.y,3)"),'stove blocks movement');
const hp0=run("stove.hp");run("Homes.hit(stove,20)");assert.equal(run("stove.hp"),hp0-20);assert.equal(run("stove.dead|0"),0,'damaged but standing');
run("Homes.hit(stove,200)");assert.equal(run("stove.dead"),1,'broken as one whole block');assert.equal(run("stove.hp"),0);assert.ok(!run("!!blocked(stove.x,stove.y,3)"),'rubble does not block');
// 4) пуля бьёт по блоку, взрыв рушит и блоки, и быт
run("fr=F.find(f=>f.k==='fridge');BL.push({x:fr.x,y:fr.y,vx:1,vy:0,l:1,d:25,t:'e',o:null});Homes.frame(.01)");assert.ok(run("fr.hp")<run("fr.mhp"),'bullet damages the fridge');
run("table=F.find(f=>f.k==='table');sink=F.find(f=>f.k==='sink');bed=F.find(f=>f.k==='bed')");const left0=run("table.vox.left");
run("Dmg.blast(table.x,table.y,50,140)");assert.ok(run("table.vox.left")<left0||run("table.dead"),'interior decor is destructible');
// 5) холодильник → еда, плита готовит, раковина набирает воду
run("fr.hp=fr.mhp;fr.dead=0;P.x=fr.x;P.y=fr.y+30;P.ration=0;fr.food=2;Homes.frame(.01)");assert.ok(/холодильник/i.test(run("P.tip")),'tip: '+run("P.tip"));
run("interact()");assert.equal(run("P.ration"),1);assert.equal(run("fr.food"),1);
run("stove.dead=0;stove.hp=stove.mhp;P.x=stove.x;P.y=stove.y+30;P.hp=50;P.st=10;Homes.use(stove)");for(let i=0;i<50;i++)run("Homes.frame(.1)");
assert.equal(run("P.ration"),0,'one ration spent');assert.equal(run("P.hp"),90,'hot meal heals');assert.equal(run("P.st"),100);
run("sink.dead=0;sink.hp=sink.mhp;P.x=sink.x;P.y=sink.y+30;P.water=1;Homes.use(sink)");for(let i=0;i<20;i++)run("Homes.frame(.1)");assert.equal(run("P.water"),2,'sink fills water');
// без продуктов плита не работает; далеко отойти — действие отменяется
run("P.ration=0;Homes.use(stove)");assert.equal(run("Homes.busy"),false,'no ingredients, no cooking');
run("P.ration=1;P.hp=40;Homes.use(stove);P.x+=200");for(let i=0;i<50;i++)run("Homes.frame(.1)");assert.equal(run("P.hp"),40,'walking away cancels cooking');
// 6) кровать: сон до 12:00
run("bed.dead=0;bed.hp=bed.mhp;P.x=bed.x;P.y=bed.y+50;P.hp=30;clock=3;A=A.filter(a=>a.t!=='e');Homes.use(bed)");assert.equal(run("Homes.busy"),true);
for(let i=0;i<50;i++)run("Homes.frame(.1)");assert.equal(run("clock"),12,'slept until noon');assert.equal(run("P.hp"),100);assert.equal(run("Homes.busy"),false);
run("clock=20;Homes.use(bed)");for(let i=0;i<50;i++)run("Homes.frame(.1)");assert.equal(run("clock"),12,'sleeping in the evening jumps to next noon');
run("clock=3;mkA('e',P.x+100,P.y,'x1',{});Homes.use(bed)");assert.equal(run("Homes.busy"),false,'enemies near — cannot sleep');assert.equal(run("clock"),3);
run("A=A.filter(a=>a.t!=='e');NIGHT=true;Homes.use(bed)");assert.equal(run("Homes.busy"),false,'eternal night — cannot sleep');run("NIGHT=false");
// 7) кровать ломается целиком — спать нельзя
run("Homes.hit(bed,500)");assert.equal(run("bed.dead"),1);assert.ok(!/спать/.test(String(run("Homes.near()&&P.tip"))));
// 8) состояние дома сохраняется и восстанавливается
run("Homes.hit(stove,500)");const dump=JSON.parse(run("JSON.stringify(Homes.dump())")),key=run(`Homes.house('${sp.id}').home.key`);
assert.equal(dump[key].hp[run("F.indexOf(stove)")],0,'broken stove saved');assert.equal(dump[key].hp[run("F.indexOf(bed)")],0);
console.log('HOMES PASS: '+spots.length+' remote houses, family with children, block furniture breaks as one piece, food/water/sleep, destructible decor, saved state');
