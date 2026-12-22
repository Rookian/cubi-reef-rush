// Work the owner's comments into an existing 3D model and carry the same change into its animation. Local and free.
// Usage from cubi-v2: node tools/revise.cjs [--from <folder>] <slug>...   Reads the active models, or studio.glb and swim.glb from work/trials/<slug>/<folder>. Writes work/trials/<slug>/{studio,swim}-revised.glb
// After installing both, rebuild the optimized model with tools/optimize.cjs.
// A recipe may hold: merge(x,y,z) to give a clear fin part back to the solid body, move(x,y,z,n) -> [x,y,z] for the surface, and paint, gloss and relief for the three textures.
// The animation has the same points in the same order, so it receives the difference and stays in step.
const fs=require('node:fs'),path=require('node:path'),{root}=require('./history.cjs'),{open}=require('./repair-fins.cjs'),{repaint,repack,smooth,clamp,lerp,lum,set}=require('./finish-concept.cjs')
const line=(pts,v)=>{let k=0;while(k<pts.length-2&&v<pts[k+1][0])k++;const [a,b]=[pts[k],pts[k+1]];return a[1]+(b[1]-a[1])*clamp((v-a[0])/(b[0]-a[0]))}
const wave=(x,y,z,f,s=0)=>.5+.5*Math.sin(f*x*1.3+s+1.7*Math.sin(f*z*.9+s*2))*Math.sin(f*z+.8*s+1.4*Math.sin(f*y*1.1+s))
const oval=(p,e,k=1)=>Math.hypot((p.y-e.y)/(e.ry*k),(p.z-e.z)/(e.rz*k))
// A lowered upper lid. Returns how far a point lies above its edge, in eye radii. The edge drops toward the nose.
const above=(e,y,z)=>{const u=(z-e.z)/e.rz;return (y-e.y)/e.ry-(e.lid-e.slope*u-e.bow*u*u)}
// Crisp on the eye, wide and soft beyond its corners.
const upper=(e,p,at=0,w=.012)=>{const r=oval(p,e),far=Math.max(0,r-.96),a=above(e,p.y,p.z)-at;return Math.max(smooth(-w-.15*far,w+1.5*far,a-.55*far),e.brow?smooth(.35,.85,a)*smooth(2.75,2.1,r):0)}
const beside=(e,p)=>p.nx*p.x<-.02,out=(e,p)=>smooth(e.x*.75,e.x*1.35,Math.abs(p.x))
// The lid swells gently out of the eye. A steep step would turn jagged in the optimized model.
function lidMove(e,x,y,z,n){const r=Math.hypot((y-e.y)/e.ry,(z-e.z)/e.rz);if(r>1.3||Math.abs(x)<e.x||n[0]*x<0)return [x,y,z];const w=e.lift*smooth(-.07,.12,above(e,y,z))*smooth(1.12,.86,r);return [x+w*n[0],y+w*n[1],z+w*n[2]]}
// Where skin from beside the eye covers the lid, the old socket ring above it and, if set, the raised brow.
const covered=(e,p)=>{if(beside(e,p))return 0;const r=oval(p,e);return upper(e,p)*smooth(e.reach,Math.min(1.12,e.reach-.3),r)*out(e,p)}
function lidPaint(e,d,q,p,skin){if(beside(e,p))return;const r=oval(p,e),a=above(e,p.y,p.z),w=covered(e,p),on=smooth(1.0,.93,r)
 if(w<1)set(d,q,[16,11,10],.62*smooth(-.26,-.01,a)*(1-w)*smooth(.99,.93,r))
 if(w>0){const c=skin(p);if(c){const edge=smooth(.10,.015,a)*on,fold=Math.exp(-(((a-.34)/.05)**2))*on;set(d,q,c.map(v=>v*(1-.42*edge)*(1-.16*fold)),w)}}}
