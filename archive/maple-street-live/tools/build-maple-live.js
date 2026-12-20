import {mkdir} from 'node:fs/promises'
import {pack} from '../scenes/maple-street-live/pack.js'
import {bake} from '../scenes/maple-street-live/bake.js'
import {packageScene,validateURL} from './package.js'

const url=validateURL(process.env.PRESENCE_URL)
const out='dist/'+pack.name
await mkdir(out,{recursive:true})
await bake(pack,out,3840,2160)
await packageScene(pack)
if(url)await packageScene(pack,url)
