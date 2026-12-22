// Small repeatable noise helpers. Nothing here is random between two starts.
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t
export const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
export function random(seed){let s=seed>>>0;return ()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}}
const hash=(x,y,z)=>{let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(z,1274126177);h=Math.imul(h^h>>>13,1103515245);return ((h^h>>>16)>>>0)/4294967296}
const mix=h=>{h=Math.imul(h^h>>>13,1103515245);return ((h^h>>>16)>>>0)/4294967296}
// wrap: repeat after this many cells, 0 for never.
export function noise(x,y,z=0,wrap=0){
 if(!wrap){
   // The same result without helper functions; most of the course is made of this.
   const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z);let u=x-X,v=y-Y,w=z-Z;u=u*u*u*(u*(u*6-15)+10);v=v*v*v*(v*(v*6-15)+10);w=w*w*w*(w*(w*6-15)+10)
   const a=Math.imul(X,374761393),b=Math.imul(X+1,374761393),c=Math.imul(Y,668265263),d=Math.imul(Y+1,668265263),e=Math.imul(Z,1274126177)
   const p=mix(a^c^e),q=mix(a^d^e),k=p+(mix(b^c^e)-p)*u,l=q+(mix(b^d^e)-q)*u,near=k+(l-k)*v;if(w===0)return near
   const g=Math.imul(Z+1,1274126177),r=mix(a^c^g),s=mix(a^d^g),m=r+(mix(b^c^g)-r)*u,n=s+(mix(b^d^g)-s)*u;return near+(m+(n-m)*v-near)*w
 }
 const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z),f=t=>t*t*t*(t*(t*6-15)+10),u=f(x-X),v=f(y-Y),w=f(z-Z),m=i=>wrap?((i%wrap)+wrap)%wrap:i
 const h=(i,j,k)=>hash(m(X+i),m(Y+j),Z+k),q=k=>lerp(lerp(h(0,0,k),h(1,0,k),u),lerp(h(0,1,k),h(1,1,k),u),v)
 return lerp(q(0),q(1),w)
}
export function fbm(x,y,z=0,n=4,wrap=0){let s=0,a=.5,t=0;for(let i=0;i<n;i++){s+=a*noise(x,y,z+i*7,wrap);t+=a;a*=.5;x*=2;y*=2;z*=2;wrap*=2}return s/t}
export const ridge=(x,y,z=0,n=4)=>{let s=0,a=.5,t=0;for(let i=0;i<n;i++){const v=1-Math.abs(2*noise(x,y,z+i*7)-1);s+=a*v*v;t+=a;a*=.5;x*=2.1;y*=2.1;z*=2.1}return s/t}
