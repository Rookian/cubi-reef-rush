// The reef: colonies of the reviewed corals. Close ones use the full game model, distant ones lighter copies.
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {clamp,lerp,random,noise,fbm} from './noise.js'
import {withSea} from './water.js'
import {blend,shows} from './blend.js'
import {pearls} from './pearls.js'
import {ground,middle,base,atHome,zone,LENGTH} from './world.js'
import {grove,thickets} from './hideouts.js'
import {received} from './wait.js'
import {light} from './device.js'
import {due,breathe} from './breath.js'
import {LIFE} from '../../reference/life.js'
import {LOOKS,FINISH} from '../../reference/looks.js'

const loader=new GLTFLoader()
export const load=url=>loader.loadAsync(url,e=>received(url,e.loaded)).then(g=>light?shrink(g,url):g)
// Phones keep smaller pictures on the models. An iPhone gives a page little memory: with the full 1024 px pictures of every
// animal and coral the reef needs about 770 MB of graphics memory, and iOS closes the page without a word. Close models keep
// at most 512 px, the mid-distance copies 256 px, which the small screen cannot tell apart. The files stay unchanged.
const SIDE=url=>/-mid\.glb$/.test(url)?256:/-(far|tiny)\.glb$/.test(url)?128:512
async function shrink(gltf,url){
 const most=SIDE(url),done=new Map(),maps=new Set()
 gltf.scene.traverse(o=>{if(o.material)for(const m of [].concat(o.material))for(const k in m){const t=m[k];if(t&&t.isTexture&&t.image)maps.add(t)}})
 for(const t of maps){const img=t.image,w=img.width||img.naturalWidth,h=img.height||img.naturalHeight;if(!w||Math.max(w,h)<=most)continue
   if(!done.has(img))done.set(img,(async()=>{const k=most/Math.max(w,h),c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k))
     const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(img,0,0,c.width,c.height)
     // Kept as a picture of its own: Safari limits the memory all canvases may use together.
     let out=c;try{out=await createImageBitmap(c,{premultiplyAlpha:'none',colorSpaceConversion:'none'});c.width=c.height=0}catch{}
     img.close?.();return out})())
   t.image=await done.get(img);t.needsUpdate=true}
 return gltf}
