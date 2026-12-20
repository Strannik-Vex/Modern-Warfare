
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
  function connect(){if(stopped)return;const proto=location.protocol==='https:'?'wss':'ws';ws=new WebSocket(`${proto}://${location.host}/ws?room=main`);ws.onopen=()=>{retry=1000;ws.send(JSON.stringify({t:'auth',token:MWF.tok()}))};ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch{return}if(m.t==='hello'){ready=true;syncWorld(m.world);lastTimeRequest=-Infinity;requestTime()}else if(m.t==='world'){if(m.nonce===timePending)syncWorld(m,(performance.now()-timeSent)/2)}else if(m.t==='s')accept(m);else if(m.t==='l')peers.delete(m.id)};ws.onclose=e=>{ready=false;peers.clear();if(!stopped&&e.code!==4401)setTimeout(connect,retry=Math.min(retry*2,15000))};ws.onerror=()=>{};}
  connect();
  setInterval(()=>{if(ready&&ws?.readyState===1&&ws.bufferedAmount<32768){try{ws.send(JSON.stringify(snapshot()));requestTime()}catch{}}},80);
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
  window.MWFNet={drawWorld,drawMap,drawMiniMap,drawStatus,visibleAllies,worldTime,otherSectors};
})();

}
