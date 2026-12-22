// Correct colors, markings and see-through ends against the approved concept. Local and free.
// Usage from cubi-v2: node tools/finish-concept.cjs [--in work/trials/<slug>/<file>.glb] <slug>...
// Reads work/meshy/<slug>/1/{painted,colored}.glb (one closed skin) or, for recipes marked installed, the studio model. Writes work/trials/<slug>/studio-finish.glb.
// Branch and tentacle ends are found on the surface itself: walk from the base, every peak of that distance is an end.
const fs=require('node:fs'),path=require('node:path'),{jpegjs,PNG}=require('../node_modules/playwright-core/lib/utilsBundle.js')
const {root}=require('./history.cjs'),{split,FINS}=require('./split-membranes.cjs'),{verify}=require('./repair-fins.cjs')
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),smooth=(a,b,x)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u)},lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
const lum=(d,q)=>.3*d[q]+.59*d[q+1]+.11*d[q+2],set=(d,q,c,w)=>{for(let k=0;k<3;k++)d[q+k]=Math.round(clamp(d[q+k]+w*(c[k]-d[q+k]),0,255))}
// New pigment, old fine detail: ref is the usual brightness of the old pigment.
const tone=(d,q,c,w,ref,lo=.72,hi=1.16)=>{if(w>0){const l=clamp(lum(d,q)/ref,lo,hi);set(d,q,c.map(v=>v*l),w)}}
const warm=(d,q,a=85,b=120)=>smooth(a,b,d[q]-d[q+2]),dark=(d,q,a=95,b=60)=>smooth(a,b,Math.max(d[q],d[q+1]))
const disc=(x,z,n)=>.5+.5*Math.sin(n*Math.atan2(z,x))
// Snake eel: ring centers from the concept's top view (picture columns, nose 95, tail tip 1195).
const RINGS=[250,316,378,436,490,541,588,634,680,725,767,809,849,889,926,961,995,1027,1058,1087,1114,1138,1158,1175,1190].map(v=>.95-(v-95)*.001745)
// Corners of the solid part that lie inside under a clear fin. They share the fin's paint.
function hidden(m){const a=m.doc.accessors[m.doc.meshes[1].primitives[0].attributes.POSITION],v=m.doc.bufferViews[a.bufferView],o=(v.byteOffset||0)+(a.byteOffset||0),W=new Float32Array(Uint8Array.from(m.bin.subarray(o,o+a.count*12)).buffer),n=m.P.length/3;if(a.count!==n)throw Error('Parts do not match');return Float32Array.from({length:n},(_,i)=>Math.hypot(W[3*i]-m.P[3*i],W[3*i+1]-m.P[3*i+1],W[3*i+2]-m.P[3*i+2])>1e-5?1:0)}
// Center line of the body in the side plane, from its widest points. The side fins are bridged.
function spine(m){
 const {P}=m,C=[];for(let k=0;k<=68;k++){const z=-.95+.025*k;if(z>.44&&z<.69)continue;let w=0;const near=[];for(let i=0;i<P.length;i+=3)if(Math.abs(P[i+2]-z)<.008){near.push(i);w=Math.max(w,Math.abs(P[i]))}const y=near.filter(i=>Math.abs(P[i])>.9*w).map(i=>P[i+1]).sort((a,b)=>a-b);if(!y.length)continue;const c=(y[0]+y[y.length-1])/2;C.push([z,c,w])}
 const raw=z=>{let k=0;while(k<C.length-2&&C[k+1][0]<z)k++;const [a,b]=[C[k],C[k+1]],t=clamp((z-a[0])/(b[0]-a[0]));return [a[1]+t*(b[1]-a[1]),a[2]+t*(b[2]-a[2])]}
 const soft=z=>{let y=0,w=0;for(let j=-3;j<4;j++){const r=raw(z+j*.015);y+=r[0]/7;w+=r[1]/7}return [y,w]}
 // Height above and below the line, read beside the thin back and belly fins.
 const H=[];for(let k=0;k<=76;k++){const z=-.95+.025*k,[y,w]=soft(z),h=[[],[]];for(let i=0;i<P.length;i+=3){const x=Math.abs(P[i])/w;if(Math.abs(P[i+2]-z)<.012&&x>.4&&x<.65&&m.rise[i/3]===0)h[P[i+1]>y?0:1].push(Math.abs(P[i+1]-y)/Math.sqrt(1-x*x))}H.push(h.map(v=>v.sort((a,b)=>a-b)[Math.floor(v.length*.8)]??w))}
 return z=>{const u=clamp((z+.95)/.025,0,75.999),k=Math.floor(u),t=u-k;return [...soft(z),H[k][0]+t*(H[k+1][0]-H[k][0]),H[k][1]+t*(H[k+1][1]-H[k][1])]}
}
const RECIPES={
 'banded-snake-eel':{installed:true,prepare(m){m.rise=hidden(m);const at=spine(m);this.line=Array.from({length:401},(_,k)=>at(-1+k*.005))},
  at(z){const u=clamp((z+1)/.005,0,399.999),k=Math.floor(u),t=u-k,[a,b]=[this.line[k],this.line[k+1]];return [a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),(b[0]-a[0])/.005,a[2]+t*(b[2]-a[2]),a[3]+t*(b[3]-a[3])]},
  paint(d,q,p){
   // Rings stand square to the curve, so look up the nearest point of the center line.
   if(p.rise>0)return
   let z=p.z;for(let k=0;k<5;k++){const [y,,s]=this.at(z);z+=.8*((p.z-z)+(p.y-y)*s)/(1+s*s)}const end=.75+.022*smooth(.06,.09,p.y-this.at(z)[0]);if(z>end)return
   const [y,w,,up,down]=this.at(z),e2=Math.hypot(p.y-y,p.z-z)/(p.y>y?up:down),x=Math.abs(p.x)/w,far=Math.hypot(x,e2),fin=Math.max(smooth(1.16,1.24,far),smooth(.3,.24,x)*smooth(1.0,1.03,e2)*(z<.585?1:0));if(fin>=1)return
   const a=Math.atan2(p.x,p.y-y),v=z+w*(.022*Math.sin(3*a+z*40)+.012*Math.sin(7*a+z*90));let black=0;for(let k=0;k<RINGS.length;k++){const gap=(RINGS[Math.max(0,k-1)]-RINGS[Math.min(RINGS.length-1,k+1)])/(k&&k<RINGS.length-1?2:1),h=.25*gap,e=.0016;black=Math.max(black,smooth(h+e,h-e,Math.abs(v-RINGS[k])))}
   const scale=1+.05*Math.sin(z*900)*Math.sin(a*70*w/.1);set(d,q,lerp([247,235,217],[24,28,36],black).map(c=>c*scale),(1-fin)*smooth(end,end-.012,z))}},
 'staghorn-coral':{glow:.2,gloss:.55,ends:{rise:.05},paint:(d,q,p)=>{
   const y=warm(d,q,112,145),b=smooth(-10,-40,d[q]-d[q+2]);tone(d,q,[255,172,8],y,168,.82);tone(d,q,[12,60,108],b,45,.6,1.5)
   set(d,q,[255,253,248],smooth(.105,.055,p.t))}},
 // Golden Acropora sheet of 22 December 2026: gold fingers, cream rim and lower branches, blue depth, stone foot.
 // m.soft carries how deep a point lies between its neighbours, seen from above (x) and from below (y).
 'table-coral':{glow:.2,gloss:.36,prepare(m){const P=m.P,R=this.edge=new Float32Array(72),n=80,cell=(x,z)=>Math.floor((z+1)*n/2)*n+Math.floor((x+1)*n/2),top=new Float32Array(n*n).fill(-9),low=new Float32Array(n*n).fill(9)
   for(let i=0;i<P.length;i+=3){const k=Math.floor((Math.atan2(P[i+2],P[i])/(2*Math.PI)+.5)*72)%72,c=cell(P[i],P[i+2]);R[k]=Math.max(R[k],Math.hypot(P[i],P[i+2]));if(P[i+1]<-.2)continue;top[c]=Math.max(top[c],P[i+1]);low[c]=Math.min(low[c],P[i+1])}
   m.soft=new Float32Array(P.length);for(let i=0;i<P.length;i+=3){let t=0,l=0,w=0;const c=cell(P[i],P[i+2]);for(let v=-1;v<2;v++)for(let u=-1;u<2;u++){const q=c+v*n+u;if(top[q]>-9){t+=top[q];l+=low[q];w++}}const near=smooth(.2,.34,Math.hypot(P[i],P[i+2]));m.soft[i]=w?t/w-P[i+1]:0;m.soft[i+1]=w?(P[i+1]-l/w)*near:0}},paint(d,q,p){
   const r=Math.hypot(p.x,p.z),u=((Math.atan2(p.z,p.x)/(2*Math.PI)+.5)*72+71.5)%72,k=Math.floor(u),out=r/lerp([this.edge[k]],[this.edge[(k+1)%72]],u-k)[0]
   const l0=lum(d,q),pale=smooth(165,115,d[q]-d[q+2])*smooth(135,180,l0),deep=smooth(80,50,l0),stone=smooth(-.235,-.285,p.y),below=smooth(.25,-.3,p.ny),live=(1-stone)*(1-deep)
   const down=smooth(-.01,.075,p.sx),up=Math.max(smooth(.008,.055,p.sy),.45*smooth(.45,.85,out)*smooth(1.02,.9,out),.8*smooth(-.75,-.1,p.ny)*smooth(.3,.5,out)),gold=lerp([255,168,14],[200,82,0],down),limb=lerp([255,218,146],[222,116,4],up)
   const rim=Math.max(pale*lerp([.7],[.95],smooth(.24,.32,p.y))[0],smooth(.89,.97,out)*smooth(.09,.02,p.sx))
   tone(d,q,lerp(gold,limb,below),live*.95,176,.55,1.16);tone(d,q,[255,230,172],live*rim*.9,200,.66,1.05)
   tone(d,q,[168,66,0],(1-stone)*deep*(1-below)*.9,60,.6,1.4);tone(d,q,[22,34,84],(1-stone)*Math.max(deep*below,.75*below*smooth(.16,.3,p.sy)*smooth(.75,.55,out))*smooth(.2,.1,p.y)*.92,60,.5,1.4)
   tone(d,q,[186,146,98],stone*.9,150,.3,1.35);set(d,q,[196,112,34],stone*.5*smooth(.55,.9,Math.sin(p.x*31+2*Math.sin(p.z*23))*Math.sin(p.z*37+p.y*41)))}},
 // Whale shark: the open mouth is dark and turns pink toward the lower lip. Run on a candidate with --in.
 'whale-shark':{prepare(m){const lo=this.lo=new Float32Array(41).fill(9),hi=this.hi=new Float32Array(41).fill(-9);this.pink=(d,q,p)=>p.z>.62&&p.y<.02&&p.y>-.16&&Math.abs(p.x)<.36?smooth(5,12,d[q]-d[q+1])*smooth(205,175,lum(d,q))*smooth(-12,2,d[q]-d[q+2])*smooth(60,40,d[q]-d[q+2])*smooth(.345,.3,Math.abs(p.x)):0;repaint(m,null,(d,q,p)=>{if(this.pink(d,q,p)>.6&&p.nz>.15){const k=Math.round((p.x+.4)*50);lo[k]=Math.min(lo[k],p.y);hi[k]=Math.max(hi[k],p.y)}})},paint(d,q,p){
   const w=this.pink(d,q,p);if(w<=0)return;const u=clamp((p.x+.4)*50,0,39.99),k=Math.floor(u),t=u-k,l=this.lo[k]+t*(this.lo[k+1]-this.lo[k]),h=this.hi[k]+t*(this.hi[k+1]-this.hi[k]),v=h-l>.004&&h-l<.2?clamp((p.y-l)/(h-l)):.6
   set(d,q,lerp([176,120,122],[34,20,24],smooth(.08,.7,v)),w*.92)}},
 'orange-cup-coral':{glow:.22,gloss:.4,ends:{rise:.04,keep:(x,y,z)=>Math.hypot(x,z)>.35},clear:{from:.09,to:.27,alpha:.3,share:1.9,least:.45,core:[255,176,40]},paint:(d,q,p)=>{
   const w=warm(d,q,130,165),t=p.t/clamp(p.len*1.9/.27,.45,1);tone(d,q,[252,104,8],w,135,.78,1.2)
   const arm=smooth(.34,.27,t);set(d,q,lerp([255,184,20],[252,122,10],smooth(.24,.36,t)),arm);set(d,q,[255,240,232],smooth(.25,.12,t));if(p.ny<-.6&&p.y<p.lo[1]+.03)set(d,q,lerp([250,216,166],[214,160,104],smooth(.75,.95,disc(p.x,p.z,26))),1)}},
 'fire-coral':{glow:.2,gloss:.42,ends:{rise:.02},clear:{from:.025,to:.085,alpha:.3,minimum:60},paint:(d,q,p)=>{
   const h=(p.y-p.lo[1])/(p.hi[1]-p.lo[1]),dot=smooth(20,-15,d[q]-d[q+2]),up=smooth(.045,.09,h)
   const body=lerp([250,168,14],[240,74,10],smooth(.16,.42,p.t)),l=clamp(lum(d,q)/150,.8,1.08);set(d,q,body.map(v=>v*l),up*(1-dot)*.92);tone(d,q,[24,44,92],dot,45,.6,1.4)
   set(d,q,[255,214,96],smooth(.12,.07,p.t)*(1-dot));set(d,q,[255,244,224],smooth(.08,.035,p.t))}},
 'toadstool-leather-coral':{glow:.18,gloss:.5,ends:{rise:.02},paint:(d,q,p)=>{
   const w=warm(d,q,136,162),k=dark(d,q)*smooth(80,50,d[q]-d[q+2]);tone(d,q,[255,166,14],w,180,.8);tone(d,q,[248,210,154],(1-w)*smooth(150,190,d[q]),176,.75,1.1);tone(d,q,[40,50,86],k*smooth(-.4,.1,p.ny),58,.7,1.4)
   set(d,q,[255,226,206],smooth(.022,.008,p.t)*smooth(.1,.2,p.y-p.lo[1]))
   if(p.y<p.lo[1]+.012&&p.ny<-.5)set(d,q,lerp([232,204,156],[206,170,116],disc(p.x,p.z,40)),1)}},
 'pulsing-xenia':{footrise:.16,glow:.24,gloss:.5,ends:{rise:.05},clear:{from:.03,to:.15,alpha:.36,minimum:200},paint:(d,q,p)=>{
   const h=p.y-p.lo[1],rug=smooth(.5,.38,p.g),blue=dark(d,q,110,70),y=warm(d,q,102,124)
   if(rug>0){tone(d,q,[250,172,14],rug*y,185);tone(d,q,[24,52,108],rug*blue*(1-y),45,.7,1.6);if(p.ny<-.6&&p.y<p.lo[1]+.09)set(d,q,lerp([238,204,150],[206,164,108],.6*disc(p.x,p.z,50)),smooth(.74,.66,p.foot(p.x,p.z)))}
   set(d,q,lerp([255,248,242],[255,186,22],smooth(.06,.2,p.t)).map(v=>v*clamp(lum(d,q)/205,.9,1.05)*(1-.1*(1-smooth(.1,.22,p.t))*(.5+.5*Math.sin(p.t*420)))),1-rug)}},
 'bubble-tip-anemone':{glow:.22,gloss:.22,ends:{rise:.06},clear:{from:.09,to:.16,alpha:.34,fade:.05,core:[255,172,10]},paint:(d,q,p)=>{
   const h=p.y-p.lo[1],w=Math.max(warm(d,q,158,178),smooth(.42,.36,p.t))*smooth(.1,.16,h);tone(d,q,lerp([255,182,16],[246,110,8],smooth(.34,.62,p.t)),w,172,.86,1.1)
   tone(d,q,[24,34,92],dark(d,q,105,70)*smooth(60,20,d[q]-d[q+2]),42,.7,1.8);set(d,q,[248,226,224],smooth(.145,.095,p.t))
   const r=Math.hypot(p.x,p.z);if(p.y<p.lo[1]+.02&&p.ny<-.5)set(d,q,lerp(lerp([240,150,52],[232,196,200],smooth(.02,.3,r)),[250,236,226],.45*disc(p.x,p.z,44)),1)}},
 // Cream shell with brown bands along its rows of scales, pearl rim, vivid mantle. Undoes the shaping of tools/clam-half.cjs to find the rows.
 'giant-clam':{glow:.1,gloss:.5,paint:(d,q,p)=>{
   const Y=(p.y-p.lo[1])/1.1301+(-0.0059),Z=p.z/1.1301;let f=.5,x=0;for(let i=0;i<5;i++){x=Math.min(1,Math.abs(Z)/(.72+.28*Math.min(1.1,Math.sqrt(f))));const r=.24*(x/.95)**2;f=clamp((Y-r)/(.74-r),0,1.2)}
   const blue=smooth(6,40,Math.max(d[q+2],d[q+1])-d[q])*(f<.12?0:1),lime=d[q+1]>d[q+2]*1.35&&d[q+1]>d[q]*1.02&&f>.2?1:0,shell=(1-blue)*(1-lime),l=lum(d,q)
   if(blue>0||lime){const m=(d[q]+d[q+1]+d[q+2])/3;for(let k=0;k<3;k++)d[q+k]=Math.round(clamp(m+(d[q+k]-m)*1.18+(lime?8:0),0,255));return}
   // Brown spots of the mantle stay as they are, and so do the borders of the texture patches inside it.
   if(Math.abs(p.x)<.24&&f>.24)return
   if(l<75&&d[q]<130&&f>.3)return
   const low=1-smooth(.62,.74,f),row=f*5+.12*Math.sin(Z*17)+.06*Math.sin(Z*41+2),t=row-Math.floor(row),band=smooth(.38,.55,t)*smooth(.98,.86,t)*low*smooth(.03,.1,f)*(.75+.25*Math.sin(Z*29+Math.floor(row)*2))
   set(d,q,lerp([242,222,186],[250,240,236],1-low).map(v=>v*clamp(.62+l/480,.72,1.06)),shell*(f<.1?1:.78))
   set(d,q,[86,44,16].map(v=>v*clamp(.6+l/330,.7,1.25)),shell*band*.93);set(d,q,[150,140,84],shell*low*(1-band)*.28*smooth(.35,.05,f))}},
 // Golden plumes with red centers and spots, a chalk tube and one pair of red horns at its front right.
 'christmas-tree-worm':{glow:.12,gloss:.35,paint:(d,q,p)=>{
   const r=Math.hypot(p.x+.01,p.z+.07),horn=p.x>.0&&p.z>.0&&d[q+1]<d[q]*.6,tube=smooth(.19,.165,r)*smooth(-.485,-.505,p.y)*(horn?0:1)
   const w=warm(d,q,70,120)*(1-tube);tone(d,q,lerp([240,142,8],[255,186,18],smooth(.12,.5,Math.hypot(Math.abs(p.x)-.5,p.z))),w*(1-.75*smooth(196,226,lum(d,q)))*(d[q+1]>d[q]*.55?1:0),188,.66,1.14)
   if(d[q+1]<d[q]*.52&&!tube)tone(d,q,[222,58,20],.75,95,.6,1.3)
   if(tube)set(d,q,[228,208,172].map(v=>v*clamp(.9+(lum(d,q)-150)/500,.8,1.06)),tube)}},
 // Golden feathers, six of them orange, others banded in ink and cream. Both halves of the crown share one picture, so the pattern repeats after half a turn.
 'feather-star':{glow:.12,gloss:.4,paint:(d,q,p)=>{
   const h=p.y-p.lo[1],r=Math.hypot(p.x,p.z),arm=smooth(.26,.36,h),w=warm(d,q,62,112),k=dark(d,q,120,75)*(1-w),turn=Math.atan2(p.x,p.z)/(Math.PI/3),off=Math.abs(turn-Math.round(turn))*Math.PI/3
   tone(d,q,lerp([240,148,10],[255,180,16],smooth(.1,.7,r)),w,178,.62,1.14);tone(d,q,[252,240,218],(1-w)*(1-k)*smooth(120,170,d[q]),205,.7,1.06);tone(d,q,[30,36,50],k,40,.6,1.7)
   const o=smooth(.17,.09,off)*arm*w;tone(d,q,lerp([252,82,10],[255,150,20],smooth(.35,.85,r)),o,178,.62,1.16)
   if(h<.16)set(d,q,lerp([250,232,200],[214,180,132],disc(p.x,p.z,28)),smooth(-.25,-.6,p.ny)*smooth(.2,.17,r))}},
 // Everything but a small stomach core is jelly.
 jellyfish:{glow:.12,gloss:.16,jelly:true,paint:(d,q,p)=>{const r=Math.hypot(p.x,p.z),bell=p.y>.155||r>.57
   if(bell){const crown=smooth(.02,.2,p.ny)*smooth(.92,.86,r)*smooth(.1,.2,p.y),pink=smooth(20,70,d[q]-d[q+1])*crown,line=smooth(150,215,lum(d,q))
     const base=lerp([92,122,222],[150,150,236],smooth(-.1,.5,p.y));set(d,q,lerp(base,[236,232,255],.55*line),(1-pink)*(crown?.72:1));set(d,q,[255,92,170],pink*.75);set(d,q,[255,232,226],smooth(.05,-.02,Math.abs(p.y-p.rim)-.012));if(r>.8&&p.y<p.rim)set(d,q,[246,232,250],1)}
   else if(r<.15&&p.y>-.02)set(d,q,[232,206,240],1);else set(d,q,lerp([176,168,240],[255,232,238],clamp((lum(d,q)-120)/110)),.85)}},
 'bigfin-reef-squid':{glow:.12,gloss:.2,fins:true,paint:(d,q,p)=>{
   // Stronger pigment from the same spots, over a gold, green and violet sheen that turns with the skin.
   const eye=Math.hypot((p.y-.065)/.075,(p.z-.222)/.08)<1&&Math.abs(p.x)>.07;if(eye)return
   const l=lum(d,q),sat=d[q]-d[q+1],spot=smooth(178,130,l),violet=smooth(4,-14,d[q+1]-d[q+2]+8),mantle=smooth(.1,.02,p.z),up=smooth(-.5,.6,p.ny)
   const wave=.5+.5*Math.sin(p.z*7+p.ny*3.2),glint=((Math.sin(p.x*911+p.y*577)*Math.sin(p.z*823+p.y*391))>.86?1:0)
   let skin=lerp(lerp([176,226,206],[250,206,120],wave),[190,140,236],mantle*up*smooth(-.1,-.55,p.z)*.75);skin=lerp(skin,[248,204,176],(1-mantle)*smooth(.27,.36,p.z)*.8)
   const c=lerp(skin,violet>.5?[104,34,168]:[150,58,14],spot);set(d,q,c.map(v=>v*clamp(.55+l/420,.8,1.08)),.35+.4*up+.2*spot);set(d,q,[255,250,230],.5*glint*(1-spot)*mantle)
   set(d,q,lerp([196,196,176],[214,190,168],smooth(-.02,.2,p.z)),smooth(1,.8,Math.hypot(p.x/.13,(p.z-.13)/.15))*smooth(.0,-.03,p.y))}},
 'peacock-flounder':{glow:.14,gloss:.45,shape:flounder,sheet:{thin:.06,alpha:.55,fade:.12,where:(x,y,z)=>oval(x,z)>.86},paint(d,q,p){
   const up=p.rise===.5?1:smooth(-.05,.25,p.ny),eye=p.rise===1
   if(!eye&&up>0){const c=sample(this.im??=photo('peacock-flounder','top'),(p.hi[2]-p.z)/(p.hi[2]-p.lo[2]),(p.x-p.lo[0])/(p.hi[0]-p.lo[0]));if(c)set(d,q,c,up)}
   else if(eye)tone(d,q,[196,146,48],warm(d,q,30,70),172,.4,1.12)
   if(up<1&&!eye)set(d,q,lerp([252,240,230],[250,226,170],smooth(.8,.92,oval(p.x,p.z))),1-up)}},
 'blood-star':{glow:.16,gloss:.4,shape:star,paint(d,q,p){const S=this.S;const c=S.at(p.x,p.z,p.sy>S.turn?'top':'bottom');set(d,q,c,1);const w=smooth(.62,.45,Math.abs(p.sy));if(w)set(d,q,S.side(p),w)}},
 'long-spined-sea-urchin':{glow:.05,gloss:.3,ends:{rise:.09,longest:.4,keep:(x,y,z)=>Math.hypot(x-.08,z)>.24},clear:{from:.02,to:.16,alpha:.45,minimum:60},shape:urchin,paint(d,q,p){
   const x=p.x-this.c[0],z=p.z-this.c[1],r=Math.hypot(x,z),a=Math.atan2(x,z),shell=smooth(p.len*.9,p.len*1.02,p.t)*smooth(.1,.06,p.y-this.dome[Math.min(39,Math.floor(r/.02))]),grain=clamp(.7+lum(d,q)/160,.75,1.3)
   set(d,q,lerp([128,134,156],[24,22,30],smooth(.02,.2,p.t)).map(v=>v*grain),1)
   if(p.ny<-.6&&p.y<p.lo[1]+.25){const c=sample(this.im??=photo('long-spined-sea-urchin','bottom'),.5+z*.52,.5+x*.52);if(c)set(d,q,c,shell*smooth(.4,.33,r));return}
   if(p.ny>.05&&p.y>p.lo[1]+.25){const w=.02*Math.abs(Math.sin(a*14)),k=smooth(.2,.215,r+w*.6)*smooth(.385,.365,r+w);set(d,q,lerp([255,132,6],[255,190,24],.5+.5*Math.sin(a*56)),shell*k)}
   const row=Math.floor((p.y-p.lo[1])/.1),u=a/2/Math.PI*24+(row%2)*.5,o=Math.hypot((u-Math.floor(u)-.5)*2*Math.PI*r/24,((p.y-p.lo[1])/.1-row-.5)*.1);if(r>.4&&row>0)set(d,q,lerp([22,96,190],[92,190,250],smooth(.014,.004,o)),smooth(.02,.015,o)*smooth(p.len*.72,p.len*.8,p.t))}}
}
// Concept view cut to its silhouette. Coordinates run from 0 to 1 across it.
function photo(slug,view){
 let f=path.join(root,'assets/characters',slug,'views',view+'.png');if(!fs.existsSync(f))f=f.replace('bottom','back');const im=PNG.sync.read(fs.readFileSync(f)),D=im.data,bg=[D[0],D[1],D[2]],on=q=>Math.abs(D[q]-bg[0])+Math.abs(D[q+1]-bg[1])+Math.abs(D[q+2]-bg[2])>70
 let l=1e9,r=0,t=1e9,b=0;for(let y=0;y<im.height;y++)for(let x=0;x<im.width;x++)if(on(4*(y*im.width+x))&&on(4*(y*im.width+Math.min(im.width-1,x+2)))){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)}
 return {D,W:im.width,H:im.height,l,r,t,b,on}
}
function pixel(im,x,y){x=clamp(x,0,im.W-1.01);y=clamp(y,0,im.H-1.01);const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j,k=4*(j*im.W+i),n=k+4*im.W;if(!im.on(k)&&!im.on(n+4))return null;return [0,1,2].map(c=>(im.D[k+c]*(1-a)+im.D[k+4+c]*a)*(1-b)+(im.D[n+c]*(1-a)+im.D[n+4+c]*a)*b)}
const sample=(im,u,v)=>pixel(im,im.l+u*(im.r-im.l),im.t+v*(im.b-im.t))
// Distance from the middle of the flounder, 1 at the edge of its fins.
const BODY={x:.7,z:.86,cz:.1};const oval=(x,z)=>Math.hypot(x/BODY.x,(z-BODY.cz)/BODY.z)
function flounder(m){const {P}=m,n=P.length/3;let hx=0,lz=9,hz=-9;for(let i=0;i<n;i++){hx=Math.max(hx,Math.abs(P[3*i]));lz=Math.min(lz,P[3*i+2]);hz=Math.max(hz,P[3*i+2])}
 // The concept is an oval, about 0.7 as wide as long. Eyes keep their round shape and ride on the raised back.
 const L=hz-lz,k=.36*L/hx,ez=hz-.137*L,ex=.22*hx,W=hx*k;BODY.x=W;BODY.cz=lz+L*.56;BODY.z=L*.45;m.rise=new Float32Array(n);let mid=0,c=0;for(let i=0;i<n;i++)if(oval(P[3*i]*k,P[3*i+2])>.95){mid+=P[3*i+1];c++}mid/=c
 for(let i=0;i<n;i++){const x=P[3*i],y=P[3*i+1],z=P[3*i+2],s=Math.sign(x)||1,e=smooth(.13,.07,Math.hypot(Math.abs(x)-ex,z-ez)),nx=x*k*(1-e)+(x+s*ex*(k-1))*e,r=oval(nx,z),dome=Math.max(0,1-(r/.93)**2)**.62;P[3*i]=nx;P[3*i+1]=y+(y>mid?.105:-.06)*dome;m.rise[i]=e*(y-mid)}
 let top=0;for(let i=0;i<n;i++)top=Math.max(top,m.rise[i]);for(let i=0;i<n;i++)m.rise[i]=m.rise[i]>.42*top?1:m.rise[i]>.1*top?.5:0}