// Distance, for a colony one unit wide, at which the next simpler level takes over. The last three lie in the haze.
const LEVELS=light?[3.6,8.5,19,60]:[7.5,17,38,84]
// Small colonies change to simpler levels sooner, down to this size. They still stay in sight as far as larger ones.
const FINE=.2
// size: width in the world, small to large. sway: how far the current bends it. sat: strength of the painted color.
// hue: natural color forms of the same species, in turns of the color wheel. grow: how much height and outline differ.
const KINDS={
 'table-coral':{size:[1.1,4.6],hue:[0,.02,-.03],sat:0.85,grow:.16},'staghorn-coral':{size:[.6,2.5],hue:[0,.02,-.05,.50],sat:0.85,grow:.24},'cauliflower-coral':{size:[.35,1.5],hue:[0,-.05,.80,.05],sat:0.79,grow:.2},
 'brain-coral':{size:[.6,3.4],hue:[0,.03,-.05],sat:0.85,grow:.24},'scroll-coral':{size:[.6,2.5],hue:[0,.03,-.05],sat:0.81,grow:.24},'purple-pore-coral':{size:[.4,1.8],hue:[0,.10,-.12],sat:0.68,grow:.26},'finger-coral':{size:[.4,1.7],hue:[0,.05,-.05],sat:0.81,grow:.26},
 'bubble-coral':{size:[.4,1.3],hue:[.02,-.03,0],sat:0.83,grow:.22},'mushroom-coral':{size:[.3,1.1],hue:[0,-.06,-.12],sat:0.79,grow:.2},'carnation-tree-coral':{size:[.5,1.9],sway:.05,hue:[.90,.925,.87,.94],sat:0.98,grow:.24},
 'sea-whips':{size:[.9,2.8],sway:.09,hue:[0,-.04,.03],sat:0.93,grow:.26},'orange-cup-coral':{size:[.25,.9],hue:[0,.03,-.02],sat:0.95,grow:.16},'bubble-tip-anemone':{size:[.6,1.2],sway:.05,hue:[0,-.03,.03],sat:0.85,grow:.15},
 'fire-coral':{size:[.5,1.8],hue:[0,.02,-.02],sat:0.88,grow:.24,early:true},'toadstool-leather-coral':{size:[.5,1.7],sway:.03,hue:[0,.02,-.03],sat:0.88,grow:.2,early:true},'pulsing-xenia':{size:[.3,1],sway:.05,hue:[0,.02,-.03],sat:0.88,grow:.2,early:true},
 'giant-clam':{size:[.6,1.25],hue:[0,.06,-.08],sat:0.95,grow:.06,early:true}
}
// Reefs grow in communities: one kind rules a patch, others fill the gaps. Which one depends on the part of the course and on the
// light: sun lovers on the flat, others on shaded walls. All of it comes from reference/life.js.
const GROWS=Object.entries(LIFE).filter(([,x])=>x.grow),SMALL=GROWS.filter(([,x])=>x.grow.pioneer).map(([k])=>k)
const LIGHT={sun:[1,.05],both:[.8,.8],shade:[.05,1]},reign=([,x],z,steep)=>(x.grow.rule||0)*x.where[z]*LIGHT[x.grow.light][steep?1:0]
const RULERS=[0,1,2,3].map(z=>[false,true].map(steep=>{const l=GROWS.map(e=>[{[e[0]]:1,...e[1].grow.with},reign(e,z,steep)]).filter(e=>e[1]>0),sum=l.reduce((s,e)=>s+e[1],0);return l.map(([c,w])=>[c,w/sum])}))
// Some patches are kept aside for young ones of every kind that likes the place.
const YOUNG=[0,1,2,3].map(z=>SMALL.flatMap(k=>Array(Math.max(1,Math.round(2*LIFE[k].where[z]))).fill(k)))

