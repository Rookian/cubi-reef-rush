// Everything solid: seabed, boulders, corals, the ship and the bodies of large animals. Swimmers ask here before they move.
import * as T from 'three'
import {smooth} from './noise.js'
import {ground,middle,base,WRECK} from './world.js'

const {max,min,abs,hypot,floor,sign}=Math,CELL=4
export function createSpace(world){
 const grid=new Map(),key=(x,z)=>x*4096+z,add=(o,x,z,r)=>{for(let i=floor((x-r)/CELL);i<=floor((x+r)/CELL);i++)for(let j=floor((z-r)/CELL);j<=floor((z+r)/CELL);j++){const k=key(i,j);(grid.get(k)||grid.set(k,[]).get(k)).push(o)}}
 for(const m of world.boulders){const e=m.elements,sx=hypot(e[0],e[1],e[2]),sy=hypot(e[4],e[5],e[6]),sz=hypot(e[8],e[9],e[10]);if(max(sx,sy,sz)<.3)continue;add({inv:m.clone().invert().elements,s:min(sx,sy,sz)},e[12],e[14],max(sx,sy,sz)*1.2+1.5)}
 const fill=colonies=>{const up=new T.Vector3();for(const p of colonies){if(p.size<.45)continue;up.set(0,1,0).applyQuaternion(p.q);const h=.27*p.size;add({x:p.at.x+up.x*h,y:p.at.y+up.y*h,z:p.at.z+up.z*h,r:.42*p.size},p.at.x,p.at.z,p.size*.7+1.5)}}
 add({x:middle(286)+8.9,y:base(286)+2.6,z:-266.5-4,r:3.4},middle(286)+8.9,-270,5)
 const bodies=[]
 // Adds to out the way out of everything closer than r. Returns how deep it was. self: a body that ignores itself.
 function push(p,r,out,self){
   let deep=0;const hit=(x,y,z,d)=>{out.x+=x*d;out.y+=y*d;out.z+=z*d;deep=max(deep,d)}
   for(const o of grid.get(key(floor(p.x/CELL),floor(p.z/CELL)))||[]){
     if(o.inv){const e=o.inv,x=e[0]*p.x+e[4]*p.y+e[8]*p.z+e[12],y=e[1]*p.x+e[5]*p.y+e[9]*p.z+e[13],z=e[2]*p.x+e[6]*p.y+e[10]*p.z+e[14],l=hypot(x,y,z),d=(1.02-l)*o.s+r;if(d>0){const a=e[0]*x+e[1]*y+e[2]*z,b=e[4]*x+e[5]*y+e[6]*z,c=e[8]*x+e[9]*y+e[10]*z,q=hypot(a,b,c)||1;hit(a/q,b/q,c/q,d)}}
     else{const x=p.x-o.x,y=p.y-o.y,z=p.z-o.z,l=hypot(x,y,z)||1,d=o.r+r-l;if(d>0)hit(x/l,y/l,z/l,d)}}
   for(const b of bodies){if(b===self||!b.on)continue;let x=p.x-b.p.x,y=p.y-b.p.y,z=p.z-b.p.z;if(abs(x)+abs(y)+abs(z)>b.half*2+b.r+r+2)continue;const t=max(-b.half,min(b.half,x*b.dir.x+y*b.dir.y+z*b.dir.z));x-=t*b.dir.x;y-=t*b.dir.y;z-=t*b.dir.z;const l=hypot(x,y,z)||1,d=b.r+r-l;if(d>0)hit(x/l,y/l,z/l,d)}
   // Ship: two side walls and the deck between them.
   const s=-p.z;if(s>WRECK.from-3&&s<WRECK.to+2){const u=p.x-middle(s),h=p.y-base(s),a=abs(u),w=4.75*min(1,.45+h*.35);if(h<7.2){const d=.35+r-abs(a-w);if(d>0)hit(sign(u)*(a<w?-1:1),0,0,d);if(a<w){const e=.4+r-abs(h-5.75);if(e>0)hit(0,h<5.75?-1:1,0,e)}}}
   const s0=-p.z,u=p.x-middle(s0),g=ground(u,s0)[0],d=g+r-p.y;if(d>0){const a=(ground(u+.4,s0)[0]-g)/.4,b=(ground(u,s0+.4)[0]-g)/.4,l=hypot(a,1,b);hit(-a/l,1/l,b/l,d/l)}
   return deep}
 return {push,bodies,fill}
}
