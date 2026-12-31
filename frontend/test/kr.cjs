const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),path=require('path');
const noop=()=>{}; const grad={addColorStop:noop};
const gfx=new Proxy({createLinearGradient:()=>grad,createRadialGradient:()=>grad,createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),measureText:s=>({width:String(s).length*7})},{get:(t,p)=>p in t?t[p]:noop,set:(t,p,v)=>{t[p]=v;return true}});
function elem(tag='div'){return {tagName:tag,style:{},width:800,height:600,innerHTML:'',getContext:()=>gfx,getBoundingClientRect:()=>({left:0,top:0,width:800,height:600}),appendChild:noop,remove:noop,click:noop,setAttribute:noop,addEventListener:noop,captureStream:()=>({getTracks:()=>[{stop:noop}]})}}
const els={c:elem('canvas'),pn:elem(),mc:elem('canvas')}; let error,mono=0;
const ctx={document:{getElementById:id=>els[id]||(els[id]=elem()),createElement:elem,body:elem(),head:elem()},innerWidth:800,innerHeight:600,localStorage:{},performance:{now:()=>mono},requestAnimationFrame:noop,setTimeout:()=>1,clearTimeout:noop,addEventListener:noop,removeEventListener:noop,alert:e=>{error=e},console,Blob,URL:{createObjectURL:()=> 'blob:test',revokeObjectURL:noop},MediaRecorder:class {static isTypeSupported(){return true} constructor(){this.state='inactive';this.mimeType='video/webm'} start(){this.state='recording'} stop(){this.state='inactive';this.ondataavailable?.({data:new Blob(['test'])});this.onstop?.()}}};ctx.window=ctx;ctx.globalThis=ctx;vm.createContext(ctx);
const code=fs.readFileSync(path.join(__dirname,'../public/index.html'),'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
const dir=path.join(__dirname,'../public/js/'),load=f=>vm.runInContext(fs.readFileSync(dir+f,'utf8'),ctx,{timeout:15000});
const run=x=>vm.runInContext(x,ctx,{timeout:15000});
vm.runInContext(code,ctx,{timeout:15000});
for(const f of ['damage.js','world.js','kr.js'])load(f);
run("pan=null");
// 1) старт за Казаков: две базы, два флага, по 8 ботов, чужой мир вычищен
run("KR.begin(0,'assault')");
assert.equal(run("KR.on"),true);assert.equal(run("st"),'play');
const S0=JSON.parse(run("JSON.stringify({b:KR.state().base,f:KR.state().fl.map(f=>[f.hx,f.hy,!!f.car])})"));
assert.ok(S0.b[0].y>S0.b[1].y,'Казаки внизу, Разбойники вверху');assert.equal(S0.f.length,2);
const cnt=()=>JSON.parse(run("JSON.stringify([A.filter(e=>e.kr===0&&e.st!=='d').length,A.filter(e=>e.kr===1&&e.st!=='d').length,A.filter(e=>e.kr==null&&e.st!=='d').length])"));
assert.deepEqual(cnt(),[8,8,0],'8 vs 8, больше никого: '+cnt());
assert.equal(run("A.filter(e=>e.kr===0).every(e=>e.t==='a')&&A.filter(e=>e.kr===1).every(e=>e.t==='e')"),true,'свои — союзники, чужие — враги движка');
// мир вокруг баз не заселяется чужими врагами и гражданскими
run("chunks.clear();chunk(POI.ebase[0]*T/CS|0,POI.ebase[1]*T/CS|0);chunk(POI.town[0]*T/CS|0,POI.town[1]*T/CS|0)");
assert.equal(run("A.filter(e=>e.kr==null).length"),0,'генерация карты не добавляет врагов и гражданских');
run("OWN.ebase='e';wv.t=0;raid();updCap(1)");assert.equal(run("A.filter(e=>e.kr==null).length"),0,'волн и захвата точек нет');
// 2) кража флага, носитель, сдача на базе при флаге дома
run("F=KR.state().fl;B=KR.state().base;P.x=F[1].x;P.y=F[1].y;P.money=0;KR.frame(.05)");
assert.ok(run("F[1].car===P"),'игрок забрал вражеский флаг');
run("P.x=B[0].x+10;P.y=B[0].y;KR.frame(.05)");
assert.deepEqual(JSON.parse(run("JSON.stringify(KR.state().score)")),[1,0],'захват засчитан');assert.equal(run("P.money"),600);assert.ok(run("!F[1].car")&&run("F[1].x===F[1].hx"),'флаг вернулся на место');
// 3) нельзя сдать флаг, пока свой флаг украден
run("F[1].car=P;F[0].car=A.find(e=>e.kr===1);P.x=B[0].x;P.y=B[0].y;KR.frame(.05)");
assert.deepEqual(JSON.parse(run("JSON.stringify(KR.state().score)")),[1,0],'свой флаг украден — сдача не идёт');
// носитель-бот погиб — флаг упал, свой касанием возвращается
run("c=F[0].car;c.x=B[0].x+900;c.y=B[0].y-400;c.st='d';KR.frame(.05)");assert.ok(run("!F[0].car&&F[0].back>19"),'флаг упал на землю');
run("P.x=F[0].x;P.y=F[0].y;KR.frame(.05)");assert.ok(run("F[0].x===F[0].hx&&!F[0].car"),'свои вернули флаг касанием');
run("P.x=B[0].x;P.y=B[0].y;KR.frame(.05)");assert.deepEqual(JSON.parse(run("JSON.stringify(KR.state().score)")),[2,0],'теперь сдача прошла');
// 4) смерть носителя роняет флаг, а без касания он возвращается через 20 с
run("F[1].car=P;P.x=B[0].x+900;P.y=B[0].y-400;P.dead=1;KR.frame(.05)");assert.ok(run("!F[1].car&&F[1].back>19"));
for(let i=0;i<22;i++)run("KR.frame(1)");assert.ok(run("F[1].x===F[1].hx"),'авто-возврат через 20 с');run("P.dead=0;P.hp=100");
// 5) боты: атакующие идут к чужому флагу, носитель — домой, защитники у своего
run("KR.frame(2)");
const goal=JSON.parse(run("JSON.stringify(A.filter(e=>e.kr===0&&e.st==='').map(e=>[e.uid%3,Math.round(Math.hypot(e.hx-F[1].hx,e.hy-F[1].hy)),Math.round(Math.hypot(e.hx-B[0].x,e.hy-B[0].y))]))"));
assert.ok(goal.some(g=>g[0]!==0&&g[1]<90),'атакующие нацелены на чужой флаг');assert.ok(goal.some(g=>g[0]===0&&g[2]<130),'защитники у своего флага');
run("bot=A.find(e=>e.kr===1&&e.st==='');F[0].car=bot;bot.x=F[0].x;KR.frame(2)");
assert.ok(run("Math.hypot(bot.hx-B[1].x,bot.hy-B[1].y)<5"),'носитель бежит на свою базу');run("F[0].car=null;F[0].x=F[0].hx;F[0].y=F[0].hy");
// 6) погибшие боты заменяются, победа по счёту и по времени
run("for(const e of A)if(e.kr===1)e.st='d'");run("KR.frame(.1);KR.frame(3.1)");assert.ok(cnt()[1]>=1,'подкрепление врага появилось');
run("F[1].car=P;P.x=B[0].x;P.y=B[0].y;KR.frame(.05)");assert.equal(run("KR.state().over"),1,'3 захвата — матч окончен');assert.equal(run("KR.state().win"),0);
assert.ok(/ПОБЕДА/.test(run("pn.innerHTML")),'экран итога');
// 7) за Разбойников: старт у северной базы, свои — на их стороне, магазин у базы
run("KR.begin(1,'medic')");assert.ok(run("P.y<(POI.base[1]*T+POI.ebase[1]*T)/2"),'игрок стартует у северной базы');
assert.equal(run("A.filter(e=>e.kr===1&&e.t==='a').length"),8,'союзные боты — Разбойники');assert.ok(run("SHOPS.some(s=>Math.hypot(s.x-KR.state().base[1].x,s.y-KR.state().base[1].y)<150)"),'магазин у базы Разбойников');
// 8) время вышло — по счёту; ничья
run("KR.state().score=[1,1];KR.state().t=.5;KR.frame(1)");assert.equal(run("KR.state().win"),-1);assert.ok(/НИЧЬЯ/.test(run("pn.innerHTML")));
// 9) выход из режима: новая обычная игра возвращает мир «Захвата точек»
run("newGame('assault')");assert.equal(run("KR.on"),false);run("chunks.clear();chunk(POI.town[0]*T/CS|0,POI.town[1]*T/CS|0)");assert.ok(run("A.some(e=>e.kr==null)"),'обычный режим снова населён');
console.log('KR PASS: both teams with bots, flags steal/drop/return/capture, bot objectives, respawns, win by score and time, team choice, normal mode restored');
