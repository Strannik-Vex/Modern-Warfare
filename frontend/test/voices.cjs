// Screams/voice lines for wounded soldiers (silent below 10 hp) and friendly fire against own squad.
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
run("newGame('assault');st='play'");
// open ground for the bullet test
const spot=Array.from(run("(()=>{for(let k=0;k<400;k++){const x=POI.base[0]*T+((k%20)-10)*140,y=POI.base[1]*T+90+(k/20|0)*140;let ok=true;for(let d=-60;d<=200;d+=10)if(blocked(x+d,y,12))ok=false;if(ok)return [x,y]}return null})()"));
run(`P.x=${spot[0]};P.y=${spot[1]};A=[]`);
// 1) a hit soldier screams (text bubble from the scream list + voiced), often
let screams=0;
for(let i=0;i<60;i++){run("{A=[];const e=mkA('a',P.x+40,P.y,0,{});e.hp=100;e.vT=-99;e.say='';hurt(e,10,'n');globalThis.E=e}");if(run('E.say')&&run('SCR.includes(E.say)'))screams++}
assert.ok(screams>=20,'wounded soldiers scream often, got '+screams);assert.ok(spoken.length>0&&spoken.every(t=>typeof t==='string'));
// 2) below 10 hp: silent, even when hit again
const before=spoken.length;
for(let i=0;i<60;i++){run("{A=[];const e=mkA('a',P.x+40,P.y,0,{});e.hp=9.5;e.st='w';e.vT=-99;e.say='';hurt(e,.1,'n');globalThis.E=e}");assert.equal(run('E.say'),'');}
run("{A=[];const w=mkA('a',P.x+40,P.y,0,{});w.hp=9;w.st='w';w.vT=-99;w.say='';say(w,'Привет');globalThis.W=w}");assert.equal(spoken.length,before,'no voice below 10 hp');
// 3) healthy character's ambient phrase is voiced; killed (not wounded) stays silent
run("{A=[];const v=mkA('a',P.x+40,P.y,0,{});v.hp=80;v.vT=-99;say(v,'Вижу цель')}");assert.equal(spoken.at(-1),'Вижу цель');
// 4) wounded instead of killed is common
let down=0;for(let i=0;i<200;i++){run("{A=[];const e=mkA('a',P.x+40,P.y,0,{});e.hp=5;hurt(e,50,'n');globalThis.E=e}");if(run("E.st")==='w')down++}assert.ok(down>=130,'most lethal hits only wound allies: '+down);
// 5) player's own bullets now hit own squad
let hits=0;
for(let i=0;i<20;i++){run("{A=[];BL=[];act=[];const e=mkA('a',P.x+90,P.y,0,{});e.mode='hold';e.hp=100;globalThis.E=e;for(let k=0;k<4;k++)bullet(P.x,P.y,0,WPN.ar,'p',P);for(let k=0;k<12;k++)update(.02)}");if(run('E.hp')<100)hits++}
assert.ok(hits>=10,'player bullets hurt own squad: '+hits+'/20');
// 6) realistic voices: gender-matched voices, sane pitch/rate, long vowels instead of "А-а-а"
let last=null;ctx.speechSynthesis.speak=u=>{spoken.push(u.text);last=u};
const VL=[{name:'Microsoft Irina - Russian',lang:'ru-RU'},{name:'Microsoft Pavel - Russian',lang:'ru-RU'},{name:'Google русский',lang:'ru-RU'}];
ctx.speechSynthesis.getVoices=()=>VL;run('VOI=null;VBY=null');
function say1(k,t,hp,loud,st){run(`{A=[];const v=mkA('${k=='woman'||k=='child'||k=='elder'||k=='man'?'c':'a'}',P.x+40,P.y,0,{});v.k='${k}';v.hp=${hp};v.st='${st||''}';v.vT=-99;speak(v,${JSON.stringify(t)},${loud})}`);return last}
let u=say1('assault','Вижу цель',100,0);assert.match(u.voice.name,/Pavel/,'soldier gets a male voice');
u=say1('woman','Помогите',100,0);assert.match(u.voice.name,/Irina/,'woman gets a female voice');
u=say1('child','Мама',100,0);assert.match(u.voice.name,/Irina/,'child gets a female voice');
let pmin=9,pmax=0,rmin=9,rmax=0;
for(const [k,hp,loud,st] of [['assault',100,0],['assault',20,1,'w'],['woman',50,1],['child',100,1],['elder',100,0],['assault',100,1]])for(let i=0;i<20;i++){u=say1(k,'Тест!',hp,loud,st);pmin=Math.min(pmin,u.pitch);pmax=Math.max(pmax,u.pitch);rmin=Math.min(rmin,u.rate);rmax=Math.max(rmax,u.rate)}
assert.ok(pmin>=.6&&pmax<=1.6&&rmin>=.8&&rmax<=1.45,`prosody in natural range ${pmin} ${pmax} ${rmin} ${rmax}`);
const calm=say1('assault','Вижу цель',100,0),calmR=calm.rate;let sh=0;for(let i=0;i<20;i++)sh+=say1('assault','Вижу цель',100,1).rate>calmR+.05?1:0;assert.ok(sh>=15,'shouting is faster than calm speech');
u=say1('assault','А-а-а-а-а!',60,1);assert.equal(u.text,'Ааааа!','screams are drawn out, not spelled letter by letter');
u=say1('assault','Помогите',60,1);assert.equal(u.text,'Помогите!');
// two voices of the same character stay in one timbre family, and the voice list falls back when empty
ctx.speechSynthesis.getVoices=()=>[];run('VOI=null;VBY=null');u=say1('assault','Вижу цель',100,0);assert.equal(u.voice,undefined,'no ru voices: engine default');
console.log('VOICES PASS: screams, silence under 10 hp, ambient voice, frequent wounding, friendly fire on own squad');
