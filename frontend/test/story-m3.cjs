// Миссия 3, финал: выжившие и прыжок, побег на снегоходах (езда, взрывы не задевают едущего, стоящего накрывает), старт катсцены прыжка.
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict');
const root=path.join(__dirname,'../public');let pw;try{pw=require('playwright')}catch(e){pw=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright')}
const srv=http.createServer((q,r)=>{let f=path.join(root,q.url.split('?')[0]);if(q.url==='/')f=root+'/index.html';fs.readFile(f,(e,d)=>{if(e){r.statusCode=404;return r.end('')}r.setHeader('Content-Type',f.endsWith('.js')?'text/javascript':f.endsWith('.json')?'application/json':f.endsWith('.png')?'image/png':'text/html');r.end(d)})}).listen(0);
(async()=>{const b=await pw.chromium.launch(),pg=await b.newPage({viewport:{width:1280,height:720}}),errs=[];
pg.on('pageerror',e=>errs.push(e.message));pg.on('console',m=>{if(m.type()==='error'&&!/WebSocket|404|Failed to load resource/.test(m.text()))errs.push(m.text())});
await pg.route('**/api/**',r=>r.fulfill({status:200,contentType:'application/json',body:'{"data":null}'}));
await pg.addInitScript(()=>{localStorage.mwfDev='pc';localStorage.mwfToken='x';localStorage.mwfUser='tester'});
await pg.goto('http://localhost:'+srv.address().port+'/');await pg.waitForTimeout(600);
const E=(f,a)=>pg.evaluate(f,a),w=ms=>pg.waitForTimeout(ms);
// 1) кто допрыгивает: больше одного выжившего — один падает, иначе единственный допрыгивает
const P=await E(()=>[['Скала','Бык','Дым'],['Скала','Бык'],['Скала'],[]].map(s=>Story.m3.jumpPlan(s)));
assert.deepEqual(P[0].jumpers.map(j=>j.ok),[true,true,false]);assert.equal(P[0].fell,'Дым');
assert.deepEqual(P[1].jumpers.map(j=>j.ok),[true,false]);assert.equal(P[1].fell,'Бык');
assert.deepEqual(P[2].jumpers.map(j=>j.ok),[true]);assert.equal(P[2].fell,null);
assert.deepEqual(P[3].jumpers,[]);assert.equal(P[3].fell,null);
// 2) побег: сесть, ворота открываются взрывом, едущего не накрывает
await E(()=>Story.begin(3,0,{surv:['Скала','Бык','Дым'],partner:'Сова'}));await w(1500);
assert.equal(await E(()=>Story.get().ents.filter(e=>e.team==='op').length),4);
await pg.keyboard.press('KeyE');await w(300);assert.ok(await E(()=>Story.get().esc.mounted),'mounted by E');
await E(()=>{keys.KeyW=1});await w(13500);
assert.ok(await E(()=>!Story.get().fail),'riding rider is not hit: '+await E(()=>Story.get().fail));
assert.equal(await E(()=>Story.get().esc.phase),'chase');assert.ok(await E(()=>Story.get().sled.x)>30*32,'passed the opened gate');
// 3) стоящего накрывает
await E(()=>{keys.KeyW=0;Story.begin(3,0,{surv:['Скала']})});await w(1500);await pg.keyboard.press('KeyE');await w(11500);await E(()=>{keys.KeyW=0});await w(5000);
assert.ok(await E(()=>!!Story.get().fail),'idle rider is caught');
// 4) у обрыва с разгоном — катсцена прыжка
await E(()=>Story.begin(3,0,{surv:['Скала','Бык']}));await w(1500);await pg.keyboard.press('KeyE');await E(()=>{keys.KeyW=1});await w(10500);
await E(()=>{Story.get().sled.x=185*32-1100});await w(5200);
assert.ok(await E(()=>!Story.active),'jump cutscene took over');
assert.deepEqual(errs,[],'no page errors');
console.log('STORY M3 PASS: five-man squad, jump plan, escape ride, blasts miss the rider, idle rider caught, jump cutscene');
await b.close();srv.close()})().catch(e=>{console.error(e);process.exit(1)});
