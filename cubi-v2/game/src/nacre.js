// Mother-of-pearl: a mirror of the bright surface above and the warm sand below, a color that changes with the angle, and small stars of light.
import * as T from 'three'
import {sea} from './water.js'
const LOOK={white:{body:'vec3(.93,.86,.84)',low:'vec3(.78,.60,.52)',shift:1,mirror:.85},gold:{body:'vec3(1.,.66,.16)',low:'vec3(.62,.27,.03)',shift:.35,mirror:.8}}
export function nacre(kind='white',options={}){
 const k=LOOK[kind],m=new T.MeshStandardMaterial({color:0xffffff,roughness:.22,metalness:0,envMapIntensity:.7,...options});m.customProgramCacheKey=()=>'nacre '+kind
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,sea);s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>\ndiffuseColor.rgb=${k.body}*.30;`).replace('#include <opaque_fragment>',`#include <opaque_fragment>
{mat3 W=transpose(mat3(viewMatrix));vec3 N=normalize(W*normal),V=normalize(-(W*seaView)),R=reflect(-V,N);float f=max(0.,1.-max(0.,dot(N,V))),e=f*f;
// The colors of a thin layer: rose, gold, mint and blue run around the rim.
vec3 film=.5+.5*cos(6.2832*(vec3(0.,.33,.67)+1.35*f+.18*N.y+.07*sin(5.*N.x+3.*N.z)));
// What a mirror would show here: rippling light above, the horizon, sand below.
float ripple=.5+.5*sin(9.*R.x+4.*sin(5.*R.z+seaTime*.9)+seaTime*1.3);vec3 above=mix(vec3(.16,.55,.72),vec3(.82,1.,1.),smoothstep(.25,.95,R.y)*(.65+.35*ripple)),room=mix(${k.low},above,smoothstep(-.18,.22,R.y));
vec3 c=max(gl_FragColor.rgb,vec3(0.));c=mix(c,room*${k.body},${k.mirror.toFixed(2)}*(.62+.38*e));c+=film*${k.body}*${(.42*k.shift).toFixed(2)}*smoothstep(.02,.7,f);c+=${k.body}*.05;c*=mix(.62,1.,smoothstep(-.9,.35,N.y));
float sun=max(0.,dot(R,seaSun));c+=vec3(1.,.97,.9)*(1.5*smoothstep(.965,.985,sun)+.35*smoothstep(.7,1.,sun));gl_FragColor.rgb=min(c,vec3(1.9));}`)}
 return m
}
// Small four-pointed stars at the bright spot of each pearl. They flash one after the other, never all at once.
export function createGlints(scene,max){
 const g=new T.BufferGeometry(),p=new Float32Array(3*max),a=new Float32Array(2*max);g.setAttribute('position',new T.BufferAttribute(p,3).setUsage(T.DynamicDrawUsage));g.setAttribute('a',new T.BufferAttribute(a,2).setUsage(T.DynamicDrawUsage))
 const u={k:{value:1},t:sea.seaTime},m=new T.Points(g,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:u,
  vertexShader:'attribute vec2 a;uniform float k,t;varying float o,gold;void main(){vec4 m=viewMatrix*vec4(position,1.);gold=step(1.5,a.y);float w=fract(t*(gold>.5?.55:.38)+a.x);o=a.y>0.?smoothstep(0.,.10,w)*smoothstep(.34,.12,w)*smoothstep(.6,1.6,-m.z)*exp(m.z*.03):0.;gl_PointSize=k*(gold>.5?.62:.42)*(.5+.5*o)/max(.3,-m.z);gl_Position=projectionMatrix*m;}',
  fragmentShader:'varying float o,gold;void main(){vec2 q=abs(gl_PointCoord-.5)*2.;float s=max(0.,1.-length(q)),x=max(0.,1.-q.x)*exp(-q.y*26.)+max(0.,1.-q.y)*exp(-q.x*26.);gl_FragColor=vec4(mix(vec3(1.,.96,.93),vec3(1.,.82,.36),gold)*(x*.9+s*s*s*.8)*s*o,1.);}'}));m.frustumCulled=false;m.renderOrder=6;scene.add(m);let n=0
 return {begin(){n=0},add(at,r,phase,gold){if(n>=max)return;p[3*n]=at.x-.5*r;p[3*n+1]=at.y+.8*r;p[3*n+2]=at.z+.9*r;a[2*n]=phase;a[2*n+1]=gold?2:1;n++},end(pixels){u.k.value=pixels;g.setDrawRange(0,n);g.attributes.position.needsUpdate=g.attributes.a.needsUpdate=true}}
}
// A scallop: two ribbed halves with a hinge at the back, mother-of-pearl inside. It opens toward +z.
export function createShell(scene){
 const half=dome=>{const A=44,B=14,pos=[],col=[],idx=[],c=new T.Color(),tones=['#ffd9b8','#e8705a','#ffe9d2','#c8447a'];for(let j=0;j<=B;j++)for(let i=0;i<=A;i++){const a=(i/A*2-1)*1.22,t=j/B,rib=Math.cos(a*17),R=.5*(1-.13*a*a)*(1+.022*rib*t),ear=t<.22?1+.5*(1-t/.22):1;pos.push(Math.sin(a)*R*t*ear,dome*Math.sin(Math.PI*Math.min(1,t**.75))*(1-.25*a*a)+.011*rib*t,Math.cos(a)*R*t);const band=(t*5.2+.25*Math.sin(a*3))%4;c.set(tones[Math.floor(band)]).lerp(new T.Color(tones[(Math.floor(band)+1)%4]),band%1);const l=.80+.2*rib;col.push(c.r*l,c.g*l,c.b*l)}
   for(let j=0;j<B;j++)for(let i=0;i<A;i++){const v=j*(A+1)+i;idx.push(v,v+A+1,v+1,v+1,v+A+1,v+A+2)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();return g}
 createShell.kit??=(()=>{const outer=new T.MeshStandardMaterial({vertexColors:true,roughness:.55,side:T.FrontSide}),inner=nacre('white',{side:T.BackSide});return {top:half(.17),low:half(.12),outer,inner}})()
 const {top,low,outer,inner}=createShell.kit,o=new T.Group(),lid=new T.Group(),bed=new T.Group(),put=(g,to)=>{for(const m of [outer,inner]){const q=new T.Mesh(g,m);q.castShadow=m===outer;q.receiveShadow=true;to.add(q)}};put(top,lid);put(low,bed);bed.scale.y=-1;o.add(lid,bed);scene.add(o)
 return {o,open(k){lid.rotation.x=-1.15*k*k*(3-2*k)-.03}}
}
