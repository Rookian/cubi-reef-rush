// Seabed, rocks and the course of the test stretch: sunny garden, canyon, drop-off.
// s is the distance along the course (the world runs toward -z), u the sideways distance from its middle.
import {light} from './device.js'
import * as T from 'three'
import {clamp,lerp,smooth,random,noise,fbm,ridge} from './noise.js'
import {withSea} from './water.js'
import {createWreck} from './wreck.js'
import {due,breathe} from './breath.js'

// Kept free of boulders and corals: the cave of the moray and the anemone of the clownfish.
export const HOMES=[{s:137,u:-3.6,r:2.3},{s:47,u:2.7,r:1.2},{s:90,u:-3.7,r:1},{s:196,u:2.9,r:1},{s:309,u:-3.4,r:1},{s:378,u:-2.9,r:1}]
// The ship lies along the course. Nothing grows inside it.
export const WRECK={from:238,to:277,at:258}
// Feather stars need room for their arms.
export const PERCHES=[{s:32,u:-3.1,l:1.35},{s:70,u:3.2,l:1.2},{s:112,u:-3.2,l:1.45},{s:174,u:-3,l:1.25},{s:220,u:3.1,l:1.4},{s:268,u:-3.2,l:1.3},{s:338,u:3,l:1.45},{s:392,u:-3.1,l:1.3}]
// Where Cubi can hide from hunters, close to each other where they hunt. Three groves grow around the homes of the skunk clownfish.
export const HIDES=[[90,-3.5,'anemone'],[104,2.9,'grass'],[119,-2.9,'anemone'],[133,2.8,'grass'],[150,-2.7,'anemone'],[163,2.8,'grass'],[178,-2.8,'grass'],[196,2.9,'anemone'],[309,-3.2,'anemone'],[321,-2.7,'grass'],[334,-3,'anemone'],[347,-2.8,'grass'],[361,-2.7,'grass'],[378,-2.9,'anemone'],[392,-2.7,'grass'],[405,-2.8,'anemone'],[418,-2.8,'grass']].map(([s,u,kind])=>({s,u,kind,r:1.5}))
// Animals caught in old nets, see friends.js.
export const HELPS=[{slug:'baby-sea-turtle',s:21,u:-1.8,r:1.3},{slug:'giant-puffer',s:156,u:1.8,r:1.2}]
export const atHome=(u,s,more=0)=>HELPS.some(h=>Math.hypot(h.u-u,h.s-s)<h.r+more)||HIDES.some(h=>Math.hypot(h.u-u,h.s-s)<h.r+more)||HOMES.some(h=>Math.hypot(h.u-u,h.s-s)<h.r+more)||PERCHES.some(h=>Math.hypot(h.u-u,h.s-s)<h.l*.5+more)||(s>WRECK.from-5-more&&s<WRECK.to+4+more&&Math.abs(u)<5.1+more)
export const LENGTH=440,PARTS=[[0,'Sunny garden'],[112,'The narrows'],[220,'The lost ship'],[312,'Edge of the blue']]
const {sin,cos,abs,max,min,PI,hypot}=Math
// Which part of the course a place belongs to: 0 garden, 1 narrows, 2 ship, 3 edge, as in reference/life.js.
export const zone=s=>Math.max(0,PARTS.findLastIndex(p=>s>=p[0]))
const wind=s=>6.2*(sin(s*.0185+.35)-sin(.35))*smooth(0,40,s)+2.6*sin(s*.041)
// Straight and level where the ship lies.
const calm=s=>smooth(216,236,s)*(1-smooth(280,300,s)),A=wind(230),B=wind(286)
export const middle=s=>lerp(wind(s),A+(B-A)*(s-230)/56,calm(s))
export const slope=s=>(middle(s+.5)-middle(s-.5))
const canyon=s=>smooth(100,124,s)*(1-smooth(200,222,s)),drop=s=>smooth(300,330,s)
export const base=s=>lerp(.8*sin(s*.034)+.45*sin(s*.083+1),.3,calm(s))+1.2*canyon(s)

