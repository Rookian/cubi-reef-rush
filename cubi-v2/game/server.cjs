// Local server for the playable test stretch. Usage from cubi-v2: npm run game, then http://127.0.0.1:4181/
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),root=path.resolve(__dirname,'..')
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.glb':'model/gltf-binary','.jpg':'image/jpeg','.mp4':'video/mp4'}
const bundle=()=>require('esbuild').buildSync({entryPoints:[path.join(__dirname,'src/main.js')],bundle:true,write:false,minify:true,format:'esm',target:'es2022'}).outputFiles[0].contents
function find(url){
 if(url==='/')return path.join(__dirname,'index.html')
 if(/^\/loading-(wide|tall)\.(mp4|jpg)$/.test(url))return path.join(__dirname,url)
 let m=url.match(/^\/animals\/([\w-]+)\.glb$/);if(m)return path.join(root,'assets/characters',m[1],'game.glb')
 m=url.match(/^\/models\/([\w-]+)\.glb$/);return m?path.join(__dirname,'models',m[1]+'.glb'):null
}
const server=http.createServer((req,res)=>{
 res.setHeader('Cache-Control','no-cache');res.setHeader('X-Content-Type-Options','nosniff')
 const url=req.url.split('?')[0]
 try{
   if(req.method!=='GET'||req.headers.host!=='127.0.0.1:'+server.address().port){res.writeHead(403);return res.end()}
   if(url==='/game.js'){const code=bundle();res.writeHead(200,{'Content-Type':types['.js']});return res.end(code)}
   const file=find(url);if(!file||!fs.existsSync(file)){res.writeHead(404);return res.end()}
   res.writeHead(200,{'Content-Type':types[path.extname(file)],'Content-Length':fs.statSync(file).size})
   const stream=fs.createReadStream(file).on('error',()=>res.destroy());res.on('close',()=>stream.destroy());stream.pipe(res)
 }catch(e){console.error(e.message);if(!res.headersSent)res.writeHead(500);res.end()}
})
if(require.main===module)server.listen(+process.argv[2]||4181,'127.0.0.1',()=>console.log('Reef test stretch at http://127.0.0.1:'+server.address().port+'/'))
