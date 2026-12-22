// All sound is made here while the game runs: no recordings, no files.
//   water    the fine crackle of a living reef over a very soft, deep hum. No rushing: that sounds like a river
//   music    cheerful and bouncing: wooden bars, a hopping bass, bubbles as drums and a whistled melody, another tune for each part of the course. Hunters bring a heartbeat and a dark tone.
//   effects  pearls, toxin, hunters, clams, bubbles... placed left or right and near or far
// open(context) starts it after the first click, update(dt,state) runs once per picture, fx(name,o) plays an effect.
import {clamp,random} from './noise.js'
const RATE=48000,{sin,exp,PI,min,max,abs,floor}=Math,hz=m=>440*2**((m-69)/12)

// ---- Noises, calculated once while loading, all equally loud.
function noise(seconds,fill){const n=floor(seconds*RATE),b=new AudioBuffer({length:n,numberOfChannels:2,sampleRate:RATE});for(const c of [0,1]){const d=b.getChannelData(c);fill(d,n,random(17+c*31));let q=0;for(const v of d)q+=v*v;q=.1/Math.sqrt(q/n);for(let i=0;i<n;i++)d[i]*=q}return b}
// The end runs into the beginning, so the loop has no seam.
const seam=(d,n,k=RATE/2)=>{for(let i=0;i<k;i++){const a=i/k;d[i]=d[i]*a**.5+d[n-k+i]*(1-a)**.5}}
const deep=()=>noise(9,(d,n,r)=>{let a=0,b=0;for(let i=0;i<n;i++){a+=.02*(2*r()-1-a);b+=.12*(a-b);d[i]=b*9}seam(d,n)})
const white=()=>noise(3,(d,n,r)=>{for(let i=0;i<n;i++)d[i]=2*r()-1;seam(d,n)})
const crackle=()=>noise(11,(d,n,r)=>{for(let k=0;k<420;k++){const at=floor(r()*(n-900)),f=1900+4200*r(),v=.05+.75*r()**7,l=40+130*r();for(let i=0;i<900;i++)d[at+i]+=v*exp(-i/l)*sin(2*PI*f*i/RATE)}})
const hall=()=>noise(2.8,(d,n,r)=>{let a=0;for(let i=0;i<n;i++){const t=i/n;a+=(.55-.45*t)*(2*r()-1-a);d[i]=a*(1-t)**2.6*min(1,i/900)}})

// ---- Music. Chords as notes from low to high, the pattern picks from them, the melody is written out: [eighth, note, length].
const SONGS=[
 {chords:[[36,60,64,67,71,74],[33,60,64,67,69,71],[41,57,60,64,67,72],[43,59,62,64,69,74]],pick:[0,-1,2,3,-1,2,4,-1,1,-1,3,2,-1,4,-1,2],
  tune:[[0,76,3],[3,79,3],[6,81,6],[16,79,3],[19,76,3],[22,74,7],[32,72,3],[35,76,3],[38,81,6],[46,79,2],[48,79,4],[52,74,9]],wet:.3},
 {chords:[[33,57,60,64,67,71],[40,55,59,62,64,71],[41,57,60,64,65,72],[38,57,60,62,65,76]],pick:[0,-1,-1,1,-1,-1,2,-1,0,-1,-1,3,-1,2,-1,-1],
  tune:[[0,69,6],[8,72,3],[11,71,5],[16,67,10],[32,69,3],[35,72,3],[38,76,8],[48,74,6],[56,72,3],[59,69,5]],wet:.4},
 {chords:[[38,57,60,64,65,69],[33,57,60,64,69,71],[34,57,58,62,65,69],[33,55,60,64,69,72]],pick:[0,-1,-1,-1,-1,3,-1,-1,-1,-1,2,-1,-1,4,-1,-1],
  tune:[[0,74,8],[10,77,6],[16,76,11],[32,74,8],[42,70,6],[48,69,13]],wet:.7},
 {chords:[[41,60,64,67,69,76],[43,59,62,64,67,74],[40,59,62,64,67,71],[33,60,64,67,71,76]],pick:[0,2,4,-1,3,-1,2,-1,1,3,4,-1,2,-1,-1,3],
  tune:[[0,81,6],[6,79,4],[10,76,6],[16,74,7],[24,79,8],[32,83,6],[38,79,4],[42,76,6],[48,76,4],[52,74,4],[56,72,9]],wet:.45}]
