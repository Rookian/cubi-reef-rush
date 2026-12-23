// Long work in small portions. Building the reef takes seconds. Done in one go it stops the film on the loading screen,
// so long loops ask due() and then await breathe(): the browser shows the next pictures before the work goes on.
// The result is the same, only the page stays alive. Outside a browser (tests) nothing has to be shown.
const PORTION=8,later=typeof document==='undefined'?r=>setImmediate(r):(()=>{const c=new MessageChannel(),waiting=[];c.port1.onmessage=()=>waiting.shift()();return r=>{waiting.push(r);c.port2.postMessage(0)}})()
let since=0
export const due=()=>performance.now()-since>PORTION
export async function breathe(){await new Promise(later);since=performance.now()}