export function ground(u,s){
 const x=u+middle(s),a=abs(u),c=canyon(s),d=drop(s),g=1-max(c,d),n=fbm(x*.09+40,s*.09,3),m=fbm(x*.21,s*.21+9,5,3)
 let h=base(s)+.55*(n-.5)*smooth(0,5,a)+.16*(m-.5)
 // Garden: low mounds beside a sandy channel, higher reef behind.
 const mound=smooth(.50,.70,fbm(x*.115+7,s*.115,1,3))*smooth(3.6,7,a);h+=g*(2.3*mound*(1-calm(s)*(1-smooth(7,11,a)))+3.4*smooth(9,19,a)*(.45+n)+2*smooth(18,34,a))
 // The wall steps back in alcoves between buttresses and climbs in ledges, as old reef limestone does.
 const cove=max(c,d)>0?1.9*smooth(.38,.78,ridge(s*.085+(u<0?3:11),x*.03,7,3)):0,ledge=max(c,d)>0?.85*smooth(.38,.56,fbm(x*.12+5,s*.07,8,2)):0
 const wall=x=>{const w=10.5*smooth(4.5+2.2*(n-.5)+cove,8.4+2.5*(m-.5)+cove*.7,x)+2*smooth(8,18,x),t=w/1.75+.9*(m-.5),k=Math.floor(t),f=t-k;return lerp(w,w+1.75*(smooth(.22,.86,f)-f),ledge*smooth(.1,1.4,w))}
 h+=c*(wall(a)+1.3*(ridge(x*.17,s*.17,2,3)-.4)*smooth(4.5,8,a))
 h+=d*(u<0?.86*wall(a)+1.2*(ridge(x*.17,s*.17,2,3)-.4)*smooth(4.5,8,a):-30*smooth(4.2+1.8*(n-.5),15,u))
 const rock=clamp(g*(smooth(.15,.5,mound)*(1-calm(s)*(1-smooth(6,9,a)))+smooth(10,14,a+3*(m-.5)))+c*smooth(3.6,4.9,a+1.6*(m-.5))+d*(u<0?smooth(3.6,4.9,a+1.6*(m-.5)):smooth(2.6,4.4,u+1.6*(m-.5))))
 // Knobs and gullies, so that no slope is smooth.
 h+=(1-rock)*.13*(fbm(x*.55,s*.55+3,11,2)-.5)*smooth(.6,2.5,a)
 h+=rock*(1.15*(ridge(x*.26,s*.26,4,3)-.42)+.5*(fbm(x*.8,s*.8,6,2)-.5))
 return [h,rock]
}
export const height=(x,z)=>ground(x-middle(-z),-z)[0]

