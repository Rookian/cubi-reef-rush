// Sharpens the finished picture on phones: fine lines get more contrast, edges that already have a lot get less, so that
// no bright seams appear. Costs four more looks at the picture per pixel, far less than drawing more pixels.
import {Vector2} from 'three'
export function crisp(output,amount){
 const m=output.material,pixel={value:new Vector2(1,1)},from='gl_FragColor = texture2D( tDiffuse, vUv );';if(!m.fragmentShader.includes(from))throw Error('The final picture step has changed')
 m.uniforms.pixel=pixel;output.setSize=(w,h)=>pixel.value.set(1/w,1/h)
 m.fragmentShader=m.fragmentShader.replace('void main() {',`uniform vec2 pixel;
 // Close to what the eye sees: very bright places are held back.
 vec3 seen(vec2 d){return sqrt(clamp(texture2D(tDiffuse,vUv+d*pixel).rgb,0.,1.));}
 void main() {`).replace(from,from+`
 {vec3 c=sqrt(clamp(gl_FragColor.rgb,0.,1.)),a=seen(vec2(0.,1.)),b=seen(vec2(0.,-1.)),d=seen(vec2(1.,0.)),e=seen(vec2(-1.,0.));
  vec3 low=min(c,min(min(a,b),min(d,e))),high=max(c,max(max(a,b),max(d,e))),k=-sqrt(clamp(min(low,1.-high)/max(high,vec3(.001)),0.,1.))*${amount.toFixed(3)};
  vec3 o=clamp((c+(a+b+d+e)*k)/(1.+4.*k),0.,1.);gl_FragColor.rgb+=o*o-c*c;}`);m.needsUpdate=true}
