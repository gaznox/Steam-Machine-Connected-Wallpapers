import {readFile} from 'node:fs/promises'
import {pack as trail} from '../scenes/lantern-trail/pack.js'
import {pack as maple} from '../scenes/maple-street/pack.js'

const files=new Set(['index.html','main.js','city.png','shadows.png','rail.png','cut.png','surface.png','roofs.png','plants.png'])
const cycleFiles=new Set([...files,'sky.png'])
for(const phase of ['dawn','day','dusk']){
  for(const layer of ['city','shadows','rail','cut','plants'])cycleFiles.add(phase+layer+'.png')
}
const routes=[
  ['/maple/',maple.name,new Set(['index.html','main.js',...maple.textures.map(t=>t+'.png')]),'maple'],
  ['/trail/',trail.name,new Set(['index.html','main.js',...[...trail.textures,...trail.sky.textures].map(t=>t+'.png')]),'trail'],
  ['/cycle/','Last Train Cycle',cycleFiles,'cycle'],
  ['/','Last Train',files,'build']
]
export async function serveScene(req,res){
  const url=req.url.split('?')[0]
  if(url==='/cycle' || url==='/trail' || url==='/maple'){
    res.writeHead(302,{Location:url+'/'}).end()
    return
  }
  const route=routes.find(([prefix])=>url.startsWith(prefix))
  if(!route){res.writeHead(404).end();return}
  const [prefix,folder,allowed,build]=route
  const file=url.slice(prefix.length)||'index.html'
  if(!allowed.has(file)){res.writeHead(404).end();return}
  try{
    const bytes=await readFile('dist/'+folder+'/'+file)
    res.setHeader('Content-Type',file.endsWith('html')?'text/html':file.endsWith('js')?'text/javascript':'image/png')
    res.end(bytes)
  }catch{res.writeHead(500).end('Run npm run '+build+' first')}
}
