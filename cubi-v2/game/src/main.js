import * as T from 'three'
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js'
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js'
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js'
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js'
import {clamp,lerp,smooth} from './noise.js'
import {createWater,sea} from './water.js'
import {createWorld,ground,middle,slope,base,LENGTH,PARTS,HOMES,WRECK} from './world.js'
import {pearls} from './pearls.js'
import {createReef} from './reef.js'
import {createCurrents,flow} from './currents.js'
import {createBubbles} from './bubbles.js'
import {lit} from './neon.js'
import {createSpace} from './space.js'
import {prepare} from './prepare.js'
import {createWait} from './wait.js'
import {createRest} from './fins.js'
import {touch,light,ios} from './device.js'
import {createTurn} from './turn.js'
import {crisp} from './crisp.js'
import {createShoals} from './shoals.js'
import {animal,createAnimals,place} from './animals.js'
import {createSettlers} from './settlers.js'
import {createSecrets} from './secrets.js'
import {createSound} from './sound.js'
import {createRecord} from './record.js'
import {nacre,createGlints} from './nacre.js'
import {createFriends,portraits} from './friends.js'

const $=id=>document.getElementById(id),{sin,cos,exp,min,max,abs,PI}=Math,query=new URLSearchParams(location.search)
const renderer=new T.WebGLRenderer({canvas:$('view'),antialias:false,powerPreference:'high-performance'})
renderer.toneMapping=T.NeutralToneMapping;renderer.toneMappingExposure=1.06;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.info.autoReset=false;renderer.debug.checkShaderErrors=query.has('shot')
const scene=new T.Scene(),camera=new T.PerspectiveCamera(58,1,.08,210);scene.fog=new T.Fog(0x0a4f7a,1,60)
const sun=new T.DirectionalLight(0xffefd0,2.75),fill=new T.HemisphereLight(0xa6e2f0,0xc4a677,.95);sun.castShadow=true;const SHADE=light?2048:4096;sun.shadow.mapSize.set(SHADE,SHADE);sun.shadow.bias=-.0005;sun.shadow.normalBias=.075;sun.shadow.radius=3
Object.assign(sun.shadow.camera,{left:-34,right:34,top:34,bottom:-34,near:1,far:110});scene.add(sun,sun.target,fill)
const sunX=new T.Vector3(0,1,0).cross(sea.seaSun.value).normalize(),sunY=sea.seaSun.value.clone().cross(sunX)
const water=createWater(renderer,scene),currents=createCurrents(scene)
const target=new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,samples:light?2:4}),composer=new EffectComposer(renderer,target),bloom=new UnrealBloomPass(new T.Vector2(4,4),.20,.55,.92)
lit(bloom);composer.addPass(new RenderPass(scene,camera));composer.addPass(bloom);const output=new OutputPass();if(light)crisp(output,.17);composer.addPass(output)

// Sharpness: how many pixels are drawn for each pixel of the page, in both directions. Phones have very fine screens held close to
// the eye: below 1.4 the picture looks coarse there. They begin with 2. After a swim with speed to spare the next one is
// sharper, up to 2.75 (2 on an iPhone, see device.js). A phone that was too slow at some sharpness stays below it. Both are remembered.
const FINEST=min(devicePixelRatio||1,light?(ios?2:2.75):1.5),COARSEST=min(FINEST,light?1.4:.9),STEP=.3,SLOT='reef-sharp',swam={n:0,sum:0}
let known={at:light?2:1.5,limit:9};if(light)try{known={...known,...JSON.parse(localStorage.getItem(SLOT))}}catch{}
let soften=false,sharp=clamp(+known.at||2,COARSEST,FINEST)
function sharpen(to,limit=known.limit){sharp=clamp(to,COARSEST,FINEST);known={at:sharp,limit};if(light)try{localStorage.setItem(SLOT,JSON.stringify(known))}catch{};soften=true}
function resize(){const w=innerWidth,h=innerHeight,r=sharp;camera.aspect=w/h;camera.fov=w<h?72:58;camera.updateProjectionMatrix();renderer.setPixelRatio(r);renderer.setSize(w,h);composer.setPixelRatio(r);composer.setSize(w,h);bloom.setSize(w*r/2,h*r/2)}
addEventListener('resize',resize);resize()

