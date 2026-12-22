// Secrets along the way, and the curious clownfish that finds some of them. F (or a tap on the sign) stops Cubi there.
//   find   a shell on the ground, the clownfish shows the way     clam   wait until it opens and take the pearl before it closes
//   clean  cleaner wrasses give the toxin a second dose          hide   tall anemones and seagrass, while something hunts Cubi
//   chest  in the ship
// Swimming past costs nothing. Golden pearls are counted on their own.
import * as T from 'three'
import {clamp,lerp,smooth,random} from './noise.js'
import {middle,base,ground,HOMES,HIDES} from './world.js'
import {nacre,createShell} from './nacre.js'
import {place} from './animals.js'

const {sin,cos,min,max,abs,PI,exp,hypot}=Math,AHEAD=8.5
// Where shells lie that the clownfish likes to show, and where the chest stands.
const FINDS=[70,142,212,292,360],CHEST={s:255,u:-1.9}

function chest(scene){
 const wood=new T.MeshStandardMaterial({color:0x7a4a26,roughness:.85}),iron=new T.MeshStandardMaterial({color:0xb98a35,roughness:.42,metalness:.55}),gold=new T.MeshStandardMaterial({color:0xffc83a,roughness:.25,metalness:.35,emissive:0xff9a10,emissiveIntensity:.35})
 const o=new T.Group(),lid=new T.Group(),box=(w,h,d,x,y,z,m,to=o)=>{const q=new T.Mesh(new T.BoxGeometry(w,h,d),m);q.position.set(x,y,z);q.castShadow=q.receiveShadow=true;to.add(q)}
 box(1,.07,.62,0,.035,0,wood);box(1,.42,.07,0,.25,.275,wood);box(1,.42,.07,0,.25,-.275,wood);box(.07,.42,.5,.465,.25,0,wood);box(.07,.42,.5,-.465,.25,0,wood)
 const half=r=>{const g=new T.CylinderGeometry(r,r,1,20,1,false,0,PI);g.rotateZ(PI/2);return g},top=new T.Mesh(half(.31),wood);top.rotation.x=0;lid.add(top)
 for(const x of [-.34,.34]){box(.09,.44,.65,x,.24,0,iron);const b=new T.Mesh(half(.325),iron);b.scale.x=.09;b.position.x=x;lid.add(b)}box(.16,.17,.05,0,.4,.31,iron)
 for(const m of lid.children){m.position.z+=.31;m.castShadow=m.receiveShadow=true}lid.position.set(0,.46,-.31);o.add(lid)
 // The curved side of the lid must point up, whatever way the half cylinder was cut.
 const p=top.geometry.attributes.position;let y=0;for(let i=0;i<p.count;i++)y+=p.getY(i);if(y<0)for(const m of lid.children)m.rotation.x=PI
 else if(abs(y)<1e-3){let z=0;for(let i=0;i<p.count;i++)z+=p.getZ(i);for(const m of lid.children)m.rotation.x=z>0?-PI/2:PI/2}
 const rnd=random(5),coins=new T.InstancedMesh(new T.CylinderGeometry(.055,.055,.016,14),gold,70),e=new T.Object3D();for(let i=0;i<70;i++){const x=.8*rnd()-.4,z=.42*rnd()-.21;e.position.set(x,.3+.12*(1-hypot(x/.45,z/.25)*.7)+.03*rnd(),z);e.rotation.set(rnd()*1.2,rnd()*6,rnd()*1.2);e.updateMatrix();coins.setMatrixAt(i,e.matrix)}o.add(coins)
 const s=CHEST.s,u=CHEST.u;o.position.set(middle(s)+u,ground(u,s)[0]-.04,-s);o.rotation.set(.04,.75,-.07);scene.add(o);return {o,lid}
}

