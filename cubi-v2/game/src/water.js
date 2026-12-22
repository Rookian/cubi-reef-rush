// The sea: one description of its color and light, used by everything in the scene.
import * as T from 'three'

export const SURFACE=15
const sun=new T.Vector3(-.44,.84,.31).normalize()
export const sea={seaTime:{value:0},seaCaustic:{value:null},seaSun:{value:sun}}

// Every material reads the same water. Red fades first, distance ends in the color of the open sea.
const water=`
uniform float seaTime;uniform sampler2D seaCaustic;uniform vec3 seaSun;
vec3 seaColor(vec3 d){
 vec3 c=mix(vec3(.014,.235,.44),vec3(.003,.055,.17),smoothstep(.08,-.8,d.y));
 c=mix(c,vec3(.075,.50,.68),smoothstep(-.06,.75,d.y));
 float s=max(dot(d,seaSun),0.);
 return c+vec3(.30,.40,.32)*(.45*pow(s,5.)+.5*pow(s,28.));
}
vec3 seaFog(vec3 c,vec3 d,float l){return c*exp(-l*vec3(.021,.014,.0135))*(1.-smoothstep(44.,76.,l))+seaColor(d)*(1.-exp(-l*.0165)*(1.-smoothstep(44.,76.,l)));}
float seaWeb(vec2 p){
 float a=texture2D(seaCaustic,p*.105+vec2(seaTime*.006,0.)).r,b=texture2D(seaCaustic,p.yx*.081-vec2(0.,seaTime*.007)).r;
 return max(0.,min(a,b)*2.3+1.8*a*b-.10);
}`
const C=T.ShaderChunk
C.fog_pars_vertex='#ifdef USE_FOG\nvarying vec3 seaView;\n#endif'
C.fog_vertex='#ifdef USE_FOG\nseaView=mvPosition.xyz;\n#endif'
C.fog_pars_fragment='#ifdef USE_FOG\nvarying vec3 seaView;\n'+water+'\n#endif'
C.fog_fragment=`#ifdef USE_FOG
{vec3 d=transpose(mat3(viewMatrix))*seaView;float l=length(d);gl_FragColor.rgb=seaFog(gl_FragColor.rgb,d/l,l);}
#endif`
// Sunlight focused by the waves runs over everything that faces up, except in shadow.
C.opaque_fragment=`#if defined(USE_FOG)&&defined(STANDARD)
{mat3 toWorld=transpose(mat3(viewMatrix));vec3 w=toWorld*seaView+cameraPosition,n=toWorld*normal;
 float lit=smoothstep(-.05,.85,dot(n,seaSun)),depth=max(0.,${SURFACE.toFixed(1)}-w.y);
 #if NUM_DIR_LIGHTS>0
 lit*=clamp(directLight.color.g/max(directionalLights[0].color.g,.001),0.,1.);
 #endif
 float web=seaWeb(w.xz-w.y*seaSun.xz/seaSun.y);
 outgoingLight+=diffuseColor.rgb*web*lit*vec3(1.,.95,.76)*1.45*exp(-depth*.02);
 outgoingLight*=exp(-depth*vec3(.008,.003,.002));}
#endif
`+C.opaque_fragment
T.Material.prototype.onBeforeCompile=function(s){Object.assign(s.uniforms,sea)}
export const withSea=s=>Object.assign(s.uniforms,sea)
// Highlights on scales and polyps smaller than a pixel would flash for single frames, and the glow would enlarge them.
// Where the relief changes a lot within a pixel the surface counts as rougher, and no single point outshines the glow by far.
T.ShaderChunk.lights_physical_fragment=T.ShaderChunk.lights_physical_fragment.replace('material.roughness += geometryRoughness;',`material.roughness += geometryRoughness;
#ifdef USE_NORMALMAP_TANGENTSPACE
{vec3 rx=dFdx(normal),ry=dFdy(normal);float spread=min(.5*(dot(rx,rx)+dot(ry,ry)),.36),a=material.roughness*material.roughness;material.roughness=sqrt(sqrt(min(1.,a*a+spread)));}
#endif`)
T.ShaderChunk.opaque_fragment=T.ShaderChunk.opaque_fragment.replace('gl_FragColor =','{float top=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));outgoingLight*=min(1.,1.15/max(top,1e-4));}\ngl_FragColor =')