// Red knobbed back above, pale feeding grooves below. Arms of model and concept are matched one by one.
function star(m,F,weld,adj,R){
 const {P,N}=m,n=P.length/3,tips=pts=>{const B=new Float64Array(360);for(const [a,r] of pts){const k=Math.floor((a+Math.PI)/2/Math.PI*360)%360;B[k]=Math.max(B[k],r)}const S=B.map((_,i)=>{let s=0;for(let j=-4;j<=4;j++)s+=B[(i+j+360)%360];return s/9}),out=[];for(let i=0;i<360;i++){let best=true;for(let j=-25;j<=25;j++)if(S[(i+j+360)%360]>S[i]||S[(i+j+360)%360]===S[i]&&j<0)best=false;if(best)out.push([(i+.5)/360*2*Math.PI-Math.PI,S[i]])}return out}
 const mt=tips(Array.from({length:n},(_,i)=>[Math.atan2(P[3*i],P[3*i+2]),Math.hypot(P[3*i],P[3*i+2])])),ims={}
 for(const v of ['top','bottom']){const im=photo('blood-star',v),pts=[];let sx=0,sy=0,c=0;for(let y=im.t;y<=im.b;y++)for(let x=im.l;x<=im.r;x++)if(im.on(4*(y*im.W+x))){sx+=x;sy+=y;c++}sx/=c;sy/=c;for(let y=im.t;y<=im.b;y+=2)for(let x=im.l;x<=im.r;x+=2)if(im.on(4*(y*im.W+x)))pts.push([Math.atan2(x-sx,y-sy)*(v==='bottom'?-1:1),Math.hypot(x-sx,y-sy)]);ims[v]={im,sx,sy,t:tips(pts)}}
 if(mt.length!==5||Object.values(ims).some(v=>v.t.length!==5))throw Error('Expected five arms, found '+[mt.length,...Object.values(ims).map(v=>v.t.length)])
 const turn=2*Math.PI,wrap=a=>a-turn*Math.floor(a/turn)
 // Pair the arms so the total turning error is smallest.
 for(const v of Object.values(ims)){let best=1e9;for(let s=0;s<5;s++){const d=mt.map((t,i)=>v.t[(i+s)%5][0]-t[0]),e=d.map(a=>Math.atan2(Math.sin(a-d[0]),Math.cos(a-d[0]))),c=Math.max(...e)-Math.min(...e);if(c<best){best=c;v.s=s}}}
 const at=(x,z,v)=>{const a=Math.atan2(x,z),r=Math.hypot(x,z),o=ims[v];let i=0,f=0;for(let k=0;k<5;k++){const w=wrap(mt[(k+1)%5][0]-mt[k][0]),d=wrap(a-mt[k][0]);if(d<w){i=k;f=d/w;break}}
   const A=o.t[(i+o.s)%5],B=o.t[(i+1+o.s)%5],b=A[0]+f*wrap(B[0]-A[0]),q=r*.985*((1-f)*A[1]/mt[i][1]+f*B[1]/mt[(i+1)%5][1]);const inner=pixel(o.im,o.sx+Math.sin(b)*(q+7)*(v==='bottom'?-1:1),o.sy+Math.cos(b)*(q+7)),n1=pixel(o.im,o.sx+Math.sin(b+7/(q+9))*q*(v==='bottom'?-1:1),o.sy+Math.cos(b+7/(q+9))*q),n2=pixel(o.im,o.sx+Math.sin(b-7/(q+9))*q*(v==='bottom'?-1:1),o.sy+Math.cos(b-7/(q+9))*q);const c=inner&&n1&&n2&&pixel(o.im,o.sx+Math.sin(b)*q*(v==='bottom'?-1:1),o.sy+Math.cos(b)*q);return c||(v==='top'?[208,36,14]:[226,96,34])}
 const side=p=>{const a=Math.atan2(p.x,p.z),r=Math.hypot(p.x,p.z);let t=mt[0];for(const m of mt)if(Math.cos(a-m[0])>Math.cos(a-t[0]))t=m;const s=r*Math.cos(a-t[0])/.082,h=(p.y-p.lo[1])/.068,row=Math.floor(h),u=s+(row%2)*.5,o=Math.hypot((u-Math.floor(u)-.5)*.082,(h-row-.5)*.068);return lerp(lerp([224,92,30],[208,34,12],smooth(.02,.07,p.y-p.lo[1])),[252,206,150],smooth(.021,.015,o))}
 R.S={at,side,turn:-.35}
 // Remove the wrong relief, then raise knobs and plates where the concept shows pale pigment.
 for(let pass=0;pass<70;pass++){const Q=P.slice(),g=pass%2?-.52:.5;for(let i=0;i<n;i++)if(weld[i]===i){const a=adj.at[i],b=adj.at[i+1];for(let c=0;c<3;c++){let s=0;for(let k=a;k<b;k++)s+=Q[3*adj.to[k]+c];P[3*i+c]=Q[3*i+c]+g*(s/(b-a)-Q[3*i+c])}}}
 for(let pass=0;pass<45;pass++){const Q=P.slice();for(let i=0;i<n;i++)if(weld[i]===i&&N[3*i+1]>-.2){const a=adj.at[i],b=adj.at[i+1];let s=0;for(let k=a;k<b;k++)s+=Q[3*adj.to[k]+1];P[3*i+1]=Q[3*i+1]+.6*(s/(b-a)-Q[3*i+1])}}
 for(let i=0;i<n;i++)if(weld[i]!==i)for(let c=0;c<3;c++)P[3*i+c]=P[3*weld[i]+c]
 renormal(m,weld);m.soft=N.slice()
 for(let i=0;i<n;i++)if(weld[i]===i){const c=at(P[3*i],P[3*i+2],N[3*i+1]>-.35?'top':'bottom'),pale=smooth(70,150,c[1]),h=.008*pale*smooth(.55,.8,Math.abs(N[3*i+1]));P[3*i+1]+=Math.sign(N[3*i+1])*h}
 for(let i=0;i<n;i++)if(weld[i]!==i)for(let c=0;c<3;c++)P[3*i+c]=P[3*weld[i]+c]
}
// Slim every spine around its own center line, like needles.
function urchin(m,F,weld,adj,R){
 const {P}=m,n=P.length/3,own=F.own,order=[];for(let i=0;i<n;i++)if(weld[i]===i)order.push(i)
 const step=.012,sum=new Map(),key=i=>own[i]*4096+Math.floor(F.T[i]/step);for(const i of order)if(F.T[i]<F.L[i]+.02){const k=key(i),s=sum.get(k)||sum.set(k,[0,0,0,0]).get(k);for(let c=0;c<3;c++)s[c]+=P[3*i+c];s[3]++}
 const mid=(o,t)=>{const u=t/step-.5,a=Math.max(0,Math.floor(u)),f=clamp(u-a),A=sum.get(o*4096+a),B=sum.get(o*4096+a+1)||A;return A&&[0,1,2].map(c=>A[c]/A[3]*(1-f)+B[c]/B[3]*f)}
 let x=0,z=0,c=0;for(const i of order){const e=F.L[i]*.92,t=F.T[i];if(t<e){const q=mid(own[i],t),k=1-.48*smooth(e,e-.09,t);if(q)for(let a=0;a<3;a++)P[3*i+a]=q[a]+(P[3*i+a]-q[a])*k}else if(t>F.L[i]*1.05){x+=P[3*i];z+=P[3*i+2];c++}}
 for(let i=0;i<n;i++)if(weld[i]!==i)for(let c=0;c<3;c++)P[3*i+c]=P[3*weld[i]+c]
 R.c=[x/c,z/c];const B=Array.from({length:40},()=>[]);for(const i of order)if(F.T[i]>F.L[i]*1.05&&m.N[3*i+1]>0){const k=Math.floor(Math.hypot(P[3*i]-R.c[0],P[3*i+2]-R.c[1])/.02);if(k<40)B[k].push(P[3*i+1])}let last=9;R.dome=B.map(b=>{b.sort((a,c)=>a-c);return last=b.length>8?b[Math.floor(b.length*.4)]:last});console.log('spines',F.ends,'center',R.c.map(v=>v.toFixed(2)).join())
}
function renormal(m,weld){const {P,N,I}=m;N.fill(0);for(let i=0;i<I.length;i+=3){const [a,b,c]=[weld[I[i]],weld[I[i+1]],weld[I[i+2]]],u=[0,1,2].map(k=>P[3*b+k]-P[3*a+k]),v=[0,1,2].map(k=>P[3*c+k]-P[3*a+k]),w=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];for(const j of [a,b,c])for(let k=0;k<3;k++)N[3*j+k]+=w[k]}for(let i=0;i<weld.length;i++){const j=weld[i];if(j===i){const l=Math.hypot(N[3*i],N[3*i+1],N[3*i+2])||1;for(let k=0;k<3;k++)N[3*i+k]/=l}else for(let k=0;k<3;k++)N[3*i+k]=N[3*j+k]}}
function open(bytes){
 const end=20+bytes.readUInt32LE(12),doc=JSON.parse(bytes.toString('utf8',20,end)),bin=bytes.subarray(end+8),part=doc.meshes[0].primitives[0],a=part.attributes
 const read=(i,T,w)=>{const c=doc.accessors[i],v=doc.bufferViews[c.bufferView],o=(v.byteOffset||0)+(c.byteOffset||0);return new T(Uint8Array.from(bin.subarray(o,o+c.count*w*4)).buffer)}
 return {head:bytes.subarray(0,20),doc,bin,part,P:read(a.POSITION,Float32Array,3),N:read(a.NORMAL,Float32Array,3),U:read(a.TEXCOORD_0,Float32Array,2),I:read(part.indices,Uint32Array,1)}
}
// Shortest way over the surface from a set of seeds.
function walk(P,adj,seeds){
 const n=P.length/3,D=new Float64Array(n).fill(1e9),heap=[],key=[];const push=(i,d)=>{let k=heap.length;heap.push(i);key.push(d);while(k){const u=(k-1)>>1;if(key[u]<=d)break;heap[k]=heap[u];key[k]=key[u];k=u}heap[k]=i;key[k]=d}
 const pop=()=>{const r=[heap[0],key[0]],i=heap.pop(),d=key.pop(),m=heap.length;if(m){let k=0;for(;;){let c=2*k+1;if(c>=m)break;if(c+1<m&&key[c+1]<key[c])c++;if(key[c]>=d)break;heap[k]=heap[c];key[k]=key[c];k=c}heap[k]=i;key[k]=d}return r}
 for(const s of seeds){D[s]=0;push(s,0)}
 while(heap.length){const [i,d]=pop();if(d>D[i])continue;for(let k=adj.at[i];k<adj.at[i+1];k++){const j=adj.to[k],e=d+Math.hypot(P[3*i]-P[3*j],P[3*i+1]-P[3*j+1],P[3*i+2]-P[3*j+2]);if(e<D[j]){D[j]=e;push(j,e)}}}
 return D
}
function neighbors(I,weld){const n=weld.length,at=new Uint32Array(n+1);for(let i=0;i<I.length;i++)at[weld[I[i]]+1]+=2;for(let i=0;i<n;i++)at[i+1]+=at[i];const to=new Uint32Array(at[n]),f=at.slice();for(let i=0;i<I.length;i+=3){const v=[weld[I[i]],weld[I[i+1]],weld[I[i+2]]];for(let k=0;k<3;k++){to[f[v[k]]++]=v[(k+1)%3];to[f[v[k]]++]=v[(k+2)%3]}}return {at,to}}
// Every separate piece starts at its lowest point.
function distances(P,I,weld,o){
 const n=weld.length,adj=neighbors(I,weld),piece=new Int32Array(n).fill(-1),seeds=[];let lo=1e9;for(let i=0;i<n;i++)lo=Math.min(lo,P[3*i+1])
 for(let i=0;i<n;i++)if(weld[i]===i&&piece[i]<0){const q=[i];piece[i]=i;let low=i;for(let h=0;h<q.length;h++){const a=q[h];if(P[3*a+1]<P[3*low+1])low=a;for(let k=adj.at[a];k<adj.at[a+1];k++){const b=adj.to[k];if(piece[b]<0){piece[b]=i;q.push(b)}}}seeds.push(low);for(const a of q)if(P[3*a+1]<lo+.02)seeds.push(a)}
 const G=walk(P,adj,seeds),order=[];for(let i=0;i<n;i++)if(weld[i]===i&&G[i]<1e8)order.push(i);order.sort((a,b)=>G[b]-G[a])
 // Join from the far end inward. A peak counts when it stands out by at least "rise" from where it meets a farther one.
 const up=new Int32Array(n).fill(-1),find=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i},ends=[],long=new Map()
 for(const i of order){let best=-1;for(let k=adj.at[i];k<adj.at[i+1];k++){const j=adj.to[k];if(up[j]<0)continue;const r=find(j);if(best<0)best=r;else if(r!==best){const [far,near]=G[r]>G[best]?[r,best]:[best,r];if(G[near]-G[i]>o.rise){ends.push(near);long.set(near,G[near]-G[i])};up[near]=far;best=far}}up[i]=i;if(best>=0)up[i]=best}
 for(const i of order)if(up[i]===i&&G[i]>.1){ends.push(i);long.set(i,1)}
 const kept=o.keep?ends.filter(i=>o.keep(P[3*i],P[3*i+1],P[3*i+2])):ends
 const T=walk(P,adj,kept),own=new Int32Array(n).fill(-1),L=new Float64Array(n).fill(1),near=order.sort((a,b)=>T[a]-T[b]);const typical=[...long.values()].sort((a,b)=>a-b)[long.size>>1]
 for(const e of kept)if(long.get(e)===1)long.set(e,o.longest||typical)
 for(const i of near){if(T[i]===0)own[i]=i;else{let best=1e9;for(let k=adj.at[i];k<adj.at[i+1];k++){const j=adj.to[k];if(own[j]>=0&&T[j]<best){best=T[j];own[i]=own[j]}}}if(own[i]>=0)L[i]=long.get(own[i])}
 return {G,T,L,own,ends:kept.length,piece}
}
function repack(m,replace){const {doc,bin}=m,chunks=[];let size=0;doc.bufferViews.forEach((v,i)=>{const b=replace.get(i)||bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength),pad=(4-b.length%4)%4;v.byteOffset=size;v.byteLength=b.length;chunks.push(b,Buffer.alloc(pad));size+=b.length+pad});doc.buffers=[{byteLength:size}];let j=Buffer.from(JSON.stringify(doc));j=Buffer.concat([j,Buffer.alloc((4-j.length%4)%4,32)]);const h=Buffer.from(m.head),b=Buffer.alloc(8);h.writeUInt32LE(28+j.length+size,8);h.writeUInt32LE(j.length,12);b.writeUInt32LE(size);b.write('BIN\0',4);return Buffer.concat([h,j,b,...chunks])}
function repaint(m,fields,paint,which=0){
 const {doc,bin,P,N,U,I}=m,view=doc.images[which].bufferView,bv=doc.bufferViews[view],im=jpegjs.decode(bin.subarray(bv.byteOffset||0,(bv.byteOffset||0)+bv.byteLength),{useTArray:true,maxMemoryUsageInMB:2048}),W=im.width,H=im.height,D=im.data,done=new Uint8Array(W*H)
 const lo=[9,9,9],hi=[-9,-9,-9];for(let i=0;i<P.length;i++){lo[i%3]=Math.min(lo[i%3],P[i]);hi[i%3]=Math.max(hi[i%3],P[i])}const foot=[9,9,-9,-9];for(let i=0;i<P.length;i+=3)if(P[i+1]<lo[1]+(m.footrise??.02)){foot[0]=Math.min(foot[0],P[i]);foot[1]=Math.min(foot[1],P[i+2]);foot[2]=Math.max(foot[2],P[i]);foot[3]=Math.max(foot[3],P[i+2])}
 const p={lo,hi,len:1,foot:(x,z)=>Math.hypot((x-(foot[0]+foot[2])/2)/(foot[2]-foot[0])*2,(z-(foot[1]+foot[3])/2)/(foot[3]-foot[1])*2),t:9,g:0,rise:0,rim:m.rim??-9}
 for(let i=0;i<I.length;i+=3){const a=I[i],b=I[i+1],c=I[i+2],ax=U[2*a]*W-.5,ay=U[2*a+1]*H-.5,bx=U[2*b]*W-.5-ax,by=U[2*b+1]*H-.5-ay,cx=U[2*c]*W-.5-ax,cy=U[2*c+1]*H-.5-ay,det=bx*cy-by*cx;if(Math.abs(det)<1e-12)continue
   for(let y=Math.max(0,Math.floor(ay+Math.min(0,by,cy)));y<=Math.min(H-1,ay+Math.max(0,by,cy)+1);y++)for(let x=Math.max(0,Math.floor(ax+Math.min(0,bx,cx)));x<=Math.min(W-1,ax+Math.max(0,bx,cx)+1);x++){
     const l=x-ax,k=y-ay,u=(l*cy-k*cx)/det,v=(k*bx-l*by)/det;if(u<-1e-6||v<-1e-6||u+v>1.000001)continue;const e=y*W+x;if(done[e])continue;done[e]=1;const w=1-u-v,f=(A,n)=>w*A[3*a+n]+u*A[3*b+n]+v*A[3*c+n]
     p.x=f(P,0);p.y=f(P,1);p.z=f(P,2);p.nx=f(N,0);p.ny=f(N,1);p.nz=f(N,2);if(fields){p.t=w*fields.T[a]+u*fields.T[b]+v*fields.T[c];p.len=Math.min(fields.L[a],fields.L[b],fields.L[c]);p.g=w*fields.G[a]+u*fields.G[b]+v*fields.G[c]}if(m.rise)p.rise=Math.max(m.rise[a],m.rise[b],m.rise[c]);if(m.soft){p.sx=f(m.soft,0);p.sy=f(m.soft,1)};paint(D,4*e,p)}}
 let front=[];for(let e=0;e<W*H;e++)if(done[e])front.push(e);for(let s=0;s<16;s++){const next=[];for(const e of front)for(const t of [e-1,e+1,e-W,e+W])if(t>=0&&t<W*H&&!done[t]){done[t]=1;D.copyWithin(4*t,4*e,4*e+3);next.push(t)}front=next}
 return [view,jpegjs.encode({data:Buffer.from(D.buffer,D.byteOffset,D.length),width:W,height:H},94).data]
}
// The hidden end of the solid part shows through the clear tip. Give it the color of the arm below.
function tintCore(bytes,rgb,uvFrom){
 const m=open(bytes),{doc}=m,A=m.part.attributes,n=m.P.length/3,raw=m.bin,acc=i=>{const a=doc.accessors[i],v=doc.bufferViews[a.bufferView],o=(v.byteOffset||0)+(a.byteOffset||0);return new Float32Array(Uint8Array.from(raw.subarray(o,o+a.count*12)).buffer)},web=acc(doc.meshes[1].primitives[0].attributes.POSITION),lin=c=>{c/=255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4}
 const inside=i=>Math.abs(web[3*i]-m.P[3*i])+Math.abs(web[3*i+1]-m.P[3*i+1])+Math.abs(web[3*i+2]-m.P[3*i+2])>1e-5,add=(data,desc)=>{const b=Buffer.from(data.buffer,data.byteOffset,data.byteLength),pad=(4-m.bin.length%4)%4;doc.bufferViews.push({buffer:0,byteOffset:m.bin.length+pad,byteLength:b.length,target:34962});m.bin=Buffer.concat([m.bin,Buffer.alloc(pad),b]);return doc.accessors.push({bufferView:doc.bufferViews.length-1,count:n,...desc})-1}
 if(rgb){const c=new Uint8Array(4*n).fill(255);for(let i=0;i<n;i++)if(inside(i))for(let k=0;k<3;k++)c[4*i+k]=Math.round(255*lin(rgb[k]));A.COLOR_0=add(c,{componentType:5121,normalized:true,type:'VEC4'})}
 else{const j=uvFrom(m),u=m.U.slice();for(let i=0;i<n;i++)if(inside(i)){u[2*i]=u[2*j];u[2*i+1]=u[2*j+1]}A.TEXCOORD_0=add(u,{componentType:5126,type:'VEC2'})}
 return repack(m,new Map())
}
module.exports={open,walk,neighbors,distances,repack,repaint,smooth,clamp,lerp,lum,set,tone,warm,dark,disc,RECIPES}
if(require.main===module)(async()=>{
 const {MeshoptSimplifier:S}=await import('meshoptimizer');await S.ready
 const argv=process.argv.slice(2),at=argv.indexOf('--in'),given=at<0?null:argv.splice(at,2)[1]
 for(const slug of argv)try{const R=RECIPES[slug];if(!R)throw Error('No recipe')
   const dir=require('./attempt.cjs')(slug),src=fs.readFileSync(given?path.resolve(given):R.installed?path.join(root,'assets/characters',slug,'studio.glb'):path.join(dir,fs.existsSync(path.join(dir,'painted.glb'))?'painted.glb':'colored.glb')),m=open(src),weld=S.generatePositionRemap(m.P,3)
   let F=null;if(R.ends){F=distances(m.P,m.I,weld,R.ends);for(let i=0;i<weld.length;i++){F.G[i]=F.G[weld[i]];F.T[i]=F.T[weld[i]];F.L[i]=F.L[weld[i]]}}
   R.prepare?.(m);const swap=new Map(),mat=m.doc.materials[0]
   if(R.shape){R.shape(m,F,weld,neighbors(m.I,weld),R);renormal(m,weld);const A=m.part.attributes;for(const [k,v] of [['POSITION',m.P],['NORMAL',m.N]])swap.set(m.doc.accessors[A[k]].bufferView,Buffer.from(v.buffer,v.byteOffset,v.byteLength));const a=m.doc.accessors[A.POSITION];a.min=[1e9,1e9,1e9];a.max=[-1e9,-1e9,-1e9];for(let i=0;i<m.P.length;i++){a.min[i%3]=Math.min(a.min[i%3],m.P[i]);a.max[i%3]=Math.max(a.max[i%3],m.P[i])}}
   m.footrise=R.footrise;if(R.jelly){let r=0;for(let i=0;i<m.P.length;i+=3){const d=Math.hypot(m.P[i],m.P[i+2]);if(d>r){r=d;m.rim=m.P[i+1]}}}
   // The generated gloss map carries painted streaks. One even finish lets the light do the work.
   if(R.gloss!=null){const px=Buffer.alloc(256,255);for(let i=0;i<256;i+=4){px[i+1]=Math.round(255*R.gloss);px[i+2]=0}const t=mat.pbrMetallicRoughness.metallicRoughnessTexture;swap.set(m.doc.images[m.doc.textures[t.index].source].bufferView,jpegjs.encode({data:px,width:8,height:8},100).data);m.doc.images[m.doc.textures[t.index].source].mimeType='image/jpeg'}
   if(R.shape===star&&mat.normalTexture)mat.normalTexture.scale=.15
   // A little light from within, as in living tissue. Keeps the pigment clear on the shaded side.
   if(R.glow){mat.emissiveTexture={...mat.pbrMetallicRoughness.baseColorTexture};mat.emissiveFactor=[R.glow,R.glow,R.glow]}
   const paint=(d,q,p)=>R.paint(d,q,p);swap.set(...repaint(m,F,paint));let out=repack(m,swap);const log={slug,ends:F?.ends}
   if(R.clear){const c=R.clear;out=split(out,{select:(_,w)=>{if(c.share)for(let i=0;i<F.T.length;i++)F.T[i]*=1/clamp(F.L[i]*c.share/c.to,c.least,1);const far=new Map();for(const j of w)far.set(F.piece[j],Math.max(far.get(F.piece[j])||0,F.T[j]));log.loose=[...far.values()].filter(v=>v<c.to*1.4).length;return Uint8Array.from(w,j=>F.T[j]<c.to&&far.get(F.piece[j])>c.to*1.4?1:0)},minimum:c.minimum??400,fade:c.fade??.03,opacity:j=>c.alpha+(1-c.alpha)*smooth(c.from,c.to,F.T[j])},S,log);verify(out,false);if(c.core)out=tintCore(out,c.core)}
   if(R.fins||R.sheet){out=split(out,R.sheet||FINS[slug],S,log);verify(out,false)}
   if(R.jelly){const P=m.P,core=i=>{const r=Math.hypot(P[3*i],P[3*i+2]);return r<.12&&P[3*i+1]>.02};out=split(out,{select:(_,w)=>Uint8Array.from(w,j=>core(j)?0:1),minimum:400,fade:.05,opacity:j=>{const r=Math.hypot(P[3*j],P[3*j+2]),y=P[3*j+1];return y>.155||r>.57?.5:.2+.35*smooth(-.75,.1,y)}},S,log);verify(out,false);out=tintCore(out,null,()=>{for(let i=0;i<P.length/3;i++)if(Math.hypot(P[3*i],P[3*i+2])<.15&&P[3*i+1]>-.02&&P[3*i+1]<.15)return i;throw Error('No core color')})}
   const to=path.join(root,'work/trials',slug);fs.mkdirSync(to,{recursive:true});fs.writeFileSync(path.join(to,'studio-finish.glb'),out);console.log(JSON.stringify(log))
 }catch(e){console.log(slug,'FAILED',e.stack.slice(0,500));process.exitCode=1}
})()
