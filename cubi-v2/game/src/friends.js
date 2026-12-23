// Friends: animals caught in lost fishing nets. Cubi bites through the ropes, they come along, and each one can do something.
//   clownfish     shows shells (see friend() in secrets.js)
//   baby turtle   fetches pearls that Cubi misses
//   puffer        blows itself up and drives a hunter away before it bites
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {animal} from './animals.js'
import {middle,base,ground,HELPS} from './world.js'
import {LIFE} from '../../reference/life.js'
import {breathe} from './breath.js'
const {sin,cos,min,max,abs,exp,hypot,PI}=Math,CUTS=3
const KNOWN={
 'baby-sea-turtle':{name:'baby turtle',size:1.5,off:[-1.25,.35,.45],joined:'The baby turtle is your friend! It fetches pearls you miss'},
 'giant-puffer':{name:'little puffer',size:.45,off:[1.25,.25,-.3],joined:'The little puffer is your friend! It scares hunters away'}}
// A net in three pieces around an animal of half length r. Floats pull every loose piece up.
function net(r){
 const rope=new T.MeshStandardMaterial({color:0x2fc7a4,roughness:.8}),cork=new T.MeshStandardMaterial({color:0xff7a2a,roughness:.55}),o=new T.Group(),at=(a,b,k=1)=>new T.Vector3(r*1.05*cos(a)*cos(b)*k,r*.82*sin(b)*k,r*1.22*sin(a)*cos(b)*k),tube=l=>new T.TubeGeometry(new T.CatmullRomCurve3(l),l.length*3,.013,5)
 for(let i=0;i<CUTS;i++){const a0=i*2*PI/CUTS,g=[],row=(n,f)=>Array.from({length:n},(_,k)=>f(k/(n-1)));for(let k=0;k<5;k++){const a=a0+k/5*2*PI/CUTS;g.push(tube(row(9,t=>at(a+.12*sin(t*9+k),-1.25+2.6*t,1+.04*sin(t*11+k*2)))))}
   for(const b of [-.85,-.4,.05,.5,.95])g.push(tube(row(9,t=>at(a0+t*2*PI/CUTS,b+.07*sin(t*12+b*5)))))
   const p=new T.Group(),m=new T.Mesh(mergeGeometries(g),rope),c=new T.Mesh(new T.SphereGeometry(.085,16,12),cork);m.castShadow=c.castShadow=true;c.scale.y=1.35;c.position.copy(at(a0+PI/CUTS,1.05,1.12));p.add(m,c);o.add(p)}
 return o}

