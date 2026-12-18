import {worldChunk,worldTiles} from './world.js';
import {planAI} from './ai.js';
// Authoritative room membership and sanitized client-owned presence snapshots.
// This layer synchronizes visual presence, not combat/world simulation.
const LIMIT = 12288;
const MAX_MEMBERS = 16, MAX_SQUAD = 24, MAX_VEHICLES = 8;
const CLASSES = new Set(['assault','sniper','medic','eng','scout','mg','press']);
const WEAPONS = new Set(['ar','smg','pst','snp','mg','sg','glk','dgl','mp5','p90','m4','scr','rpk','vss','aa12','m82']);
const VEHICLES = new Set(['amb','jeep','truck','apc','tank','fpv','uaz','buggy','tech','bmp']);
const STATES = new Set(['','w','d','c']);
const number = (value, min, max, fallback = 0) => typeof value === 'number' && Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
const integer = (value, min, max, fallback = 0) => Math.round(number(value,min,max,fallback));
const angle = v => number(v,-10000,10000);
const short = (v,len) => typeof v==='string'?v.slice(0,len):'';
const flag = v => v===true||v===1?1:0;
function actor(m,root=false) {
    if (!m || typeof m !== 'object' || typeof m.x !== 'number' || !Number.isFinite(m.x) || typeof m.y !== 'number' || !Number.isFinite(m.y)) return null;
    const sp = CLASSES.has(m.sp)?m.sp:'assault';
    return {uid:root?0:integer(m.uid,0,2147483647),x:number(m.x,0,LIMIT),y:number(m.y,0,LIMIT),a:angle(m.a),hp:number(m.hp,0,100,100),sp,
        w:WEAPONS.has(m.w)?m.w:'pst',pose:integer(m.pose,0,2),ph:angle(m.ph),mvg:flag(m.mvg),fl:flag(m.fl),radio:flag(m.radio),pmc:flag(m.pmc),bl:flag(m.bl),
        st:STATES.has(m.st)?m.st:'',pst:STATES.has(m.pst)?m.pst:'',col:typeof m.col==='string'&&/^#[0-9a-f]{6}$/i.test(m.col)?m.col:'',
        call:short(m.call,36),ride:integer(m.ride,0,2147483647)};
}
const ACTOR_FIELDS=['uid','x','y','a','hp','sp','w','pose','ph','mvg','fl','radio','pmc','bl','st','pst','col','call','ride'];
const VEH_FIELDS=['id','k','x','y','a','tur','hp','max','rec','nv'];
const unpack=(a,fields)=>Array.isArray(a)?Object.fromEntries(fields.map((k,i)=>[k,a[i]])):null;
const pack=(a,fields)=>fields.map(k=>a[k]??0);
export function compactSnapshot(m){return {t:'s3',v:3,active:m.active,sx:m.sx,sy:m.sy,id:m.id,n:m.n,color:m.color,seq:m.seq,ts:m.ts,p:pack(m,ACTOR_FIELDS),s:m.squad.map(a=>pack(a,ACTOR_FIELDS)),vh:m.vehicles.map(a=>pack(a,VEH_FIELDS))}}
export function sanitizeSnapshot(m) {
    if(m?.t==='s3'){const a=unpack(m.p,ACTOR_FIELDS);m={t:'s',active:m.active,sx:m.sx,sy:m.sy,...a,squad:Array.isArray(m.s)?m.s.slice(0,MAX_SQUAD).map(x=>unpack(x,ACTOR_FIELDS)):[],vehicles:Array.isArray(m.vh)?m.vh.slice(0,MAX_VEHICLES).map(x=>unpack(x,VEH_FIELDS)):[]}}
    if (!m || m.t!=='s') return null;
    if(m.active===false||m.active===0) return {t:'s',v:2,active:0,sx:0,sy:0,x:0,y:0,a:0,hp:0,sp:'assault',squad:[],vehicles:[]};
    const p=actor(m,true);if(!p)return null;
    const squad=[],seen=new Set();
    if(Array.isArray(m.squad)) for(const a of m.squad.slice(0,MAX_SQUAD)){const v=actor(a);if(!v||seen.has(v.uid))continue;seen.add(v.uid);squad.push(v)}
    const vehicles=[],ids=new Set();
    if(Array.isArray(m.vehicles))for(const v of m.vehicles.slice(0,MAX_VEHICLES)){
        if(!v||!VEHICLES.has(v.k)||!Number.isFinite(v.x)||!Number.isFinite(v.y))continue;
        const id=integer(v.id,1,2147483647);if(ids.has(id))continue;ids.add(id);
        vehicles.push({id,k:v.k,x:number(v.x,0,LIMIT),y:number(v.y,0,LIMIT),a:angle(v.a),tur:angle(v.tur),hp:number(v.hp,0,2000,100),max:number(v.max,1,2000,100),rec:flag(v.rec),nv:flag(v.nv)});
    }
    return {t:'s',v:2,active:1,sx:integer(m.sx,-10000,10000),sy:integer(m.sy,-10000,10000),...p,squad,vehicles};
}
const DAY_MS=720000, WEATHER_MS=120000;
const weatherFor=slot=>['clear','rain','clear','fog','clear','snow','clear','dust'][((slot%8)+8)%8];
export function worldAt(ts) {
    const slot=Math.floor(ts/WEATHER_MS);
    return {ts,clock:((ts%DAY_MS+DAY_MS)%DAY_MS)/30000,wx:weatherFor(slot),
        nextWeatherAt:(slot+1)*WEATHER_MS,nextWx:weatherFor(slot+1)};
}
export function createPresenceHub({verify,clock=Date.now}) {
    const rooms=new Map();let nextId=1;
    const send=(sock,msg)=>{try{if(sock.readyState===1&&(sock.bufferedAmount||0)<262144)sock.send(typeof msg==='string'?msg:JSON.stringify(msg))}catch{}}
    const broadcast=(room,msg,except)=>{const wire=JSON.stringify(msg);for(const [id,p] of room)if(id!==except)send(p.sock,wire)};
    const same=(a,b)=>a?.active&&b?.active&&a.sx===b.sx&&a.sy===b.sy;
    const zone=m=>({t:'zone',id:m.id,n:m.n,color:m.color,active:m.active,sx:m.sx,sy:m.sy,seq:m.seq,ts:m.ts});
    function sendPresence(to,m){if(to.proto<3)send(to.sock,m);else send(to.sock,same(to.snapshot,m)?compactSnapshot(m):zone(m))}
    function publish(room,m,except,changed){const full=JSON.stringify(m),compact=JSON.stringify(compactSnapshot(m)),status=JSON.stringify(zone(m));for(const [id,p] of room){if(id===except)continue;if(p.proto<3)send(p.sock,full);else if(same(p.snapshot,m))send(p.sock,compact);else if(changed||m.seq%20===0)send(p.sock,status)}}
    function attach(sock,roomName,legacyToken) {
        let me=null,room=null,closed=false,authenticating=false;
        const code=typeof roomName==='string'?roomName.replace(/[^\w-]/g,'').slice(0,24)||'main':'main';
        const timeout=setTimeout(()=>{if(!me)sock.close(4401,'authentication required')},5000);timeout.unref?.();
        const authenticate=async(token,version=2)=>{
            if(authenticating||me||closed)return;authenticating=true;
            let user;try{if(typeof token!=='string'||token.length>4096)throw Error('token');user=await verify(token);if(!user||!user.id||!user.name)throw Error('user')}catch{sock.close(4401,'unauthorized');return}
            if(closed||sock.readyState!==1)return;
            room=rooms.get(code);if(!room){room=new Map();rooms.set(code,room)}
            if(room.size>=MAX_MEMBERS){sock.close(4429,'room full');return}
            const used=new Set([...room.values()].map(p=>p.color));let color=0;while(used.has(color))color++;
            me={sock,id:nextId++,name:short(user.name,36),color,proto:version===3?3:2,last:-Infinity,lastTime:-Infinity,lastChunks:-Infinity,lastTerrain:-Infinity,lastAI:-Infinity,seq:0,snapshot:null};room.set(me.id,me);clearTimeout(timeout);
            send(sock,{t:'hello',id:me.id,room:code,players:room.size,color:me.color,v:me.proto,world:worldAt(clock())});
            for(const p of room.values())if(p!==me&&p.snapshot)sendPresence(me,p.snapshot);
        };
        sock.on('message',raw=>{
            if(raw.length>16384)return;let m;try{m=JSON.parse(raw.toString())}catch{return}
            if(!me){if(m&&m.t==='auth')void authenticate(m.token,m.v);return}
            const now=clock();
            if(m?.t==='time'){if(now-me.lastTime>=1000){me.lastTime=now;send(sock,{t:'world',nonce:integer(m.nonce,0,2147483647),...worldAt(now)})}return}
            if(m?.t==='chunks'||m?.t==='terrain'||m?.t==='ai'){
              if(me.proto<3)return;
              const sx=m.sx,sy=m.sy,current=me.snapshot;
              if(!Number.isInteger(sx)||!Number.isInteger(sy)||Math.abs(sx)>10000||Math.abs(sy)>10000||(current?.active?(sx!==current.sx||sy!==current.sy):(sx!==0||sy!==0)))return;
              if(m.t==='chunks'){if(now-me.lastChunks<250||!Array.isArray(m.cells))return;me.lastChunks=now;const items=[],seen=new Set();for(const xy of m.cells.slice(0,24)){if(!Array.isArray(xy))continue;const key=xy[0]+','+xy[1];if(seen.has(key))continue;seen.add(key);const data=worldChunk(sx,sy,xy[0],xy[1]);if(data)items.push(data)}send(sock,{t:'chunks',sx,sy,items});return}
              if(m.t==='terrain'){if(now-me.lastTerrain<1500)return;me.lastTerrain=now;send(sock,{t:'terrain',sx,sy,runs:worldTiles(sx,sy)});return}
              if(!current?.active||now-me.lastAI<240)return;me.lastAI=now;
              send(sock,{t:'ai',sx,sy,seq:integer(m.seq,0,2147483647),items:planAI(m,sx,sy)});return;
            }
            if(now-me.last<(me.proto===3?38:65))return;
            const data=sanitizeSnapshot(m);if(!data)return;me.last=now;
            const old=me.snapshot,changed=!old||old.active!==data.active||old.sx!==data.sx||old.sy!==data.sy;
            me.snapshot={...data,id:me.id,n:me.name,color:me.color,seq:++me.seq,ts:now};
            publish(room,me.snapshot,me.id,changed);
            if(me.proto===3&&changed)for(const p of room.values())if(p!==me&&p.snapshot)sendPresence(me,p.snapshot);
        });
        sock.on('close',()=>{closed=true;clearTimeout(timeout);if(!me)return;room.delete(me.id);broadcast(room,{t:'l',id:me.id});if(!room.size)rooms.delete(code)});
        if(legacyToken)void authenticate(legacyToken);
    }
    return {attach,online:()=>[...rooms.values()].reduce((n,r)=>n+r.size,0)};
}
