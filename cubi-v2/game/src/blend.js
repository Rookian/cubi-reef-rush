// Two detail levels share a stretch of distance. Each pixel belongs to exactly one of them, so nothing jumps.
// from: where a level takes over, to: where the next one does. Both reach BAND of the distance beyond.
// On phones the changes happen nearer by, where the dots would look like grain. There they are over almost at once.
import * as T from 'three'
import {light} from './device.js'
export const BAND=light?1.07:1.22
export const shows=(e,from,to)=>e>=from*.96&&e<to*BAND*1.04
// end: another measure of distance for the far end, if it differs.
export function blend(shader,from,to,distance,end=distance){
 shader.uniforms.range={value:new T.Vector2(from,to)}
 shader.vertexShader='uniform vec2 range;varying vec2 vMix;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n{float e='+distance+',z='+end+';vMix=vec2(range.x>0.?smoothstep(range.x,range.x*'+BAND+',e):1.,smoothstep(range.y,range.y*'+BAND+',z));}')
 shader.fragmentShader='varying vec2 vMix;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\n{float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));if(n>=vMix.x||n<vMix.y)discard;}')
}
