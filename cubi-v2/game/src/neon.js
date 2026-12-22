// The colors of the fish shine like neon against the blue water. The pure colors of the skin are found by their hue: pink, orange and
// red shine most, blue, turquoise and yellow more softly, white, grey, brown and dark parts not at all.
// Very bright light would turn pale in the picture, so it is held at a level where the color stays pure. It passes the limit for highlights (water.js) and
// is the only thing bright enough for a colored halo, see lit() below.
import {withSea} from './water.js'

// [pink, orange and red; the other colors; share left for the tail]. Fish that shine all over need less than fish with thin lines.
const NEON={
 'orange-lined-triggerfish':[1.7,0,.6],'anthias':[.75,.4],'coral-grouper':[.55,1.3],'clownfish':[.75,0],'pink-skunk-clownfish':[.7,0],'parrotfish':[.7,.06],
 'yellowtail-damselfish':[.8,.38],'palette-surgeonfish':[.8,.4],'blue-green-chromis':[.6,.6],'emperor-angelfish':[1,.35],'clown-surgeonfish':[1,.6],'lunar-fusilier':[.6,.12],
 'cleaner-wrasse':[.6,.6],'foxface-rabbitfish':[.6,.4],'threadfin-butterflyfish':[.8,.5],'moorish-idol':[1,.5],'schooling-bannerfish':[.8,.5],'clown-triggerfish':[.9,.6],
 'trumpetfish':[.7,.3],'blackspotted-puffer-yellow':[.5,.3],'titan-triggerfish':[.6,.4],'brown-sailfin-tang':[.3,.2],'needlefish':[.3,.4],'barracuda':[.3,.5],'bigfin-reef-squid':[.8,.7],
 'lionfish':[.5,0],'bluespotted-stingray':[.3,1.2],'cubi':[.4,.28]}
// Corrections of the skin for the light of the game, the models stay as approved. t: how blue and green the point is.
const GRADE={
 // The sheet shows a calm emerald, not turquoise.
 parrotfish:'{float t=smoothstep(.03,.22,min(c.g,c.b)-c.r);c=mix(c,vec3(c.r+.035,c.g*.72,min(c.b*.50,c.g*.62)),t);}',
 // The white line on the side is whole, and white skin stays white in blue water.
 'lunar-fusilier':'{float z=vBody.z,w=max(0.,.25-z),y=vBody.y-.062+.092*pow(w,2.2),line=smoothstep(.021,.013,abs(y))*smoothstep(-.57,-.47,z)*smoothstep(.53,.47,z)*smoothstep(.02,.04,abs(vBody.x));c=mix(c,vec3(.72,.86,.94),line);float low=smoothstep(-.03,-.17,vBody.y)*smoothstep(.0,.12,c.b-c.r);c=mix(c,vec3(.86,.88,.90),.85*low);float pale=max(low,smoothstep(.30,.62,c.r));c=mix(c,vec3(dot(c,vec3(.33)))*vec3(1.08,1.,.94),.7*pale);bounce=c*vec3(1.25,1.,.8)*pale*.26;}'}
// Less of a mirror: it would only show the blue of the sea. [roughness, reflection]
export const SKIN={'lunar-fusilier':[.62,.35],parrotfish:[.72,.35]}
// Adds the light to the shader of a material. body: where the tail begins and how long the fish is, in the units of its mesh.
export function neon(s,slug,body){
 const n=NEON[slug];if(!n)return
 const tail=n[2]&&body;if(tail)s.vertexShader='varying float vAlong;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>\nvAlong=(position.z-(${body.from.toFixed(4)}))/${body.span.toFixed(4)};`)
 const grade=GRADE[slug];if(grade)s.vertexShader='varying vec3 vBody;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvBody=position;')
 s.fragmentShader=(grade?'varying vec3 vBody;vec3 bounce=vec3(0.);\n':'')+(tail?'varying float vAlong;':'')+'vec3 neon=vec3(0.);\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
${grade?'{vec3 c=diffuseColor.rgb;'+grade+'diffuseColor.rgb=c;totalEmissiveRadiance+=bounce;}':''}
// Never below zero: pow() of a negative value is invalid, and the halo would spread it over the whole picture.
{vec3 c=max(diffuseColor.rgb,vec3(1e-5));float top=max(c.r,max(c.g,c.b)),pure=smoothstep(.45,.9,(top-min(c.r,min(c.g,c.b)))/max(top,.001))*smoothstep(.05,.4,top);
neon=pow(c/max(top,.001),vec3(1.35))*pure*(.35+.65*top)*mix(${n[1].toFixed(2)},${n[0].toFixed(2)},smoothstep(.02,.2,c.r-c.g))*1.45${tail?`*mix(${n[2].toFixed(2)},1.,smoothstep(.16,.24,vAlong))`:''};}`)
   .replace('#include <opaque_fragment>','#include <opaque_fragment>\n{float on=min(1.,4.*max(neon.r,max(neon.g,neon.b)));gl_FragColor.rgb=max(gl_FragColor.rgb,vec3(0.))+neon;float p=max(gl_FragColor.r,max(gl_FragColor.g,gl_FragColor.b));gl_FragColor.rgb*=mix(1.,1.42*(1.-exp(-p/1.05))/max(p,.001),on);}')
}
// For animals that are drawn one by one.
export function shine(m,slug){if(!NEON[slug]||m.userData.neon)return;m.userData.neon=true;m.customProgramCacheKey=()=>'neon '+slug;m.onBeforeCompile=s=>{withSea(s);neon(s,slug)}}
// An invalid color of a single point counts as black here, so it can never spread over the picture.
// The halo: everything else stays below 1.15, so only these colors pass by their strongest part.
export const lit=bloom=>{const m=bloom.materialHighPassFilter;m.fragmentShader=m.fragmentShader.replace('luminance( texel.xyz )','max(luminance(texel.xyz),.75*max(texel.r,max(texel.g,texel.b)))').replace('vec4 texel = texture2D( tDiffuse, vUv );','vec4 texel = texture2D( tDiffuse, vUv ); texel.rgb = min( max( texel.rgb, vec3( 0. ) ), vec3( 8. ) );');if(!m.fragmentShader.includes('vec3( 8. )')||!m.fragmentShader.includes('.75*max'))throw Error('The halo needs an update for this three.js version')}
