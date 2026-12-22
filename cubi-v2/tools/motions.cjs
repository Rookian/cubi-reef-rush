// Movement recipes for tools/animate.cjs, one per species. Coordinates are those of the 3D model: +z snout, +y up.
// Helpers: joint() adds a joint and the share of skin it takes from what is there, limb() finds that share by walking
// over the skin from the tip, so a flipper never drags the shell next to it.
const {sin,cos,PI,abs,sign,min,max,hypot}=Math,clamp=(x,a,b)=>min(b,max(a,x)),smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
const sides=[-1,1],hold=(t,a,b,c,d)=>smooth(a,b,t)*(1-smooth(c,d,t))

function kit({P,N,weld,edges,clear,paint},length){
 const n=P.length/3,joints=[['Body',null,[0,0,0]]],fields=[],w=2*PI/length
 let start,link,cost
 function graph(){if(start)return;const c=new Uint32Array(n+1);for(const v of edges)c[v+1]++;for(let i=0;i<n;i++)c[i+1]+=c[i];start=c.slice();link=new Uint32Array(edges.length);cost=new Float32Array(edges.length);const at=c.slice()
   for(let k=0;k<edges.length;k+=2){const a=edges[k],b=edges[k+1],d=hypot(P[3*a]-P[3*b],P[3*a+1]-P[3*b+1],P[3*a+2]-P[3*b+2]);link[at[a]]=b;cost[at[a]++]=d;link[at[b]]=a;cost[at[b]++]=d}}
 const nearest=p=>{let best=-1,d=9;for(let i=0;i<n;i++)if(weld[i]===i&&start[i+1]>start[i]){const q=hypot(P[3*i]-p[0],P[3*i+1]-p[1],P[3*i+2]-p[2]);if(q<d){d=q;best=i}}return best}
 // Distance along the skin from the points nearest to the given places, up to a limit.
 function walk(places,limit){graph();const d=new Float64Array(n).fill(9),heap=[],push=(v,k)=>{let i=heap.push([v,k])-1;while(i){const p=(i-1)>>1;if(heap[p][0]<=heap[i][0])break;[heap[p],heap[i]]=[heap[i],heap[p]];i=p}},pop=()=>{const r=heap[0],l=heap.pop();if(heap.length){heap[0]=l;let i=0;for(;;){let a=2*i+1;if(a>=heap.length)break;if(a+1<heap.length&&heap[a+1][0]<heap[a][0])a++;if(heap[i][0]<=heap[a][0])break;[heap[a],heap[i]]=[heap[i],heap[a]];i=a}}return r}
   for(const p of places){const i=typeof p==='number'?p:nearest(p);d[i]=0;push(0,i)}
   while(heap.length){const [v,i]=pop();if(v>d[i])continue;for(let k=start[i];k<start[i+1];k++){const q=v+cost[k],b=link[k];if(q<d[b]&&q<=limit){d[b]=q;push(q,b)}}}return d}
 const K={n,P,w,length,joints,weld,
   base:p=>{joints[0][2]=p},
   joint(name,parent,p,motion,field){joints.push([name,parent,p,motion]);fields.push([name,field])},
   walk,
   // Segments of a limb from base to tip: each has a reach (distance from the tip) and a motion.
   limb(name,parent,tip,reach,motions,{blend=.35}={}){const d=walk(tip.points||[tip],reach*1.05);let from=parent;motions.forEach((m,k)=>{const r=reach*(1-k/motions.length),id=name+(k||'');const c=[0,0,0];let q=0;for(let i=0;i<n;i++)if(weld[i]===i&&abs(d[i]-r*.93)<reach*.05){for(let j=0;j<3;j++)c[j]+=P[3*i+j];q++}if(!q)throw Error('No ring for '+id);
       K.joint(id,from,c.map(v=>v/q),m,i=>smooth(r,r*(1-blend),d[weld[i]]));from=id});return d},
   // Joints in a circle. Each carries its sector, neighbours share the skin between them.
   ring(name,parent,[cx,cy,cz],count,r0,motion,field,{offset=0,X=1,Z=1}={}){for(let k=0;k<count;k++){const a=offset+2*PI*k/count;K.joint(name+k,typeof parent==='function'?parent(k):parent,[cx+r0*X*sin(a),cy,cz+r0*Z*cos(a)],motion(a,k),i=>{const x=P[3*i]-cx,y=P[3*i+1],z=P[3*i+2]-cz,r=hypot(x/X,z/Z);if(r<1e-6)return 0;let q=Math.atan2(x/X,z/Z)-a;q-=2*PI*Math.round(q/(2*PI));const v=max(0,1-abs(q)*count/(2*PI));if(!v)return 0;const f=field(r,x,y,z,i);
     // Joints are applied one after the other. The earlier one of a pair takes more, so both end with their plain share.
     const later=k===0||(k<count-1&&q>0);return later?f*v/(1-f*(1-v)):f*v})}},
   // Groups of clear points: the tips of tentacles or the crowns of polyps.
   tips(radius,least=20){graph();const up=new Map(),find=i=>{while(up.get(i)!==i){up.set(i,up.get(up.get(i)));i=up.get(i)}return i};for(const i of clear)up.set(i,i);for(const i of clear)for(let k=start[i];k<start[i+1];k++)if(clear.has(link[k]))up.set(find(i),find(link[k]))
     const parts=new Map();for(const i of clear){const r=find(i);if(!parts.has(r))parts.set(r,[]);parts.get(r).push(i)}
     const mid=l=>[0,1,2].map(k=>l.reduce((s,i)=>s+P[3*i+k],0)/l.length),groups=[];for(const l of [...parts.values()].filter(l=>l.length>=least).sort((a,b)=>b.length-a.length)){const c=mid(l),g=groups.find(g=>hypot(...g.at.map((v,k)=>v-c[k]))<radius);if(g){g.points.push(...l);g.at=mid(g.points)}else groups.push({points:l,at:c})}return groups},
   color:paint,up:i=>N[3*i+1],
   // Spine joints from front to back: [z,y,motion,half width of the blend].
   spine(list,also=()=>1){list.forEach(([z,y,m,half=.14],k)=>K.joint('Spine'+k,k?'Spine'+(k-1):'Body',[0,y,z],m,i=>smooth(z+half,z-half,P[3*i+2])*also(P[3*i],P[3*i+1],P[3*i+2])))},
   weights(i){let q={[joints[0][0]]:1};for(const [name,f] of fields){const v=f(i);if(v<1e-4)continue;for(const k in q)q[k]*=1-v;q[name]=(q[name]||0)+v}return q},
   done:move=>({joints,move:{t:()=>[0,0,0],r:()=>[0,0,0],...move},weights:K.weights})
 }
 K.at=(f)=>i=>f(P[3*i],P[3*i+1],P[3*i+2],i)
 return K
}
// Side to side wave running down the body.
const swish=(K,beats,list)=>list.map(([z,y,amp,lag,half])=>[z,y,{r:t=>[0,amp*sin(K.w*beats*t-lag),0]},half])
// Paired fins that fold and row.
function fins(K,name,parent,[x,y,z],field,motion){for(const s of sides)K.joint(name+s,parent,[s*x,y,z],{r:t=>motion(t,s)},K.at((a,b,c)=>a*s>0?field(abs(a),b,c):0))}

