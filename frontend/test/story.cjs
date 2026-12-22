// Сюжетный режим: синтаксис файлов, меню, полный проход миссии 1 (headless Chromium, если доступен), провал и повтор.
const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),path=require('path'),http=require('http');
const root=path.join(__dirname,'../public');
for(const f of ['story-core','story-cut','story-m1'])new vm.Script(fs.readFileSync(path.join(root,'js',f+'.js'),'utf8'),{filename:f});
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
assert.ok(/story-core\.js/.test(html)&&/story-cut\.js/.test(html)&&/story-m1\.js/.test(html),'story scripts wired');
assert.ok(/Story\.start\(\)/.test(html),'menu button');assert.ok(!/campaign(-core)?\.js/.test(html),'old campaign removed');
let pw;try{pw=require('playwright')}catch(e){try{pw=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright')}catch(e2){}}
if(!pw){console.log('STORY PASS (static only: playwright not installed)');process.exit(0)}
const srv=http.createServer((q,r)=>{let f=path.join(root,q.url.split('?')[0]);if(q.url==='/')f=root+'/index.html';fs.readFile(f,(e,d)=>{if(e){r.statusCode=404;return r.end('')}r.setHeader('Content-Type',f.endsWith('.js')?'text/javascript':'text/html');r.end(d)})}).listen(0);
(async()=>{
 const port=srv.address().port;let b;try{b=await pw.chromium.launch()}catch(e){console.log('STORY PASS (static only: no chromium)');srv.close();return}
 const pg=await b.newPage({viewport:{width:1280,height:720}}),errs=[];
 pg.on('pageerror',e=>errs.push(e.message));pg.on('console',m=>{if(m.type()==='error'&&!/WebSocket|404/.test(m.text()))errs.push(m.text())});
 await pg.route('**/api/**',r=>r.fulfill({status:200,contentType:'application/json',body:'{"data":null}'}));
 await pg.addInitScript(()=>{localStorage.mwfDev='pc';localStorage.mwfToken='x';localStorage.mwfUser='tester'});
 await pg.goto('http://localhost:'+port+'/');await pg.waitForTimeout(500);
 const E=f=>pg.evaluate(f),w=ms=>pg.waitForTimeout(ms);
 // заставка идёт и пропускается
 await E(()=>Story.start());await w(1200);assert.ok(await E(()=>Story.cutscene.active),'cutscene plays');await E(()=>Story.cutscene.skip());await w(2500);
 assert.ok(await E(()=>Story.active),'mission starts after cutscene');
 await E(()=>Story.stop());await E(()=>Story.startNoCut());await w(2500);
 assert.equal(await E(()=>Story.get().ents.filter(e=>(e.team==='op'||e.team==='cap')&&e!==Story.get().player).length),4,'captain plus three teammates');
 await pg.keyboard.press('Digit1');await w(300);await pg.keyboard.press('Space');await w(600);
 await E(()=>{const s=Story.get();for(const e of s.ents)if((e.team==='tr'||e.disg)&&!e.dead)Story.api.kill(e,s.player)});await w(1500);
 assert.equal(await E(()=>Story.get().phase),'clear');
 await E(()=>{const s=Story.get();s.player.x=67.5*32;s.player.y=25.2*32});await w(800);
 await pg.keyboard.press('Digit1');await w(300);await pg.keyboard.press('Space');await w(7500);
 assert.equal(await E(()=>Story.get().phase),'snipe');
 await E(()=>{const s=Story.get();s.player.x=s.cap.x;s.player.y=s.cap.y+30});await w(300);await pg.keyboard.press('KeyE');await w(500);
 assert.ok(await E(()=>Story.get().carrying),'carrying captain');
 for(const [x,y] of [[59.2,20.4],[47.4,20.2],[36.8,20.7],[27.6,20.2],[19.8,20.7],[11.8,19.8]]){await E(()=>0);await pg.evaluate(([x,y])=>{const s=Story.get();s.player.x=x*32;s.player.y=y*32;s.player.hp=100},[x,y]);await w(2200);if(await E(()=>Story.get().phase==='end'))break}
 assert.equal(await E(()=>Story.get().phase),'end','delivered captain');
 for(let i=0;i<5;i++){if(await E(()=>!!Story.get().dialog)){const ch=await E(()=>!!(Story.get().dialog.choices&&Story.get().dialog.choices.length));await pg.keyboard.press(ch?'Digit1':'Space');await w(500)}}
 await w(800);assert.ok(await E(()=>!!document.getElementById('stmenu')),'result screen');
 // провал и повтор
 await E(()=>Story.stop());await E(()=>Story.startNoCut());await w(1500);
 await E(()=>{const s=Story.get();s.fail='тест'});await w(800);assert.ok(await E(()=>!!document.getElementById('strt')),'fail overlay');
 await E(()=>{document.getElementById('strt').click()});await w(1500);assert.ok(await E(()=>Story.active&&!Story.get().fail),'retry restarts');
 assert.deepEqual(errs,[],'no JS errors');
 await b.close();srv.close();console.log('STORY PASS: cutscene, mission 1 start-to-finish, result screen, fail+retry');
})().catch(e=>{console.error(e);process.exit(1)});
