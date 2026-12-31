// Classic mode only. Layout depends on sector, never on chunk visitation order.
window.Rural=(()=>{
'use strict';
let seed,plan;
const names={bed:'Кровать',sink:'Раковина',stove:'Плита',fridge:'Холодильник',table:'Стол',chair:'Стул',shelf:'Шкаф',counter:'Продукты',till:'Касса'};
// Local outlines are clockwise. The same edges define roofs, interior, collision and damage.
function shape(cx,cy,shop){
 const random=rng(SEC^Math.imul(cx+1,7321)^Math.imul(cy+1,18059));
 const style=shop?5:(cx+2*cy+Math.floor(random()*5))%5;
 const w=shop?180:120+Math.floor(random()*5)*6,h=shop?168:96+Math.floor(random()*4)*6;
 const side=style===1||style===2? w+42:w;
 const top=style===3||style===4?h+48:h;
 const bottom=shop?102:h;
 let points;
 switch(style){
 case 1:points=[[-side,-h],[w,-h],[w,h],[-w,h],[-w,6],[-side,6]];break;
 case 2:points=[[-w,-h],[w,-h],[w,-30],[side,-30],[side,48],[w,48],[w,h],[-w,h]];break;
 case 3:points=[[-w,-h],[-60,-h],[-60,-top],[60,-top],[60,-h],[w,-h],[w,h],[-w,h]];break;
 case 4:points=[[-w,-top],[-48,-top],[-48,-h],[48,-h],[48,-top],[w,-top],[w,h],[-w,h]];break;
 case 5:points=[[-w,-h],[w,-h],[w,bottom],[-66,bottom],[-66,h],[-w,h]];break;
 default:points=[[-w,-h],[w,-h],[w,h],[-w,h]];
 }
 const walls=[];
 function edge(x,y,X,Y){
  const dx=6*Math.sign(y-Y),dy=6*Math.sign(X-x);
  walls.push({x:(x+X)/2+dx,y:(y+Y)/2+dy,hw:Math.abs(X-x)/2+Math.abs(dx),hh:Math.abs(Y-y)/2+Math.abs(dy)});
 }
 points.forEach(([x,y],i)=>{
  const [X,Y]=points[(i+1)%points.length];
  if(y===bottom&&Y===bottom&&x>0&&X<0){edge(x,y,24,y);edge(-24,y,X,Y)}
  else edge(x,y,X,Y);
 });
 return {w:side*2,h:top*2,points,walls,bottom,style};
}
function wall(o,x,y,r=0){
 const dx=x-o.x,dy=y-o.y;
 if(Math.abs(dx)>o.w/2+r||Math.abs(dy)>o.h/2+r)return false;
 return o.walls.some(v=>Math.abs(dx-v.x)<v.hw+r&&Math.abs(dy-v.y)<v.hh+r);
}
function inside(o,x,y){
 x-=o.x;y-=o.y;
 if(Math.abs(x)>=o.w/2||Math.abs(y)>=o.h/2)return false;
 let hit=false;
 for(let i=0,j=o.points.length-1;i<o.points.length;j=i++){
  const [a,b]=o.points[i],[,d]=o.points[j];
  if((b>y)!==(d>y)&&x<a)hit=!hit;
 }
 return hit;
}
function building(o){
 g.save();g.translate(o.x,o.y);
 const path=()=>{g.beginPath();for(const [x,y] of o.points)g.lineTo(x,y);g.closePath()};
 const box=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
 const indoor=P.inb===o,roof=o.shop?'#426c64':['#a36650','#8b6f5b','#747b65','#94704b','#657a81'][o.style];
 if(!indoor){g.save();g.translate(6,8);path();g.fillStyle='#15191765';g.fill();g.restore()}
 g.save();path();g.clip();
 box(-o.w/2,-o.h/2,o.w,o.h,indoor?(o.shop?'#514f42':'#493a2b'):roof);
 if(indoor){
  for(let x=-o.w/2;x<o.w/2;x+=18)box(x,-o.h/2,1,o.h,'#19161255');
  if(o.shop)for(let y=-o.h/2;y<o.h/2;y+=18)box(-o.w/2,y,o.w,1,'#19161255');
 }else{
  for(let y=-o.h/2;y<o.h/2;y+=12){box(-o.w/2,y,o.w,2,'#10191730');box(-o.w/2,y+2,o.w,1,'#ffffff14')}
  box(-o.w/2,-o.h/2,o.w/2,o.h,'#13191124');
  box(-3,-o.h/2,6,o.h,'#252b265e');
  if(o.shop){
   for(const x of [-125,60]){box(x,-132,64,48,'#253d37');box(x+3,-129,58,42,'#849c93');for(let i=0;i<6;i++)box(x+9,-124+i*6,46,3,'#405b54')}
   for(let i=0;i<3;i++)box(-160,119+i*10,72,5,'#98baaa');
  }else{
   box(42,-65,27,25,'#2c2927');box(45,-62,21,19,'#706456');box(48,-59,15,13,'#272622');
  }
 }
 path();g.lineWidth=7;g.strokeStyle='#1e211e88';g.stroke();g.restore();
 if(!indoor){
  if(o.shop)storefront(o);
  else{box(-24,o.bottom-12,48,12,'#211d1a');g.fillStyle='#ffebac';g.font='bold 10px Consolas';g.textAlign='center';g.fillText('ВХОД',0,o.bottom+12)}
 }
 g.restore();
}
function layout(){
 if(seed===SEC)return plan;
 seed=SEC;plan=new Map();
 const add=(cx,cy,shop=false)=>{
  const x=cx*CS+(shop?226:256),y=cy*CS+244;
  if(!shop){
   const tx=x/T,ty=y/T;
   if(Math.abs(tx-192)<9||Math.abs(ty-192)<9||Math.abs(tx-112)<16||
    Object.values(POI).some(([a,b,r])=>Math.hypot(tx-a,ty-b)<r+28)||
    Math.hypot(x-LABX,y-LABY)<1100||Math.hypot(x-BOSSX,y-BOSSY)<800)return false;
  }
  plan.set(cx+','+cy,{x,y,...shape(cx,cy,shop),shop,id:(shop?'market':'home')+cx+'_'+cy});
  return true;
 };
 add(11,21,true);
 const random=rng(SEC^0x517ae);
 for(let a=0;a<8;a++)for(let b=0;b<8;b++){
  const start=Math.floor(random()*9);
  for(let i=0;i<9;i++){const n=(i+start)%9;if(add(a*3+n%3,b*3+Math.floor(n/3)))break}
 }
 return plan;
}
function generate(c){
 const site=layout().get(c.cx+','+c.cy);if(!site||(site.shop&&window.KR?.on))return;
 const {x,y,w,h,shop,id}=site;
 c.o=c.o.filter(o=>Math.abs(o.x-x)>w/2+(o.w||0)/2+35||Math.abs(o.y-y)>h/2+(o.h||0)/2+54);
 const mhp=shop?700:320;
 c.o.push({...site,t:'b',rural:true,mhp,hp:bhp.get(id)??mhp,col:shop?'#527b70':'#a16c52'});
 function block(kind,dx,dy,w,h,mhp){
  const key=id+'_'+kind;
  c.o.push({t:'fixture',kind,id:key,home:id,x:x+dx,y:y+dy,w,h,mhp,hp:bhp.get(key)??mhp});
 }
 if(shop){
  block('counter',-52,-64,160,40,420);block('till',98,54,66,40,300);
 }else{
  block('stove',-78,-60,36,34,125);block('sink',-24,-60,40,34,90);
  block('fridge',33,-59,38,38,150);block('bed',80,18,36,86,100);
  block('table',-76,12,42,34,75);block('chair',-76,48,20,20,35);block('shelf',-40,63,28,22,60);
 }
 const people=shop?['woman','elder','man','woman']:['man','woman','child',...((c.cx+c.cy)%2?['child']:['elder'])];
 const spots=shop?[[-104,43],[106,-46],[0,26],[-45,-12]]:[[-28,10],[31,35],[-79,-23],[21,-13]];
 people.forEach((k,i)=>{
  const uid=id+'_'+i;if(spawnDead.has(uid)||A.some(a=>a.id===uid))return;
  const [dx,dy]=spots[i];mkA('c',x+dx,y+dy,uid,{k,house:id,shopping:shop,route:i,req:''});
 });
}
function walk(e,dt){
 const place=layout().get(Math.floor(e.hx/CS)+','+Math.floor(e.hy/CS));if(!place||place.id!==e.house)return false;
 const route=e.shopping?[[-102,50],[-105,-17],[-14,-16],[84,-28],[102,15],[33,56],[-21,60]]:
 [[-78,-22],[-24,-20],[28,-17],[31,40],[-10,36],[-29,5]];
 e.wait=(e.wait||0)-dt;if(e.wait>0)return true;
 const [dx,dy]=route[e.route%route.length],x=place.x+dx,y=place.y+dy;
 if(Math.hypot(x-e.x,y-e.y)<7){e.route++;e.wait=rr(.7,3.6)}
 else stepTo(e,x,y,e.k==='child'?42:30,dt);
 return true;
}
function hurtBlock(o,d){
 if(o.hp<=0)return;
 o.hp=Math.max(0,o.hp-d);bhp.set(o.id,o.hp);
 if(!o.hp){window.Dmg?.kit.debris(o.x,o.y,9,'#97816b',90);if(o.kind==='fridge'&&P?.cold)delete P.cold[SEC+'_'+o.id]}
}
function draw(o){
 if(o.hp<=0||(P.inb?.id!==o.home&&(bhp.get(o.home)??1)>0))return;
 const w=o.w,h=o.h;
 g.save();g.translate(o.x-w/2,o.y-h/2);
 function box(x,y,a,b,color){g.fillStyle=color;g.fillRect(x,y,a,b)}
 box(3,4,w,h,'#211c19');box(0,0,w,h,'#302d27');box(2,2,w-4,h-4,'#a47b53');
 switch(o.kind){
 case 'stove':
  box(2,2,w-4,h-4,'#b4b3a8');
  for(let i=0;i<4;i++){const x=6+i%2*14,y=5+(i>>1)*12;box(x,y,9,9,'#313434');box(x+2,y+2,5,5,'#686962')}
  box(4,28,27,3,'#4d5655');break;
 case 'sink':
  box(2,2,w-4,h-4,'#bbbdb2');box(6,6,28,23,'#495d64');box(8,9,24,17,'#73989f');box(17,2,5,13,'#e4e6df');box(18,20,4,4,'#35464a');break;
 case 'fridge':
  box(2,2,w-4,h-4,'#d4d8ca');box(2,14,w-4,2,'#6c7774');box(6,19,3,12,'#60757d');box(24,5,6,6,'#5a8c91');break;
 case 'bed':
  box(3,4,w-6,h-8,'#e7d9b9');box(6,7,w-12,15,'#fff1d0');box(3,25,w-6,h-30,'#547b78');box(3,27,w-6,5,'#8fb2a1');box(w-8,33,5,h-38,'#3c615f');break;
 case 'table':box(6,8,14,16,'#d3c6a5');box(25,13,8,8,'#e5d8b9');box(26,14,6,6,'#574031');break;
 case 'shelf': case 'chair':box(2,3,w-4,5,'#6c4c35');box(3,h-6,w-6,4,'#bc9266');break;
 case 'counter':case 'till':
  box(2,2,w-4,h-4,'#476058');
  if(o.kind==='counter')for(let i=0;i<7;i++){box(6+i*21,4,19,18,'#b99366');for(let j=0;j<6;j++)box(8+i*21+j%3*5,6+(j>>1)%2*7,4,5,['#d68c57','#abb965','#e2c587','#b85542'][i%4])}
  else{box(8,5,22,14,'#172423');box(11,7,16,8,'#97cd99');box(36,7,22,10,'#c4b89c')}
  g.fillStyle='#fff1c8';g.font='bold 11px Consolas';g.textAlign='center';g.fillText(names[o.kind].toUpperCase(),w/2,34);break;
 }
 if(o.hp<o.mhp){box(0,-5,w,3,'#522f27');box(0,-5,w*o.hp/o.mhp,3,'#abca79')}
 g.restore();
}
// Both the map artwork and the click target use the same canvas coordinates.
function marketPin(p,k){
 const x=p.x*k,y=p.y*k;
 return {x,y,left:x-47,top:y+16,w:94,h:20,r:13};
}
function waypoint(fx,fy){
 const p=layout().get('11,21'),pin=marketPin(p,2/T);
 const x=fx*WT*2,y=fy*WT*2;
 const label=x>=pin.left&&x<=pin.left+pin.w&&y>=pin.top&&y<=pin.top+pin.h;
 return label||Math.hypot(x-pin.x,y-pin.y)<=pin.r+2?{x:p.x,y:p.y}:null;
}
function map(x,k){
 x.save();
 for(const p of layout().values()){
  const a=Math.round(p.x*k),b=Math.round(p.y*k);
  if(p.shop){
   const pin=marketPin(p,k),gone=(bhp.get(p.id)??1)<=0;
   const color=gone?'#dfb191':'#91f3c2';
   x.beginPath();x.arc(pin.x,pin.y,pin.r,0,Math.PI*2);
   x.fillStyle='#132923';x.fill();x.lineWidth=2.5;x.strokeStyle=color;x.stroke();
   x.fillRect(pin.left,pin.top,pin.w,pin.h);
   x.fillStyle=color;x.font='bold 17px Consolas';x.textAlign='center';x.textBaseline='middle';
   x.fillText('$',pin.x,pin.y);
   x.font='bold 13px Consolas';x.textAlign='center';x.textBaseline='middle';
   x.fillText(gone?'РАЗРУШЕН':'ПРОДУКТЫ',pin.left+pin.w/2,pin.top+pin.h/2);
   continue;
  }
  x.fillStyle='#242b25';x.fillRect(a-6,b-5,12,11);x.fillStyle='#ffe0a4';
  x.fillRect(a-4,b-2,8,6);x.fillRect(a-3,b-4,6,2);x.fillRect(a-1,b-6,2,2);x.fillStyle='#392e27';x.fillRect(a-1,b+1,2,3);
 }
 x.restore();
}
function storefront(o){
 g.save();g.translate(0,o.bottom);
 const box=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
 const cream='#ffefbc',green='#298465',dark='#113832';
 for(const left of [-137,42]){
  box(left,-49,95,37,dark);box(left+3,-46,89,30,'#729c99');
  for(let i=0;i<3;i++){
   box(left+5+i*30,-45,5,23,'#9abbb1');box(left+30+i*30,-46,3,30,dark);
   box(left+8+i*30,-25,16,7,['#d39753','#d9ce91','#97b45b'][i]);
  }
 }
 box(-142,-69,284,22,dark);
 for(let i=0;i<20;i++){
  box(-140+i*14,-68,14,15,i%2?cream:green);
  box(-140+i*14,-53,14,4,i%2?'#c8b785':'#20624c');
 }
 box(-90,-108,180,40,dark);box(-87,-105,174,34,cream);box(-85,-103,170,30,dark);
 g.textAlign='center';g.fillStyle=cream;g.font='bold 23px Consolas,monospace';g.fillText('ПРОДУКТЫ',0,-80);
 box(-25,-46,50,45,'#14241e');box(-22,-44,4,42,green);box(18,-44,4,42,green);
 box(-22,3,44,19,dark);g.font='bold 13px Consolas,monospace';g.fillStyle=cream;g.fillText('ВХОД',0,17);
 for(let i=0;i<5;i++)box(-2-i*2,25+i*2,4+i*4,2,cream);
 g.restore();
}
const food={
 apple:['Яблоко',12,3,12],bread:['Хлеб',18,4,20],cheese:['Сыр',28,8,25],
 rice:['Рис',16,0,0,'porridge'],veg:['Овощи',23,0,0,'soup'],meat:['Мясо',35,0,0,'stew'],
 porridge:['Каша',0,12,40],soup:['Овощной суп',0,20,45],stew:['Рагу',0,30,55]
};
const items=()=>Object.keys(food),quantity=(bag,k)=>Math.max(0,Math.floor(Number(bag?.[k])||0));
const price=()=>items().reduce((v,k)=>v+quantity(P.cart,k)*food[k][1],0);
const stats=k=>{const [, ,hp,st,dish]=food[k];return dish?'На плите → '+food[dish][0]+' · '+stats(dish):'Здоровье +'+hp+' · Выносливость +'+st};
function target(){
 if(!P||P.dead||P.carry||P.veh)return;
 const b=inbld(P);if(!b?.rural)return;
 let best=34,found;
 for(const o of chunk(Math.floor(b.x/CS),Math.floor(b.y/CS)).o){
  if(o.home!==b.id||o.hp<=0||['table','chair','shelf','bed'].includes(o.kind))continue;
  const d=Math.hypot(Math.max(0,Math.abs(P.x-o.x)-o.w/2),Math.max(0,Math.abs(P.y-o.y)-o.h/2));
  if(d<best){best=d;found=o}
 }
 return found;
}
function hint(){
 const o=target();if(o)P.tip='[E] '+names[o.kind]+' · '+Math.ceil(o.hp)+'/'+o.mhp+(o.kind==='till'||o.kind==='counter'?' · Корзина $'+price():'');
}
function button(action,k,label,disabled=false){
 return '<button '+(disabled?'disabled style="opacity:.5"':'')+' onclick="Rural.act(\''+action+'\',\''+k+'\')">'+label+'</button>';
}
const row=(name,sub,controls)=>'<div style="display:flex;gap:12px;align-items:center;justify-content:space-between;border-bottom:1px solid #80897155;padding:7px 0"><div><b>'+name+'</b><br><small class="s">'+sub+'</small></div><div style="white-space:nowrap">'+controls+'</div></div>';
function inventory(){
 let out='<h2 style="margin-top:12px">Провизия</h2>';
 for(const k of items())if(quantity(P.food,k))out+=row(food[k][0]+' × '+quantity(P.food,k),stats(k),food[k][4]?'':button('eat',k,'Съесть'));
 return out+(price()?'<p>Не оплачено на кассе · $'+price()+'</p>':'')+'<small>Продуктовый магазин отмечен на карте у базы.</small>';
}
const fridge=o=>{P.cold??={};return P.cold[SEC+'_'+o.id]??={}};
function show(msg=''){
 const o=target();if(!o)return false;
 pan='rural';const kind=o.kind;
 let h='<h2>'+names[kind]+'</h2>';
 if(kind==='counter'||kind==='till'){
  h+='<p>Баланс $'+Math.floor(P.money)+' · Корзина $'+price()+'</p>';
  for(const k of items()){
   const [name,cost]=food[k],n=quantity(P.cart,k);
   if(!cost||kind==='till'&&!n)continue;
   h+=row(name+' · $'+cost,stats(k),button('minus',k,'−',!n)+' '+n+' '+(kind==='counter'?button('plus',k,'+',n>=99):' · $'+cost*n));
  }
  if(kind==='counter')h+='<p>Для оплаты подойдите к кассе справа от входа и нажмите E.</p>';
  else h+=price()?button('pay','','Оплатить $'+price(),P.money<price())+(P.money<price()?' Недостаточно денег':''):'<p>Корзина пуста. Выберите продукты у прилавка.</p>';
  if(price())h+=button('clear','','Очистить корзину');
 }else if(kind==='sink')h+='<p>Воды в инвентаре · '+P.water+'</p>'+button('water','','Набрать воду');
 else if(kind==='stove'){
  h+='<p>На одну порцию нужна 1 ед. воды. В наличии '+P.water+'.</p>';
  for(const k of items())if(food[k][4])h+=row(food[k][0]+' × '+quantity(P.food,k),stats(k),button('cook',k,'Приготовить',!quantity(P.food,k)||!P.water));
 }else if(kind==='fridge'){
  const cold=fridge(o);h+='<p>Запасы остаются в этом доме. При разрушении холодильника содержимое пропадёт.</p>';
  if(!items().some(k=>quantity(cold,k)||quantity(P.food,k)))h+='<p>Пока пусто.</p>';
  for(const k of items())if(quantity(cold,k)||quantity(P.food,k))h+=row(food[k][0],'С собой '+quantity(P.food,k)+' · Внутри '+quantity(cold,k),button('store',k,'Положить',!quantity(P.food,k))+button('take',k,'Забрать',!quantity(cold,k)));
 }
 open(h+'<p class="s">'+msg+'</p><button onclick="closeP()">Закрыть</button>');return true;
}
function act(a,k){
 P.food??={};P.cart??={};
 const bag=P.food,cart=P.cart,f=food[k];
 if(a==='eat'&&pan==='inv'&&f&&!f[4]&&quantity(bag,k)){
  if(P.hp>=100&&P.st>=100)return note('Здоровье и выносливость уже полные');
  bag[k]--;P.hp=Math.min(100,P.hp+f[2]);P.st=Math.min(100,P.st+f[3]);inv();return;
 }
 if(pan!=='rural')return;
 const o=target();if(!o)return closeP();
 let msg='';
 if(o.kind==='counter'&&a==='plus'&&f?.[1]&&quantity(cart,k)<99)cart[k]=quantity(cart,k)+1;
 else if(['counter','till'].includes(o.kind)){
  if(a==='minus'&&f&&quantity(cart,k))cart[k]--;
  if(a==='clear')P.cart={};
  if(a==='pay'&&o.kind==='till'){
   const sum=price();if(!sum||P.money<sum)return;
   P.money-=sum;for(const id of items())if(food[id][1]&&quantity(cart,id))bag[id]=quantity(bag,id)+quantity(cart,id);
   P.cart={};msg='Оплачено $'+sum+'. Продукты в инвентаре.';snd('beep');
  }
 }else if(o.kind==='sink'&&a==='water'){P.water++;msg='Вода +1'}
 else if(o.kind==='stove'&&a==='cook'&&f?.[4]&&quantity(bag,k)&&P.water>0){
  P.water--;bag[k]--;bag[f[4]]=quantity(bag,f[4])+1;msg='Готово · '+food[f[4]][0];
 }else if(o.kind==='fridge'&&f&&['store','take'].includes(a)){
  const cold=fridge(o),[from,to]=a==='store'?[bag,cold]:[cold,bag];
  if(quantity(from,k)){from[k]--;to[k]=quantity(to,k)+1}
 }
 show(msg);
}
function reserved(x,y){const p=layout().get(Math.floor(x/CS)+","+Math.floor(y/CS));return p&&Math.abs(x-p.x)<p.w/2+36&&Math.abs(y-p.y)<p.h/2+50}
return {waypoint,building,inside,wall,reserved,generate,layout,walk,hurtBlock,draw,map,hint,show,inventory,act,target};
})();