// ---- pearls
const balls=new T.InstancedMesh(new T.SphereGeometry(.15,light?20:32,light?14:22),nacre(),pearls.length);balls.frustumCulled=false;balls.castShadow=true;scene.add(balls);const glints=createGlints(scene,pearls.length+20)
const halo=(()=>{const N=60,g=new T.BufferGeometry(),p=new Float32Array(3*N).fill(-999),a=new Float32Array(N);g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('a',new T.BufferAttribute(a,1));const v=Array.from({length:N},()=>new T.Vector3())
 const m=new T.Points(g,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{k:{value:1}},vertexShader:'attribute float a;varying float o;uniform float k;void main(){o=a;vec4 m=viewMatrix*vec4(position,1.);gl_PointSize=k*.11*(.4+a)/max(.2,-m.z);gl_Position=projectionMatrix*m;}',fragmentShader:'varying float o;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(1.,.86,.62)*(smoothstep(.5,0.,d)*.7+smoothstep(.12,0.,d))*o,1.);}'}));m.frustumCulled=false;scene.add(m);let next=0
 return {burst(at,n=7){for(let i=0;i<n;i++){const k=next++%N;at.toArray(p,3*k);v[k].set(Math.random()-.5,Math.random()-.3,Math.random()-.5).multiplyScalar(3.2);a[k]=1}},update(dt){m.material.uniforms.k.value=innerHeight*renderer.getPixelRatio();for(let k=0;k<N;k++){if(a[k]<=0)continue;a[k]=max(0,a[k]-dt*1.7);v[k].multiplyScalar(exp(-2*dt));p[3*k]+=v[k].x*dt;p[3*k+1]+=(v[k].y+.5)*dt;p[3*k+2]+=v[k].z*dt}g.attributes.position.needsUpdate=g.attributes.a.needsUpdate=true}}})()

// ---- toxin: a milky cloud that spreads and thins out
const cloud=(()=>{const N=240,g=new T.BufferGeometry(),q=new Float32Array(3*N);for(let i=0;i<3*N;i++)q[i]=Math.random()*2-1;g.setAttribute('position',new T.BufferAttribute(q,3));const at=new T.Vector3(),u={k:{value:1},age:{value:9},at:{value:at},seaTime:sea.seaTime}
 const m=new T.Points(g,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:u,vertexShader:`uniform float k,age,seaTime;uniform vec3 at;varying float a;void main(){vec3 d=normalize(position)*pow(fract(dot(position,vec3(7.1,3.3,5.7))),.45);float w=1.-exp(-age*2.2);
   vec3 p=at+d*(.35+4.*w)+.25*w*sin(seaTime*vec3(.9,.7,.8)+position*9.);vec4 v=viewMatrix*vec4(p,1.);a=smoothstep(0.,.12,age)*exp(-age*.85)*(.5+.5*fract(position.x*31.));gl_PointSize=k*(.55+1.1*w)*(.6+.8*fract(position.y*17.))/max(.4,-v.z);gl_Position=projectionMatrix*v;}`,
   fragmentShader:'varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(mix(vec3(.62,.80,.22),vec3(.93,.96,.62),smoothstep(.45,0.,d)),smoothstep(.5,.05,d)*a*.36);}'}));m.frustumCulled=false;m.renderOrder=7;m.visible=false;scene.add(m)
 return {at,release(p){at.copy(p);u.age.value=0;m.visible=true},get age(){return u.age.value},update(dt){u.age.value+=dt;m.visible=u.age.value<5;u.k.value=innerHeight*renderer.getPixelRatio()}}})()

// ---- finish: Cubi swims rounds and blows bubbles, the clownfish chases them
const bubbles=createBubbles(scene),party={on:false,s:0,t:0,puff:0,left:0,v:new T.Vector3(),toy:null},aim2=new T.Vector3(),was=new T.Vector3(),mouth=new T.Vector3()
function celebrate(){Object.assign(party,{on:true,s:P.s+3.4,t:0,puff:1.4,left:0,toy:null});party.v.set(P.vu,P.vh,P.speed);P.toy=chase}
// Two rounds of different size, tilted a little, with a dip and a climb. Cubi is pulled gently toward a point that runs ahead.
function round(dt){const q=party,t=q.t+=dt,a=t*1.02-1.4,c=camera.aspect<1?0:.55,wide=1.45+.35*sin(t*.31),U=c+wide*sin(a),Sx=q.s+1.15*cos(a),H=max(3,ground(0,q.s)[0]-base(q.s)+1.9)+.5*sin(a*.5+.6)+.22*sin(a*2)
 q.v.x+=((U-P.u)*3.4-q.v.x*2.5)*dt;q.v.y+=((H-P.h)*3.4-q.v.y*2.5)*dt;q.v.z+=((Sx-P.s)*3.4-q.v.z*2.5)*dt;P.u+=q.v.x*dt;P.h+=q.v.y*dt;P.s+=q.v.z*dt;P.vu=P.vh=0
 was.copy(P.at);place(P.u,P.s,P.h,P.at);tmp.copy(P.at).sub(was);if(tmp.lengthSq()>1e-8){tmp.y*=.7;P.dir.lerp(tmp.normalize(),1-exp(-7*dt)).normalize()}
 // A handful of bubbles in one breath, then a pause.
 if((q.puff-=dt)<=0){if(q.left<=0){q.left=5+Math.floor(Math.random()*4);}q.left--;if(mode==='done')hear('bubble');mouth.set(0,-.03,1).applyQuaternion(cubi.root.quaternion);tmp.copy(P.at).addScaledVector(mouth,.56);tmp.y-=.06;bubbles.blow(tmp,mouth);q.puff=q.left>0?.07+.1*Math.random():1.5+1.1*Math.random()}}
