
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

  // v3: compact presence, server-timestamped interpolation, sector interest, world and AI services.
  const palette=['#42b8ff','#ffb64c','#ac80ff','#37e2be','#ff74b8','#f1dc57','#61df73','#ff796f','#6a97ff','#b9dc64','#4db9bd','#d59aef','#ed9551','#78cad7','#de7b92','#c4c6ef'];
  const fields=['uid','x','y','a','hp','sp','w','pose','ph','mvg','fl','radio','pmc','bl','st','pst','col','call','ride'];
  const vfields=['id','k','x','y','a','tur','hp','max','rec','nv'];
  const pack=(a,f)=>f.map(k=>a[k]??0),unpack=(a,f)=>Object.fromEntries(f.map((k,i)=>[k,a[i]]));
  const peers=new Map(),vehicleIds=new WeakMap();let nextVehicleId=1,ws,retry=1000,ready=false,stopped=false,proto=2;
  const clockNow=()=>performance.now(),clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),angle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a)),round=x=>Math.round(x*10)/10;
  let world=null,offset=null,timeNonce=0,timeSent=0,timePending=0,lastTimeRequest=-Infinity;
  const serverNow=()=>offset===null?Date.now():clockNow()+offset;
  function syncWorld(m,half=0){if(!m||!Number.isFinite(m.ts)||!Number.isFinite(m.clock)||!['clear','rain','snow','fog','dust'].includes(m.wx))return;const want=m.ts+clamp(half,0,1000)-clockNow();offset=offset===null?want:offset+clamp((want-offset)*.35,-30,30);world=m}
  function worldTime(){if(!world)return null;const now=serverNow(),elapsed=now-world.ts;return {clock:((world.clock+elapsed/30000)%24+24)%24,wx:now>=world.nextWeatherAt&&world.nextWx?world.nextWx:world.wx}}
  function send(m){if(!ready||ws?.readyState!==1||(ws.bufferedAmount||0)>=32768)return false;try{ws.send(JSON.stringify(m));return true}catch{return false}}
  function requestTime(){const now=clockNow();if(now-lastTimeRequest<2000)return;const nonce=++timeNonce;if(send({t:'time',nonce})){lastTimeRequest=now;timeSent=now;timePending=nonce}}
  function vid(v){if(!v)return 0;if(!vehicleIds.has(v))vehicleIds.set(v,nextVehicleId++);return vehicleIds.get(v)}
  const color=p=>palette[(Number(p.color)||0)%palette.length]||palette[0],shadow=p=>color(p)+'a6';
  function takeActor(e,player=false){const veh=e.veh,ride=vid(veh),car=veh&&veh.k!=='fpv';return {uid:player?0:e.uid,x:round(car?veh.x:e.x),y:round(car?veh.y:e.y),a:+(e.a||0).toFixed(3),hp:Math.round(e.hp||0),sp:player?e.spec:e.k,w:player?e.w[e.cur]:e.w,pose:e.pose||0,ph:+Math.atan2(Math.sin(e.ph||0),Math.cos(e.ph||0)).toFixed(3),mvg:player?!!(keys[KB.up]||keys[KB.down]||keys[KB.left]||keys[KB.right]):!!e.mvg,fl:!!(e.fl>0),st:player?(e.dead?'d':''):e.st||'',pst:e.pst||'',col:e.col||'',call:player?'':(e.call||''),radio:!!e.radio,pmc:!!e.pmc,bl:!!e.bl,ride}}
  function snapshot(){
    if(typeof P==='undefined'||!P||!['play','pause','dead'].includes(st))return {t:'s',v:2,active:false};
    const squad=A.filter(e=>e.t==='a'&&!e.id&&!e.gone).slice(0,24),vehicles=[...new Set([P.veh,...squad.map(e=>e.veh)].filter(Boolean))].slice(0,8).map(v=>({id:vid(v),k:v.k,x:round(v.x),y:round(v.y),a:+(v.a||0).toFixed(3),tur:+(v.tur||0).toFixed(3),hp:Math.round(v.hp||0),max:v.max||100,rec:!!v.rec,nv:!!v.nv}));
    return {t:'s',v:2,active:true,sx:SX,sy:SY,...takeActor(P,true),squad:squad.map(e=>takeActor(e)),vehicles}
  }
  function compact(m){return m.active?{t:'s3',active:1,sx:m.sx,sy:m.sy,p:pack(m,fields),s:m.squad.map(a=>pack(a,fields)),vh:m.vehicles.map(a=>pack(a,vfields))}:{t:'s3',active:0}}
  function decode(m){if(m.t!=='s3')return m;return {...m,t:'s',...unpack(m.p||[],fields),squad:(m.s||[]).map(a=>unpack(a,fields)),vehicles:(m.vh||[]).map(v=>unpack(v,vfields))}}
  function accept(m){
    if(!m||typeof m.id!=='number')return;if(m.active===0||m.active===false){peers.delete(m.id);return}
    const now=clockNow(),prior=peers.get(m.id),sx=m.sx||0,sy=m.sy||0,isZone=m.t==='zone',seq=m.seq||0;
    if(prior&&seq&&prior.seq&&seq<prior.seq)return;
    const reset=!prior||prior.sx!==sx||prior.sy!==sy;
    if(prior&&seq&&prior.seq===seq&&!reset&&!isZone&&prior.frames.length)return;
    const p=reset?{id:m.id,frames:[],delay:110,interval:50,jitter:0,lastArrival:now,lastTs:0,display:null}:prior;
    Object.assign(p,{n:m.n||'Союзник',color:Number.isFinite(m.color)?m.color:m.id%palette.length,sx,sy,seq,seen:now});p.cache=null;
    if(isZone){p.frames.length=0;p.display=null;peers.set(m.id,p);return}
    if(!Number.isFinite(m.x)||!Number.isFinite(m.y))return;
    let ts=Number.isFinite(m.ts)?m.ts:serverNow();if(p.frames.length){
      const interval=clamp(ts-p.lastTs,15,500),jitter=Math.abs((now-p.lastArrival)-interval);
      p.interval=p.interval*.85+interval*.15;p.jitter=p.jitter*.85+Math.min(250,jitter)*.15;
      const desired=clamp(p.interval*1.7+20+p.jitter*2.2,100,280);p.delay=p.delay*.88+desired*.12;
      ts=Math.max(ts,p.frames.at(-1).ts+1)
    }
    p.frames.push({ts,player:m,squad:new Map((m.squad||[]).filter(a=>Number.isFinite(a.x)&&Number.isFinite(a.y)).map(a=>[a.uid,a])),vehicles:new Map((m.vehicles||[]).filter(v=>Number.isFinite(v.x)&&Number.isFinite(v.y)).map(v=>[v.id,v]))});
    while(p.frames.length>18)p.frames.shift();p.lastTs=ts;p.lastArrival=now;peers.set(m.id,p);
  }
  function interpolateActor(a,b,t,dt){
    if(!a)return b;if(!b)return a;const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),teleport=d>500||a.ride!==b.ride||a.st!==b.st;
    if(teleport)return t<1?a:b;
    let ratio=t;if(t>1){const speed=d/Math.max(1,dt)*1000;ratio=(b.st==='d'||b.st==='w'||speed>1000||d<.05)?1:1+Math.min(t-1,100/Math.max(1,dt))}
    const r={...b,x:a.x+dx*ratio,y:a.y+dy*ratio,a:a.a+angle(a.a,b.a)*Math.min(1,ratio)};
    if(Number.isFinite(a.ph)&&Number.isFinite(b.ph))r.ph=a.ph+angle(a.ph,b.ph)*ratio;
    if(Number.isFinite(a.tur)&&Number.isFinite(b.tur))r.tur=a.tur+angle(a.tur,b.tur)*Math.min(1,ratio);
    return r
  }
  function sample(p,now){
    if(!p.frames.length)return null;
    if(p.cache&&now-p.cache.at<5)return p.cache.value;
    const fs=p.frames,target=serverNow()-p.delay,min=fs[0].ts,max=fs.at(-1).ts+100;
    let stamp=clamp(target,min,max);
    if(p.display!==null){const elapsed=clamp(now-p.drawAt,0,300);stamp=Math.max(p.display,Math.min(stamp,p.display+elapsed*1.35+2));stamp=clamp(stamp,min,max)}
    p.display=stamp;p.drawAt=now;let left=fs[0],right=fs[0];
    for(let i=1;i<fs.length;i++){left=fs[i-1];right=fs[i];if(stamp<=right.ts)break}
    const duration=Math.max(1,right.ts-left.ts),t=left===right?1:Math.max(0,(stamp-left.ts)/duration),value={player:interpolateActor(left.player,right.player,t,duration),squad:new Map(),vehicles:new Map()};
    for(const k of ['squad','vehicles']){const a=left[k],b=right[k],base=t<1?a:b;for(const [id,v] of base)value[k].set(id,interpolateActor(a.get(id)||v,b.get(id)||v,t,duration))}
    p.cache={at:now,value};return value
  }
  const chunks=new Map(),pendingChunks=new Map(),terrains=new Map(),pendingTerrain=new Map();
  const chunkKey=(sx,sy,cx,cy)=>[sx,sy,cx,cy].join(','),sectorKey=(sx,sy)=>sx+','+sy;
  const trim=(m,n)=>{while(m.size>n)m.delete(m.keys().next().value)};
  let preloadAt=-Infinity;
  function receiveChunks(m){if(!Array.isArray(m.items))return;for(const c of m.items){if(!c||!Array.isArray(c.o)||typeof c.tiles!=='string'||c.tiles.length!==256||!Number.isFinite(c.seedAfter))continue;const k=chunkKey(m.sx,m.sy,c.cx,c.cy);chunks.set(k,c);pendingChunks.delete(k)}trim(chunks,240)}
  function receiveTerrain(m){if(!Array.isArray(m.runs))return;const a=new Uint8Array(384*384);let i=0;for(const code of m.runs){if(!Number.isInteger(code)||code<4)return;const n=code>>2,t=code&3;if(n<=0||i+n>a.length)return;a.fill(t,i,i+n);i+=n}if(i!==a.length)return;const key=sectorKey(m.sx,m.sy);terrains.set(key,a);pendingTerrain.delete(key);trim(terrains,4)}
  function preload(now){if(proto!==3||now-preloadAt<300)return;preloadAt=now;
    const active=P&&['play','pause','dead'].includes(st),sx=active?SX:0,sy=active?SY:0,focus=active?(P.veh?.k==='fpv'?P.veh:P):{x:POI.base[0]*T,y:POI.base[1]*T},cx=Math.floor(focus.x/CS),cy=Math.floor(focus.y/CS),cells=[];
    const sk=sectorKey(sx,sy);if(!terrains.has(sk)&&now-(pendingTerrain.get(sk)??-Infinity)>4000&&send({t:'terrain',sx,sy}))pendingTerrain.set(sk,now);
    for(let x=Math.max(0,cx-4);x<=Math.min(23,cx+4);x++)for(let y=Math.max(0,cy-4);y<=Math.min(23,cy+4);y++){const k=chunkKey(sx,sy,x,y);if(!chunks.has(k)&&now-(pendingChunks.get(k)??-Infinity)>2500)cells.push([x,y,(x-cx)**2+(y-cy)**2,k])}
    cells.sort((a,b)=>a[2]-b[2]);const batch=cells.slice(0,24);if(batch.length&&send({t:'chunks',sx,sy,cells:batch.map(c=>[c[0],c[1]])}))for(const c of batch)pendingChunks.set(c[3],now);trim(pendingChunks,300)
  }
  function getChunk(sx,sy,cx,cy){return chunks.get(chunkKey(sx,sy,cx,cy))||null}
  function getTerrain(sx,sy){return terrains.get(sectorKey(sx,sy))||null}
  const aiIds=new WeakMap(),aiRequests=new Map();let aiId=1,aiSeq=0,aiLast=-Infinity,aiLatest=0,aiPlans=new Map(),aiSector='';
  function aid(e){if(!aiIds.has(e))aiIds.set(e,aiId++);return aiIds.get(e)}
  function requestAI(now){
    if(proto!==3||!P||st!=='play'||pan||P.dead||now-aiLast<270)return;aiLast=now;
    const sk=sectorKey(SX,SY);if(sk!==aiSector){aiSector=sk;aiPlans.clear();aiRequests.clear()}
    const refs=new Map(),actors=[],q=[];
    function add(e,side,det=1){if(!e||e.gone||!Number.isFinite(e.x)||!Number.isFinite(e.y)||refs.has(aid(e)))return;const id=aid(e);refs.set(id,e);actors.push([id,side,round(e.x),round(e.y),Math.round(e.hp||0),e.st||'',det])}
    add(P,0,P.veh||P.dead?0:(P.pose===2?.45:P.pose===1?.7:1)*(SPEC[P.spec].stealth||1)*(P.inb?.55:1));
    const candidates=A.filter(e=>e.st!=='d'&&!e.gone&&Math.hypot(e.x-P.x,e.y-P.y)<GF[S.gfx].sim+750).sort((a,b)=>dist(a,P)-dist(b,P)).slice(0,140);
    for(const e of candidates)add(e,e.t==='a'?1:e.t==='e'?2:3);
    for(const v of V.filter(v=>v.team==='e'&&v.hp>0&&['fpv','jeep','buggy','tech','truck'].includes(v.k)&&dist(v,P)<2500).slice(0,14))add(v,4);
    for(const u of TU.filter(u=>u.hp>0&&dist(u,P)<2500).slice(0,12))add(u,5);
    for(const e of act)if((e.t==='a'||e.t==='e')&&!e.st&&refs.has(aid(e)))q.push(aid(e));
    const damage=[...bhp].filter(([id])=>{const [x,y]=String(id).split(',').map(Number);return Math.abs(x*CS-P.x)<2600&&Math.abs(y*CS-P.y)<2600}).slice(0,96);
    const structures=built.filter(b=>['s','w','b'].includes(b[0])&&Math.hypot(b[1]-P.x,b[2]-P.y)<2300).slice(0,80);
    const seq=++aiSeq,m={t:'ai',sx:SX,sy:SY,seq,actors,q:q.slice(0,96),damage,built:structures,smoke:SM.slice(0,12).map(s=>[round(s.x),round(s.y),s.r]),vis:(dark()>.4?.6:1)*(wx==='fog'?.6:wx==='rain'?.85:1),shot:bt-shot.t<3?(shot.team==='e'?2:1):0};
    if(q.length&&send(m)){aiRequests.set(seq,{refs,sk,at:now});trim(aiRequests,5)}
  }
  function receiveAI(m){const req=aiRequests.get(m.seq);if(!req||m.seq<aiLatest||req.sk!==sectorKey(SX,SY)||!Array.isArray(m.items))return;aiLatest=m.seq;const now=clockNow(),plans=new Map();for(const row of m.items){if(!Array.isArray(row)||!req.refs.has(row[0]))continue;const target=row[1]?req.refs.get(row[1]):null,cover=row.length>=4?(Number.isFinite(row[2])&&Number.isFinite(row[3])?{x:row[2],y:row[3]}:null):undefined;plans.set(req.refs.get(row[0]),{target:target||null,cover,at:now})}aiPlans=plans;for(const k of aiRequests.keys())if(k<=m.seq)aiRequests.delete(k)}
  function aiTarget(e){if(!ready||aiSector!==sectorKey(SX,SY))return undefined;const p=aiPlans.get(e);if(!p||clockNow()-p.at>850)return undefined;const t=p.target;return t&&(t.hp<=0||t.st==='d'||t.gone)?null:t}
  function aiCover(e,t){if(!ready||aiSector!==sectorKey(SX,SY))return undefined;const p=aiPlans.get(e);return p&&p.target===t&&clockNow()-p.at<=650?p.cover:undefined}
  function connect(){
    if(stopped)return;const scheme=location.protocol==='https:'?'wss':'ws';ws=new WebSocket(`${scheme}://${location.host}/ws?room=main`);
    ws.onopen=()=>{retry=1000;ws.send(JSON.stringify({t:'auth',token:MWF.tok(),v:3}))};
    ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch{return}if(m.t==='hello'){ready=true;proto=m.v===3?3:2;syncWorld(m.world);lastTimeRequest=-Infinity;requestTime();preloadAt=-Infinity;preload(clockNow())}else if(m.t==='world'){if(m.nonce===timePending)syncWorld(m,(clockNow()-timeSent)/2)}else if(['s','s3','zone'].includes(m.t))accept(decode(m));else if(m.t==='l')peers.delete(m.id);else if(m.t==='chunks')receiveChunks(m);else if(m.t==='terrain')receiveTerrain(m);else if(m.t==='ai')receiveAI(m)};
    ws.onclose=e=>{ready=false;peers.clear();aiPlans.clear();offset=null;pendingChunks.clear();pendingTerrain.clear();if(!stopped&&e.code!==4401)setTimeout(connect,retry=Math.min(retry*2,15000))};ws.onerror=()=>{};
  }
  connect();let lastState=-Infinity,lastActive=null;
  setInterval(()=>{if(!ready)return;const now=clockNow(),m=snapshot(),interval=proto===3?48:95;
    if((m.active&&(now-lastState>=interval)||m.active!==lastActive||now-lastState>=1000)&&send(proto===3?compact(m):m)){lastState=now;lastActive=m.active}
    requestTime();preload(now);requestAI(now)
  },50);
  addEventListener('pagehide',()=>{stopped=true;ws?.close()});
  function eachPeer(fn,sameSector=true){const now=clockNow();for(const [id,p] of peers){if(now-p.seen>6000){peers.delete(id);continue}if(!sameSector||p.sx===SX&&p.sy===SY)fn(p,now)}}
  function drawWorld(vis,sh){eachPeer((p,now)=>{const s=sample(p,now);if(!s)return;const vs=s.vehicles;
    for(const a of vs.values()){if(!vis(a))continue;g.save();g.fillStyle=shadow(p);g.beginPath();g.ellipse(a.x+3,a.y+5,a.k==='fpv'?16:40,a.k==='fpv'?13:24,a.a,0,Math.PI*2);g.fill();g.restore();drawV({...a,sp:0,team:null})}
    function actor(a,isPlayer){const v=vs.get(a.ride);if(v&&v.k!=='fpv'){if(isPlayer&&vis(v))label(v,p.n,p,26);return}if(!vis(a)||!sh(a))return;const k=SPEC[a.sp]?a.sp:'assault';man({...a,k,t:'a',w:WPN[a.w]?a.w:SPEC[k].w[0],col:a.col||SPEC[k].c,uid:isPlayer?0:a.uid,netShadow:shadow(p),hit:0},false);if(isPlayer)label(a,`${p.n} · ${Math.round(a.hp)}%`,p,22)}
    for(const a of s.squad.values())actor(a,false);actor(s.player,true);
  })}
  function label(a,text,p,extra=22){g.save();g.font='11px Consolas';g.textAlign='center';const w=g.measureText(text).width;g.fillStyle='rgba(10,14,12,.78)';g.fillRect(a.x-w/2-3,a.y-extra-12,w+6,14);g.fillStyle=color(p);g.fillText(text,a.x,a.y-extra);g.restore()}
  function drawMap(ctx,k){eachPeer((p,now)=>{const s=sample(p,now);if(!s)return;ctx.save();ctx.fillStyle=color(p);ctx.strokeStyle=color(p);for(const v of s.vehicles.values())ctx.strokeRect(v.x*k-4,v.y*k-4,8,8);for(const a of s.squad.values())ctx.fillRect(a.x*k-2,a.y*k-2,4,4);const q=s.player;ctx.beginPath();ctx.arc(q.x*k,q.y*k,5,0,Math.PI*2);ctx.fill();ctx.font='12px Consolas';ctx.fillText(p.n,q.x*k+7,q.y*k-7);ctx.restore()})}
  function drawMiniMap(mp){eachPeer((p,now)=>{const s=sample(p,now);if(!s)return;for(const a of s.squad.values())mp(a,color(p));mp(s.player,color(p))})}
  function otherSectors(){const list=[];eachPeer(p=>{if(p.sx!==SX||p.sy!==SY)list.push(p.n+': ['+p.sx+', '+p.sy+']')},false);return list.length?' · Другие секторы: '+list.join('; '):''}
  function drawStatus(){const s=otherSectors();if(!s)return;g.save();g.font='12px Consolas';g.fillStyle='#cdd9e1';g.fillText(s.slice(3,120),10,H-45);g.restore()}
  function visibleAllies(test){let count=0;eachPeer((p,now)=>{const s=sample(p,now);if(!s)return;for(const a of [s.player,...s.squad.values()]){const v=s.vehicles.get(a.ride);if(v&&v.k!=='fpv')continue;if(a.hp>0&&a.st!=='d'&&test(a))count++}});return count}
  window.MWFNet={drawWorld,drawMap,drawMiniMap,drawStatus,visibleAllies,worldTime,otherSectors,getChunk,getTerrain,aiTarget,aiCover};
})();
}
