// Phones and tablets play sideways: the reef is wide, and thumbs do not cover Cubi. Swimming off switches to the full screen
// and turns the picture where the phone allows it (Android). Elsewhere (iPhone) the game waits until the phone is turned.
import {touch} from './device.js'
const $=id=>document.getElementById(id),upright=()=>innerWidth<innerHeight
// halt: stop swimming, returns whether Cubi was swimming. go: swim on.
export function createTurn({halt,go}){
 let anyway=!touch,next=null,halted=false,asked=false
 const show=on=>document.body.classList.toggle('turn',on)
 async function sideways(){try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen({navigationUI:'hide'});await screen.orientation.lock('landscape')}catch{}}
 function check(){
   if(upright()&&!anyway){if(!asked&&(next||halted||(halted=halt())))show(true);return}
   show(false);const f=next;next=null;if(f){halted=false;f()}else if(halted){halted=false;go()}}
 async function ask(){asked=true;await Promise.race([sideways(),new Promise(r=>setTimeout(r,1500))])
   // The page learns a moment later that it has been turned.
   for(let i=0;i<8&&upright();i++)await new Promise(r=>setTimeout(r,80));asked=false;check()}
 if(touch)addEventListener('resize',check)
 $('turn-now').hidden=!(document.documentElement.requestFullscreen&&screen.orientation?.lock);$('turn-now').onclick=ask;$('turn-not').onclick=()=>{anyway=true;check()}
 // Must be called by a tap, only then may a page fill the screen.
 return {begin(f){if(anyway)return f();next=f;ask()}}
}