const EYES={
 'whitetip-reef-shark':{y:-.045,z:.724,ry:.066,rz:.070,x:.08,lid:.52,slope:.40,bow:.10,lift:.0075,reach:1.5,from:-.165},
 'blacktip-reef-shark':{y:-.004,z:.714,ry:.063,rz:.079,x:.08,lid:.44,slope:.46,bow:.10,lift:.0075,reach:2.9,brow:true,from:-.20}}
// Lids are skin, not wet eye: matt, and without the relief of the eye or brow.
const lidGloss=(e,d,q,p)=>{if(beside(e,p))return;const w=upper(e,p,-.10,.06)*smooth(e.reach,1.05,oval(p,e))*out(e,p);d[q+1]=Math.round(d[q+1]+w*(150-d[q+1]));d[q+2]=Math.round(d[q+2]*(1-w))}
const lidMelt=(e,p)=>out(e,p)*upper(e,p,.10,.09)*smooth(e.reach,e.reach-.45,oval(p,e))
const STEM=[[-.64,-.037],[-.69,-.049],[-.74,-.062],[-.80,-.076],[-.88,-.09],[-1,-.1]]
const RECIPES={
 // The third, upright tail lobe is pressed into the tail stem. The two flat flukes stay.
 dolphin:{lobe:p=>p.z>-.66||p.y>.2?0:smooth(-.004,.004,p.y-line(STEM,p.z))*smooth(-.665,-.69,p.z),
  move(x,y,z){if(z>-.66||y>.2)return [x,y,z];const h=y-line(STEM,z);if(h<=0)return [x,y,z];const w=smooth(-.66,-.70,z)
   return [x*(1-.3*w*smooth(.02,.1,h)),y-w*h*.985,z<-.87?z+w*smooth(0,.03,h)*(-.87+.12*(z+.87)-z):z]},
  paint(d,q,p){set(d,q,[58,69,87],this.lobe(p))},relief(d,q,p){set(d,q,[128,128,255],this.lobe(p))},gloss(d,q,p){const w=this.lobe(p);d[q+1]=Math.round(d[q+1]+w*(150-d[q+1]));d[q+2]=Math.round(d[q+2]*(1-w))}},
 // Close the torn rear edge of the belly fin and give it the round outline of the concept.
 anthias:{prepare(m){const n=64,E=this.edge=new Float32Array(n).fill(9);for(let i=0;i<m.P.length;i+=3){const [x,y,z]=m.P.subarray(i,i+3);if(Math.abs(x)>.04||z<-.42||y>-.25||y<-.5)continue;const k=Math.round((y+.5)/.25*(n-1));E[k]=Math.min(E[k],z)}for(let k=1;k<n;k++)if(E[k]>1)E[k]=E[k-1];for(let k=n-2;k>=0;k--)if(E[k]>1)E[k]=E[k+1]},
  move(x,y,z){const under=line([[.1,-.36],[-.03,-.347],[-.276,-.244],[-.4,-.235]],z)-y;if(under<=0||z>-.1||z<-.42||Math.abs(x)>.06)return [x,y,z];const u=clamp((y+.5)/.25*63,0,62.999),k=Math.floor(u),e=this.edge[k]+(u-k)*(this.edge[k+1]-this.edge[k])
   const t=line([[-.25,-.345],[-.30,-.364],[-.35,-.366],[-.40,-.35],[-.44,-.318],[-.465,-.27],[-.48,-.225],[-.492,-.18]],y),s=(t+.1)/(Math.min(e,-.16)+.1);return [x,y,z+smooth(0,.03,under)*((-.1+(z+.1)*s)-z)]},
  // The cut between solid body and clear fin ran straight through this fin and looked like a crack. Make it one piece.
  merge:(x,y,z)=>Math.abs(x)<.05&&y<-.36&&z<-.03&&z>-.42},
 silversides:{fins:true,eye:{y:.005,z:.716,ry:.108,rz:.106},
  belly(d,q,p){if(p.rise>0||oval(p,this.eye)<1.02)return 0;return smooth(-.012,-.04,p.y+.0*p.z)*smooth(34,14,d[q]-d[q+2])*smooth(40,14,d[q+1]-d[q+2])},
  paint(d,q,p){const w=this.belly(d,q,p);if(w<=0)return;const l=clamp(lum(d,q)/208,.62,1.14),t=smooth(-.03,-.23,p.y),s=wave(p.x,p.y,p.z,16);let c=lerp([164,198,226],[240,244,250],t);c=lerp(c,[196,190,226],.28*s*(1-t));c=lerp(c,[168,214,222],.25*(1-s)*(1-t));set(d,q,c.map(v=>v*l**1.35),.9*w)},
  gloss(d,q,p){if(p.rise>0||oval(p,this.eye)<1.02)return;const w=smooth(.03,-.02,p.y);d[q+1]=Math.round(d[q+1]+w*(72-d[q+1]));d[q+2]=Math.round(d[q+2]+w*(64-d[q+2]))}},
 // A thin ridge ran down the tail where the fin starts and caught the light like a crack.
 'clown-surgeonfish':{zone:p=>smooth(-.76,-.66,p.z)*smooth(-.47,-.58,p.z)*smooth(.2,.15,Math.abs(p.y+.02)),
  // The painted scales ended on the same line. Let them fade into plain yellow.
  paint(d,q,p){const w=this.zone(p)*smooth(150,190,d[q])*smooth(110,150,d[q+1])*smooth(90,50,d[q+2]);if(w>0)set(d,q,lerp([244,197,4],[250,206,4],smooth(-.5,-.72,p.z)),w)},
  relief(d,q,p){set(d,q,[128,128,255],.9*this.zone(p))},
  move:(x,y,z)=>[x,y,z],soften(p){const w=smooth(-.72,-.65,p.z)*smooth(-.50,-.58,p.z)*smooth(.17,.13,Math.abs(p.y+.02));return [w,0,900]}},
 // Spots that glow by themselves and a wet shine, so the colors hold in blue underwater light.
 'coral-grouper':{eye:{y:.078,z:.711,ry:.1,rz:.102},
  spot(d,q,p){return oval(p,this.eye)<1.05?0:smooth(1.0,1.5,d[q+2]/Math.max(1,d[q]))*smooth(70,120,d[q+2])},
  // The glow is blue. Take that much blue out of the eyes, so their white stays white.
  paint(d,q,p){if(oval(p,this.eye)<1.05){d[q+2]=Math.round(d[q+2]*.8);return}const w=this.spot(d,q,p);if(w>0)set(d,q,[14,108,255],.8*w);if(w<1){const l=lum(d,q);for(let k=0;k<3;k++)d[q+k]=clamp(Math.round(l+(d[q+k]-l)*(1+.14*(1-w))),0,255)}},
  gloss(d,q,p){if(oval(p,this.eye)<1.05)return;d[q+1]=Math.round(d[q+1]+.8*(74-d[q+1]))},
  material(doc){for(const m of doc.materials){if(m.name==='Eyelids')continue;m.emissiveTexture={index:m.pbrMetallicRoughness.baseColorTexture.index};m.emissiveFactor=[.1,.1,.42];if(m.name==='Closed body')m.extensions={...m.extensions,KHR_materials_clearcoat:{clearcoatFactor:.55,clearcoatRoughnessFactor:.14}}}doc.extensionsUsed=[...new Set([...(doc.extensionsUsed||[]),'KHR_materials_clearcoat'])]}},
 'palette-surgeonfish':{fins:true,eye:{y:.099,z:.637,ry:.158,rz:.128},
  face(d,q,p){if(p.rise>0||oval(p,this.eye)<1.0)return 0;const fin=smooth(.50,.44,p.z)*smooth(-.11,-.17,p.y)*smooth(-.42,-.36,p.y),lips=smooth(.78,.82,p.z)*smooth(.105,.085,Math.abs(p.y+.155))*smooth(8,26,d[q]-d[q+1]);return smooth(.28,.42,p.z)*(1-fin)*(1-lips)*smooth(60,105,Math.max(d[q+2],d[q]*1.2))*smooth(1.0,1.07,oval(p,this.eye))},
  paint(d,q,p){const w=this.face(d,q,p),up=smooth(-.45,.35,p.y),blush=Math.exp(-(((p.z-.62)/.13)**2)-(((p.y+.15)/.085)**2))*smooth(.12,.24,Math.abs(p.x));let c=lerp([24,82,226],[34,96,238],up);c=lerp(c,[146,72,214],.5*blush)
   const edge=smooth(110,150,d[q]*.6+d[q+1]*.4);set(d,q,lerp(c,[16,44,150],.7*edge),.95*w)
   const low=smooth(.80,.86,p.z)*smooth(.028,.010,Math.abs(p.y+.197-.035*(p.x/.11)**2))*smooth(.125,.08,Math.abs(p.x));set(d,q,[136,80,214],.85*low)},
  relief(d,q,p){if(p.rise>0||p.z<.44||oval(p,this.eye)<1.05)return;set(d,q,[128,128,255],.8*smooth(.44,.5,p.z))},
  gloss(d,q,p){if(p.rise>0||p.z<.40||oval(p,this.eye)<1.05)return;const w=smooth(.40,.48,p.z);d[q+1]=Math.round(d[q+1]+w*(112-d[q+1]));d[q+2]=Math.round(d[q+2]*(1-w))}},
 'bigfin-reef-squid':{fins:true,
  paint(d,q,p){const eye=Math.hypot((p.y-.065)/.075,(p.z-.222)/.08)<1&&Math.abs(p.x)>.07;if(eye)return;const s1=wave(p.x,p.y,p.z,9),s2=wave(p.x,p.y,p.z,13,2),s3=wave(p.x,p.y,p.z,19,4),l=lum(d,q)
   const pink=[255,128,196],blue=[96,176,255],violet=[164,92,255],gold=[255,214,92];
   if(p.rise>0){const c=lerp(lerp(blue,pink,s1),lerp(violet,gold,s3),s2*.8);set(d,q,c,.85);return}
   const arms=smooth(.26,.36,p.z),mantle=smooth(.1,.02,p.z),spot=smooth(150,105,l)*(1-arms)
   let c=lerp(lerp(gold,pink,s1),lerp(blue,violet,s3),smooth(.25,.75,s2));c=lerp(c,lerp(lerp([255,120,180],[255,190,110],s1),[176,120,250],s2*.55),arms*.85);c=lerp(c,[96,226,206],(1-arms)*(1-mantle)*.55)
   set(d,q,c.map(v=>v*clamp(.5+l/380,.7,1.12)),(.8-.06*arms)*(1-spot))
   const f=Math.sin(p.x*210+p.y*150)*Math.sin(p.z*190+p.y*130+1.3);set(d,q,p.x*p.x*900%1>.5?[122,40,156]:[156,62,30],.8*smooth(.55,.68,f)*arms*smooth(-.7,-.2,p.ny));if(Math.sin(p.x*911+p.y*577)*Math.sin(p.z*823+p.y*391)>.88)set(d,q,[255,246,255],.6*(1-spot))},
  material(doc){for(const m of doc.materials){m.extensions={...m.extensions,KHR_materials_iridescence:{iridescenceFactor:1,iridescenceIor:1.6,iridescenceThicknessMinimum:180,iridescenceThicknessMaximum:420},KHR_materials_clearcoat:{clearcoatFactor:.7,clearcoatRoughnessFactor:.12}}}doc.extensionsUsed=[...new Set([...(doc.extensionsUsed||[]),'KHR_materials_iridescence','KHR_materials_clearcoat'])]}},
 'whitetip-reef-shark':{eye:EYES['whitetip-reef-shark'],soften(p){const w=lidMelt(this.eye,p);return [w,w,420]},
  // Mouth nearly shut and straight instead of a smile. The change fades out toward the chin.
  move(x,y,z,n){[x,y,z]=lidMove(this.eye,x,y,z,n);const a=Math.abs(x),near=smooth(.68,.77,z)*smooth(-.07,-.12,y)*smooth(-.29,-.19,y);return near?[x,y+near*(-.022*Math.min(1,(a/.115)**2)*smooth(.24,.13,a)+.024*smooth(-.145,-.17,y)*smooth(.11,.03,a)),z]:[x,y,z]},
  paint(d,q,p){const u=(p.z-.728)/.012,v=(p.y+.047)/.034,r=Math.hypot(p.z-.728,p.y+.047);if(Math.abs(p.x)>.08&&p.nx*p.x>0&&r<.043)set(d,q,lerp([206,132,34],[120,66,14],smooth(.022,.0,r)),smooth(.043,.037,r)*smooth(.9,1.15,Math.hypot(u,v))*smooth(120,60,d[q]));
   // Orange left in the front corner of the socket.
   if(Math.abs(p.x)>.08)set(d,q,[44,40,43],smooth(.046,.050,r)*smooth(.085,.075,r)*smooth(12,28,d[q]-d[q+2])*smooth(150,115,lum(d,q)));
   lidPaint(this.eye,d,q,p,this.skin);if(p.z>.7&&d[q]-d[q+2]>60&&oval(p,this.eye)>1.1)set(d,q,[84,34,38],.85)},
  gloss(d,q,p){lidGloss(this.eye,d,q,p)},relief(d,q,p){set(d,q,[128,128,255],covered(this.eye,p))}},
 'blacktip-reef-shark':{eye:EYES['blacktip-reef-shark'],
  soften(p){const w=lidMelt(this.eye,p);return [w,w,420]},
  move(x,y,z,n){[x,y,z]=lidMove(this.eye,x,y,z,n);const a=Math.abs(x),near=smooth(.66,.75,z)*smooth(-.05,-.095,y)*smooth(-.34,-.2,y);return [x,y-near*.056*Math.min(1,(a/.148)**2)*smooth(.27,.16,a),z]},
  paint(d,q,p){lidPaint(this.eye,d,q,p,this.skin)},
  gloss(d,q,p){lidGloss(this.eye,d,q,p)},relief(d,q,p){set(d,q,[128,128,255],covered(this.eye,p))}}
}
const bounds=(a,T)=>{a.min=[1e9,1e9,1e9];a.max=[-1e9,-1e9,-1e9];for(let i=0;i<T.length;i++){a.min[i%3]=Math.min(a.min[i%3],T[i]);a.max[i%3]=Math.max(a.max[i%3],T[i])}}
function vertexNormals(P,I,weld){const N=new Float32Array(P.length);for(let i=0;i<I.length;i+=3){const a=3*weld[I[i]],b=3*weld[I[i+1]],c=3*weld[I[i+2]],u=[P[b]-P[a],P[b+1]-P[a+1],P[b+2]-P[a+2]],v=[P[c]-P[a],P[c+1]-P[a+1],P[c+2]-P[a+2]],w=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];for(const j of [a,b,c])for(let k=0;k<3;k++)N[j+k]+=w[k]}
 for(let i=0;i<weld.length;i++){const j=3*weld[i],l=Math.hypot(N[j],N[j+1],N[j+2])||1;if(weld[i]===i)for(let k=0;k<3;k++)N[j+k]/=l;else for(let k=0;k<3;k++)N[3*i+k]=N[j+k]}return N}
