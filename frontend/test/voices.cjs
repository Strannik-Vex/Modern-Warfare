// Wounded soldiers' lines are text bubbles only (no speech, no sound, no profanity; silent below 10 hp) and friendly fire against own squad.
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
assert.ok(screams>=20,'wounded soldiers cry out (text) often, got '+screams);assert.equal(spoken.length,0,'nothing is ever spoken aloud');
// 2) below 10 hp: silent, even when hit again
const before=spoken.length;
for(let i=0;i<60;i++){run("{A=[];const e=mkA('a',P.x+40,P.y,0,{});e.hp=9.5;e.st='w';e.vT=-99;e.say='';hurt(e,.1,'n');globalThis.E=e}");assert.equal(run('E.say'),'');}
run("{A=[];const w=mkA('a',P.x+40,P.y,0,{});w.hp=9;w.st='w';w.vT=-99;w.say='';say(w,'Привет');globalThis.WW=w}");assert.equal(run('WW.say'),'Привет');assert.equal(spoken.length,before,'still nothing spoken');
// 3) healthy character's ambient phrase is voiced; killed (not wounded) stays silent
run("{A=[];const v=mkA('a',P.x+40,P.y,0,{});v.hp=80;v.vT=-99;say(v,'Вижу цель');globalThis.V1=v}");assert.equal(run('V1.say'),'Вижу цель');assert.equal(spoken.length,0,'phrases are bubbles only');
// 4) wounded instead of killed is common
let down=0;for(let i=0;i<200;i++){run("{A=[];const e=mkA('a',P.x+40,P.y,0,{});e.hp=5;hurt(e,50,'n');globalThis.E=e}");if(run("E.st")==='w')down++}assert.ok(down>=130,'most lethal hits only wound allies: '+down);
// 5) player's own bullets now hit own squad
let hits=0;
for(let i=0;i<20;i++){run("{A=[];BL=[];act=[];const e=mkA('a',P.x+90,P.y,0,{});e.mode='hold';e.hp=100;globalThis.E=e;for(let k=0;k<4;k++)bullet(P.x,P.y,0,WPN.ar,'p',P);for(let k=0;k<12;k++)update(.02)}");if(run('E.hp')<100)hits++}
assert.ok(hits>=10,'player bullets hurt own squad: '+hits+'/20');
// 6) no speech/scream audio code at all and no profanity anywhere in the game text
for(const n of ['speak','screamSnd','breath','voices'])assert.equal(run(`typeof ${n}`),'undefined',n+' is gone');
const src=fs.readFileSync(path.join(__dirname,'../public/index.html'),'utf8'),bad=/(?<![а-яё])(?:хуй|хуя|хуе|пизд|бля(?:дь|ть|т|х)?(?![а-яё])|сук[аиуео](?![а-яё])|ёб|еб[аилну]|мраз|залуп|мудак|мудил|пидор|гондон)/i;
const m=src.match(bad);assert.ok(!m,'profanity found: '+(m&&m[0]));
let beeps=0;ctx.AC={};run("snd=(k)=>{if(k=='beep')globalThis.BEEP=(globalThis.BEEP||0)+1}");run("{A=[];const v=mkA('a',P.x+40,P.y,0,{});say(v,'Привет')}");assert.equal(run('globalThis.BEEP||0'),0,'speech makes no beep');
console.log('VOICES PASS: text-only lines, no speech or beeps, no profanity, silence under 10 hp, frequent wounding, friendly fire on own squad');
