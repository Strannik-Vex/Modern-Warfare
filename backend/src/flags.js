// One authoritative arena per running game server. Positions are in pixels, time in ticks.
const CELL=48, W=57, H=33, RATE=20, LIMIT=12*60*RATE;
const center=n=>n*CELL+24;
const bases=[4,52].map(x=>({x:center(x),y:center(16)}));
const teams=['Казаки','Разбойники'];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const tile=(x,y)=>Math.floor(x/CELL)+W*Math.floor(y/CELL);
const point=i=>({x:center(i%W),y:center(Math.floor(i/W))});
const recipes=[
 ['30 патронов АК',0,2],['18 патронов ПМ',0,1],['Взрывчатка',2,3],
 ['Автомат',6,0],['Пистолет',3,0]
];
function terrain(){
 const walls=new Set(),ore=[];
 for(let x=0;x<W;x++)for(let y=0;y<H;y++){
  const a=Math.min(x,W-1-x),b=Math.abs(16-y);
  if(!a||b===16||a===9&&b<=6&&b!==0&&b!==4||a<=9&&b===6&&a!==5||
     a===14&&[2,3,4,10,11,12].includes(b)||a===21&&[0,1,6,7,8,13].includes(b)||
     a>=24&&a<=26&&b===4||a===28&&[2,8,9,10].includes(b)||
     a>=10&&a<=12&&b===9||a>=16&&a<=18&&b===6)walls.add(y*W+x);
 }
 for(const side of [0,1])for(const [x,y,k] of [[6,12,0],[6,20,2],[12,16,1],[15,5,0],[15,27,2],[19,12,2],[19,20,0],[24,6,1],[24,26,1],[26,16,1]]){
  for(const [dx,dy] of [[0,0],[1,0],[0,1]])ore.push({...point(y*W+dy*W+(side?W-1-x-dx:x+dx)),k});
 }
 return {walls,ore};
}
export class Arena{
 constructor(){
  Object.assign(this,terrain());
  this.units=Array.from({length:40},(_,id)=>({id,team:id<20?0:1}));
  this.reset();
 }
 reset(){
  this.tick=0;this.score=[0,0];this.end=0;this.effects=[];this.fields=new Map();
  this.flags=bases.map(b=>({...b,held:-1,back:0}));
  for(const p of this.units)this.spawn(p,true);
  this.say('Захватите флаг противника и вернитесь к своему');
 }
 say(text){this.notice=text;this.until=this.tick+65}
 spawn(p,fresh=false){
  const b=bases[p.team],i=p.id%20;
  if(fresh)Object.assign(p,{bag:[0,0,0],levels:[0,0],charges:0,kills:0,caps:0});
  Object.assign(p,{x:b.x+((i%5)-2)*31,y:b.y+(Math.floor(i/5)-1.5)*46,
   hp:100,a:p.team?Math.PI:0,dead:0,safe:this.tick+40,weapon:1,ammo:[90,36],
   next:0,mine:0,rock:-1,hits:0,input:null,aim:-1,feedback:'',target:null});
 }
 join(user,team){
  if(this.units.some(p=>p.user?.id===user.id))return null;
  const p=this.units.find(u=>u.team===team&&!u.user);
  if(!p)return null;
  this.drop(p);p.user=user;this.spawn(p,true);return p;
 }
 leave(p){this.drop(p);p.user=null;this.spawn(p,true)}
 drop(p){
  const f=this.flags[1-p.team];
  if(f.held===p.id){Object.assign(f,{x:p.x,y:p.y,held:-1,back:this.tick+400});this.say('Флаг на земле · возврат через 20 с')}
 }
 flagTick(){
  this.flags.forEach((f,i)=>{
   if(f.held>=0){const u=this.units[f.held];f.x=u.x;f.y=u.y;return}
   if(f.back&&(this.tick>=f.back||this.units.some(u=>u.hp&&!u.offline&&u.team===i&&distance(u,f)<30))){
    Object.assign(f,bases[i],{back:0});this.say(teams[i]+' вернули свой флаг');return;
   }
   const u=this.units.find(p=>p.hp&&!p.offline&&p.team!==i&&distance(p,f)<30);
   if(u){f.held=u.id;f.back=0;u.safe=0;this.say(teams[u.team]+' забрали флаг!')}
  });
  for(const [i,f] of this.flags.entries()){
   if(f.held<0)continue;
   const p=this.units[f.held],own=this.flags[p.team];
   if(distance(p,bases[p.team])>36)continue;
   if(own.held>=0||own.back){this.hint(p,'Верните свой флаг для зачёта');continue}
   p.caps++;this.score[p.team]++;Object.assign(f,bases[i],{held:-1,back:0});
   this.say(teams[p.team]+' доставили флаг!');
  }
 }
 hint(p,text){p.feedback=text;p.expires=this.tick+36}
 craft(p,id){
  if(!p.hp||this.end||!Number.isInteger(id)||!recipes[id])return;
  const [name,base,sulfur]=recipes[id],level=p.levels[id-3]||0;
  if(level>=3)return this.hint(p,'Достигнут максимум');
  const cost=base*(level+1),[iron,gold,s]=p.bag;
  if(iron+3*gold<cost||s<sulfur)return this.hint(p,'Не хватает ресурсов');
  const spent=Math.ceil(Math.max(0,cost-iron)/3);
  p.bag=[iron+spent*3-cost,gold-spent,s-sulfur];
  if(id<=1)p.ammo[id]+=[30,18][id];
  else if(id===2)p.charges++;
  else p.levels[id-3]++;
  this.hint(p,name+(id>=3?' +'+(level+1):' · готово'));
 }
 mine(p){
  if(this.tick<p.mine)return;
  const i=this.ore.findIndex(o=>Math.abs(o.x-p.input.x)<=24&&Math.abs(o.y-p.input.y)<=24);
  const o=this.ore[i];
  if(!o||distance(o,p)>88||!this.clear(p,o))return this.hint(p,'Подойди к руде и наведи на неё кирку');
  if(p.rock!==i){p.rock=i;p.hits=0}
  p.mine=this.tick+RATE;p.hits++;
  this.effects.push([1,p.id,o.x,o.y]);
  if(p.hits===(o.k===1?4:2)){p.bag[o.k]++;p.hits=0;this.hint(p,'+1 '+['железо','золото','сера'][o.k])}
 }
 clear(a,b){
  const steps=Math.ceil(distance(a,b)/10);
  for(let j=1;j<steps;j++)if(this.walls.has(tile(a.x+(b.x-a.x)*j/steps,a.y+(b.y-a.y)*j/steps)))return false;
  return true;
 }
 damage(p,q,d){
  if(!q.hp||q.safe>this.tick||p.team===q.team)return;
  q.hp=Math.max(0,q.hp-d);
  if(!q.hp){q.dead=this.tick+100;p.kills++;this.drop(q)}
 }
 attack(p){
  if(p.weapon===0)return this.mine(p);
  if(this.tick<p.next)return;
  const dx=Math.cos(p.a),dy=Math.sin(p.a),bomb=p.weapon===3,k=p.weapon-1;
  if(bomb?!p.charges:!p.ammo[k])return this.hint(p,bomb?'Нет взрывчатки · C':'Нет патронов · C');
  p.safe=0;
  const range=bomb?Math.min(235,distance(p,p.input)):k?340:560;
  let length=range;
  for(let j=4;j<=range;j+=4)if(this.walls.has(tile(p.x+dx*j,p.y+dy*j))){length=j-4;break}
  if(bomb){
   const c={x:p.x+dx*length,y:p.y+dy*length};
   p.charges--;p.next=this.tick+24;
   this.effects.push([2,p.id,Math.round(c.x),Math.round(c.y)]);
   for(const q of this.units)if(distance(c,q)<106&&this.clear(c,q))this.damage(p,q,115);
   return;
  }
  p.ammo[k]--;p.next=this.tick+(k?6:3)+(p.user?0:4);
  let hit;
  for(const q of this.units){
   if(!q.hp||q.team===p.team)continue;
   const x=q.x-p.x,y=q.y-p.y,r=x*dx+y*dy;
   if(r>=0&&r<length&&Math.abs(x*dy-y*dx)<14){hit=q;length=r}
  }
  if(hit)this.damage(p,hit,p.user?(k?27:19)+p.levels[k]*5:10);
  this.effects.push([0,p.id,Math.round(p.x+dx*length),Math.round(p.y+dy*length)]);
 }
 move(p,x,y){
  const speed=(this.flags[1-p.team].held===p.id?6:p.user?8:7)/Math.max(1,Math.hypot(x,y));
  const free=(a,b)=>!this.walls.has(tile(a-11,b-11))&&!this.walls.has(tile(a+11,b-11))&&!this.walls.has(tile(a-11,b+11))&&!this.walls.has(tile(a+11,b+11));
  if(free(p.x+x*speed,p.y))p.x+=x*speed;
  if(free(p.x,p.y+y*speed))p.y+=y*speed;
 }
 // Shared breadth-first paths keep groups moving around walls without per-bot path searches.
 path(p,goal){
  const dest=tile(goal.x,goal.y),here=tile(p.x,p.y);
  if(dest===here)return goal;
  let field=this.fields.get(dest);
  if(!field){
   if(this.fields.size>=60)this.fields.clear();
   field=new Int16Array(W*H);field[dest]=dest;
   const q=[dest];
   for(let j=0;j<q.length;j++){
    const a=q[j];
    for(const i of [a+1,a-1,a+W,a-W])if(!field[i]&&!this.walls.has(i)){field[i]=a;q.push(i)}
   }
   this.fields.set(dest,field);
  }
  const next=point(field[here]||here),mid=point(here);
  if(next.x===mid.x&&Math.abs(p.x-mid.x)>11)return mid;
  if(next.y===mid.y&&Math.abs(p.y-mid.y)>11)return mid;
  return next;
 }
 bot(p){
  const t=p.team,own=this.flags[t],enemy=this.flags[1-t],role=p.id%20;
  let goal=enemy;
  if(enemy.held===p.id)goal=bases[t];
  else if(role<4)goal=own.held>=0||own.back?own:point(tile(bases[t].x,bases[t].y)+(t?-1:1)*(2+role%2)+(role-3)*W);
  else if((own.held>=0||own.back)&&(role<10||enemy.held>=0&&role<17))goal=own;
  else if(enemy.held>=0){
   const i=tile(enemy.x,enemy.y)+(role%3-1)*W+(t?1:-1);
   goal=this.walls.has(i)?enemy:point(i);
  }
  else if(role%3&&Math.abs(p.x-bases[t].x)<W*CELL*.63){
   const lane=role%3===1?(t?28:4):(t?12:20);
   const near=Math.abs(p.x-bases[t].x)<CELL*9;
   goal=point((near?(t?42:14):(t?14:42))+lane*W);
  }
  if((this.tick+p.id)%5===0){
   let best=370;p.aim=-1;
   for(const q of this.units){
    if(!q.hp||q.team===t||q.safe>this.tick)continue;
    const d=distance(p,q);
    if(d<best&&this.clear(p,q)){best=d;p.aim=q.id;if(q.id===own.held)break}
   }
  }
  const q=this.units[p.aim],target=this.path(p,goal);
  let dx=target.x-p.x,dy=target.y-p.y;
  // Separate squadmates on open ground, keeping narrow passages traversable.
  if(Math.hypot(dx,dy)>15&&distance(p,goal)>50){
   for(const ally of this.units){
    if(ally===p||ally.team!==t||!ally.hp)continue;
    const ax=p.x-ally.x,ay=p.y-ally.y;
    if(ax*ax+ay*ay<400){dx+=ax*.35;dy+=ay*.35}
   }
  }
  if(Math.hypot(dx,dy)>5)this.move(p,dx,dy);
  if(q?.hp){
   if(this.tick>=p.next){
    p.a=Math.atan2(q.y-p.y,q.x-p.x)+(Math.random()-.5)*.28;
    if(!p.ammo[0])p.weapon=2;
    if(!p.ammo[1])return;
    this.attack(p);
   }
  }else p.a=Math.atan2(dy,dx);
 }
 step(){
  this.tick++;
  if(this.end){if(this.tick>=this.end)this.reset();return}
  for(const p of this.units){
   if(!p.hp){if(this.tick>=p.dead)this.spawn(p);continue}
   if(!p.user){this.bot(p);continue}
   const a=p.input;
   if(!a||this.tick-a.time>8)continue;
   p.a=a.a;p.weapon=a.weapon;this.move(p,a.dx,a.dy);
   if(a.fire)this.attack(p);
  }
  this.flagTick();
  if(Math.max(...this.score)>=3||this.tick>=LIMIT)this.end=this.tick+160;
 }
 snapshot(){
  const round=Math.round;
  return {t:'frame',tick:this.tick,score:this.score,flags:this.flags,end:this.end,
   seconds:Math.max(0,Math.ceil((LIMIT-this.tick)/RATE)),notice:this.until>this.tick?this.notice:'',
   units:this.units.map(p=>[round(p.x),round(p.y),round(p.a*100),p.hp,p.weapon,p.user?.name||'',Math.max(0,p.dead-this.tick),p.safe>this.tick?1:0]),
   effects:this.effects.splice(0)};
 }
}