// The clownfish picks a bubble, swims after it in soft curves and bumps it. Then it looks for the next one.
function chase(p,dt,v){const q=party;let b=q.toy;if(b&&(b.life-b.age<.2||b.p.y>base(q.s)+4.3))b=null
 if(!b){let l=9;for(const x of bubbles.list)if(x.life-x.age>1.6&&x.age>.35&&x.p.y<base(q.s)+3.7){const e=x.p.distanceTo(p)-6*x.r;if(e<l){l=e;b=x}}}q.toy=b
 if(b)aim2.copy(b.p).addScaledVector(b.v,.35);else{place(P.u+1.1*cos(time*.8),P.s-.6+.7*sin(time*.8),P.h-.15,aim2)}
 aim2.sub(p);const l=aim2.length();if(b&&l<.34&&b.age>.9)bubbles.pop(b);aim2.multiplyScalar(min(1.75,l*1.5)/max(l,.001));v.lerp(aim2,1-exp(-2.1*dt))
 // Never through Cubi.
 tmp.copy(p).sub(P.at);const r=tmp.length();if(r<.95&&r>.001)v.addScaledVector(tmp,dt*9*(.95-r)/r);p.addScaledVector(v,dt);tmp.set(0,0,0);if(space.push(p,.25,tmp)>0)p.add(tmp)}
// ---- hunted from behind: a short look back over the shoulder
const back={t:9,wait:0,side:1},turned=new T.Vector3()
function glance(dt){const h=mode==='swim'&&!P.shock?animals.behind(P):null;back.wait=max(0,back.wait-dt);back.t+=dt;if(h&&!back.wait){back.t=0;back.wait=3.6;back.side=h.x>P.at.x?1:-1}
 const k=smooth(0,.38,back.t)*(1-smooth(.95,1.45,back.t));turned.copy(P.dir);if(k>.001)turned.applyAxisAngle(camera.up,-back.side*2.35*k);return k}

// ---- sound: sound.js makes it, here it learns where things are and what is going on
const sound=createSound(),ear=new T.Vector3(),heard={friend:false,next:2,last:{}}
// An animal is only heard when it can be seen: near enough and inside the picture.
function seen(at,range){ear.copy(at).applyMatrix4(camera.matrixWorldInverse);const l=-ear.z,h=Math.tan(camera.fov*PI/360);return l>1&&ear.length()<range&&abs(ear.y)<h*l*.92&&abs(ear.x)<h*l*camera.aspect*.92}
// [effect, how far it carries, seconds until the same kind is heard again]
const VOICES={dolphin:['dolphin',30,3.2],'whale-shark':['giant',26,14],'manta-ray':['giant',15,12],parrotfish:['crunch',9,5],'coral-grouper':['grunt',8,8]}
function voices(dt){if((heard.next-=dt)>0)return;heard.next=.4;let best=null,near=99
 for(const {slug,at} of singers()){const v=VOICES[slug];if(time-(heard.last[slug]??-9)<v[2]||!seen(at,v[1]))continue;const l=ear.length();if(l<near){near=l;best=[slug,at]}}
 if(best){heard.last[best[0]]=time;hear(VOICES[best[0]][0],best[1]);heard.next=1.2+1.5*Math.random()}}
function*singers(){for(const a of animals.all)if(VOICES[a.slug]&&a.root.visible)yield {slug:a.slug,at:a.root.position};for(const g of shoals.groups)if(VOICES[g.slug])for(const x of g.list)if(x.live&&!x.gone)yield {slug:g.slug,at:x.p}}
let row=0,rowT=0
// Left or right and how far away, as seen from the camera.
const ONLY_SEEN={strike:26,caught:26,kraken:30}
function hear(name,at,o){if(at){if(ONLY_SEEN[name]&&!seen(at,ONLY_SEEN[name]))return false;ear.copy(at).applyMatrix4(camera.matrixWorldInverse);const l=ear.length();o={pan:ear.x/max(1.5,l),far:max(0,l-4),...o}}sound.fx(name,o);return true}
function listen(dt){
 const q=currents.force,swimming=mode==='swim',l=swimming?animals.danger(P):99,rush=swimming?clamp(q.length()/4+.25*animals.state.ride):0
 sound.update(dt,{part:swimming||mode==='pause'?max(0,part):mode==='done'?0:0,danger:l<90?.35+.65*smooth(16,5,l):0,rush,lift:clamp(q.y/4,-1,1),inside:swimming?inside(P.s):0,paused:mode==='pause'})
 if(!swimming)return;if(animals.state.friend&&!heard.friend)hear('join');heard.friend=animals.state.friend
 voices(dt)}

