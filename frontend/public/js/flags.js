(() => {
'use strict';
const names=['Казаки','Разбойники'],colors=['#62c6ff','#ff8067'],resources=['Железо','Золото','Сера'];
const weapons=['Кирка','АК-12','ПМ','Взрывчатка'];
const css=document.createElement('style');
css.textContent=`
body.flagMode #pn,body.flagMode #mwf-bar,body.flagMode #touch{display:none!important}
body.flagMode #c{position:fixed;inset:0;z-index:60;cursor:crosshair;touch-action:none}
#flagUI{position:fixed;inset:0;z-index:65;pointer-events:none;font:15px Consolas,monospace;color:#eeeeda}
#flagUI button{pointer-events:auto;font:inherit;font-weight:bold;background:#20291fef;color:#efe9cf;padding:10px 14px;border:1px solid #758757;border-radius:5px;cursor:pointer}
#flagUI button:hover{background:#454e32}
#flagUI .shade{position:absolute;inset:0;background:rgba(6,11,10,.65);display:grid;place-items:center;pointer-events:auto}
#flagUI section{width:min(590px,88vw);max-height:84dvh;overflow:auto;box-sizing:border-box;padding:clamp(12px,4vw,32px);border:1px solid #8b9265;background:linear-gradient(135deg,#242c21,#10160f);box-shadow:0 16px 90px #0009;border-radius:8px}
#flagUI h2{font-size:clamp(18px,3vw,28px);letter-spacing:1px;margin:9px 0 16px}
#flagUI p{line-height:1.5;color:#c7cfb8}
#flagUI small{color:#e3c66d;letter-spacing:2px}
#flagUI .teams{display:flex;gap:10px;margin:18px 0}
#flagUI .teams button{flex:1;padding:18px 4px;border-top:4px solid;font-size:18px}
#flagUI .teams span{display:block;font-size:12px;margin-top:8px;color:#ccc}
#flagUI .recipe{display:flex;width:100%;justify-content:space-between;gap:6px;margin:6px 0;text-align:left}
#flagUI .recipe span{color:#e3c66d;text-align:right}
#flagUI .tools{position:absolute;bottom:8px;left:50%;transform:translateX(-50%);display:flex;gap:4px;white-space:nowrap}
#flagUI .tools .selected{border-color:#f3ce69;color:#ffe088;background:#493f26}
@media(max-width:780px),(max-height:500px){#flagUI .tools button{font-size:11px;padding:7px 4px}#flagUI .recipe{font-size:12px}}
`;
document.head.append(css);
let root,ws,map,frame,team,terrain,recipes,panel,bar,inventory,active=false,held=false,slot=1,
 keys={},pointer={},poses=[],effects=[],lastTick=0,cameraX=0,cameraY=0,aim=0,stick=null,shootId=null;
window.FlagMode={get active(){return active},open,draw};
const send=data=>{if(ws?.readyState===1)ws.send(JSON.stringify(data))};
const me=()=>frame?.units[map.id];
const btn=(title,click,parent,cls='')=>{
 const b=document.createElement('button');b.className=cls;b.innerHTML=title;b.onclick=click;parent.append(b);return b;
};
function release(){held=false;keys={};stick=null;shootId=null}
function modal(content){
 release();panel?.remove();panel=document.createElement('div');panel.className='shade';
 panel.innerHTML='<section>'+content+'</section>';root.append(panel);return panel.firstChild;
}
function closePanel(){panel?.remove();panel=null;inventory=null}
let reconnect,attempt=0,selected=null;
function join(i){selected=i;send({t:'join',team:i,resume:true})}
function exit(){
 clearTimeout(reconnect);send({t:'leave'});selected=null;
 active=false;release();closePanel();root.remove();document.body.classList.remove('flagMode');
 ws.onclose=ws.onmessage=null;ws.close();map=frame=terrain=bar=null;poses=[];effects=[];MWHome();
}
function lobby(counts,message=''){
 const box=modal('<small>ЗАХВАТ ФЛАГА　/　20 × 20</small><h2>КАЗАКИ-РАЗБОЙНИКИ</h2>'+
 '<p>Заберите чужой флаг и донесите до своей базы. Для зачёта свой флаг должен быть дома. До 3 захватов или 12 минут.</p>'+
 '<div class="teams"></div><p>WASD — идти · ЛКМ — стрелять или добывать · 1–4 — снаряжение · C — крафт · Esc — выход.</p>'+
 '<p>На телефоне двигайтесь слева, целитесь и стреляйте справа. Выберите сторону. Свободные места займут боты.</p><p>'+message+'</p>');
 names.forEach((name,i)=>{
  const b=btn('⚑ '+name+'<span>'+counts[i]+' игроков · '+(20-counts[i])+' ботов</span>',()=>{initA();join(i)},box.querySelector('.teams'));
  b.style.color=colors[i];b.disabled=counts[i]>=20;
 });
 btn('← В меню',exit,box);
}
function open(){
 active=true;attempt=0;selected=null;slot=1;lastTick=0;pointer={x:W/2+140,y:H/2};
 document.body.classList.add('flagMode');root=document.createElement('div');root.id='flagUI';document.body.append(root);
 btn('← Назад',exit,modal('<h2>Подключение к матчу…</h2>'));
 connect();
}
function connect(){
 if(!active)return;
 let stableFrames=0;
 const socket=ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws?mode=flags');
 socket.onopen=()=>socket.send(JSON.stringify({t:'auth',token:MWF.tok()}));
 socket.onclose=e=>{
  if(!active||ws!==socket)return;
  frame=map=terrain=null;bar?.remove();bar=null;poses=[];effects=[];closePanel();
  const retry=e.code!==4401&&attempt<5;
  const title=e.code===4401?'Войдите в аккаунт заново':retry?'Восстанавливаем связь…':'Сервер матча недоступен';
  const box=modal('<h2>'+title+'</h2><p>Код '+e.code+(retry?' · Попытка '+(attempt+1)+' из 5':'')+'</p>');
  if(retry)reconnect=setTimeout(connect,[400,900,1800,3200,4800][attempt++]);
  else if(e.code!==4401)btn('Повторить',()=>{attempt=0;btn('← В меню',exit,modal('<h2>Подключение…</h2>'));connect()},box);
  btn('← В меню',exit,box);
 };
 socket.onmessage=e=>{
  const m=JSON.parse(e.data);
  if(m.t==='lobby'){recipes=m.recipes;if(selected!==null)join(selected);else lobby(m.counts)}
  if(m.t==='busy'){selected=null;lobby(m.counts,'Команда заполнена или ваш аккаунт уже в матче.')}
  if(m.t==='map'){
   map=m;team=m.id<20?0:1;terrain=paintMap();closePanel();tools();
  }
  if(m.t==='frame'){
   if(m.tick<lastTick){poses=[];effects=[];slot=1;closePanel()}
   frame=m;lastTick=m.tick;if(attempt&&++stableFrames>=20)attempt=0;
   if(!me()[3]||m.end)held=false;
   for(const [kind,id,x,y] of m.effects){
    const [sx,sy]=m.units[id];effects.push({kind,x,y,sx,sy,time:performance.now()});
    if(Math.hypot(sx-me()[0],sy-me()[1])<750)snd(kind===2?'boom':kind?'beep':'shot',sx,sy,{x:me()[0],y:me()[1]});
   }
   refresh();
  }
 };
}
function tools(){
 bar=document.createElement('div');bar.className='tools';root.append(bar);
 weapons.forEach((w,i)=>btn(w,()=>{slot=i;refresh()},bar));
 btn('C Крафт',craft,bar);btn('☰',pause,bar);
}
function refresh(){
 if(!frame)return;
 const {ammo,levels,bag,charges,hint}=frame.me;
 weapons.forEach((w,i)=>{
  const b=bar.children[i],t=(i+1)+' '+w+(i===0?'':i===3?' '+charges:' +'+levels[i-1]+' · '+ammo[i-1]);
  if(b.textContent!==t)b.textContent=t;
  b.classList.toggle('selected',slot===i);
 });
 if(!inventory)return;
 inventory.querySelector('p').textContent=bag.map((n,i)=>resources[i]+' '+n).join(' · ');
 inventory.querySelector('strong').textContent=hint||'1 золото = 3 железа';
 recipes.forEach(([name,c,s],i)=>{
  const l=levels[i-3]||0,price=[c&&c*(l+1)+' железа',s&&s+' серы'].filter(Boolean).join(' + ');
  const b=inventory.querySelectorAll('.recipe')[i];
  const html=name+(i>=3?' +'+Math.min(3,l+1):'')+'<span>'+(l===3?'МАКС.':price)+'</span>';
  if(b.dataset.label!==html){b.innerHTML=html;b.dataset.label=html}
  b.disabled=l===3||!me()[3]||!!frame.end;
 });
}
function craft(){
 if(!frame)return;
 if(panel)return closePanel();
 inventory=modal('<small>ПОЛЕВАЯ МАСТЕРСКАЯ</small><h2>КРАФТ И УЛУЧШЕНИЯ</h2><p></p><strong></strong>');
 recipes.forEach((r,id)=>btn('',()=>send({t:'craft',id}),inventory,'recipe'));
 inventory.insertAdjacentHTML('beforeend','<p>Улучшение даёт +5 урона. Если железа мало, золото разменяется автоматически. Матч продолжается.</p>');
 btn('C · Закрыть',closePanel,inventory);refresh();
}
function pause(){
 if(!frame)return;
 if(panel)return closePanel();
 const box=modal('<h2>Матч продолжается</h2><p>При выходе место займёт бот. Ресурсы не сохраняются.</p>');
 btn('Продолжить',closePanel,box);btn('Выйти из матча',exit,box);
}
for(const type of ['keydown','keyup'])addEventListener(type,e=>{
 if(!active)return;
 e.stopImmediatePropagation();e.preventDefault();
 const down=type==='keydown';keys[e.code]=down;
 if(!down||e.repeat||!frame)return;
 if(e.code==='Escape')pause();
 if(e.code==='KeyC'||e.code==='Tab')craft();
 if(!panel&&/^Digit[1-4]$/.test(e.code)){slot=+e.code[5]-1;refresh()}
},true);
addEventListener('blur',()=>{if(active)release()});
for(const type of ['mousedown','mouseup','mousemove','wheel','contextmenu','touchstart','touchmove','touchend'])addEventListener(type,e=>{
 if(active&&e.target===cv){e.stopImmediatePropagation();if(e.cancelable)e.preventDefault()}
},{capture:true,passive:false});
function input(){
 if(!active||!frame||!poses[map.id])return;
 const mx=pointer.x-W/2+(cameraX-poses[map.id].x)*zoom(),my=pointer.y-H/2+(cameraY-poses[map.id].y)*zoom();
 aim=Math.atan2(my,mx);
 send({t:'input',dx:panel?0:stick?stick.dx:Number(!!keys.KeyD)-Number(!!keys.KeyA),
 dy:panel?0:stick?stick.dy:Number(!!keys.KeyS)-Number(!!keys.KeyW),a:aim,weapon:slot,
 x:poses[map.id].x+mx/zoom(),y:poses[map.id].y+my/zoom(),fire:held&&!panel});
}
setInterval(input,50);
for(const type of ['pointerdown','pointermove','pointerup','pointercancel'])cv.addEventListener(type,e=>{
 if(!active||panel||!frame)return;
 const down=type==='pointerdown',up=type==='pointerup'||type==='pointercancel';
 if(down){cv.setPointerCapture(e.pointerId);if(e.pointerType==='touch'&&e.clientX<W*.35)stick={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0}}
 if(stick?.id===e.pointerId){
  stick.dx=Math.abs(e.clientX-stick.x)>10?Math.sign(e.clientX-stick.x):0;
  stick.dy=Math.abs(e.clientY-stick.y)>10?Math.sign(e.clientY-stick.y):0;
  if(up)stick=null;return;
 }
 pointer={x:e.clientX,y:e.clientY};
 if(down&&e.button===0){shootId=e.pointerId;held=true;input()}
 if(up&&shootId===e.pointerId){held=false;shootId=null}
});
function paintMap(){
 const c=document.createElement('canvas'),s=map.cell;
 c.width=map.w*s;c.height=map.h*s;
 const a=c.getContext('2d');
 for(let i=0;i<map.w*map.h;i++){
  const x=i%map.w*s,y=Math.floor(i/map.w)*s;
  a.fillStyle=Math.abs(y/s-16)<=1||[10,22].includes(y/s)?'#746746':['#495f35','#475d34','#50663b','#465932'][i*37%7%4];
  a.fillRect(x,y,s,s);
  for(let n=0;n<8;n++){
   a.fillStyle=n%2?'#161d1526':'#d4dd9022';a.fillRect(x+hash(i,n,1)*43,y+hash(i,n,2)*43,3,5);
  }
 }
 map.bases.forEach(({x,y},t)=>{
  a.fillStyle='#252a24';a.fillRect(x-76,y-76,152,152);a.strokeStyle=colors[t];a.lineWidth=3;
  a.beginPath();a.arc(x,y,57,0,Math.PI*2);a.stroke();
  a.fillStyle=colors[t];a.textAlign='center';a.font='bold 14px Consolas';a.fillText(names[t].toUpperCase(),x,y+45);
 });
 for(const i of map.walls){
  const x=i%map.w*s,y=Math.floor(i/map.w)*s;
  a.fillStyle='#18211488';a.fillRect(x+5,y+7,s,s);
  a.fillStyle='#393a2d';a.fillRect(x,y,s,s);
  for(let j=0;j<3;j++)for(let k=0;k<2;k++){
   a.fillStyle=['#8b815e','#736e52','#908665'][(i+j+k)%3];a.fillRect(x+k*23+2,y+j*15+2,21,13);
   a.fillStyle='#c4b98b';a.fillRect(x+k*23+2,y+j*15+2,20,2);
  }
 }
 for(const {x,y,k} of map.ore){
  a.fillStyle='#302d25';a.beginPath();a.ellipse(x,y,23,19,0,0,7);a.fill();
  for(let n=0;n<9;n++){
   const X=x+hash(x,y,n)*27-16,Y=y+hash(y,x,n)*22-13;
   a.fillStyle=['#acbac6','#faaa28','#c1e656'][k];a.fillRect(X,Y,9,8);
   a.fillStyle='#fff9';a.fillRect(X,Y,7,2);
  }
 }
 return c;
}
const zoom=()=>Math.min(1.15,Math.max(.72,H/800));
function label(text,x,y,color='#fff',size=14,align='center'){
 g.font='bold '+size+'px Consolas,monospace';g.textAlign=align;g.fillStyle=color;g.fillText(text,x,y);
}
function flag(x,y,i){
 g.fillStyle='#141914';g.fillRect(x-2,y-48,4,49);
 g.fillStyle=colors[i];g.beginPath();g.moveTo(x,y-48);g.lineTo(x+32,y-48);g.lineTo(x+24,y-38);g.lineTo(x+32,y-28);g.lineTo(x,y-28);g.fill();
}
function draw(dt){
 g.setTransform(1,0,0,1,0,0);g.fillStyle='#141d16';g.fillRect(0,0,W,H);
 if(!frame)return;
 const {units,flags,score,seconds,notice,end,me:info}=frame,now=performance.now(),z=zoom();
 units.forEach(([x,y,a,hp],i)=>{
  let p=poses[i];
  if(!p||!p.hp||Math.hypot(x-p.x,y-p.y)>125)p=poses[i]={x,y,a:a/100};
  const k=1-Math.exp(-dt*(i===map.id?23:14));
  p.mvg=Math.hypot(x-p.x,y-p.y)>2;p.x+=(x-p.x)*k;p.y+=(y-p.y)*k;p.hp=hp;
  p.a=i===map.id?aim:p.a+Math.atan2(Math.sin(a/100-p.a),Math.cos(a/100-p.a))*k;
 });
 const player=poses[map.id],px=player.x,py=player.y;
 const axis=(value,extent,half)=>extent<2*half?extent/2:Math.max(half,Math.min(extent-half,value));
 cameraX=axis(px,terrain.width,W/(2*z));cameraY=axis(py,terrain.height,H/(2*z));
 g.save();g.translate(W/2,H/2);g.scale(z,z);g.translate(-cameraX,-cameraY);
 g.drawImage(terrain,0,0);
 const mx=cameraX+(pointer.x-W/2)/z,my=cameraY+(pointer.y-H/2)/z;
 let tip='';
 if(slot===0)map.ore.forEach(({x,y,k},i)=>{
  if(Math.abs(x-mx)>24||Math.abs(y-my)>24){if(Math.hypot(px-x,py-y)<=88){g.strokeStyle="#ffe476aa";g.lineWidth=1;g.strokeRect(x-22,y-22,44,44)}return}
  const close=Math.hypot(px-x,py-y)<=88;
  g.strokeStyle=close?'#ffe476':'#ff8c73';g.lineWidth=2;g.strokeRect(x-23,y-23,46,46);
  tip=resources[k]+' · '+(i===info.rock?info.hits:0)+'/'+(k===1?4:2)+(close?' · ЛКМ':' · Подойди ближе');
 });
 for(const [id,[x,y,a,hp,w,name,dead,safe]] of units.entries()){
  const p=poses[id],t=id<20?0:1,c=colors[t];
  if(!hp||Math.abs(p.x-cameraX)>W/2/z+80||Math.abs(p.y-cameraY)>H/2/z+80)continue;
  man({...p,uid:id,ph:now*.014+id,t:'a',k:'assault',w:w===1?'ar':'pst',pickaxe:w===0,charge:w===3,
   col:t?'#985947':'#476782',acc:c,netShadow:c+'66'},false);
  if(safe||id===map.id){g.strokeStyle=safe?'#fff9':c;g.lineWidth=1.8;g.beginPath();g.arc(p.x,p.y,17,0,7);g.stroke()}
  g.fillStyle='#101914';g.fillRect(p.x-14,p.y-23,28,4);g.fillStyle=c;g.fillRect(p.x-14,p.y-23,hp*.28,4);
  if(name)label(id===map.id?'ВЫ':name.slice(0,15),p.x,p.y-27,c,12);
 }
 flags.forEach((f,i)=>{
  const p=poses[f.held]||f;flag(p.x,p.y-(f.held>=0?34:0),i);
  if(f.back)label(Math.ceil((f.back-frame.tick)/20)+' с',p.x,p.y+18,colors[i]);
 });
 effects=effects.filter(e=>now-e.time<(e.kind===2?330:110));
 for(const e of effects){
  if(e.kind===0){g.strokeStyle='#ffe680c4';g.lineWidth=1.6;g.beginPath();g.moveTo(e.sx,e.sy);g.lineTo(e.x,e.y);g.stroke()}
  else{g.fillStyle=e.kind===2?'#ff923779':'#fff4a9';g.beginPath();g.arc(e.x,e.y,e.kind===2?106:8,0,7);g.fill()}
 }
 g.restore();
 const compact=W<920||H<510,mid=W/2,bg='#10160fe8';
 g.fillStyle=bg;g.fillRect(mid-154,8,308,50);
 label('КАЗАКИ  '+score[0],mid-52,29,colors[0],14,'right');
 label(score[1]+'  РАЗБОЙНИКИ',mid+52,29,colors[1],14,'left');
 label(Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'),mid,29);
 const status=flags.map(f=>f.held>=0?'унесён':f.back?'на земле':'на базе');
 label('⚑ '+status[0]+'    /    ⚑ '+status[1],mid,48,'#dbdec9',12);
 const mini=compact?112:198,scale=mini/terrain.width,X=W-mini-10,Y=compact?66:10;
 g.fillStyle=bg;g.fillRect(X-3,Y-3,mini+6,terrain.height*scale+6);g.drawImage(terrain,X,Y,mini,terrain.height*scale);
 for(const o of map.ore){g.fillStyle=['#eee','#ffad18','#c1ff33'][o.k];g.fillRect(X+o.x*scale,Y+o.y*scale,2,2)}
 for(const [i,p] of poses.entries())if(p.hp&&(i<20?0:1)===team){g.fillStyle=i===map.id?'white':colors[team];g.fillRect(X+p.x*scale-1,Y+p.y*scale-1,i===map.id?5:2,i===map.id?5:2)}
 flags.forEach((f,i)=>label('⚑',X+f.x*scale,Y+f.y*scale+5,colors[i],18));
 const holding=flags[1-team].held===map.id;
 const objective=holding?'Несите флаг домой':flags[team].held>=0?'Перехватите свой флаг':'Заберите вражеский флаг';
 g.fillStyle=bg;g.fillRect(8,compact?66:10,compact?191:252,compact?52:82);
 const y=compact?82:30;
 label(names[team]+' · '+me()[3]+' HP',17,y,colors[team],14,'left');
 label(info.bag.map((n,i)=>['Fe ','Au ','S '][i]+n).join('  '),17,y+17,'#ffe797',13,'left');
 if(!compact){label('Убийства '+info.kills+' · Флаги '+info.caps,17,y+36,'#e4e6d8',13,'left');label(objective,17,y+53,'#d6e39a',13,'left')}
 const line=info.hint?.startsWith('+')?info.hint:tip||info.hint||notice||(slot===0?'Кирка · держите ЛКМ на руде':objective);
 g.fillStyle=bg;g.fillRect(mid-195,H-86,390,26);label(line,mid,H-68,'#ffe899',13);
 if(slot===0&&info.mine){
  const o=map.ore[info.rock];
  if(o&&info.mine>=14){
   g.strokeStyle='#ffdc79';g.lineWidth=2;
   g.beginPath();g.moveTo(W/2+(px-cameraX)*z,H/2+(py-cameraY)*z);
   g.lineTo(W/2+(o.x-cameraX)*z,H/2+(o.y-cameraY)*z);g.stroke();
  }
 }
 if(slot===0&&info.mine){g.fillStyle='#edc765';g.fillRect(mid-95,H-59,190*(1-info.mine/20),3)}
 if(!me()[3]||end){
  g.fillStyle=bg;g.fillRect(0,H/2-42,W,84);
  label(end?(score[0]===score[1]?'Ничья':'Победили '+names[Number(score[1]>score[0])]):'Вы выбыли',mid,H/2-3,'#ffe899',22);
  label((end?'Новый раунд':'Возвращение на базу')+' через '+Math.ceil((end?end-frame.tick:me()[6])/20)+' с',mid,H/2+23);
 }
 if(stick){g.strokeStyle='#fff9';g.beginPath();g.arc(stick.x,stick.y,40,0,7);g.stroke()}
}
})();