export function createFlagHub(verify){
 const clients=new Map(),waiting=new Map();
 function release(p){
  waiting.delete(p.user.id);
  p.offline=false;game.leave(p);
  if(!clients.size&&!waiting.size){clearInterval(timer);game=null;timer=null}
 }
 let game,timer;
 function counts(){return [0,1].map(t=>game.units.filter(p=>p.team===t&&p.user).length)}
 function update(){
  game.step();
  if(game.tick%2)return;
  const state=game.snapshot();
  for(const [socket,p] of clients){
   if(socket.readyState!==1||socket.bufferedAmount>64000)continue;
   socket.send(JSON.stringify({...state,me:{bag:p.bag,ammo:p.ammo,levels:p.levels,charges:p.charges,kills:p.kills,caps:p.caps,
    hits:p.hits,rock:p.rock,mine:Math.max(0,p.mine-game.tick),hint:p.expires>game.tick?p.feedback:''}}));
  }
 }
 return function attach(socket){
  let user,p,resumable=false,busy=false,closed=false,last=0,budget=90;
  const timeout=setTimeout(()=>socket.close(4401,'auth timeout'),15000);
  timeout.unref?.();
  socket.on('error',()=>socket.close());
  socket.on('close',()=>{
   closed=true;clearTimeout(timeout);
   if(!clients.delete(socket))return;
   if(!resumable)return release(p);
   // A disconnected player cannot move, shoot or keep possession of a flag.
   game.drop(p);p.input=null;p.offline=true;
   const expiry=setTimeout(()=>release(p),20000);
   expiry.unref?.();waiting.set(user.id,{p,expiry});
  });
  socket.on('message',async raw=>{
   const now=Date.now();
   if(now-last>=1000){budget=90;last=now}
   if(--budget<0||raw.length>5000||closed||busy)return;
   let m;try{m=JSON.parse(raw)}catch{return}
   if(!m)return;
   if(!user){
    if(m.t!=='auth'||typeof m.token!=='string')return;
    busy=true;
    try{user=await verify(m.token)}catch{socket.close(4401);return}
    if(closed||socket.readyState!==1)return;
    busy=false;clearTimeout(timeout);
    socket.send(JSON.stringify({t:'lobby',counts:game?counts():[0,0],recipes}));
    return;
   }
   if(!p){
    if(m.t!=='join'||![0,1].includes(m.team))return;
    game??=new Arena();
    const saved=waiting.get(user.id);
    if(saved){
     clearTimeout(saved.expiry);waiting.delete(user.id);
     saved.p.offline=false;
     if(saved.p.team===m.team)p=saved.p;
     else game.leave(saved.p);
    }
    if(!p)p=game.join(user,m.team);
    resumable=m.resume===true;
    if(!p){socket.send(JSON.stringify({t:'busy',counts:counts()}));return}
    clearTimeout(timeout);clients.set(socket,p);
    socket.send(JSON.stringify({t:'map',id:p.id,w:W,h:H,cell:CELL,bases,ore:game.ore,walls:[...game.walls]}));
    if(!timer){timer=setInterval(update,1000/RATE);timer.unref?.()}
    return;
   }
   if(m.t==='leave'){resumable=false;socket.close(1000);return}
   if(m.t==='craft'){game.craft(p,m.id);return}
   if(game.end||!p.hp||m.t!=='input'||![m.dx,m.dy,m.a,m.x,m.y].every(Number.isFinite)||![0,1,2,3].includes(m.weapon))return;
   const pending=p.input?.time===game.tick&&p.input.fire;
   p.input={time:game.tick,dx:Math.sign(m.dx),dy:Math.sign(m.dy),a:m.a,x:m.x,y:m.y,fire:m.fire===true||!!pending,weapon:m.weapon};
  });
 };
}