// ---- Cubi
// How Cubi answers: a calm, slightly heavy swimmer. PULL and CALM set how fast it follows, without overshoot.
// SOFT bends the way of the hand: small movements near the middle do little, the edge of the picture still reaches everything.
const SPEED=[3.2,3.75],PULL=touch?9.6:6.2,CALM=touch?6.1:4.9,SOFT=1.2,GLIDE=11,DRIFT=.44*PULL
const P={s:0,u:0,h:2.3,gu:0,gh:2.3,vu:0,vh:0,tu:0,th:2.3,speed:4.8,at:new T.Vector3(),dir:new T.Vector3(0,0,-1),shock:0,count:0,dose:1,spare:0,hidden:false,live:false,say,bite},keys=new Set()
let mode='load',time=0,secrets,cubi,reef,animals,worms,shoals,space,world,part=-1,sayT=0,record,friends,badges=[]
const RELOAD=5.5
function bite(from){const lost=min(P.count,5);P.count-=lost;P.shock=1.9;$('count').textContent=P.count;tmp.copy(P.at).sub(from).normalize();P.vu+=tmp.x*5;P.vh+=tmp.y*3+1;halo.burst(P.at,6+lost*3);say(lost?'Bitten! '+lost+' pearls lost':'Bitten!');hear('bite',from)}
function collect(p){p.got=true;P.count++;$('count').textContent=P.count;if(rowT<0)row=0;rowT=1.2;hear('pearl',null,{row:row++});place(p.u,p.s,p.h,tmp);halo.burst(tmp)}
function toxin(){if(mode!=='swim'||P.dose<1&&!P.spare)return;if(P.dose>=1)P.dose=0;else P.spare=0;cloud.release(P.at);const n=animals.toxin(P.at,5);hear('toxin');if(n){const back=animals.hunted(P);if(!back)hear('driven');say(back?'It backs off, but it will come back. Hide!':'Driven off!')}}
function say(text,time=2.6){if(touch)text=text.replace(/\bpress F\b/i,m=>m[0]==='P'?'Tap the button':'tap the button').replace(/\bF\b/,'the button');$('say').textContent=text;$('say').classList.add('on');sayT=time}
function start(){if(!document.body.dataset.mode||document.body.dataset.mode==='wait'||!shoals)return;hand.on=false;finger.id=null;Object.assign(P,{s:-2,u:0,h:2.3,vu:0,vh:0,tu:0,th:2.3,gu:0,gh:2.3,shock:0,count:0,dose:1,speed:2.4});for(const p of pearls)p.got=false;shoals.reset();animals.reset();worms.reset();currents.reset();secrets.reset();friends.reset();record.start();if(light&&swam.n>20&&swam.sum/swam.n>45&&sharp<FINEST&&sharp+STEP<known.limit-.01)sharpen(sharp+STEP);swam.n=swam.sum=0;P.pal=(p,dt,v)=>secrets.friend(p,dt,v);party.on=false;P.toy=null;P.hear=hear;bubbles.clear();back.t=9;back.wait=0;sortT=0;part=-1;mode='swim';document.body.dataset.mode=mode;$('count').textContent='0';heard.friend=false;sound.open();sound.fx('start');look();if(touch)say('Slide your finger anywhere, Cubi follows',5)}
const inside=s=>smooth(WRECK.from-9,WRECK.from,s)*(1-smooth(WRECK.to,WRECK.to+5,s)),wide=s=>4.6-1.7*world.canyon(s)-.6*world.drop(s)-1.75*inside(s)
// A finger pushes Cubi from where he is: slide anywhere, he follows. Only the first finger steers, others press buttons.
const finger={id:null,x:0,y:0}
function slide(e){
 if(e.type==='pointerdown'){if(finger.id===null)Object.assign(finger,{id:e.pointerId,x:e.clientX,y:e.clientY});hand.on=false;return}
 if(e.pointerId!==finger.id)return;const k=GLIDE/min(innerWidth,innerHeight);P.tu+=(e.clientX-finger.x)*k;P.th-=(e.clientY-finger.y)*k*.85;finger.x=e.clientX;finger.y=e.clientY}
for(const n of ['pointerup','pointercancel'])addEventListener(n,e=>{if(e.pointerId===finger.id)finger.id=null})
function aim(e){if(mode!=='swim')return;if(e.pointerType!=='mouse')return slide(e);hand.x=2*e.clientX/innerWidth-1;hand.y=1-2*e.clientY/innerHeight;hand.on=true}
// The whole picture always covers the whole room there is: from wall to wall and from the ground to the highest line. So no movement of the hand is lost.
const hand={x:0,y:0,on:false},bend=v=>Math.sign(v)*min(1,abs(v)*1.04)**SOFT
function steer(w,top){P.tu=bend(hand.x)*w;const low=max(.5,ground(P.u,P.s)[0]-base(P.s)+.6),mid=clamp(2.6,low+.5,top-.6),y=bend(hand.y);P.th=y>0?lerp(mid,top,y):lerp(mid,low,-y)}
addEventListener('pointermove',aim);addEventListener('pointerdown',aim)
addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(k.startsWith('arrow')||k===' ')e.preventDefault();if(e.repeat)return;keys.add(k);if(k===' '&&mode==='swim')toxin()
 if((k==='enter'||k===' ')&&(mode==='ready'||mode==='done'))start();if(k==='p'&&(mode==='swim'||mode==='pause')){mode=mode==='swim'?'pause':'swim';document.body.dataset.mode=mode;listen(0)}
 if(k==='m')hush();if(k==='n'){sound.setMusic(!sound.music);say(sound.music?'Music on':'Music off')}if(k==='f'&&mode==='swim')secrets.act();if(k==='i'){const h=$('speed').hidden=!$('speed').hidden;localStorage.setItem('reef-fps',h?'0':'1')}})
