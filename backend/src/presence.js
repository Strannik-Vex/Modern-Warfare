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
export function sanitizeSnapshot(m) {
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
// ---- Shared enemies (host-authoritative) and event relay ----
const cell=v=>typeof v==='number'?(Number.isFinite(v)?Math.round(v*1000)/1000:0):typeof v==='string'?v.slice(0,14):0;
export function sanitizeEn(m){
    if(!m||m.t!=='en')return null;
    const rows=(list,max,len)=>Array.isArray(list)?list.slice(0,max).filter(a=>Array.isArray(a)&&a.length>=6).map(a=>a.slice(0,len).map(cell)):[];
    const out={t:'en',e:rows(m.e,140,13),v:rows(m.v,30,9)};
    if(Array.isArray(m.lab)&&m.lab.length>=3)out.lab=m.lab.slice(0,4).map(x=>integer(x,0,100));
    if(m.own&&typeof m.own==='object'){out.own={};let n=0;for(const k of Object.keys(m.own)){if(++n>16)break;if(m.own[k]==='a'||m.own[k]==='e')out.own[k.replace(/[^\w]/g,'').slice(0,12)]=m.own[k]}}
    return out;
}
const EVENTS=new Set(['sh','bm','hit','rew']);
function clean(v,d=0){
    if(typeof v==='number')return Number.isFinite(v)?Math.round(v*1000)/1000:0;
    if(typeof v==='string')return v.slice(0,24);
    if(typeof v==='boolean')return v;
    if(Array.isArray(v)&&d<4)return v.slice(0,60).map(x=>clean(x,d+1));
    if(v&&typeof v==='object'&&d<4){const o={};let n=0;for(const k of Object.keys(v)){if(++n>12)break;o[k.slice(0,8)]=clean(v[k],d+1)}return o}
    return 0;
}
export function sanitizeEv(m){
    if(!m||m.t!=='ev'||!EVENTS.has(m.k))return null;
    return {t:'ev',k:m.k,sx:integer(m.sx,-10000,10000),sy:integer(m.sy,-10000,10000),to:Number.isInteger(m.to)?m.to:0,d:clean(m.d)};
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
    const send=(sock,msg)=>{try{if(sock.readyState===1 && (sock.bufferedAmount||0)<262144)sock.send(JSON.stringify(msg))}catch{}}
    const broadcast=(room,msg,except)=>{for(const [id,p] of room)if(id!==except)send(p.sock,msg)};
    function attach(sock,roomName,legacyToken) {
        let me=null,room=null,closed=false,authenticating=false;
        const code=typeof roomName==='string'?roomName.replace(/[^\w-]/g,'').slice(0,24)||'main':'main';
        const timeout=setTimeout(()=>{if(!me)sock.close(4401,'authentication required')},5000);timeout.unref?.();
        const authenticate=async(token)=>{
            if(authenticating||me||closed)return;authenticating=true;
            let user;try{if(typeof token!=='string'||token.length>4096)throw Error('token');user=await verify(token);if(!user||!user.id||!user.name)throw Error('user')}catch{sock.close(4401,'unauthorized');return}
            if(closed||sock.readyState!==1)return;
            room=rooms.get(code);if(!room){room=new Map();rooms.set(code,room)}
            if(room.size>=MAX_MEMBERS){sock.close(4429,'room full');return}
            const used=new Set([...room.values()].map(p=>p.color));let color=0;while(used.has(color))color++;
            me={sock,id:nextId++,name:short(user.name,36),color,last:0,lastTime:-Infinity,seq:0,snapshot:null};room.set(me.id,me);clearTimeout(timeout);
            send(sock,{t:'hello',id:me.id,room:code,players:room.size,color:me.color,v:2,shared:1,world:worldAt(clock())});
            for(const p of room.values())if(p!==me&&p.snapshot)send(sock,p.snapshot);
        };
        sock.on('message',raw=>{
            if(raw.length>65536)return;let m;try{m=JSON.parse(raw.toString())}catch{return}
            if(!me){if(m&&m.t==='auth')void authenticate(m.token);return}
            const now=clock();
            if(m?.t==='en'||m?.t==='ev'){
                const s=me.snapshot;if(!s||!s.active)return;
                if(m.t==='en'){
                    const isHost=![...room.values()].some(p=>p!==me&&p.snapshot&&p.snapshot.active&&p.snapshot.sx===s.sx&&p.snapshot.sy===s.sy&&p.id<me.id);
                    if(!isHost||now-(me.lastEn||-1e9)<30)return;const d=sanitizeEn(m);if(!d)return;me.lastEn=now;
                    broadcast(room,{...d,sx:s.sx,sy:s.sy,id:me.id,ts:now},me.id);return;
                }
                me.tok=Math.min(150,(me.tok??150)+(now-(me.tokAt??now))*.15);me.tokAt=now;if(me.tok<1)return;me.tok--;
                const d=sanitizeEv(m);if(!d)return;const out={...d,from:me.id};
                if(d.to){const t=room.get(d.to);if(t)send(t.sock,out)}else broadcast(room,out,me.id);return;
            }
            if(m?.t==='s'&&raw.length>16384)return;
            if(m?.t==='time'){if(now-me.lastTime>=1000){me.lastTime=now;send(sock,{t:'world',nonce:integer(m.nonce,0,2147483647),...worldAt(now)})}return}if(me.last&&now-me.last<50)return;
            const data=sanitizeSnapshot(m);if(!data)return;me.last=now;
            me.snapshot={...data,id:me.id,n:me.name,color:me.color,seq:++me.seq,ts:now};
            broadcast(room,me.snapshot,me.id);
        });
        sock.on('close',()=>{closed=true;clearTimeout(timeout);if(!me)return;room.delete(me.id);broadcast(room,{t:'l',id:me.id});if(!room.size)rooms.delete(code)});
        if(legacyToken)void authenticate(legacyToken);
    }
    return {attach,online:()=>[...rooms.values()].reduce((n,r)=>n+r.size,0)};
}
