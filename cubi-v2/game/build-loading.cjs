// Films the loading screen in the real game: Cubi swims calmly through the reef, at half speed, 16 seconds without a visible
// end. Makes game/loading-wide.mp4 and loading-tall.mp4 with their first pictures (.jpg). Needs ffmpeg.
// Usage: node game/build-loading.cjs [wide|tall] [look]   look: only a few pictures into work/loading
const fs=require('node:fs'),path=require('node:path'),{spawnSync,spawn}=require('node:child_process'),{chromium}=require('playwright'),root=path.resolve(__dirname,'..'),PORT=4187
const N=480,FADE=54,SIZE={wide:[1920,1080],tall:[576,1248]},args=process.argv.slice(2),look=args.includes('look'),which=Object.keys(SIZE).filter(k=>!args.some(a=>SIZE[a])||args.includes(k))
async function film(browser,name){
 const [width,height]=SIZE[name],dir=path.join(root,'work/loading',name);fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true})
 const p=await browser.newPage({viewport:{width,height}});p.on('pageerror',e=>console.log(name,e.message))
 await p.goto('http://127.0.0.1:'+PORT+'/?shot&fixed&full');await p.waitForFunction(()=>window.reef||document.querySelector('.failed'),null,{timeout:60000});if(!await p.evaluate(()=>!!window.reef))throw Error('the game did not load')
 await p.evaluate(tall=>{const {cubi,camera:c,P,scene}=reef,V=cubi.root.position.constructor,Q=cubi.root.quaternion.constructor,TAU=2*Math.PI,at=new V(),q=new Q(),up=new V(0,1,0),side=new V(1,0,0),front=new V(0,0,1)
   for(let i=0;i<90;i++)reef.step(1/60);const home=P.at.clone();home.y+=.35
   // The game's fin beats are too hasty here. Each fin glides between two real poses of the approved animation instead:
   // bone, strokes per film, part of the full swing, phase. Whole numbers keep the film without an end.
   const clip=cubi.mixer._actions[0].getClip(),calm=[['TailBase',12,.7,0],['TailFan',12,.7,-.9],['LeftPectoral',14,.75,.4],['RightPectoral',14,.75,.4],['Dorsal',6,.4,1]].map(([name,n,k,phase])=>{
     let bone;cubi.root.traverse(o=>{if(o.isBone&&o.name===name)bone=o});const tr=clip.tracks.find(o=>o.name.endsWith(name+'.quaternion'));if(!bone||!tr)throw Error('no '+name)
     const all=[];for(let j=0;j<tr.times.length;j++)all.push(new Q().fromArray(tr.values,4*j));const far=q=>all.reduce((a,b)=>b.angleTo(q)>a.angleTo(q)?b:a),a=far(all[0]),b=far(a);return {bone,a,b,n,k,phase}})
   window.shoot=i=>{const t=i/480;reef.step(1/60);cubi.mixer.setTime(8*(t%1));for(const o of calm)o.bone.quaternion.slerpQuaternions(o.a,o.b,.5+.5*o.k*Math.sin(TAU*o.n*t+o.phase))
     // Slow waves that all close after the film's 480 pictures.
     at.copy(home);at.z-=3.2*i/480;const rise=.055*Math.sin(TAU*4*t),climb=Math.cos(TAU*4*t),sway=Math.sin(TAU*2*t+.6)
     cubi.root.position.copy(at).add(new V(.05*sway,rise,0));cubi.root.visible=true
     q.setFromAxisAngle(up,(tall?-.5:-.62)+.10*sway);cubi.root.quaternion.copy(q).multiply(new Q().setFromAxisAngle(side,-.07*climb)).multiply(new Q().setFromAxisAngle(front,.035*Math.sin(TAU*2*t)))
     c.fov=tall?46:34;c.position.copy(at).add(new V(.25,tall?.22:.16,tall?2.75:2.55));c.lookAt(at.x,at.y-(tall?.16:.13),at.z);c.updateProjectionMatrix();c.updateMatrixWorld();scene.updateMatrixWorld();reef.draw(1/60)
     return reef.renderer.domElement.toDataURL('image/jpeg',.95)}
 },name==='tall')
 for(let i=0;i<N+FADE+2;i++){const wanted=!look||i%60===0,data=await p.evaluate(([i,w])=>{const d=shoot(i);return w?d:null},[i,wanted]);if(wanted)fs.writeFileSync(path.join(dir,String(i).padStart(4,'0')+'.jpg'),Buffer.from(data.split(',')[1],'base64'))}
 await p.close();if(look)return
 // The end runs on over the beginning. Cubi is in the same place in both, only the reef behind him changes softly.
 const out=path.join(__dirname,'loading-'+name),seconds=FADE/30,r=spawnSync('ffmpeg',['-y','-v','error','-framerate','30','-start_number',String(N),'-i',dir+'/%04d.jpg','-framerate','30','-i',dir+'/%04d.jpg','-filter_complex',
   `[1:v]trim=end_frame=${N},setpts=PTS-STARTPTS[a];[0:v]setpts=PTS-STARTPTS[b];[b][a]xfade=transition=fade:duration=${seconds}:offset=0,trim=end_frame=${N},format=yuv420p[v]`,'-map','[v]','-c:v','libx264','-preset','slow','-crf',name==='wide'?'32':'30','-movflags','+faststart',out+'.mp4'],{encoding:'utf8'})
 if(r.status)throw Error(r.stderr)
 spawnSync('ffmpeg',['-y','-v','error','-i',out+'.mp4','-frames:v','1','-q:v','5',out+'.jpg']);for(const e of ['.mp4','.jpg'])console.log(path.basename(out)+e,(fs.statSync(out+e).size/1e6).toFixed(2)+' MB')
}
;(async()=>{const server=spawn(process.execPath,[path.join(__dirname,'server.cjs'),String(PORT)]);await new Promise(r=>server.stdout.once('data',r))
 const b=await chromium.launch({channel:'chrome',args:['--use-angle=d3d11','--ignore-gpu-blocklist']});try{await Promise.all(which.map(k=>film(b,k)))}finally{await b.close();server.kill()}})().catch(e=>{console.error(e.message);process.exit(1)})
