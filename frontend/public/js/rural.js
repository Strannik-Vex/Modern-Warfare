// Classic mode only. Layout depends on sector, never on chunk visitation order.
window.Rural=(()=>{
'use strict';
let seed,plan;
const names={bed:'Кровать',sink:'Раковина',stove:'Плита',fridge:'Холодильник',table:'Стол',chair:'Стул',shelf:'Шкаф',counter:'Продукты',till:'Касса'};
function layout(){
 if(seed===SEC)return plan;
 seed=SEC;plan=new Map();
 const add=(cx,cy,shop=false)=>{
  const x=cx*CS+256,y=cy*CS+244;
  if(!shop){
   const tx=x/T,ty=y/T;
   if(Math.abs(tx-192)<9||Math.abs(ty-192)<9||Math.abs(tx-112)<16||
    Object.values(POI).some(([a,b,r])=>Math.hypot(tx-a,ty-b)<r+28)||
    Math.hypot(x-LABX,y-LABY)<1100||Math.hypot(x-BOSSX,y-BOSSY)<800)return false;
  }
  plan.set(cx+','+cy,{x,y,w:shop?320:228,h:shop?226:186,shop,id:(shop?'market':'home')+cx+'_'+cy});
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
 const site=layout().get(c.cx+','+c.cy);if(!site)return;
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
function map(x,k){
 x.save();for(const p of layout().values()){
  const a=Math.round(p.x*k),b=Math.round(p.y*k);
  x.fillStyle='#242b25';x.fillRect(a-6,b-5,12,11);x.fillStyle=p.shop?'#75edb4':'#ffe0a4';
  x.fillRect(a-4,b-2,8,6);x.fillRect(a-3,b-4,6,2);x.fillRect(a-1,b-6,2,2);x.fillStyle='#392e27';x.fillRect(a-1,b+1,2,3);
  if(p.shop){x.fillStyle='#132923';x.fillRect(a-89,b+10,94,19);x.fillStyle='#91f3c2';x.font='bold 13px Consolas';x.textAlign='center';x.fillText('ПРОДУКТЫ',a-42,b+20)}
 }x.restore();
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
return {reserved,generate,layout,walk,hurtBlock,draw,map,hint,show,inventory,act,target};
})();
