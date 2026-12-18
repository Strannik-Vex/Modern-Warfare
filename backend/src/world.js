// Immutable world geometry, generated once and reused by all clients.
const T=32,CH=16,CS=T*CH,WT=384,WP_=WT*T;
function hash(x,y,s){let h=(x*374761393+y*668265263+(s|0)*1442695041)|0;h=(h^(h>>>13))*1274126177|0;return((h^(h>>>16))>>>0)/4294967296}
function rng(s){let a=s>>>0;return()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function vn(x,y,s){const xi=Math.floor(x),yi=Math.floor(y),u=x-xi,v=y-yi,a=hash(xi,yi,s),b=hash(xi+1,yi,s),c=hash(xi,yi+1,s),d=hash(xi+1,yi+1,s),su=u*u*(3-2*u),sv=v*v*(3-2*v);return a+(b-a)*su+(c-a)*sv+(a-b-c+d)*su*sv}
const POI={base:[192,344,20],med:[160,322,11],town:[335,192,26],ind:[48,192,26],vill:[192,192,22],chk:[192,105,14],ebase:[192,40,18]};
const sectorSeed=(sx,sy)=>(Math.imul(sx,73856093)^Math.imul(sy,19349663))|0;
function baseTile(x,y,SEC){if(x<0||y<0||x>=WT||y>=WT)return 2;
 if(Math.abs(x-(112+Math.sin(y/17)*7))<3)return Math.abs(y-192)<3?1:2;
 if(Math.abs(y-192)<2||Math.abs(x-192)<2)return 1;
 return vn(x/9,y/9,5+SEC)>.62?3:0}
function zone(tx,ty,SEC){for(const k in POI){const p=POI[k];if(Math.hypot(tx-p[0],ty-p[1])<p[2])return k}return baseTile(tx,ty,SEC)==3?'forest':'rural'}
function freeRect(c,x,y,w,h,SEC){for(const o of c.o)if(o.t=='b'&&Math.abs(o.x-x)<(o.w+w)/2+14&&Math.abs(o.y-y)<(o.h+h)/2+14)return 0;
 for(const[px,py]of[[x-w/2,y-h/2],[x+w/2,y-h/2],[x-w/2,y+h/2],[x+w/2,y+h/2],[x,y]]){const t=baseTile(px/T|0,py/T|0,SEC);if(t==1||t==2)return 0}return 1}
function generateChunk(cx,cy,SEC){const c={cx,cy,o:[]},seed=cx*7919+cy*104729+3+SEC*977;let steps=0;const random=rng(seed),r=()=>{steps++;return random()},ox=c.cx*CS,oy=c.cy*CS,z=zone(c.cx*CH+8,c.cy*CH+8,SEC);
 const range=(a,b)=>a+r()*(b-a),choose=a=>a[Math.floor(r()*a.length)];const ps=()=>[ox+40+r()*(CS-80),oy+40+r()*(CS-80)];
 const nt=z=='forest'?26:z=='rural'?5:z=='vill'?3:z=='town'?2:0;
 for(let i=0;i<nt;i++){const[x,y]=ps(),t=baseTile(x/T|0,y/T|0,SEC);if(t==0||t==3)c.o.push({t:'t',x,y,r:range(11,17)})}
 for(let i=0;i<3;i++){const[x,y]=ps();if(baseTile(x/T|0,y/T|0,SEC)<2)c.o.push({t:'r',x,y,r:range(7,12)})}
 const nb={town:12,ind:8,vill:9,chk:2,med:0,base:4,ebase:4}[z]||0;
 for(let i=0;i<nb*3;i++){const w=z=='ind'?range(300,420):range(190,300),h=z=='ind'?range(210,290):range(150,220),[x,y]=ps();if((z=='base'||z=='ebase')&&Math.hypot(x-POI[z][0]*T,y-POI[z][1]*T)<460)continue;
  if(x-w/2<ox+8||x+w/2>ox+CS-8||y-h/2<oy+8||y+h/2>oy+CS-8||!freeRect(c,x,y,w,h,SEC))continue;
  const id=c.cx+','+c.cy+','+i,mh=z=='ind'?600:350;const initialHp=z=='vill'?mh*range(.05,.6):mh;let hp=initialHp;
  c.o.push({t:'b',id,x,y,w,h,hp,mhp:mh,col:choose(['#8a7a62','#7d8077','#9a8466','#6d7a6a'])});for(let q=0;q<3;q++)if(r()<.55)c.o.push({t:'l',x:x+(r()-.5)*(w-44),y:y+(r()-.5)*(h-44)-6,k:choose(['ammo','med','mat','gren','water','cash','cash']),n:1})}
 if(z=='med'&&Math.floor(POI.med[0]*T/CS)==c.cx&&Math.floor(POI.med[1]*T/CS)==c.cy)c.o.push({t:'b',id:'hosp',x:POI.med[0]*T,y:POI.med[1]*T-170,w:340,h:190,hp:900,mhp:900,col:'#cfd2c8',hosp:1});
 if(z=='base'||z=='chk'||z=='ebase'){const p=POI[z];for(let a=0;a<6.28;a+=.16){const x=p[0]*T+Math.cos(a)*p[2]*T*.7,y=p[1]*T+Math.sin(a)*p[2]*T*.7;if(x>=ox&&x<ox+CS&&y>=oy&&y<oy+CS&&(z!='base'||(a<2.8||a>3.4))&&baseTile(x/T|0,y/T|0,SEC)<2)c.o.push({t:'s',x,y,w:34,h:16,hp:120,mhp:120})}}

 const tiles=Array.from({length:CH*CH},(_,i)=>baseTile(cx*CH+(i%CH),cy*CH+Math.floor(i/CH),SEC)).join('');return {cx,cy,o:c.o,tiles,seedAfter:(seed+Math.imul(steps,0x6D2B79F5))>>>0};}

const MAX_CHUNKS=1440,MAX_TERRAINS=8;
const chunks=new Map(),terrains=new Map();
function validSector(v){return Number.isInteger(v)&&Math.abs(v)<=10000}
function lru(map,key,create,max){if(map.has(key)){const v=map.get(key);map.delete(key);map.set(key,v);return v}const value=create();map.set(key,value);while(map.size>max)map.delete(map.keys().next().value);return value}
export function worldChunk(sx,sy,cx,cy){if(!validSector(sx)||!validSector(sy)||!Number.isInteger(cx)||!Number.isInteger(cy)||cx<0||cy<0||cx>=WT/CH||cy>=WT/CH)return null;return lru(chunks,`${sx},${sy},${cx},${cy}`,()=>generateChunk(cx,cy,sectorSeed(sx,sy)),MAX_CHUNKS)}
export function worldTiles(sx,sy){if(!validSector(sx)||!validSector(sy))return null;return lru(terrains,`${sx},${sy}`,()=>{const sec=sectorSeed(sx,sy),runs=[];let last=-1,n=0;for(let y=0;y<WT;y++)for(let x=0;x<WT;x++){const t=baseTile(x,y,sec);if(t===last)n++;else{if(n)runs.push(n*4+last);last=t;n=1}}if(n)runs.push(n*4+last);return runs},MAX_TERRAINS)}
export const tileAt=(sx,sy,x,y)=>baseTile(x,y,sectorSeed(sx,sy));
