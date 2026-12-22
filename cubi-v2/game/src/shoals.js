// Hundreds of reef fish. Each species is drawn in one go; the graphics card moves the joints.
// The movement comes unchanged from the reviewed animation, stored as a small table of joint positions.
import * as T from 'three'
import {load} from './reef.js'
import {clamp,lerp,random} from './noise.js'
import {withSea} from './water.js'
import {neon,SKIN} from './neon.js'
import {blend,shows} from './blend.js'
import {flow} from './currents.js'
import {middle,slope,base,ground,LENGTH,PARTS} from './world.js'
import {LIFE,hunts} from '../../reference/life.js'
import {BONDS} from '../../reference/bonds.js'
import {LOOKS,FINISH} from '../../reference/looks.js'

const {sin,cos,max,min,abs,hypot}=Math,RATE=15
function table({scene,animations}){
 let skin;scene.traverse(o=>{if(o.isSkinnedMesh)skin??=o});const {bones,boneInverses}=skin.skeleton,clip=animations[0],frames=Math.round(clip.duration*RATE),w=3*bones.length,data=new Float32Array(4*w*frames),mixer=new T.AnimationMixer(scene),m=new T.Matrix4();mixer.clipAction(clip).play()
 for(let f=0;f<frames;f++){mixer.setTime(f/RATE);scene.updateMatrixWorld(true);bones.forEach((b,i)=>{const e=m.multiplyMatrices(b.matrixWorld,boneInverses[i]).elements;for(let r=0;r<3;r++)for(let c=0;c<4;c++)data[4*(f*w+3*i+r)+c]=e[4*c+r]})}
 const t=new T.DataTexture(data,w,frames,T.RGBAFormat,T.FloatType);t.needsUpdate=true;return {t,frames}
}
// Distance at which the light copy takes over, the same for every size: deep in the haze. Nearer, the dotted blend
// would glitter on a moving fish.
const FAR=[54,140]
async function species(scene,slug,count){
 const files=await Promise.all(['mid','far'].map(l=>load('models/'+slug+'-'+l+'.glb'))),{t,frames}=table(files[0]),box=new T.Box3(),uniforms={moves:{value:t},frames:{value:frames}}
 files[0].scene.traverse(o=>{if(o.isMesh){o.geometry.computeBoundingBox();box.union(o.geometry.boundingBox)}});const span=box.max.z-box.min.z
 const levels=files.map((file,level)=>{const list=[],n=count;file.scene.traverse(o=>{if(!o.isMesh)return;const g=o.geometry,m=o.material.clone();
   for(const q of [m.map,m.normalMap,m.roughnessMap])if(q)q.anisotropy=8;{const [rough,shine]=SKIN[slug]||FINISH[LOOKS[slug].finish];m.envMapIntensity=shine;m.roughness=min(1,m.roughness*rough/.66)}if(m.transparent){m.depthWrite=false;m.forceSinglePass=true;m.side=T.DoubleSide}m.customProgramCacheKey=()=>'shoal'+slug+level
   m.onBeforeCompile=s=>{withSea(s);Object.assign(s.uniforms,uniforms);s.vertexShader=`uniform sampler2D moves;uniform float frames;attribute vec4 skinIndex,skinWeight;attribute vec2 beat;varying float vTone;
     mat4 joint(float b,int f){int x=int(b+.5)*3;return transpose(mat4(texelFetch(moves,ivec2(x,f),0),texelFetch(moves,ivec2(x+1,f),0),texelFetch(moves,ivec2(x+2,f),0),vec4(0.,0.,0.,1.)));}
     mat4 pose(int f){return joint(skinIndex.x,f)*skinWeight.x+joint(skinIndex.y,f)*skinWeight.y+joint(skinIndex.z,f)*skinWeight.z+joint(skinIndex.w,f)*skinWeight.w;}
     `+s.vertexShader.replace('void main() {','void main() {\n// Whole numbers for the row: mod(120.,120.) may return 120 on a graphics card, and the row after the last is empty.\nint row=int(floor(beat.x)),rows=int(frames);mat4 body=pose(row%rows)*(1.-fract(beat.x))+pose((row+1)%rows)*fract(beat.x);vTone=beat.y;')
       .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nobjectNormal=mat3(body)*objectNormal;').replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed=(body*vec4(transformed,1.)).xyz;')
     blend(s,level?FAR[0]:0,FAR[level],'distance(instanceMatrix[3].xyz,cameraPosition)')
     s.fragmentShader='varying float vTone;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=vTone;')
     neon(s,slug,{from:box.min.z,span})}
   const mesh=new T.InstancedMesh(g,m,n),beat=new T.InstancedBufferAttribute(new Float32Array(2*n),2);g.setAttribute('beat',beat);beat.setUsage(T.DynamicDrawUsage);mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.count=0;scene.add(mesh);list.push({mesh,beat})});return {list,n,used:0}})
 return {levels,frames,k:1/(box.max.z-box.min.z)}
}
// shy: how early a fish turns away from Cubi or a hunter. Small hovering fish dive into the corals, others make room or leave.
// how: hover stays over its corals and picks at the water, roam follows a long loop along the reef, stream keeps pace with Cubi in the open water.
// n: fish in a group. groups: how many along the course. high: height above the path.
// Size, home corals, favorite parts of the course and hunters come from reference/life.js, the shine from reference/looks.js.
const HABITS={
 'blue-green-chromis':{shy:1.2,n:24,groups:8,how:'hover',spread:[1.7,.8,1.7],high:[2,3.4]},
 'yellowtail-damselfish':{shy:.55,n:7,groups:13,how:'hover',spread:[1.4,.5,1.4],high:[1.2,2.6]},
 'anthias':{shy:1.1,n:26,groups:8,how:'hover',spread:[1.7,1.5,2.2],high:[2.4,5]},
 'cleaner-wrasse':{n:2,groups:6,how:'hover',spread:[.5,.3,.5],high:[1.2,2.4]},
 'silversides':{shy:1.5,n:70,groups:4,how:'roam',spread:[2.3,.9,3.4],high:[5.4,7.5]},
 'needlefish':{n:7,groups:4,how:'roam',spread:[2.2,.35,3],high:[9.5,11.5]},
 'lunar-fusilier':{n:40,groups:1,how:'stream',spread:[2.8,2,8]},
 'schooling-bannerfish':{n:10,groups:4,how:'roam',spread:[1.3,.9,1.7],high:[3,5]},
 'palette-surgeonfish':{n:9,groups:4,how:'roam',spread:[1.5,.8,2],high:[2.2,3.8]},
 'moorish-idol':{n:3,groups:5,how:'roam',spread:[.7,.5,1],high:[2,4]},
 'threadfin-butterflyfish':{shy:1.5,n:2,groups:7,how:'roam',spread:[.5,.3,.7],high:[1.5,3.2]},
 'foxface-rabbitfish':{shy:1.6,n:2,groups:5,how:'roam',spread:[.6,.3,.8],high:[1.6,3.2]},
 'emperor-angelfish':{n:2,groups:4,how:'roam',spread:[.9,.4,1.2],high:[1.8,3.4]},
 'clown-surgeonfish':{n:4,groups:4,how:'roam',spread:[1.2,.5,1.6],high:[1.6,3]},
 'brown-sailfin-tang':{n:4,groups:4,how:'roam',spread:[1.1,.5,1.4],high:[1.4,3]},
 'orange-lined-triggerfish':{n:2,groups:4,how:'roam',spread:[1,.5,1.2],high:[1.8,3.6]},
 'parrotfish':{shy:1.3,n:3,groups:5,how:'roam',spread:[1.4,.5,2],high:[1.8,3.4]},
 'coral-grouper':{shy:1.3,n:1,groups:5,how:'roam',spread:[.2,.1,.2],high:[1.2,2.2]},
 'clown-triggerfish':{n:1,groups:3,how:'roam',spread:[.2,.1,.2],high:[1.8,3.4]},
 'titan-triggerfish':{shy:.5,n:1,groups:3,how:'roam',spread:[.2,.1,.2],high:[2,3.6]},
 'blackspotted-puffer-yellow':{n:1,groups:4,how:'roam',spread:[.2,.1,.2],high:[1.2,2.4]},
 'trumpetfish':{n:2,groups:4,how:'roam',spread:[.8,.4,1.2],high:[2,3.6]},
 'bigfin-reef-squid':{shy:1.5,n:7,groups:2,how:'roam',spread:[1.7,.4,.8],high:[4.4,6]},
 'pink-skunk-clownfish':{shy:.8,n:3,groups:0,how:'hover',spread:[.5,.25,.5]}
}
// Cleaners that work on one large animal: [species, customer, how many, where on its body].
const CREWS=[['schooling-bannerfish','mola-mola-ocean-sunfish',7,'head'],['emperor-angelfish','mola-mola-ocean-sunfish',2,'tail'],['cleaner-wrasse','mola-mola-ocean-sunfish',2,'flank'],['brown-sailfin-tang','grazing-turtle',3,'top'],['cleaner-wrasse','manta-ray',3,'top']].filter(([a,b])=>BONDS.some(k=>k[0]===a&&k[1]==='clean'&&k[2]===b))
// Groupers that hunt together with an animal on the ground: they keep above it and strike what flees.
const TEAMS=[['coral-grouper','moray-eel',1,'over'],['coral-grouper','octopus',1,'over']].filter(([a,b])=>BONDS.some(k=>k[0]===a&&k[1]==='hunt'&&k[2]===b))
const CUSTOMERS=new Set(BONDS.filter(k=>k[0]==='cleaner-wrasse'&&k[1]==='clean').map(k=>k[2]))
// Place along the course for a share q from 0 to 1: favorite parts get more of the groups.
const ENDS=[...PARTS.map(p=>max(4,p[0])),LENGTH+25],along=(slug,q)=>{const w=LIFE[slug].where.map((v,i)=>v*(ENDS[i+1]-ENDS[i]));let r=q*w.reduce((a,b)=>a+b,0);for(let i=0;i<4;i++){if(r<=w[i]&&w[i])return ENDS[i]+(ENDS[i+1]-ENDS[i])*r/w[i];r-=w[i]}return ENDS[4]}
export async function createShoals(scene,world,space,reef,animals,caught,anemones,progress){
 const rnd=random(77),groups=[],names=Object.keys(HABITS),tri=()=>rnd()+rnd()-1;let done=0
 for(const slug of names){const l=HABITS[slug]
   for(let g=0;g<l.groups;g++){const s=along(slug,(g+.15+.7*rnd())/l.groups),c=world.canyon(s),d=world.drop(s),side=d>.5?(rnd()<.45?-1:1):rnd()<.5?-1:1,u=side*lerp(lerp(2.6,5.2,rnd()),lerp(2.2,3,rnd()),max(c,side<0?d:0))+(d>.5&&side>0?2.5*rnd():0);groups.push({slug,l,s,u,h:l.high?lerp(...l.high,rnd()):4})}}
 for(const a of anemones)groups.push({slug:'pink-skunk-clownfish',l:HABITS['pink-skunk-clownfish'],s:a.s,u:a.u,h:0,low:1.15})
 for(const [slug,host,n,part] of [...CREWS,...TEAMS]){const a=animals.hosts[host];if(a)groups.push({slug,l:{...HABITS[slug],shy:.5,n,how:'attend',spread:[1,1,1]},s:0,u:0,h:3,body:a,part,team:part==='over'})}
 // Company from reference/bonds.js: up to half the groups of a species join the nearest group of a partner. A trumpetfish hides
 // behind its partner, others share the way.
 for(const [a,kind,b] of BONDS){if(!['shadow','follow','school'].includes(kind)||HABITS[a]?.how!=='roam'||HABITS[b]?.how!=='roam')continue
   const all=groups.filter(g=>g.slug===a&&g.l.how==='roam');for(const g of all){if(g.with||g.guests||all.filter(o=>o.with).length>=all.length/2)continue
     const h=groups.filter(o=>o.slug===b&&o.l.how==='roam'&&!o.with&&!o.guests&&abs(o.s-g.s)<60).sort((x,y)=>abs(x.s-g.s)-abs(y.s-g.s))[0];if(!h)break;g.with=h;g.tie=kind;h.guests=1;g.s=h.s;g.u=h.u;g.h=h.h+(kind==='school'?.35:.1);break}}
 // Small fish settle over a coral that shelters them, each group over its own.
 const taken=new Set(),up=new T.Vector3();for(const g of groups){const home=LIFE[g.slug].home;if(g.l.how!=='hover'||g.low||!home)continue;let best=null,top=-9
   for(const p of reef.colonies){const i=home.indexOf(p.kind);if(i<0||p.size<.6||taken.has(p))continue;const s=-p.at.z,u=p.at.x-middle(s);if(abs(s-g.s)>15||abs(u)<1.7||abs(u)>6.2)continue;const v=min(p.size,2)-.35*i-.05*abs(s-g.s)-.12*abs(u);if(v>top){top=v;best=p}}
   if(best){taken.add(best);g.s=-best.at.z;g.u=best.at.x-middle(g.s);const y=best.at.y-base(g.s)+up.set(0,.5*best.size,0).applyQuaternion(best.q).y;g.h=clamp(y+.75+g.l.spread[1]*.6,g.l.high[0],g.l.high[1]+1.2);g.home=best.kind}}
 const fish=[];for(const g of groups){g.q=rnd()*40;if(g.with)g.q=0;g.list=Array.from({length:g.l.n},()=>({off:new T.Vector3(tri()*g.l.spread[0],tri()*g.l.spread[1],tri()*g.l.spread[2]),p:new T.Vector3(),v:new T.Vector3(),turn:new T.Quaternion(),live:false,q:rnd()*60,size:LIFE[g.slug].size*(.66+.52*rnd()**.75),beat:rnd()*100,tone:lerp(.86,1.1,rnd()),pace:lerp(.85,1.2,rnd()),fear:0,hop:new T.Vector3(),rest:rnd()*5,go:0,roll:0,wall:new T.Vector3(),tick:Math.floor(rnd()*3)}));g.list.forEach((x,i)=>{x.part=i%3;if(x.q*7%1<.16)x.off.multiplyScalar(1.6)});fish.push(...g.list)}
 const drawn=Object.fromEntries(await Promise.all(names.map(async n=>{const total=groups.filter(g=>g.slug===n).reduce((s,g)=>s+g.l.n,0),k=await species(scene,n,max(1,total));progress(++done/names.length);return [n,k]})))
 const c=new T.Vector3(),move=new T.Vector3(),want=new T.Vector3(),away=new T.Vector3(),ahead=new T.Vector3(),look=new T.Object3D(),m=new T.Matrix4(),one=new T.Vector3(),f=new T.Vector3()
 const next=new T.Vector3(),flee=new T.Vector3(),drift=new T.Vector3(),way=new T.Vector3()
 // The loop of a roaming school: along the reef on one side, back on the other. o gets the place, way the direction.
 const LOOP=5.6,loop=(g,a,o)=>{const s=g.s+LOOP*sin(a),ds=LOOP*cos(a);o.set(middle(s)+g.u+1.15*cos(a),base(s)+g.h+.3*sin(a*2+g.q),-s);way.set(slope(s)*ds-1.15*sin(a),.6*cos(a*2+g.q),-ds).normalize()}
 // A hunter of their kind frightens fish more, a turtle or a manta hardly at all.
 const pace=g=>g.pace??=g.with?pace(g.with):lerp(.62,.95,(g.q*3)%1)*(.75+.25*min(2,LIFE[g.slug].size)),phase=g=>g.with?phase(g.with)-(g.tie==='follow'?.32:.08):g.q
 // ---- Hunting. A hunter picks a small fish, creeps closer and strikes. Two of three get away; a caught one is gone until Cubi has passed.
 const stats={raids:0,catches:0,visits:0},hunting=[],mouth=new T.Vector3(),side=new T.Vector3(),fits=(slug,g)=>hunts(slug,g.slug)&&LIFE[g.slug].size<.55*LIFE[slug].size
 for(const g of groups)if((g.l.how==='roam'||g.team)&&LIFE[g.slug].hunts?.some(h=>h[0]==='#'))g.list.slice(0,2).forEach(x=>hunting.push({slug:g.slug,g,x,size:x.size,reach:6.5}))
 for(const r of animals.raiders)hunting.push({slug:r.a.slug,r,size:r.a.length,reach:13});for(const h of hunting)h.wait=1+4*rnd()
 const drop=h=>{if(h.prey)h.prey.hunted=null;h.prey=null;h.strike=false;h.wait=3+5*Math.random();if(h.x)h.x.raid=null;else h.r.a.quarry=null}
 // Every 10 to 16 seconds one of the hunts happens in view: ahead of Cubi, longer, and the first bite misses.
 let show=4;const inView=(p,P)=>{const d=P.at.z-p.z;return d>5&&d<24&&Math.abs(p.x-P.at.x)<.65*d&&p.y<P.at.y+.45*d}
 function raid(dt,threats,P){show-=dt;for(const h of hunting){const p=h.x?h.x.p:h.r.a.root.position,on=h.x?h.x.live&&!h.x.visit:h.r.a.root.visible&&h.r.free()
   if(!on){if(h.prey)drop(h);continue}
   if(!h.prey){h.wait-=dt;h.look=(h.look||0)-dt;const due=show<0&&h.look<0&&inView(p,P);if(h.wait>0&&!due)continue;if(due)h.look=.4;else h.wait=1.2;if(p.distanceTo(P.at)<4)continue;let best=null,near=h.reach*(due?1.6:1)
     for(const g of groups){if(g===h.g||g.low||g.body||!fits(h.slug,g))continue;for(const x of g.list){if(!x.live||x.gone||x.hunted||due&&!inView(x.p,P))continue;const l=x.p.distanceTo(p);if(l<near){near=l;best=x}}}
     if(best){h.prey=best;best.hunted=h;h.time=0;h.show=due;h.missed=false;h.win=Math.random()<(due?.5:.34);if(due){show=10+6*Math.random();stats.shows=(stats.shows||0)+1}stats.raids++;if(h.x)h.x.raid=h}continue}
   h.time+=dt;const y=h.prey,creep=h.x?1.1:.3;const before=h.strike;h.strike=h.time>creep;if(h.strike&&!before)P.hear?.('strike',p);if(!h.x)h.r.a.quarry=y.p;h.p=p
   mouth.set(0,0,.42*h.size).applyQuaternion(h.x?h.x.turn:h.r.a.root.quaternion).add(p);const l=mouth.distanceTo(y.p)
   if(h.strike){h.own=h.g;h.k=1;h.fr=2+h.size*.35;threats.push({p,r:h.fr,k:1,own:h.g})
     if(l<.22+.1*h.size&&h.show&&!h.missed){h.missed=true;h.time=creep;y.v.add(side.set(Math.random()-.5,.5*Math.random(),Math.random()-.5).normalize().multiplyScalar(6.5))}
     else if(l<.22+.1*h.size){if(h.win){y.gone=true;stats.catches++;caught(y.p);P.hear?.('caught',y.p)}else y.v.add(side.set(Math.random()-.5,.4*Math.random(),Math.random()-.5).normalize().multiplyScalar(5));drop(h)}
     else if(h.time>creep+(h.x?1.7:3.2)*(h.show?1.7:1)||!y.live)drop(h)}}}
 // ---- The cleaner wrasse receives customers: one fish at a time stops above the coral and holds still.
 function receive(g,c,dt){const v=g.visit;if(v){v.time+=dt;const l=v.x.p.distanceTo(v.at);if(l<.9)v.stay+=dt;if(!v.x.live||v.x.gone||v.x.fear>.5||v.stay>6||v.time>14){v.x.visit=null;g.visit=null;g.wait=4+4*Math.random()}return}
   if((g.wait=(g.wait??1)-dt)>0)return;g.wait=1;let best=null,near=8;for(const o of groups){if(o.l.how!=='roam'||!CUSTOMERS.has(o.slug)||o.tie==='shadow')continue;for(const x of o.list){if(!x.live||x.gone||x.fear>.1||x.raid||x.hunted)continue;const l=x.p.distanceTo(c);if(l<near){near=l;best=x}}}
   if(best){g.visit=best.visit={x:best,time:0,stay:0,at:new T.Vector3(c.x,c.y+.25+.3*best.size,c.z)};stats.visits++}}
 // A place on the body of a large customer, on the side where the fish already is.
 const PART={head:x=>x.spot.set(.55*x.lr,1.1*Math.random()-.5,.55+.45*Math.random()),tail:x=>x.spot.set(.6*x.lr,1.2*Math.random()-.6,-.5-.4*Math.random()),flank:x=>x.spot.set(x.lr,Math.random()-.5,Math.random()-.5),over:x=>x.spot.set(.5*Math.random()-.25,1,.5*Math.random()),top:x=>x.spot.set(.5*x.lr*Math.random(),.9,1.2*Math.random()-.7)}
 const felt=(g,h)=>{g.felt??=new Map();if(!g.felt.has(h)){const k=hunts(h.a.slug,g.slug)?1.2:.5;g.felt.set(h,{p:h.p,r:h.r*k,k:h.k*k})}return g.felt.get(h)}
 return {groups,stats,hunting,reset(){for(const h of hunting)drop(h);for(const x of fish){x.gone=false;x.live=false;x.visit=null}for(const g of groups){g.visit=null;g.guest=false}},count:fish.length,species:names.length,fish,update(dt,t,threats,P,camera){
   camera.getWorldDirection(f);for(const n of names)for(const l of drawn[n].levels)l.used=0
   raid(dt,threats,P)
   for(const g of groups){const {how}=g.l,on=g.body?g.body.root.visible:how==='stream'?P.s>250:g.s>P.s-13&&g.s<P.s+88;if(!on){for(const x of g.list)x.live=x.gone=false;continue}
     const q=g.q,w=how==='hover'?.35:2.6,a=t*(how==='hover'?.22:.13)
     if(how==='stream'){const k=clamp((P.s-250)/80),S=P.s+lerp(86,11,k*k*(3-2*k));c.set(middle(S)+7.6+1.3*sin(t*.3),base(S)+4+1.2*sin(t*.24),-(S+5*sin(t*.17)));move.set(.1*cos(t*.3),0,-1)}
     else if(how==='roam'){loop(g,g.turn=t*pace(g)/LOOP+phase(g),c);move.copy(way)}
     else if(how==='attend'){c.copy(g.body.root.position);move.set(0,0,-1)}
     else{const s=g.s+w*1.5*sin(a+q),u=g.u+.28*w*sin(a*1.7+q*2);c.set(middle(s)+u,g.low?ground(g.u,g.s)[0]+g.low:base(s)+g.h+.25*sin(a*2+q),-s);move.set(.28*1.7*cos(a*1.7+q*2),0,-1.5*cos(a+q)).normalize()}
     const kind=drawn[g.slug],shy=g.l.shy??1;let alarm=0,near=null
     if(g.slug==='cleaner-wrasse'&&how==='hover')receive(g,c,dt)
     for(const h of threats)if(!g.guest&&h.own!==g&&hypot(c.x-h.p.x,c.y-h.p.y,c.z-h.p.z)<h.r+g.l.spread[0]+g.l.spread[2]+4)(near??=[]).push(h.a?felt(g,h):h)
     // The whole group drifts away from what it fears and comes back later.
     g.away??=new T.Vector3();g.away.multiplyScalar(Math.exp(-.22*dt));if(g.alarm>.3&&how!=='stream'&&how!=='attend'&&near){flee.set(0,0,0);for(const h of near)flee.x+=c.x-h.p.x,flee.z+=c.z-h.p.z;flee.y=0;g.away.addScaledVector(flee.normalize(),dt*g.alarm*(how==='hover'?.5:2.4)).clampLength(0,how==='hover'?.8:4.5)}c.add(g.away);flow(-c.z,t,drift);drift.multiplyScalar(.5)
     let i0=0;for(const x of g.list){i0++;if(x.gone)continue
       const L=g.l.spread;
       if(how==='roam'){
         // Everyone follows the loop with the delay of its own place, so a turn runs through the school from front to back.
         // Three loose parts drift apart and close up again, and places shift all the time.
         const along=x.off.z+L[2]*(.45*sin(t*.11+x.part*2.1+q)+.3*sin(t*.23+x.q)),aside=x.off.x*(.8+.35*sin(t*.17+q))+L[0]*(.35*sin(t*.09+x.part*2.6+q*2)+.3*sin(t*.31+x.q*2));
         loop(g,g.turn+along/LOOP,want);move.copy(way);want.x+=g.away.x-way.z*aside;want.z+=g.away.z+way.x*aside;want.y+=g.away.y+x.off.y+L[1]*(.3*sin(t*.27+x.q*3)+.3*sin(t*.13+x.part*1.7));
         if(g.tie==='shadow'){const o=g.with.list[i0-1];if(o?.live&&!o.gone){want.copy(o.p).addScaledVector(o.v,.25);want.y+=.36*o.size+.1;x.v.addScaledVector(side.copy(want).sub(x.p),dt*3.5)}}
         if(!x.raid&&!x.visit)x.v.addScaledVector(way,dt*1.5*g.pace)}
       else if(how==='attend'){x.lr??=i0%2?1:-1;x.stay=(x.stay??0)-dt;if(!x.spot||x.stay<0){x.spot??=new T.Vector3();PART[g.part](x);x.spot.normalize();x.stay=2.5+3*Math.random()}
         const b=g.body,nip=.12+.5*x.size*(.75+.25*sin(t*2.6+x.q));want.copy(x.spot).multiply(b.half);side.copy(x.spot).divide(b.half).normalize();want.addScaledVector(side,nip).add(b.mid).applyQuaternion(b.root.quaternion).add(b.root.position)}
       else{want.copy(x.off).add(c);if(how==='stream'){want.x+=.9*sin(t*.42+x.off.z*.45);want.y+=.6*sin(t*.33+x.off.z*.38+1);want.z+=.9*sin(t*.19+x.q)}
         else{want.x+=L[0]*.3*sin(t*.21+x.q);want.y+=L[1]*.3*sin(t*.27+x.q*2);want.z+=L[2]*.3*cos(t*.18+x.q*3)}}
       // A quick dart after something in the water, then a rest.
       if(x.visit){want.copy(x.visit.at)}else if(g.visit&&g.visit.stay>0){const o=g.visit.x,b=t*.9+i0*3.1;want.set(o.p.x+.3*o.size*sin(b),o.p.y+.28*o.size*sin(b*.7+i0),o.p.z+.42*o.size*cos(b))}
       if(g.guest){const b=t*1.5+i0*3.1;want.set(P.at.x+.55*sin(b),P.at.y+.32*sin(b*.7+i0),P.at.z+.5*cos(b))}
       if(x.raid)want.copy(x.raid.prey.p)
       x.go*=Math.exp(-2.4*dt);if((x.rest-=dt)<0){const r=how==='hover'?1:.55;x.rest=(how==='hover'?1.2:3)+4.5*Math.random();x.hop.set(Math.random()-.5,(Math.random()-.5)*.7,Math.random()-.5).multiplyScalar(r*min(1.5,1.1+x.size));x.go=1}if(!x.raid&&!x.visit&&how!=='attend')want.addScaledVector(x.hop,min(1,x.rest*.8))
       const f0=x.fear;if(how==='hover')want.y-=f0*min(1.5,g.h*.45)
       if(!x.live){x.live=true;x.fear=0;x.p.copy(want);x.v.set(0,0,0);x.fresh=true}
       want.sub(x.p);if(x.raid){const l=want.length()||1;x.v.addScaledVector(want,dt*(x.raid.strike?26/l:.9))}else x.v.addScaledVector(want,dt*(lerp(1.4,2.2,f0)+2.2*x.go))
       if(x.hunted?.strike){side.copy(x.p).sub(x.hunted.p).normalize();const z=sin(t*9+x.q)*.8;x.v.x+=dt*14*(side.x-z*side.z);x.v.z+=dt*14*(side.z+z*side.x);x.v.y+=dt*3*side.y}
       // Fear rises with nearness, spreads through the group and fades slowly.
       let fear=(g.alarm||0)*.55;if(near)for(const h of near){if(h.own&&x.raid)continue;away.copy(x.p).sub(h.p);const l=max(.1,away.length()),R=h.r*shy;if(l<R){const k=1-l/R;fear=max(fear,min(1,k*1.7*h.k));x.v.addScaledVector(away,dt*h.k*(5*k+7*k*k)/l)}}
       x.fear+=(fear-f0)*(1-Math.exp(-(fear>f0?5:.45)*dt));alarm=max(alarm,x.fear)
       x.v.x+=drift.x*dt;x.v.y+=drift.y*dt;x.v.z-=drift.z*dt
       // Room for neighbours.
       for(let j=1;j<6&&g.list.length>j;j++){const o=g.list[(i0+j*3+x.tick)%g.list.length];if(o===x)continue;away.copy(x.p).sub(o.p);const l=away.length(),q=x.size*(how==='hover'?.8:1.15);if(l<q&&l>.001)x.v.addScaledVector(away,dt*7*(q-l)/l);if(l<2.5&&how!=='hover'){x.v.x+=(o.v.x-x.v.x)*dt*.35;x.v.y+=(o.v.y-x.v.y)*dt*.35;x.v.z+=(o.v.z-x.v.z)*dt*.35}}
       // Look ahead and go around what is solid.
       if(x.tick--<=0){x.tick=2;next.copy(x.p).addScaledVector(x.v,.55);x.wall.set(0,0,0);space.push(next,(g.tie==='shadow'?.1:.28)+x.size*(how==='attend'?.2:.45),x.wall,g.body?.body)}x.v.addScaledVector(x.wall,dt*13)
       x.v.multiplyScalar(Math.exp(-lerp(1.5,1.9,x.fear)*dt));x.v.clampLength(0,x.raid?.strike?6.4:x.hunted?(x.hunted.win?3:4.8):3.6);x.p.addScaledVector(x.v,dt)
       if(x.tick===1||x.fresh){next.set(0,0,0);if(space.push(x.p,x.size*.2,next,g.body?.body)>0)x.p.add(x.fresh?next:next.clampLength(0,.12))}
       // Heading: the way it swims, mixed with the way of the group. Hovering fish face the current, each a little differently.
       const o=how==='hover'?.9*sin(t*.16+x.q)+.6*sin(x.q*7):.16*sin(t*.3+x.q);ahead.copy(move);if(how==='hover')ahead.set(-drift.x*1.6,0,-1);const s=sin(o),k=cos(o),ax=ahead.x;ahead.x=k*ax+s*ahead.z;ahead.z=k*ahead.z-s*ax;ahead.multiplyScalar(how==='roam'?.25:how==='hover'?.3:.45);ahead.x+=x.v.x;ahead.z+=x.v.z;ahead.y=x.v.y*.55
       if(how==='attend')ahead.multiplyScalar(.5).addScaledVector(side.copy(c).sub(x.p).normalize(),.7);else if(x.visit)ahead.set(ahead.x,.12+ahead.y,ahead.z);if(g.tie==='shadow'&&g.with.list[i0-1]?.live&&!x.raid)ahead.copy(g.with.list[i0-1].v).addScaledVector(way,.3)
       look.up.set(0,1,0);look.lookAt(ahead);if(x.fresh){x.turn.copy(look.quaternion);x.fresh=false}else x.turn.slerp(look.quaternion,1-Math.exp(-lerp(2.6,6,x.fear)*dt));x.beat=(x.beat+dt*RATE*x.pace*(.6+min(1.3,x.v.length()*.42)+.9*x.go))%kind.frames
       const dx=x.p.x-camera.position.x,dy=x.p.y-camera.position.y,dz=x.p.z-camera.position.z,r=hypot(dx,dy,dz);if(dx*f.x+dy*f.y+dz*f.z<r*.3-x.size)continue
       m.compose(x.p,x.turn,one.setScalar(kind.k*x.size));const e=r;kind.levels.forEach((level,j)=>{if(!shows(e,j?FAR[0]:0,FAR[j]))return;const i=level.used++;for(const {mesh,beat} of level.list){mesh.setMatrixAt(i,m);beat.setXY(i,x.beat,x.tone)}})
     }g.alarm=alarm*.9}
   for(const n of names)for(const l of drawn[n].levels)for(const {mesh,beat} of l.list){mesh.count=l.used;mesh.visible=l.used>0;mesh.instanceMatrix.needsUpdate=beat.needsUpdate=true}
 }}
}