async function levels(slug,k){
 const files=await Promise.all([k.early?'models/'+slug+'-near.glb':'animals/'+slug+'.glb','models/'+slug+'-mid.glb','models/'+slug+'-far.glb','models/'+slug+'-tiny.glb'].map(load))
 return files.map(({scene},level)=>{const parts=[];scene.updateMatrixWorld(true);scene.traverse(o=>{if(!o.isMesh||o.name==='Eyelids')return
   const g=o.geometry.clone();g.deleteAttribute('skinIndex');g.deleteAttribute('skinWeight')
   const m=o.material.clone();m.transparent=m.transparent&&level<1;m.side=T.FrontSide;for(const q of [m.map,m.normalMap,m.roughnessMap])if(q)q.anisotropy=8;{const [rough,shine]=FINISH[LOOKS[slug].finish],f=Math.min(1,rough/.66);m.envMapIntensity=f<1?1.1*shine:.5;m.roughness=f*Math.max(.62,m.roughness)}if(m.transparent){m.depthWrite=false;m.side=T.DoubleSide;m.forceSinglePass=true}
   const shape=`attribute vec3 form;attribute vec4 shape;varying vec3 vForm;varying float vUp;uniform float seaTime,sway;
     // No two colonies alike: own height, outline, lean and lumps.
     vec3 grown(vec3 p){float s=shape.x,c=cos(s),d=sin(s);vUp=p.y;vec2 a=vec2(c*p.x+d*p.z,-d*p.x+c*p.z);a.x*=1.+shape.y;p.xz=vec2(c*a.x-d*a.y,d*a.x+c*a.y);p.y*=1.+shape.z;
       float up=smoothstep(0.,.3,p.y);p+=shape.w*up*(sin(p.yzx*vec3(4.7,3.9,5.3)+s*vec3(1.,1.7,2.3))+.45*sin(p.zxy*vec3(10.3,9.1,11.)+s*vec3(2.1,1.3,.7)));p.xz+=vec2(sin(s*3.),cos(s*3.))*shape.w*2.2*p.y*p.y;
       ${k.sway?`float k=sway*pow(max(p.y,0.)*1.4,1.5),t=seaTime*1.15+form.z;p.x+=k*(sin(t)+.35*sin(t*2.3+p.x*5.));p.z+=k*.7*cos(t*.8+p.z*3.);`:''}return p;}\n`
   m.customProgramCacheKey=()=>'coral'+!!k.sway+level
   m.onBeforeCompile=s=>{withSea(s);s.uniforms.sway={value:k.sway||0};s.uniforms.sat={value:k.sat};{const far=low=>`distance(instanceMatrix[3].xyz,cameraPosition)/clamp(length(instanceMatrix[0].xyz),${low},1.7)`;blend(s,level?LEVELS[level-1]:0,LEVELS[level],far(FINE),far(level>2?.45:FINE))};s.vertexShader=shape+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvForm=form;transformed=grown(transformed);')
     // Turn the hue, calm the color, darken the base where neighbours take the light.
     s.fragmentShader='uniform float sat;varying vec3 vForm;varying float vUp;\n'+s.fragmentShader.replace('#include <alphamap_fragment>',`{float a=vForm.x*6.2832,c=cos(a);vec3 k=vec3(.57735),v=diffuseColor.rgb;v=v*c+cross(k,v)*sin(a)+k*dot(k,v)*(1.-c);v=max(v,0.);v=mix(vec3(dot(v,vec3(.3,.59,.11))),v,sat);diffuseColor.rgb=v*vForm.y*mix(.38,1.06,smoothstep(-.02,.32,vUp));}
     #include <alphamap_fragment>`)}
   // Shadows follow the same grown shape, otherwise they flicker on the coral itself.
   const shade=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});shade.customProgramCacheKey=()=>'coral shade'+!!k.sway;shade.onBeforeCompile=s=>{withSea(s);s.uniforms.sway={value:k.sway||0};s.vertexShader=shape+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvForm=form;transformed=grown(transformed);')}
   parts.push({g,m,shade})});return parts})
}

