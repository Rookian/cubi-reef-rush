// Folder of the newest Meshy attempt for a species: work/meshy/<slug>/<number>
const fs=require('node:fs'),path=require('node:path'),{root}=require('./history.cjs')
module.exports=slug=>{const d=path.join(root,'work/meshy',slug),n=fs.existsSync(d)?fs.readdirSync(d).filter(x=>/^[1-9]\d*$/.test(x)).map(Number):[];return path.join(d,String(n.length?Math.max(...n):1))}
