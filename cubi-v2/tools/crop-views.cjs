// Cut an approved 2x2 concept sheet into four single views for Meshy.
// Usage from cubi-v2: node tools/crop-views.cjs <slug>...
// Existing view images are never replaced. The concept must match its recorded approval, or be the exact
// sheet the owner handed over with the request to build it: --owner-sheet <sha256>. That flag records no approval.
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright')
const {root,sha}=require('./history.cjs'),roster=require('../assets/roster.json')
const ledger=require('../reviews/decisions.json').species
// Sheets whose fourth view shows the underside. All others show the rear.
const BOTTOM=['brain-coral','bubble-coral','bubble-tip-anemone','carnation-tree-coral','cauliflower-coral','finger-coral','fire-coral','mushroom-coral','orange-cup-coral','pulsing-xenia','purple-pore-coral','starfish','table-coral']
async function split(url){
 const img=new Image();img.src=url;await img.decode()
 const W=img.width,H=img.height,c=document.createElement('canvas');c.width=W;c.height=H
 const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0)
 const d=x.getImageData(0,0,W,H).data,fg=new Uint8Array(W*H)
 // The backdrop has a soft gradient. Compare each pixel with its row's edge color.
 for(let y=0;y<H;y++)for(let i=0;i<W;i++){
   const k=4*(y*W+i),l=4*(y*W+2),r=4*(y*W+W-3),t=i/W
   let e=0;for(let j=0;j<3;j++)e+=Math.abs(d[k+j]-(d[l+j]*(1-t)+d[r+j]*t))
   if(e>42)fg[y*W+i]=1
 }
 const best=(n,lo,hi,cost)=>{let b=Infinity,at=0;for(let i=Math.floor(n*lo);i<n*hi;i++){const v=cost(i)+Math.abs(i-n/2)*.004;if(v<b){b=v;at=i}}return at}
 const col=best(W,.38,.75,i=>{let s=0;for(let y=0;y<H;y++)s+=fg[y*W+i];return s})
 const rows=[0,1].map(side=>best(H,.36,.64,y=>{let s=0;for(let i=side?col:0;i<(side?W:col);i++)s+=fg[y*W+i];return s}))
 // Whole connected parts belong to the quadrant that holds most of their pixels.
 const owner=new Int8Array(W*H).fill(-1),q=new Int32Array(W*H)
 const quad=p=>{const i=p%W,s=+(i>=col);return 2*+(Math.floor(p/W)>=rows[s])+s}
 for(let p=0;p<W*H;p++)if(fg[p]===1){
   let h=0,e=1;q[0]=p;fg[p]=2;const votes=[0,0,0,0]
   while(h<e){const a=q[h++],i=a%W;votes[quad(a)]++
     for(const [n,ok] of [[a-1,i>0],[a+1,i<W-1],[a-W,a>=W],[a+W,a<W*(H-1)]])if(ok&&fg[n]===1){fg[n]=2;q[e++]=n}}
   const o=votes.indexOf(Math.max(...votes));for(let k=0;k<e;k++)owner[q[k]]=e>25?o:-1
 }
 const cross=[],out=[]
 for(let o=0;o<4;o++){
   let l=W,r=0,t=H,b=0,n=0
   for(let p=0;p<W*H;p++)if(owner[p]===o){const i=p%W,y=(p-i)/W;l=Math.min(l,i);r=Math.max(r,i);t=Math.min(t,y);b=Math.max(b,y);n++;if(quad(p)!==o)cross[o]=(cross[o]||0)+1}
   const pad=14;l=Math.max(0,l-pad);t=Math.max(0,t-pad);r=Math.min(W-1,r+pad);b=Math.min(H-1,b+pad)
   const w=r-l+1,h=b-t+1,part=x.getImageData(l,t,w,h),R=7
   for(let y=0;y<h;y++)for(let i=0;i<w;i++){
     // Clear neighbouring views together with their soft edges.
     let other=false,own=owner[(y+t)*W+i+l]===o
     if(!own)for(let v=-R;v<=R&&!other;v+=1)for(let u=-R;u<=R;u+=1){const yy=y+t+v,ii=i+l+u;if(yy>=0&&ii>=0&&yy<H&&ii<W){const z=owner[yy*W+ii];if(z>=0&&z!==o){other=true;break}}}
     if(other){const k=4*(y*w+i);for(let j=0;j<3;j++)part.data[k+j]=d[4*((y+t)*W+2)+j]}
   }
   const f=document.createElement('canvas');f.width=f.height=Math.ceil(Math.max(w,h)*1.12);const g=f.getContext('2d')
   g.fillStyle='rgb('+d[8]+','+d[9]+','+d[10]+')';g.fillRect(0,0,f.width,f.height)
   g.putImageData(part,Math.floor((f.width-w)/2),Math.floor((f.width-h)/2))
   out.push({url:f.toDataURL('image/png'),size:f.width,pixels:n,edge:[l,t,W-1-r,H-1-b].some(v=>v===0)})
 }
 return {out,cross}
}
async function main(slugs){
 const b=await chromium.launch({channel:'chrome'}),jobs=[...slugs]
 await Promise.all(Array.from({length:4},async()=>{const p=await b.newPage();while(jobs.length){
   const slug=jobs.shift(),id=Object.keys(roster).find(k=>roster[k].slug===slug),dir=path.join(root,'assets/characters',slug)
   const bytes=fs.readFileSync(path.join(dir,'concept.png')),ok=ledger[id]?.decisions?.Concept
   if(sha(bytes)!==owner&&(ok?.action!=='approve'||ok.version!==sha(bytes))){console.log(slug,'SKIPPED: concept approval missing or stale');continue}
   if(fs.existsSync(path.join(dir,'views'))){console.log(slug,'views exist');continue}
   const {out,cross}=await p.evaluate('('+split+')('+JSON.stringify('data:image/png;base64,'+bytes.toString('base64'))+')')
   fs.mkdirSync(path.join(dir,'views'))
   const names=['side','front','top',BOTTOM.includes(slug)?'bottom':'back']
   out.forEach((v,i)=>fs.writeFileSync(path.join(dir,'views',names[i]+'.png'),Buffer.from(v.url.split(',')[1],'base64'),{flag:'wx'}))
   console.log(slug,out.map((v,i)=>names[i]+' '+v.size+(v.edge?' EDGE':'')+(cross[i]?' cross'+cross[i]:'')).join(' | '))
 }}))
 await b.close()
}
const args=process.argv.slice(2),at=args.indexOf('--owner-sheet'),owner=at<0?null:args.splice(at,2)[1]
main(args).catch(e=>{console.error(e);process.exitCode=1})
