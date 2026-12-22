// What the game remembers between two swims: the best score and every golden pearl ever found.
import {PARTS,LENGTH,zone} from './world.js'
const $=id=>document.getElementById(id),read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}}
const HINT={find:'in a shell on the ground',clam:'in a giant clam',chest:'in the treasure chest'}

export function createRecord(golden){
 const ever=new Set(read('reef-gold',[])),known=()=>golden.filter(o=>ever.has(o.id)).length;let now=new Set(),best=+read('reef-pearls',0)||0
 const place=o=>PARTS[zone(o.s)][1]+': '+HINT[o.kind]
 // Marks on the way at the top: where golden pearls lie that were never found.
 function marks(){$('marks').replaceChildren(...golden.filter(o=>!now.has(o.id)).map(o=>{const i=document.createElement('i');i.style.left=100*o.s/LENGTH+'%';i.classList.toggle('new',!ever.has(o.id));return i}))}
 function title(){$('record').hidden=!best&&!ever.size;$('record').textContent='Best score: '+best+' pearls\nGolden pearls found: '+known()+' of '+golden.length}
 title();marks()
 return {get best(){return best},ever,start(){now=new Set();$('gold').textContent='0';marks()},
   got(o){if(!o)return;now.add(o.id);ever.add(o.id);$('gold').textContent=now.size;write('reef-gold',[...ever]);marks()},
   finish(count){const fresh=count>best,old=best;if(fresh){best=count;write('reef-pearls',best)}
     $('best').textContent=fresh?(old?'New best score! Before: '+old:'Your first best score!'):'Best score: '+best
     $('golden').replaceChildren(...golden.map(o=>{const i=document.createElement('i');i.className=now.has(o.id)?'got':ever.has(o.id)?'had':'';i.title=place(o)+(now.has(o.id)?' (found)':ever.has(o.id)?' (found before)':'');return i}))
     // Never found first, then those left behind this time.
     const open=golden.filter(o=>!ever.has(o.id)),lines=new Map();for(const o of open)lines.set(place(o),(lines.get(place(o))||0)+1)
     $('known').textContent=open.length?'Golden pearls found so far: '+known()+' of '+golden.length+'. Still hidden:':'You have found all '+golden.length+' golden pearls!'
     $('hints').replaceChildren(...[...lines].slice(0,4).map(([t,n])=>{const l=document.createElement('li');l.textContent=t+(n>1?' ('+n+')':'');return l}));title()}}
}