// Every second eighth comes a little late: it hops.
const EIGHTH=.27,HOP=.055,PEARLS=[72,74,76,79,81,84,86,88]

export function createSound(){
 const store=k=>localStorage.getItem(k)==='1',made={deep:deep(),white:white(),crackle:crackle(),hall:hall()},rnd=Math.random
 let A=null,B={},next=0,step=0,song=0,danger=0,quiet=store('reef-mute'),music=!store('reef-music-off'),stopped=false,last={}
 const gain=(v,to)=>{const g=A.createGain();g.gain.value=v;if(to)g.connect(to);return g},glide=(p,v,k=.15)=>p.setTargetAtTime(v,A.currentTime,k)
 const filter=(type,f,q,to)=>{const n=A.createBiquadFilter();n.type=type;n.frequency.value=f;n.Q.value=q;n.connect(to);return n}
 const loop=(buffer,to,rate=1)=>{const n=A.createBufferSource();n.buffer=buffer;n.loop=true;n.playbackRate.value=rate;n.connect(to);n.start(0,rnd()*2);return n}

 function open(context){
   if(A){A.resume?.();return}
   A=context||new AudioContext({sampleRate:RATE,latencyHint:'interactive'});A.resume?.()
   const press=A.createDynamicsCompressor();press.threshold.value=-15;press.ratio.value=5;press.attack.value=.004;press.release.value=.22;press.knee.value=10
   B.out=gain(quiet?0:.9,A.destination);press.connect(B.out);B.all=gain(1,press)
   const echo=A.createConvolver();echo.buffer=made.hall;echo.connect(gain(.75,B.all));B.echo=gain(1,echo)
   B.music=gain(music?1:0,B.all);B.musicEcho=gain(music?1:0,B.echo);B.wet=gain(.35,B.musicEcho);B.calm=gain(1,B.music);B.calm.connect(B.wet);B.tense=gain(0,B.music);B.tense.connect(gain(.12,B.musicEcho));B.pad=filter('lowpass',1100,.4,B.calm)
   B.fx=gain(1,B.all)
   // Water: the hum breathes slowly, the crackle sits far away and to all sides.
   B.hum=gain(0,B.all);B.humTone=filter('lowpass',120,.3,B.hum);loop(made.deep,B.humTone);B.snaps=gain(0,B.all);loop(made.crackle,filter('highpass',1500,.3,B.snaps));loop(made.crackle,filter('lowpass',2600,.3,gain(.6,B.snaps)),.71)
   const slow=A.createOscillator(),depth=gain(25,B.humTone.frequency);slow.frequency.value=.09;slow.connect(depth);slow.start()
   // Rushing water: currents, speed and quick turns.
   B.rush=gain(0,B.fx);B.rushTone=filter('lowpass',500,.6,B.rush);loop(made.white,B.rushTone)
   // The dark tone under a hunt: two low notes that rub against each other.
   B.dread=gain(.09,B.tense);const low=filter('lowpass',230,1.5,B.dread);for(const m of [33,33.12,34]){const o=A.createOscillator();o.type='sawtooth';o.frequency.value=hz(m);o.connect(gain(m===34?.5:.8,low));o.start()}
   next=A.currentTime+.15;step=0
 }
 // One tone: rises in a, holds, fades in r. bend: frequency at its end. A pure tone unless a type is given.
 function tone(f,t,{v=.1,a=.008,hold=0,r=.4,type='sine',to=B.fx,wet=0,bend,glideIn=r,wave,waveAt=.25}={}){
   const o=A.createOscillator(),g=A.createGain(),end=t+a+hold+r*1.7;o.type=type;o.frequency.setValueAtTime(f,t);if(bend)o.frequency.exponentialRampToValueAtTime(bend,t+a+hold+glideIn)
   g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+a);g.gain.setTargetAtTime(0,t+a+hold,r/3.2);g.gain.linearRampToValueAtTime(0,end);o.connect(g).connect(to)
   let w,l,lg;if(wet){w=gain(wet,B.echo);g.connect(w)}if(wave){l=A.createOscillator();l.frequency.value=5.1;lg=A.createGain();lg.gain.setValueAtTime(0,t+waveAt);lg.gain.linearRampToValueAtTime(f*wave,t+waveAt+.5);l.connect(lg).connect(o.frequency);l.start(t);l.stop(end)}
   o.start(t);o.stop(end);o.onended=()=>{g.disconnect();w?.disconnect();lg?.disconnect()}}
 // A breath of noise through a moving filter.
 function wind(t,{v=.2,a=.05,r=.5,from=600,to=300,q=1,type='bandpass',out=B.fx,wet=0}={}){
   const s=A.createBufferSource(),f=A.createBiquadFilter(),g=A.createGain();s.buffer=made.white;s.loop=true;f.type=type;f.Q.value=q;f.frequency.setValueAtTime(from,t);f.frequency.exponentialRampToValueAtTime(to,t+a+r);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*5,t+a);g.gain.setTargetAtTime(0,t+a,r/3);s.connect(f).connect(g).connect(out)
   let w;if(wet){w=gain(wet,B.echo);g.connect(w)}s.start(t,rnd()*2);s.stop(t+a+r*1.9);s.onended=()=>{g.disconnect();w?.disconnect()}}
 // A wooden bar: a short round tone with a soft knock.
 const pluck=(m,t,v,to=B.calm)=>{const f=hz(m);tone(f,t,{v,a:.003,r:.34,to});tone(f*3.93,t,{v:v*.16,a:.002,r:.07,to});tone(f*9.2,t,{v:v*.035,a:.001,r:.02,to})}
 // Drums under water: a low bloop, a high blip.
 const bloop=(t,f,v)=>tone(f,t,{v,a:.004,r:.09,bend:f*2.2,glideIn:.08,to:B.calm})
 const bell=(m,t,v,o={})=>{const f=hz(m);tone(f,t,{v,a:.005,r:.9,wet:.5,...o});tone(f*2,t,{v:v*.35,a:.004,r:.55,wet:.3,...o});tone(f*3.01,t,{v:v*.12,a:.003,r:.25,...o})}
 const bubble=(t,f,v,o)=>tone(f,t,{v,a:.006,r:.09,bend:f*1.75,wet:.25,...o})

 // ---- Music, one eighth at a time.
 function play(n,t){
   if(n%16===0&&n%64===0||n%16===0&&song!==(last.part||0)){if(song!==(last.part||0)){song=last.part||0;step=n=0}glide(B.wet.gain,SONGS[song].wet,1)}
   const S=SONGS[song],bar=floor(n/16)%4,c=S.chords[bar],k=n%16,round=floor(n/64)
   if(k===0)for(const [i,m] of c.slice(1).entries()){for(const s of [-.05,.05])tone(hz(m+s),t,{v:song===2?.013:.008,a:1.1,hold:2.2,r:1.8,type:'triangle',to:B.pad})}
   t+=k%2?HOP:0;
   {const low=song===2?{0:0,10:7}:{0:0,3:12,6:7,8:0,11:12,14:7};if(low[k]!=null){const f=hz(c[0]+low[k]);tone(f,t,{v:k%8?.07:.11,a:.006,hold:.05,r:.22,to:B.calm});tone(f*2,t,{v:.025,a:.004,r:.12,to:B.calm})}}
   const p=S.pick[k];if(p>=0)pluck(c[1+p]+(k>8&&round%2?12:0),t+.008*rnd(),(k%4?.075:.10)*(.85+.3*rnd()))
   if(song!==2){if(k%8===4)bloop(t,190,.085);if(k%8===2||k===13)bloop(t,520,.03);if(k===15&&round%2)bloop(t,700,.035)}else if(k===6)bloop(t,150,.07)
   if(round%2)for(const [at,m,l] of S.tune)if(at===n%64){const f=hz(m),h=l*EIGHTH*.7;// Whistled, sliding up into each note.
     tone(f*.94,t,{v:.055,a:.04,hold:h*.8,r:.3,bend:f,glideIn:-(.04+h*.8)+.07,to:B.calm,wave:.007});pluck(m,t,.03)}
   // Heartbeat, faster than the music, only while hunted.
   if(danger>.04)for(const [d,v] of k%2?[]:[[0,1],[.17,.7]])tone(82,t+d,{v:.36*v,a:.006,r:.22,bend:43,glideIn:.1,to:B.tense})
 }

 // ---- Effects. t: now, v: loudness by distance, o: where to send it.
 const FX={
   // A soft drop in the water, hardly a tone. A few more in a row only make it a little lighter.
   pearl(t,v,o,{row=0}){const f=(250+16*min(row,7))*(.94+.12*rnd());tone(f,t,{v:.12,a:.005,r:.075,bend:f*2.1,glideIn:.075,...o});tone(f*.5,t,{v:.07,a:.004,r:.09,bend:f*.8,glideIn:.06,...o})},
   // A bigger drop, a cloud of small bubbles and a warm, low swell like a deep breath of the sea.
   gold(t,v,o){tone(170,t,{v:.2,a:.006,r:.16,bend:400,glideIn:.14,...o});for(let i=0;i<16;i++)bubble(t+.1+.05*i+.03*rnd(),260+30*i+160*rnd(),.03*(1-i/24),o);for(const [m,g] of [[43,.075],[50,.055],[55,.04],[59,.026]])tone(hz(m),t+.06,{v:g,a:.45,hold:.35,r:1.5,wet:.45,...o})},
   start(t,v,o){[60,67,72,76].forEach((m,i)=>bell(m,t+.09*i,.07,o));wind(t,{v:.1,a:.3,r:.9,from:250,to:1200,q:.8});for(let i=0;i<9;i++)bubble(t+.1+.07*i+.04*rnd(),380+500*rnd(),.03,o)},
   finish(t,v,o){[60,64,67,72,76,79,84].forEach((m,i)=>bell(m,t+.13*i,.08,{...o,r:1.8}));for(const m of [48,55,64,72])tone(hz(m),t+.9,{v:.05,a:.05,hold:.8,r:2.2,type:'triangle',wet:.5,...o})},
   toxin(t,v,o){wind(t,{v:.42,a:.03,r:1,from:1500,to:170,q:.7,wet:.3});tone(150,t,{v:.26,a:.01,r:.45,bend:58,...o});for(let i=0;i<16;i++)bubble(t+.04+.045*i+.04*rnd(),220+700*rnd(),.045*(1-i/22),o)},
   driven(t,v,o){[67,72,79].forEach((m,i)=>bell(m,t+.18+.09*i,.055,o));wind(t+.1,{v:.18,a:.05,r:.7,from:300,to:1300,q:1.2,out:o.to})},
   warn(t,v,o){for(const [d,m] of [[0,45],[.24,46],[.48,51]])tone(hz(m),t+d,{v:.15,a:.03,hold:.1,r:.4,type:'triangle',wet:.5,...o});tone(hz(33),t,{v:.22,a:.05,hold:.4,r:.8,...o})},
   charge(t,v,o){wind(t,{v:.55*v,a:.35,r:.5,from:180,to:900,q:1.1,out:o.to});tone(70,t,{v:.25*v,a:.25,r:.4,bend:120,...o})},
   bite(t,v,o){tone(170,t,{v:.5,a:.003,r:.25,bend:48,glideIn:.12,...o});for(const d of [0,.05])wind(t+d,{v:.4,a:.002,r:.06,from:2400,to:900,q:.8});tone(hz(63),t+.1,{v:.07,r:.4,type:'triangle',bend:hz(56),wet:.4,...o});for(let i=0;i<8;i++)bubble(t+.1+.04*i,300+400*rnd(),.04,o)},
   bump(t,v,o){tone(130,t,{v:.4,a:.003,r:.22,bend:55,glideIn:.1,...o});tone(hz(66),t+.04,{v:.06,r:.3,type:'triangle',bend:hz(60),wet:.3,...o})},
   strike(t,v,o){wind(t,{v:.6*v,a:.09,r:.28,from:350,to:1500,q:1,out:o.to})},
   caught(t,v,o){tone(210,t,{v:.3*v,a:.003,r:.1,bend:90,glideIn:.05,...o});wind(t,{v:.22*v,a:.002,r:.05,from:2800,to:1200,q:.9,out:o.to})},
   bubble:(t,v,o)=>bubble(t,300+650*rnd()**1.5,.034*v,o),
   // The clownfish has a small voice of its own.
   join(t,v,o){[76,79,76,84].forEach((m,i)=>tone(hz(m),t+.12*i,{v:.09,a:.01,hold:.03,r:.16,bend:hz(m+1.5),wet:.4,...o}))},
   find(t,v,o){[79,84,79,88].forEach((m,i)=>tone(hz(m),t+.09*i,{v:.085,a:.008,hold:.02,r:.13,bend:hz(m+2),wet:.4,...o}))},
   curious(t,v,o){tone(hz(74),t,{v:.045,a:.02,hold:.04,r:.18,bend:hz(81),glideIn:.12,wet:.4,...o})},
   act(t,v,o){tone(hz(72),t,{v:.06,r:.12,...o});tone(hz(79),t+.06,{v:.06,r:.2,wet:.3,...o})},
   ready(t,v,o){for(const [d,f] of [[0,300],[.13,390]])tone(f,t+d,{v:.11,a:.006,r:.08,bend:f*1.7,glideIn:.07,...o})},
   shut(t,v,o){tone(120,t,{v:.42,a:.002,r:.18,bend:60,glideIn:.06,wet:.3,...o});wind(t,{v:.3,a:.001,r:.05,from:1700,to:700,q:.8})},
   chest(t,v,o){for(let i=0;i<7;i++)tone(150+30*rnd()+14*i,t+.13*i+.03*rnd(),{v:.045,a:.01,hold:.03,r:.07,type:'sawtooth',bend:190+14*i,wet:.35,to:B.wood});wind(t+.8,{v:.16,a:.12,r:.5,from:260,to:700,q:.9,out:o.to})},
   clean(t,v,o){for(let i=0;i<18;i++)bubble(t+.06*i+.03*rnd(),420+500*rnd(),.028,o);for(const m of [50,57])tone(hz(m),t+.6,{v:.05,a:.35,hold:.2,r:1.1,wet:.4,...o})},
   safe(t,v,o){tone(hz(67),t,{v:.08,a:.05,hold:.15,r:.6,wet:.5,...o});tone(hz(60),t+.28,{v:.08,a:.05,hold:.2,r:.8,wet:.5,...o})},
   kraken(t,v,o){for(const [f,g] of [[41,.24],[43.5,.18],[62,.14]])tone(f,t,{v:g,a:.9,hold:.7,r:1.8,bend:f*.72,glideIn:1.6,type:'triangle',wet:.5});wind(t,{v:.3,a:1,r:1.8,from:90,to:230,q:.9,type:'lowpass'})},
   // Something very large glides by: a deep call and the water it moves.
   giant(t,v,o){tone(74,t,{v:.2*v,a:.7,hold:.5,r:1.4,bend:58,glideIn:1.4,wet:.7,...o});tone(148,t+.1,{v:.07*v,a:.8,hold:.3,r:1.2,bend:112,glideIn:1.3,wet:.8,...o});wind(t,{v:.2*v,a:.9,r:1.4,from:140,to:320,q:.7,type:'lowpass',out:o.to})},
   // Parrotfish scrape corals with their beak, groupers grunt.
   crunch(t,v,o){for(let i=0;i<3;i++)for(let k=0;k<3;k++)wind(t+.26*i+.028*k+.01*rnd(),{v:.09*v,a:.002,r:.022,from:2600+900*rnd(),to:1500,q:1.6,out:o.to})},
   grunt(t,v,o){for(const d of [0,.2])tone(96,t+d,{v:.2*v,a:.012,hold:.04,r:.11,bend:70,type:'triangle',glideIn:.1,wet:.3,...o})},
   dolphin(t,v,o){for(let i=0;i<2;i++){const f=2300+900*rnd(),s=t+.42*i;tone(f,s,{v:.03*v,a:.05,hold:.06,r:.16,bend:f*1.5,glideIn:.1,wet:.9,...o})}for(let i=0;i<14;i++)tone(3600,t+.95+.034*i*(1-i*.02),{v:.02*v,a:.001,r:.012,wet:.7,...o})}
 }
 const GAP={bubble:.05,strike:.25,caught:.2,charge:.6,warn:.8,pearl:.02,curious:2,find:1},when={}
 // o: pan from -1 to 1, far in meters, and values of the effect itself.
 function fx(name,o={}){
   if(!A||quiet||stopped||A.state==='closed')return;const t=A.currentTime+.005;if(t-(when[name]??-9)<(GAP[name]??.05))return;when[name]=t
   const v=1/(1+((o.far||0)/9)**2);if(v<.04)return;let to=B.fx,p;B.wood??=filter('lowpass',900,2,B.fx)
   if(o.pan){p=A.createStereoPanner();p.pan.value=clamp(o.pan,-.85,.85);p.connect(B.fx);to=p;setTimeout(()=>p.disconnect(),6000)}
   FX[name](t,v,{to},o);(api.log??=[]).push(name);if(api.log.length>400)api.log.shift()}

 const api={open,fx,get quiet(){return quiet},get music(){return music},get context(){return A},get bus(){return B},
   // state: part, danger 0..1, rush 0..1, lift -1..1 (water rises or falls), inside 0..1 (in the ship), paused
   update(dt,s){last=s;if(!A||A.state!=='running'&&A.constructor.name==='AudioContext')return
     if(s.paused!==stopped){stopped=!!s.paused;glide(B.all.gain,stopped?0:1,.12)}if(stopped){next=0;return}
     danger+=((s.danger||0)-danger)*(1-exp(-dt*(s.danger>danger?3:1)))
     const t=A.currentTime;if(t-(last.at??api.at??-1)>.05){api.at=t
       glide(B.calm.gain,1-.72*danger);glide(B.tense.gain,.85*danger);glide(B.pad.frequency,1100-600*danger-450*(s.inside||0)+500*(s.part===3),.6)
       glide(B.hum.gain,.13+.08*(s.inside||0)+.04*(s.part===3),.8);glide(B.snaps.gain,.10*(1-.65*(s.inside||0))*(s.part===3?.6:1),.8)
       glide(B.rush.gain,.75*min(1,s.rush||0),.18);glide(B.rushTone.frequency,260*2**(.7*(s.lift||0))+120*min(1,s.rush||0),.25)}
     if(next<t)next=t+.06;while(next<t+.32){play(step,next);step++;next+=EIGHTH}},
   setQuiet(q){quiet=q;localStorage.setItem('reef-mute',q?'1':'0');if(A)glide(B.out.gain,q?0:.9,.05)},
   setMusic(m){music=m;localStorage.setItem('reef-music-off',m?'0':'1');if(A){glide(B.music.gain,m?1:0,.2);glide(B.musicEcho.gain,m?1:0,.2)}}}
 return api
}