const M={
 scorpionfish:['Resting on the reef, fins testing the water',8,K=>{const w=K.w;K.base([0,-.1,.3])
   K.joint('Dorsal','Body',[0,.2,.05],{r:t=>[0,0,.05*sin(w*3*t)]},K.at((x,y)=>smooth(.18,.42,y)))
   K.spine(swish(K,3,[[-.1,-.05,.015,0],[-.38,-.06,.045,.8],[-.56,-.07,.12,1.5,.1]]))
   fins(K,'Pectoral','Body',[.27,-.18,.3],(x,y,z)=>smooth(.30,.43,x)*smooth(.36,.24,z)*smooth(-.1,.0,z),(t,s)=>[.06*cos(w*4*t),s*(.12*sin(w*4*t+s*.2)-.04),s*.12*cos(w*4*t)])
   return K.done({t:t=>[0,.008*sin(w*2*t),0],r:t=>[.012*sin(w*2*t),0,.01*sin(w*3*t+1)]})}],
 lionfish:['Slow hover with fanned fins',8,K=>{const w=K.w;K.base([0,-.05,.4])
   K.joint('Front spines','Body',[0,.2,.45],{r:t=>[.03*sin(w*2*t),0,.07*sin(w*2*t)]},K.at((x,y,z)=>smooth(.2,.5,y)*smooth(-.02,.18,z)))
   K.joint('Rear spines','Body',[0,.2,.0],{r:t=>[.03*sin(w*2*t-.7),0,.09*sin(w*2*t-.9)]},K.at((x,y,z)=>smooth(.18,.44,y)*smooth(.18,-.02,z)))
   K.spine(swish(K,3,[[-.12,-.03,.02,0],[-.36,-.03,.06,.8],[-.5,-.03,.15,1.5,.1]]),(x,y)=>smooth(.42,.24,y))
   K.joint('Pelvic','Body',[0,-.29,.42],{r:t=>[.10*sin(w*2*t+1),0,.05*sin(w*3*t)]},K.at((x,y,z)=>smooth(-.29,-.46,y)*smooth(.06,.16,z)*smooth(.22,.15,abs(x))))
   fins(K,'Pectoral','Body',[.19,-.12,.58],(x,y,z)=>smooth(.22,.44,x),(t,s)=>[.05*cos(w*3*t),s*(.10*sin(w*3*t+s*.15)),s*(.15*cos(w*3*t)-.02)])
   return K.done({t:t=>[.01*sin(w*t),.02*sin(w*2*t),.01*sin(w*2*t+1)],r:t=>[.025*sin(w*2*t+.5),.03*sin(w*t),.02*sin(w*2*t)]})}],
 crocodilefish:['Lying in wait, tail ready',8,K=>{const w=K.w;K.base([0,-.1,.3])
   K.spine(swish(K,3,[[-.1,-.06,.02,0],[-.4,-.07,.05,.8],[-.62,-.07,.13,1.5,.1]]))
   fins(K,'Pectoral','Body',[.24,-.12,.34],(x,y,z)=>smooth(.265,.36,x)*smooth(.42,.36,z),(t,s)=>[.05*cos(w*4*t),s*(.14*sin(w*4*t+s*.3)),s*.12*cos(w*4*t)])
   return K.done({t:t=>[0,.006*sin(w*2*t),0],r:t=>[.010*sin(w*2*t),.008*sin(w*3*t),0]})}],
 // A stiff arrow: the front hardly moves, the strokes are quick, small and sit in the last third.
 barracuda:['Stiff glide with quick tail strokes',6,K=>{const w=K.w,b=7;K.base([0,0,.3])
   K.spine(swish(K,b,[[.05,0,.022,0],[-.25,0,.055,.7],[-.5,0,.105,1.4],[-.7,0,.17,2.1,.07]]))
   fins(K,'Pectoral','Body',[.06,-.03,.45],(x,y,z)=>smooth(.066,.115,x)*smooth(.2,.27,z)*smooth(.62,.55,z),(t,s)=>[.05*sin(w*2*t),s*.05*sin(w*3*t),s*(.13*sin(w*3*t+s*.3)-.03)])
   return K.done({t:t=>[.008*sin(w*b*t+.4),.014*sin(w*t),.02*sin(w*2*t)],r:t=>[.012*sin(w*2*t+.6),-.016*sin(w*b*t-.5),.02*sin(w*t+.3)]})}],
 'cleaner-wrasse':['Bouncing cleaning dance',6,K=>{const w=K.w,b=12;K.base([0,0,.2])
   K.spine(swish(K,6,[[-.1,0,.05,0],[-.38,0,.10,.8],[-.58,0,.18,1.5,.1]]))
   fins(K,'Pectoral','Body',[.165,-.05,.44],(x,y,z)=>smooth(.185,.28,x),(t,s)=>[.10*cos(w*b*t),s*(.38*sin(w*b*t+s*.2)-.05),s*.26*cos(w*b*t)])
   return K.done({t:t=>[.02*sin(w*t),.05*sin(w*3*t),.03*sin(w*2*t)],r:t=>[-.09*cos(w*3*t),.05*sin(w*6*t+.9),.04*sin(w*2*t)]})}],
 'schooling-bannerfish':['Calm paddling with a trailing banner',8,K=>{const w=K.w,b=10;K.base([0,-.1,.3])
   K.spine(swish(K,5,[[-.02,-.15,.03,0,.12],[-.16,-.16,.09,.7,.08],[-.27,-.16,.15,1.3,.08]]),(x,y)=>smooth(.36,.2,y))
   K.joint('Banner','Body',[0,.42,.1],{r:t=>[.02*sin(w*3*t),.08*sin(w*3*t),.05*sin(w*3*t)]},K.at((x,y,z)=>smooth(.32,.6,y)*smooth(.3,-.05,z)))
   K.joint('Banner tip','Banner',[0,.64,-.25],{r:t=>[.05*sin(w*3*t-1),.17*sin(w*3*t-1.1),0]},K.at((x,y,z)=>smooth(.3,.4,y)*smooth(-.08,-.42,z)))
   K.joint('Banner end','Banner tip',[.07,.62,-.6],{r:t=>[.09*sin(w*3*t-2),.24*sin(w*3*t-2.2),0]},K.at((x,y,z)=>smooth(.3,.4,y)*smooth(-.45,-.8,z)))
   fins(K,'Pectoral','Body',[.2,-.25,.48],(x,y,z)=>smooth(.245,.34,x)*smooth(.08,-.02,y),(t,s)=>[.08*cos(w*b*t),s*(.30*sin(w*b*t+s*.2)-.05),s*.22*cos(w*b*t)])
   return K.done({t:t=>[.015*sin(w*t),.02*sin(w*2*t),.012*sin(w*3*t)],r:t=>[.03*sin(w*2*t+.7),.03*sin(w*5*t+.9),.03*sin(w*t)]})}],
 'mola-mola-ocean-sunfish':['Slow sculling with both tall fins',10,K=>{const w=K.w,b=5,a=t=>sin(w*b*t),l=t=>sin(w*b*t-.7);K.base([0,0,.05])
   K.joint('Rudder','Body',[0,0,-.36],{r:t=>[0,.10*sin(w*b*t-1.4),0]},K.at((x,y,z)=>smooth(-.32,-.55,z)*smooth(.44,.3,abs(y))))
   for(const s of [1,-1]){const n=s>0?'Dorsal':'Anal';K.joint(n,'Body',[0,s*.42,-.16],{r:t=>[0,.16*sin(w*b*t+1.2),s*.24*a(t)]},K.at((x,y)=>smooth(.36,.64,y*s)));K.joint(n+' tip',n,[0,s*.66,-.27],{r:t=>[0,.10*sin(w*b*t+.5),s*.26*l(t)]},K.at((x,y)=>smooth(.54,.92,y*s)))}
   fins(K,'Pectoral','Body',[.19,-.02,.25],(x,y,z)=>smooth(.21,.27,x)*smooth(.13,.09,abs(y))*smooth(.08,.13,z)*smooth(.36,.31,z),(t,s)=>[0,s*.35*sin(w*20*t),s*.12*cos(w*20*t)])
   return K.done({t:t=>[-.03*a(t),.03*sin(w*t),0],r:t=>[.03*sin(w*2*t),-.035*sin(w*b*t+.6),.05*a(t)]})}],
 dolphin:['Powerful up and down tail strokes',6,K=>{const w=K.w,b=5,up=(amp,lag)=>({r:t=>[amp*sin(w*b*t-lag),0,0]});K.base([0,-.02,.25])
   K.joint('Head','Body',[0,-.03,.42],{r:t=>[.05*sin(w*b*t+2.4),0,0]},K.at((x,y,z)=>smooth(.34,.6,z)))
   K.spine([[.0,-.03,up(.05,0),.2],[-.35,-.05,up(.12,.7),.17],[-.62,-.1,up(.20,1.4),.12],[-.76,-.11,up(.24,2.1),.06]])
   fins(K,'Flipper','Body',[.15,-.19,.31],(x,y,z)=>smooth(.17,.26,x)*smooth(-.12,-.2,y)*smooth(.05,.12,z),(t,s)=>[.05*sin(w*b*t+1),0,s*.10*sin(w*b*t+.8)])
   return K.done({t:t=>[.01*sin(w*t),.035*sin(w*b*t+.9),.01*sin(w*2*t)],r:t=>[-.055*sin(w*b*t+.3),.02*sin(w*t),.04*sin(w*t+.5)]})}],
 seahorse:['Upright hover, fluttering back fin',8,K=>{const w=K.w;K.base([0,0,-.05])
   K.joint('Head','Body',[0,.3,-.08],{r:t=>[.07*sin(w*2*t),.06*sin(w*t),0]},K.at((x,y,z)=>smooth(.16,.42,y+.35*z)))
   K.joint('Tail','Body',[0,-.36,-.15],{r:t=>[.05*sin(w*2*t+1),0,.05*sin(w*t)]},K.at((x,y)=>smooth(-.26,-.48,y)))
   K.joint('Curl','Tail',[0,-.6,-.2],{r:t=>[.09*sin(w*2*t+.2),0,.04*sin(w*t-.6)]},K.at((x,y)=>smooth(-.52,-.7,y)))
   for(const [k,y] of [[0,.06],[1,-.08],[2,-.22]])K.joint('Back fin'+k,'Body',[0,y,-.3],{r:t=>[0,.30*sin(w*28*t-k*1.3),0]},K.at((x,b,z)=>smooth(-.33,-.42,z)*smooth(.19,.14,b)*smooth(-.34,-.3,b)*max(0,1-abs(clamp(b,-.22,.06)-y)/.14)))
   fins(K,'Ear fin','Head',[.2,.33,.02],(x,y,z)=>smooth(.225,.31,x)*smooth(.14,.19,y)*smooth(.5,.46,y)*smooth(.14,.1,abs(z)),(t,s)=>[0,s*.30*sin(w*28*t+s),0])
   return K.done({t:t=>[.01*sin(w*t),.03*sin(w*2*t),.012*sin(w*t+1)],r:t=>[.035*sin(w*2*t+.6),.05*sin(w*t),.03*sin(w*t+.4)]})}],
 'bigfin-reef-squid':['Rippling fins and drifting arms',8,K=>{const w=K.w,b=8,zs=[-.1,-.36,-.6,-.82],root=z=>.215-.15*smooth(-.5,-.9,z);K.base([0,-.02,.2])
   K.joint('Mantle','Body',[0,-.01,-.02],{s:t=>{const p=.035*sin(w*4*t);return [1+p,1+p,1-.4*p]}},K.at((x,y,z)=>smooth(.12,-.12,z)))
   zs.forEach((z0,k)=>fins(K,'Fin'+k+' ','Mantle',[root(z0)-.02,-.07,z0],(x,y,z)=>smooth(root(z),root(z)+.15,x)*smooth(.1,-.02,z)*max(0,1-abs(clamp(z,zs[3],zs[0])-z0)/.25),(t,s)=>[0,0,s*.34*sin(w*b*t-k*1.35)]))
   K.joint('Arms','Body',[0,-.06,.36],{r:t=>[.06*sin(w*2*t),.05*sin(w*t),.03*sin(w*2*t)]},K.at((x,y,z)=>smooth(.32,.52,z)))
   K.joint('Arm tips','Arms',[0,-.08,.6],{r:t=>[.11*sin(w*2*t-1),.10*sin(w*t-.8),0]},K.at((x,y,z)=>smooth(.5,.8,z)))
   return K.done({t:t=>[.01*sin(w*t),.02*sin(w*2*t),-.03*sin(w*4*t)],r:t=>[.03*sin(w*2*t+1),.03*sin(w*t),.02*sin(w*t+2)]})}],
 'bluespotted-stingray':['Gliding on a wave along the disc',8,K=>{const w=K.w,b=6,zs=[.72,.46,.2,-.04];K.base([0,-.02,.35])
   K.spine(swish(K,3,[[-.18,0,.05,0,.1],[-.45,-.01,.08,.8],[-.7,-.02,.10,1.6]]))
   zs.forEach((z0,k)=>fins(K,'Disc'+k+' ','Body',[.26,-.05,z0],(x,y,z)=>smooth(.25,.62,x)*max(0,1-abs(clamp(z,zs[3],zs[0])-z0)/.27),(t,s)=>[0,0,s*(.36*sin(w*b*t-k*1.15)+.03)]))
   return K.done({t:t=>[0,.02*sin(w*2*t),.01*sin(w*t)],r:t=>[.02*sin(w*2*t+1),.02*sin(w*t),.025*sin(w*t+1)]})}],
 'peacock-flounder':['Low glide with rippling edge fins',8,K=>{const w=K.w,b=5,zs=[.5,.17,-.17,-.5],up=(a,l)=>({r:t=>[a*sin(w*b*t-l),0,0]});K.base([0,-.05,.4])
   K.spine([[.15,-.05,up(.03,0),.2],[-.2,-.05,up(.06,.9),.18],[-.5,-.05,up(.09,1.8),.14],[-.7,-.05,up(.16,2.5),.06]])
   zs.forEach((z0,k)=>fins(K,'Edge'+k+' ',k<1?'Body':'Spine'+(k-1),[.38,-.05,z0],(x,y,z)=>smooth(.32,.62,x)*max(0,1-abs(clamp(z,zs[3],zs[0])-z0)/.34),(t,s)=>[0,0,s*.13*sin(w*b*t-k*1.2)]))
   return K.done({t:t=>[0,.014*sin(w*b*t+.8),0],r:t=>[-.02*sin(w*b*t+.4),.015*sin(w*t),.015*sin(w*2*t)]})}],
 ...Object.fromEntries(Object.entries({
   'hawksbill-turtle':['Wing strokes over the reef',12,4,.38,[.80,-.40,.0],.62,[.5,-.36,-.93],.40,[0,.05,.40],.34,.54],
   'baby-sea-turtle':['Hurried first strokes',8,6,.42,[.88,-.38,-.06],.70,[.5,-.30,-.93],.40,[0,.03,.30],.2,.44]
 }).map(([k,[name,L,b,amp,fore,fl,hind,hl,neck,n0,n1]])=>[k,[name,L,K=>{const w=K.w;K.base([0,-.05,0])
   K.joint('Neck','Body',neck,{r:t=>[.05*sin(w*b*t+.5),.10*sin(w*t),0]},K.at((x,y,z)=>smooth(n0,n1,z)))
   // Down stroke with the leading edge low, recovery with it high.
   for(const s of sides){K.limb('Fore'+s,'Body',[s*fore[0],fore[1],fore[2]],fl,[{r:t=>[.20*cos(w*b*t),s*.12*cos(w*b*t),s*(amp*sin(w*b*t)+.12)]},{r:t=>[.10*cos(w*b*t-.6),0,s*.45*amp*sin(w*b*t-.9)]}])
     K.limb('Hind'+s,'Body',[s*hind[0],hind[1],hind[2]],hl,[{r:t=>[.05*sin(w*b*t),s*.12*sin(w*b/2*t+s),s*.09*sin(w*b*t+1)]}])}
   return K.done({t:t=>[0,-.035*sin(w*b*t-.5),.02*cos(w*b*t)],r:t=>[-.045*sin(w*b*t+.4),.02*sin(w*t),.05*sin(w*t+1)]})}]])),
 'grazing-turtle':['Pulling at the seagrass',10,K=>{const w=K.w,tug=t=>hold(t,1.2,1.9,2.2,2.6)+hold(t,3.2,3.9,4.2,4.6)+hold(t,6.6,7.4,7.7,8.2);K.base([0,-.05,0])
   K.joint('Neck','Body',[0,.02,.42],{r:t=>[-.07*tug(t)+.015*sin(w*2*t),.05*sin(w*t)*(1-tug(t)),.05*tug(t)*sin(w*8*t)]},K.at((x,y,z)=>smooth(.34,.60,z)*(1-smooth(-.31,-.43,y)*smooth(.7,.78,z))))
   // Chewing: the chin behind the beak moves back and forth while the turtle pulls.
   K.joint('Chin','Neck',[0,-.22,.66],{r:t=>[.17*(.5-.5*cos(w*8*t))*(.35+.65*tug(t)),0,0]},K.at((x,y,z)=>{const line=.70+(-.2-y)*.48;return smooth(line+.006,line-.018,z)*smooth(-.17,-.30,y)*smooth(.55,.66,z)*smooth(.16,.1,abs(x))}))
   for(const s of sides){K.limb('Fore'+s,'Body',[s*.77,-.41,.0],.58,[{r:t=>[.04*sin(w*3*t+s),s*.05*sin(w*2*t+s),s*(.05*sin(w*3*t+s)+.03)]}]);K.limb('Hind'+s,'Body',[s*.55,-.41,-.93],.46,[{r:t=>[.03*sin(w*2*t-s),s*.04*sin(w*2*t),s*.04*sin(w*3*t+2*s)]}])}
   return K.done({t:t=>[0,.012*sin(w*2*t),-.012*tug(t)],r:t=>[-.012*tug(t)+.008*sin(w*2*t),0,.012*sin(w*t)]})}],
 ...Object.fromEntries([['banded-snake-eel','Winding search over the sand',8,5,1],['sea-snake','Winding swim with a paddle tail',8,5,1.12]].map(([k,name,L,b,g])=>[k,[name,L,K=>{const w=K.w,zs=[.5,.3,.1,-.1,-.3,-.5,-.7];K.base([0,-.02,.65])
   K.spine(zs.map((z,i)=>[z,-.02,{r:t=>[0,g*(.075+.028*i)*sin(w*b*t-i*.95),0]},.13]))
   if(k==='banded-snake-eel')for(const s of sides)K.limb('Pectoral'+s,'Body',[s*.245,-.09,.55],.14,[{r:t=>[0,s*.3*sin(w*12*t+s*.4),s*.2*cos(w*12*t)]}],{blend:.6})
   return K.done({t:t=>[.03*sin(w*b*t+1.9),.01*sin(w*2*t),0],r:t=>[.015*sin(w*2*t),.10*sin(w*b*t+1.0),.02*sin(w*t)]})}]]))
}