export async function createFriends(scene,{P,space,animals,secrets,say,hear,halo,bubbles,pearls,collect}){
 const d=new T.Vector3(),n=new T.Vector3(),e=new T.Vector3(),goal=new T.Vector3(),up=new T.Vector3(0,1,0),place=(u,s,h,o)=>o.set(middle(s)+u,base(s)+h,-s)
 const list=await Promise.all(HELPS.map(async q=>{const k=KNOWN[q.slug],a=await animal(scene,q.slug,k.size*LIFE[q.slug].size),h=ground(q.u,q.s)[0]-base(q.s)+.35+.5*a.length,f={...k,slug:q.slug,a,s:q.s,free:false,v:new T.Vector3(),cool:0,puff:0,task:null,rest:0},w=net(a.length*.5+.06),home=place(q.u,q.s,h,new T.Vector3());scene.add(w)
   let cuts=0,again=0;const reset=()=>{f.free=false;f.task=null;f.cool=f.puff=f.rest=0;f.v.set(0,0,0);cuts=0;a.root.scale.setScalar(1);w.position.copy(home);w.rotation.set(0,.4,0);for(const p of w.children){p.position.set(0,0,0);p.rotation.set(0,0,0);p.userData.t=-1;p.visible=true}spot.label='Help the '+k.name}
   const spot={kind:'help',again:true,s:q.s,u:q.u,h,at:home.clone(),before:11,after:1.2,can:()=>!f.free,stand:[-.5-a.length*.5,-Math.sign(q.u)*.75,.1],
     start(){this.near=false;this.end=null;this.label='';say('It is caught in an old net. Bite through the ropes!',3)},
     press(){if(!this.near||cuts>=CUTS||again>0)return;const p=w.children[cuts++];again=.22;p.userData.t=0;hear('crunch',home);halo.burst(home,4);if(cuts<CUTS){this.label='Bite again';return}
       f.free=true;this.label='';this.end=1.5;f.v.set(0,1.2,0);hear('join',home);say(k.joined,4.5);for(let i=0;i<9;i++)bubbles.blow(e.copy(home).add(n.set(.5*Math.random()-.25,.3*Math.random(),.5*Math.random()-.25)),up)},
     tick(dt){if(!this.near&&hypot(P.s-this.s-this.stand[0],P.u-this.u-this.stand[1])<.6){this.near=true;this.label='Bite the rope'}return this.end!=null?(this.end-=dt)<=0:this.t>20},leave(){this.label=f.free?'':'Help the '+k.name}}
   secrets.add(spot);Object.assign(f,{reset,tick(dt,t){again-=dt
     w.visible=abs(P.s-q.s)<80;for(const p of w.children)if(p.userData.t>=0){const x=p.userData.t+=dt;p.position.y+=dt*min(1.7,x*1.6);p.position.x+=dt*.25*sin(x*2+p.id);p.rotation.z+=dt*.5;p.rotation.x+=dt*.3;p.visible=x<7}
     if(!f.free){a.root.visible=w.visible;if(!w.visible)return;a.root.position.copy(home).addScaledVector(up,.03*sin(t*2));const pull=max(0,sin(t*1.3))**4;a.root.rotation.set(.12*pull*sin(t*17),PI*.75+.14*pull*sin(t*13),.1*pull*sin(t*15));w.rotation.set(.05*pull*sin(t*17),.4,.05*pull*sin(t*13));a.play(dt*(.5+1.6*pull));return}
     follow(f,dt,t)}});reset();return f}))
 const turtle=list.find(f=>f.slug==='baby-sea-turtle'),puffer=list.find(f=>f.slug==='giant-puffer')

 function follow(f,dt,t){const a=f.a,p=a.root.position;a.root.visible=true;f.cool-=dt;f.rest-=dt
   const near=P.hidden?.55:1;place(P.u+f.off[0]*near+.12*sin(t*1.1+f.s),P.s+f.off[1]*near+.2*sin(t*.7+f.s),max(P.h+f.off[2]*near+.1*sin(t*1.5+f.s),ground(P.u+f.off[0],P.s)[0]-base(P.s)+.4),goal);let fast=3.4,own=P.speed
   // The turtle fetches a pearl that Cubi is about to miss, one after the other and with a short rest.
   if(f===turtle){if(f.task&&(f.task.got||(f.time-=dt)<0)){f.task=null;f.rest=.5}
     if(!f.task&&f.rest<0&&P.live&&!secrets.busy)for(const q of pearls){if(q.got||q.s<P.s-1.2||q.s>P.s+3.2)continue;const l=hypot(q.u-P.u,q.h-P.h);if(l>1.05&&l<4.2){f.task=q;f.time=2.2;break}}
     if(f.task){place(f.task.u,f.task.s,f.task.h,goal);fast=9;own=0;if(p.distanceTo(goal)<.45){collect(f.task);f.task=null;f.rest=1}}}
   if(f.puff>0){f.puff-=dt;if(f.foe){goal.copy(P.at).lerp(f.foe,.45);fast=8}}else f.foe=null
   {const k=f.puff>0?1.75:1,s=a.root.scale.x;a.root.scale.setScalar(s+(k-s)*(1-exp(-(f.puff>0?14:3)*dt)))}
   d.copy(goal).sub(p);const l=d.length();if(l>25){p.copy(goal);return}d.multiplyScalar(min(fast+(l>3?4:0),l*(f.task?7:2.6))/max(l,1e-4)).addScaledVector(P.dir,own);f.v.lerp(d,1-exp(-(f.task||f.foe?8:3.6)*dt));p.addScaledVector(f.v,dt)
   n.set(0,0,0);if(space.push(p,.26,n)>0)p.add(n.clampLength(0,.12));n.copy(p).sub(P.at);const r=n.length();if(r<.85&&r>.01&&!P.hidden)p.addScaledVector(n,dt*5*(.85-r)/r)
   if(f.puff>0&&f.foe)d.copy(f.foe).sub(p);else if(f.v.lengthSq()>.05)d.copy(f.v).setY(f.v.y*.6);else d.copy(P.dir);a.face(d,dt,5);a.play(dt*(.8+.22*f.v.length()))}
 // Called by a hunter right before it bites.
 P.guard=from=>{if(!puffer.free||puffer.cool>0)return false;puffer.cool=20;puffer.puff=1.7;puffer.foe=from.clone();hear('grunt',from);say('Your puffer blows itself up and scares it away!',3.4);halo.burst(puffer.a.root.position,6);return true}
 return {list,turtle,puffer,update(dt,t){for(const f of list)f.tick(dt,t)},reset(){for(const f of list)f.reset()},
   get count(){return list.filter(f=>f.free).length+(animals.state.friend?1:0)},
   get badges(){return [{a:animals.hosts.clownfish,on:()=>animals.state.friend,title:'Clownfish: shows you shells'},{a:turtle.a,on:()=>turtle.free,title:'Baby turtle: fetches pearls you miss'},{a:puffer.a,on:()=>puffer.free,title:'Little puffer: scares hunters away'}]}}
}

