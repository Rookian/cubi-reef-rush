// Films the loading screen in the real game: Cubi plays in the reef and shows himself from all sides. 24 seconds, 60 pictures
// a second, no visible end. Makes game/loading-wide.mp4 and loading-tall.mp4 with their first pictures (.jpg). Needs ffmpeg.
// Usage: node game/build-loading.cjs [wide|tall] [look|encode]   look: two pictures a second into work/loading, no film. encode: make the film again from the last pictures
const fs=require('node:fs'),path=require('node:path'),{spawnSync,spawn}=require('node:child_process'),{chromium}=require('playwright'),root=path.resolve(__dirname,'..')
// No refresh of the whole picture on the way and the same quality for every picture: otherwise the film twitches.
const EVEN='keyint=infinite:scenecut=0:ipratio=1.0:pbratio=1.0:bframes=2:b-adapt=0'
const FPS=60,SECONDS=24,N=FPS*SECONDS,FADE=FPS,SIZE={wide:[1920,1080],tall:[864,1872]},args=process.argv.slice(2),look=args.includes('look'),again=args.includes('encode'),which=Object.keys(SIZE).filter(k=>!args.some(a=>SIZE[a])||args.includes(k))

// Runs in the page. Cubi's little play, seen from the camera: x right, y up, z toward the camera. yaw 0 looks into the camera,
// negative yaw to the left. A negative pitch lifts the nose.
function direct({tall,SECONDS,FPS}){
 const {cubi,bubbles,camera:c,P,scene}=reef,V=cubi.root.position.constructor,Q=cubi.root.quaternion.constructor,{sin,PI,exp,floor}=Math,TAU=2*PI,DT=1/FPS
 const X=new V(1,0,0),Y=new V(0,1,0),Z=new V(0,0,1),side=tall?.3:1
 //  second  x    y    z     yaw   pitch  roll
 const PLAY=[
  [0,     0,   0,   0,   -.55,  0,    0],
  [2.2,  -.04, .02, .35, -.10,  0,    .20],   // comes closer and tilts his head
  [4.0,   .04, .02, .50,  .08,  .02, -.20],   // to the other side
  [5.6,   .02, 0,   .42,  .10, -.10,  0],     // blows bubbles
  [7.2,   .20, .10, .20,  .75, -.28,  0],     // looks after them
  [9.0,   .62, .24,-.20, 1.65, -.20, -.06],   // and follows: his left side
  [11.0,  .62, .30,-.95, 2.95, -.05, -.12],   // from behind
  [13.0, -.05, .22,-1.25,4.20,  .04, -.12],
  [14.8, -.52, .10,-.80, 5.00,  .02, -.05],   // his right side
  [16.4, -.42, .02,-.30, 5.05,  0,    0],
  [18.0, -.30, .26,-.15, 5.10, -PI,   0],     // a slow somersault
  [19.6, -.16, .02,-.10, 5.20, -TAU,  0],
  [21.4, -.04,-.02, .05, 5.95, -TAU,  .12],   // looks back into the camera, pleased
  [22.8,  0,   0,   .05, 5.85, -TAU, -.06]]
 // Straight lines between the marks, then blurred over time: everything starts and stops softly. A turn goes on into the next round.
 const n=N0=>((N0%PLAY.length)+PLAY.length)%PLAY.length,turn=[0,0,0,0,TAU,-TAU,0],M=SECONDS*FPS
 const raw=k=>{let r=[];for(let i=0;i<M;i++){const t=i*DT;let j=PLAY.length-1;while(PLAY[j][0]>t)j--;const a=PLAY[j],b=PLAY[n(j+1)],last=j===PLAY.length-1,t1=last?SECONDS:b[0],v=last?b[k]+turn[k]:b[k];r.push(a[k]+(v-a[k])*(t-a[0])/(t1-a[0]))}return r}
 const soft=(r,k,s)=>{const w=[],R=floor(s*FPS*3);let sum=0;for(let i=-R;i<=R;i++){const v=exp(-.5*(i/(s*FPS))**2);w.push(v);sum+=v}return r.map((_,i)=>{let v=0;for(let q=-R;q<=R;q++){let m=i+q,round=0;while(m<0){m+=M;round--}while(m>=M){m-=M;round++}v+=w[q+R]*(r[m]+round*turn[k])}return v/sum})}
 const line=[1,2,3,4,5,6].map(k=>soft(raw(k),k,k===4||k===5?.5:.55))
 for(let i=0;i<90;i++)reef.step(1/60);const home=P.at.clone(),q=new Q(),mouth=new V(),dir=new V();home.y+=.3
 return (i,wanted)=>{const f=i%M,t=f/M,sec=f*DT;reef.step(DT*.6);cubi.mixer.setTime(8*((2*t)%1));reef.rest(TAU*t)
   const [x,y,z,yaw,pitch,roll]=line.map(l=>l[f]),r=cubi.root;r.visible=true;r.position.set(home.x+x*side,home.y+y+.022*sin(TAU*7*t),home.z+z)
   r.quaternion.setFromAxisAngle(Y,yaw).multiply(q.setFromAxisAngle(X,pitch+.03*sin(TAU*7*t+1.2))).multiply(q.setFromAxisAngle(Z,roll))
   if(sec>4.7&&sec<6.4&&f%9===0){dir.set(0,.1,1).applyQuaternion(r.quaternion);mouth.set(0,-.06,.5).applyQuaternion(r.quaternion).add(r.position);bubbles.blow(mouth,dir)}
   c.fov=tall?44:34;c.position.set(home.x,home.y+.16,home.z+(tall?3.7:3.0));c.lookAt(home.x,home.y-(tall?.1:.02),home.z);c.updateProjectionMatrix();c.updateMatrixWorld();scene.updateMatrixWorld();if(!wanted)return null;reef.draw(DT)
   return reef.renderer.domElement.toDataURL('image/jpeg',.94)}
}
async function film(browser,name){
 const [width,height]=SIZE[name],dir=path.join(root,'work/loading',name);if(again)return encode(name,dir);fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true})
 const p=await browser.newPage({viewport:{width,height}});p.on('pageerror',e=>console.log(name,e.message))
 await p.goto('http://127.0.0.1:'+server.port+'/?shot&fixed&full');await p.waitForFunction(()=>window.reef||document.querySelector('.failed'),null,{timeout:60000});if(!await p.evaluate(()=>!!window.reef))throw Error('the game did not load')
 await p.evaluate('window.shoot=('+direct+')('+JSON.stringify({tall:name==='tall',SECONDS,FPS})+')')
 for(let i=0;i<N+FADE+2;i++){const wanted=!look||i%30===0&&i<N,data=await p.evaluate(([i,w])=>shoot(i,w),[i,wanted]);if(wanted)fs.writeFileSync(path.join(dir,String(look?i/30:i).padStart(4,'0')+'.jpg'),Buffer.from(data.split(',')[1],'base64'))}
 await p.close();if(!look)encode(name,dir)
}
function encode(name,dir){
 // The end runs on over the beginning. Cubi is in the same place in both, only the reef behind him changes softly.
 const out=path.join(__dirname,'loading-'+name),r=spawnSync('ffmpeg',['-y','-v','error','-framerate',''+FPS,'-start_number',''+N,'-i',dir+'/%04d.jpg','-framerate',''+FPS,'-i',dir+'/%04d.jpg','-filter_complex',
   `[1:v]trim=end_frame=${N},setpts=PTS-STARTPTS[a];[0:v]setpts=PTS-STARTPTS[b];[b][a]xfade=transition=fade:duration=${FADE/FPS}:offset=0,trim=end_frame=${N},format=yuv420p${name==='wide'?',scale=1600:-2:flags=lanczos':''}[v]`,'-map','[v]','-c:v','libx264','-preset','slow','-crf','28','-x264-params',EVEN,'-movflags','+faststart',out+'.mp4'],{encoding:'utf8'})
 if(r.status)throw Error(r.stderr)
 spawnSync('ffmpeg',['-y','-v','error','-i',out+'.mp4','-frames:v','1','-q:v','5',out+'.jpg']);for(const e of ['.mp4','.jpg'])console.log(path.basename(out)+e,(fs.statSync(out+e).size/1e6).toFixed(2)+' MB')
}
const server={port:4187+(which.length<2&&which[0]==='tall'?1:0)}
;(async()=>{const s=spawn(process.execPath,[path.join(__dirname,'server.cjs'),String(server.port)]);await new Promise(r=>s.stdout.once('data',r))
 const b=await chromium.launch({channel:'chrome',args:['--use-angle=d3d11','--ignore-gpu-blocklist']});try{await Promise.all(which.map(k=>film(b,k)))}finally{await b.close();s.kill()}})().catch(e=>{console.error(e.message);process.exit(1)})