// Repeating pictures for sand and rock: color, and relief as a normal map.
async function pictures(){
 const N=512,make=async(h,paint,relief)=>{const H=new Float32Array(N*N),c=new Uint8Array(4*N*N),n=new Uint8Array(4*N*N);for(let y=0;y<N;y++){if(due())await breathe();for(let x=0;x<N;x++)H[y*N+x]=h(x/N,y/N)}
   for(let y=0;y<N;y++){if(due())await breathe();for(let x=0;x<N;x++){const i=y*N+x,dx=H[y*N+(x+1)%N]-H[y*N+(x+N-1)%N],dy=H[(y+1)%N*N+x]-H[(y+N-1)%N*N+x],k=relief,l=hypot(dx*k,dy*k,1);n.set([127.5-127.5*dx*k/l,127.5-127.5*dy*k/l,127.5+127.5/l,255],4*i);c.set([...paint(H[i],x/N,y/N),255*clamp(H[i])],4*i)}}
   return [c,n].map((data,k)=>{const t=new T.DataTexture(data,N,N);t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=8;if(!k)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t})}
 const f=(x,y,k,n,z)=>fbm(x*k,y*k,z,n,k)
 const sand=await make((x,y)=>{const w=f(x,y,3,3,1),q=(y*9+1.7*w+.45*f(x,y,8,2,4))%1,r=q<.68?smooth(0,.68,q):1-smooth(.68,1,q);return .34*r**1.3*(.25+1.1*f(x,y,4,2,8))+.11*f(x,y,64,2,2)+.22*w},
   (h,x,y)=>{const g=noise(x*256,y*256,5,256),v=197+58*(h-.33)+24*(g-.5),s=g>.965?-58:g<.05?34:0;return [v+s,v*.885+s,v*.72+s*.9]},22)
 const pit=(x,y,k,z)=>{const X=Math.floor(x*k),Y=Math.floor(y*k);let d=9;for(let i=-1;i<2;i++)for(let j=-1;j<2;j++){const a=((X+i)%k+k)%k,b=((Y+j)%k+k)%k;d=min(d,hypot(X+i+noise(a+.01,b,z)-x*k,Y+j+noise(a,b+.01,z+3)-y*k))}return d}
 const rock=await make((x,y)=>.42*f(x,y,5,5,1)+.30*smooth(0,.55,pit(x,y,7,2))*(.5+f(x,y,4,2,6))+.13*smooth(.05,.6,pit(x,y,21,8))+.07*f(x,y,64,2,9),
   (h,x,y)=>{const t=f(x,y,6,3,12),v=64+150*(h-.22);return [v*(1+.10*t),v*(.94+.06*t),v*(.86+.05*t)]},17)
 return {sand,rock}
}
let P
// Ready as soon as createWorld has begun to build the seabed.
export const textures=()=>P
// One material for seabed and boulders. rock: 0 sand, 1 stone overgrown with crusts and turf.
export function seabed(always){
 const m=new T.MeshStandardMaterial({roughness:.95,envMapIntensity:.55}),own={sandC:{value:P.sand[0]},sandN:{value:P.sand[1]},rockC:{value:P.rock[0]},rockN:{value:P.rock[1]}}
 m.customProgramCacheKey=()=>'seabed'+always
 m.onBeforeCompile=s=>{withSea(s);Object.assign(s.uniforms,own)
   s.vertexShader=(always?'':'attribute float rock;attribute vec3 look;varying float vRock;varying vec3 vLook;\n')+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>'+(always?'':'\nvRock=rock;vLook=look;'))
   s.fragmentShader='uniform sampler2D sandC,sandN,rockC,rockN;'+(always?'':'varying float vRock;varying vec3 vLook;')+`
   // Rock is seen from three sides. Only the sides that count are read, with the sharpness worked out beforehand.
   vec3 Wx,Wy;
   vec4 tri(sampler2D t,float k,vec3 p,vec3 b){vec4 c=vec4(0.);p*=k;vec3 u=Wx*k,v=Wy*k;if(b.x>0.)c+=textureGrad(t,p.zy,u.zy,v.zy)*b.x;if(b.y>0.)c+=textureGrad(t,p.xz,u.xz,v.xz)*b.y;if(b.z>0.)c+=textureGrad(t,p.xy,u.xy,v.xy)*b.z;return c;}
   vec3 bump(sampler2D t,float k,vec3 p,vec3 b){vec3 c=vec3(0.);p*=k;vec3 u=Wx*k,v=Wy*k;if(b.x>0.)c+=b.x*vec3(0.,(textureGrad(t,p.zy,u.zy,v.zy).yx*2.-1.));if(b.y>0.){vec2 y=textureGrad(t,p.xz,u.xz,v.xz).xy*2.-1.;c+=b.y*vec3(y.x,0.,y.y);}if(b.z>0.)c+=b.z*vec3(textureGrad(t,p.xy,u.xy,v.xy).xy*2.-1.,0.);return c;}
   vec4 flatly(sampler2D t,vec2 p,float k){return textureGrad(t,p,Wx.xz*k,Wy.xz*k);}
   `+s.fragmentShader.replace('#include <map_fragment>',`
   mat3 toW=transpose(mat3(viewMatrix));vec3 W=toW*seaView+cameraPosition,G=normalize(toW*vNormal),B=pow(abs(G),vec3(5.));B/=B.x+B.y+B.z;B=max(B-.06,0.);B/=B.x+B.y+B.z;Wx=dFdx(W);Wy=dFdy(W);
   float R=${always?'1.':'vRock'};
   float dist=length(seaView),near=smoothstep(20.,3.,dist);
   vec4 big=tri(rockC,.045,W,B),r1=tri(rockC,.15,W,B),r2=vec4(vec3(.36),.42),r3=vec4(.42);if(dist<45.)r2=mix(r2,tri(rockC,.47,W,B),smoothstep(45.,30.,dist));if(near>0.)r3=tri(rockC,1.55,W,B);
   // Ripples run in two directions that take turns across the seabed, with calm patches between them.
   vec2 q1=W.xz*.21,q2=mat2(.77,.64,-.64,.77)*W.xz*.17;vec4 s2=texture2D(sandC,mat2(.8,.6,-.6,.8)*W.xz*.051),s3=texture2D(sandC,W.xz*.93);
   float way=smoothstep(.36,.52,s2.a);vec4 s1=mix(texture2D(sandC,q1),texture2D(sandC,q2),way);
   float edge=R;R=smoothstep(.36,.60,R+.75*(r1.a-.42)+.25*(r2.a-.42)-.25*(s1.a-.3)*(1.-R));
   // Pale limestone in layers, dark in the hollows and worn bright on the edges.
   float bed=texture2D(rockC,vec2((W.x+W.z)*.035,W.y*.42+.25*big.a)).a,wallness=1.-smoothstep(.35,.8,abs(G.y));
   vec3 stone=r1.rgb*(.25+1.9*r2.rgb)*mix(1.,.55+1.25*r3.a,.75*near)*vec3(.80,.68,.50)*(1.+wallness*.9*(bed-.42));
   // Crusts of coralline algae, sponge and turf in patches. Turf likes the light, crusts the walls.
   float p1=smoothstep(.40,.52,big.a+.24*(r1.a-.4)),p2=smoothstep(.44,.56,${always?'big.a*.6+.2':'vLook.y'}+.45*(r2.a-.4)),p3=smoothstep(.50,.60,${always?'1.02-big.a*1.2':'vLook.z'}+.45*(r1.a-.4));
   float l=(.05+1.6*r2.a+.75*r1.a)*mix(1.,.6+1.*r3.a,.6*near);
   stone=mix(stone,vec3(.50,.20,.17)*l,.45*p1);stone=mix(stone,vec3(.20,.13,.14)*l,.45*p2*(1.-.5*max(G.y,0.)));
   stone=mix(stone,vec3(.62,.40,.16)*l,.6*p3*(1.-p1));stone=mix(stone,vec3(.22,.20,.07)*l,.7*smoothstep(.5,.95,G.y+.9*(r2.a-.4)));
   float hollow=smoothstep(.16,.44,r1.a)*(.45+.55*smoothstep(.12,.42,r2.a));stone*=mix(.22,.98,hollow)${always?'':'*vLook.x'};
   vec3 soft=mix(s1.rgb,s2.rgb,.35)*mix(vec3(1.),.35+.98*s3.rgb,.85*near)*vec3(1.10,1.09,1.12);
   // Fine dark matter settles in the troughs, broken shell and rubble gather along the rock.
   soft*=mix(vec3(.88,.86,.82),vec3(1.04),smoothstep(.10,.44,s1.a));
   float grit=smoothstep(.06,.5,edge+.5*(big.a-.42)),stones=smoothstep(.40,.50,r2.a);soft=mix(soft,mix(vec3(.30,.26,.21),vec3(.56,.51,.44),stones)*(.45+1.1*r3.a),.72*grit*(1.-.25*stones));
   diffuseColor.rgb*=mix(soft,stone,R);
   
   vec3 D=vec3(0.),Ds=vec3(0.);
   if(R<.999){vec2 a=flatly(sandN,q1,.21).xy*2.-1.,b=mat2(.77,-.64,.64,.77)*(flatly(sandN,q2,.24).xy*2.-1.);a=mix(a,b,way);if(near>0.)a+=.5*near*(flatly(sandN,W.xz*.93,.93).xy*2.-1.);Ds=vec3(a.x,0.,a.y)*.95;}
   if(R>.001){D=bump(rockN,.15,W,B)*1.35;if(near>0.)D+=bump(rockN,1.55,W,B)*.55*near;}
   if(dist<30.&&(R>.001||grit>.01))Ds+=bump(rockN,.47,W,B)*smoothstep(30.,6.,dist)*mix(.7*grit,.85,R);
   D=D*R+Ds*mix(1.,step(.001,R),R);
   vec3 relief=normalize(G+D);`)
     .replace('#include <normal_fragment_maps>','normal=normalize(mat3(viewMatrix)*relief);')
 }
 return m
}

