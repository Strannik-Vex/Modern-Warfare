const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),path=require('path');
const noop=()=>{}; const grad={addColorStop:noop};
const gfx=new Proxy({createLinearGradient:()=>grad,createRadialGradient:()=>grad,createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),measureText:s=>({width:String(s).length*7})},{get:(t,p)=>p in t?t[p]:noop,set:(t,p,v)=>{t[p]=v;return true}});
function elem(tag='div'){return {tagName:tag,style:{},width:800,height:600,innerHTML:'',getContext:()=>gfx,getBoundingClientRect:()=>({left:0,top:0,width:800,height:600}),appendChild:noop,remove:noop,click:noop,setAttribute:noop,addEventListener:noop,captureStream:()=>({getTracks:()=>[{stop:noop}]})}}
const els={c:elem('canvas'),pn:elem(),mc:elem('canvas')}; let error,mono=0;
const ctx={devicePixelRatio:1,document:{querySelector:()=>els.c,getElementById:id=>els[id]||(els[id]=elem()),createElement:elem,body:elem(),head:elem()},innerWidth:800,innerHeight:600,localStorage:{},performance:{now:()=>mono},requestAnimationFrame:noop,setTimeout:()=>1,clearTimeout:noop,addEventListener:noop,removeEventListener:noop,alert:e=>{error=e},console,Blob,URL:{createObjectURL:()=> 'blob:test',revokeObjectURL:noop},MediaRecorder:class {static isTypeSupported(){return true} constructor(){this.state='inactive';this.mimeType='video/webm'} start(){this.state='recording'} stop(){this.state='inactive';this.ondataavailable?.({data:new Blob(['test'])});this.onstop?.()}}};ctx.window=ctx;ctx.globalThis=ctx;vm.createContext(ctx);
const code=fs.readFileSync(path.join(__dirname,'../public/index.html'),'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
vm.runInContext(code,ctx,{timeout:15000});const run=(x)=>vm.runInContext(x,ctx,{timeout:15000});
for(const name of ['rural','damage','gas','world'])run(fs.readFileSync(path.join(__dirname,'../public/js/'+name+'.js'),'utf8'));
run("newGame('scout');closeP();const sites=[...Rural.layout().values()], market=sites[0], home=sites[1], objects=s=>chunk(s.x>>9,s.y>>9).o, fixture=(s,k)=>objects(s).find(o=>o.kind===k);function go(s,dx,dy){P.x=s.x+dx;P.y=s.y+dy;P.inb=inbld(P);if(blocked(P.x,P.y,9))throw Error('blocked approach '+dx+','+dy);Rural.hint()}");
assert.ok(run('sites.length')>90);
assert.ok(run('sites.every(s=>objects(s).some(o=>o.id===s.id)&&A.filter(e=>e.house===s.id).length===(s.shop?6:4))'));
assert.ok(run('sites.slice(1).every(s=>A.some(e=>e.house===s.id&&e.k==="child"))'));
assert.ok(run('sites.every(s=>!blocked(s.x,s.y+s.bottom,9))'));
assert.ok(run('A.filter(e=>e.house).every(e=>!blocked(e.x,e.y,9))'));
assert.equal(run('new Set(sites.slice(1).map(s=>s.style)).size'),5);
assert.ok(run('new Set(sites.slice(1).map(s=>s.w+"x"+s.h)).size')>=10);
assert.ok(run('!Rural.inside(market,market.x+60,market.y+134)&&Rural.inside(market,market.x-110,market.y+134)'));
assert.ok(run('sites.every(s=>s.walls.every(w=>blocked(s.x+w.x,s.y+w.y,1)))'));
assert.ok(run('sites.every(s=>objects(s).filter(o=>o.home===s.id).every(o=>Rural.inside(s,o.x,o.y)&&!Rural.wall(s,o.x,o.y,5)))'));
run('mapP()');
// Click the far end of the label, the centre and the building symbol on the scaled map.
for(const [x,y] of [[322,712],[366,714],[366,687]]){
 run('mapClick({preventDefault(){},button:0,clientX:'+x+'*800/768,clientY:'+y+'*600/768})');
 assert.ok(run('WPT.x===market.x&&WPT.y===market.y&&!blocked(WPT.x,WPT.y,9)'));
}
assert.ok(run('Rural.waypoint(.2,.4)===null'));
run('closeP();go(market,-60,-23);interact()');
assert.equal(run('pan'),'rural');assert.match(els.pn.innerHTML,/Яблоко/);
run("Rural.act('plus','rice');Rural.act('plus','apple');Rural.act('pay','')");
assert.equal(run('P.money'),500);assert.equal(run('P.food.rice'),undefined);
run("closeP();go(market,97,15);interact();P.money=1;Rural.act('pay','')");
assert.equal(run('P.cart.apple'),1);assert.equal(run('P.money'),1);
run("P.money=500;Rural.act('pay','');Rural.act('pay','');closeP()");
assert.equal(run('P.money'),472);assert.equal(run('P.food.rice'),1);
run("go(home,-24,-21);interact();Rural.act('water','');closeP();go(home,-78,-22);interact();Rural.act('cook','rice');closeP()");
assert.equal(run('P.food.porridge'),1);assert.equal(run('P.water'),1);
run("go(home,33,-16);interact();Rural.act('store','porridge');closeP();go(home,48,30)");
assert.equal(run('Rural.target()'),undefined);
run("const bed=fixture(home,'bed');Dmg.wall(bed,{d:25});save();load()");
assert.ifError(error);assert.equal(run("fixture(home,'bed').hp"),75);
run("go(home,33,-16);interact();Rural.act('take','porridge');closeP();P.hp=60;inv();Rural.act('eat','porridge');closeP()");
assert.equal(run('P.hp'),72);
run("const block=fixture(home,'bed'); Dmg.blast(block.x,block.y,20,120)");
assert.equal(run("block.hp"),0);assert.ok(!run('blocked(block.x,block.y,9)'));
run("save();load();go(home,48,30);update(.02);render(.02)");
assert.ifError(error);assert.equal(run("fixture(home,'bed').hp"),0);
console.log('RURAL PASS:',run('sites.length-1'),'homes, families, checkout, cooking, storage, inert bed, destruction, save/load');