// Lift toward +y and sideways turn for something that points away from the center at angle a.
const tilt=(up,a,turn=0)=>[-up*cos(a),turn,up*sin(a)]
// Slugs: the skirt ripples, the body stretches as it creeps, feelers and gills sway.
function slug({X,horn,gill,cerata,feelers}){return K=>{const w=K.w,b=4;K.base([0,-.2,0])
 K.joint('Front','Body',[0,-.2,.2],{t:t=>[0,0,.022*sin(w*b*t)],r:t=>[0,.05*sin(w*t),0]},K.at((x,y,z)=>smooth(.0,.6,z)))
 K.joint('Rear','Body',[0,-.2,-.2],{t:t=>[0,0,.022*sin(w*b*t-1.6)],r:t=>[0,-.05*sin(w*t-.8),0]},K.at((x,y,z)=>smooth(-.0,-.6,z)))
 // Skirt sectors follow one wave that runs from tail to head on both sides.
 K.ring('Skirt','Body',[0,-.22,0],12,.72,(a)=>({r:t=>tilt(.13*sin(w*b*t+2.6*cos(a)),a)}),(r,x,y,z)=>smooth(.7,1,r)*(cerata?smooth(-.08,-.18,y):smooth(.1,-.05,y)),{X,Z:.95})
 if(cerata)[.22,-.12,-.46].forEach((z0,k)=>K.joint('Cerata'+k,'Body',[0,-.08,z0],{r:t=>[.10*sin(w*3*t-k*.9),0,.09*sin(w*2*t-k*.8)]},K.at((x,y,z)=>smooth(-.12,.12,y)*smooth(.46,.36,z)*max(0,1-abs(clamp(z,-.46,.22)-z0)/.34))))
 const [hx,hy,hz]=horn;for(const s of sides)K.joint('Horn'+s,'Front',[s*hx,hy,hz],{r:t=>[.13*sin(w*3*t+s*.5),0,s*.11*sin(w*2*t+s)]},K.at((x,y,z)=>smooth(.025,.095,x*s)*smooth(hy,hy+.12,y)*smooth(hz-.2,hz-.14,z)))
 if(gill){const [gy,gz,gs]=gill;K.joint('Gills','Rear',[0,gy,gz],{r:t=>[.07*sin(w*2*t),.05*sin(w*t),.06*sin(w*2*t+1)],s:t=>{const p=1+.06*sin(w*3*t);return [p,1,p]}},K.at((x,y,z)=>smooth(gy+.03,gy+.15,y)*smooth(gs,gs-.09,z)))}
 if(feelers)for(const s of sides)K.limb('Feeler'+s,'Front',[s*feelers[0],feelers[1],feelers[2]],feelers[3],[{r:t=>[.12*sin(w*2*t+s*.7),s*.14*sin(w*3*t+s),0]}],{blend:.6})
 return K.done({t:t=>[0,.004*sin(w*b*t),.02*sin(w*b*t-.8)]})}}
