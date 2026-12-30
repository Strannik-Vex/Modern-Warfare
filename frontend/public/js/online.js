
// Server records and existing online player display (from the current GitHub project).
if (location.protocol === "http:" || location.protocol === "https:") {
// Грузится ПОСЛЕ кода игры: отправка результатов + мультиплеер (призраки других игроков).
(() => {
  if (!window.MWF || !MWF.tok()) return;

  // ---- результаты забега ----
  let sent = false, t0 = Date.now(), base = { kill: 0, evac: 0, resc: 0, build: 0, sup: 0 };
  const submit = (keepalive) => {
    if (sent || typeof cnt === 'undefined' || !cnt) return;
    sent = true;
    MWF.api('/scores', 'POST', {
      kills: cnt.kill - base.kill, evac: cnt.evac - base.evac, resc: cnt.resc - base.resc,
      build: cnt.build - base.build, sup: cnt.sup - base.sup,
      spec: typeof P !== 'undefined' && P ? P.spec : null, duration: ((Date.now() - t0) / 1000) | 0,
    }, keepalive).catch(() => {});
  };
  const wrap = (name, before) => {
    const orig = window[name]; if (typeof orig !== 'function') return;
    window[name] = function () { before(); return orig.apply(this, arguments); };
  };
  wrap('die', () => submit(false));
  wrap('newGame', () => { sent = false; t0 = Date.now(); base = { kill: 0, evac: 0, resc: 0, build: 0, sup: 0 }; });
  wrap('respawn', () => { sent = false; t0 = Date.now(); base = { ...cnt }; });
  addEventListener('pagehide', () => { if (typeof st !== 'undefined' && st === 'play') submit(true); });

  // Presence v2: synchronized remote player, squad, vehicle and sector. The game remains client-simulated.
  const palette=['#42b8ff','#ffb64c','#ac80ff','#37e2be','#ff74b8','#f1dc57','#61df73','#ff796f','#6a97ff','#b9dc64','#4db9bd','#d59aef','#ed9551','#78cad7','#de7b92','#c4c6ef'];
  const peers=new Map(), vehicleIds=new WeakMap();let nextVehicleId=1,ws,retry=1000,ready=false,stopped=false;
  const interpMs=105,staleMs=5000;
  let world=null,timeNonce=0,timeSent=0,timePending=0,lastTimeRequest=-Infinity;
  function syncWorld(m,half=0){if(!m||!Number.isFinite(m.ts)||!Number.isFinite(m.clock)||!['clear','rain','snow','fog','dust'].includes(m.wx))return;world={...m,anchor:performance.now()-Math.min(1000,Math.max(0,half))}}
  function worldTime(){if(!world)return null;const elapsed=Math.max(0,performance.now()-world.anchor),now=world.ts+elapsed;return {clock:(world.clock+elapsed/30000)%24,wx:now>=world.nextWeatherAt&&world.nextWx?world.nextWx:world.wx}}
  function requestTime(){if(!ready||ws?.readyState!==1)return;const now=performance.now();if(now-lastTimeRequest<2000)return;lastTimeRequest=now;timeSent=now;timePending=++timeNonce;ws.send(JSON.stringify({t:'time',nonce:timePending}))}

  function vid(v){if(!v)return 0;if(!vehicleIds.has(v))vehicleIds.set(v,nextVehicleId++);return vehicleIds.get(v)}
  const color=p=>palette[(Number(p.color)||0)%palette.length]||palette[0];
  const shadow=p=>color(p)+'a6';
  function takeActor(e,player=false){const veh=e.veh,ride=vid(veh),car=veh&&veh.k!=='fpv';return {uid:player?0:e.uid,x:Math.round(car?veh.x:e.x),y:Math.round(car?veh.y:e.y),a:+(e.a||0).toFixed(3),hp:Math.round(e.hp||0),sp:player?e.spec:e.k,w:player?e.w[e.cur]:e.w,pose:e.pose||0,ph:+(e.ph||0).toFixed(3),mvg:player?!!(keys[KB.up]||keys[KB.down]||keys[KB.left]||keys[KB.right]):!!e.mvg,fl:!!(e.fl>0),st:player?(e.dead?'d':''):e.st||'',pst:e.pst||'',col:e.col||'',call:player?'':(e.call||''),radio:!!e.radio,pmc:!!e.pmc,bl:!!e.bl,ride}}
  function snapshot(){if(typeof P==='undefined'||!P||!['play','pause','dead'].includes(st))return {t:'s',v:2,active:false};const squad=A.filter(e=>e.t==='a'&&!e.id&&!e.gone).slice(0,24);const vehicles=[...new Set([P.veh,...squad.map(e=>e.veh)].filter(Boolean))].slice(0,8).map(v=>({id:vid(v),k:v.k,x:Math.round(v.x),y:Math.round(v.y),a:+(v.a||0).toFixed(3),tur:+(v.tur||0).toFixed(3),hp:Math.round(v.hp||0),max:v.max||100,rec:!!v.rec,nv:!!v.nv}));return {t:'s',v:2,active:true,sx:SX,sy:SY,...takeActor(P,true),squad:squad.map(e=>takeActor(e)),vehicles}}
  // Dead reckoning: remote actors are drawn at "last known position + velocity * time since packet",
  // and any prediction error is blended away smoothly. No fixed interpolation delay, no stop-and-snap.
  const maxSpeed=520,maxLead=260,fixMs=130;
  function poseAt(t,now){const age=Math.max(0,now-t.at),ex=Math.min(age,maxLead)/1000,k=Math.exp(-age/fixMs),d=t.to,ta=Math.min(1,age/70);
    return {...d,x:d.x+t.vx*ex+t.ox*k,y:d.y+t.vy*ex+t.oy*k,a:t.fa+Math.atan2(Math.sin(d.a-t.fa),Math.cos(d.a-t.fa))*ta,ph:(d.ph||0)+(t.mv?Math.hypot(t.vx,t.vy)*ex*.09:0)}}
  function track(old,value,now,reset,ts){const t=Number.isFinite(ts)?ts:now;
    if(!old||reset)return {to:value,at:now,ts:t,vx:0,vy:0,ox:0,oy:0,fa:value.a,mv:false};
    const cur=poseAt(old,now),dt=(t-old.ts)/1000;let vx=0,vy=0;
    if(dt>=.03&&dt<.6){vx=(value.x-old.to.x)/dt;vy=(value.y-old.to.y)/dt;const sp=Math.hypot(vx,vy);if(sp>maxSpeed){vx*=maxSpeed/sp;vy*=maxSpeed/sp}}
    const far=Math.hypot(cur.x-value.x,cur.y-value.y)>500;
    return {to:value,at:now,ts:t,vx,vy,ox:far?0:cur.x-value.x,oy:far?0:cur.y-value.y,fa:cur.a,mv:Math.hypot(vx,vy)>5}}
  function accept(m){if(!m||typeof m.id!=='number')return;if(m.active===0||m.active===false){peers.delete(m.id);return}if(!Number.isFinite(m.x)||!Number.isFinite(m.y))return;const now=Date.now(),prior=peers.get(m.id),sx=m.sx||0,sy=m.sy||0,reset=!prior||prior.sx!==sx||prior.sy!==sy;if(prior&&m.seq&&prior.seq&&m.seq<=prior.seq)return;const p={id:m.id,n:m.n||'Союзник',color:Number.isFinite(m.color)?m.color:m.id%palette.length,sx,sy,seq:m.seq,seen:now,player:track(prior?.player,m,now,reset,m.ts),squad:new Map(),vehicles:new Map()};for(const a of m.squad||[])if(Number.isFinite(a.x)&&Number.isFinite(a.y))p.squad.set(a.uid,track(prior?.squad.get(a.uid),a,now,reset,m.ts));for(const v of m.vehicles||[])if(Number.isFinite(v.x)&&Number.isFinite(v.y))p.vehicles.set(v.id,track(prior?.vehicles.get(v.id),v,now,reset,m.ts));peers.set(m.id,p)}
  function connect(){if(stopped)return;const proto=location.protocol==='https:'?'wss':'ws';ws=new WebSocket(`${proto}://${location.host}/ws?room=main`);ws.onopen=()=>{retry=1000;ws.send(JSON.stringify({t:'auth',token:MWF.tok()}))};ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch{return}if(m.t==='hello'){myId=m.id;ready=true;syncWorld(m.world);lastTimeRequest=-Infinity;requestTime()}else if(m.t==='world'){if(m.nonce===timePending)syncWorld(m,(performance.now()-timeSent)/2)}else if(m.t==='s')accept(m);else if(m.t==='en')netEn(m);else if(m.t==='ev')netEv(m);else if(m.t==='l')peers.delete(m.id)};ws.onclose=e=>{ready=false;peers.clear();window.NETG=false;wasGuest=false;try{dropGhosts()}catch{}if(!stopped&&e.code!==4401)setTimeout(connect,retry=Math.min(retry*2,15000))};ws.onerror=()=>{};}
  connect();
  setInterval(()=>{if(ready&&ws?.readyState===1&&ws.bufferedAmount<32768){try{ws.send(JSON.stringify(snapshot()));requestTime()}catch{}}},60);
  addEventListener('pagehide',()=>{stopped=true;ws?.close()});
  function eachPeer(fn,sameSector=true){const now=Date.now();for(const [id,p] of peers){if(now-p.seen>staleMs){peers.delete(id);continue}if(!sameSector||p.sx===SX&&p.sy===SY)fn(p,now)}}
  function drawWorld(vis,sh){eachPeer((p,now)=>{const vs=new Map();for(const [id,v] of p.vehicles){const a=poseAt(v,now);vs.set(id,a);if(!vis(a))continue;g.save();g.fillStyle=shadow(p);g.beginPath();g.ellipse(a.x+3,a.y+5,a.k==='fpv'?16:40,a.k==='fpv'?13:24,a.a,0,Math.PI*2);g.fill();g.restore();drawV({...a,sp:0,team:null})}
    function actor(t,isPlayer){const a=poseAt(t,now),v=vs.get(a.ride);if(v&&v.k!=='fpv'){if(isPlayer&&vis(v))label(v,p.n,p,26);return}if(!vis(a)||!sh(a))return;const k=SPEC[a.sp]?a.sp:'assault';man({...a,k,t:'a',w:WPN[a.w]?a.w:SPEC[k].w[0],col:a.col||SPEC[k].c,uid:isPlayer?0:a.uid,netShadow:shadow(p),hit:0},false);if(isPlayer)label(a,p.n?`${p.n} · ${Math.round(a.hp)}%`:'Союзник',p,22)}
    for(const a of p.squad.values())actor(a,false);actor(p.player,true);
  })}
  function label(a,text,p,extra=22){g.save();g.font='11px Consolas';g.textAlign='center';const w=g.measureText(text).width;g.fillStyle='rgba(10,14,12,.78)';g.fillRect(a.x-w/2-3,a.y-extra-12,w+6,14);g.fillStyle=color(p);g.fillText(text,a.x,a.y-extra);g.restore()}
  function drawMap(ctx,k){eachPeer((p,now)=>{ctx.save();ctx.fillStyle=color(p);for(const v of p.vehicles.values()){const q=poseAt(v,now);ctx.strokeStyle=color(p);ctx.strokeRect(q.x*k-4,q.y*k-4,8,8)}for(const a of p.squad.values()){const q=poseAt(a,now);ctx.fillRect(q.x*k-2,q.y*k-2,4,4)}const q=poseAt(p.player,now);ctx.beginPath();ctx.arc(q.x*k,q.y*k,5,0,Math.PI*2);ctx.fill();ctx.font='12px Consolas';ctx.fillText(p.n,q.x*k+7,q.y*k-7);ctx.restore()})}
  function drawMiniMap(mp){eachPeer((p,now)=>{for(const a of p.squad.values())mp(poseAt(a,now),color(p));mp(poseAt(p.player,now),color(p))})}
  function drawStatus(){let others=[];eachPeer(p=>{if(p.sx!==SX||p.sy!==SY)others.push(`${p.n}: ${p.sx},${p.sy}`)},false);if(!others.length)return;g.save();g.font='12px Consolas';g.fillStyle='#cdd9e1';g.fillText('Другие сектора: '+others.slice(0,3).join(' · '),10,H-45);g.restore()}
  function visibleAllies(test){let count=0;eachPeer((p,now)=>{for(const t of [p.player,...p.squad.values()]){const a=poseAt(t,now),v=p.vehicles.get(a.ride);if(v&&v.to.k!=='fpv')continue;if(a.hp>0&&a.st!=='d'&&test(a))count++}});return count}
  function otherSectors(){const list=[];eachPeer(p=>{if(p.sx!==SX||p.sy!==SY)list.push(p.n+': ['+p.sx+', '+p.sy+']')},false);return list.length?' · Другие секторы: '+list.join('; '):''}
  // ===== Shared world: host-authoritative enemies, shot/explosion relay, friendly fire =====
  // The lowest connection id in a sector simulates enemies; everyone else renders "ghost" copies and
  // sends damage to the host. Shots and explosions are relayed so players can hurt each other.
  let myId=0,wasGuest=false,lastSec='',enTick=0,ownLocal={};const gE=new Map(),gV=new Map(),hitE=new Map(),hitV=new Map();let shotQ=[];
  const same=p=>p.sx===SX&&p.sy===SY&&Date.now()-p.seen<staleMs;
  const mates=()=>{const r=[];for(const p of peers.values())if(same(p))r.push(p);return r};
  const hostId=()=>{let h=myId;for(const p of mates())if(p.id<h)h=p.id;return h};
  const sendRaw=o=>{if(ready&&ws?.readyState===1&&ws.bufferedAmount<65536){try{ws.send(JSON.stringify(o))}catch{}}};
  const sendEv=(k,d,to)=>sendRaw({t:'ev',k,sx:SX,sy:SY,to:to||0,d});
  function promote(){
    for(const e of A)if(e.ghost){delete e.ghost;delete e.tr;e.hx=e.x;e.hy=e.y;e.wx=e.x;e.wy=e.y;e.tgt=null;e.mag=e.mag||30;e.cd=0;e.rideId=0}
    for(const v of V)if(v.ghost){delete v.ghost;delete v.tr;v.ai=1;v.drvA=null;v.pass=[];v.sh=99}
    for(const e of A)if(e.veh&&e.veh.team==='e'){const v=e.veh;if(!v.drvA)v.drvA=e;else v.pass.push(e)}
    gE.clear();gV.clear();let m=0;for(const e of A)m=Math.max(m,e.uid|0);if(typeof gid!=='undefined')gid=Math.max(gid,m+1)}
  function dropGhosts(){labSeen=false;A=A.filter(e=>!e.ghost);V=V.filter(v=>!v.ghost);gE.clear();gV.clear()}
  function roleTick(){const sec=SX+','+SY;if(sec!==lastSec){lastSec=sec;dropGhosts();wasGuest=false}
    const g=ready&&mates().length>0&&hostId()!==myId;if(g!==wasGuest){wasGuest=g;if(!g)promote()}window.NETG=g}
  function inRange(x,y,pts){for(const q of pts)if(Math.abs(q.x-x)<1700&&Math.abs(q.y-y)<1700)return true;return false}
  function sendEn(){const ms=mates();if(!ms.length)return;const now=Date.now(),pts=[...ms.map(p=>poseAt(p.player,now))];if(!P.dead)pts.push(P);if(!pts.length)return;
    const e=[],v=[];
    for(const o of A){if(o.t!=='e'||o.ghost||o.gone||(o.st==='d'&&bt-(o.dT||0)>8)||(!o.boss&&!inRange(o.x,o.y,pts)))continue;if(e.length>=140)break;
      e.push([o.uid,Math.round(o.x),Math.round(o.y),+(o.a||0).toFixed(2),Math.round(o.hp),o.st==='d'?2:o.st==='w'?1:0,o.k,o.w||'ar',+(o.ph||0).toFixed(2),(o.mvg?1:0)|(o.fl>0?2:0)|(o.off?4:0)|(o.raid?8:0)|(o.boss?16:0),o.veh?vid(o.veh):0,o.col||'',o.pose||0])}
    for(const w of V){if(w.team!=='e'||w.ghost||w.hp<=0||!inRange(w.x,w.y,pts))continue;if(v.length>=30)break;v.push([vid(w),w.k,Math.round(w.x),Math.round(w.y),+(w.a||0).toFixed(2),+(w.tur||0).toFixed(2),Math.round(w.hp),w.max||100])}
    const m={t:'en',e,v,lab:[LAB.cap?1:0,LAB.dead?1:0,Math.round(LAB.cp||0),LAB.g?1:0]};if(++enTick%10===0)m.own={...OWN};sendRaw(m)}
  let labSeen=false,bossT=0;
  function netLab(l){if(!Array.isArray(l)||l.length<3)return;const cap=l[0]?1:0,dead=l[1]?1:0;
    if(labSeen){if(cap&&!LAB.cap){P.money+=3000;P.mf=(P.mf||0)+3000;P.mfT=2.5;rep+=10;note('★ Лаборатория захвачена (+$3000)');note('☣ В северо-западном углу карты появился монстр. Наступила вечная ночь — пока он жив.')}
      if(dead&&!LAB.dead)note('★ Монстр повержен! Ночь отступает')}
    LAB.cap=cap;LAB.dead=dead;LAB.cp=+l[2]||0;LAB.g=l[3]?1:0;if(cap)LAB.found=1;labSeen=true}
  function netEn(m){if(!wasGuest||m.id!==hostId()||m.sx!==SX||m.sy!==SY)return;const now=Date.now(),seen=new Set(),seenV=new Set();netLab(m.lab);
    for(const a of m.v||[]){const [id,k,x,y,an,tur,hp,max]=a;if(!VHP[k])continue;seenV.add(id);let w=gV.get(id);
      if(!w){w=mkV(k,x,y);w.team='e';w.ghost=1;w.sh=99;w.gid=id;V.push(w);gV.set(id,w)}
      w.tr=track(w.tr,{x,y,a:an,ph:0,mvg:false},now,false,m.ts);w.k=k;w.hp=hp;w.max=max;w.tur=tur;if(!V.includes(w))V.push(w)}
    for(const [id,w] of gV)if(!seenV.has(id)){gV.delete(id);const i=V.indexOf(w);if(i>=0)V.splice(i,1)}
    for(const a of m.e||[]){const [uid,x,y,an,hp,sc,k,w,ph,fl,ride,col,pose]=a;seen.add(uid);let e=gE.get(uid);
      if(!e){e=mkA('e',x,y,'',{uid,ghost:1,k:SPEC[k]?k:'assault',w:WPN[w]?w:'ar',col:col||'#4a4c46',mag:30});gE.set(uid,e)}
      e.tr=track(e.tr,{x,y,a:an,ph,mvg:!!(fl&1)},now,false,m.ts);e.hp=hp;e.st=sc===2?'d':sc===1?'w':'';if(e.st==='d'&&!e.dT)e.dT=bt;e.pose=pose;e.off=fl&4?1:0;e.raid=fl&8?1:0;e.boss=fl&16?1:0;if(e.boss)e.mhp=5000;if(!A.includes(e))A.push(e);e.mvg=fl&1;if(fl&2)e.fl=.06;e.rideId=ride;e.w=WPN[w]?w:e.w}
    for(const [u,e] of gE)if(!seen.has(u)){gE.delete(u);const i=A.indexOf(e);if(i>=0)A.splice(i,1)}
    if(m.own)for(const k of Object.keys(m.own))if(OWN[k]!==undefined&&OWN[k]!==m.own[k]&&bt-(ownLocal[k]||-99)>6){OWN[k]=m.own[k];if(CP)CP[k]=0}}
  function ghostStep(dt){const now=Date.now();
    for(const w of gV.values()){const p=poseAt(w.tr,now);w.x=p.x;w.y=p.y;w.a=p.a}
    for(const e of gE.values()){const p=poseAt(e.tr,now);e.x=p.x;e.y=p.y;e.a=p.a;e.ph=p.ph;if(e.fl>0)e.fl-=dt;if(e.hit>0)e.hit-=dt;const v=e.rideId?gV.get(e.rideId):null;e.veh=v||null;if(v){e.x=v.x;e.y=v.y}}}
  function spawnNet(x,y,a,dmg,spd,rng,sp,pel,t,sound){if(BL.length>700)return;for(let i=0;i<Math.min(pel||1,12);i++){const an=a+(Math.random()-.5)*2*sp;BL.push({x:x+Math.cos(an)*18,y:y+Math.sin(an)*18,vx:Math.cos(an)*spd,vy:Math.sin(an)*spd,l:rng/Math.max(1,spd),d:dmg,t,o:null,net:1})}
    part(x+Math.cos(a)*24,y+Math.sin(a)*24,0,0,.06,'#ffd05a',7);snd(sound==='srs'||sound==='ssitp'?sound:'shot',x,y)}
  function netEv(m){const d=m.d||{};
    if(m.k==='rew'){const v=+d.m||0;if(v>0&&v<=5000){P.money+=v;P.mf=(P.mf||0)+v;P.mfT=2.5;P.kills++;cnt.kill++;qprog('kill');window.Bounty?.kill({off:d.off,boss:d.boss,merc:d.merc,tier:Math.max(0,Math.min(5,d.tier|0))});if(d.off)note('★ Вражеский офицер ликвидирован: +$1000')}return}
    if(m.sx!==SX||m.sy!==SY)return;
    if(m.k==='hit'){if(wasGuest)return;for(const [u,dm] of d.e||[]){const e=A.find(o=>o.uid===u&&o.t==='e'&&!o.ghost);if(e&&e.st!=='d'){e.lastBy=m.from;hurt(e,Math.min(+dm||0,250),'n')}}
      for(const [id,dm] of d.v||[]){const v=V.find(o=>o.team==='e'&&!o.ghost&&o.hp>0&&vid(o)===id);if(v)v.hp-=Math.min(+dm||0,400)}return}
    if(m.k==='sh'){for(const s of d.s||[]){const [ty,x,y,a,dmg,spd,rng,sp,pel,sound]=s;if(ty===1){if(m.from!==hostId()||!wasGuest)continue;spawnNet(x,y,a,dmg,spd,rng,sp,pel,'e',sound)}else spawnNet(x,y,a,dmg,spd,rng,sp,pel,'n')}return}
    if(m.k==='bm'){const x=+d.x,y=+d.y,r=Math.min(+d.r||0,400),dm=Math.min(+d.d||0,400);if(!Number.isFinite(x)||!Number.isFinite(y)||!r)return;window.NETBM=1;try{boom(x,y,r,dm,String(d.o||'p'))}finally{window.NETBM=0}}}
  function flush(){if(hitE.size||hitV.size){sendEv('hit',{e:[...hitE],v:[...hitV]},hostId());hitE.clear();hitV.clear()}
    if(shotQ.length){sendEv('sh',{s:shotQ.slice(0,40)});shotQ=[]}}
  setInterval(()=>{try{if(!ready)return;roleTick();if(!wasGuest)sendEn();flush()}catch{}},60);
  function netTick(dt){try{roleTick();if(!ready)return;if(wasGuest){A=A.filter(e=>e.t!=='e'||e.ghost);V=V.filter(v=>v.team!=='e'||v.ghost);ghostStep(dt);window.PG=[];const bb=A.find(e=>e.boss&&e.ghost&&e.st!=='d');if(bb){bossT-=dt;if(bossT<=0){bossT=.25;if(!P.dead&&!P.veh&&Math.hypot(P.x-bb.x,P.y-bb.y)<55)hurt(P,30,'e');for(const v of V)if(v.team!=='e'&&!v.ghost&&v.hp>0&&Math.hypot(v.x-bb.x,v.y-bb.y)<75)v.hp-=400}}}
    else{const now=Date.now(),l=[];for(const p of mates())if(p.player.st!=='d'){const q=poseAt(p.player,now);l.push({x:q.x,y:q.y,hp:q.hp||100,st:'',t:'a',peer:p.id,pose:q.pose|0,hit:0,veh:null,uid:-p.id})}window.PG=l}}catch{}}
  const anyMates=()=>ready&&mates().length>0;
  function netShot(x,y,a,w,t){if(!anyMates())return;if(t==='p')shotQ.push([0,Math.round(x),Math.round(y),+a.toFixed(3),w.dmg,w.spd,w.rng,+(w.sp||0).toFixed(3),w.pel||1]);else if(t==='e'&&!wasGuest)shotQ.push([1,Math.round(x),Math.round(y),+a.toFixed(3),w.dmg,w.spd,w.rng,+(w.sp||0).toFixed(3),w.pel||1,w.sound||0])}
  function netBoom(x,y,r,d,own){if(!anyMates())return;if(own==='p'||((own==='e'||own==='v')&&!wasGuest))sendEv('bm',{x:Math.round(x),y:Math.round(y),r,d,o:own})}
  function netHit(e,d){if(d>0)hitE.set(e.uid,(hitE.get(e.uid)||0)+d)}
  function netHitV(v,d){if(d>0&&v.gid)hitV.set(v.gid,(hitV.get(v.gid)||0)+d)}
  function netReward(by,m,e){if(!by||!ready)return false;sendEv('rew',{m,off:e.off?1:0,boss:e.boss?1:0,merc:e.merc?1:0,tier:e.tier|0},by);return true}
  function peersNear(x,y,r){if(!ready)return 0;let n=0;const now=Date.now();for(const p of mates()){const q=poseAt(p.player,now);if(p.player.to.st!=='d'&&Math.hypot(q.x-x,q.y-y)<r)n++;for(const a of p.squad.values()){const s=poseAt(a,now);if(Math.hypot(s.x-x,s.y-y)<r)n++}}return n}
  function ownFlip(k){ownLocal[k]=bt}
  window.MWFNet={tick:netTick,shot:netShot,boom:netBoom,hit:netHit,hitV:netHitV,reward:netReward,near:peersNear,ownFlip,drawWorld,drawMap,drawMiniMap,drawStatus,visibleAllies,worldTime,otherSectors};
})();

}