function hush(){sound.setQuiet(!sound.quiet);say(sound.quiet?'Sound off':'Sound on');$('hush').classList.toggle('off',sound.quiet)}
$('hush').classList.toggle('off',sound.quiet);$('hush').onpointerdown=e=>{e.stopPropagation();hush()}
document.addEventListener('visibilitychange',()=>sound.context?.[document.hidden?'suspend':'resume']())
$('speed').hidden=localStorage.getItem('reef-fps')==='0'
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));addEventListener('blur',()=>keys.clear());const turn=createTurn({halt(){if(mode!=='swim')return false;mode='pause';document.body.dataset.mode=mode;listen(0);return true},go(){if(mode!=='pause')return;finger.id=null;mode='swim';document.body.dataset.mode=mode}}),off=()=>{sound.open();turn.begin(start)};$('go').onclick=off;$('toxin').onpointerdown=e=>{e.stopPropagation();toxin()};$('again').onclick=off;$('act').onpointerdown=e=>{e.stopPropagation();secrets.act()}
const eye=new T.Vector3(),gaze=new T.Vector3(),wantEye=new T.Vector3(),wantGaze=new T.Vector3(),tmp=new T.Vector3(),grid=new T.Object3D()
function look(k=1){const back=camera.aspect<1?2.1:1.5;place(P.u*.93,P.s-back,P.h*.93+.56,wantEye);wantEye.y=max(wantEye.y,ground(P.u*.8,P.s-back)[0]+.5);place(P.u*.82,P.s+6,P.h*.87+.2,wantGaze);const o=secrets?.busy;if(o)wantGaze.lerp(o.eye||o.at,o.eye?.4:.45);eye.lerp(wantEye,k);gaze.lerp(wantGaze,k);camera.position.copy(eye);camera.lookAt(gaze)}

