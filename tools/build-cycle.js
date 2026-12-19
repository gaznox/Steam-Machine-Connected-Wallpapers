import {mkdir,writeFile} from 'node:fs/promises'
import {pack} from '../scenes/last-train-cycle/pack.js'
import {bake} from '../scenes/last-train-cycle/bake.js'
import {packageScene,validateURL} from './package.js'

const url=validateURL(process.env.PRESENCE_URL)
const out='dist/'+pack.name
await mkdir(out,{recursive:true})
pack.textures=await bake(pack,out,3840,2160)
await writeFile('dist/cycle.json',JSON.stringify(pack))
await packageScene(pack)
if(url)await packageScene(pack,url)
