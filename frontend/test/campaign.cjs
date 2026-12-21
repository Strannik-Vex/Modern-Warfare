const assert=require('node:assert/strict');
const C=require('../public/js/campaign-core.js');
const g=C.newGame();
assert.equal(g.team.length,4);assert.deepEqual(g.p.grenades,{flash:2,frag:2,gas:3});
assert.equal(g.p.inventory.famas.ammo,25);assert.equal(g.p.inventory.m9.ammo,15);
const f=C.field(g.p),cols=Math.ceil(C.W/32);
for(const a of [g.p,...g.team,...g.enemies,...g.civilians,C.evacuation]){
 assert.equal(C.blocked(a.x,a.y,11),false,'blocked spawn at '+a.x+','+a.y);
 assert.ok(f[Math.floor(a.y/32)*cols+Math.floor(a.x/32)]>=0,'unreachable '+a.x+','+a.y);
}
assert.ok(!C.clear({x:200,y:550},{x:200,y:650}),'wall must block line of sight');
g.p.x=200;g.p.y=578;for(let i=0;i<40;i++)C.step(g,.04,{dy:1});assert.ok(g.p.y<600,'walls prevent movement');
const a=C.newGame(),b=C.newGame();
C.dialogue(a,'briefing');assert.ok(C.choose(a,'rescue'));assert.equal(a.team[2].assignment,'rescue');
C.dialogue(b,'briefing');C.choose(b,'together');assert.equal(b.team[2].assignment,undefined);
C.dialogue(a,'witness');C.choose(a,'intel');assert.equal(a.intel,true);assert.equal(a.rescued,1);
C.dialogue(b,'witness');C.choose(b,'escort');assert.equal(b.intel,false);assert.equal(b.rescued,3);
assert.equal(C.choose(b,'unknown'),false);
C.select(a,'m9');a.p.inventory.m9.ammo=7;C.reload(a);for(let i=0;i<35;i++)C.step(a,.04);
assert.equal(a.p.inventory.m9.ammo,15);assert.equal(a.p.inventory.m9.reserve,37);
a.p.grenade='gas';C.grenade(a);assert.equal(a.p.grenades.gas,2);assert.equal(a.thrown[0].kind,'gas');
C.command(a,'hold');assert.equal(a.command,'hold');assert.ok(a.team.every(s=>Number.isFinite(s.holdX)));
const m=C.newGame();for(const e of m.enemies)C.damage(m,e,100);C.step(m,.04);assert.equal(m.stage,'exit');
m.p.x=1980;m.p.y=775;C.step(m,.04);assert.equal(m.stage,'sniper');assert.ok(m.team[0].wounded);assert.equal(m.dialogue,'sniper');C.choose(m,'medic');
assert.equal(m.team[2].assignment,'medic');C.interact(m);assert.ok(m.p.carrying);
const before=m.p.inventory.famas.ammo;C.step(m,.04,{dx:1,angle:0,fire:true});assert.equal(m.p.inventory.famas.ammo,before);assert.ok(Math.abs(m.p.a-Math.PI)<.01||Math.abs(m.p.a+Math.PI)<.01);
m.p.x=C.evacuation.x;m.p.y=C.evacuation.y;C.step(m,.04);assert.equal(m.won,true);
console.log('campaign: map, branches, equipment, wall collision, sniper, drag and extraction OK');