export async function createWorld(scene){
 const group=new T.Group();scene.add(group);P??=await pictures()
 // Finer in the middle, coarser at the sides. Cut into pieces so that only the visible part is drawn.
 const COL=200,STEP=.3,ROWS=92,side=i=>{const t=2*i/COL-1;return 46*(.32*t+.68*t**3)},mat=seabed(false),FROM=-34,TO=LENGTH+75
 // Heights once for the whole course. Slopes and hollows are read from the neighbours.
 const M=ROWS*Math.ceil((TO-FROM)/(STEP*ROWS))+1,W=COL+1,X=new Float32Array(W*M),H=new Float32Array(W*M),K=new Float32Array(W*M)
 for(let j=0;j<M;j++){if(due())await breathe();const s=FROM+j*STEP,c=middle(s);for(let i=0;i<W;i++){const u=side(i),[h,r]=ground(u,s);X[j*W+i]=u+c;H[j*W+i]=h;K[j*W+i]=r}}
 const at=(i,j)=>clamp(j,0,M-1)*W+clamp(i,0,COL),dip=(i,j,r)=>(H[at(i-r,j)]+H[at(i+r,j)]+H[at(i,j-r)]+H[at(i,j+r)]+H[at(i-r,j-r)]+H[at(i+r,j+r)]+H[at(i-r,j+r)]+H[at(i+r,j-r)])/8-H[at(i,j)]
 for(let j0=0;j0+ROWS<M;j0+=ROWS){
   const n=(COL+1)*(ROWS+1),pos=new Float32Array(3*n),nor=new Float32Array(3*n),rock=new Float32Array(n),look=new Float32Array(3*n),idx=[]
   for(let j=0,k=0;j<=ROWS;j++){if(due())await breathe();for(let i=0;i<=COL;i++,k++){const J=j0+j,s=FROM+J*STEP,o=at(i,J),x=X[o],h=H[o],l0=at(i-1,J),l1=at(i+1,J),m0=at(i,J-1),m1=at(i,J+1)
     // Slope across, then along, corrected for the winding of the course.
     const a=(H[l1]-H[l0])/(X[l1]-X[l0]),run=(m1-m0)/W*STEP,b=((H[m1]-H[m0])-a*(X[m1]-X[m0]))/run,l=hypot(a,b,1)
     pos.set([x,h,-s],3*k);nor.set([-a/l,1/l,b/l],3*k);rock[k]=max(K[o],smooth(.75,1.3,hypot(a,b)))
     const steep=1/(1+hypot(a,b)),dark=.75*dip(i,J,2)*steep+.5*dip(i,J,6)*steep;look.set([clamp(1-dark*1.5,.38,1.28),fbm(x*.31,s*.31+h*.5,21,3),fbm(x*.23+9,s*.23+h*.4,22,3)],3*k);if(i<COL&&j<ROWS){const q=k+COL+1;idx.push(k,k+1,q,k+1,q+1,q)}}}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));g.setAttribute('rock',new T.BufferAttribute(rock,1));g.setAttribute('look',new T.BufferAttribute(look,3));g.setIndex(idx)
   const m=new T.Mesh(g,mat);m.receiveShadow=true;group.add(m)
 }
 // Boulders: rounded lumps with ledges, holes and cracks.
 const shapes=[];for(const seed of [1,2,3,4]){const g=new T.IcosahedronGeometry(1,light?9:22);g.deleteAttribute('uv');g.deleteAttribute('normal');const p=g.attributes.position
   for(let i=0;i<p.count;i++){if(!(i%256)&&due())await breathe();let x=p.getX(i),y=p.getY(i),z=p.getZ(i);const o=seed*13,r=.66+.62*fbm(x*1.15+o,y*1.15+o,z*1.15,3)+.24*(ridge(x*2.1+o,y*2.1,z*2.1+o,3)-.5)-.17*smooth(.62,.78,noise(x*3.1+o,y*3.1,z*3.1))+.05*(fbm(x*9,y*9,z*9+o,2)-.5);p.setXYZ(i,x*r,(y<0?.8:1)*y*r,z*r)}
   await breathe();shapes.push(welded(g))}
 const rnd=random(11),lists=shapes.map(()=>[]),solids=[],q=new T.Quaternion(),e=new T.Euler()
 const put=(u,s,y,size,flat=[1,1,1],solid=false)=>{const x=middle(s)+u,k=Math.floor(rnd()*4);e.set((rnd()-.5)*.5,rnd()*6.28,(rnd()-.5)*.5);const m=new T.Matrix4().compose(new T.Vector3(x,y,-s),q.setFromEuler(e),new T.Vector3(size*flat[0],size*flat[1],size*flat[2]));m.shape=shapes[k];lists[k].push(m);if(solid)solids.push({x,y,s,r:size*.86*min(...flat)})}
 for(let s=-20;s<LENGTH+40;s+=2.1)for(const d of [-1,1]){if(due())await breathe();
   if(rnd()<.72+.25*max(canyon(s),d<0?drop(s):0)){const c=canyon(s),dr=drop(s),size=lerp(.45,2.5+.5*max(c,dr),rnd()**1.7),u=d*(lerp(4,3.2,max(c,dr))+1.15*size+rnd()**1.6*lerp(12,3,max(c,dr)));if((dr>.3&&d>0&&rnd()<.6)||atHome(u,s,size))continue;put(u,s,Math.min(...[[0,0],[.7,0],[-.7,0],[0,.7],[0,-.7]].map(([a,b])=>ground(u+a*size,s+b*size)[0]))+size*.12,size,[1.1,.9,1.1],abs(u)-size<4.2)}
   if(rnd()<.35){const u=d*(2.2+rnd()*3.5);const size=.12+.22*rnd()**2;put(u,s,ground(u,s)[0]-.2*size,size)}
 }
 // The gate in the narrows, and a ledge over the drop-off.
 const y=base(158);for(const [u,s,h,z,f] of [[-6.1,157,2.2,3.4,[.9,1.5,1]],[6.2,159,2.4,3.5,[.9,1.55,1.05]],[-2.7,158,9.1,3.1,[1.5,.72,1.1]],[2.7,158.4,9.4,3.2,[1.45,.68,1.15]]])put(u,s,y+h,z,f,true)
 for(const [u,s,h,z,f] of [[-5.6,341,5.4,2.7,[1.35,.55,1.3]],[-5.9,370,6.6,3,[1.3,.5,1.5]]])put(u,s,base(s)+h,z,f,true)
 const stone=seabed(true);lists.forEach((l,k)=>{for(let from=-40;from<LENGTH+60;from+=48){const own=l.filter(m=>-m.elements[14]>=from&&-m.elements[14]<from+48);if(!own.length)continue;const m=new T.InstancedMesh(shapes[k],stone,own.length);own.forEach((q,i)=>m.setMatrixAt(i,q));m.castShadow=m.receiveShadow=true;m.computeBoundingSphere();group.add(m)}})
 const perches=createWreck(group)
 return {group,solids,perches,boulders:lists.flat(),canyon,drop}
}
// Join equal points so the surface shades smoothly.
function welded(g){const p=g.attributes.position,at=new Map(),pos=[],idx=[];for(let i=0;i<p.count;i++){const k=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>v.toFixed(4)).join();if(!at.has(k)){at.set(k,pos.length/3);pos.push(p.getX(i),p.getY(i),p.getZ(i))}idx.push(at.get(k))}
 const o=new T.BufferGeometry();o.setAttribute('position',new T.Float32BufferAttribute(pos,3));o.setIndex(idx);o.computeVertexNormals();return o}
