// The loading screen: how long until the game can be played. First the files come in, then the graphics card gets ready.
// The time left is measured, not guessed: from the speed of the download and from how long this computer took last time.
const BYTES=169e6,SLOT='reef-wait',$=id=>document.getElementById(id),{max,min}=Math
const came=new Map(),marks=[];let got=0
export function received(url,bytes){got+=bytes-(came.get(url)||0);came.set(url,bytes)}
export function label(s){return s>=100?'About '+Math.round(s/60)+' minutes until you can play':s>=75?'About one and a half minutes until you can play':s>=52?'About 1 minute until you can play':s>=8?'About '+max(10,5*Math.round(s/5))+' seconds until you can play':'A few more seconds'}
export function createWait(){
 let last=null;try{last=JSON.parse(localStorage.getItem(SLOT))}catch{}
 const born=performance.now(),total=last?.bytes||BYTES,now=()=>(performance.now()-born)/1000
 let work=last?.work||14,from=0,share=0,left=last?.all||0,told=0,bar=0,t=0
 function guess(){
   if(from){const e=now()-from;return max(0,share>.3?lerp(work*(1-share),e/share-e,share):work-e)}
   const at=now();marks.push([at,got]);while(marks.length>2&&at-marks[0][0]>8)marks.shift()
   const [t0,b0]=marks[0],speed=(got-b0)/max(.001,at-t0);if(at-t0<1||speed<1e4)return left?max(work,left-(at-t)):0
   return max(0,total-got)/speed+work
 }
 const lerp=(a,b,k)=>a+(b-a)*k
 function tick(){
   const at=now(),raw=guess();left=left?max(0,left-(at-t)):raw;if(raw)left=lerp(left,raw,.2);t=at;if(!left&&!from)return
   // The number only goes down, unless the connection really became slower.
   if(!told||left<told||left>told*1.4+5){told=left;$('load').textContent=label(told)}
   bar=max(bar,min(.99,at/(at+left)));$('bar').style.transform='scaleX('+bar+')'
 }
 if(left)tick();const timer=setInterval(tick,400)
 return {
   // Everything has arrived. Then parts: 0 to 1, how much of the preparation is done.
   arrived(){from=now()},part(v){share=v},
   done(){clearInterval(timer);const film=$('film');setTimeout(()=>{film.pause();film.removeAttribute('src');film.load()},1500);try{localStorage.setItem(SLOT,JSON.stringify({bytes:got,work:now()-from,all:now()}))}catch{}},
   fail(text){clearInterval(timer);$('load').textContent=text;$('wait').classList.add('failed')}
 }
}
