/* Mission rules, independent of the sandbox and browser. */
(function(root,factory){const m=factory();if(typeof module==='object'&&module.exports)module.exports=m;else root.MWFCampaignCore=m})(typeof globalThis!=='undefined'?globalThis:this,()=>{
'use strict';
const W=2700,H=1900,STEP=32,TAU=Math.PI*2;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const rect=(x,y,w,h,kind='wall')=>({x,y,w,h,kind});
const inside=(x,y,r,p=0)=>x>=r.x-p&&x<=r.x+r.w+p&&y>=r.y-p&&y<=r.y+r.h+p;
// Entirely fictional terminal layout, not a real airport floor plan.
const walls=[
 rect(140,200,1760,22),rect(140,200,22,1100),rect(140,1278,180,22),rect(455,1278,1445,22),
 rect(1878,200,22,490),rect(1878,855,22,445),
 rect(600,222,20,220),rect(600,565,20,235),rect(600,930,20,348),
 rect(1180,222,20,150),rect(1180,500,20,295),rect(1180,930,20,348),
 rect(162,600,275,20),rect(565,600,35,20),
 rect(620,600,270,20),rect(1020,600,160,20),
 rect(1200,600,255,20),rect(1590,600,288,20),
 rect(162,1000,175,20),rect(463,1000,137,20),
 rect(620,1000,225,20),rect(975,1000,205,20),
 rect(1200,1030,225,20),rect(1555,1030,323,20)
];
const props=[
 rect(225,320,255,48,'counter'),rect(255,440,175,40,'seats'),
 rect(735,300,185,50,'counter'),rect(735,420,290,35,'seats'),
 rect(1320,320,330,48,'counter'),rect(1520,440,220,35,'seats'),
 rect(238,730,135,50,'baggage'),rect(360,850,150,40,'seats'),
 rect(740,750,285,42,'seats'),rect(790,875,190,36,'seats'),
 rect(1350,710,145,40,'counter'),rect(1620,905,130,45,'baggage'),
 rect(700,1100,150,42,'baggage'),rect(1320,1130,160,42,'seats'),
 rect(2050,740,100,92,'cover'),rect(2200,980,105,95,'cover'),rect(2350,1240,110,100,'cover'),
 rect(2510,1440,100,100,'cover'),rect(2010,1235,120,70,'cargo'),rect(2245,1410,90,110,'cargo')
];
const solids=[...walls,...props],cover=props.filter(r=>r.kind==='cover'||r.kind==='cargo');
const rooms=[
 {n:'ЗАЛ ВЫЛЕТА',x:170,y:222,w:425,h:374},{n:'РЕГИСТРАЦИЯ',x:620,y:222,w:555,h:374},{n:'ЗАЛ ОЖИДАНИЯ',x:1200,y:222,w:675,h:374},
 {n:'БАГАЖ',x:170,y:625,w:425,h:372},{n:'ГЛАВНЫЙ ХОЛЛ',x:620,y:625,w:555,h:372},{n:'ВЫХОДЫ К ГЕЙТАМ',x:1200,y:625,w:675,h:400},
 {n:'ВХОД',x:170,y:1025,w:425,h:250},{n:'СЛУЖЕБНАЯ ЗОНА',x:620,y:1025,w:555,h:250},{n:'ПРИЛЁТ',x:1200,y:1055,w:675,h:220}
];
const mission={id:'terminal-01',title:'Тёмный терминал',location:'Париж · вымышленный аэропорт',next:null};
const missions=[mission];
const weapons={famas:{name:'FAMAS',mag:25,rate:.115,damage:32,range:610},m9:{name:'M9',mag:15,rate:.27,damage:26,range:390},rifle:{name:'Автомат',rate:.7,damage:7,range:480},shotgun:{name:'Дробовик',rate:1.45,damage:13,range:260},pistol:{name:'Пистолет',rate:1.1,damage:5,range:365}};
function blocked(x,y,r=10){return x<r||x>W-r||y<r||y>H-r||solids.some(a=>inside(x,y,a,r))}
function clear(a,b){const d=dist(a,b),steps=Math.ceil(d/12);for(let i=1;i<steps;i++)if(blocked(a.x+(b.x-a.x)*i/steps,a.y+(b.y-a.y)*i/steps,1))return false;return true}
function move(a,dx,dy){if(!blocked(a.x+dx,a.y,11))a.x+=dx;if(!blocked(a.x,a.y+dy,11))a.y+=dy}
const cols=Math.ceil(W/STEP),rows=Math.ceil(H/STEP),valid=new Uint8Array(cols*rows);
for(let y=0;y<rows;y++)for(let x=0;x<cols;x++)valid[y*cols+x]=!blocked((x+.5)*STEP,(y+.5)*STEP,12);
const cell=a=>clamp(Math.floor(a.y/STEP),0,rows-1)*cols+clamp(Math.floor(a.x/STEP),0,cols-1);
function field(target){const d=new Int16Array(valid.length);d.fill(-1);let start=cell(target);if(!valid[start]){let best=Infinity;for(let i=0;i<valid.length;i++)if(valid[i]){const x=(i%cols+.5)*STEP,y=(Math.floor(i/cols)+.5)*STEP,l=Math.hypot(x-target.x,y-target.y);if(l<best){best=l;start=i}}}const q=[start];d[start]=0;for(let i=0;i<q.length;i++){const p=q[i];for(const n of [p%cols?p-1:-1,p%cols<cols-1?p+1:-1,p-cols,p+cols])if(n>=0&&n<valid.length&&valid[n]&&d[n]<0){d[n]=d[p]+1;q.push(n)}}return d}
function walk(a,target,speed,dt,f){const d=dist(a,target);if(d<7)return;let tx=target.x,ty=target.y;if(!clear(a,target)&&f){const p=cell(a);let best=p;for(const n of [p%cols?p-1:-1,p%cols<cols-1?p+1:-1,p-cols,p+cols])if(n>=0&&n<f.length&&f[n]>=0&&(f[best]<0||f[n]<f[best]))best=n;if(best!==p){tx=(best%cols+.5)*STEP;ty=(Math.floor(best/cols)+.5)*STEP}else return}
 const l=Math.hypot(tx-a.x,ty-a.y)||1,k=Math.min(l,speed*dt)/l;move(a,(tx-a.x)*k,(ty-a.y)*k)}
function actor(name,x,y,kind,weapon){return{name,x,y,homeX:x,homeY:y,kind,weapon,a:0,hp:100,alive:true,stun:0,fire:1,alert:false}}
function newGame(){const p=actor('Фантом',385,1380,'player','famas');Object.assign(p,{inventory:{famas:{ammo:25,reserve:100},m9:{ammo:15,reserve:45}},grenades:{flash:2,frag:2,gas:3},grenade:'flash',light:true,carrying:false,reload:0,fire:0});
 const team=[actor('Капитан Моро',335,1405,'ally','famas'),actor('Лоран',432,1405,'ally','famas'),actor('Жюль',350,1460,'ally','famas'),actor('Реми',421,1460,'ally','famas')];
 const enemies=[actor('?',355,530,'armed','pistol'),actor('?',960,365,'armed','rifle'),actor('?',1610,525,'armed','shotgun'),actor('?',1050,825,'armed','rifle'),actor('?',1635,815,'armed','pistol'),actor('?',490,920,'disguise','pistol'),actor('?',1315,495,'disguise','pistol'),actor('?',1775,1145,'danger','pistol')];enemies[5].clue='blood';enemies[6].clue='holster';enemies[7].clue='vest';
 const civilians=[['Мари',390,1100],['Анна',245,1155],['Луи',525,1145],['Софи',310,520],['Этьен',1040,540],['Клер',1300,870],['Пьер',1760,1180],['Леа',1480,530],['Николя',960,1180],['Нина',1010,960]].map(([n,x,y])=>actor(n,x,y,'civilian',null));
 return {p,team,enemies,civilians,stage:'terminal',command:'follow',time:0,events:[],bullets:[],effects:[],thrown:[],gas:[],trust:0,rescued:0,losses:0,neutralized:0,choices:{},witness:false,intel:false,dialogue:null,finished:false,won:false,checkpoint:0,exposure:0,field:null,fieldT:0,sniperT:0,objective:'Войдите в терминал. Найдите Мари у входа.'}}
function emit(g,type,data={}){g.events.push({type,...data})}
function dialogue(g,id){if(g.dialogue||g.choices[id])return;g.dialogue=id;emit(g,'dialogue',{id})}
const dialogues={
 briefing:{who:'Капитан Моро',line:'Фантом, терминал обесточен. Там люди. Как начинаем?',options:[
 {label:'Сначала гражданские. Пусть Жюль займётся эвакуацией.',value:'rescue'},
 {label:'Держимся вместе. Проверяем зал за залом.',value:'together'}]},
 witness:{who:'Мари · сотрудница аэропорта',line:'Мы спрятались, когда погас свет. В холле остались люди. Я заметила незнакомца среди пассажиров.',options:[
 {label:'Расскажите, что заметили. Мы проверим.',value:'intel'},
 {label:'Идите к выходу. Я выведу остальных.',value:'escort'}]},
 sniper:{who:'Лоран',line:'Моро ранен! Фантом, забирай его. Что делаем?',options:[
 {label:'Лоран, оставайся рядом. Жюль, встреть медиков.',value:'medic'},
 {label:'Всем держаться со мной, не разбегаться.',value:'team'}]}
};
function choose(g,value){const id=g.dialogue;if(!id||!dialogues[id].options.some(o=>o.value===value))return false;g.choices[id]=value;g.dialogue=null;
 if(id==='briefing'){g.trust++;g.objective='Войдите в терминал. Найдите Мари.';if(value==='rescue')g.team[2].assignment='rescue'}
 if(id==='witness'){g.witness=true;g.rescued++;g.civilians[0].safe=true;g.trust++;if(value==='intel'){g.intel=true;g.objective='Проверьте залы и осторожно распознайте угрозы.';emit(g,'message',{text:'Мари передала описание. На схеме отмечены подозрительные зоны.'})}else{for(const a of g.civilians.slice(1,3))if(a.alive&&!a.safe){a.safe=true;g.rescued++}g.objective='Остальные гражданские под защитой. Зачистите терминал.'}}
 if(id==='sniper'){g.trust++;g.command='follow';if(value==='medic'){g.team[2].assignment='medic';g.sniperGrace=3;g.objective='Подберите Моро (E). Медики ждут у восточного перрона.'}else g.objective='Подберите Моро (E), двигайтесь между отмеченными укрытиями.'}return true}
function command(g,cmd){if(!['follow','hold','protect'].includes(cmd)||g.finished)return;g.command=cmd;if(cmd==='hold')for(const a of g.team){a.holdX=a.x;a.holdY=a.y}emit(g,'message',{text:({follow:'Отряд: за мной!',hold:'Отряд: держать позицию!',protect:'Отряд: прикрывать гражданских!'})[cmd]})}
function interact(g){if(g.finished||g.dialogue)return;const p=g.p;if(g.stage==='sniper'&&!p.carrying&&dist(p,g.team[0])<65){p.carrying=true;p.reload=0;g.objective='Доставьте капитана к медикам. Используйте отмеченные укрытия.';emit(g,'message',{text:'Моро: «Держусь, Фантом…»'});return}
 if(g.stage!=='terminal')return;
 const q=g.civilians.find(a=>a.alive&&!a.safe&&dist(p,a)<60&&clear(p,a));if(q){if(q===g.civilians[0]&&!g.witness){dialogue(g,'witness');return}q.safe=true;g.rescued++;emit(g,'message',{text:q.name+': «Спасибо!»'});return}
 const e=g.enemies.find(a=>a.alive&&a.kind==='disguise'&&!a.alert&&dist(p,a)<90&&clear(p,a));if(e){e.alert=true;emit(g,'message',{text:'Обнаружена угроза.'});return}emit(g,'message',{text:'Рядом нет доступного действия.'})}
function select(g,w){if(g.p.carrying||!g.p.inventory[w])return;g.p.weapon=w;g.p.reload=0}
function reload(g){const p=g.p,i=p.inventory[p.weapon];if(!p.carrying&&!p.reload&&i.ammo<weapons[p.weapon].mag&&i.reserve){p.reload=1.25;emit(g,'sound',{name:'reload'})}}
function grenade(g){const p=g.p,k=p.grenade;if(p.carrying||!p.grenades[k])return;p.grenades[k]--;g.thrown.push({x:p.x,y:p.y,vx:Math.cos(p.a)*220,vy:Math.sin(p.a)*220,t:.65,kind:k});emit(g,'sound',{name:'throw'})}
function damage(g,a,amount){if(!a.alive||a.wounded)return;a.hp=Math.max(0,a.hp-amount);if(a.hp>0)return;a.alive=false;if(a.kind==='civilian'){g.losses++;g.trust--;emit(g,'message',{text:'Пострадал гражданский. Операция продолжается.'})}else if(g.enemies.includes(a)){g.neutralized++;if(a.kind==='danger')emit(g,'message',{text:'Опасная угроза обезврежена.'})}else if(a.kind==='player')finish(g,false)}
function fire(g,a,angle,side){const w=weapons[a.weapon];g.bullets.push({x:a.x+Math.cos(angle)*14,y:a.y+Math.sin(angle)*14,a:angle,speed:850,range:w.range,damage:w.damage,side,from:a});emit(g,'sound',{name:a.weapon==='m9'||a.weapon==='pistol'?'pistol':'shot',quiet:side!=='player'})}
function finish(g,ok){if(g.finished)return;g.finished=true;g.won=ok;g.stage=ok?'complete':'failed';emit(g,'end',{ok})}
const evacuation={x:2570,y:1620};
function step(g,dt,input={}){if(g.finished||g.dialogue)return;dt=Math.min(.045,Math.max(0,dt));g.time+=dt;const p=g.p;const dx=input.dx||0,dy=input.dy||0;if(p.carrying){if(Math.hypot(dx,dy)>.01)p.a=Math.atan2(-dy,-dx)}else if(Number.isFinite(input.angle))p.a=input.angle;
 const m=Math.max(1,Math.hypot(dx,dy)),speed=p.carrying?102:185;move(p,dx/m*speed*dt,dy/m*speed*dt);
 p.fire=Math.max(0,p.fire-dt);if(p.reload){p.reload=Math.max(0,p.reload-dt);if(!p.reload){const i=p.inventory[p.weapon],n=Math.min(weapons[p.weapon].mag-i.ammo,i.reserve);i.ammo+=n;i.reserve-=n}}
 if(input.fire&&!p.carrying&&!p.reload&&!p.fire){const i=p.inventory[p.weapon];if(i.ammo){i.ammo--;p.fire=weapons[p.weapon].rate;fire(g,p,p.a,'player')}else reload(g)}
 if((g.fieldT-=dt)<=0){g.fieldT=.55;g.field=field(p)}
 for(const [j,a] of g.team.entries()){if(!a.alive||a.wounded){if(a.wounded&&p.carrying){a.x=p.x+Math.cos(p.a)*24;a.y=p.y+Math.sin(p.a)*24;a.a=p.a}continue}
  let target={x:p.x+Math.cos(j*TAU/4+1)*48,y:p.y+Math.sin(j*TAU/4+1)*48};if(g.command==='hold')target={x:a.holdX??a.x,y:a.holdY??a.y};
  if(a.assignment==='medic'&&g.stage==='sniper')target=evacuation;
  if((a.assignment==='rescue'||g.command==='protect')&&g.stage==='terminal'){const q=g.civilians.find(q=>q.alive&&!q.safe&&q!==g.civilians[0]&&dist(p,q)<240&&clear(a,q));if(q){target=q;if(dist(a,q)<34){q.safe=true;g.rescued++}}}
  if(dist(a,target)>27){a.a=Math.atan2(target.y-a.y,target.x-a.x);walk(a,target,145,dt,g.field)}
  a.fire-=dt;if(a.fire<=0){const e=g.enemies.find(e=>e.alive&&(e.kind!=='disguise'||e.alert)&&dist(a,e)<345&&clear(a,e));if(e){a.a=Math.atan2(e.y-a.y,e.x-a.x);a.fire=.85;damage(g,e,12);emit(g,'sound',{name:'shot',quiet:true})}}
 }
 for(const e of g.enemies){if(!e.alive)continue;e.stun=Math.max(0,e.stun-dt);if(e.stun)continue;const d=dist(e,p),vis=d<410&&clear(e,p);
 if(e.kind==='disguise'&&!e.alert){if(d<70&&vis){e.alert=true;emit(g,'message',{text:'Подозреваемый достал оружие!'})}else continue}
 if(e.kind==='danger'){if(vis&&d<125){e.dangerT=(e.dangerT||0)+dt;if(e.dangerT>.85){e.alive=false;g.neutralized++;damage(g,p,dist(e,p)<105?36:12);g.effects.push({x:e.x,y:e.y,kind:'blast',t:.5});emit(g,'sound',{name:'boom'})}}else e.dangerT=0;continue}
 if(vis){e.alert=true;e.a=Math.atan2(p.y-e.y,p.x-e.x);e.fire-=dt;if(e.fire<=0&&d<weapons[e.weapon].range){e.fire=weapons[e.weapon].rate+.6;fire(g,e,e.a+(Math.random()-.5)*.22,'enemy')}if(d>200)walk(e,p,38,dt,g.field)}}
 for(const b of g.bullets){if(b.range<=0)continue;let left=Math.min(b.range,b.speed*dt);while(left>0&&b.range>0){const n=Math.min(8,left);left-=n;b.x+=Math.cos(b.a)*n;b.y+=Math.sin(b.a)*n;b.range-=n;if(blocked(b.x,b.y,1)){b.range=0;break}const targets=b.side==='enemy'?[p,...g.team]:[...g.enemies,...g.civilians];const a=targets.find(a=>a.alive&&!a.safe&&!a.wounded&&a!==b.from&&dist(a,b)<12);if(a){if(a.kind==='disguise')a.alert=true;damage(g,a,b.damage);b.range=0}}}
 g.bullets=g.bullets.filter(b=>b.range>0).slice(-100);
 for(const q of g.thrown){q.t-=dt;if(q.t>0){const x=q.x+q.vx*dt,y=q.y+q.vy*dt;if(blocked(x,y,3)){q.vx=0;q.vy=0}else{q.x=x;q.y=y}}else if(!q.done){q.done=true;g.effects.push({x:q.x,y:q.y,kind:q.kind,t:q.kind==='gas'?5:.55});if(q.kind==='gas')g.gas.push({x:q.x,y:q.y,t:5});else for(const a of g.enemies)if(a.alive&&dist(a,q)<(q.kind==='flash'?170:105)&&clear(a,q)){if(q.kind==='flash')a.stun=5;else damage(g,a,85)}if(q.kind==='frag')for(const a of g.civilians)if(!a.safe&&a.alive&&dist(a,q)<105&&clear(a,q))damage(g,a,70);emit(g,'sound',{name:q.kind==='frag'?'boom':q.kind})}}
 g.thrown=g.thrown.filter(q=>!q.done);for(const q of g.gas){q.t-=dt;for(const a of g.enemies)if(a.alive&&dist(a,q)<130&&clear(a,q))a.stun=Math.max(a.stun,1.2)}g.gas=g.gas.filter(q=>q.t>0);for(const e of g.effects)e.t-=dt;g.effects=g.effects.filter(e=>e.t>0).slice(-24);
 if(g.stage==='terminal'&&g.enemies.every(e=>!e.alive)){g.stage='exit';g.objective='Угрозы нейтрализованы. Выведите отряд на восточный перрон.';emit(g,'message',{text:'Моро: «Терминал чист. К выходу!»'})}
 if(g.stage==='exit'&&p.x>1945&&p.y>690&&p.y<930){g.stage='sniper';const a=g.team[0];Object.assign(a,{alive:true,wounded:true,hp:30,x:p.x-30,y:p.y+24});g.sniperGrace=2;g.objective='Моро ранен! Подберите его (E).';emit(g,'sound',{name:'impact'});dialogue(g,'sniper')}
 if(g.stage==='sniper'){g.sniperGrace=Math.max(0,(g.sniperGrace||0)-dt);const nearCover=cover.some(r=>inside(p.x,p.y,r,44));if(nearCover){g.exposure=Math.max(0,g.exposure-dt*2);if(p.carrying){const reached=cover.findIndex(r=>inside(p.x,p.y,r,44));if(reached>=0)g.checkpoint=Math.max(g.checkpoint,reached+1)}}else if(!g.sniperGrace){g.exposure+=dt;if(g.exposure>2.2){g.exposure=0;damage(g,p,9);emit(g,'sound',{name:'impact'});emit(g,'message',{text:'Под огнём! Двигайтесь к отмеченному укрытию.'})}}
 if(p.carrying&&dist(p,evacuation)<75){g.p.carrying=false;g.team[0].x=evacuation.x;g.team[0].y=evacuation.y;finish(g,true)}}
}
return {W,H,rooms,walls,props,solids,cover,missions,weapons,dialogues,evacuation,dist,inside,blocked,clear,field,newGame,step,dialogue,choose,command,interact,select,reload,grenade,damage,finish};
});