export function createSecrets(scene,{P,space,reef,animals,worms,shoals,bubbles,halo,say,hear,score}){
 const shape=new T.SphereGeometry(.2,28,20),skin=nacre('gold')
 const pearl=()=>{const m=new T.Mesh(shape,skin);m.visible=false;m.castShadow=true;scene.add(m);return m},flying=[],spots=[],up=new T.Vector3(0,1,0),d=new T.Vector3(),n=new T.Vector3(),e=new T.Vector3(),goal=new T.Vector3(),rnd=random(83)
 let busy=null,offer=null,time=0,found=0,kept=null
 // A golden pearl rises, glides to Cubi and counts.
 const give=(m,at)=>{m.visible=true;m.position.copy(at);m.scale.setScalar(1);flying.push({m,from:at.clone(),t:0})}
 const add=o=>{spots.push(Object.assign({done:false,t:0,before:AHEAD,after:.6,can:()=>true},o))}
 const height=(u,s)=>ground(u,s)[0]-base(s)

 // ---- Shells with a pearl inside, on free ground beside the path. The clownfish knows them.
 for(const s0 of FINDS){let best=null;for(const ds of [0,1.2,-1.2,2.4,-2.4,3.6,-3.6]){for(const u of [1.7,-1.7,1.3,-1.3,2.1,-2.1]){if(s0>318&&u>0)continue;const s=s0+ds,h=height(u,s)+.55;place(u,s,h,e);n.set(0,0,0);if(space.push(e,.42,n)<.02){best={s,u,h};break}}if(best)break}
   if(!best)continue;const m=pearl(),shell=createShell(scene),bed=place(best.u,best.s,best.h-.55);shell.o.position.copy(bed).y+=.21;shell.o.rotation.set(-.12,-best.u*.22,.05);shell.o.scale.setScalar(1.55);shell.open(0);const inside=new T.Vector3(0,.09,.3).applyEuler(shell.o.rotation).multiplyScalar(1.55).add(shell.o.position);add({...best,kind:'find',at:place(best.u,best.s,best.h),m,shell,label:'Open the shell',stand:[-1.35,-Math.sign(best.u)*.55,.45],
     start(){say('What is inside?')},tick(dt){if(this.t>.5&&this.t<2.2&&Math.random()<dt*14)bubbles.blow(e.copy(this.at).addScaledVector(up,-.35),up);this.lift=smooth(.6,1.7,this.t);m.visible=this.lift>.02||this.given;if(!this.given){m.position.copy(inside);m.scale.setScalar(.8)}if(this.t>2.3&&!this.given){this.given=true;give(m,inside)}return this.t>3.6}})}

 // ---- Giant clams with a pearl inside, a large one near the path in each part. Not beside the home of the clownfish, which Cubi should not miss.
 for(const [a,b] of [[14,66],[96,134],[166,232],[300,352],[366,430]]){
   const w=worms.clams.filter(w=>w.s>a&&w.s<b&&abs(w.s-HOMES[1].s)>9&&spots.every(o=>abs(o.s-w.s)>5)).map(w=>({w,u:w.a.root.position.x-middle(w.s)})).filter(q=>abs(q.u)<4.8&&up.clone().applyQuaternion(q.w.a.root.quaternion).y>.75).sort((x,y)=>abs(x.u)-3*x.w.a.length-abs(y.u)+3*y.w.a.length)[0];if(!w)continue
   const c=w.w,m=pearl(),L=c.a.length,at=c.a.root.position.clone().addScaledVector(d.copy(up).applyQuaternion(c.a.root.quaternion),L*.25),h=at.y-base(c.s),side=Math.sign(w.u)
   add({kind:'clam',s:c.s,u:w.u,h,at,m,c,inside:clamp(L*.6,.25,1),label:'Wait for the pearl',stand:[-.75-L*.5,-side*(.75+L*.45),.75+L*.2],
     start(){c.snap=true;this.calm=false;this.open=0;this.early=0;say('Stay calm until it opens, then press F')},
     // F while it is open takes the pearl. Too early frightens it.
     press(){if(this.given||!this.calm)return;if(c.mode==='calm'||c.mode==='open'&&c.time>11){this.given=true;give(m,at);this.end=.9}else if(this.t>.4&&c.mode!=='shut'){c.snap=true;hear('shut',at);this.wait=.5;if(++this.early>2){this.end=.6;say('It will not open for you any more')}else say('Too early! It closes again')}},
     tick(dt){// It closes when Cubi swims up, and only opens for a guest who keeps still.
       if(!this.calm&&this.t>.5&&hypot(P.s-this.s-this.stand[0],P.u-this.u-this.stand[1])<.7){this.calm=c.still=true;c.snap=false}
       if(this.wait>0&&(this.wait-=dt)<=0)c.snap=false;const ready=this.calm&&!(this.wait>0)&&(c.mode==='calm'||c.mode==='open'&&c.time>11);if(ready&&!this.hot&&!this.given)hear('ready',at);this.label=this.given?'':ready?'Take it!':'Wait…';this.hot=ready&&!this.given
       if(ready&&!this.given&&(this.open+=dt)>2.1){c.snap=true;hear('shut',at);this.end??=.8;say('Too late, it closed')}
       if(this.end!=null&&(this.end-=dt)<=0||this.t>16){c.snap=c.still=false;return true}return false},
     leave(){c.snap=c.still=false}})}

 // ---- Cleaning stations.
 {let last=-99;for(const g of shoals.groups.filter(g=>g.slug==='cleaner-wrasse'&&g.l.how==='hover').sort((a,b)=>a.s-b.s)){if(abs(g.u)>4.9||g.s<16||g.s-last<70||spots.some(o=>abs(o.s-g.s)<5))continue;last=g.s
   add({kind:'clean',s:g.s,u:g.u,h:g.h,at:place(g.u,g.s,g.h),label:'Get cleaned',can:()=>!P.spare,stand:[-.5,-Math.sign(g.u)*.9,.15],start(){g.guest=true;this.near=0;say('The cleaner wrasses come to you')},
     tick(dt){this.near+=g.list.some(x=>x.live&&x.p.distanceTo(P.at)<1.25)?dt:0;if(this.near>1.9||this.t>6){P.spare=1;P.dose=1;say('Clean as new! Your toxin has a second dose');hear('clean');return true}return false},leave(){g.guest=false}})}}

 // ---- Hiding places. Cubi slips in, the hunter searches around it. F again comes out, also too early.
 for(const q of HIDES){const h=max(.7,height(q.u,q.s)+.72),at=place(q.u,q.s,h+.9),mid=place(q.u,q.s,h),eye=mid.clone();add({kind:'hide',again:true,s:q.s,u:q.u,h,at,eye,label:'Hide!',before:10,after:1.2,can:()=>!!animals.hunted(P),stand:[0,0,0],
   start(){this.end=null;this.was=false;this.label='';eye.copy(mid)},press(){if(P.hidden)this.end=0},
   tick(dt){const hunter=animals.hunted(P);if(P.at.distanceTo(mid)<.85){if(!P.hidden)hear('safe');P.hidden=true;this.was=true;this.label='Come out'}
     eye.lerp(hunter?hunter.a.root.position:mid,1-exp(-2*dt));if(P.hidden&&!hunter&&this.end==null){this.end=1.1;say('It lost you. Well hidden!');hear('driven')}
     return this.end!=null&&(this.end-=dt)<=0||this.t>18||!this.was&&this.t>6},leave(){P.hidden=false;this.label='Hide!'}})}

 // ---- The chest.
 const C=chest(scene),cm=pearl();{const h=height(CHEST.u,CHEST.s)+.55;add({kind:'chest',s:CHEST.s,u:CHEST.u,h,at:C.o.position.clone().addScaledVector(up,.55),label:'Open the chest',stand:[-1.35,.75,.65],start(){hear('chest',this.at)},
   tick(dt){this.lift=min(1,(this.lift||0)+dt*.75);if(this.lift>.3&&this.t<2.4&&Math.random()<dt*16)bubbles.blow(e.copy(C.o.position).addScaledVector(up,.5),up);if(this.lift>.85&&!this.given){this.given=true;give(cm,this.at);say('An old treasure!')}return this.t>3.2}})}
 const golden=spots.filter(o=>o.m||o.kind==='chest').sort((a,b)=>a.s-b.s),total=golden.length
 {const n={};for(const o of golden){n[o.kind]=(n[o.kind]||0)+1;o.id=o.kind+n[o.kind]}}

 const stop=()=>{if(!busy)return;busy.leave?.();if(!busy.again)busy.done=true;busy=null;P.hidden=P.refuge=false;if(kept){P.tu=kept[0];P.th=kept[1];kept=null}}
 function act(){if(busy){busy.press?.();return true}if(!offer)return false;P.refuge=true;busy=offer;offer=null;hear('act');busy.t=0;kept=[P.tu,P.th];busy.start?.();return true}

 // ---- The clownfish. It keeps Cubi company, plays, and every now and then something catches its eye and it falls behind.
 const pal={mode:'near',t:0,next:6,at:new T.Vector3(),told:false,puff:0},SIGHTS=reef.colonies.filter(p=>p.size>.6&&abs(p.at.x-middle(-p.at.z))<4.4)
 function friend(p,dt,v){
   pal.t+=dt;const lag=P.s+p.z,x=spots.find(o=>o.kind==='find'&&!o.done&&(o===busy||P.s>o.s-17&&P.s<o.s+1.4));let fast=2.6,ride=1
   if(x){if(pal.mode!=='find'){pal.mode='find';pal.t=0}const w=time*(x===busy?6:3.4),r=x===busy?.28:.5;goal.copy(x.at).add(d.set(r*cos(w),.12*sin(w*.7)+(x===busy?.1:.3),r*sin(w)));fast=7;ride=0
     if(p.distanceTo(x.at)<1.3){if((pal.puff-=dt)<0){pal.puff=.22+.2*Math.random();bubbles.blow(p,up);hear('bubble',p)}if(!x.told){x.told=true;hear('find',p);say('Your friend found a shell! Press F to open it')}}}
   else{if(pal.mode==='find'){pal.mode='near';pal.t=0;pal.next=5+5*Math.random()}
     if(pal.mode==='near'&&pal.t>pal.next&&lag<1.5&&!P.shock){const l=SIGHTS.filter(c=>-c.at.z>P.s+3.5&&-c.at.z<P.s+8);if(l.length){const c=l[Math.floor(Math.random()*l.length)];pal.at.copy(c.at).add(d.set(0,.62*c.size,0).applyQuaternion(c.q)).addScaledVector(up,.3);pal.mode='look';pal.t=0;hear('curious',p);if(!pal.told){pal.told=true;say('Your friend is curious. It will catch up')}}else pal.next+=1}
     if(pal.mode==='look'&&(pal.t>6||lag>2.9)){pal.mode='near';pal.t=0;pal.next=7+6*Math.random()}
     if(pal.mode==='look'){const w=time*2.6;goal.copy(pal.at).add(d.set(.32*cos(w),.1*sin(w*1.7),.32*sin(w)));fast=6.4;ride=0}
     // Beside Cubi, and now and then once around it.
     else{const k=(pal.t%6.5)/1.7,a=k<1?PI*2*smooth(0,1,k):0;place(P.u+(P.hidden?.4:.95)*cos(a)+.15*sin(time*1.1),P.s-.25+.25*sin(time*.7),P.h+.15+.85*sin(a)+.12*sin(time*1.7),goal);fast=lag>7?6:2.4}}
   d.copy(goal).sub(p);const l=d.length();d.multiplyScalar(min(fast,l*2.3)/max(l,1e-4));if(ride)d.addScaledVector(P.dir,busy?0:P.speed);v.lerp(d,1-exp(-3.4*dt))
   n.copy(p).sub(P.at);const r=n.length();const room=P.hidden?.45:.8;if(r<room&&r>.001)v.addScaledVector(n,dt*14*(room-r)/r);p.addScaledVector(v,dt);n.set(0,0,0);if(space.push(p,.22,n)>0)p.add(n.clampLength(0,.12))
   pal.lag=lag}

 const api={act,add,shells:()=>spots.filter(o=>o.shell&&!o.done&&!o.lift&&abs(P.s-o.s)<30).map(o=>o.shell.o),pearls:()=>golden.filter(o=>o.m?.visible).map(o=>o.m).concat(cm.visible?[cm]:[]),friend,spots,golden,total,pal,get busy(){return busy},get offer(){return offer},get found(){return found},
   // Where Cubi should wait, for the steering in main.js.
   get stop(){if(!busy)return null;const [s,u,h]=busy.stand;return {s:busy.s+s,u:busy.u+u,h:busy.h+h}},
   // How much the clownfish slows Cubi down when it falls behind.
   get drag(){return animals.state.friend&&pal.mode==='look'?.25*smooth(-1,2,pal.lag||0):0},
   cancel:stop,
   reset(){stop();found=0;offer=null;for(const o of spots){o.done=o.given=o.told=false;o.t=o.lift=0;o.end=null;if(o.m)o.m.visible=false;if(o.kind==='clam')o.label='Wait for the pearl';if(o.kind==='hide')o.label='Hide!'}for(const f of flying)f.m.visible=false;flying.length=0;cm.visible=false;pal.mode='near';pal.t=0;pal.next=5;pal.told=false;P.spare=0;P.hidden=P.refuge=false},
   update(dt,t,live){time=t
     if(busy){busy.t+=dt;if(!live||P.shock>1.2||busy.tick(dt))stop()}
     offer=null;if(live&&!busy&&!P.shock){let near=99;for(const o of spots){if(o.done||P.s<o.s-o.before||P.s>o.s+o.after||!o.can())continue;const l=abs(o.s-P.s)-(o.kind==='hide'?20:0);if(l<near){near=l;offer=o}}}
     // Clams show their pearl while they are open.
     for(const o of spots)if(o.kind==='clam'&&!o.given){const c=o.c,k=!o.done&&c.a.root.visible?(c.mode==='calm'?1:c.mode==='open'?smooth(8.5,12,c.time):c.mode==='shut'?1-smooth(5,5.5,c.time):0):0;o.m.visible=k>.01;if(k>.01){o.m.position.copy(o.at);o.m.scale.setScalar(o.inside*k)}}
     for(const o of spots)if(o.shell){o.shell.o.visible=abs(P.s-o.s)<70;if(o.shell.o.visible)o.shell.open(o.lift||0)}
     {const o=spots.find(o=>o.kind==='chest'),k=o.lift||0;C.lid.rotation.x=-1.95*k*k*(3-2*k);C.o.visible=abs(P.s-o.s)<80}
     for(let i=flying.length;i--;){const f=flying[i];f.t+=dt;const k=smooth(.75,1.45,f.t),q=min(1,f.t/.75);e.copy(f.from).addScaledVector(up,.7*q*(2-q));e.lerp(P.at,k);f.m.position.copy(e);f.m.rotation.y+=dt*3;f.m.scale.setScalar(lerp(1.15,.5,k));if(Math.random()<dt*22)halo.burst(e,1)
       if(f.t>1.45){f.m.visible=false;flying.splice(i,1);found++;score(golden.find(o=>o.m===f.m)||golden.find(o=>o.kind==='chest'));halo.burst(P.at,18);hear('gold');say('A golden pearl! '+found+' of '+total,3)}}}
 }
 return api
}