function swim(dt){
 const x=(keys.has('arrowright')||keys.has('d'))-(keys.has('arrowleft')||keys.has('a')),y=(keys.has('arrowup')||keys.has('w'))-(keys.has('arrowdown')||keys.has('s'))
 if(x||y){if(hand.on){P.tu=P.u;P.th=P.h}hand.on=false}if(x)P.tu=P.u+x*1.7;if(y)P.th=P.h+y*1.4
 if(query.has('auto')){const p=pearls.find(p=>!p.got&&p.s>P.s+1);if(p){P.tu=p.u-currents.force.x*.44;P.th=p.h-currents.force.y*.44;hand.on=false}if(animals.danger(P)<4.2)toxin()}
 const w=wide(P.s),top=lerp(6.4,4.7,inside(P.s));if(hand.on)steer(w,top)
 const halt=secrets.stop;if(halt){P.tu=halt.u-currents.force.x*.44;P.th=halt.h-currents.force.y*.44}
 const ride=animals.state.ride,end=smooth(LENGTH-14,LENGTH,P.s);P.tu=clamp(P.tu,-w,w);P.th=clamp(P.th,.5,top);P.dose=min(1,P.dose+dt/RELOAD)
 let go=(lerp(...SPEED,smooth(0,200,P.s))+1.7*ride)*(1-.75*end)*(P.shock>1?.35:1)*(1-secrets.drag);if(halt)go=clamp((halt.s-P.s)*1.7,-1,go);P.speed+=(go-P.speed)*(1-exp(-(halt?5:1.6)*dt));P.s+=P.speed*dt
 // The goal itself glides, so quick twitches of the hand are not passed on.
 const g=1-exp(-(finger.id===null?6.5:12)*dt);P.gu+=(P.tu-P.gu)*g;P.gh+=(P.th-P.gh)*g
 P.vu+=((P.gu-P.u)*PULL-P.vu*CALM)*dt;P.vh+=((P.gh-P.h)*PULL-P.vh*CALM)*dt;P.u+=P.vu*dt;P.h+=P.vh*dt
 // A current shifts Cubi off the line; steering against it holds the course.
 const q=currents.update(dt,time,P,say);P.vu+=q.x*DRIFT*dt;P.vh+=q.y*DRIFT*dt;if(!halt)P.s+=q.z*dt
 // Sand and walls push softly.
 const low=ground(P.u,P.s)[0]-base(P.s)+.55;if(P.h<low){P.h=low;P.vh=max(P.vh,.6);const l=ground(P.u-.3,P.s)[0],r=ground(P.u+.3,P.s)[0];P.vu-=clamp((r-l)*9,-9,9)*dt*4}
 place(P.u,P.s,P.h,P.at)
 for(const q of world.solids){const l=tmp.set(P.at.x-q.x,P.at.y-q.y,P.at.z+q.s).length(),r=q.r+.42;if(l<r){tmp.multiplyScalar((r-l)/l);P.u+=tmp.x;P.h+=tmp.y;P.vu+=tmp.x*6;P.vh+=tmp.y*6}}
 // Corals and bodies are solid too.
 tmp.set(0,0,0);if(space.push(P.at,.36,tmp)>0){tmp.clampLength(0,.25);const k=min(1,12*dt);P.u+=tmp.x*k;P.h+=tmp.y*k;P.vu+=tmp.x*k*3;P.vh+=tmp.y*k*3}
 P.shock=max(0,P.shock-dt);const hit=!P.shock&&animals.hit(P,.4)
 if(hit){const lost=min(P.count,3);P.count-=lost;P.shock=1.7;$('count').textContent=P.count;tmp.copy(P.at).sub(hit.from).normalize();P.vu+=tmp.x*6;P.vh+=tmp.y*4+1;halo.burst(P.at,4+lost*3);say(hit.h.word);hear('bump',hit.from)}
 rowT-=dt;for(const p of pearls)if(!p.got&&abs(p.s-P.s)<1&&Math.hypot(p.s-P.s,p.u-P.u,p.h-P.h)<.8)collect(p)
 const k=PARTS.findLastIndex(p=>P.s>=p[0]);if(k>=0&&k!==part){part=k;$('part').textContent=PARTS[k][1];$('part').classList.remove('on');void $('part').offsetWidth;$('part').classList.add('on')}
 $('ride').classList.toggle('on',ride>.35);$('way').style.transform='scaleX('+clamp(P.s/LENGTH)+')'
 if(P.s>=LENGTH){mode='done';celebrate();hear('finish');record.finish(P.count);$('result').textContent=P.count+' of '+pearls.length+' pearls, '+secrets.found+' of '+secrets.total+' golden pearls'+(friends.count?', '+friends.count+' of 3 friends':'')+(animals.state.sent?', '+animals.state.sent+(animals.state.sent>1?' attackers':' attacker')+' driven off':'')+(animals.state.escaped?', escaped '+(animals.state.escaped>1?animals.state.escaped+' times':'once'):'');document.body.dataset.mode=mode}
}
// Rising water carries bubbles up from the seabed, well ahead of Cubi.
const vent={at:new T.Vector3(),up:new T.Vector3(0,1,0),f:new T.Vector3(),wait:0}
function vents(dt){if((vent.wait-=dt)>0)return;vent.wait=.055;const s=P.s+3+20*Math.random(),u=9*Math.random()-4.5;if(flow(s,time,vent.f).y<1)return;place(u,s,0,vent.at).y=ground(u,s)[0]+.05;bubbles.blow(vent.at,vent.up).v.y+=1.2;if(Math.random()<.35)hear('bubble',vent.at)}
const self={p:P.at,r:3.1,k:.62},mist={p:cloud.at,r:5.5,k:1.3},lens={p:camera.position,r:2.4,k:.7},fears=[]
// The sign floats over the secret that can be used now.
const spotted=new T.Vector3();let shown=''
function sign(){const o=mode==='swim'?secrets.busy||secrets.offer:null,b=$('act'),text=o&&(o!==secrets.busy||o.kind==='clam'||o.kind==='hide'||o.kind==='help')?o.label:'';b.classList.toggle('on',!!text);b.classList.toggle('hot',!!o?.hot);if(!text)return;if(text!==shown){shown=text;$('what').textContent=text}
 spotted.copy(o.at);spotted.y+=.75;spotted.project(camera);const w=innerWidth,h=innerHeight,behind=spotted.z>1;b.style.transform='translate('+clamp(behind?w/2:(spotted.x*.5+.5)*w,120,w-120).toFixed(1)+'px,'+clamp(behind?h*.7:(.5-spotted.y*.5)*h,110,h-150).toFixed(1)+'px) translate(-50%,-50%)'}