// Stars: slow, one arm after the other feels its way.
const star=(z,offset,R)=>K=>{const w=K.w;K.base([0,-.1,z])
 const lift=(t,k)=>Math.pow(.5-.5*cos(w*t-k*2*PI*2/5),2)
 K.ring('Arm',"Body",[0,-.1,z],5,.33,(a,k)=>({r:t=>tilt(.09*lift(t,k),a,.05*sin(w*t-k*2.5))}),r=>smooth(.26,.55,r),{offset})
 K.ring('Tip',k=>'Arm'+k,[0,-.12,z],5,.62,(a,k)=>({r:t=>tilt(.30*lift(t-.4,k),a,.07*sin(w*t-k*2.5-.6))}),r=>smooth(.56,R,r),{offset})
 return K.done({})}
// Every tentacle bends on its own, in one slow current.
const tentacles=(K,groups,parent,reach,make,o)=>groups.forEach((g,k)=>K.limb('Tentacle'+k+' ',parent,{points:g.points},reach,make(Math.atan2(g.at[0],g.at[2]),g.at,k),o))
const current=(w,at,amp,b=2)=>[{r:t=>[amp*sin(w*b*t-2*at[2]+1),0,amp*sin(w*b*t+2.2*at[0])]},{r:t=>[1.3*amp*sin(w*b*t-2*at[2]+.1),0,1.3*amp*sin(w*b*t+2.2*at[0]-.9)]}]
Object.assign(M,{
 crab:['Walking in place, claws feeling ahead',8,K=>{const w=K.w,b=6;K.base([0,-.05,0])
   const legs=[[.80,-.54,.2],[.89,-.54,-.37],[.62,-.54,-.85]]
   for(const s of sides){legs.forEach(([x,y,z],k)=>{const q=k*PI+(s>0?0:PI)+k*.35,up=t=>{const v=sin(w*b*t+q);return .5*(v+Math.sqrt(v*v+.06))}
       K.limb('Leg'+k+s,'Body',[s*x,y,z],.62,[{r:t=>[0,-s*.10*cos(w*b*t+q),s*.13*up(t)]},{r:t=>[0,-s*.05*cos(w*b*t+q),s*.12*up(t)]}],{blend:.4})})
     K.limb('Claw'+s,'Body',[s*.12,-.52,.87],.95,[{r:t=>[-.05+.07*sin(w*2*t+s*1.1),s*.06*sin(w*t+s),0]},{r:t=>[.09*sin(w*2*t+s*1.1-.7),s*.08*sin(w*2*t+s),0]}],{blend:.35})
     K.joint('Maxilliped'+s,'Body',[s*.12,-.05,.36],{r:t=>[0,s*.13*(.5-.5*cos(w*5*t+(s>0?0:.5))),0]},K.at((x,y,z)=>smooth(0,.04,x*s)*smooth(.19,.14,x*s)*smooth(-.01,-.05,y)*smooth(-.25,-.2,y)*smooth(.33,.4,z)))}
   return K.done({t:t=>[.012*sin(w*b*t),.010*sin(w*2*b*t),0],r:t=>[0,.012*sin(w*2*t),.014*sin(w*b*t+.6)]})}],
 'banded-coral-shrimp':['Waving its long white feelers',8,K=>{const w=K.w,b=5;K.base([0,-.05,.05])
   K.joint('Abdomen','Body',[0,.0,-.22],{r:t=>[.05*sin(w*2*t),.02*sin(w*t),0]},K.at((x,y,z)=>smooth(-.18,-.42,z)))
   K.joint('Tail fan','Abdomen',[0,-.1,-.62],{r:t=>[.12*sin(w*2*t-.8),0,0]},K.at((x,y,z)=>smooth(-.56,-.74,z)))
   const legs=[[.42,-.44,.32],[.53,-.44,.17],[.58,-.44,-.08],[.43,-.44,-.33]]
   for(const s of sides){
     legs.forEach(([x,y,z],k)=>{const q=k*2.2+(s>0?0:PI);K.limb('Leg'+k+s,'Body',[s*x,y,z],.42,[{r:t=>[0,-s*.10*cos(w*b*t+q),s*.09*(1+sin(w*b*t+q))/2]}],{blend:.5})})
     K.limb('Claw'+s,'Body',[s*.14,-.42,.93],.95,[{r:t=>[-.04+.07*sin(w*2*t+s),s*.05*sin(w*t+s),0]},{r:t=>[.07*sin(w*2*t+s-.6),s*.06*sin(w*2*t+s),0]}])
     K.limb('Antenna'+s,'Body',[s*.74,.2,-.63],1.15,[{r:t=>[.06*sin(w*2*t+s*.6),s*.09*sin(w*t+s*.8),s*.05*sin(w*2*t)]},{r:t=>[.05*sin(w*2*t+s*.6-.7),s*.10*sin(w*t+s*.8-.6),0]},{r:t=>[.06*sin(w*2*t+s*.6-1.4),s*.14*sin(w*t+s*.8-1.2),0]}],{blend:.5})}
   K.joint('Antennules','Body',[0,.15,.34],{r:t=>[.06*sin(w*3*t),.07*sin(w*2*t),0]},K.at((x,y,z)=>smooth(.37,.58,z)*smooth(-.02,.03,y+.45*max(0,z-.45))))
   K.joint('Antennule tips','Antennules',[0,.28,.62],{r:t=>[.10*sin(w*3*t-.9),.10*sin(w*2*t-.8),0]},K.at((x,y,z)=>smooth(.58,.86,z)*smooth(-.02,.03,y+.45*max(0,z-.45))))
   return K.done({t:t=>[0,.008*sin(w*2*t),0],r:t=>[.012*sin(w*2*t+.5),.015*sin(w*t),0]})}],
 kraken:['Looming with coiling arms',10,K=>{const w=K.w;K.base([0,0,.05])
   K.joint('Mantle','Body',[0,.2,.05],{r:t=>[.05*sin(w*2*t),.04*sin(w*t),.03*sin(w*t+1)],s:t=>{const p=.03*sin(w*3*t);return [1+p,1+p,1-.4*p]}},K.at((x,y,z)=>smooth(.3,.5,y+.55*max(0,-z))*smooth(.2,-.02,z)))
   K.ring('Arm','Body',[0,-.05,.02],10,.32,(a,k)=>({r:t=>tilt(.10*sin(w*2*t-a*2)+.03,a,.10*sin(w*t+a*3))}),(r,x,y)=>smooth(.24,.52,r)*smooth(.02,-.12,y),{offset:PI/10})
   K.ring('Arm tip',k=>'Arm'+k,[0,-.35,.02],10,.62,(a,k)=>({r:t=>tilt(.20*sin(w*2*t-a*2-1)+.05,a,.16*sin(w*t+a*3-.7))}),(r,x,y)=>smooth(.54,.86,r)*smooth(.0,-.08,y),{offset:PI/10})
   return K.done({t:t=>[0,.02*sin(w*2*t),0],r:t=>[.02*sin(w*2*t+1),.04*sin(w*t),0]})}],
 'moray-eel-in-its-rock-game':['Watching from its cave',10,K=>{const w=K.w,near=K.walk([[0,-.02,.95]],1.25);K.base([0,-.2,-.4])
   const eel=i=>near[i]<9?1:0;K.joints[0]=['Rock',null,[0,-.2,-.4]]
   return neck(K,'Rock',[[.12,-.05,.16],[.4,-.05,.17]],[t=>[.03*sin(w*2*t),.09*sin(w*t),.02*sin(w*t)],t=>[.04*sin(w*2*t-.8),.12*sin(w*t-.7),.03*sin(w*2*t)]],[t=>[0,0,.045*sin(w*t+1)],null],eel,2)}],
 'eel-in-a-rock-hole':['Swaying out of its hole',10,K=>{const w=K.w;K.base([0,-.6,0]);K.joints[0]=['Rock',null,[0,-.6,0]]
   return neck(K,'Rock',[[-.12,-.1,.12],[.15,-.1,.16],[.45,-.08,.17]],[t=>[.04*sin(w*2*t),.03*sin(w*t),.05*sin(w*t)],t=>[.05*sin(w*2*t-.6),.08*sin(w*t-.4),.05*sin(w*t-.5)],t=>[.06*sin(w*2*t-1.2),.14*sin(w*t-.9),.04*sin(w*t-1)]],[],null,1)}],
 jellyfish:['Pulsing upward',6,K=>{const w=K.w,b=3,p=t=>{const u=(b*t/K.length)%1;return u<.38?smooth(0,.38,u):1-smooth(.38,1,u)},R=(x,z)=>hypot(x,z);K.base([0,.5,0])
   K.joint('Bell','Body',[0,.62,0],{s:t=>{const q=p(t);return [1-.17*q,1+.10*q,1-.17*q]}},K.at((x,y,z)=>smooth(.74,.05,y)))
   K.ring('Fringe','Bell',[0,.02,0],12,.9,a=>({r:t=>tilt(-.38*p((t-.18+K.length)%K.length)+.16,a,.05*sin(w*2*t+a))}),(r,x,y)=>smooth(.7,.8,r)*smooth(.03,-.08,y))
   K.joint('Mouth arms','Body',[0,.2,0],{r:t=>[.06*sin(w*t),0,.06*sin(w*t+1.3)],t:t=>[0,-.03*p((t-.2+K.length)%K.length),0]},K.at((x,y,z)=>smooth(.17,-.02,y)*smooth(.66,.56,R(x,z))))
   K.ring('Mouth arm','Mouth arms',[0,-.25,0],4,.22,(a,k)=>({r:t=>tilt(.12*sin(w*b*t-1.6)+.05*sin(w*t+k),a,.12*sin(w*t+k*1.6))}),(r,x,y)=>smooth(-.15,-.5,y)*smooth(.66,.56,r)*smooth(.02,.1,r),{offset:PI/4})
   return K.done({t:t=>[.01*sin(w*t),.05*sin(w*b*t-1.9),0],r:t=>[.03*sin(w*t),0,.03*sin(w*t+1.2)]})}],
 'long-spined-sea-urchin':['Spines feeling around',8,K=>{const w=K.w;K.base([0,-.3,.1])
   K.joint('Top spines','Body',[0,.0,.08],{r:t=>[.06*sin(w*2*t),0,.06*sin(w*2*t+1.4)]},K.at((x,y,z)=>smooth(.03,.24,y)*smooth(.62,.48,hypot(x,z-.08))))
   K.ring('Spines','Body',[0,-.28,.1],12,.42,(a,k)=>({r:t=>tilt(.09*sin(w*3*t+k*2.1),a,.10*sin(w*2*t+k*2.6))}),(r,x,y)=>smooth(.4,.62,r)*(1-smooth(.03,.24,y)*smooth(.62,.48,r)))
   return K.done({})}],
 starfish:['Feeling arm by arm',12,star(-.12,0,.92)],
 'blood-star':['Feeling arm by arm',12,star(0,PI/5,.92)],
 // Real giant clams rest open. The mantle ripples, the siphon breathes, a small shadow makes it flinch. A large one makes it
 // close to the shape on the concept sheet: a narrow shell, both halves of the mantle bulging up and meeting in one line.
 'giant-clam':['Mantle rippling, closing at a shadow',14,K=>{const w=K.w,n=K.n,HY=-.42,C=16,Z0=-.84,DZ=1.68/(C-1),KEEP=.62
   const shut=t=>max(.16*hold(t,1.8,2.05,2.3,3.6),hold(t,5,5.6,9.4,12.8)),calm=t=>1-shut(t);K.base([0,-.45,0])
   const blue=[];for(let i=0;i<n;i++){const c=K.color(i);if(P(K,i,1)>-.33&&c[2]>c[0]+12&&c[1]>50)blue.push(i)}
   // Brown spots inside the blue belong to the mantle too. inner grows from its rim to the shell.
   const near=K.walk(blue,.05),other=[];for(let i=0;i<n;i++)if(near[i]>.045)other.push(i);const inner=K.walk(other,.17)
   // Half width of the mantle along the clam.
   const M=85,bin=z=>clamp((z+.85)/.02,0,M-1.001),wide=new Float64Array(M).fill(.03);for(const i of blue){const k=Math.round(bin(P(K,i,2)));wide[k]=max(wide[k],abs(P(K,i,0)))}
   const even=(q,r)=>Float64Array.from(q,(_,k)=>{let s=0,c=0;for(let j=max(0,k-r);j<=min(q.length-1,k+r);j++){s+=q[j];c++}return s/c}),rim=even(wide,2),half=z=>{const u=bin(z),k=Math.floor(u);return rim[k]+(rim[k+1]-rim[k])*(u-k)}
   const at=k=>Z0+k*DZ,share=(i,z)=>min(1,abs(P(K,i,0))/half(z))
   // Height of the mantle in the middle, halfway and at the rim of each slice.
   const height=(lo,hi)=>{const s=new Float64Array(C),c=new Float64Array(C);for(const i of blue){const z=P(K,i,2),u=share(i,z),k=clamp(Math.round((z-Z0)/DZ),0,C-1);if(u>=lo&&u<=hi){s[k]+=P(K,i,1);c[k]++}}for(let k=0;k<C;k++)s[k]=c[k]?s[k]/c[k]:NaN;for(let k=1;k<C;k++)if(isNaN(s[k]))s[k]=s[k-1];for(let k=C-2;k>=0;k--)if(isNaN(s[k]))s[k]=s[k+1];return even(s,1)}
   const low=height(0,.12),mid=height(.4,.6),top=height(.88,1),angle=Array.from({length:C},(_,k)=>{const r=half(at(k)),d=top[k]-HY;let q=0;while(q<.8&&r*cos(q)-d*sin(q)>KEEP*r)q+=.002;return q})
   const turn=even(angle,1),rise=k=>half(at(k))*sin(turn[k])-(top[k]-HY)*(1-cos(turn[k])),room=k=>smooth(.1,.45,half(at(k)))
   const dome=even(Float64Array.from({length:C},(_,k)=>max(top[k]+rise(k)+.12,mid[k]+.10)),1)
   const wave=(t,k,s)=>calm(t)*sin(w*3*t-k*.5-(s>0?0:.9))
   for(let k=0;k<C;k++){const up=room(k)*(dome[k]-mid[k]),deep=room(k)*(dome[k]-.17-low[k])
     K.joint('Middle'+k,'Body',[0,.1,at(k)],{t:t=>[0,deep*shut(t),0],s:t=>[(1-.9*shut(t))*(1+.24*calm(t)*sin(w*4*t)),1,1]},()=>0)
     for(const s of sides){K.joint('Mantle'+s+k,'Body',[0,.2,at(k)],{t:t=>[0,.05*wave(t,k,s)*room(k)+up*shut(t),0],s:t=>[1-(1-KEEP)*shut(t),1,1]},()=>0)
       K.joint('Shell'+s+k,'Body',[0,HY,at(k)],{r:t=>[0,0,s*(turn[k]*shut(t)+.03*calm(t)*sin(w*3*t)*room(k))]},()=>0)}}
   // Middle, mantle and rim, each cut into slices along the clam. A point lies between four of them. The keel stays.
   return {...K.done({}),weights:i=>{const x=P(K,i,0),y=P(K,i,1),z=P(K,i,2),s=x<0?-1:1,r=half(z),u=min(1,abs(x)/r),part=smooth(-.5,-.3,y),over=smooth(0,.15,min(inner[K.weld[i]],1)),firm=smooth(0,1,min(1,abs(x)/min(.2,r))),q=clamp((z-Z0)/DZ,0,C-1.001),k=Math.floor(q),v=q-k
     const mdl=u<.5?1-smooth(0,.5,u):0,shl=over*(u>.5?smooth(.5,1,u):0)+(1-over)*firm,o={Body:1-part+part*(1-over)*(1-firm)},put=(name,f)=>{if(f>0){o[name+k]=part*f*(1-v);o[name+(k+1)]=part*f*v}}
     put('Middle',over*mdl);put('Mantle'+s,over*(1-mdl-(u>.5?smooth(.5,1,u):0)));put('Shell'+s,shl);return o}}}],
 'nembrotha-kubaryana':['Creeping with a rippling skirt',10,slug({X:.5,horn:[.2,.05,.62],gill:[.03,-.42,-.25]})],
 'chromodoris-annae':['Creeping with a rippling skirt',10,slug({X:.51,horn:[.19,-.02,.67],gill:[.06,-.45,-.24]})],
 'phyllidia-varicosa':['Creeping with a rippling skirt',10,slug({X:.49,horn:[.17,-.12,.72],gill:[.07,-.36,-.24]})],
 'hypselodoris-bullocki':['Creeping with a rippling skirt',10,slug({X:.49,horn:[.19,.02,.68],gill:[.06,-.5,-.36]})],
 'coryphellina-exoptata':['Creeping with waving plumes',10,slug({X:.3,horn:[.12,.0,.55],cerata:true,feelers:[.3,-.25,.95,.36]})],
 'thecacera-pacifica':['Creeping with a rippling skirt',10,slug({X:.52,horn:[.2,-.02,.67],gill:[.05,-.42,-.25],feelers:[.25,-.32,.94,.22]})],
 // Only the polyps wave in the current. Stem and cap are firm (owner comment, confirmed by aquarium descriptions).
 'toadstool-leather-coral':['Polyps waving in the current',10,K=>{const w=K.w,n=K.n,C=.05,side=48,at=v=>clamp(Math.floor((v+1.2)/C),0,side-1),sum=new Float64Array(side*side),count=new Float64Array(side*side);K.base([0,-.6,-.05])
   // Height of the dark cap, filled in below the yellow parts. What rises above it is a polyp.
   for(let i=0;i<n;i++){const y=P(K,i,1);if(y<-.35||K.up(i)<.25)continue;const c=K.color(i);if(c[0]-c[2]<50&&c[0]+c[1]+c[2]<330){const k=at(P(K,i,0))*side+at(P(K,i,2));sum[k]+=y;count[k]++}}
   let cap=Float64Array.from(sum,(s,k)=>count[k]>3?s/count[k]:NaN),all=cap.filter(v=>v===v);const mean=all.reduce((s,v)=>s+v,0)/all.length,known=cap.map(v=>v===v?1:0);cap=cap.map(v=>v===v?v:mean)
   for(let r=0;r<900;r++){const next=cap.slice();for(let x=1;x<side-1;x++)for(let z=1;z<side-1;z++){const k=x*side+z,m=(cap[k-1]+cap[k+1]+cap[k-side]+cap[k+side])/4;next[k]=known[k]?.5*cap[k]+.5*(r<3?m:cap[k]):m}cap=next}
   const rise=i=>{const x=(P(K,i,0)+1.2)/C-.5,z=(P(K,i,2)+1.2)/C-.5,a=clamp(Math.floor(x),0,side-2),b=clamp(Math.floor(z),0,side-2),u=x-a,v=z-b,k=a*side+b;return P(K,i,1)-((1-u)*((1-v)*cap[k]+v*cap[k+1])+u*((1-v)*cap[k+side]+v*cap[k+side+1]))}
   const h=new Float32Array(n),tips=[];for(let i=0;i<n;i++){h[i]=P(K,i,1)>-.35?rise(i):0;if(h[i]>.075)tips.push(i)}
   const heads=[];for(const i of tips.sort((a,b)=>h[b]-h[a]))if(!heads.some(p=>hypot(p[0]-P(K,i,0),p[2]-P(K,i,2))<.1))heads.push([P(K,i,0),P(K,i,1)-h[i],P(K,i,2),K.weld[i]])
   // Each point follows the polyp nearest along the skin. Where polyps touch, up to four share it, so nothing switches suddenly.
   const who=new Int16Array(4*n).fill(-1),far=new Float32Array(4*n).fill(9),part=new Float32Array(4*n)
   heads.forEach((p,k)=>{const d=K.walk([p[3]],.4);for(let i=0;i<n;i++){const q=d[K.weld[i]];if(q>=far[4*i+3])continue;let j=4*i+3;while(j>4*i&&far[j-1]>q){far[j]=far[j-1];who[j]=who[j-1];j--}far[j]=q;who[j]=k}})
   // Every tentacle ends in a pale tip. Drooping ones barely rise above the cap, but must follow their polyp too.
   const pale=[];for(let i=0;i<n;i++)if(h[i]>.045){const c=K.color(i);if(c[2]>120&&c[0]>190&&c[0]-c[2]<110)pale.push(K.weld[i])}
   const tip=K.walk(pale,.1);
   for(let i=0;i<n;i++){const f=who[4*i]<0?0:max(smooth(.02,.11,h[i]),smooth(.06,.02,tip[K.weld[i]])*smooth(.01,.05,h[i]));let sum=0;for(let j=4*i;j<4*i+4;j++)sum+=part[j]=who[j]<0?0:max(0,.08-far[j]+far[4*i])**2;for(let j=4*i;j<4*i+4;j++)part[j]*=f/sum}
   heads.forEach((p,k)=>{const q=2.2*p[0]+1.5*p[2],o=k*2.4;K.joint('Polyp'+k,'Body',p.slice(0,3),{r:t=>[.20*sin(w*2*t-q)+.07*sin(w*3*t+o),0,.24*sin(w*2*t-q+.7)+.07*sin(w*3*t+o+1.5)]},i=>{let own=0,later=0;for(let j=4*i;j<4*i+4;j++)if(who[j]===k)own=part[j];else if(who[j]>k)later+=part[j];return own?own/(1-later):0})})
   return K.done({})}],
 'carnation-tree-coral':['Swaying in the current',10,K=>{const w=K.w;K.base([0,-.7,0])
   K.joint('Trunk','Body',[0,-.5,0],{r:t=>[.03*sin(w*t),0,.045*sin(w*t+.8)]},K.at((x,y)=>smooth(-.55,.0,y)))
   K.joint('Crown','Trunk',[0,.1,.0],{r:t=>[.045*sin(w*2*t),0,.05*sin(w*t-.2)]},K.at((x,y)=>smooth(.12,.5,y)))
   K.ring('Branch','Trunk',[0,-.1,-.05],8,.3,a=>({r:t=>tilt(.075*sin(w*2*t-1.8*sin(a)-1.2*cos(a)),a,.03*sin(w*t+a))}),(r,x,y)=>smooth(.28,.75,r)*smooth(-.55,-.42,y))
   return K.done({})}],
 'pulsing-xenia':['Opening and closing its hands',8,K=>{const w=K.w,b=4;K.base([0,-.5,0])
   // Neighbours are grown together at the tips, so the pulse runs through the colony as a wave.
   const g=K.tips(.17);tentacles(K,g,'Body',.33,(a,at,k)=>{const q=2.4*at[0]+1.7*at[2]-1.5*at[1],p=t=>.5-.5*cos(w*b*t+q+.5*sin(w*b*t+q));return [{r:t=>[.05*sin(w*2*t-2*at[2]),0,.05*sin(w*2*t+2*at[0])]},{s:t=>{const v=p(t);return [1-.14*v,1+.03*v,1-.14*v]},r:t=>[.06*sin(w*2*t-2*at[2]-.8),0,.06*sin(w*2*t+2*at[0]-.8)]}]},{blend:.5})
   return K.done({})}],
 // The crowns sway. At a shadow they fold up and whip into the tube, the horned lid closes it. They rise folded and open last.
 'christmas-tree-worm':['Swaying, whipping into the tube, unfolding',14,K=>{const w=K.w,down=t=>hold(t,6,6.3,8.7,11.4),fold=t=>hold(t,5.92,6.15,9.4,13.2),calm=t=>1-fold(t);K.base([0,-.55,-.07])
   const lid=K.walk([[.103,-.396,.111],[.221,-.477,.111]],.24),horn=i=>smooth(.19,.14,lid[K.weld[i]]),own=i=>smooth(.18,.2,lid[K.weld[i]]),mix=(a,b,t)=>a+(b-a)*t
   // The stems grow over the rim. Inside the tube they need less room than the opening, so nothing sticks out.
   K.joint('Root','Body',[-.01,-.53,-.07],{s:t=>{const x=1-.58*down(t);return [x,1,x]},t:t=>[0,-.012*down(t),0]},K.at((x,y,z)=>smooth(.128,.150,hypot(x+.01,z+.07))*smooth(-.585,-.565,y)))
   // The red foot of the lid on the outside of the tube slips over the rim as well.
   const red=[];for(let i=0;i<K.n;i++){const c=K.color(i);if(P(K,i,1)<-.49&&P(K,i,0)>0&&lid[K.weld[i]]<9&&c[0]>c[1]*1.7&&c[0]>c[2]*1.7)red.push(K.weld[i])}
   const foot=K.walk(red,.06);K.joint('Foot','Body',[.072,-.51,.012],{s:t=>{const x=1-.93*down(t);return [x,x,x]}},i=>smooth(.055,.004,foot[K.weld[i]]))
   K.joint('Lid','Body',[.07,-.51,.05],{r:t=>[-.62*down(t)+.03*calm(t)*sin(w*2*t),0,.72*down(t)+.04*calm(t)*sin(w*3*t)],t:t=>[-.075*down(t),.02*down(t),-.10*down(t)]},horn)
   // Folded plumes lie flat in the opening, a golden disc below the horns.
   for(const s of sides){const side=(f,x)=>x*s>0||(x===0&&s>0)?f:0,sway=(t,late,amp)=>calm(t)*amp*sin(w*2*t-late-(s>0?0:.7)),slim=(t,flat)=>mix(1-.7*fold(t),flat,down(t))
     K.joint('Crown'+s,'Body',[-.01,-.515,-.07],{s:t=>[slim(t,.108),1-.965*down(t),slim(t,.185)],t:t=>[0,.004*down(t),-.014*down(t)],r:t=>[sway(t,0,.03),0,sway(t,.6,.035)]},i=>{const x=P(K,i,0),y=P(K,i,1),z=P(K,i,2);return side(max(smooth(-.515,-.49,y)*smooth(.07,.1,hypot(x+.01,z+.07)),smooth(.2,.23,hypot(x+.01,z+.07)))*own(i),x)})
     ;[[-.22,.45],[.08,.46],[.36,.48]].forEach(([y0,x0],k)=>K.joint('Tier'+s+k,k?'Tier'+s+(k-1):'Crown'+s,[s*x0,y0,0],{r:t=>[sway(t,.8+.7*k,.045),s*(.5*fold(t)*(1-down(t))+.05*calm(t)*sin(w*3*t-k)),sway(t,1.4+.7*k,.05)]},K.at((x,y)=>side(smooth(y0-.13,y0+.15,y),x))))}
   return K.done({})}],
 // In calm water the arms reach out all around while the claws hold on. Slowly, one after the other, they curl in toward the mouth.
 'feather-star':['Arms drifting, one after the other curling in to feed',12,K=>{const w=K.w,Y=-.33;K.base([0,-.45,0])
   const curl=(t,a,late)=>Math.pow(.5+.5*cos(w*t-a-late),3),far=(r,y)=>hypot(r,y-Y),arms=(r,x,y)=>smooth(-.34,-.2,y)
   K.joint('Crown','Body',[0,Y,0],{r:t=>[.035*sin(w*t),.03*sin(w*t+1),.045*sin(w*t+.8)]},K.at((x,y)=>smooth(-.32,.1,y)))
   K.ring('Arm','Crown',[0,-.12,0],10,.2,a=>({r:t=>tilt(.085*sin(w*2*t-1.7*sin(a)-1.1*cos(a))+.34*curl(t,a,0),a,.035*sin(w*2*t+2*a))}),(r,x,y)=>arms(r,x,y)*smooth(.2,.62,far(r,y)))
   K.ring('Tip',k=>'Arm'+k,[0,.2,0],10,.55,a=>({r:t=>tilt(.15*sin(w*2*t-1.7*sin(a)-1.1*cos(a)-.9)+.95*curl(t,a,.35),a,.05*sin(w*3*t+3*a))}),(r,x,y)=>arms(r,x,y)*smooth(.55,1.05,far(r,y)))
   return K.done({})}],
 'sea-whips':['Bending with the current',10,K=>{const w=K.w,tips=[[-.15,.76],[.39,.7],[.70,.37],[.94,.10],[.58,-.15],[.39,-.33],[-.5,.6],[-.87,.24],[-.94,-.15],[-.11,.41]];K.base([-.4,-.65,.05])
   K.joint('Fan','Body',[-.4,-.58,.05],{r:t=>[.05*sin(w*t),.03*sin(w*t+1),.03*sin(w*2*t)]},K.at((x,y)=>smooth(-.6,-.1,y+.35*abs(x+.4))))
   tips.forEach(([x,y],k)=>K.limb('Whip'+k+' ','Fan',[x,y,.05],.62,[{r:t=>[.08*sin(w*2*t-1.6*x),0,.05*sin(w*2*t-1.6*x+.6)]},{r:t=>[.14*sin(w*2*t-1.6*x-.9),0,.09*sin(w*2*t-1.6*x-.4)]}],{blend:.6}))
   return K.done({})}],
 'bubble-tip-anemone':['Tentacles drifting in the current',10,K=>{const w=K.w;K.base([0,-.45,0]);tentacles(K,K.tips(.09),'Body',.5,(a,at)=>current(w,at,.11),{blend:.6});return K.done({})}],
 'orange-cup-coral':['Tentacles feeling for food',10,K=>{const w=K.w;K.base([0,-.5,0]);tentacles(K,K.tips(.06),'Body',.24,(a,at,k)=>[{r:t=>{const v=.16*sin(w*2*t+k*1.9);return tilt(v,a,.10*sin(w*2*t+k*2.7))}}],{blend:.65});return K.done({})}],
 'fire-coral':['Polyps opening and closing',10,K=>{const w=K.w;K.base([0,-.7,0]);tentacles(K,K.tips(.15),'Body',.17,(a,at,k)=>{const q=k*2.4;return [{s:t=>{const v=.5-.5*cos(w*3*t+q);return [1-.14*v,1-.14*v,1-.14*v]},r:t=>[.09*sin(w*2*t-2*at[2]),0,.09*sin(w*2*t+2*at[0])]}]},{blend:.6});return K.done({})}],
 'bubble-coral':['Bubbles swelling softly',10,K=>{const w=K.w;K.base([0,-.45,0])
   K.joint('Bubbles','Body',[0,-.35,0],{s:t=>{const p=.02*sin(w*2*t);return [1+.5*p,1+p,1+.5*p]}},K.at((x,y)=>smooth(-.42,-.1,y)))
   K.ring('Cluster','Bubbles',[0,-.2,0],8,.45,(a,k)=>({s:t=>{const p=1+.035*sin(w*2*t+k*2.2);return [p,p,p]},r:t=>tilt(.025*sin(w*2*t+k*2.2+1),a)}),(r,x,y)=>smooth(.2,.6,r)*smooth(-.42,-.25,y))
   return K.done({})}],
 'mushroom-coral':['Soft rim lifting and sinking',12,K=>{const w=K.w;K.base([0,-.4,0])
   K.ring('Rim','Body',[0,.05,0],8,.4,a=>({r:t=>tilt(.055*sin(w*2*t-1.6*sin(a)-cos(a)),a)}),(r,x,y)=>smooth(.32,.95,r)*smooth(-.3,-.15,y))
   return K.done({})}]
})
const P=(K,i,k)=>K.P[3*i+k]
// A neck that reaches out of a rock which itself never moves.
function neck(K,rock,list,turns,shifts,mask,axis){let from=rock;list.forEach(([at,side,half],k)=>{const p=axis===2?[0,side,at]:[0,at,side],m={r:turns[k]};if(shifts[k])m.t=shifts[k]
   K.joint('Neck'+k,from,p,m,i=>smooth(at-half,at+half,K.P[3*i+axis])*(mask?mask(i):1));from='Neck'+k});return K.done({})}
module.exports={kit,MOTIONS:M,smooth,hold}
