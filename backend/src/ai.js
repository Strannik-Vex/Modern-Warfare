import { worldChunk, tileAt } from './world.js';
const CS=512, LIMIT=12288;
const finite=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const clamp=(v,min,max,fallback)=>Number.isFinite(v)?Math.max(min,Math.min(max,v)):fallback;
const validPoint=(x,y)=>finite(x,0,LIMIT)&&finite(y,0,LIMIT);
function wall(o,x,y,r=0){const dx=Math.abs(x-o.x),dy=y-o.y,hw=o.w/2,hh=o.h/2;if(dx>=hw+r||Math.abs(dy)>=hh+r)return false;if(dx<hw-10-r&&Math.abs(dy)<hh-10-r)return false;if(dy>0&&dx<24)return false;return true}
// Advisory AI planner. The existing game still applies the returned targets and moves locally.
// All input is bounded; one request shares a cached immutable world with other clients.
export function planAI(m,sx,sy){
 if(!m||!Number.isInteger(sx)||!Number.isInteger(sy)||Math.abs(sx)>10000||Math.abs(sy)>10000)return [];
 const actors=[],byId=new Map(),damage=new Map(),built=new Map(),smoke=[];
 if(Array.isArray(m.damage))for(const d of m.damage.slice(0,96))if(Array.isArray(d)&&typeof d[0]==='string'&&d[0].length<32&&Number.isFinite(d[1]))damage.set(d[0],d[1]);
 if(Array.isArray(m.built))for(const b of m.built.slice(0,80)){if(!Array.isArray(b)||!['s','w','b'].includes(b[0])||!validPoint(b[1],b[2])||!finite(b[3],1,512)||!finite(b[4],1,512))continue;const x=b[1],y=b[2],key=Math.floor(x/CS)+','+Math.floor(y/CS),arr=built.get(key)||[];arr.push({t:b[0],x,y,w:b[3],h:b[4],hp:clamp(b[5],0,2000,100)});built.set(key,arr)}
 if(Array.isArray(m.smoke))for(const z of m.smoke.slice(0,12))if(Array.isArray(z)&&validPoint(z[0],z[1])&&finite(z[2],1,250))smoke.push({x:z[0],y:z[1],r:z[2]});
 if(Array.isArray(m.actors))for(const a of m.actors.slice(0,170)){if(!Array.isArray(a)||!Number.isInteger(a[0])||a[0]<1||byId.has(a[0])||!Number.isInteger(a[1])||a[1]<0||a[1]>5||!validPoint(a[2],a[3])||!finite(a[4],0,2000))continue;const v={id:a[0],side:a[1],x:a[2],y:a[3],hp:a[4],st:typeof a[5]==='string'?a[5]:'',det:clamp(a[6],0,1,1)};actors.push(v);byId.set(v.id,v)}
 const localChunks=new Map();
 function objects(cx,cy){const key=cx+','+cy;if(localChunks.has(key))return localChunks.get(key);const ch=worldChunk(sx,sy,cx,cy);if(!ch)return [];const arr=ch.o.filter(o=>o.t!=='l').map(o=>o.id&&damage.has(o.id)?{...o,hp:damage.get(o.id)}:o).concat(built.get(key)||[]);localChunks.set(key,arr);return arr}
 function near(x,y,r,fn){for(let cx=Math.floor((x-r)/CS);cx<=Math.floor((x+r)/CS);cx++)for(let cy=Math.floor((y-r)/CS);cy<=Math.floor((y+r)/CS);cy++)for(const o of objects(cx,cy))if(fn(o))return true;return false}
 let rays=0;
 function los(a,b){if(++rays>1000)return false;const mx=(a.x+b.x)/2,my=(a.y+b.y)/2;for(const s of smoke)if(Math.hypot(s.x-mx,s.y-my)<s.r)return false;const n=Math.floor(Math.hypot(b.x-a.x,b.y-a.y)/20);for(let i=1;i<n;i++){const x=a.x+(b.x-a.x)*i/n,y=a.y+(b.y-a.y)*i/n;if(near(x,y,2,o=>o.t==='b'&&o.hp>0?wall(o,x,y):o.t==='s'&&Math.abs(o.x-x)<o.w/2&&Math.abs(o.y-y)<o.h/2))return false}return true}
 function blocked(x,y,r){if(!validPoint(x,y)||tileAt(sx,sy,x/32|0,y/32|0)===2)return true;return near(x,y,r+30,o=>o.t==='t'||o.t==='r'?Math.hypot(o.x-x,o.y-y)<o.r+r:o.t==='b'&&o.hp>0?wall(o,x,y,r):(o.t==='s'||o.t==='w')&&Math.abs(o.x-x)<o.w/2+r&&Math.abs(o.y-y)<o.h/2+r)}
 const vis=clamp(m.vis,.2,1,1),shot=m.shot===1||m.shot===2?m.shot:0;
 const grid=new Map();
 for(const a of actors){const k=(a.x>>8)+','+(a.y>>8);let arr=grid.get(k);if(!arr)grid.set(k,arr=[]);arr.push(a)}
 const results=[];
 if(!Array.isArray(m.q))return results;
 for(const id of m.q.slice(0,96)){const e=byId.get(id);if(!e||e.hp<=0||e.st||![1,2].includes(e.side)||rays>=1000)continue;
 const candidates=[],det=(e.side===2?430:480)*vis;
 for(let x=(e.x>>8)-3;x<=(e.x>>8)+3;x++)for(let y=(e.y>>8)-3;y<=(e.y>>8)+3;y++)for(const a of grid.get(x+','+y)||[]){
  if(a===e||a.hp<=0||a.st==='d')continue;
  if(e.side===2){if(!(a.side===1&&a.st!=='w'||a.side===5||a.side===0&&a.det>0))continue}
  else if(a.side!==2&&a.side!==4)continue;
  let range=det;if(a.side===0)range*=a.det;if(shot&&shot!==e.side&&e.side===2)range=Math.max(range,600);
  const d2=(a.x-e.x)**2+(a.y-e.y)**2;if(d2<range*range)candidates.push([d2,a]);
 }
 candidates.sort((a,b)=>a[0]-b[0]);let target=null;for(const [,a] of candidates){if(los(e,a)){target=a;break}if(rays>=1000)break}
 if(rays>=1000)break;
 if(!target){results.push([id,0]);continue}
 const result=[id,target.id];
 if(e.hp<55){let best=null,bd=Infinity;for(let i=0;i<8;i++){const an=i*.785,p={x:e.x+Math.cos(an)*70,y:e.y+Math.sin(an)*70};if(blocked(p.x,p.y,9))continue;if(!los(p,target)){const d=Math.hypot(p.x-e.x,p.y-e.y);if(d<bd){bd=d;best=p}}}if(best)result.push(Math.round(best.x),Math.round(best.y));else result.push(null,null)}
 results.push(result);
 }
 return results;
}