function step(dt){
 time+=dt;P.eye=camera.position;P.live=mode==='swim'&&!P.shock&&!P.hidden;if(mode==='swim'){swim(dt);vents(dt)}else if(mode==='done')round(dt)
 else if(mode==='ready'){P.s=61;P.h=2.3+.12*sin(time*.9);P.u=.25*sin(time*.5)}
 place(P.u,P.s,P.h,P.at)
 const f=mode==='swim'?max(1.6,P.speed):1.6;if(mode!=='done')P.dir.set(slope(P.s)+P.vu*.55/f,P.vh*.5/f,-1).normalize();const peek=glance(dt);cubi.face(turned,dt,4.5+7*peek,-clamp(P.vu*.07,-.4,.4)*-1);cubi.root.position.copy(P.at);cubi.root.visible=!(P.shock>0&&P.shock<1.5&&sin(P.shock*26)>.55);cubi.play(dt*(.6+.1*f));calm+=((mode==='ready'||mode==='load'?1:0)-calm)*(1-exp(-4*dt));if(calm>.01)rest(time*Math.PI/12,calm)
 secrets.update(dt,time,mode==='swim');sign();animals.update(dt,time,P);friends.update(dt,time);badges.forEach((b,i)=>$('friends').children[i].classList.toggle('on',b.on()));worms.update(dt,time,P);fears.length=0;fears.push(self,lens);if(cloud.age<2.5)fears.push(mist);for(const h of animals.threats)if(h.a.root.visible)fears.push(h);shoals.update(dt,time,fears,P,camera);cloud.update(dt);halo.update(dt);bubbles.update(dt)
 $('toxin').style.setProperty('--dose',P.dose);$('toxin').classList.toggle('two',!!P.spare);$('toxin').classList.toggle('ready',P.dose>=1||!!P.spare);$('toxin').classList.toggle('now',P.dose>=1&&animals.danger(P)<9)
 if(mode==='ready'){const a=time*.05;place(P.u+2.3*cos(a*0)+.35*sin(time*.2),P.s+2.5,P.h+.28,wantEye);place(P.u+(camera.aspect<1?.1:.85),P.s-.6,P.h-(camera.aspect<1?.55:-.05),wantGaze);eye.lerp(wantEye,1-exp(-3*dt));gaze.lerp(wantGaze,1-exp(-3*dt));camera.position.copy(eye);camera.lookAt(gaze)}else if(mode==='done'){const n=camera.aspect<1;place(0,party.s-(n?6.2:4.3),P.h*.25+2.5,wantEye);wantEye.y=max(wantEye.y,ground(0,party.s-5)[0]+.6);place(n?0:-.75,party.s,n?1.7:3.2,wantGaze);const k=1-exp(-1.5*dt);eye.lerp(wantEye,k);gaze.lerp(wantGaze,k);camera.position.copy(eye);camera.lookAt(gaze)}else look(1-exp(-4.5*dt))
 glints.begin();pearls.forEach((p,i)=>{place(p.u,p.s,p.h+.06*sin(time*2+p.s),grid.position);grid.scale.setScalar(p.got||p.s<P.s-8||p.s>P.s+70?0:1);grid.updateMatrix();balls.setMatrixAt(i,grid.matrix);if(grid.scale.x&&p.s<P.s+34)glints.add(grid.position,.15,(i*.381)%1)});balls.instanceMatrix.needsUpdate=true;secrets.pearls().forEach((m,i)=>glints.add(m.position,.2*m.scale.x,i*.31%1,true));secrets.shells().forEach((o,i)=>glints.add(o.position,.38,i*.4%1,true));glints.end(innerHeight*renderer.getPixelRatio())
 // The shadow picture reaches into the haze and moves by whole pixels only, so that shadows stand still.
 place(0,P.s+25,1,tmp);const cell=68/SHADE,a=tmp.dot(sunX),b=tmp.dot(sunY);tmp.addScaledVector(sunX,Math.round(a/cell)*cell-a).addScaledVector(sunY,Math.round(b/cell)*cell-b);sun.target.position.copy(tmp);sun.position.copy(tmp).addScaledVector(sea.seaSun.value,52)
 listen(dt)
 if(sayT>0&&(sayT-=dt)<=0)$('say').classList.remove('on')
}
let settle=0,frames=0,since=0,sortT=0,slow=0,fps=0
let turnOf=0
function draw(dt){renderer.info.reset();if(light){renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=mode==='load'||!(turnOf++%2)}water.update(dt,camera,innerHeight*renderer.getPixelRatio());if((sortT-=dt)<=0){reef.sort(camera);sortT=.1}composer.render(dt)}
function frame(now){requestAnimationFrame(frame);const dt=min(.05,(now-(frame.last??now))/1000);frame.last=now;if(document.hidden)return;if(mode!=='pause'){step(dt);if(soften){soften=false;resize()}draw(dt)}
 frames++;if(now-since>700){fps=frames*1000/(now-since);frames=0;since=now;if(!query.has('fixed')&&now>settle){// The picture stays as sharp as it is while swimming. Only a computer that is too slow for a good while gets a softer one, never at the finish or
   // while another window is in front, and always just before a picture is drawn, so nothing flashes.
   const counts=mode==='swim'&&document.hasFocus();if(counts){swam.n++;swam.sum+=fps}slow=counts&&fps<(light?30:38)?slow+1:0;if(slow>(light?4:9)&&sharp>COARSEST+.04){sharpen(sharp-STEP,sharp);slow=0;swam.n=swam.sum=0}}
   $('speed').textContent=fps.toFixed(0)+' fps'+(light||sharp<FINEST?' · sharpness '+sharp.toFixed(1):'');$('speed').title=(renderer.info.render.triangles/1e6).toFixed(1)+' M triangles, '+renderer.info.render.calls+' calls'}}
