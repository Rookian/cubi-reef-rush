// Regression: these fins once floated off the body. Body and membrane must share the same
// boundary vertices and skin weights, so no pose can open a gap.
const test=require('node:test'),fs=require('node:fs'),path=require('node:path')
const check=require('../tools/check-fin-roots.cjs')
const files={
 'giant-puffer':['swim','game'],'clown-surgeonfish':['swim','game'],'trumpetfish':['swim','game'],'blue-green-chromis':['swim','game'],
 'silversides':['swim','game'],'coral-grouper':['swim','game'],'blackspotted-puffer-yellow':['game'],
 'lunar-fusilier':['game'],'orange-lined-triggerfish':['game'],'yellowtail-damselfish':['game'],
 'brown-sailfin-tang':['game'],'pink-skunk-clownfish':['game']
}
for(const [slug,stages] of Object.entries(files))for(const stage of stages)
 test(slug+' '+stage+' fins share their roots with the body',()=>{
   check(fs.readFileSync(path.join(__dirname,'../assets/characters',slug,stage+'.glb')))
 })
