import {packageScene,validateURL} from './package.js'
import {mkdir,writeFile} from 'node:fs/promises'
const url=validateURL(process.env.PRESENCE_URL)
const slug=process.env.SCENE_PACK||'last-train'
if(!/^[a-z0-9-]+$/.test(slug))throw Error('Invalid pack name')
const {pack}=await import('../scenes/'+slug+'/pack.js')
const {bake}=await import('../scenes/'+slug+'/bake.js')
if(!/^[a-zA-Z0-9 -]+$/.test(pack.name))throw Error('Invalid scene name')

const out = 'dist/' + pack.name
await mkdir(out, {recursive:true})
const W=3840,H=2160
pack.textures=await bake(pack,out,W,H)
await writeFile('dist/layout.json',JSON.stringify(pack))
await packageScene(pack)
if(url)await packageScene(pack,url)
await packageScene(pack,url,true)