// The light web is drawn once per frame into a small repeating picture.
function caustics(renderer){
 const target=new T.WebGLRenderTarget(512,512,{wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,depthBuffer:false})
 target.texture.anisotropy=4;sea.seaCaustic.value=target.texture
 const scene=new T.Scene(),camera=new T.Camera(),mat=new T.ShaderMaterial({depthTest:false,uniforms:{t:sea.seaTime},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:`varying vec2 v;uniform float t;void main(){vec2 p=mod(v*6.28318530718,6.28318530718)-250.,i=p;float c=1.,k=.005,s=t*.42+23.;
   for(int n=0;n<5;n++){float q=s*(1.-3.5/float(n+1));i=p+vec2(cos(q-i.x)+sin(q+i.y),sin(q-i.y)+cos(q+i.x));c+=1./length(vec2(p.x/(sin(i.x+q)/k),p.y/(cos(i.y+q)/k)));}
   c=1.17-pow(c/5.,1.4);gl_FragColor=vec4(vec3(clamp(pow(abs(c),7.),0.,1.)),1.);}`})
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),mat);quad.frustumCulled=false;scene.add(quad)
 return ()=>{const old=renderer.getRenderTarget();renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.setRenderTarget(old)}
}
const own=(o)=>new T.ShaderMaterial({...o,uniforms:{...o.uniforms,...sea}})

