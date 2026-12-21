/* MODERN WARFARE — GIGN campaign mission 01. Isolated from sandbox systems. */
(() => {
'use strict';
if(window.__MWF_CAMPAIGN__)return;window.__MWF_CAMPAIGN__=true;
const $=(s,r=document)=>r.querySelector(s),root=document.createElement('section');root.id='mw-campaign';
const css=[
'#mw-campaign{position:fixed;inset:0;z-index:120;background:#090d0b;color:#e5e9df;font:14px Consolas,monospace;display:none;overflow:hidden}',
'#mw-campaign canvas{width:100%;height:100%;display:block;cursor:crosshair}',
'#mw-campaign .top{position:absolute;left:20px;right:20px;top:14px;display:flex;justify-content:space-between;text-shadow:0 2px 5px #000;pointer-events:none}',
'#mw-campaign .objective,#mw-campaign .hud{position:absolute;left:18px;background:#0b100de8;border:1px solid #59694c;padding:10px 14px;line-height:1.55}',
'#mw-campaign .objective{top:48px;border-left:3px solid #b9c97c;min-width:260px}',
'#mw-campaign .hud{bottom:16px;min-width:245px}',
'#mw-campaign .help{position:absolute;right:18px;bottom:16px;text-align:right;line-height:1.6;text-shadow:0 2px 5px #000}',
'#mw-campaign .dialog{position:absolute;left:50%;bottom:7%;transform:translateX(-50%);width:min(720px,90vw);background:#101711f5;border:1px solid #87956b;padding:18px 22px;display:none;box-shadow:0 12px 50px #000}',
'#mw-campaign .dialog strong{color:#c6d995;letter-spacing:1px}#mw-campaign .dialog p{font-size:16px;line-height:1.5}',
'#mw-campaign button{display:block;width:100%;text-align:left;margin:7px 0;padding:10px 12px;background:#252e22;border:1px solid #687653;color:#e7ecd9;font:inherit;cursor:pointer}',
'#mw-campaign button:hover{background:#435438}',
'#mw-campaign .menu{position:absolute;inset:0;background:radial-gradient(ellipse at center,#263126,#090d0b 72%);display:flex;align-items:center;justify-content:center}',
'#mw-campaign .card{width:min(620px,90vw);background:#101711ed;border:1px solid #82916a;padding:28px;box-shadow:0 20px 90px #000}',
'#mw-campaign h1{font-size:clamp(26px,4vw,48px);letter-spacing:3px;margin:0;color:#d7e5b5}#mw-campaign h2{font-size:17px;color:#b9c97c;letter-spacing:2px}',
'#mw-campaign .sub{color:#9da995;line-height:1.65}',
'#mw-campaign .close{position:absolute;right:18px;top:14px;width:auto;background:#1b211a}',
'#mw-campaign .fade{position:absolute;inset:0;background:#000;pointer-events:none;opacity:0}',
'#mw-campaign .center{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);font-size:22px;letter-spacing:3px;text-align:center;text-shadow:0 3px 8px #000}',
'#mw-campaign .toast{position:absolute;left:50%;top:20%;transform:translateX(-50%);background:#101711e8;border:1px solid #7e8c66;padding:9px 16px;opacity:0;pointer-events:none}'
].join('');
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
root.innerHTML='<button class="close" id="cm-exit">ВЫЙТИ ИЗ КАМПАНИИ · ESC</button><canvas></canvas><div class="top"><b>GIGN · GROUPE D’INTERVENTION</b><span id="cm-clock">PARIS · 06:42</span></div><div class="objective" id="cm-objective">ОПЕРАЦИЯ 01 · ТЁМНЫЙ ТЕРМИНАЛ</div><div class="hud" id="cm-hud"></div><div class="help">WASD — движение<br>ЛКМ — огонь · R — перезарядка<br>F — фонарь · G — граната<br>E — контекстное действие</div><div class="dialog" id="cm-dialog"></div><div class="toast" id="cm-toast"></div><div class="fade" id="cm-fade"></div><div class="center" id="cm-center"></div><div class="menu" id="cm-menu"><div class="card"><h1>MODERN WARFARE</h1><h2>ОДИНОЧНАЯ КАМПАНИЯ</h2><p class="sub">ОПЕРАЦИЯ 01 — «ТЁМНЫЙ ТЕРМИНАЛ»<br>Париж, Франция · Подразделение GIGN<br><br>Сержант Вольн Де Роль, позывной «Фантом». Пятеро бойцов. Один аэропорт. Сотни гражданских, оказавшихся в ловушке.</p><button id="cm-start">НАЧАТЬ ОПЕРАЦИЮ</button><button id="cm-back">ВЕРНУТЬСЯ В ОСНОВНУЮ ИГРУ</button></div></div>';
document.body.appendChild(root);
const canvas=$('canvas',root),c=canvas.getContext('2d'),el=id=>$('#'+id,root);
let W=innerWidth,H=innerHeight,dpr=1,raf=0,last=0,mode='menu',scene=0,fade=0,fadeDir=0,paused=false,dialogue=null,toast=0;
const keys=new Set(),mouse={x:innerWidth/2,y:innerHeight/2,down:false},cl=(v,a,b)=>Math.max(a,Math.min(b,v)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),rand=(a,b)=>a+Math.random()*(b-a);
let P,team=[],enemies=[],civilians=[],bullets=[],particles=[],grenades=[],story,stage,cam={x:0,y:0},clock=0;
function resize(){dpr=Math.min(devicePixelRatio||1,1.5);W=innerWidth;H=innerHeight;canvas.width=W*dpr;canvas.height=H*dpr;c.setTransform(dpr,0,0,dpr,0,0)}addEventListener('resize',resize);resize();
function soldier(name,x,y,col){return{name,x,y,col,hp:100,alive:true,a:0,fire:rand(.2,1),walk:0}}
function spawn(x,y,type){enemies.push({x,y,type,hp:100,alive:true,a:0,fire:rand(.4,1.4),blood:type==='disguise'&&Math.random()<.65,holster:type==='disguise'&&Math.random()<.6})}
function reset(){
 el('cm-menu').style.display='none';P={x:320,y:570,a:0,hp:100,ammo:15,mag:15,reserve:90,flash:2,frag:2,gas:3,light:true,fire:0,reload:0,carrying:false};
 team=[soldier('Капитан Моро',365,610,'#71805b'),soldier('Лоран',330,640,'#77866a'),soldier('Жюль',390,650,'#78866a'),soldier('Реми',405,590,'#66785a')];
 enemies=[];spawn(1040,390,'rifle');spawn(1130,480,'shotgun');spawn(1490,420,'rifle');spawn(860,850,'rifle');spawn(1550,850,'disguise');spawn(600,880,'disguise');spawn(1680,920,'suicide');
 civilians=[];for(let i=0;i<15;i++)civilians.push({x:rand(350,1650),y:rand(320,1050),alive:true,name:['Мари','Этьен','Софи','Луи','Анна'][i%5]});
 bullets=[];particles=[];grenades=[];story={trust:0,hostiles:0,civilians:0,answers:[]};stage='intro';mode='cinematic';scene=0;fade=1;fadeDir=-1;clock=0;cam.x=P.x;cam.y=P.y;el('cm-menu').style.display='none';objective('ОПЕРАЦИЯ 01 · ВЫСАДКА GIGN');
}
function objective(t){el('cm-objective').innerHTML=t}
function toastMsg(t){el('cm-toast').textContent=t;el('cm-toast').style.opacity=1;toast=2.6}
function dialog(who,text,opts){dialogue={opts};const d=el('cm-dialog');d.style.display='block';d.innerHTML='<strong>'+who.toUpperCase()+'</strong><p>'+text+'</p>'+opts.map((o,i)=>'<button data-i="'+i+'">'+(i+1)+'. '+o.label+'</button>').join('');d.querySelectorAll('button').forEach(b=>b.onclick=()=>choice(+b.dataset.i))}
function choice(i){if(!dialogue)return;const o=dialogue.opts[i];story.answers.push(o.label);story.trust+=o.trust||0;el('cm-dialog').style.display='none';dialogue=null;if(o.run)o.run()}
function drawBackdrop(color){c.fillStyle=color;c.fillRect(0,0,W,H);c.fillStyle='rgba(0,0,0,.2)';c.fillRect(0,H*.8,W,H*.2)}
function person(x,y,s,col,mask){c.save();c.translate(x,y);c.scale(s,s);c.fillStyle=col;c.fillRect(-7,-19,14,23);c.fillStyle='#b9aa91';c.beginPath();c.arc(0,-24,7,0,7);c.fill();if(mask){c.fillStyle='#111';c.fillRect(-6,-27,12,7)}c.fillStyle='#242b27';c.fillRect(-8,3,6,14);c.fillRect(2,3,6,14);c.restore()}
function plane(x,y,s){c.save();c.translate(x,y);c.scale(s,s);c.fillStyle='#d9ddd8';c.beginPath();c.moveTo(-90,0);c.lineTo(70,-8);c.lineTo(105,0);c.lineTo(70,8);c.lineTo(-90,5);c.fill();c.fillStyle='#6d8586';c.beginPath();c.moveTo(-10,-2);c.lineTo(-45,-40);c.lineTo(10,-7);c.lineTo(38,30);c.lineTo(0,6);c.fill();c.restore()}
function caption(t){if(!t)return;c.fillStyle='rgba(0,0,0,.5)';c.fillRect(0,H*.82,W,H*.18);c.fillStyle='#e8eddf';c.font='bold 18px Consolas';c.textAlign='center';c.fillText(t,W/2,H*.91);c.textAlign='left'}
function cutscene(dt){
 scene+=dt;
 if(scene<5){drawBackdrop('#b6b2a4');c.fillStyle='#d6d2c7';c.fillRect(W*.08,H*.2,W*.84,H*.62);for(let i=0;i<65;i++)person(W*(.1+(i%13)*.064),H*(.28+Math.floor(i/13)*.12),.75,['#455b66','#6b5445','#8a8170'][i%3],false);caption('AÉROPORT DE PARIS · 06:42')}
 else if(scene<8){drawBackdrop('#c5c3b9');c.fillStyle='#4e5552';c.fillRect(0,H*.66,W,H*.34);plane(W*.52+(scene-5)*W*.045,H*.55-(scene-5)*H*.06,1.5)}
 else if(scene<12){drawBackdrop('#b6b2a4');c.fillStyle='#d6d2c7';c.fillRect(W*.08,H*.2,W*.84,H*.62);for(let i=0;i<35;i++)person(W*(.1+(i%10)*.08),H*(.3+Math.floor(i/10)*.15),.8,'#56665c',false);caption('TERMINAL 2 · PARIS')}
 else if(scene<20){drawBackdrop('#171d1b');c.fillStyle='#303a35';c.fillRect(W*.15,H*.15,W*.7,H*.72);c.fillStyle='#080c0c';c.fillRect(W*.23,H*.23,W*.54,H*.46);for(let i=0;i<6;i++){c.fillStyle='#53625a';c.fillRect(W*(.25+(i%3)*.17),H*(.26+Math.floor(i/3)*.19),W*.14,H*.15)}person(W*.55,H*.7,1.7,'#141919',true);person(W*.65,H*.66,1.7,'#111615',true);caption('CAM 04 · SECURITY CONTROL')}
 else if(scene<23){drawBackdrop('#111');for(let i=0;i<100;i++){c.fillStyle='rgba(190,220,205,.13)';c.fillRect(rand(0,W),rand(0,H),rand(10,90),1)}c.fillStyle='#c7d0c5';c.font='bold 20px Consolas';c.fillText('CAM 04 / NO SIGNAL',W*.08,H*.12);c.fillRect(W*.88,H*.08,30,30);caption('SIGNAL LOST  ▮▮')}
 else if(scene<27){drawBackdrop('#77786d');c.fillStyle='#2a332d';c.fillRect(W*.05,H*.2,W*.9,H*.72);for(let i=0;i<4;i++)person(W*(.2+i*.17),H*.68,1.3,'#485640',false);c.fillStyle='#d4d8c8';c.font='16px Consolas';c.fillText('GIGN · BRIEFING ROOM',W*.1,H*.29);caption('ALERTE ROUGE — AÉROPORT DE PARIS')}
 else if(scene<32){drawBackdrop('#a99b80');c.fillStyle='#b5a48b';c.fillRect(0,H*.68,W,H*.32);for(let i=0;i<30;i++){c.fillStyle='rgba(210,190,155,.15)';c.beginPath();c.arc(rand(0,W),rand(H*.65,H),rand(5,35),0,7);c.fill()}c.save();c.translate(W*.52,H*.53);c.fillStyle='#303b32';c.beginPath();c.ellipse(0,0,130,48,0,0,7);c.fill();c.fillRect(-145,-4,290,5);c.rotate(scene*2);c.fillRect(-170,-2,340,4);for(let i=0;i<5;i++)person(-95+i*45,35,1,'#59694f',false);c.restore();caption('GIGN · ÉQUIPE D’INTERVENTION')}
 else if(scene<36||scene<40){drawBackdrop('#17241d');const scale=scene<36?1:2;for(let y=0;y<H;y+=8*scale)for(let x=0;x<W;x+=8*scale){const v=Math.sin(x*.013)*Math.cos(y*.009);c.fillStyle=v>.4?'#344d3c':v<-.4?'#293b35':'#405344';c.fillRect(x,y,8*scale,8*scale)}caption(scene<36?'FRANCE':'PARIS')}
 else if(scene<44){drawBackdrop('#171d19');c.fillStyle='#a4a596';c.fillRect(W*.12,H*.15,W*.76,H*.68);c.fillStyle='#68756c';c.fillRect(W*.2,H*.25,W*.6,H*.5);caption('AÉROPORT · TERMINAL 2')}
 else {mode='game';stage='terminal';fade=1;fadeDir=-1;objective('ЗАЧИСТИТЬ ТЕРМИНАЛ<br>Проверьте помещения. Берегите гражданских.');toastMsg('Фантом: «Отряд, за мной. Работаем внимательно.»')}
}
function drawSoldier(a,col,disguise,hero){c.save();c.translate(a.x,a.y);c.rotate(a.a||0);c.scale(hero?1.15:1,hero?1.15:1);c.fillStyle='rgba(0,0,0,.25)';c.beginPath();c.ellipse(0,5,15,10,0,0,7);c.fill();c.fillStyle=col;c.fillRect(-10,-8,20,23);c.fillStyle=disguise?'#a99e8b':'#333b35';c.fillRect(-8,-18,16,13);c.fillStyle=disguise?'#b9a78e':'#1d2521';c.beginPath();c.arc(0,-19,8,0,7);c.fill();if(!disguise){c.fillStyle='#111';c.fillRect(-7,-23,14,5);c.fillStyle='#68795b';c.fillRect(-13,-5,5,11);c.fillRect(8,-5,5,11)}c.fillStyle='#171b19';c.fillRect(7,-5,31,5);c.fillStyle='#343b36';c.fillRect(14,-7,18,3);c.fillStyle='#111';c.fillRect(11,-2,6,9);c.fillStyle='#718d56';c.fillRect(29,-6,2,2);c.fillStyle='#c43e35';c.fillRect(37,-3,3,2);c.restore();if(a.name){c.fillStyle='#e1e5d6';c.font='10px Consolas';c.textAlign='center';c.fillText(a.name,a.x,a.y-39);c.textAlign='left'}}
function gameDraw(){
 c.fillStyle='#565e5a';c.fillRect(0,0,W,H);const z=Math.min(W/1500,H/1000,1.1),ox=W/2-cam.x*z,oy=H/2-cam.y*z;c.save();c.translate(ox,oy);c.scale(z,z);
 c.fillStyle='#a8a89a';c.fillRect(110,140,1780,1120);c.fillStyle='#c0bcae';for(const r of [[260,250,390,260],[720,250,420,260],[1220,230,470,300],[250,700,420,330],[780,700,400,330],[1330,700,390,330]])c.fillRect(...r);
 c.fillStyle='#62675f';for(const r of [[250,240,410,18],[710,240,440,18],[1210,220,490,18],[240,690,430,18],[770,690,420,18],[1320,690,410,18],[250,510,18,200],[710,250,18,450],[1195,250,18,440],[1710,240,18,790]])c.fillRect(...r);
 c.fillStyle='#8fa7a4';c.globalAlpha=.65;for(let x=280;x<1720;x+=150)c.fillRect(x,1230,110,18);c.globalAlpha=1;
 c.fillStyle='rgba(220,205,160,.12)';for(let x=280;x<1720;x+=150){c.beginPath();c.moveTo(x,1248);c.lineTo(x+110,1248);c.lineTo(x+190,700);c.lineTo(x+40,700);c.fill()}
 for(let x=160;x<1850;x+=120){c.fillStyle='#6c6455';c.fillRect(x,205,68,26);c.fillStyle='#a49b84';c.fillRect(x+3,208,62,3)}
 for(const p of [[450,80,1.2],[880,60,1.45],[1450,80,1.1]])plane(...p);
 c.fillStyle='#334c4c';c.fillRect(1830,610,30,170);
 for(const q of civilians)if(q.alive)person(q.x,q.y,.85,'#65736a',false);
 for(const e of enemies)if(e.alive){drawSoldier(e,e.type==='disguise'?'#6b7469':'#343b35',e.type==='disguise',false);if(e.type==='disguise'&&(e.blood||e.holster)){c.fillStyle=e.blood?'#9a3832':'#151515';c.fillRect(e.x+7,e.y-4,4,5)}}
 for(const a of team)if(a.alive)drawSoldier(a,a.col,false,false);
 if(P.carrying&&team[0].alive)drawSoldier(team[0],'#6b6f68',false,false);
 drawSoldier(P,'#758c5e',false,true);
 for(const b of bullets){c.strokeStyle=b.team==='enemy'?'#e39a64':'#f1df9b';c.lineWidth=2;c.beginPath();c.moveTo(b.x,b.y);c.lineTo(b.x-b.vx*.025,b.y-b.vy*.025);c.stroke()}
 for(const p of particles){c.globalAlpha=Math.max(0,p.life/p.max);c.fillStyle=p.color;c.fillRect(p.x,p.y,p.size,p.size)}c.globalAlpha=1;
 for(const q of grenades){c.fillStyle=q.kind==='gas'?'#c2c99a':q.kind==='flash'?'#eee':'#252a25';c.beginPath();c.arc(q.x,q.y,7,0,7);c.fill()}
 c.restore();c.fillStyle='rgba(9,15,17,.24)';c.fillRect(0,0,W,H);
 if(P.light){const px=ox+P.x*z,py=oy+P.y*z,grad=c.createRadialGradient(px,py,8,px,py,300*z);grad.addColorStop(0,'rgba(245,235,185,.22)');grad.addColorStop(1,'rgba(245,235,185,0)');c.fillStyle=grad;c.beginPath();c.moveTo(px,py);c.arc(px,py,300*z,P.a-.48,P.a+.48);c.closePath();c.fill()}
 el('cm-hud').innerHTML='<b>ФАНТОМ · GIGN</b><br>Здоровье: '+Math.ceil(P.hp)+'%<br>FAMAS · '+P.ammo+'/'+P.reserve+'<br>Фонарь: '+(P.light?'ВКЛ':'ВЫКЛ')+'<br>Гранаты: '+P.frag+' ОФ · '+P.flash+' СШ · '+P.gas+' ГАЗ'+(P.carrying?'<br><b>КАПИТАН НА ПЛЕЧЕ</b>':'');
}
function enemyNear(a,r){let best=null,bd=r;for(const e of enemies)if(e.alive){const d=dist(a,e);if(d<bd){bd=d;best=e}}return best}
function hit(e,n){if(!e.alive)return;e.hp-=n;if(e.hp<=0){e.alive=false;story.hostiles++;for(let i=0;i<7;i++)particles.push({x:e.x,y:e.y,vx:rand(-40,40),vy:rand(-40,40),life:rand(.3,.8),max:.8,color:'#8e4b42',size:rand(2,5)})}}
function shoot(){P.ammo--;const a=P.a+rand(-.035,.035);bullets.push({x:P.x,y:P.y,vx:Math.cos(a)*850,vy:Math.sin(a)*850,life:.28,team:'player'});const e=enemyNear(P,580);if(e&&Math.abs(Math.atan2(e.y-P.y,e.x-P.x)-a)<.2)hit(e,rand(27,43))}
function reload(){if(P.reload>0||P.ammo===P.mag||P.reserve<=0)return;P.reload=1.3;toastMsg('Перезарядка…')}
function grenade(){let kind='gas';if(P.gas>0)P.gas--;else if(P.frag>0){kind='frag';P.frag--}else if(P.flash>0){kind='flash';P.flash--}else return toastMsg('Гранаты закончились');grenades.push({x:P.x+Math.cos(P.a)*110,y:P.y+Math.sin(P.a)*110,t:1,kind});toastMsg('Брошена граната: '+kind)}
function interact(){if(stage==='sniper'&&!P.carrying&&dist(P,team[0])<110){P.carrying=true;team[0].hp=30;toastMsg('Вы подхватили капитана. Двигайтесь к эвакуации.');return}if(stage==='terminal'){const q=civilians.find(q=>q.alive&&dist(P,q)<65);if(q){q.alive=false;story.civilians++;toastMsg('Гражданский выведен из опасной зоны');return}}toastMsg('Нет доступного контекстного действия')}
function sniper(){stage='sniper';team[0].x=1830;team[0].y=760;team[0].hp=28;P.x=1740;P.y=760;objective('СНАЙПЕРСКИЙ ОГОНЬ!<br>Капитан ранен. Подберите его и двигайтесь от укрытия к укрытию.');dialog('Лоран','Снайпер! Капитан ранен! Фантом, забирай его — мы прикроем!',[{label:'Понял. Капитан, держитесь. Идём к укрытию.',trust:1,run:()=>toastMsg('Фантом: «Сейчас вытащим.»')},{label:'Лоран, прикрой! Жюль, готовь медицинскую точку.',trust:2,run:()=>toastMsg('Лоран: «Прикрываю! Жюль, за мной!»')}])}
function update(dt){
 clock+=dt;P.fire=Math.max(0,P.fire-dt);if(P.reload>0){P.reload-=dt;if(P.reload<=0){const n=Math.min(P.mag,P.reserve);P.ammo=n;P.reserve-=n}}
 let dx=(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0),dy=(keys.has('KeyS')?1:0)-(keys.has('KeyW')?1:0),speed=P.carrying?85:185,n=Math.hypot(dx,dy)||1;P.x=cl(P.x+dx/n*speed*dt,150,1950);P.y=cl(P.y+dy/n*speed*dt,170,1290);P.a=Math.atan2(mouse.y-H/2-(P.y-cam.y),mouse.x-W/2-(P.x-cam.x));cam.x+=(P.x-cam.x)*Math.min(1,dt*4);cam.y+=(P.y-cam.y)*Math.min(1,dt*4);
 if(mouse.down&&P.fire<=0&&P.reload<=0&&P.ammo>0&&!dialogue){shoot();P.fire=.12}
 for(const a of team){if(!a.alive)continue;if(P.carrying&&a===team[0]){const tx=P.x-Math.cos(P.a)*30,ty=P.y-Math.sin(P.a)*30,d=Math.hypot(tx-a.x,ty-a.y);if(d>3){a.x+=(tx-a.x)/d*Math.min(d,110*dt);a.y+=(ty-a.y)/d*Math.min(d,110*dt)}a.a=P.a;continue}const target=P,slot=team.indexOf(a),tx=target.x+Math.cos(slot*1.57)*48,ty=target.y+Math.sin(slot*1.57)*48,d=Math.hypot(tx-a.x,ty-a.y);if(d>48){a.x+=(tx-a.x)/d*115*dt;a.y+=(ty-a.y)/d*115*dt}const foe=enemyNear(a,460);if(foe){a.a=Math.atan2(foe.y-a.y,foe.x-a.x);a.fire-=dt;if(a.fire<=0){a.fire=rand(.8,1.4);hit(foe,rand(8,15))}}}
 for(const e of enemies){if(!e.alive)continue;const target=P.carrying?team[0]:P,d=dist(target,e);if(d<520){e.a=Math.atan2(target.y-e.y,target.x-e.x);if(d>175){e.x+=Math.cos(e.a)*55*dt;e.y+=Math.sin(e.a)*55*dt}e.fire-=dt;if(e.fire<=0&&d<430){e.fire=rand(1.2,2);bullets.push({x:e.x,y:e.y,vx:Math.cos(e.a)*680,vy:Math.sin(e.a)*680,life:.5,team:'enemy'})}}}
 for(const b of bullets){b.x+=b.vx*dt;b.y+=b.vy*dt;b.life-=dt;if(b.team==='enemy'&&Math.hypot(b.x-P.x,b.y-P.y)<12){P.hp-=rand(2,5);b.life=0}}
 bullets=bullets.filter(b=>b.life>0);
 for(const p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt}particles=particles.filter(p=>p.life>0);
 for(const q of grenades){q.t-=dt;if(q.t<=0&&!q.done){q.done=true;if(q.kind==='gas'){for(const e of enemies)if(e.alive&&dist(e,q)<240)e.fire+=2;for(let i=0;i<45;i++)particles.push({x:q.x,y:q.y,vx:rand(-55,55),vy:rand(-55,55),life:rand(2,4),max:4,color:'#a9b18b',size:rand(5,13)})}else if(q.kind==='frag'){for(const e of enemies)if(e.alive&&dist(e,q)<150)hit(e,90)}else for(let i=0;i<50;i++)particles.push({x:q.x,y:q.y,vx:rand(-120,120),vy:rand(-120,120),life:rand(.5,1),max:1,color:'#e8e4c9',size:rand(3,8)})}}grenades=grenades.filter(q=>!q.done);
 if(P.hp<=0){mode='failed';end(false);return}
 if(stage==='terminal'&&enemies.every(e=>!e.alive)){stage='exit';objective('ТЕРМИНАЛ ЗАЧИЩЕН<br>Выведите отряд наружу.')}
 if(stage==='exit'&&P.x>1790&&P.y>560&&P.y<850)sniper();
 if(stage==='sniper'&&P.carrying&&P.x>1570&&P.y>850){stage='evac';objective('ДОСТИГНИТЕ ЭВАКУАЦИИ<br>Полиция и медики уже на месте.');toastMsg('Жюль: «Капитана принял! Сюда!»')}
 if(stage==='evac'&&P.x>1830&&P.y>600&&P.y<850)end(true);
}
function end(ok){mode=ok?'complete':'failed';el('cm-menu').style.display='flex';el('cm-menu').innerHTML='<div class="card"><h1>'+(ok?'ОПЕРАЦИЯ ЗАВЕРШЕНА':'ОПЕРАЦИЯ ПРОВАЛЕНА')+'</h1><h2>ТЁМНЫЙ ТЕРМИНАЛ</h2><p class="sub">'+(ok?'Капитан передан медикам. Отряд GIGN покидает аэропорт.':'Фантом выбыл из операции.')+'<br>Нейтрализовано угроз: '+story.hostiles+' · Гражданских выведено: '+story.civilians+'<br>Доверие отряда: '+story.trust+'<br><br>'+(story.trust>=2?'Моро: «Ты принял верное решение, Фантом.»':'Моро: «Главное — мы все выбрались.»')+'</p><button id="cm-restart">ПОВТОРИТЬ МИССИЮ</button><button id="cm-back2">В ОСНОВНУЮ ИГРУ</button></div>';$('#cm-restart',root).onclick=reset;$('#cm-back2',root).onclick=exit}
function exit(){mode='menu';root.style.display='none';el('cm-menu').innerHTML='<div class="card"><h1>MODERN WARFARE</h1><h2>ОДИНОЧНАЯ КАМПАНИЯ</h2><p class="sub">ОПЕРАЦИЯ 01 — «ТЁМНЫЙ ТЕРМИНАЛ»<br>Париж, Франция · GIGN</p><button id="cm-start">НАЧАТЬ ОПЕРАЦИЮ</button><button id="cm-back">ВЕРНУТЬСЯ В ОСНОВНУЮ ИГРУ</button></div>';el('cm-menu').style.display='flex';el('cm-start').onclick=reset;el('cm-back').onclick=exit}
function frame(t){if(!root.isConnected)return;const dt=Math.min(.04,(t-last)/1000||0);last=t;if(mode==='cinematic')cutscene(dt);else if(mode==='game'&&!paused&&!dialogue)update(dt);if(mode==='game')gameDraw();if(fadeDir){fade=cl(fade+fadeDir*dt*.7,0,1);el('cm-fade').style.opacity=fade;if(fade===0||fade===1)fadeDir=0}if(toast>0){toast-=dt;if(toast<=0)el('cm-toast').style.opacity=0}el('cm-clock').textContent='PARIS · 06:'+String(42+Math.floor(clock)).padStart(2,'0');raf=requestAnimationFrame(frame)}
el('cm-start').onclick=reset;el('cm-back').onclick=exit;el('cm-exit').onclick=exit;
addEventListener('keydown',e=>{if(root.style.display!=='block')return;if(dialogue){const i=Number(e.key)-1;if(i>=0&&i<dialogue.opts.length)choice(i);return}if(e.code==='Escape'){if(mode==='game'){paused=!paused;toastMsg(paused?'Пауза':'Продолжаем')}else exit();return}keys.add(e.code);if(mode!=='game')return;if(e.code==='KeyR')reload();if(e.code==='KeyF'){P.light=!P.light;toastMsg('Фонарь '+(P.light?'включён':'выключен'))}if(e.code==='KeyG')grenade();if(e.code==='KeyE')interact()});
addEventListener('keyup',e=>keys.delete(e.code));canvas.addEventListener('mousemove',e=>{const r=canvas.getBoundingClientRect();mouse.x=e.clientX-r.left;mouse.y=e.clientY-r.top});canvas.addEventListener('mousedown',e=>{if(e.button===0)mouse.down=true});addEventListener('mouseup',()=>mouse.down=false);canvas.addEventListener('contextmenu',e=>e.preventDefault());
window.MWFCampaign={launch:()=>{root.style.display='block';el('cm-menu').style.display='flex';mode='menu';if(!raf){last=performance.now();raf=requestAnimationFrame(frame)}},exit};
})();
