const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),path=require('path');
const noop=()=>{},grad={addColorStop:noop};
const gfx=new Proxy({createLinearGradient:()=>grad,createRadialGradient:()=>grad,createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),measureText:s=>({width:String(s).length*7})},{get:(t,p)=>p in t?t[p]:noop,set:(t,p,v)=>{t[p]=v;return true}});
let downloads=0,stopped=0,account='alice';
function elem(tag='div'){return {tagName:tag,style:{},width:800,height:600,innerHTML:'',getContext:()=>gfx,getBoundingClientRect:()=>({left:0,top:0,width:800,height:600}),appendChild:noop,remove:noop,click:()=>downloads++,setAttribute:noop,addEventListener:noop,toBlob:cb=>cb(new Blob(['photo'],{type:'image/jpeg'})),captureStream:()=>({getTracks:()=>[{stop:()=>stopped++}]})}}
const els={c:elem('canvas'),pn:elem(),mc:elem('canvas')};
const ctx={document:{getElementById:id=>els[id]||(els[id]=elem()),createElement:elem,body:elem(),head:elem()},innerWidth:800,innerHeight:600,localStorage:{},performance:{now:()=>0},requestAnimationFrame:noop,setTimeout:()=>1,clearTimeout:noop,addEventListener:noop,removeEventListener:noop,alert:()=>{throw Error('load failed')},confirm:()=>true,console,Blob,URL:{createObjectURL:()=>'blob:test',revokeObjectURL:noop},MWF:{user:()=>account},MediaRecorder:class {static isTypeSupported(){return true}constructor(){this.state='inactive';this.mimeType='video/webm'}start(){this.state='recording'}stop(){this.state='inactive';this.ondataavailable?.({data:new Blob(['video'])});this.onstop?.()}}};
ctx.window=ctx;ctx.globalThis=ctx;vm.createContext(ctx);
const html=fs.readFileSync(path.join(__dirname,'../public/index.html'),'utf8'),core=html.match(/<script>([\s\S]*?)<\/script>/)[1];
vm.runInContext(core,ctx,{timeout:15000});const run=s=>vm.runInContext(s,ctx,{timeout:15000});
const flush=()=>new Promise(r=>setImmediate(r));
(async()=>{
 run("newGame('press');closeP();cam.x=P.x;cam.y=P.y;cam.z=1;");
 assert.equal(run("pressState().rep"),0);assert.equal(run("pressState().selected"),'squad');
 // Both local and remote players may make up a photograph. Use two visible co-op actors.
 run("A=[];window.MWFNet={visibleAllies:()=>2};");
 await run("pressCapturePhoto()");
 assert.equal(run("pressStatus(pressState(),'squad')"),'draft');
 assert.equal(run("P.money"),500);run('pressJournal()');assert.match(els.pn.innerHTML,/pressPublish\('squad'\)/);
 run("pressPublish('squad');pressPublish('squad');closeP()");
 assert.equal(run("P.money"),680);assert.equal(run("pressState().rep"),10);
 // A photo outside the required zone is archived, but does not complete a job.
 run("pressLastPhoto=-Infinity;P.x=POI.base[0]*T;P.y=POI.base[1]*T");
 await run("pressCapturePhoto()");assert.equal(run("pressStatus(pressState(),'med')"),'open');
 run("pressLastPhoto=-Infinity;P.x=POI.med[0]*T;P.y=POI.med[1]*T;cam.x=P.x;cam.y=P.y;");
 await run("pressCapturePhoto()");assert.equal(run("pressStatus(pressState(),'med')"),'draft');
 run("pressPublish('med');closeP();pressLastPhoto=-Infinity;P.x=POI.vill[0]*T;P.y=POI.vill[1]*T;cam.x=P.x;cam.y=P.y;A=[];mkA('c',P.x+10,P.y+15,'civil-test',{st:'',hp:60});");
 // The NPC must be in the camera's view. Mock the building lookup, not the visibility check.
 run("inbld=()=>null");await run("pressCapturePhoto()");assert.equal(run("pressStatus(pressState(),'civil')"),'draft');
 run("pressPublish('civil');closeP();toggleGameRecording();pressTick(8);toggleGameRecording()");await flush();
 assert.equal(run("pressStatus(pressState(),'video')"),'open');
 run("toggleGameRecording();pressTick(15.1);toggleGameRecording()");await flush();
 assert.equal(run("pressStatus(pressState(),'video')"),'draft');
 run("pressPublish('video');pressPublish('video');closeP()");
 assert.equal(run("P.money"),1500);assert.equal(run("pressState().rep"),54);assert.equal(run("pressState().published"),4);assert.equal(stopped,2);assert.equal(downloads,2);
 // Saved career persists, as do archive records when a new campaign is started on the same device.
 run("save();load()");assert.equal(run("pressState().rep"),54);assert.equal(run("pressStatus(pressState(),'video')"),'published');
 run("pressNewEdition();closeP()");assert.equal(run("pressState().edition"),2);assert.equal(run("pressState().rep"),54);assert.equal(run("pressStatus(pressState(),'squad')"),'open');
 assert.equal((await run("pressList()")).length,6);await run("pressArchive()");assert.match(els.pn.innerHTML,/Архив репортажей/);
 run("pressPreview(0)");assert.ok(els['press-media'].src.startsWith('blob:'));run("closeP()");assert.equal(run("pressArchiveUrl"),null);
 account='bob';assert.equal((await run("pressList()")).length,0);account='alice';
 await run("pressArchive()");await run("pressArchiveDelete(0)");await flush();assert.equal((await run("pressList()")).length,5);
 assert.equal(run("pressFits(Array.from({length:40},()=>({bytes:1})),{bytes:1})"),false);
 run("newGame('assault');closeP()");assert.equal(run("pressState()"),null);await run("pressCapturePhoto()");assert.equal((await run("pressList()")).length,5);
 console.log('PRESS CAREER PASS: photo conditions, co-op subjects, video duration, one-time rewards, save/load, next edition, account archive, preview and deletion');
})().catch(err=>{console.error(err);process.exitCode=1});