function pack(model,edits,images){const swap=new Map();for(const [i,T] of edits)swap.set(model.doc.accessors[i].bufferView,Buffer.from(T.buffer,T.byteOffset,T.byteLength));for(const [k,b] of images)swap.set(model.doc.images[k].bufferView,b);return repack({doc:model.doc,bin:model.bin,head:model.bytes.subarray(0,20)},swap)}
// Hand every clear piece that holds a chosen point back to the solid part, with its shape, normals and skin weights.
function merge(model,P,weld,pick){
 const [body,web]=model.doc.meshes.map(q=>q.primitives[0]),I=model.read(web.indices),up=Int32Array.from(weld,(_,i)=>i),find=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i}
 for(let i=0;i<I.length;i+=3)for(let k=1;k<3;k++)up[find(weld[I[i+k]])]=find(weld[I[i]])
 const chosen=new Set();for(const i of I)if(pick(P[3*i],P[3*i+1],P[3*i+2]))chosen.add(find(weld[i]))
 const points=new Set(),keep=[];for(let i=0;i<I.length;i+=3)if(chosen.has(find(weld[I[i]])))for(let k=0;k<3;k++)points.add(weld[I[i+k]]);else keep.push(I[i],I[i+1],I[i+2])
 if(!chosen.size||!keep.length)throw Error('Nothing to join');const taken=I.length-keep.length;I.set(keep);model.doc.accessors[web.indices].count=keep.length
 for(const name of ['POSITION','NORMAL','JOINTS_0','WEIGHTS_0']){const a=body.attributes[name],b=web.attributes[name];if(a==null||a===b)continue;const A=model.read(a),B=name==='POSITION'?P:model.read(b),w=A.length/weld.length;for(let i=0;i<weld.length;i++)if(points.has(weld[i]))for(let k=0;k<w;k++)A[w*i+k]=B[w*i+k]}
 console.log('joined',chosen.size,'part(s),',taken/3,'triangles');return {P:P.slice()}
}
async function revise(slug,from){
 const {MeshoptSimplifier:M}=await import('meshoptimizer');await M.ready
 const R=RECIPES[slug];if(!R)throw Error('No recipe');const dir=from?path.join(root,'work/trials',slug,from):path.join(root,'assets/characters',slug),m=open(fs.readFileSync(path.join(dir,'studio.glb'))),prims=m.doc.meshes.map(q=>q.primitives[0]),skin=prims[0].attributes
 const P=m.read(0).slice(),I=m.read(prims[0].indices),weld=M.generatePositionRemap(P,3),N0=vertexNormals(P,I,weld),view={doc:m.doc,bin:m.bin,P,N:N0,U:m.read(skin.TEXCOORD_0),I}
 if(R.fins&&prims[1]){view.rise=new Float32Array(weld.length);for(const i of m.read(prims[1].indices))view.rise[i]=1}
 R.prepare?.(view)
 const joined=R.merge?merge(m,P,weld,R.merge):null
 const images=new Map(),source=t=>m.doc.textures[t.index].source,mat=m.doc.materials[prims[0].material],maps={paint:source(mat.pbrMetallicRoughness.baseColorTexture),gloss:source(mat.pbrMetallicRoughness.metallicRoughnessTexture),relief:source(mat.normalTexture)}
 if(R.eye?.from){ // Side picture of the skin behind the eye, one per side, laid over the lid.
   const e=R.eye,n=1000,half=.26,pic=[0,1].map(()=>new Float32Array(n*n*4)),at=(y,z)=>{const a=Math.floor((y-e.y+half)/(2*half)*n),b=Math.floor((z-e.z-e.from+half)/(2*half)*n);return a<0||b<0||a>=n||b>=n?-1:a*n+b}
   repaint(view,null,(d,q,p)=>{if(p.nx*p.x<=0||oval(p,e)<1.3)return;const o=4*at(p.y,p.z);if(o<0)return;const c=pic[p.x>0?0:1];for(let k=0;k<3;k++)c[o+k]+=d[q+k];c[o+3]++},maps.paint)
   // Even skin tone: average over a wide patch, so no pattern is copied along.
   const m2=52,size=n/m2,soft=pic.map(c=>{const t=new Float32Array(m2*m2*4),o=new Float32Array(m2*m2*3);for(let a=0;a<n;a++)for(let b=0;b<n;b++){const i=4*(a*n+b),j=4*(Math.floor(a/size)*m2+Math.floor(b/size));for(let k=0;k<4;k++)t[j+k]+=c[i+k]}
     for(let a=0;a<m2;a++)for(let b=0;b<m2;b++)for(let r=3;r<m2;r++){const v=[0,0,0,0];for(let u=-r;u<=r;u++)for(let w=-r;w<=r;w++){const A=a+u,B=b+w;if(A<0||B<0||A>=m2||B>=m2)continue;const g=t[4*(A*m2+B)+3]?Math.exp(-(u*u+w*w)/6)/t[4*(A*m2+B)+3]:0;for(let k=0;k<4;k++)v[k]+=g*t[4*(A*m2+B)+k]}if(v[3]>.5){for(let k=0;k<3;k++)o[3*(a*m2+b)+k]=v[k]/v[3];break}}return o})
   R.skin=p=>{const o=soft[p.x>0?0:1],f=v=>clamp((v+half)/(2*half)*m2-.5,0,m2-1.001),a=f((p.y-e.y)*.55+.012),b=f(p.z-e.z),i=Math.floor(a),j=Math.floor(b),u=a-i,w=b-j,g=.985+.03*Math.sin(p.y*1300+2*Math.sin(p.z*410))*Math.sin(p.z*1150+2*Math.sin(p.y*370));return [0,1,2].map(k=>g*((1-u)*((1-w)*o[3*(i*m2+j)+k]+w*o[3*(i*m2+j+1)+k])+u*((1-w)*o[3*((i+1)*m2+j)+k]+w*o[3*((i+1)*m2+j+1)+k])))}}
 for(const k of ['paint','gloss','relief'])if(R[k])images.set(maps[k],repaint(view,null,(d,q,p)=>R[k](d,q,p),maps[k])[1])
 const edits=new Map(),change=new Map()
 if(R.move){
   const shift=T=>{const out=T.slice(),n=[0,0,0];for(let i=0;i<T.length;i+=3){for(let k=0;k<3;k++)n[k]=N0[i+k];const v=R.move(T[i],T[i+1],T[i+2],n);out[i]=v[0];out[i+1]=v[1];out[i+2]=v[2]}return out}
   const fresh=shift(P)
   if(R.soften){const A=new Float32Array(weld.length),B=new Float32Array(weld.length),near=new Map();let rounds=80;for(let i=0;i<weld.length;i++){const v=R.soften({x:P[3*i],y:P[3*i+1],z:P[3*i+2]});A[i]=v[0];B[i]=v[1];rounds=v[2]||rounds}
     const link=(a,b)=>{if(A[a]+B[a]>0){if(!near.has(a))near.set(a,new Set());near.get(a).add(b)}};for(let i=0;i<I.length;i+=3)for(let k=0;k<3;k++){const a=weld[I[i+k]],b=weld[I[i+(k+1)%3]];link(a,b);link(b,a)}
     for(let s=0;s<rounds;s++){const next=[];for(const [a,l] of near){const v=[0,0,0];for(const b of l)for(let k=0;k<3;k++)v[k]+=fresh[3*b+k];next.push([a,v.map((t,k)=>fresh[3*a+k]+(k?B[a]:Math.max(A[a],B[a]))*.7*(t/l.size-fresh[3*a+k]))])}for(const [a,v] of next)for(let k=0;k<3;k++)fresh[3*a+k]=v[k]}
     for(let i=0;i<weld.length;i++)if(near.has(weld[i]))for(let k=0;k<3;k++)fresh[3*i+k]=fresh[3*weld[i]+k]}
   const normals=vertexNormals(fresh,I,weld),moved=new Uint8Array(weld.length);for(let i=0;i<I.length;i+=3)if([0,1,2].some(k=>{const j=3*I[i+k];return Math.abs(fresh[j]-P[j])+Math.abs(fresh[j+1]-P[j+1])+Math.abs(fresh[j+2]-P[j+2])>1e-6}))for(let k=0;k<3;k++)moved[weld[I[i+k]]]=1
   const list=new Set([0,...prims.map(q=>q.attributes.POSITION)]);for(const a of list){const old=m.read(a),now=a===0?fresh:shift(old);if(a!==0)for(let i=0;i<old.length;i+=3)if(Math.abs(old[i]-P[i])+Math.abs(old[i+1]-P[i+1])+Math.abs(old[i+2]-P[i+2])<1e-6)for(let k=0;k<3;k++)now[i+k]=fresh[i+k];change.set(a,old.map((v,i)=>now[i]-v));edits.set(a,now)}
   for(const a of new Set(prims.map(q=>q.attributes.NORMAL))){const T=m.read(a).slice();for(let i=0;i<weld.length;i++)if(moved[weld[i]])for(let k=0;k<3;k++)T[3*i+k]=normals[3*i+k];edits.set(a,T)}
   console.log(slug,'moved points',moved.reduce((s,v)=>s+v,0))
 }
 const apply=(model,isSwim)=>{if(isSwim&&joined)merge(model,joined.P,weld,R.merge);const q=model.doc.meshes.map(x=>x.primitives[0]),E=new Map();if(isSwim){prims.forEach((o,i)=>{const at=q[i].attributes;if(edits.has(o.attributes.NORMAL))E.set(at.NORMAL,edits.get(o.attributes.NORMAL));const c=change.get(o.attributes.POSITION);if(c)E.set(at.POSITION,model.read(at.POSITION).map((v,k)=>v+c[k]))});if(edits.has(0))E.set(0,edits.get(0))}else for(const e of edits)E.set(...e)
   for(const [i,T] of E)if(model.doc.accessors[i].min)bounds(model.doc.accessors[i],T);R.material?.(model.doc);return pack(model,E,images)}
 const to=path.join(root,'work/trials',slug);fs.mkdirSync(to,{recursive:true});const swim=path.join(dir,'swim.glb')
 if(fs.existsSync(swim))fs.writeFileSync(path.join(to,'swim-revised.glb'),apply(open(fs.readFileSync(swim)),true))
 fs.writeFileSync(path.join(to,'studio-revised.glb'),apply(m,false))
 const check=require('../.agents/skills/reef-character-3d/scripts/check-body.cjs'),L=require('./lineage.cjs');for(const s of ['studio','swim']){const f=path.join(to,s+'-revised.glb');if(s==='swim'&&!fs.existsSync(swim))continue;const r=check(fs.readFileSync(f),0);console.log(slug,s,r.open||r.nonManifold||r.winding||r.collapsed||r.seamWeights?'BODY PROBLEM '+JSON.stringify(r):'body ok',s==='swim'?(L.staleAnimation(fs.readFileSync(f),fs.readFileSync(path.join(to,'studio-revised.glb')))?'NOT IN STEP':'in step'):'')}
}
if(require.main===module)(async()=>{const argv=process.argv.slice(2),at=argv.indexOf('--from'),from=at<0?null:argv.splice(at,2)[1];for(const s of argv)try{await revise(s,from)}catch(e){console.log(s,'FAILED',e.stack.slice(0,400));process.exitCode=1}})()
// Points along a lid edge, which the optimizer leaves at full detail.
const lidEdge=slug=>{const e=EYES[slug];return e&&((x,y,z)=>Math.abs(x)>e.x&&Math.hypot((y-e.y)/e.ry,(z-e.z)/e.rz)<1.12&&above(e,y,z)>-.15&&above(e,y,z)<.55)}
// Height of that edge at a place along the eye.
const lidLine=slug=>{const e=EYES[slug];return z=>{const a=above(e,0,z),b=above(e,1,z);return -a/(b-a)}}
module.exports={revise,lidEdge,lidLine}