export function createWater(renderer,scene){
 const draw=caustics(renderer),follow=new T.Group();scene.add(follow)
 const dome=new T.Mesh(new T.SphereGeometry(170,32,20),own({side:T.BackSide,depthWrite:false,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:water+'varying vec3 d;void main(){gl_FragColor=vec4(seaColor(normalize(d)),1.);}'}))
 dome.renderOrder=-10;dome.frustumCulled=false;follow.add(dome)

 // Underside of the surface: a bright moving window to the sky overhead, a mirror of the deep further out.
 const top=new T.Mesh(new T.PlaneGeometry(330,330).rotateX(Math.PI/2),own({side:T.DoubleSide,vertexShader:'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
   fragmentShader:water+`varying vec3 w;
   vec2 slope(vec2 p){float t=seaTime;vec2 g=vec2(0.);float a=.135,f=.42;vec2 d=vec2(.8,.6);
     for(int i=0;i<6;i++){g+=d*a*cos(dot(d,p)*f+t*(.55+.32*float(i))+1.7*float(i)+.8*sin(p.y*f*.4+t*.3));a*=.86;f*=1.72;d=mat2(.36,.93,-.93,.36)*d;}return g;}
   void main(){vec3 d=w-cameraPosition;float l=length(d);d/=l;vec2 g=slope(w.xz)*exp(-l*.012);vec3 n=normalize(vec3(g.x,-1.,g.y)),r=refract(d,n,1.33);
     vec3 mirror=seaColor(reflect(d,n))*1.12,sky=vec3(.62,.95,1.02);
     float open=0.;if(dot(r,r)>.01){float s=max(dot(r,seaSun),0.);sky+=vec3(1.,.93,.74)*(1.4*pow(s,10.)+7.*pow(s,160.));open=smoothstep(.02,.35,-dot(r,n));}
     vec3 c=mix(mirror,sky,open)+vec3(.5,.65,.6)*.26*seaWeb(w.xz*.7)*(1.-.5*open);
     gl_FragColor=vec4(mix(seaFog(c,d,l*.5),seaColor(d),smoothstep(35.,140.,l)),1.);}`}))
 top.position.y=SURFACE;top.frustumCulled=false;scene.add(top)

 // Shafts of light, standing in the world and reused ahead of the camera.
 const N=16,geo=new T.InstancedBufferGeometry(),flat=new T.PlaneGeometry(1,1,1,8);geo.index=flat.index;geo.setAttribute('position',flat.attributes.position);geo.setAttribute('uv',flat.attributes.uv)
 const seed=new Float32Array(4*N);for(let i=0;i<4*N;i++)seed[i]=(Math.sin(i*127.1+3)*43758.5453%1+1)%1;geo.setAttribute('seed',new T.InstancedBufferAttribute(seed,4));geo.instanceCount=N
 const beams=new T.Mesh(geo,own({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,vertexShader:`attribute vec4 seed;uniform vec3 seaSun;varying vec2 v;varying float a;varying float k;
   void main(){v=uv;k=seed.w*17.;vec3 c=cameraPosition;float z=mod(seed.x*64.-c.z,64.);vec3 p=vec3(c.x+(seed.y-.5)*46.,${SURFACE.toFixed(1)},c.z-2.-(64.-z));
     vec3 down=-seaSun/seaSun.y,side=normalize(cross(p-c,down));float t=1.-uv.y;p+=down*t*19.+side*position.x*(3.+6.*seed.z)*(.7+.6*t);
     float l=length(p-c);a=smoothstep(4.,13.,l)*smoothstep(62.,30.,l);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
   fragmentShader:`uniform float seaTime;varying vec2 v;varying float a;varying float k;void main(){float x=v.x*9.+k,t=seaTime*.33;
     float s=.5+.5*sin(x+t+sin(x*.7-t*.8)*1.6);s*=.55+.45*sin(x*2.7-t*1.3+k);float e=smoothstep(0.,.3,v.x)*smoothstep(1.,.7,v.x)*smoothstep(0.,.75,v.y);
     gl_FragColor=vec4(vec3(.62,.90,.86)*s*e*a*.10,1.);}`}))
 beams.frustumCulled=false;beams.renderOrder=5;scene.add(beams)

 // Drifting specks give the water depth and show the speed.
 const M=1500,snow=new T.BufferGeometry(),q=new Float32Array(3*M);for(let i=0;i<3*M;i++)q[i]=Math.random();snow.setAttribute('position',new T.BufferAttribute(q,3))
 const specks=new T.Points(snow,own({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{scale:{value:1}},vertexShader:`uniform float seaTime;uniform float scale;varying float a;void main(){vec3 b=vec3(26.,15.,34.),s=position*b;
     s+=vec3(.35*sin(seaTime*.3+position.z*40.),-.10*seaTime,.3*cos(seaTime*.23+position.x*50.));vec3 p=mod(s-cameraPosition,b)-.5*b;p.z-=8.;vec4 m=viewMatrix*vec4(p+cameraPosition,1.);float l=length(m.xyz);
     a=smoothstep(.6,2.2,l)*smoothstep(24.,9.,l)*(.35+.65*fract(position.x*91.));gl_PointSize=scale*(.018+.035*fract(position.y*57.))/max(.3,-m.z);gl_Position=projectionMatrix*m;}`,
   fragmentShader:'varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(.72,.92,.88)*smoothstep(.5,.05,d)*a*.55,1.);}'}))
 specks.frustumCulled=false;specks.renderOrder=6;scene.add(specks)

 // Reflections on wet skin come from this same water.
 const pm=new T.PMREMGenerator(renderer),mini=new T.Scene(),ball=dome.clone();mini.add(ball);scene.environment=pm.fromScene(mini,0,.1,400).texture
 return {update(dt,camera,height){sea.seaTime.value+=dt;draw();follow.position.copy(camera.position);top.position.x=camera.position.x;top.position.z=camera.position.z;specks.material.uniforms.scale.value=height/(2*Math.tan(camera.fov*Math.PI/360))}}
}
