// Places where Cubi can really disappear: groves of tall anemones and thickets of long seagrass.
import * as T from 'three'
import {HIDES,ground,middle} from './world.js'
import {random} from './noise.js'
// Tall anemones for one grove. They stand in a ring, their tentacles close over the middle.
export function grove(put){const rnd=random(77),up=new T.Vector3(0,1,0);for(const h of HIDES)if(h.kind==='anemone')for(let i=0;i<9;i++){const a=i*Math.PI*2/8+.3*rnd(),r=i<8?.86+.26*rnd():0,x=middle(h.s)+h.u+r*Math.cos(a),s=h.s-r*Math.sin(a),size=1.0+.35*rnd(),high=(i<8?1.55:.75)+.5*rnd()*(i<8)
   put({soft:true,at:new T.Vector3(x,ground(x-middle(s),s)[0]-.05,-s),q:new T.Quaternion().setFromAxisAngle(up,rnd()*6.28).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(Math.sin(a),0,Math.cos(a)).normalize(),.10*rnd())),size,tall:high/(.6*size),form:[(i%3-1)*.02,.9+.2*rnd(),rnd()*6.28],shape:[rnd()*6.28,.1*rnd(),0,.02+.02*rnd()]})}}
export function thickets(scene,g,m){const rnd=random(78),e=new T.Object3D();for(const h of HIDES)if(h.kind==='grass'){const N=330,mesh=new T.InstancedMesh(g,m,N);for(let i=0;i<N;i++){const a=rnd()*6.283,r=1.45*Math.sqrt(rnd()),x=middle(h.s)+h.u+r*Math.cos(a),s=h.s-r*Math.sin(a);e.position.set(x,ground(x-middle(s),s)[0]-.03,-s);e.rotation.y=rnd()*6.28;const k=1.25+.3*rnd();e.scale.set(k,(2.9-.75*(r/1.45)**2)*(.8+.4*rnd()),k);e.updateMatrix();mesh.setMatrixAt(i,e.matrix)}mesh.receiveShadow=true;mesh.computeBoundingSphere();mesh.boundingSphere.radius+=1;scene.add(mesh)}}
