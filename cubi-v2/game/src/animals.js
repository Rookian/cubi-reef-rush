// The larger cast. Each animal moves as its species does, see reference/species.js, and reacts to Cubi and to the others.
import * as T from 'three'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {load} from './reef.js'
import {shine as glow} from './neon.js'
import {clamp,lerp,smooth,random} from './noise.js'
import {middle,slope,base,ground,HOMES,PERCHES,LENGTH} from './world.js'
import {LIFE} from '../../reference/life.js'
import {LOOKS,FINISH} from '../../reference/looks.js'

const {sin,cos,PI,max,min,abs,hypot,exp}=Math,files=new Map(),rnd=random(23)
const file=url=>{if(!files.has(url))files.set(url,load(url));return files.get(url)}
export const place=(u,s,h,o=new T.Vector3())=>o.set(middle(s)+u,base(s)+h,-s)
const look=new T.Object3D(),turn=new T.Quaternion(),UP=new T.Vector3(0,1,0)

// length: from snout to tail in the world, or the widest side for animals that have none. Cubi measures one.
export async function animal(scene,slug,length,{pace=1,shadow=true,wide=false}={}){
 const {scene:model,animations}=await file('animals/'+slug+'.glb'),body=clone(model),box=new T.Box3()
 body.traverse(o=>{if(!o.isMesh)return;o.frustumCulled=false;o.castShadow=shadow&&!o.material.transparent;o.receiveShadow=true;const m=o.material;{const [rough,shine]=FINISH[LOOKS[slug].finish];m.userData.rough??=m.roughness;m.envMapIntensity=shine;m.roughness=min(1,m.userData.rough*rough/.66)}glow(m,slug);if(m.transparent){m.depthWrite=false;m.forceSinglePass=true;m.side=T.DoubleSide}if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();box.union(o.geometry.boundingBox)})
 const k=length/(wide?max(box.max.x-box.min.x,box.max.z-box.min.z,box.max.y-box.min.y):box.max.z-box.min.z);body.scale.setScalar(k);const root=new T.Group();root.userData.slug=slug;root.add(body);root.visible=false;scene.add(root)
 const mixer=new T.AnimationMixer(body),clip=animations[0];if(clip){mixer.clipAction(clip).play();mixer.setTime(rnd()*clip.duration)}
 return {root,mixer,pace,k,slug,length,floor:box.min.y*k,half:box.getSize(new T.Vector3()).multiplyScalar(k/2),mid:box.getCenter(new T.Vector3()).multiplyScalar(k),
   // Turn smoothly toward the way it moves. bank leans into curves.
   face(dir,dt,rate=4,bank=0){if(dir.lengthSq()<1e-6)return;look.position.set(0,0,0);look.up.set(sin(bank),cos(bank),0);look.lookAt(dir);turn.copy(look.quaternion);root.quaternion.slerp(turn,1-exp(-rate*dt))},
   play(dt){mixer.update(dt*this.pace)}}
}
// Moves chosen bones on top of the approved animation, for moods it does not contain. Rest values come back every frame.
function acting(a,names){const own=names.map(name=>{let b;a.root.traverse(o=>{if(o.isBone&&o.name===name)b=o});if(!b)throw Error(a.slug+' has no bone '+name);return {b,q:b.quaternion.clone(),p:b.position.clone(),s:b.scale.clone()}})
 return {bones:own.map(o=>o.b),play(dt){for(const o of own){o.b.quaternion.copy(o.q);o.b.position.copy(o.p);o.b.scale.copy(o.s)}a.play(dt);for(const o of own){o.q.copy(o.b.quaternion);o.p.copy(o.b.position);o.s.copy(o.b.scale)}}}}
const NAMES={'moray-eel':'The moray eel','titan-triggerfish':'A titan triggerfish','blacktip-reef-shark':'A blacktip shark'}

