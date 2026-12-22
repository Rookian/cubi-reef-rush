import * as T from 'three'
import {light} from './device.js'

const {min}=Math

// Every material needs its own program on the graphics card. Built one by one while drawing, they freeze the page for
// many seconds. Here all are requested at once: the graphics driver builds them side by side and the page stays alive.
const OTHER={[T.FrontSide]:T.BackSide,[T.BackSide]:T.FrontSide,[T.DoubleSide]:T.DoubleSide}
export async function prepare(renderer,scene,camera,target,progress){
 const shadows=[],plain=new Map()
 scene.traverse(o=>{if(!o.isMesh||!o.castShadow)return;for(const m of [o.material].flat()){
   const side=m.shadowSide??OTHER[m.side];let d=o.customDepthMaterial
   if(!d){d=plain.get(side);if(!d)plain.set(side,d=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}))}
   d.side=side;const x=Object.create(o);Object.defineProperty(x,'material',{value:d});shadows.push(x)}})
 // One thing for every material is enough. A phone has little memory, so it builds a few at a time.
 const seen=new Set(),things=[];scene.traverse(o=>{if(o.isMesh||o.isPoints)things.push(o)});things.push(...shadows)
 const portion=light?14:things.length,list=things.filter(o=>{const key=[o.material].flat().map(m=>m.id).join()+!!o.isInstancedMesh+!!o.isSkinnedMesh+o.receiveShadow;return !seen.has(key)&&seen.add(key)})
 for(let i=0;i<list.length;i+=portion){const part=list.slice(i,i+portion)
   // Colors are written differently into a picture that is processed further, so prepare for that one.
   const before=renderer.getRenderTarget();renderer.setRenderTarget(target);renderer.compile({traverse(f){part.forEach(f)},traverseVisible(){}},camera,scene);renderer.setRenderTarget(before)
   const all=[...renderer.info.programs];for(let ready=0;ready<all.length;){await new Promise(r=>setTimeout(r,light?16:60));ready=all.filter(p=>p.isReady()).length;progress(min(1,(i+part.length*ready/all.length)/list.length))}}
}