// Small pictures of the friends for the corner of the screen, drawn from the animals themselves.
export async function portraits(renderer,environment,badges,box){
 const N=144,target=new T.WebGLRenderTarget(N,N,{type:T.FloatType,samples:4}),scene=new T.Scene(),camera=new T.PerspectiveCamera(24,1,.05,50),sun=new T.DirectionalLight(0xffffff,2.6),old=[renderer.getRenderTarget(),renderer.getClearColor(new T.Color()),renderer.getClearAlpha()];sun.position.set(-1,2,2.5);scene.add(sun,new T.HemisphereLight(0xe6f7ff,0xb9a88a,1.6));scene.environment=environment
 // Let the graphics card build the programs first, otherwise the page stops for them.
 renderer.setRenderTarget(target);const built=badges.map(({a})=>renderer.compileAsync(a.root,camera,scene));renderer.setRenderTarget(old[0]);await Promise.all(built)
 const list=[];for(const {a,title} of badges){await breathe();const r=a.root,kept=[r.parent,r.position.clone(),r.quaternion.clone(),r.visible];scene.add(r);r.visible=true;r.position.set(0,0,0);r.rotation.set(0,PI*.32,0);const l=a.length;camera.position.set(0,.12*l,2.75*l);camera.lookAt(a.mid.x*.2,a.mid.y,0)
   renderer.setRenderTarget(target);renderer.setClearColor(0,0);renderer.clear();renderer.render(scene,camera);const px=new Float32Array(4*N*N);renderer.readRenderTargetPixels(target,0,0,N,N,px)
   kept[0].add(r);r.position.copy(kept[1]);r.quaternion.copy(kept[2]);r.visible=kept[3]
   const c=document.createElement('canvas');c.width=c.height=N;const x=c.getContext('2d'),im=x.createImageData(N,N);for(let j=0;j<N;j++)for(let i=0;i<N;i++){const q=4*((N-1-j)*N+i),o=4*(j*N+i),A=min(1,px[q+3]);for(let k=0;k<3;k++){const v=min(1,max(0,px[q+k]));im.data[o+k]=255*(v<.0031308?12.92*v:1.055*v**(1/2.4)-.055)}im.data[o+3]=255*A}x.putImageData(im,0,0)
   const d=document.createElement('div');d.title=title;d.append(c);list.push(d);renderer.setRenderTarget(old[0]);renderer.setClearColor(old[1],old[2])}
 box.replaceChildren(...list);target.dispose()
}