// Draw everything once while loading, so that no animal or coral stutters when it first comes into view. In small
// portions: each hands pictures and shapes to the graphics card, and the page stays alive in between.
async function warm(progress){
 const kept=[],things=[],pictures=new Set(),g=renderer.getContext(),dot=new Uint8Array(4)
 // Let the graphics card finish what it has, then give the film on the loading screen a turn. A hidden page gets no pictures, so it does not wait for one.
 const rest=()=>{g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,dot);return new Promise(r=>{if(document.hidden)return setTimeout(r);const late=setTimeout(r,60);requestAnimationFrame(()=>{clearTimeout(late);setTimeout(r)})})};let since=performance.now(),done=0
 scene.traverse(o=>{if(!o.isMesh&&!o.isGroup&&!o.isPoints)return;kept.push([o,o.visible,o.count,o.frustumCulled]);o.frustumCulled=false;o.visible=!!o.isGroup;if(o.isInstancedMesh)o.count=max(1,min(o.count,4));if(!o.isGroup){things.push(o);for(const m of [o.material].flat())for(const k of ['map','normalMap','roughnessMap','emissiveMap'])if(m[k]?.image)pictures.add(m[k])}})
 const all=pictures.size+things.length;for(const p of pictures){renderer.initTexture(p);done++;if(performance.now()-since>10){progress(done/all);await rest();since=performance.now()}}
 // Small portions that find their own size, so that the film on the loading screen keeps running.
 let size=2;for(let i=0;i<things.length;){const part=things.slice(i,i+size),t0=performance.now();i+=part.length;for(const o of part)o.visible=true;sortT=9;draw(.001);g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,dot);for(const o of part)o.visible=false;done+=part.length;progress(done/all);const took=performance.now()-t0;size=took>30?max(1,size>>1):took<14?min(8,size+1):size;await rest()}
 for(const [o,v,c,f] of kept){o.visible=v;o.frustumCulled=f;if(o.isInstancedMesh)o.count=c}sortT=0
}
let rest,calm=1
const wait=createWait()
async function main(){
 // Cubi must be on the screen before the first long piece of work.
 await Promise.race([new Promise(r=>{const v=$('film');if(!v.src||v.readyState>2)r();else v.addEventListener('canplay',r,{once:true})}),new Promise(r=>setTimeout(r,2500))]);await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,30)));world=await createWorld(scene)
 space=createSpace(world,[]);const growing=createReef(scene,world);[animals,cubi,reef]=await Promise.all([createAnimals(scene,space),animal(scene,'cubi',1.02),growing]);rest=createRest(cubi);space.fill(reef.colonies);worms=await createSettlers(scene,reef,animals.threats);shoals=await createShoals(scene,world,space,reef,animals,p=>halo.burst(p,3),HOMES.slice(2));secrets=createSecrets(scene,{P,space,reef,animals,worms,shoals,bubbles,halo,say,hear,score(o){record.got(o)}});record=createRecord(secrets.golden);friends=await createFriends(scene,{P,space,animals,secrets,say,hear,halo,bubbles,pearls,collect});wait.arrived();badges=friends.badges;await portraits(renderer,scene.environment,badges,$('friends'));cubi.root.quaternion.setFromAxisAngle(new T.Vector3(0,1,0),PI)
 P.s=61;mode='ready';step(.016);eye.copy(wantEye);gaze.copy(wantGaze);step(.016);mode='load';await prepare(renderer,scene,camera,composer.readBuffer,v=>wait.part(.08+.54*v));await warm(v=>wait.part(.62+.38*v));mode='ready';P.s=61;step(.016);eye.copy(wantEye);gaze.copy(wantGaze);wait.done();document.body.dataset.mode=mode
 if(query.has('shot')){window.reef={cubi,rest,bubbles,friends,seen,force:()=>currents.force,power:()=>currents.power,record,run(){settle=performance.now()+2500;requestAnimationFrame(frame)},sound,secrets,keys,P,start,step,draw,look,camera,renderer,eye,gaze,scene,count:reef.count,lost:reef.lost,sort:()=>reef.sort(camera),shoals,animals,worms,reef,space,toxin,missed:()=>pearls.filter(p=>!p.got).map(p=>p.s.toFixed(0)).join(' '),info:()=>({...renderer.info.render}),go(s,u=0,h=2.3){start();Object.assign(P,{s,u,h,tu:u,th:h,gu:u,gh:h,speed:4});for(let i=0;i<40;i++)step(.03);look();draw(.03)}};return}
 settle=performance.now()+2500;requestAnimationFrame(frame)
}
main().catch(e=>{console.error(e);wait.fail('The reef could not be loaded. Reload the page to try again.')})
