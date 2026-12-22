import * as T from 'three'

// The same moving wave field lights the underside of the surface and the fish.
const waves=`
uniform float seaTime;
float caustic(vec2 p){
 float t=seaTime*.57;
 p+=.21*sin(p.yx*2.1+t)+.13*cos(p.yx*3.1-t*.72);
 vec2 cell=floor(p),f=fract(p);
 float a=8.,b=8.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
   vec2 g=vec2(float(i),float(j));
   vec2 h=mat2(127.1,311.7,269.5,183.3)*(cell+g);
   vec2 seed=fract(sin(h)*43758.5453);
   vec2 d=g+.5+.41*sin(6.283*seed+t*(.65+seed))-f;
   float v=dot(d,d);
   b=min(b,max(a,v));a=min(a,v);
 }
 float edge=sqrt(b)-sqrt(a);
 return .48*exp(-edge*8.)+.52*exp(-edge*39.);
}`
export function createWater(scene,texture){
 const clock={value:0},enabled={value:false},installed=new WeakSet()
 const surface=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
   depthWrite:false,depthTest:false,
   uniforms:{seaTime:clock,base:{value:texture}},
   vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
   fragmentShader:`varying vec2 v;
   uniform sampler2D base;
   ${waves}
   float dust(vec2 uv,float scale,float speed){
     vec2 p=uv*scale+vec2(-.18,-.09)*seaTime*speed;
     p.x+=.22*sin(uv.y*8.+seaTime*.47);
     vec2 cell=floor(p);
     float h=fract(sin(dot(cell,vec2(71.37,19.41)))*3137.1);
     vec2 offset=.32*sin(h*vec2(51.,79.)+seaTime*.31);
     vec2 d=fract(p)-.5-offset;
     return smoothstep(.44,1.,h)*exp(-dot(d,d)*420.)*(.6+.4*sin(h*48.+seaTime));
   }
   void main(){
     float y=1.-v.y,t=seaTime;
     float x=v.x-y*.62;
     vec2 uv=v;
     uv.x+=.014*sin(t*.4+x*12.)+.006*cos(x*31.-t*.62);
     uv.y+=.004*sin(uv.x*38.+t)*exp(-y*12.);
     vec3 col=texture2D(base,uv).rgb;
     float shafts=.5+.5*sin(x*23.+t*.42+sin(11.*x-t*.35)*2.);
     shafts*=.62+.38*cos(x*55.-t*.68);
     col+=vec3(.23,.18,.085)*shafts*exp(-y*3.);
     if(y<.24){
       float lace=caustic(vec2(v.x*6.,1.8/(y+.095)+t*.19));
       col+=vec3(.68,.62,.39)*lace*exp(-y*17.);
     }
     col+=vec3(.56,.85,.86)*(.24*dust(v,17.,1.)+.11*dust(v,9.,.73));
     gl_FragColor=vec4(col,1.);
     #include <colorspace_fragment>
   }`
 }))
 surface.frustumCulled=false
 surface.renderOrder=-9999
 scene.add(surface)
 function set(model,on){
   surface.visible=enabled.value=on
   if(!on)return
   model.traverse(o=>{
     if(!o.isMesh)return
     for(const m of [].concat(o.material)){
       if(!m.isMeshStandardMaterial||installed.has(m))continue
       installed.add(m)
       const prior=m.onBeforeCompile.bind(m),key=m.customProgramCacheKey()
       m.customProgramCacheKey=()=>key+'-water-v1'
       m.onBeforeCompile=(shader,renderer)=>{
         prior(shader,renderer)
         shader.uniforms.seaTime=clock
         shader.uniforms.submerged=enabled
         shader.vertexShader='varying vec3 seaPosition;\n'+shader.vertexShader.replace('#include <project_vertex>',
           '#include <project_vertex>\nseaPosition=(modelMatrix*vec4(transformed,1.)).xyz;')
         shader.fragmentShader=waves+'\nuniform bool submerged; varying vec3 seaPosition;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
           if(submerged){
             vec3 sun=normalize(vec3(-5.,6.,2.));
             vec2 projected=seaPosition.xz-seaPosition.y*sun.xz/sun.y;
             float focus=caustic(projected*2.8+vec2(seaTime*.09,0.));
             float exposure=smoothstep(.02,.85,dot(normal,sun));
             outgoingLight+=exposure*focus*vec3(1.,.88,.59)*(.65*diffuseColor.rgb+.052);
           }
           #include <opaque_fragment>`)
       }
       m.needsUpdate=true
     }
   })
 }
 return {set,advance(dt){clock.value+=dt}}
}
