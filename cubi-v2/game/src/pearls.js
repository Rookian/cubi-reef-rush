// The pearls mark the best line through the course. s along it, u sideways, h above the seabed.
import {lerp,smooth} from './noise.js'
const {sin,cos,PI}=Math
export const pearls=[],trail=(s,n,step,f)=>{for(let i=0;i<n;i++){const q=s+i*step,[u,h]=f(i/(n-1),q);pearls.push({s:q,u,h,got:false})}}
trail(10,7,1.9,t=>[1.5*sin(t*PI),2.3-.5*sin(t*PI)]);trail(36,8,2.5,t=>[lerp(0,1.6,t),lerp(2.1,4.3,smooth(.15,.8,t))]);trail(58,9,2,t=>[-2.6*sin(t*PI),2.2+1.4*sin(t*PI)]);trail(82,8,2,t=>[lerp(-1,2.4,smooth(0,1,t)),2])
trail(120,8,2,t=>[1.1*sin(t*PI*1.5),2.2]);trail(146,9,2,t=>[0,2+1.9*sin(t*PI)]);trail(165,6,2.2,t=>[-1.2,lerp(3.3,1.4,t)]);trail(190,8,2,t=>[2*sin(t*PI),2.2-.6*sin(t*PI)])
for(let s=226;s<290;s+=2.6){const k=(s-226)/64;pearls.push({s,u:1.5*sin(k*PI*3)*(1-.3*sin(k*PI)),h:2.3+1.1*sin(k*PI*2.5),got:false})}
trail(310,6,2,t=>[lerp(-1,1.5,t),lerp(2,3.2,t)]);for(let s=340;s<406;s+=3)pearls.push({s,u:1.4+.9*sin(s*.06),h:3.1+.8*sin(s*.045),got:false});trail(416,9,2,t=>[1.5*cos(t*6),3.2+1.2*sin(t*6)])
