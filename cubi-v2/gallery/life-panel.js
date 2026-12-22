// The data sheet of a species below its models. Read only: the data lives in reference/life.js, looks.js and palette.json.
import {LIFE,hunts,ZONES} from '../reference/life.js'
import {LOOKS} from '../reference/looks.js'
import {bondsOf,LONERS,SURE} from '../reference/bonds.js'
import palette from '../reference/palette.json'
const name=slug=>Object.values(window.roster).find(r=>r.slug===slug)?.name||slug
// Every species mentioned becomes a link to its own page in the gallery.
const link=(slug,text)=>{const a=document.createElement('a'),id=Object.keys(window.roster).find(k=>window.roster[k].slug===slug);a.textContent=text||name(slug);if(id)a.href='#'+id;return a}
const names=l=>{if(!l.length)return null;const d=document.createElement('dd');l.forEach((s,i)=>d.append(...(i?[', ']:[]),link(s)));return d}
const ALSO={'giant sunfish':'mola-mola-ocean-sunfish',sunfish:'mola-mola-ocean-sunfish','sea urchin':'long-spined-sea-urchin',anemone:'bubble-tip-anemone',cubi:'cubi',eel:'moray-eel',moray:'moray-eel',grouper:'coral-grouper',manta:'manta-ray','green turtle':'green-sea-turtle',puffer:'giant-puffer',xenia:'pulsing-xenia'}
let words,find
function linked(text,own){
 if(!words){words=new Map(Object.entries(ALSO));for(const r of Object.values(window.roster))if(LIFE[r.slug])words.set(r.name.replace(/ \(.*/,'').toLowerCase(),r.slug);find=new RegExp('\\b('+[...words.keys()].sort((a,b)=>b.length-a.length).join('|')+')s?\\b','gi')}
 const out=[];let at=0;for(const m of text.matchAll(find)){const s=words.get(m[1].toLowerCase());if(s===own)continue;out.push(text.slice(at,m.index),link(s,m[0]));at=m.index+m[0].length}return [...out,text.slice(at)]
}
const DANGER=['Harmless','Unpleasant','Painful','Dangerous'],REACT={ignore:'Takes no notice',leave:'Swims or walks away',dive:'Dives into the corals',hide:'Hides in its home',freeze:'Stays still and trusts its camouflage',close:'Closes',follow:'Comes along',guard:'Warns, then attacks',hunt:'Hunts Cubi'}
const MOVE={labriform:'Rows with its side fins',subcarangiform:'Swings the rear half of its body',carangiform:'Beats its tail fast',balistiform:'Waves its back and belly fins',tetraodontiform:'Paddles with small fins, hovers',glider:'Glides with slow tail strokes',anguilliform:'Winds its whole body',rajiform:'Ripples the edge of its disc',mobuliform:'Flaps its wings',dolphin:'Beats its tail up and down',sitandwait:'Lies still, short bursts',hover:'Hovers almost still',jet:'Crawls or shoots off by jet',flipper:'Strokes with its flippers',crawl:'Creeps or walks',pulse:'Pulses and drifts',sessile:'Fixed in one place'}
const LAYER={bottom:'on the ground',low:'close to the reef',mid:'in open water by the reef',high:'high above the reef',surface:'just below the surface'},cap=s=>s[0].toUpperCase()+s.slice(1)
export function showLife(slug){
 const outer=document.querySelector('#life'),x=LIFE[slug],l=LOOKS[slug],jump=document.querySelector('#to-life');document.body.append(outer);outer.replaceChildren();outer.hidden=jump.hidden=!x;if(!x)return
 const box=document.createElement('div');outer.append(box);jump.onclick=()=>outer.scrollIntoView({behavior:'smooth'})
 const el=(tag,text,parent=box,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;parent.append(e);return e}
 const h=el('h3',name(slug));el('i',x.sci,h);el('span',null,box,'does').append(...linked(x.does+' '+x.fact,slug))
 const dl=el('dl'),row=(k,v)=>{if(!v)return;const d=el('div',null,dl);el('dt',k,d);return typeof v==='string'?el('dd',v,d):d.append(v)}
 const colors=document.createElement('dd'),bar=el('div',null,colors,'swatches');for(const [hex,share] of palette[slug]?.colors||[]){const s=el('span',null,bar);s.style.cssText='flex:'+share+';background:'+hex;s.title=hex+' · '+share+' %'}el('span',cap(l.colors.join(', ')),colors)
 row('Colors',colors);row('Shape',cap(l.shape));row('Pattern',cap(l.pattern));row('Surface',cap(l.surface)+', '+l.finish)
 row('Real size',(x.cm>=100?+(x.cm/100).toFixed(1)+' m':x.cm+' cm')+(x.of?' ('+x.of+')':''));row('Size in the game',x.size===1&&slug==='cubi'?'1 (the measure for all)':x.size+' × Cubi')
 row('Lives',cap(x.social)+(x.group[1]>1?', '+(x.group[0]===x.group[1]?x.group[0]:x.group.join(' to '))+' together':''));row('Movement',MOVE[x.moves]+', '+LAYER[x.layer]);row('Active',cap(x.active));row('Character',cap(x.temper))
 row('When Cubi comes',REACT[x.react]);row('Danger',DANGER[x.danger]+(x.why?': '+x.why:''));{const d=document.createElement('dd');d.append(...linked(cap(x.eats),slug));row('Eats',d)}
 const prey=Object.keys(LIFE).filter(k=>hunts(slug,k)),foes=Object.keys(LIFE).filter(k=>hunts(k,slug));row('Hunts',names(prey));row('Hunted by',names(foes));row('Home',x.home&&names(x.home))
 row('Real depth',x.depth.join(' to ')+' m');if(x.grow)row('Grows',{sun:'In bright light',both:'In light and shade',shade:'In the shade and in the current'}[x.grow.light])
 const where=document.createElement('dd');where.className='where';ZONES.forEach((z,i)=>{const s=el('span',null,where),b=el('b',null,s);b.style.height=Math.round(18*Math.min(1,x.where[i]/3))+'px';s.append(cap(z))});row('Where in the game',where)
 const bonds=bondsOf(slug);el('h4','Often together');if(LONERS[slug])el('span',null,box,'does').append(...linked(LONERS[slug],slug))
 // Partners with the same tie and the same words share one line.
 const ties=el('ul',null,box,'ties'),lines=new Map();for(const b of bonds){const k=b.label+b.note+b.sure;if(!lines.has(k))lines.set(k,{...b,all:[]});lines.get(k).all.push(b.slug)}
 for(const b of lines.values()){const li=el('li',null,ties);el('span',b.label,li,'tie');const d=el('div',null,li);b.all.forEach((s,i)=>d.append(...(i?[', ']:[]),link(s)));if(b.kind!=='game')el('small',SURE[b.sure],d);if(b.note)el('p',null,d).append(...linked(b.note,slug))}
}