export async function createAnimals(scene,space){
 const cast=[],all=[],jobs=[],hazards=[],deep=[],den={},hunters=[],threats=[],raiders=[],hosts={};
 // The first number of every animal below is its share of the species' size in reference/life.js.
 const put=(slug,length,options,setup)=>{jobs.push(animal(scene,slug,length,options).then(a=>{hosts[slug]??=a;all.push(a);setup(a)}))},add=(slug,k,options,setup)=>put(slug,k*LIFE[slug].size,options,setup)
 const near=(P,s,back=13,front=84)=>P.s>s-front&&P.s<s+back,d=new T.Vector3(),e=new T.Vector3(),n=new T.Vector3(),was=new T.Vector3()
 const state={friend:false,ride:0,sent:0,escaped:0},AFTER=new Set(['warn','stalk','charge','search'])
 // A solid body that others swim around. scare: how far small fish keep away.
 const solid=(a,r,scare=0,k=1)=>{const b={p:a.root.position,dir:new T.Vector3(0,0,1),half:max(0,a.length*.5-r),r,on:false,a};space.bodies.push(b);a.body=b;if(scare)threats.push({p:a.root.position,r:scare,k,a});return b}
 // Go around rocks, corals and other bodies: the detour grows while something is in the way and fades afterwards.
 const detour=(a,dt,r)=>{a.dodge??=new T.Vector3();n.set(0,0,0);e.copy(a.root.position).add(a.dodge);if(space.push(e,r,n,a.body)>0)a.dodge.addScaledVector(n,min(1,4*dt)).clampLength(0,5);else a.dodge.multiplyScalar(exp(-.5*dt));a.root.position.add(a.dodge)}
 const travel=(a,dt,rate,bank)=>{d.copy(a.root.position).sub(was);if(d.lengthSq()<4)a.face(d,dt,rate,bank)}

 // Lives on the ground. shy: it leaves when Cubi comes close: lift is how high it rises, move how far it goes.
 function resident(slug,k0,s,u,{yaw=rnd()*6.28,wide=true,lift=0,move=0,shy=4.5,sink=.03,r=0,h=0,pace=1,word}={}){
   const length=k0*LIFE[slug].size;put(slug,length,{wide,pace},a=>{let k,on,seen;const N=new T.Vector3(),yawQ=new T.Quaternion().setFromAxisAngle(UP,yaw),reset=()=>{k=0;on=false;seen=false};reset();if(r)solid(a,r)
     if(word)hazards.push({a,r:length*.32,word})
     cast.push({a,reset,update(dt,t,P){const vis=near(P,s);a.root.visible=vis;if(!vis)return
       if(move&&!on&&hypot(P.s-s,P.u-u)<shy)on=true;if(on)k=min(1,k+dt*(lift?.24:.5));const go=k*k*(3-2*k),away=(u<P.u&&u<0||u<-1?-1:1),U=u+away*move*.55*go,Sx=s+move*.8*go,arc=lift*sin(PI*go)
       was.copy(a.root.position);const x=middle(Sx)+U,y=ground(U,Sx)[0];a.root.position.set(x,y-a.floor-sink*length+arc+h+(h?.12*sin(t*.8+s):0),-Sx)
       if(on&&k<1){a.dodge&&(a.dodge.y=max(0,a.dodge.y));detour(a,dt,length*.2);travel(a,dt,3)}else{if(a.dodge)a.root.position.add(a.dodge);if(!seen||!on){N.set(-(ground(U+.3,Sx)[0]-ground(U-.3,Sx)[0])/.6,1,(ground(U,Sx+.3)[0]-ground(U,Sx-.3)[0])/.6).normalize();if(h)N.copy(UP);a.root.quaternion.setFromUnitVectors(UP,N).multiply(yawQ);seen=true}}
       a.play(dt*(on&&k<1?1.9:1))}})})}
 // Swims a line through the course. way -1 comes toward Cubi. It starts moving when it comes into range.
 function cruiser(slug,k0,{s,way=-1,speed,u,h,r,scare=0,pace=1,bank=0,from=84,until,word,wide=false,k=1,upright=false,raids=false}){
   const length=k0*LIFE[slug].size;put(slug,length,{pace,wide},a=>{let S,on;const reset=()=>{S=s;on=false};reset();if(r)solid(a,r,scare,k);if(word)hazards.push({a,r:r*1.05,word});if(raids){a.lunge=new T.Vector3();raiders.push({a,free:()=>true})}
     cast.push({a,reset,update(dt,t,P){if(!on&&s-P.s<from&&P.s<s)on=true;a.root.visible=on&&S>P.s-13-length&&S<P.s+92&&!(until&&S>until);if(!a.root.visible)return;was.copy(a.root.position);S+=way*speed*dt;const U=u(S,t),q=.5;place(U,S,h(S,t),a.root.position);if(a.lunge){// Leaves its line for a fish and comes back to it.
       if(a.quarry){e.copy(a.root.position).add(a.lunge);d.copy(a.quarry).sub(e);const l=d.length();if(l>.1)a.lunge.addScaledVector(d,min(1,5.5*dt/l)).clampLength(0,6)}else a.lunge.multiplyScalar(exp(-.6*dt));a.root.position.add(a.lunge)}detour(a,dt,(r||length*.15)+.3);if(!upright)travel(a,dt,2.6,bank*(u(S+q,t)-u(S-q,t))*way);a.play(dt)}})})}

 // ---- Garden
 HOMES.slice(1).forEach((at,i)=>add('bubble-tip-anemone',i?.88:1.12,{wide:true},a=>cast.push({a,update(dt,t,P){a.root.visible=near(P,at.s);place(at.u,at.s,0,a.root.position).y=ground(at.u,at.s)[0]-a.floor-.08;if(a.root.visible)a.play(dt)}})))
 // A clownfish waits at its anemone and joins Cubi. The second one stays at home and hides when something large comes.
 const HOME=HOMES[1];for(const k of [0,1])add('clownfish',1,{},a=>{a.root.quaternion.setFromAxisAngle(UP,PI);let hide=0;const v2=new T.Vector3();cast.push({a,reset(){v2.set(0,0,0);if(!k)state.friend=false},update(dt,t,P){
   const joined=!k&&state.friend;a.root.visible=joined||near(P,HOME.s);if(!a.root.visible)return
   if(joined&&(P.toy||P.pal)){(P.toy||P.pal)(a.root.position,dt,v2)}else if(joined){v2.set(0,0,0);place(P.u+.85+.18*sin(t*1.1),P.s-.3+.25*sin(t*.7),P.h+.22+.14*sin(t*1.7),d);a.root.position.lerp(d,1-exp(-2.4*dt));n.set(0,0,0);if(space.push(a.root.position,.25,n)>0)a.root.position.add(n)}
   else{const g=ground(HOME.u,HOME.s)[0]-base(HOME.s),l=hypot(P.s-HOME.s,P.u-HOME.u);hide+=((k&&l<3?1:0)-hide)*(1-exp(-2*dt));place(HOME.u+(k?.45:-.35)*(1-.6*hide)+.3*sin(t*.9+k*2)*(1-.7*hide),HOME.s-.4+.3*cos(t*.7+k*3),g+1.35-.5*hide+.15*sin(t*1.7+k),d);a.root.position.lerp(d,1-exp(-3*dt));if(!k&&l<2.6){state.friend=true;P.say?.('A clownfish joins you')}}
   if(joined&&(P.toy||P.pal)){d.copy(v2);d.y*=.6;if(v2.lengthSq()>.01)a.face(d,dt,3.2)}else if(joined){d.copy(P.dir);a.face(d,dt,3)}else{d.set(sin(t*.4+k*2),.1*sin(t),cos(t*.33+k)+.3);a.face(d,dt,1.6)}a.play(dt*(joined?1.2:.85))}})})
 for(const k of [0,1,2])cruiser('baby-sea-turtle',1,{s:16+k*1.7,way:1,speed:2.7,u:(s,t)=>1.7+.6*k-.03*(s-16)+.3*sin(s*.3+k),h:(s,t)=>2.9+.5*k+.35*sin(s*.25+k*2),r:.2,pace:1.2,until:110})
 cruiser('hawksbill-turtle',1,{s:78,speed:1.1,u:s=>-4.6+1.1*sin(s*.13),h:s=>4.8+.5*sin(s*.16),r:.6,scare:2.4,pace:.8,bank:.3})
 resident('grazing-turtle',1,72,-4.2,{wide:false,r:.75,yaw:.9});resident('bluespotted-stingray',1,35,-1.7,{lift:1.3,move:9,wide:false,shy:7,yaw:2.6});resident('peacock-flounder',1,73,1.4,{lift:.6,move:6,wide:false,shy:5,yaw:3.6})
 resident('octopus',1,98,-4.4,{r:.5,move:2.2,shy:3.6});resident('crocodilefish',1,80,-2.9,{wide:false,yaw:.6});resident('banded-snake-eel',1,24,-2.5,{wide:false,yaw:1});resident('seahorse',1,64,3.5,{h:.45,yaw:-2})
 for(const [s,u] of [[29,2.3],[147,-1.5],[251,2.2],[258,-2.4]])resident('crab',1,s,u,{move:2.4,shy:3.4})
 for(const [s,u,l] of [[20,2.9,1.07],[59,-2.7,.86],[172,2.3,1],[262,1.7,1],[322,-2.4,1]])resident('starfish',l,s,u);for(const [s,u] of [[39,-3.1],[119,2.6],[207,-2.8]])resident('blood-star',1,s,u)
 for(const [s,u] of [[41,3.7],[106,3.4],[161,-2.8],[215,3.3],[329,1.9]])resident('long-spined-sea-urchin',1,s,u,{r:.3})
 for(const {s,u,l} of PERCHES)resident('feather-star',l/LIFE['feather-star'].size,s,u,{r:l*.32,pace:.85+.3*rnd()})
 ;[['nembrotha-kubaryana',27,-2.6],['chromodoris-annae',67,2.6],['phyllidia-varicosa',110,-2.4],['hypselodoris-bullocki',166,2.2],['coryphellina-exoptata',211,2.6],['thecacera-pacifica',318,-2.2]].forEach(([k,s,u])=>resident(k,1,s,u,{wide:false}))
 // A giant puffer drifts beside the path.
 add('giant-puffer',1,{},a=>{solid(a,.55);cast.push({a,update(dt,t,P){a.root.visible=near(P,104);if(!a.root.visible)return;place(-2.3+.6*sin(t*.25),104+.6*cos(t*.25),1.9+.3*sin(t*.6),a.root.position);detour(a,dt,.8);d.set(cos(t*.25)*.8,.05,1);a.face(d,dt,2);a.play(dt)}});hazards.push({a,r:.85,word:'Careful, a sleepy puffer'})})

 // ---- The narrows
 // The moray in its cave. Whoever comes near sees its open mouth. Whoever stays too close makes it draw back and shoot out as a hunter (below).
 add('moray-eel-in-its-rock-game',1,{},a=>{const at=HOMES[0],act=acting(a,['Neck0','Neck1','Lower_jaw']),[n0,n1,jaw]=act.bones,mouth=new T.Vector3(),to=new T.Vector3(),q=new T.Quaternion(),E=new T.Euler();a.root.rotation.y=PI*.24;solid(a,.9)
   const reset=()=>{Object.assign(den,{anger:0,mood:0,tuck:0,told:false,calm:false,yaw:0,pitch:0})};reset();den.mouth=mouth
   deep.push(from=>{if(!a.root.visible||den.calm||den.eel?.out||den.mood<.3||mouth.distanceTo(from)>6)return 0;den.calm=true;den.fright=2.2;state.sent++;return 1})
   cast.push({a,reset,update(dt,t,P){a.root.visible=near(P,at.s);if(!a.root.visible)return;place(at.u,at.s,0,a.root.position).y=ground(at.u,at.s)[0]-a.floor-.25;act.play(dt)
     mouth.set(0,.1,1.15).applyQuaternion(a.root.quaternion).add(a.root.position);const ahead=at.s-P.s,out=!!den.eel?.out,sees=!den.calm&&!out&&!P.hidden&&P.live&&ahead<14&&ahead>-3,close=ahead<9.5&&P.u-at.u<4.2&&P.h<4.6
     if(sees&&!den.told){den.told=true;P.hear?.('warn',mouth);P.say?.('The moray opens its mouth. Stay on the right, away from its cave!',3)}
     den.mood+=((sees?1:0)-den.mood)*(1-exp(-(sees?5:1.6)*dt));den.anger=clamp(den.anger+(sees&&close?dt/1.1:-dt*.5));den.fright=max(0,(den.fright||0)-dt)
     if(den.anger>=1&&den.eel){den.anger=0;den.leave=.28}
     if(den.leave>0){den.leave-=dt;if(den.leave<=0)den.eel.go(mouth,P)}
     den.tuck+=((out||den.leave>0||den.fright>0?1:0)-den.tuck)*(1-exp(-(out||den.leave>0||den.fright>0?13:2)*dt))
     // It turns its head to Cubi and sways while it threatens.
     to.copy(P.at).sub(mouth).applyQuaternion(q.copy(a.root.quaternion).invert());const k=1-exp(-5*dt);den.yaw+=(clamp(Math.atan2(to.x,max(.4,to.z)),-.7,.7)*den.mood-den.yaw)*k;den.pitch+=(clamp(-to.y/max(1,to.length()),-.4,.3)*den.mood-den.pitch)*k
     for(const b of [n0,n1])b.quaternion.multiply(q.setFromEuler(E.set(den.pitch*.5,den.yaw*.5+.05*den.mood*sin(t*3.1+(b===n1?1:0)),0)))
     n0.position.z+=(.16*den.mood*(.6+.4*sin(t*2.3)))*(1-den.tuck)-1.15*den.tuck;n0.position.y-=.12*den.tuck;n0.scale.multiplyScalar(1-.97*den.tuck);jaw.quaternion.multiply(q.setFromEuler(E.set(den.mood*(.27+.07*sin(t*5)),0,0)))}})
   hazards.push({a,r:.7,out:1.15,word:'The moray guards its cave',off:()=>den.tuck>.5})})
 resident('scorpionfish',1,128,2.7,{wide:false,yaw:-2.4,word:'Scorpionfish spines sting'});resident('banded-coral-shrimp',1,135.7,-2.75,{yaw:2})
 add('lionfish',1,{},a=>{cast.push({a,update(dt,t,P){a.root.visible=near(P,176);if(!a.root.visible)return;place(1.4+.8*sin(t*.2),176,2.5+.4*sin(t*.31),a.root.position);detour(a,dt,.8);d.set(cos(t*.2)*.9,.1,1);a.face(d,dt,1.5);a.play(dt)}});hazards.push({a,r:.75,word:'Lionfish spines sting'})})
 cruiser('sea-snake',1,{s:206,speed:.7,u:s=>-1.9+.5*sin(s*.5),h:s=>4.6+.5*sin(s*.3),r:.2,pace:1})
 cruiser('whitetip-reef-shark',1,{s:230,speed:2.2,u:s=>-1.9+1.3*sin(s*.055),h:s=>4.6+.7*sin(s*.05),r:.62,scare:6,k:1.1,pace:1,bank:.5,raids:true,word:'The shark was here first'})

 // Barracudas hang almost still beside the path and watch. Then one shoots into a school like an arrow and comes back slowly.
 for(const [s,u,h,k] of [[101,1.7,4.5,.9],[207,1.6,4.5,.9],[301,2.7,3.6,1],[324,3.7,3.5,1.05],[329,5.2,4.6,.9],[395,3.9,3.7,1.1]])add('barracuda',k,{},a=>{const p=a.root.position,v=new T.Vector3(),goal=new T.Vector3();let fresh=true,close=false;solid(a,.3);raiders.push({a,free:()=>!fresh&&close})
   cast.push({a,reset(){fresh=true;a.quarry=null;v.set(0,0,0);state.watched=false},update(dt,t,P){a.root.visible=near(P,s,16);if(!a.root.visible){fresh=true;close=false;return}close=s-P.s<13 // It waits until Cubi can see it well.
     place(u+.45*sin(t*.21+s),s+.8*sin(t*.16+s),h+.22*sin(t*.4+s),goal);if(fresh){p.copy(goal);v.set(0,0,0);fresh=false}const dart=!!a.quarry;if(dart)goal.copy(a.quarry)
     d.copy(goal).sub(p);const l=d.length();d.multiplyScalar(min(dart?12:2,l*(dart?7:.7))/max(l,.001));v.lerp(d,1-exp(-(dart?8:1.4)*dt));n.copy(p).sub(P.at);const c=n.length();if(c<2.4)v.addScaledVector(n,dt*9*(2.4-c)/max(c,.1));p.addScaledVector(v,dt);n.set(0,0,0);if(space.push(p,.45,n,a.body)>0)p.add(n.clampLength(0,.15))
     if(!state.watched&&P.live&&s-P.s<15&&s>P.s){state.watched=true;P.say?.('A barracuda is watching. It hunts small fish, not you')}
     // At rest it keeps an eye on Cubi and turns with it, side on.
     const q=v.length();if(dart||q>.8)d.copy(v);else{const w=clamp((P.at.z-p.z)/9,-1,1);d.set(-1,.03,.4*w)}a.face(d,dt,dart?10:1.8);a.play(dt*(.3+.24*q))}})})

 // ---- The ship
 resident('coral-catshark',1,264,2.7,{wide:false,yaw:2.9,r:.35});resident('eel-in-a-rock-hole',1,231,3.7,{r:.7,yaw:-1.9})
 // The free moray winds along the ground beside the path. It leaves everyone alone who keeps away.
 hunter('moray-eel',1,219,2.7,.9,{speed:5.2,r:.55,patrol:2.2,close:4,stay:22})
 // ---- Edge of the blue
 for(const [s,u,h,l] of [[336,4.6,4.4,1.07],[343,6.8,2.6,.86],[352,5.6,6,1.21],[359,4.6,5.6,1],[367,7,3.4,1.14]])cruiser('jellyfish',l,{s,speed:.12,u:(_,t)=>u+.4*sin(t*.15+s),h:(_,t)=>h+.45*sin(t*.3+s),r:.42*l,wide:true,upright:true,word:'Jellyfish sting'})
 cruiser('whale-shark',1,{s:372,way:1,speed:1.5,u:s=>17+1.5*sin(s*.03),h:s=>3+1.2*sin(s*.025),r:1.9,scare:5,k:.5,pace:.8})
 for(const k of [0,1,2])cruiser('dolphin',1,{s:424+k*5,speed:3.2,u:s=>8.6-2.1*k+.9*sin(s*.05+k),h:s=>6.2+1.2*sin(s*.13+k*1.3),r:.7,scare:6,k:.9,pace:1.2,bank:.4})
 // The Mola mola comes in from the deep to its cleaning stop at the edge and stands still there, head up, while its cleaners work.
 add('mola-mola-ocean-sunfish',1,{pace:.45},a=>{const S=331,U=10.4;let come;const reset=()=>{come=0};reset();solid(a,1);cast.push({a,reset,update(dt,t,P){a.root.visible=near(P,S,14,86);if(!a.root.visible)return
   come+=((P.s>S-72?1:0)-come)*(1-exp(-.3*dt));const go=P.s>S+3?1:0;a.gone=(a.gone||0)+(go-(a.gone||0))*(1-exp(-.35*dt));place(U+9*(1-come)+6*a.gone,S+.35*sin(t*.21),5.2+.3*sin(t*.33),a.root.position);d.set(-1,.42*come*(1-a.gone)+.05*sin(t*.4),-.38);if(go)d.set(1,.1,-.5);a.face(d,dt,.9,.06*sin(t*.5));a.play(dt)}})})
 cruiser('manta-ray',1,{s:452,speed:1.8,u:s=>lerp(-.6,6.5,smooth(385,450,s)),h:s=>7.4+.8*sin(s*.06),r:1.2,scare:4,k:.6,pace:.8,bank:.5})
 add('green-sea-turtle',1,{pace:.9},a=>{let s,b;solid(a,.75,2.2,.7);const q=()=>{s=334;b=0};q();cast.push({a,reset:q,update(dt,t,P){a.root.visible=near(P,s,12)&&P.s<LENGTH+8;state.ride=0;if(!a.root.visible)return;was.copy(a.root.position)
   const leave=smooth(LENGTH-29,LENGTH-7,s),u=1.4+.9*sin(s*.06)+4*leave,h=3.1+.8*sin(s*.045)+5*leave,gap=s-P.s;if(gap<9)b=min(1,b+dt*.8);s+=dt*(2.6+b*(P.speed-2.6)+b*(4.1-gap)*1.1)*(gap<30?1:0)
   place(u,s,h,a.root.position);detour(a,dt,.9);travel(a,dt,3,.2*cos(s*.06));state.ride=gap>1.2&&gap<7&&!leave?clamp(1.7-hypot(P.u-u,P.h-h)):0;a.play(dt*(1+.3*state.ride))}})})

 // The kraken rises from the deep beside the drop-off, watches Cubi and reaches over the edge. The toxin sends it down again.
 add('kraken',1,{wide:true},a=>{const S=410,U=9.6;let up,gone,told,reach,heard;const reset=()=>{heard=false;up=0;gone=false;told=false;reach=0};reset();solid(a,2.7,5.5,1.2);hazards.push({a,r:3.7,word:'The kraken grabs you'})
   deep.push(at=>{if(!a.root.visible||gone||a.root.position.distanceTo(at)>13)return 0;gone=true;return 1})
   cast.push({a,reset,update(dt,t,P){a.root.visible=P.s>S-82&&P.s<S+16;if(!a.root.visible)return;const want=!gone&&P.s>S-42&&P.s<S+7;up+=((want?1:0)-up)*(1-exp(-dt*(want?.55:gone?1.6:.8)));if(want&&up>.25&&!told){told=true;P.say?.('Something huge rises from the deep. Keep to the wall!',4)}
     {const near=!gone&&P.u>.8&&abs(P.s-S)<13;reach+=((near?1:0)-reach)*(1-exp(-dt*(near?1.5:1)))}
     place(lerp(U-.7*sin(t*.4)*up,5.8,reach),S+.6*sin(t*.27),lerp(-26,2.1+.7*reach,up)+.35*sin(t*.7)*(1-.6*reach),a.root.position);d.copy(P.at).sub(a.root.position);d.y*=.35;if(d.lengthSq()>9)a.face(d,dt,1.4);a.play(dt*(1+.5*up));if(!heard&&up>.6&&!gone){if(P.hear?.('kraken',a.root.position))heard=true}}})})

 // ---- Hunters. They notice Cubi, turn and warn, then charge. They come up beside Cubi and never swim between Cubi and the camera. A bite costs pearls, the toxin drives them off.
 function hunter(slug,k0,s,u,h,{sight=15,speed=5.6,r=.75,patrol=2,flank=0,pace=1,behind=false,stay=32,close=0,cave=false}={}){
   const length=k0*LIFE[slug].size;put(slug,length,{pace},a=>{const p=a.root.position,v=new T.Vector3(),goal=new T.Vector3(),H={a,mode:'patrol',time:0,length,side:1},c=new T.Vector3(),w=new T.Vector3();if(slug==='blacktip-reef-shark')raiders.push({a,free:()=>H.mode==='patrol'});const eel=slug==='moray-eel'&&acting(a,['Lower_jaw']),jq=new T.Quaternion(),X=new T.Vector3(1,0,0);let gape=0;solid(a,length*.15,eel?2.5:length*1.6+2,1.3);hunters.push(H);if(cave){den.eel=H;H.go=(from,P)=>{P0=P;p.copy(from);v.copy(P.at).sub(p).normalize().multiplyScalar(5);a.root.quaternion.copy(den.eel.look.setFromUnitVectors(new T.Vector3(0,0,1),v.clone().normalize()));H.out=true;H.fresh=false;H.will=stay;H.mode='charge';H.time=0;H.bit=false;H.side=p.x<P.at.x?-1:1;P.hear?.('charge',p);P.say?.('Too close! The moray shoots out of its cave. Dodge it, use your toxin or hide!',4)};H.look=new T.Quaternion()}
     const aim=new T.Vector2(),spot=new T.Vector3(),turnBack=(rest)=>{H.mode='stalk';H.time=0;H.rest=rest;H.side=p.x<P0.at.x?-1:1};let P0;H.reset=()=>{H.mode='patrol';H.time=0;H.fresh=true;H.over=false;H.will=0;H.fled=false;H.out=false;H.told=false};H.reset()
     // The toxin takes half of its patience. A hunter that still has some comes back.
     H.scare=from=>{if(H.mode==='flee')return;H.will=H.mode==='patrol'?0:(H.will||stay)-stay*.5;H.mode='flee';H.time=0;H.from=from.clone();if(H.will<2){H.will=0;H.over=true;state.sent++}}
     cast.push({a,reset:H.reset,update(dt,t,P){
       P0=P;const s0=flank&&!H.over&&H.mode==='patrol'?s:s;a.root.visible=cave?!!H.out&&-p.z>P.s-24:H.fresh?near(P,s0):p.distanceTo(P.at)<88&&-p.z>P.s-24;if(!a.root.visible){v.set(0,0,0);if(cave&&H.out){H.out=false;den.calm=true}return}
       if(H.fresh){place(u,s,h,p);H.fresh=false}H.time+=dt;let fast=1.2,sharp=2.4,hold=1.6;const l=p.distanceTo(P.at)
       if(H.mode==='patrol'){place(u+patrol*sin(t*.35),s+patrol*cos(t*.35),h+.3*sin(t*.5),goal);if(a.quarry){goal.copy(a.quarry);fast=6;sharp=4}const there=close?l<close:behind?P.s>s+2.2&&P.s<s+9:P.s>s-sight&&P.s<s+3;if(!H.over&&there&&P.live){H.mode='warn';P.hear?.('warn',p);H.time=behind?.7:0;P.say?.(NAMES[slug]+(behind?' is hunting you from behind':close?' feels threatened':' is coming at you')+'. Dodge it, use your toxin or hide!',4)}}
       else if(H.mode==='warn'){goal.copy(P.at).sub(p).normalize().multiplyScalar(.6).add(p);goal.y+=.3*sin(t*3);fast=.7;sharp=5;H.side=p.x<P.at.x?-1:1;if(close&&l>close*1.9){H.mode='patrol';H.time=0}else if(H.time>(close?.9:1.5)){H.will=stay;turnBack(.5)}}
       else if(H.mode==='stalk'||H.mode==='charge'){if(!P.refuge)H.will-=dt
         if(P.hidden){H.mode='search';H.time=0;spot.copy(P.at)}
         else if(H.will<0&&H.mode==='stalk'){H.mode='leave';H.time=0;H.over=true;state.escaped++;P.say?.(NAMES[slug]+' gives up')}
         // Beside Cubi and a little ahead, where it can be seen. Then it draws back and shoots at the place where Cubi is now: whoever moves away in time is not hit.
         else if(H.mode==='stalk'){place(P.u+H.side*(2.3+.32*length)*(P.u*H.side>1.5?.7:1),P.s+2.3+.7*sin(t*.9),P.h+.9+.35*sin(t*1.3),goal);fast=P.speed+3.4;sharp=3.4;hold=2.6;if(H.time>H.rest&&P.live&&!P.refuge&&l<4.6+length*.3){H.mode='charge';H.time=0;H.bit=false;P.hear?.('charge',p)}}
         else{if(H.time<.3)aim.set(P.u,P.h);const k=H.time<.55?0:1,q=P.u+H.side*(2.6+.32*length);k?place(aim.x-H.side*2.6*smooth(.85,1.25,H.time),P.s+.5,aim.y-.1,goal):place(q,P.s+2.2,P.h+.8,goal);fast=k?P.speed+speed*1.5:P.speed+2;hold=k?8:3;sharp=k?7:4
           if(k&&!H.bit&&!P.refuge&&l<r*.7+length*.2+.55&&P.live&&P.guard?.(p))H.scare(P.at)
           else if(k&&!H.bit&&!P.refuge&&l<r*.7+length*.2&&P.live){H.bit=true;H.will-=4;P.bite?.(p);turnBack(4.2)}else if(H.time>1.35){if(!H.bit&&P.live&&!H.told){H.told=true;P.say?.('Dodged!')}turnBack(2.4+2*rnd())}}}
       // Cubi has vanished: it circles the place, comes close and looks into it, and loses patience at last. Coming out too early brings it back.
       else if(H.mode==='search'){if(!P.hidden)turnBack(.8);else if(H.time>7){H.mode='leave';H.time=0;H.over=true;state.escaped++}else{const a=H.time*1.05+H.side,R=1.7+length*.42-.75*max(0,sin(H.time*1.5));goal.set(spot.x+R*H.side*cos(a*.8),spot.y+.9+.35*sin(t*1.1),spot.z-.6-R*abs(sin(a)));fast=2.6;sharp=3;hold=2}}
       else if(H.mode==='flee'&&H.time>2.6&&H.will>0)turnBack(1.4)
       else if(H.mode==='flee'){goal.copy(p).sub(H.from);goal.y=max(goal.y,.4)+.6;goal.normalize().multiplyScalar(6).add(p);fast=speed*1.15;sharp=4;if(H.time>3){H.mode='leave';H.time=0}}
       else if(cave){goal.copy(den.mouth);fast=3.4;sharp=3;if(p.distanceTo(den.mouth)<.7){H.out=false;den.calm=true}}
       else{const side=u<0?-1:1;place(u+side*3,-p.z+5,h+2.5,goal);fast=2.2}
       d.copy(goal).sub(p);const q=d.length();if(q>.01)d.multiplyScalar(min(fast,q*hold)/q);v.lerp(d,1-exp(-sharp*dt));n.set(0,0,0);e.copy(p).addScaledVector(v,.4);if(space.push(e,length*.17+.2,n,a.body)>0)v.addScaledVector(n,dt*14);p.addScaledVector(v,dt);n.set(0,0,0);if(space.push(p,length*.12,n,a.body)>0)p.add(n)
       // The way from the camera to Cubi stays open, and there is some room around the camera.
       if(P.eye){w.copy(P.at).sub(P.eye);const f=clamp(c.copy(p).sub(P.eye).dot(w)/w.lengthSq()),R=(.5+length*.36)*(1-.8*smooth(.7,1,f));c.copy(P.eye).addScaledVector(w,f);c.subVectors(p,c);const q=c.length(),free=f>0||c.lengthSq()<9?max(R,f<.35?1+length*.42:0):0;if(q<free){if(abs(c.x)<.3)c.x=.3*H.side;c.y*=.4;c.normalize();const k=(free-q)*min(1,9*dt);p.addScaledVector(c,k);v.addScaledVector(c,k*4)}}
       d.copy(H.mode==='warn'||H.mode==='charge'&&H.time<.55||H.mode==='search'&&sin(H.time*1.5)>.2?e.copy(P.at).sub(p):v);if(d.lengthSq()>.02)a.face(d,dt,H.mode==='patrol'?2:4);const beat=dt*(.8+.22*v.length()+(H.mode==='warn'?.6:0));if(eel){eel.play(beat);const open=H.mode==='warn'?.34:H.mode==='charge'?(H.bit?0:.34):H.mode==='stalk'||H.mode==='search'?.13+.07*sin(t*4):0;gape+=(open-gape)*(1-exp(-(open<gape?22:9)*dt));eel.bones[0].quaternion.multiply(jq.setFromAxisAngle(X,gape))}else a.play(beat)}})})}
 hunter('titan-triggerfish',1.04,89,1.6,2.6,{speed:5.4,stay:34});hunter('titan-triggerfish',1.08,297,-2.6,3,{speed:6,behind:true,patrol:1,stay:30});hunter('moray-eel',1,HOMES[0].s,HOMES[0].u,1,{speed:5.6,r:.55,cave:true,stay:24});hunter('blacktip-reef-shark',1,386,7.5,3.6,{speed:6.2,sight:19,patrol:3,r:.6,stay:26})
 await Promise.all(jobs)
 const snout=new T.Vector3(),axis=new T.Vector3()
 return {state,all,hazards,hunters,threats,raiders,hosts,count:cast.length,species:new Set(cast.map(c=>c.a.slug)).size,update(dt,t,P){for(const c of cast)c.update(dt,t,P);for(const b of space.bodies){b.on=b.a.root.visible;if(b.on)b.dir.copy(axis.set(0,0,1)).applyQuaternion(b.a.root.quaternion)}},reset(){for(const c of cast){c.reset?.();c.a.dodge?.set(0,0,0)}state.sent=state.escaped=0},
   // The toxin reaches everyone near: hunters flee, stinging animals let Cubi pass.
   toxin(at,r){let hit=0;for(const f of deep)hit+=f(at);for(const h of hunters)if(h.a.root.visible&&h.mode!=='leave'&&h.a.root.position.distanceTo(at)<r+h.length*.4){if(h.mode==='patrol'&&h.over)continue;h.scare(at);hit++}return hit},
   // The hunter that is after Cubi from behind, if there is one.
   behind(P){let b=null,l=13;for(const h of hunters){if(!h.a.root.visible||!AFTER.has(h.mode))continue;const p=h.a.root.position,q=p.distanceTo(P.at);if(-p.z<P.s-.5&&q<l){l=q;b=p}}return b},
   // Who is after Cubi, also when it only backs off for a moment.
   hunted(P){let b=null,l=34;for(const h of hunters){if(!h.a.root.visible||!(AFTER.has(h.mode)||h.mode==='flee'&&h.will>0))continue;const q=h.a.root.position.distanceTo(P.at);if(q<l){l=q;b=h}}return b},
   danger(P){let l=99;for(const h of hunters)if(h.a.root.visible&&AFTER.has(h.mode))l=min(l,h.a.root.position.distanceTo(P.at));return l},
   hit(P,r){for(const h of hazards){if(!h.a.root.visible||h.off?.())continue;snout.copy(h.a.root.position);if(h.out)snout.add(axis.set(0,0,h.out).applyQuaternion(h.a.root.quaternion));if(snout.distanceTo(P.at)<r+h.r)return {h,from:snout}}return null}}
}
