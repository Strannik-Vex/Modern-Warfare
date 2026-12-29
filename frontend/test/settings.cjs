// Настройки и поддержка: открытие, сохранение PREF, форма предложений.
const fs=require('fs'),assert=require('assert/strict'),path=require('path'),http=require('http'),vm=require('vm');
const root=path.join(__dirname,'../public');
for(const f of ['settings','support'])new vm.Script(fs.readFileSync(path.join(root,'js',f+'.js'),'utf8'),{filename:f});
let pw;try{pw=require('playwright')}catch(e){try{pw=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright')}catch(e2){}}
if(!pw){console.log('SETTINGS PASS (static only)');process.exit(0)}
const srv=http.createServer((q,r)=>{let f=path.join(root,q.url.split('?')[0]);if(q.url==='/')f=root+'/index.html';fs.readFile(f,(e,d)=>{if(e){r.statusCode=404;return r.end('')}r.setHeader('Content-Type',f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'text/html');r.end(d)})}).listen(0);
(async()=>{
 let b;try{b=await pw.chromium.launch()}catch(e){console.log('SETTINGS PASS (no chromium)');srv.close();return}
 const pg=await b.newPage({viewport:{width:1280,height:720}}),errs=[],posts=[];
 pg.on('pageerror',e=>errs.push(e.message));pg.on('console',m=>{if(m.type()==='error'&&!/WebSocket|404/.test(m.text()))errs.push(m.text())});
 await pg.route('**/api/**',r=>{const u=r.request().url();if(r.request().method()==='POST'&&/feedback/.test(u))posts.push(r.request().postData());
  r.fulfill({status:200,contentType:'application/json',body:/api\/feedback/.test(u)&&r.request().method()==='GET'?'{"items":[],"admin":false}':'{"data":null}'})});
 await pg.addInitScript(()=>{localStorage.mwfDev='pc';localStorage.mwfToken='x';localStorage.mwfUser='tester'});
 await pg.goto('http://localhost:'+port()+'/');await pg.waitForTimeout(600);
 const E=(f,a)=>pg.evaluate(f,a);
 await E(()=>MWSet.open());await pg.waitForTimeout(200);
 assert.ok(await E(()=>!!document.querySelector('.mw-ov')),'settings overlay');
 for(const t of ['Управление','Графика','Звук','Геймплей','Интерфейс','Аккаунт и данные','Поддержка'])assert.ok(await E(t=>[...document.querySelectorAll('.mw-tabs *')].some(x=>x.textContent.includes(t)),t),'tab '+t);
 await E(()=>MWSet.set('blood',0));await E(()=>MWSet.set('vol',0.4));
 const pr=await E(()=>JSON.parse(localStorage.mwfS).PR);assert.equal(pr.blood,0);assert.equal(pr.vol,0.4);
 await E(()=>MWSet.close());
 const bot='https://t.me/mw_redmadfox_bot';
 await pg.context().route('https://t.me/**',r=>r.fulfill({status:200,body:'Telegram'}));
 async function checkBot(click){
   const opened=pg.context().waitForEvent('page',{timeout:5000});
   await click();const tab=await opened;
   await tab.waitForURL(bot,{timeout:5000});assert.equal(tab.url(),bot);
   assert.ok(await tab.evaluate(()=>!window.opener));await tab.close();
 }
 await checkBot(()=>pg.getByText('💡 Поддержка и предложения',{exact:true}).first().click({timeout:3000}));
 await E(()=>MWSet.open());
 await checkBot(()=>pg.locator('.mw-tabs button').filter({hasText:'Поддержка'}).click());
 await E(()=>MWSet.close());
 await checkBot(()=>E(()=>document.querySelector('#pn button[onclick*="Support.open"]').click()));
 await E(()=>Support.ideas());await pg.waitForTimeout(300);
 assert.ok(await E(()=>!!document.querySelector('.mw-ov')),'support overlay');
 assert.ok(!errs.length,'no JS errors: '+errs.join('|'));
 await pg.screenshot({path:'/tmp/support.png'});
 await E(()=>{MWSet.open()});await pg.waitForTimeout(200);await pg.screenshot({path:'/tmp/settings.png'});
 console.log('SETTINGS PASS');await b.close();srv.close();
 function port(){return srv.address().port}
})().catch(e=>{console.error(e);process.exit(1)});
