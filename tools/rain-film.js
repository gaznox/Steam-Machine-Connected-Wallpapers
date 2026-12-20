// Exercise the actual shared allocator and fades with scripted activation
// times. A shortened review cut starts partway into a shower.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {readFile} from 'node:fs/promises'
import {once} from 'node:events'
import {createRenderer,fade} from '../engine/scene.js'
import {Room} from '../server/room.js'
const pack=JSON.parse(await readFile('dist/layout.json'))
const art={}
for(const k of pack.textures)art[k]=await loadImage('dist/'+pack.name+'/'+k+'.png')
const canvas=createCanvas(3840,2160)
const render=createRenderer(canvas,createCanvas(3840,2160),pack,art,createCanvas)
const room=new Room()
const target=room.tiers.get(32)
const arrive=(time)=>room.enter(crypto.randomUUID(),32,()=>{},time)
const leases=Array.from({length:11},()=>arrive(0))
const levels=target.slice()
const rain=pack.events.find(e=>e.kind==='shower')
for(let i=0;i<30*14;i++){
  const t=i/30
  if(i===30)leases[0].leave()
  if(i===100)leases[4].leave()
  if(i===175 || i===260)arrive(t*1000)
  fade(levels,target,1/30)
  render(120+t,levels,[{event:rain,p:(45+t)/rain.duration}])
  if(!process.stdout.write(canvas.data()))await once(process.stdout,'drain')
}
