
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
  let rtt=0,pingN=0,pingAt=0,players=1,typing=false,buf='',lastStr='',lastSend=-Infinity;const chatLog=[];
  let world=null,timeNonce=0,timeSent=0,timePending=0,lastTimeRequest=-Infinity;
  function syncWorld(m,half=0){if(!m||!Number.isFinite(m.ts)||!Number.isFinite(m.clock)||!['clear','rain','snow','fog','dust'].includes(m.wx))return;world={...m,anchor:performance.now()-Math.min(1000,Math.max(0,half))}}
  function worldTime(){if(!world)return null;const elapsed=Math.max(0,performance.now()-world.anchor),now=world.ts+elapsed;return {clock:(world.clock+elapsed/30000)%24,wx:now>=world.nextWeatherAt&&world.nextWx?world.nextWx:world.wx}}
  function requestTime(){if(!ready||ws?.readyState!==1)return;const now=performance.now();if(now-lastTimeRequest<2000)return;lastTimeRequest=now;timeSent=now;timePending=++timeNonce;ws.send(JSON.stringify({t:'time',nonce:timePending}))}

  function vid(v){if(!v)return 0;if(!vehicleIds.has(v))vehicleIds.set(v,nextVehicleId++);return vehicleIds.get(v)}
  const color=p=>palette[(Number(p.color)||0)%palette.length]||palette[0];
  const shadow=p=>color(p)+'a6';
  function takeActor(e,player=false){const veh=e.veh,ride=vid(veh),car=veh&&veh.k!=='fpv';return {uid:player?0:e.uid,x:Math.round(car?veh.x:e.x),y:Math.round(car?veh.y:e.y),a:+(e.a||0).toFixed(3),hp:Math.round(e.hp||0),sp:player?e.spec:e.k,w:player?e.w[e.cur]:e.w,pose:e.pose||0,ph:+(e.ph||0).toFixed(3),mvg:player?!!(keys[KB.up]||keys[KB.down]||keys[KB.left]||keys[KB.right]):!!e.mvg,fl:!!(e.fl>0),st:player?(e.dead?'d':''):e.st||'',pst:e.pst||'',col:e.col||'',call:player?'':(e.call||''),radio:!!e.radio,pmc:!!e.pmc,bl:!!e.bl,ride}}
  function snapshot(){if(typeof P==='undefined'||!P||!['play','pause','dead'].includes(st))return {t:'s',v:2,active:false};const squad=A.filter(e=>e.t==='a'&&!e.id&&!e.gone).slice(0,24);const vehicles=[...new Set([P.veh,...squad.map(e=>e.veh)].filter(Boolean))].slice(0,8).map(v=>({id:vid(v),k:v.k,x:Math.round(v.x),y:Math.round(v.y),a:+(v.a||0).toFixed(3),tur:+(v.tur||0).toFixed(3),hp:Math.round(v.hp||0),max:v.max||100,rec:!!v.rec,nv:!!v.nv}));return {t:'s',v:2,active:true,sx:SX,sy:SY,...takeActor(P,true),squad:squad.map(e=>takeActor(e)),vehicles}}
  function poseAt(track,now){const t=Math.min(1,Math.max(0,(now-track.at)/interpMs)),d=track.to,old=track.from;return {...d,x:old.x+(d.x-old.x)*t,y:old.y+(d.y-old.y)*t,a:old.a+Math.atan2(Math.sin(d.a-old.a),Math.cos(d.a-old.a))*t}}
  function track(old,value,now,reset){const current=old?poseAt(old,now):value;return {from:reset||Math.hypot(current.x-value.x,current.y-value.y)>500?value:current,to:value,at:now}}
  function accept(m){if(!m||typeof m.id!=='number')return;if(m.active===0||m.active===false){peers.delete(m.id);return}if(!Number.isFinite(m.x)||!Number.isFinite(m.y))return;const now=Date.now(),prior=peers.get(m.id),sx=m.sx||0,sy=m.sy||0,reset=!prior||prior.sx!==sx||prior.sy!==sy;if(prior&&m.seq&&prior.seq&&m.seq<=prior.seq)return;const p={id:m.id,n:m.n||'Союзник',color:Number.isFinite(m.color)?m.color:m.id%palette.length,sx,sy,seq:m.seq,seen:now,player:track(prior?.player,m,now,reset),squad:new Map(),vehicles:new Map()};for(const a of m.squad||[])if(Number.isFinite(a.x)&&Number.isFinite(a.y))p.squad.set(a.uid,track(prior?.squad.get(a.uid),a,now,reset));for(const v of m.vehicles||[])if(Number.isFinite(v.x)&&Number.isFinite(v.y))p.vehicles.set(v.id,track(prior?.vehicles.get(v.id),v,now,reset));peers.set(m.id,p)}
  function connect(){if(stopped)return;const proto=location.protocol==='https:'?'wss':'ws';ws=new WebSocket(`${proto}://${location.host}/ws?room=main`);ws.onopen=()=>{retry=1000;ws.send(JSON.stringify({t:'auth',token:MWF.tok()}))};ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch{return}if(m.t==='hello'){ready=true;players=m.players||1;lastStr='';syncWorld(m.world);lastTimeRequest=-Infinity;requestTime()}else if(m.t==='world'){if(m.nonce===timePending)syncWorld(m,(performance.now()-timeSent)/2)}else if(m.t==='s')accept(m);else if(m.t==='l'){peers.delete(m.id);players=m.players||players}else if(m.t==='j'){players=m.players||players;pushChat('★',(m.n||'Игрок')+' подключился',m.color)}else if(m.t==='pong'){rtt=Math.round(performance.now()-pingAt)}else if(m.t==='chat')pushChat(m.n,m.text,m.color)};ws.onclose=e=>{ready=false;peers.clear();if(!stopped&&e.code!==4401)setTimeout(connect,retry=Math.min(retry*2,15000)+Math.random()*400)};ws.onerror=()=>{};}
  connect();
  setInterval(()=>{if(!ready||ws?.readyState!==1||ws.bufferedAmount>=32768)return;try{const str=JSON.stringify(snapshot()),now=performance.now();if(str===lastStr&&now-lastSend<1000)return;lastStr=str;lastSend=now;ws.send(str);requestTime()}catch{}},100);
  setInterval(()=>{if(ready&&ws?.readyState===1){pingAt=performance.now();try{ws.send(JSON.stringify({t:'ping',n:++pingN}))}catch{}}},4000);
  function pushChat(n,text,col){chatLog.push({n:n||'Союзник',text:String(text||'').slice(0,120),col:palette[(Number(col)||0)%palette.length]||palette[0],at:Date.now()});if(chatLog.length>6)chatLog.shift()}
  // чат: Enter — открыть/отправить, Esc — отмена (перехват до игровых обработчиков)
  addEventListener('keydown',e=>{
    if(!typing){if(e.code==='Enter'&&!e.repeat&&ready&&typeof st!=='undefined'&&st==='play'&&!/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName||'')){typing=true;buf='';for(const k in keys)keys[k]=false;e.preventDefault();e.stopImmediatePropagation()}return}
    e.preventDefault();e.stopImmediatePropagation();
    if(e.code==='Enter'){const t=buf.trim();typing=false;buf='';if(t&&ws?.readyState===1)ws.send(JSON.stringify({t:'chat',text:t}))}
    else if(e.code==='Escape'){typing=false;buf=''}
    else if(e.code==='Backspace')buf=buf.slice(0,-1);
    else if(e.key&&e.key.length===1&&buf.length<120)buf+=e.key;
  },true);
  addEventListener('keyup',e=>{if(typing)e.stopImmediatePropagation()},true);
  addEventListener('pagehide',()=>{stopped=true;ws?.close()});
  function eachPeer(fn,sameSector=true){const now=Date.now();for(const [id,p] of peers){if(now-p.seen>staleMs){peers.delete(id);continue}if(!sameSector||p.sx===SX&&p.sy===SY)fn(p,now)}}
  function drawWorld(vis,sh){eachPeer((p,now)=>{const vs=new Map();for(const [id,v] of p.vehicles){const a=poseAt(v,now);vs.set(id,a);if(!vis(a))continue;g.save();g.fillStyle=shadow(p);g.beginPath();g.ellipse(a.x+3,a.y+5,a.k==='fpv'?16:40,a.k==='fpv'?13:24,a.a,0,Math.PI*2);g.fill();g.restore();drawV({...a,sp:0,team:null})}
    function actor(t,isPlayer){const a=poseAt(t,now),v=vs.get(a.ride);if(v&&v.k!=='fpv'){if(isPlayer&&vis(v))label(v,p.n,p,26);return}if(!vis(a)||!sh(a))return;const k=SPEC[a.sp]?a.sp:'assault';man({...a,k,t:'a',w:WPN[a.w]?a.w:SPEC[k].w[0],col:a.col||SPEC[k].c,uid:isPlayer?0:a.uid,netShadow:shadow(p),hit:0},false);if(isPlayer)label(a,p.n?`${p.n} · ${Math.round(a.hp)}%`:'Союзник',p,22)}
    for(const a of p.squad.values())actor(a,false);actor(p.player,true);
  })}
  function label(a,text,p,extra=22){g.save();g.font='11px Consolas';g.textAlign='center';const w=g.measureText(text).width;g.fillStyle='rgba(10,14,12,.78)';g.fillRect(a.x-w/2-3,a.y-extra-12,w+6,14);g.fillStyle=color(p);g.fillText(text,a.x,a.y-extra);g.restore()}
  function drawMap(ctx,k){eachPeer((p,now)=>{ctx.save();ctx.fillStyle=color(p);for(const v of p.vehicles.values()){const q=poseAt(v,now);ctx.strokeStyle=color(p);ctx.strokeRect(q.x*k-4,q.y*k-4,8,8)}for(const a of p.squad.values()){const q=poseAt(a,now);ctx.fillRect(q.x*k-2,q.y*k-2,4,4)}const q=poseAt(p.player,now);ctx.beginPath();ctx.arc(q.x*k,q.y*k,5,0,Math.PI*2);ctx.fill();ctx.font='12px Consolas';ctx.fillText(p.n,q.x*k+7,q.y*k-7);ctx.restore()})}
  function drawMiniMap(mp){eachPeer((p,now)=>{for(const a of p.squad.values())mp(poseAt(a,now),color(p));mp(poseAt(p.player,now),color(p))})}
  function drawChat(){const now=Date.now();g.save();g.font='12px Consolas';g.textAlign='left';if(ready){g.fillStyle=rtt>200?'#ff7a6a':rtt>100?'#f1dc57':'#8fe08a';g.fillText(`Сеть: ${rtt||'—'} мс · игроков: ${players}`,W-190,H-12)}
    let y=H-112;for(let i=chatLog.length-1;i>=0;i--){const c=chatLog[i],age=now-c.at;if(age>14000&&!typing)continue;const a=typing?1:Math.max(0,Math.min(1,(14000-age)/2000)),t=c.n+': '+c.text,w=g.measureText(t).width;g.globalAlpha=a;g.fillStyle='rgba(10,14,12,.6)';g.fillRect(8,y-12,w+8,16);g.fillStyle=c.col;g.fillText(t,12,y);y-=18}
    g.globalAlpha=1;if(typing){const t='> '+buf+(now%800<400?'_':''),w=Math.max(220,g.measureText(t).width+10);g.fillStyle='rgba(10,14,12,.85)';g.fillRect(8,H-130,w,18);g.fillStyle='#e8edd5';g.fillText(t,12,H-117)}g.restore()}
  function drawStatus(){drawChat();let others=[];eachPeer(p=>{if(p.sx!==SX||p.sy!==SY)others.push(`${p.n}: ${p.sx},${p.sy}`)},false);if(!others.length)return;g.save();g.font='12px Consolas';g.fillStyle='#cdd9e1';g.fillText('Другие сектора: '+others.slice(0,3).join(' · '),10,H-45);g.restore()}
  function visibleAllies(test){let count=0;eachPeer((p,now)=>{for(const t of [p.player,...p.squad.values()]){const a=poseAt(t,now),v=p.vehicles.get(a.ride);if(v&&v.to.k!=='fpv')continue;if(a.hp>0&&a.st!=='d'&&test(a))count++}});return count}
  function otherSectors(){const list=[];eachPeer(p=>{if(p.sx!==SX||p.sy!==SY)list.push(p.n+': ['+p.sx+', '+p.sy+']')},false);return list.length?' · Другие секторы: '+list.join('; '):''}
  window.MWFNet={drawWorld,drawMap,drawMiniMap,drawStatus,visibleAllies,worldTime,otherSectors};
})();

}
