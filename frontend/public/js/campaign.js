/* Campaign mission 01: GIGN — Dark Terminal. Isolated from sandbox mode. */
(()=>{'use strict';
const C={on:false,phase:'off',scene:0,t:0,w:null,keys:{},aim:{x:0,y:0},cd:0,ammo:15,reserve:90,reload:0,frag:2,gas:3,flash:true,msg:'',msgT:0,shots:[],smoke:[],branch:{trust:0,civilians:0},cam:{x:0,y:0}};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const scenes=[
 ['01 / CHARLES DE GAULLE','Париж. Международный аэропорт. Обычный день.','airport'],
 ['02 / SECURITY','Комната охраны. Люди в масках входят внутрь.','security'],
 ['03 / CAMERA 04','Один из нападавших подходит к терминалу видеонаблюдения.','camera'],
 ['04 / SIGNAL LOST','Изображение рассыпается помехами. Камера отключена.','static'],
 ['05 / GIGN HQ','Запись заканчивается. В комнате становится тихо.','brief'],
 ['06 / MOBILISATION','Группа быстрого реагирования получает приказ.','hangar'],
 ['07 / INSERTION','Вертолёт поднимает пыль над бетонной площадкой.','heli'],
 ['08 / FRANCE','Оперативная карта. Франция.','france'],
 ['09 / PARIS','Масштаб приближается к Парижу.','paris'],
 ['10 / TERMINAL','Аэропорт. Камера проходит сквозь темноту.','arrival']
];
const say=s=>{C.msg=s;C.msgT=4};
function start(){C.on=true;C.phase='cinema';C.scene=0;C.t=0;C.branch={trust:0,civilians:0};C.shots=[];C.smoke=[];if(typeof P!=='undefined')P=null;st='play';pan=null;}
function world(){
 const walls=[],wall=(x,y,w,h)=>walls.push({x,y,w,h});
 wall(120,120,2260,34);wall(120,120,34,1410);wall(2346,120,34,1410);wall(120,1496,2260,34);
 [[154,420,680,24],[960,420,620,24],[1730,420,616,24],[154,900,500,24],[780,900,760,24],[1670,900,676,24],[520,144,24,276],[1110,144,24,276],[1800,144,24,276],[360,920,24,576],[1310,924,24,572],[2020,924,24,572],[1840,170,480,22],[1840,170,22,230],[1840,378,480,22],[1900,460,380,20],[1900,460,20,330],[2260,460,20,330],[1900,770,380,20]].forEach(a=>wall(...a));
 return {W:2500,H:1650,walls,p:{x:270,y:760,a:0,hp:100,carry:false},squad:[{x:210,y:810,hp:100,name:'Лоран'},{x:210,y:850,hp:100,name:'Моро'},{x:210,y:890,hp:100,name:'Дюран'},{x:210,y:930,hp:100,name:'Беккер'}],
 enemies:[{x:710,y:300,k:'rifle'},{x:1120,y:650,k:'shotgun'},{x:1450,y:270,k:'pistol'},{x:2040,y:560,k:'bomber'},{x:2140,y:1120,k:'fake'},{x:840,y:1160,k:'rifle'},{x:1640,y:720,k:'fake'},{x:2020,y:270,k:'rifle'}].map(e=>({...e,hp:100,alive:true,alert:false})),
 civ:[{x:430,y:300},{x:570,y:720},{x:900,y:330},{x:1200,y:1110},{x:1560,y:1160},{x:1830,y:720},{x:2140,y:1320},{x:720,y:1320}],phase:'clear',time:0,shotAt:0};
}
function gameplay(){C.phase='game';C.w=world();C.ammo=15;C.reserve=90;C.frag=2;C.gas=3;C.flash=true;say('GIGN / ГРУППА 5. ФАНТОМ, ВЫ ВЕДЁТЕ. ЗАЧИСТИТЬ ТЕРМИНАЛ.');}
function dialog(title,body,opts,cb){pan='campaign-dialog';let el=document.getElementById('mw-campaign-dialog');if(!el){el=document.createElement('div');el.id='mw-campaign-dialog';document.body.appendChild(el)}
 el.innerHTML='<b>'+title+'</b><p>'+body+'</p>'+opts.map((s,i)=>'<button data-i="'+i+'">'+s+'</button>').join('');
 el.querySelectorAll('button').forEach(b=>b.onclick=()=>{const i=+b.dataset.i;el.remove();pan=null;cb(i)});}
function interact(){const w=C.w,p=w.p,cap=w.squad[0];
 if(w.phase==='sniper'&&!p.carry&&dist(p,cap)<95){p.carry=true;say('Капитан на плече. Двигайтесь от укрытия к укрытию!');return}
 const suspect=w.enemies.find(e=>e.alive&&e.k==='fake'&&dist(p,e)<100);
 if(suspect){dialog('ПОДОЗРИТЕЛЬНЫЙ','На рукаве едва заметна кровь. Из-под куртки виден край кобуры.', ['«Руки на виду! На колени!»','Ворон, прикрой. Проверю его руки.','Огонь!'],i=>{if(i===2){suspect.alive=false;C.branch.trust-=2;say('Подозреваемый нейтрализован. Гражданские в панике.')}else{suspect.surrender=true;C.branch.trust+=i===0?2:1;say('Подозреваемый бросает оружие. Ворон: «Чисто, Фантом».')}});return}
 const civ=w.civ.find(c=>dist(p,c)<85);if(civ){dialog('ГРАЖДАНСКИЙ','«Пожалуйста, там люди с оружием… Я видела, как они увели мужчину за стойки».',['«Оставайтесь здесь. Помощь уже идёт».','«Покажите безопасный выход и укройтесь».'],i=>{C.branch.civilians++;C.branch.trust++;say(i?'Гражданская показывает безопасный путь.':'Гражданская: Спасибо…')});return}
 if(!w.dialogue){w.dialogue=true;dialog('КАПИТАН ЛОРАН','Фантом, в терминале гражданские. Какой приоритет?', ['«Гражданские прежде всего. Двигаемся медленно».','«Быстро к центру. Не дадим им перегруппироваться».','«Сокол, держи группу вместе. Никто не действует один».'],i=>{C.branch.trust+=i===2?2:i===0?1:0;say('Лоран: Принято, Фантом. Группа, за мной.');});return}
 say('Фантом: Принято.');
}
function shoot(){if(C.phase!=='game'||C.cd>0||C.reload>0)return;if(C.ammo<=0){say('Пусто. R — перезарядка.');return}C.ammo--;C.cd=.22;const p=C.w.p,a=p.a;
 const hit=C.w.enemies.filter(e=>e.alive&&!e.surrender&&dist(p,e)<650&&Math.abs(Math.atan2(Math.sin(Math.atan2(e.y-p.y,e.x-p.x)-a),Math.cos(Math.atan2(e.y-p.y,e.x-p.x)-a)))<.15).sort((a,b)=>dist(p,a)-dist(p,b))[0];
 C.shots.push({x:p.x,y:p.y,x2:p.x+Math.cos(a)*650,y2:p.y+Math.sin(a)*650,t:.1});if(hit){hit.hp-=C.weapon==='M9'?50:90;if(hit.hp<=0){hit.alive=false;say(hit.k==='bomber'?'Смертник нейтрализован.':'Цель нейтрализована.')}else say('Попадание. Цель ранена.');}else say('Выстрел.');}
function grenade(gas){const n=gas?C.gas:C.frag;if(!n)return;if(gas)C.gas--;else C.frag--;const p=C.w.p,x=p.x+Math.cos(p.a)*190,y=p.y+Math.sin(p.a)*190;C.smoke.push({x,y,r:0,t:gas?7:1.5,gas});if(!gas)for(const e of C.w.enemies)if(e.alive&&dist(e,{x,y})<140){e.alive=false;}say(gas?'Слёзоточивый газ!':'Осколочная граната!');}
function update(dt){if(!C.on)return;if(C.phase==='cinema'){C.t+=dt;if(C.t>4.4){C.scene++;C.t=0;if(C.scene>=scenes.length)gameplay()}return}if(C.phase!=='game')return;
 const w=C.w,p=w.p;w.time+=dt;C.cd=Math.max(0,C.cd-dt);C.msgT=Math.max(0,C.msgT-dt);C.shots=C.shots.filter(s=>(s.t-=dt)>0);C.smoke=C.smoke.filter(s=>(s.t-=dt)>0);C.smoke.forEach(s=>s.r=Math.min(220,s.r+dt*100));
 if(C.reload>0){C.reload-=dt;if(C.reload<=0){let n=Math.min(15-C.ammo,C.reserve);C.ammo+=n;C.reserve-=n}}
 let dx=(C.keys.KeyD?1:0)-(C.keys.KeyA?1:0),dy=(C.keys.KeyS?1:0)-(C.keys.KeyW?1:0),len=Math.hypot(dx,dy)||1,spd=p.carry?82:(C.keys.ShiftLeft?250:180);dx=dx/len*spd*dt;dy=dy/len*spd*dt;
 const coll=(x,y)=>w.walls.some(a=>x+12>a.x&&x-12<a.x+a.w&&y+12>a.y&&y-12<a.y+a.h);if(!coll(p.x+dx,p.y))p.x+=dx;if(!coll(p.x,p.y+dy))p.y+=dy;
 p.a=Math.atan2(C.aim.y-p.y,C.aim.x-p.x);
 if(p.carry){w.squad[0].x=p.x-Math.cos(p.a)*34;w.squad[0].y=p.y-Math.sin(p.a)*34}
 else w.squad.forEach((s,i)=>{let tx=p.x-Math.cos(p.a)*(65+i*22),ty=p.y-Math.sin(p.a)*(65+i*22),d=dist(s,{x:tx,y:ty});if(d>42){s.x+=(tx-s.x)/d*80*dt;s.y+=(ty-s.y)/d*80*dt}});
 for(const e of w.enemies){if(!e.alive||e.surrender)continue;let d=dist(e,p);if(d<450)e.alert=true;if(e.alert&&d<500&&w.time-(e.last||0)>3){e.last=w.time;if(Math.random()<.2){p.hp-=8;say('По вам ведут огонь!')}}}
 if(w.enemies.every(e=>!e.alive||e.surrender)&&w.phase==='clear'){w.phase='exit';say('Терминал зачищен. Выходите на перрон.')}
 if(w.phase==='exit'&&p.x>2190&&p.y>1250){w.phase='sniper';w.squad[0].hp=20;w.squad[0].x=p.x-45;w.squad[0].y=p.y;say('СНАЙПЕР! КАПИТАН РАНЕН! К УКРЫТИЮ!')}
 if(w.phase==='sniper'){if(w.time>w.shotAt){w.shotAt=w.time+3.1;C.shots.push({x:2390,y:1130,x2:p.x,y2:p.y,t:.2,sniper:true});if(dist(p,{x:1870,y:1330})>130){p.hp-=p.carry?9:16;say('Снайпер! Меняйте укрытие!')}}if(p.carry&&p.x>2160&&p.y>1370){w.phase='extract';say('ПОЛИЦИЯ И МЕДИКИ! ДОЙТИ ДО КОРДОНА!')}}
 if(w.phase==='extract'&&p.x>2280&&p.y>1390){C.phase='end';say('Операция завершена. Капитан передан медикам.')}
 if(p.hp<=0){C.phase='failed'}
}
function rect(x,y,w,h,c,stroke){g.fillStyle=c;g.fillRect(x,y,w,h);if(stroke){g.strokeStyle=stroke;g.lineWidth=2;g.strokeRect(x,y,w,h)}}
function label(s,x,y,size=14,c='#eee',align='left'){g.font='bold '+size+'px Consolas,monospace';g.textAlign=align;g.fillStyle=c;g.fillText(s,x,y)}
function person(x,y,c,enemy=false){g.fillStyle=c;g.beginPath();g.ellipse(x,y,12,16,0,0,7);g.fill();g.fillStyle=enemy?'#141512':'#28332e';g.beginPath();g.arc(x,y-10,7,0,7);g.fill();g.strokeStyle='#20231f';g.lineWidth=4;g.beginPath();g.moveTo(x+4,y);g.lineTo(x+24,y);g.stroke()}
function scene(){let sc=scenes[C.scene],t=C.t;g.setTransform(1,0,0,1,0,0);g.fillStyle='#080a0b';g.fillRect(0,0,W,H);let cx=W/2,cy=H/2;
 if(sc[2]==='airport'){rect(W*.08,H*.12,W*.84,H*.65,'#3c4540');for(let i=0;i<9;i++)rect(W*(.11+i*.086),H*.18,W*.055,H*.3,'#9baeb0','#586762');for(let i=0;i<24;i++)person(W*(.13+(i%8)*.1),H*(.56+Math.floor(i/8)*.05),'#aaa99a');label('DEPARTURES  ·  PARIS',cx,H*.3,20,'#eee','center');}
 else if(['security','camera'].includes(sc[2])){rect(W*.12,H*.16,W*.76,H*.65,'#202623','#69766c');rect(W*.2,H*.25,W*.22,H*.18,'#344039');rect(W*.55,H*.25,W*.22,H*.18,'#344039');person(W*.4,H*.51,'#aaa',false);person(W*.57,H*.48,'#111',true);if(sc[2]==='camera')for(let i=0;i<30;i++){g.fillStyle='rgba(180,200,190,.08)';g.fillRect(0,Math.random()*H,W,2)}}
 else if(sc[2]==='static'){for(let i=0;i<180;i++){g.fillStyle='rgba(200,210,200,'+(Math.random()*.2)+')';g.fillRect(Math.random()*W,Math.random()*H,Math.random()*160,2)}}
 else if(['brief','hangar','heli'].includes(sc[2])){rect(W*.08,H*.17,W*.84,H*.6,'#323c35','#6a7568');label(sc[2]==='brief'?'GIGN  /  CENTRE OPÉRATIONNEL':'GIGN  /  MOBILISATION',cx,H*.3,20,'#e5dec2','center');for(let i=0;i<6;i++)person(W*(.28+i*.08),H*.62,'#39463e');if(sc[2]==='heli'){g.strokeStyle='#c5c7b8';g.lineWidth=5;g.beginPath();g.moveTo(cx,H*.48);g.lineTo(cx,H*.24);g.moveTo(cx-W*.2,H*.24);g.lineTo(cx+W*.2,H*.24);g.stroke();for(let i=0;i<30;i++){g.fillStyle='rgba(175,139,91,.18)';g.beginPath();g.arc(cx+(Math.random()-.5)*W*.6,H*.7+(Math.random()-.5)*45,Math.random()*18,0,7);g.fill()}}}
 else{rect(0,0,W,H,'#111d24');g.strokeStyle='#40564e';for(let i=0;i<18;i++){g.beginPath();g.moveTo(W*.1+i*W*.045,H*.2);g.lineTo(W*.1+i*W*.045,H*.8);g.stroke()}label(sc[2]==='france'?'FRANCE':sc[2]==='paris'?'PARIS':'AÉROPORT CHARLES DE GAULLE',cx,cy,28,'#d8d7c9','center');rect(cx-70,cy-40,140,80,'#34483b','#c4bb91');}
 const fade=clamp(1-t/1.2,0,1);if(fade){g.fillStyle='rgba(0,0,0,'+fade*.8+')';g.fillRect(0,0,W,H)}rect(0,H-90,W,90,'rgba(0,0,0,.72)');label(sc[0],30,H-58,15,'#d5caa6');label(sc[1],30,H-30,14);label('ПРОБЕЛ / КЛИК — СЛЕДУЮЩИЙ ФРАГМЕНТ',W-24,H-30,10,'#abb3a8','right')}
function draw(){if(!C.on)return;if(C.phase==='cinema'){scene();return}g.setTransform(1,0,0,1,0,0);g.fillStyle='#0b0e0d';g.fillRect(0,0,W,H);
 if(C.phase==='end'||C.phase==='failed'){label(C.phase==='end'?'MISSION COMPLETE':'MISSION FAILED',W/2,H*.4,34,'#d8d0b5','center');label('ОПЕРАЦИЯ «ТЁМНЫЙ ТЕРМИНАЛ»',W/2,H*.5,18,'#eee','center');label('ENTER — В МЕНЮ',W/2,H*.62,13,'#abb3a8','center');return}
 const w=C.w,p=w.p;C.cam.x+=(p.x-C.cam.x)*.12;C.cam.y+=(p.y-C.cam.y)*.12;let z=Math.min(W/1100,H/720,1.15),ox=W/2-C.cam.x*z,oy=H/2-C.cam.y*z;g.setTransform(z,0,0,z,ox,oy);
 rect(0,0,w.W,w.H,'#77796e');g.strokeStyle='rgba(35,40,34,.2)';for(let x=150;x<w.W;x+=100){g.beginPath();g.moveTo(x,140);g.lineTo(x,1500);g.stroke()}for(let y=160;y<w.H;y+=100){g.beginPath();g.moveTo(150,y);g.lineTo(2350,y);g.stroke()}
 for(let i=0;i<8;i++){g.fillStyle='rgba(232,210,158,.09)';g.beginPath();g.moveTo(200+i*285,155);g.lineTo(420+i*285,155);g.lineTo(550+i*285,1430);g.lineTo(320+i*285,1430);g.fill()}
 for(let i=0;i<9;i++){rect(260+i*235,510,125,48,'#4e514a','#292e29');rect(280+i*235,560,30,25,'#393e39')}
 for(const a of w.walls)rect(a.x,a.y,a.w,a.h,'#343b37','#171d1a');
 rect(1780,185,500,155,'#202b29','#92947e');label('SECURITY / STAFF ONLY',2030,250,18,'#d8d0b5','center');
 for(const c of w.civ)person(c.x,c.y,'#8d8273');for(const e of w.enemies)if(e.alive)person(e.x,e.y,e.k==='bomber'?'#4b2925':'#45443a',true);for(const s of w.squad)person(s.x,s.y,'#293c34');person(p.x,p.y,'#33473c');
 if(p.carry){person(p.x-Math.cos(p.a)*34,p.y-Math.sin(p.a)*34,'#4a5148');g.strokeStyle='#ddd';g.lineWidth=4;g.beginPath();g.moveTo(p.x-8,p.y+5);g.lineTo(p.x-22,p.y+20);g.moveTo(p.x+8,p.y+5);g.lineTo(p.x+22,p.y+20);g.stroke()}
 g.strokeStyle='rgba(220,40,35,.75)';g.lineWidth=1;g.beginPath();g.moveTo(p.x,p.y);g.lineTo(p.x+Math.cos(p.a)*700,p.y+Math.sin(p.a)*700);g.stroke();
 if(C.flash){g.fillStyle='rgba(240,228,181,.1)';g.beginPath();g.moveTo(p.x,p.y);g.arc(p.x,p.y,600,p.a-.32,p.a+.32);g.fill()}
 for(const s of C.smoke){g.fillStyle=s.gas?'rgba(170,188,125,.15)':'rgba(60,60,54,.22)';g.beginPath();g.arc(s.x,s.y,s.r,0,7);g.fill()}
 for(const s of C.shots){g.strokeStyle=s.sniper?'#f76':'#eee3bf';g.lineWidth=s.sniper?3:2;g.beginPath();g.moveTo(s.x,s.y);g.lineTo(s.x2,s.y2);g.stroke()}
 g.setTransform(1,0,0,1,0,0);
 rect(16,16,350,88,'rgba(7,12,11,.86)','#59645b');label('GIGN / PHANTOM',30,43,15,'#e4dfc9');label('SERGENT VOLN DE ROL',30,65,11,'#aab6a5');rect(30,78,200,10,'#252b27');rect(30,78,200*p.hp/100,10,p.hp>35?'#9aaf82':'#ba5d4d');
 rect(W-230,16,214,88,'rgba(7,12,11,.86)','#59645b');label(C.weapon||'M9',W-214,43,15);label(String(C.ammo).padStart(2,'0')+' / '+C.reserve,W-214,75,22,'#e6dfc5');
 rect(16,H-72,Math.min(520,W-32),54,'rgba(7,12,11,.88)','#59645b');label('ЗАДАЧА',28,H-49,10,'#c9c09e');label(w.phase==='clear'?'Зачистить терминал · Беречь гражданских':w.phase==='exit'?'Выйти на перрон вместе с группой':w.phase==='sniper'?'ЭВАКУИРОВАТЬ КАПИТАНА · УКРЫТИЯ':'Дойти до медиков и полиции',28,H-27,11);
 label('WASD движение · Shift бег · ЛКМ огонь · E действие · F фонарь · G осколочная · T газ · R заряд',W/2,H-10,10,'#d4d0bc','center');
 if(C.msgT>0){rect(W/2-260,120,520,40,'rgba(6,9,8,.9)','#8a927e');label(C.msg,W/2,146,12,'#eee','center')}
 if(w.phase==='sniper')label('СНАЙПЕРСКИЙ СЕКТОР — ДВИГАЙТЕСЬ МЕЖДУ УКРЫТИЯМИ',W/2,30,13,'#ed8b73','center');
}
const baseUpdate=update,baseRender=render;
update=function(dt){if(C.on)update(dt);else baseUpdate(dt)};
render=function(dt){if(C.on)draw();else baseRender(dt)};
function key(e,down){if(!C.on)return;if(C.phase==='cinema'&&down&&(e.code==='Space'||e.code==='Enter')){e.preventDefault();C.scene++;C.t=0;if(C.scene>=scenes.length)gameplay();return}if(C.phase!=='game')return;if(down){if(['KeyW','KeyA','KeyS','KeyD','ShiftLeft'].includes(e.code))C.keys[e.code]=true;if(e.repeat)return;if(e.code==='KeyE')interact();if(e.code==='KeyF'){C.flash=!C.flash;say(C.flash?'Фонарь включён':'Фонарь выключен')}if(e.code==='KeyR'&&C.ammo<15&&C.reserve){C.reload=1.25;say('Перезарядка…')}if(e.code==='KeyG')grenade(false);if(e.code==='KeyT')grenade(true);if(e.code==='Digit1')C.weapon='M9';if(e.code==='Digit2')C.weapon='HK416';if(e.code==='Digit3')C.weapon='MP5';if(e.code==='Escape'){C.on=false;C.phase='off';const el=document.getElementById('mw-campaign-dialog');if(el)el.remove();pan=null;menu()}}else C.keys[e.code]=false}
window.addEventListener('keydown',e=>{if(C.on){e.stopImmediatePropagation();key(e,true)}},true);window.addEventListener('keyup',e=>{if(C.on){e.stopImmediatePropagation();key(e,false)}},true);
function pointer(e){if(!C.on)return;if(C.phase==='cinema'&&e.type==='pointerdown'){C.scene++;C.t=0;if(C.scene>=scenes.length)gameplay();return}if(C.phase!=='game'||pan)return;const r=cv.getBoundingClientRect(),x=(e.clientX-r.left)*W/r.width,y=(e.clientY-r.top)*H/r.height,z=Math.min(W/1100,H/720,1.15);C.aim={x:(x-(W/2-C.cam.x*z))/z,y:(y-(H/2-C.cam.y*z))/z};if(e.type==='pointerdown'&&e.button===0){e.preventDefault();shoot()}}
cv.addEventListener('pointermove',pointer,true);cv.addEventListener('pointerdown',pointer,true);
window.mwCampaignStart=start;
const css=document.createElement('style');css.textContent='.mw-campaign-launch{display:block!important;width:min(560px,94%)!important;margin:14px auto!important;padding:15px!important;text-align:left!important;background:linear-gradient(110deg,#273a32,#18241f)!important;border:1px solid #b2a16b!important;color:#f1ead7!important;font:700 16px Consolas,monospace!important}.mw-campaign-launch small{color:#c5c1a8;font-size:11px}#mw-campaign-dialog{position:absolute;z-index:10010;left:50%;bottom:7%;transform:translateX(-50%);width:min(680px,92vw);background:rgba(9,14,13,.97);border:1px solid #a9a17d;padding:20px;color:#eee;font:14px Consolas,monospace}#mw-campaign-dialog p{line-height:1.5;color:#d4d4ca}#mw-campaign-dialog button{display:block;width:100%;margin:8px 0;padding:11px;text-align:left;background:#26332e;color:#f5f2e7;border:1px solid #647468;font:13px Consolas,monospace}';document.head.appendChild(css);
const oldMenu=menu;menu=function(){oldMenu();const host=typeof pn!=='undefined'?pn:document.querySelector('#panel');if(!host)return;const b=document.createElement('button');b.className='mw-campaign-launch';b.innerHTML='▣  СЮЖЕТНАЯ КАМПАНИЯ<br><small>Операция 01 · Тёмный терминал · GIGN</small>';b.onclick=start;host.insertBefore(b,host.children[2]||null)};menu();
})();