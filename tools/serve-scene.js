import {readFile} from 'node:fs/promises'
const files=new Set(['index.html','main.js','city.png','shadows.png','rail.png'])
const cycleFiles=new Set([...files,'sky.png'])
for(const phase of ['dawn','day','dusk']){
  for(const layer of ['city','shadows','rail'])cycleFiles.add(phase+layer+'.png')
}
export async function serveScene(req,res){
  if(req.url==='/cycle'){res.writeHead(302,{Location:'/cycle/'}).end();return}
  const cycle=req.url.startsWith('/cycle/')
  const root=cycle?'dist/Last Train Cycle':'dist/Last Train'
  const file=req.url.slice(cycle?7:1)||'index.html'
  if(!(cycle?cycleFiles:files).has(file)){
    res.writeHead(404).end();return
  }
  try{
    const bytes=await readFile(root+'/'+file)
    res.setHeader('Content-Type',file.endsWith('html')?'text/html':file.endsWith('js')?'text/javascript':'image/png')
    res.end(bytes)
  }catch{res.writeHead(500).end(cycle?'Run npm run cycle first':'Run npm run build first')}
}