export async function createReef(scene,world){
 const rnd=random(5),names=Object.keys(KINDS),places=Object.fromEntries(names.map(n=>[n,[]])),taken=new Map(),up=new T.Vector3(0,1,0)
 // The models can come in while the places are being worked out.
 const coming=Object.fromEntries(names.map(n=>[n,levels(n,KINDS[n])]));for(const n of names)coming[n].catch(()=>{})
 const key=(x,z)=>Math.floor(x/2)*4096+Math.floor(z/2)
 // Same kinds may grow into each other, strangers keep a little distance.
 const free=(x,y,z,r,kind,tight,own=.56)=>{const n=Math.ceil((r+2.3)/2);for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++)for(const t of taken.get(key(x+2*i,z+2*j))||[])if(Math.hypot(t[0]-x,t[1]-y,t[2]-z)<(t[4]===kind?own:tight)*(t[3]+r))return false;return true}
 // Pearls and the way to them stay clear.
 const line=pearls.map(p=>[middle(p.s)+p.u,base(p.s)+p.h,-p.s]),clear=(x,y,z,r)=>Math.abs(x-middle(-z))>6||line.every(p=>Math.abs(p[2]-z)>r+1.3||Math.hypot(p[0]-x,p[1]-y,p[2]-z)>r+1.1)
 function plant(kind,x,y,z,n,size,tight=.74,anywhere=false,own){
   const k=KINDS[kind],r=size/2;if((!anywhere&&atHome(x-middle(-z),-z,r*.6))||!clear(x,y,z,r)||!free(x,y,z,r,kind,tight,own))return false;const id=key(x,z);(taken.get(id)||taken.set(id,[]).get(id)).push([x,y,z,r,kind])
   const lean=n.clone().lerp(up,kind==='table-coral'?.85:n.y>.62?.5:.2).normalize(),q=new T.Quaternion().setFromUnitVectors(up,lean).multiply(new T.Quaternion().setFromAxisAngle(up,rnd()*6.28))
   const h=k.hue,f=h[Math.floor(clamp(1.9*fbm(x*.09+kind.length*9,z*.09,2,2)-.45,0,.999)*h.length)],g=k.grow,w=()=>2*rnd()-1
   places[kind].push({at:new T.Vector3(x,y,z).addScaledVector(n,-(n.y>.62?.05:.09)*size),q,size,form:[f+.022*w(),lerp(.70,1.12,rnd()),rnd()*6.28],shape:[rnd()*6.28,g*w(),g*1.3*w(),g*.17*(.3+rnd())]});return true
 }
 const surface=(u,s)=>{const x=middle(s)+u,h=ground(u,s)[0],a=ground(u+.3,s)[0]-ground(u-.3,s)[0],b=ground(u,s+.3)[0]-ground(u,s-.3)[0];return [x,h,-s,new T.Vector3(-a/.6,1,b/.6).normalize()]}
 // The patch a point belongs to: nearest of scattered centers.
 const patch=(x,z)=>{const C=6.2,X=Math.floor(x/C),Z=Math.floor(z/C);let best=9e9,id=0;for(let i=-1;i<2;i++)for(let j=-1;j<2;j++){const a=noise(X+i+.01,Z+j+.01,31),b=noise(X+i+.01,Z+j+.01,57),d=Math.hypot((X+i+a)*C-x,(Z+j+b)*C-z)*(.8+.5*noise(X+i+.01,Z+j+.01,83));if(d<best){best=d;id=noise(X+i+.01,Z+j+.01,11)}}return id}
 const pick=c=>{let sum=0;for(const k in c)sum+=c[k];let r=rnd()*sum;for(const k in c)if((r-=c[k])<=0)return k}
 const community=(x,z,steep)=>{const l=RULERS[zone(-z+16*(noise(x*.2,z*.2,71)-.5))][steep?1:0];let r=(patch(x,z)*997)%1;for(const [c,w] of l)if((r-=w)<=0)return c;return l[0][0]}
 // Giant clams beside the path get their places before everything else.
 for(let i=0,s=12;s<LENGTH-20;i++,s+=LIFE['giant-clam'].where[zone(s)]>2?17:42)for(let k=0;k<60;k++){const S=s+8*(rnd()-.5),u=(i%2?1:-1)*(2.1+2.3*rnd()),[x,y,z,n]=surface(u,S);if(n.y>.8&&plant('giant-clam',x,y,z,n,lerp(.8,1.2,rnd())))break}
 // Growth on the boulders comes first: they are the knolls of the reef.
 const v=new T.Vector3(),dir=new T.Vector3()
 for(const m of world.boulders){const e=m.elements,size=Math.hypot(e[4],e[5],e[6]);if(size<.6)continue;const g=m.shape.attributes,p=g.position,N=new T.Matrix3().getNormalMatrix(m)
   for(let k=0;k<10+size*46;k++){if(due())await breathe();const i=Math.floor(rnd()*p.count);v.fromBufferAttribute(p,i).applyMatrix4(m);const n=new T.Vector3().fromBufferAttribute(g.normal,i).applyNormalMatrix(N).normalize();if(n.y<-.25)continue;const kind=pick(community(v.x,v.z,n.y<.55)),[a,b]=KINDS[kind].size;if(kind==='table-coral'&&n.y<.8)continue
     plant(kind,v.x,v.y,v.z,n,Math.min(lerp(a,b,rnd()**2.4)*(k<8?1:.8),size*1.1),k<8?.74:.55,false,.46)}}
 for(const p of world.perches){if(due())await breathe();const n=p.n,kind=pick(n.y>.5?{'cauliflower-coral':2,'pulsing-xenia':3,'fire-coral':2,'finger-coral':2,'sea-whips':1}:{'carnation-tree-coral':5,'orange-cup-coral':5,'pulsing-xenia':3,'sea-whips':1,'bubble-coral':1});plant(kind,p.at.x,p.at.y,p.at.z,n,KINDS[kind].size[0]*lerp(.7,2.1,rnd()**2),.66,true)}
 // Fields: on real reefs one kind covers whole slopes, colony beside colony. Some reach out over the sand as low thickets.
 const FIELDS={sun:[['staghorn-coral',3],['cauliflower-coral',2.4],['finger-coral',2],['toadstool-leather-coral',2],['pulsing-xenia',1.6],['fire-coral',1.2],['table-coral',1.4]],wall:[['carnation-tree-coral',3],['orange-cup-coral',2.4],['pulsing-xenia',2],['scroll-coral',1.6],['sea-whips',.8]],sand:[['staghorn-coral',3],['finger-coral',2.4],['cauliflower-coral',1.6],['toadstool-leather-coral',1.6],['pulsing-xenia',1.4]]}
 for(let s=-30,last='';s<LENGTH+32;s+=2.1)for(const side of [-1,1]){if(rnd()<.12)continue
   const c=world.canyon(s),d=world.drop(s),S=s+2*(rnd()-.5),edge=rnd()<.42,U=side*(edge?2.5+1.1*rnd():4.1+rnd()**1.3*(8-4*Math.max(c,d)));if(d>.5&&U>7)continue
   const [,,,n0]=surface(U,S),rocky=ground(U,S)[1]>.5,open=FIELDS[n0.y<.6?'wall':rocky?'sun':'sand'],kind=pick(Object.fromEntries(open.filter(([k])=>k!==last)));last=kind
   const [a,b]=KINDS[kind].size,R=edge?.9+1.1*rnd():1.5+2*rnd(),mean=lerp(a,b,edge?.12+.12*rnd():.18+.3*rnd()),count=Math.min(110,Math.round(9*R*R/(mean*mean)))
   for(let i=0;i<count;i++){if(due())await breathe();const w=rnd()*6.283,r=R*Math.sqrt(rnd()),u=U+r*Math.cos(w),q=S+1.35*r*Math.sin(w);if(u*side<1.95)continue
     const [x,y,z,n]=surface(u,q);if(kind==='table-coral'&&n.y<.72)continue
     // Lower towards the rim and beside the path.
     let size=mean*(1.12-.5*(r/R)**2)*(.8+.4*rnd());if(u*side<3)size=Math.min(size,.62);plant(kind,x,y,z,n,size,.50,false,kind==='table-coral'?.5:.40)}}
 // Three rounds: the old giants, the middle generation, then young ones in every gap.
 for(const [step,tries,low,high,tight] of [[1,5,.55,1,.72],[.5,15,.12,.5,.66],[.25,24,0,.1,.55]])for(let s=-34;s<LENGTH+36;s+=step)for(let t=0;t<tries;t++){if(due())await breathe();
   const c=world.canyon(s),d=world.drop(s),side=rnd()<.5?-1:1,u=side*(3.3+rnd()**1.25*(17-8*Math.max(c,d)));if(d>.5&&u>9)continue
   const [,rock]=ground(u,s);if(rock<.5&&(rnd()<.94||high>.6))continue
   const x0=middle(s)+u;if(fbm(x0*.17+3,s*.17,4,3)<.20+.1*rnd())continue
   const [x,y,z,n]=surface(u,s),young=high<.2&&rnd()<.45,list=YOUNG[zone(s)],kind=young?list[Math.floor(noise(x*.5,z*.5,9)*1.4*list.length)%list.length]:pick(community(x,z,n.y<.6)),[a,b]=KINDS[kind].size;if(kind==='table-coral'&&n.y<.72)continue
   let size=lerp(a,b,lerp(low,high,rnd()**1.3));if(high<.2)size*=lerp(.5,1,rnd());if(Math.abs(u)<5)size=Math.min(size,1.3);plant(kind,x,y,z,n,size,tight)
 }

 grove(p=>places['bubble-tip-anemone'].push(p))
 const kinds=await Promise.all(names.map(async name=>{const k=KINDS[name],parts=await coming[name],box=new T.Box3();for(const {g} of parts[0].slice(0,1))box.setFromBufferAttribute(g.attributes.position);const w=Math.max(box.max.x-box.min.x,box.max.z-box.min.z),cx=(box.max.x+box.min.x)/2,cz=(box.max.z+box.min.z)/2
   for(const l of parts)for(const {g} of l){if(due())await breathe();g.translate(-cx,-box.min.y,-cz);g.scale(1/w,1/w,1/w)}
   for(const p of places[name])p.live=name==='giant-clam'&&Math.abs(p.at.x-middle(-p.at.z))<6.5
   const list=places[name].filter(p=>!p.live),meshes=parts.map((l,level)=>l.map(({g,m,shade})=>{const max=Math.max(1,Math.min(list.length,[160,900,2400,9999][level])),mesh=new T.InstancedMesh(g,m,max),form=new T.InstancedBufferAttribute(new Float32Array(3*max),3),shape=new T.InstancedBufferAttribute(new Float32Array(4*max),4);form.setUsage(T.DynamicDrawUsage);shape.setUsage(T.DynamicDrawUsage);g.setAttribute('form',form);g.setAttribute('shape',shape);mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.count=0;scene.add(mesh);return {mesh,form,shape,max}}))
 // Simple copies cast the shadows of all levels, for small colonies the simplest one. It is counted only while the shadow picture is drawn.
   const casters=[parts[2],parts[3]].map(l=>({n:0,list:l.map(({g,m,shade})=>{const max=Math.max(1,Math.min(list.length,3000)),c=new T.BufferGeometry();c.setIndex(g.index);for(const a of ['position','normal'])c.setAttribute(a,g.attributes[a]);const mesh=new T.InstancedMesh(c,m,max),form=new T.InstancedBufferAttribute(new Float32Array(3*max),3),shape=new T.InstancedBufferAttribute(new Float32Array(4*max),4);c.setAttribute('form',form);c.setAttribute('shape',shape);if(g.attributes.color)c.setAttribute('color',g.attributes.color);mesh.frustumCulled=false;mesh.castShadow=true;mesh.customDepthMaterial=shade;mesh.userData.full=0;mesh.onBeforeShadow=()=>{mesh.count=mesh.userData.full};mesh.onBeforeRender=()=>{mesh.count=0};scene.add(mesh);return {mesh,form,shape,max}})}))
   await breathe();for(const p of list)p.reach=LEVELS[3]*clamp(p.size,.45,1.7)*1.25,p.m=new T.Matrix4().compose(p.at,p.q,new T.Vector3(p.size,p.size*(p.tall||1),p.size))
   return {name,list,meshes,casters}}))
 // Sort colonies into four levels by how large they appear.
 let lost=0
 function sort(camera){
   const c=camera.position,f=new T.Vector3();camera.getWorldDirection(f)
   // How far to the side the picture reaches, corner to corner, with room for a turn until the next sorting.
   const tall=Math.tan(camera.fov*Math.PI/360),cone=Math.max(.3,1/Math.hypot(1,tall,tall*camera.aspect)-.14)
   for(const k of kinds){const n=[0,0,0,0];for(const q of k.casters)q.n=0;for(const p of k.list){const dx=p.at.x-c.x,dy=p.at.y-c.y,dz=p.at.z-c.z,l=Math.hypot(dx,dy,dz);const ahead=dx*f.x+dy*f.y+dz*f.z;if(l>Math.min(p.reach,82)||ahead<-14)continue
       const e=l/clamp(p.size,FINE,1.7),end=l/clamp(p.size,.45,1.7),c2=k.casters[p.size<.9?1:0];if(end<LEVELS[2]*1.1&&c2.n<c2.list[0].max){for(const {mesh,form,shape} of c2.list){mesh.setMatrixAt(c2.n,p.m);form.setXYZ(c2.n,...p.form);shape.setXYZW(c2.n,...p.shape)}c2.n++}
       // Outside the picture only the shadow counts.
       if(ahead<l*cone-p.size*1.3)continue
       for(let level=0;level<4;level++){if(level>2?!(shows(e,LEVELS[2],1e9)&&shows(end,0,LEVELS[3])):!shows(e,level?LEVELS[level-1]:0,LEVELS[level]))continue;const i=n[level];if(i>=k.meshes[level][0].max){lost++;continue}n[level]++
       for(const {mesh,form,shape} of k.meshes[level]){mesh.setMatrixAt(i,p.m);form.setXYZ(i,...p.form);shape.setXYZW(i,...p.shape)}}}
     for(const {list,n:shades} of k.casters)for(const {mesh,form,shape} of list){mesh.userData.full=shades;mesh.visible=shades>0;for(const [a,w] of [[mesh.instanceMatrix,16],[form,3],[shape,4]]){a.clearUpdateRanges();a.addUpdateRange(0,Math.max(1,shades)*w);a.needsUpdate=true}}
     k.meshes.forEach((l,level)=>{for(const {mesh,form,shape} of l){mesh.count=n[level];mesh.visible=n[level]>0;for(const [a,w] of [[mesh.instanceMatrix,16],[form,3],[shape,4]]){a.clearUpdateRanges();a.addUpdateRange(0,Math.max(1,n[level])*w);a.needsUpdate=true}}})}
 }
 await grass(scene,rnd);await pebbles(scene,rnd)
 // Skin of one colony in the world, bent like grown() in the shader above.
 const skin=p=>{const g=kinds.find(k=>k.list.includes(p)).meshes[0][0].mesh.geometry.attributes,{position:P,normal:N}=g,point=new Float32Array(3*P.count),normal=new Float32Array(3*P.count),v=new T.Vector3(),[s,wide,high,lump]=p.shape,c=Math.cos(s),d=Math.sin(s),S=Math.sin
   for(let i=0;i<P.count;i++){const X=P.getX(i),Z=P.getZ(i),a=(c*X+d*Z)*(1+wide),b=-d*X+c*Z,x=c*a-d*b,z=d*a+c*b,y=P.getY(i)*(1+high),t=clamp(y/.3),up=lump*t*t*(3-2*t)
     v.set(x+up*(S(y*4.7+s)+.45*S(z*10.3+s*2.1)),y+up*(S(z*3.9+s*1.7)+.45*S(x*9.1+s*1.3)),z+up*(S(x*5.3+s*2.3)+.45*S(y*11+s*.7)));v.x+=S(s*3)*lump*2.2*v.y*v.y;v.z+=Math.cos(s*3)*lump*2.2*v.y*v.y
     v.multiplyScalar(p.size).applyQuaternion(p.q).add(p.at).toArray(point,3*i);v.fromBufferAttribute(N,i).applyQuaternion(p.q).toArray(normal,3*i)}
   return {point,normal}}
 for(const k of names)for(const p of places[k])p.kind=k
 return {sort,skin,lost:()=>lost,colonies:names.flatMap(k=>places[k]).filter(p=>!p.soft),count:names.reduce((s,k)=>s+places[k].length,0)}
}
// Seagrass beside the sandy channel, bending with the swell.
async function grass(scene,rnd){
 const pos=[],nor=[],tip=[],idx=[];for(let b=0;b<7;b++){const a=b*2.4,r=.05+.11*rnd(),x=Math.cos(a)*r,z=Math.sin(a)*r,h=.35+.5*rnd(),w=.014+.01*rnd(),c=Math.cos(a*3),d=Math.sin(a*3),l=.10+.16*rnd();for(let i=0;i<=4;i++){const t=i/4,k=w*(1-t**3),o=l*t*t;for(const q of [-1,1]){pos.push(x+q*k*c+o*d,h*t,z+q*k*d-o*c);nor.push(d*.4,.9,-c*.4);tip.push(t)}if(i<4){const v=pos.length/3-2;idx.push(v,v+1,v+2,v+1,v+3,v+2)}}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setAttribute('tip',new T.Float32BufferAttribute(tip,1));g.setIndex(idx)
 const m=new T.MeshStandardMaterial({color:0x8aa845,roughness:.7,side:T.DoubleSide,envMapIntensity:.5});m.customProgramCacheKey=()=>'grass'
 m.onBeforeCompile=s=>{withSea(s);s.vertexShader='attribute float tip;varying float vTip;uniform float seaTime;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvTip=tip;{vec3 o=instanceMatrix[3].xyz;float t=seaTime*1.2+o.x*.5+o.z*.35;transformed.x+=tip*tip*(.13*sin(t)+.03*sin(t*2.7+position.x*30.));transformed.z+=tip*tip*.06*cos(t*.8);}')
   s.fragmentShader='varying float vTip;\n'+s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=normalize(vNormal);nonPerturbedNormal=normal;').replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=mix(vec3(.35,.42,.30),vec3(1.35,1.25,.9),vTip);')}
 thickets(scene,g,m)
 const e=new T.Object3D();for(let from=0;from<310;from+=36){const list=[];for(let i=0;i<5200;i++){if(due())await breathe();const s=from+36*rnd(),u=(rnd()<.5?-1:1)*(2.4+7*rnd()),[h,rock]=ground(u,s);if(rock>.22||atHome(u,s)||fbm(u*.22+middle(s)*.22+20,s*.13,6,2)<.56)continue;e.position.set(middle(s)+u,h-.02,-s);e.rotation.y=rnd()*6.28;e.scale.setScalar(.55+.75*rnd());e.updateMatrix();list.push(e.matrix.clone())}
   if(!list.length)continue;const mesh=new T.InstancedMesh(g,m,list.length);list.forEach((q,i)=>mesh.setMatrixAt(i,q));mesh.receiveShadow=true;mesh.computeBoundingSphere();scene.add(mesh)}
}
async function pebbles(scene,rnd){
 const g=new T.IcosahedronGeometry(1,1),m=new T.MeshStandardMaterial({roughness:.8,envMapIntensity:.5}),e=new T.Object3D(),c=new T.Color(),tones=['#cfc4ab','#a8998a','#e8dfcc','#8d7f78','#c9a48e','#b58d92']
 for(let from=-10;from<LENGTH+30;from+=40){const mesh=new T.InstancedMesh(g,m,190);let i=0;for(let k=0;k<1400&&i<190;k++){if(due())await breathe();const s=from+40*rnd(),u=(rnd()-.5)*13,[h,rock]=ground(u,s);if(rock>.6||fbm(u*.4+30,s*.4,2,2)<.47)continue;const r=.018+.06*rnd()**3;e.position.set(middle(s)+u,h+r*.2,-s);e.rotation.set(rnd()*6,rnd()*6,rnd()*6);e.scale.set(r*(1+rnd()),r*.65,r*(1+rnd()*.6));e.updateMatrix();mesh.setMatrixAt(i,e.matrix);mesh.setColorAt(i,c.set(tones[Math.floor(rnd()*tones.length)]));i++}
   mesh.count=i;mesh.receiveShadow=true;if(i){mesh.computeBoundingSphere();scene.add(mesh)}}
}
