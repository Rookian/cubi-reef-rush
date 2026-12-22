// Animals that sit in one place and close up when something comes near: Christmas tree worms on stony corals and giant clams.
// They hide from Cubi and from large animals, wait until those have gone and open slowly. Every one has its own nerve.
import * as T from 'three'
import {animal} from './animals.js'
import {lerp,random} from './noise.js'
import {middle,base} from './world.js'
import {LIFE} from '../../reference/life.js'

const {cos,abs,min,max}=Math,UP=new T.Vector3(0,1,0)
const ME=LIFE['christmas-tree-worm'],HOSTS=ME.home
// Those farther from the path notice Cubi from farther away, so that every group reacts.
// Places along the course that look for a coral, and how many worms live there.
const GROUPS=[[22,6],[50,5],[82,4],[112,6],[142,5],[178,6],[208,4],[300,5],[332,5],[366,6]]

// Free spots on a colony: upward skin that no neighbour covers.
function spots(p,reef,count,rnd){
 const {point,normal}=reef.skin(p),near=reef.colonies.filter(c=>c!==p&&c.at.distanceTo(p.at)<(c.size+p.size)*.8+.4),mid=near.map(c=>new T.Vector3(0,.35*c.size,0).applyQuaternion(c.q).add(c.at)),out=[],v=new T.Vector3(),n=new T.Vector3()
 for(let k=0;k<900&&out.length<count;k++){const i=Math.floor(rnd()*point.length/3);n.fromArray(normal,3*i);if(n.y<.55)continue;v.fromArray(point,3*i)
   if(out.some(o=>o.at.distanceTo(v)<.19)||near.some((c,j)=>mid[j].distanceTo(v)<.5*c.size+.08))continue;out.push({at:v.clone(),n:n.clone()})}
 return out
}

async function createWorms(scene,reef,rnd){
 const taken=new Set(),jobs=[],way=new T.Vector3()
 for(const [s,count] of GROUPS){
   const list=reef.colonies.filter(p=>HOSTS.includes(p.kind)&&!taken.has(p)&&p.size>.75&&abs(-p.at.z-s)<13&&new T.Vector3(0,1,0).applyQuaternion(p.q).y>.8).map(p=>({p,u:abs(p.at.x-middle(-p.at.z)),l:abs(-p.at.z-s)})).filter(q=>q.u>1.2&&q.u<6.5).map(q=>({...q,v:q.u+q.l*.12-q.p.size+.6*HOSTS.indexOf(q.p.kind)})).sort((a,b)=>a.v-b.v)
   for(const {p} of list.slice(0,6)){const found=spots(p,reef,count,rnd);if(found.length<2)continue;taken.add(p)
     for(const spot of found){const length=ME.size*lerp(.8,1.2,rnd()),nerve=Math.max(lerp(4.2,6.2,rnd()),way.set(middle(-spot.at.z),base(-spot.at.z)+2.3,spot.at.z).distanceTo(spot.at)*lerp(1,1.3,rnd())),late=.18*rnd(),phase=6.28*rnd(),yaw=1.4*(rnd()-.5);jobs.push(animal(scene,'christmas-tree-worm',length,{wide:true}).then(a=>({a,spot,nerve,late,phase,yaw,s:-spot.at.z})))}
     break}
 }
 const worms=await Promise.all(jobs),q=new T.Quaternion()
 for(const w of worms){w.a.root.quaternion.setFromUnitVectors(UP,w.spot.n.lerp(UP,.45).normalize()).multiply(q.setFromAxisAngle(UP,w.yaw));w.a.root.position.set(0,-w.a.floor-.012*w.a.length,0).applyQuaternion(w.a.root.quaternion).add(w.spot.at)}
 return worms
}
// Clams near the path. They take the place and size the reef gave them.
async function clams(scene,reef,rnd){
 return Promise.all(reef.colonies.filter(p=>p.live).map(async p=>{const a=await animal(scene,'giant-clam',p.size,{wide:true}),s=-p.at.z;a.root.quaternion.copy(p.q);a.root.position.set(0,-a.floor,0).applyQuaternion(p.q).add(p.at)
   return {a,s,nerve:Math.max(lerp(3,3.8,rnd()),p.at.distanceTo(new T.Vector3(middle(s),base(s)+2.3,p.at.z))*lerp(1.02,1.2,rnd())),late:.25*rnd(),phase:6.28*rnd()}}))
}
// When in the clip each of them is calm (middle and half width), starts to close, is closed, and is open again. far: they
// stay closed in the distance and open while they are still small in the picture.
const WORM={clip:14,calm:[2.6,3.2],shut:5.92,deep:7.4,open:13.4,close:1.5,unfold:1.35,wait:1.6,from:10,back:6.3,far:true}
const CLAM={clip:14,calm:[14.3,1.4],shut:5,deep:5.7,open:12.9,close:1.1,unfold:.95,wait:1.4,from:12,back:5.2}

export async function createSettlers(scene,reef,threats){
 const rnd=random(61),w=await createWorms(scene,reef,rnd),c=await clams(scene,reef,rnd),all=[...w.map(x=>Object.assign(x,{C:WORM})),...c.map(x=>Object.assign(x,{C:CLAM}))]
 const reset=()=>{for(const w of all){const C=w.C,open=!C.far||w.s<45;w.mode=open?'calm':'hidden';w.time=open?C.calm[0]-C.calm[1]:C.deep;w.fear=0;w.wait=0;w.still=w.snap=false;w.a.root.visible=false}};reset()
 const alarm=(w,P)=>{const p=w.a.root.position;return p.distanceTo(P.at)<w.nerve||threats.some(h=>h.a.root.visible&&h.p.distanceTo(p)<min(3,h.r*.6))}
 return {worms:w,clams:c,reset,update(dt,t,P){for(const w of all){const {C}=w
   const visible=P.s>w.s-78&&P.s<w.s+13;if(C.far&&w.a.root.visible&&!visible){w.mode='hidden';w.time=C.deep;w.wait=0}w.a.root.visible=visible;if(!visible)continue
   // A clam that Cubi waits for calms down and opens sooner. snap: it closes at once.
   const near=w.snap||!w.still&&alarm(w,P),quick=w.still?2.7:1;if(w.still)w.wait=min(w.wait,.4)
   if(w.mode==='calm'){w.phase+=dt*.34*3.2/C.calm[1];w.time=C.calm[0]-C.calm[1]*cos(w.phase);w.fear=near?w.fear+dt:0;if(w.fear>w.late||w.snap){w.mode='shut';w.time=C.shut}}
   else if(w.mode==='shut'){w.time+=dt*C.close;if(w.time>=C.deep){w.time=C.deep;w.mode='hidden';w.wait=C.wait+14*w.late}}
   else if(w.mode==='hidden'){w.wait-=dt;if(!near&&w.wait<=0&&P.s>w.s-60){w.mode='open';w.time=max(w.time,C.deep)}}
   else{w.time+=dt*C.unfold*quick;if(near&&w.time>C.from){w.mode='shut';w.time=lerp(C.back,C.shut,min(1,(w.time-C.from)/(C.open-C.from)))}else if(w.time>=C.open){w.mode='calm';w.phase=0;w.fear=0}}
   w.a.mixer.setTime(((w.time%C.clip)+C.clip)%C.clip)}}}
}
