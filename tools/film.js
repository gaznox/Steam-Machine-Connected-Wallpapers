// Feed uncompressed RGBA frames to an encoder through stdout.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {readFile} from 'node:fs/promises'
import {once} from 'node:events'
import {createRenderer,fade} from '../engine/scene.js'
const pack=JSON.parse(await readFile('dist/layout.json'))
const art={}
for(const k of ['city','rail','shadows'])art[k]=await loadImage('dist/'+pack.name+'/'+k+'.png')
const canvas=createCanvas(3840,2160)
const render=createRenderer(canvas,createCanvas(3840,2160),pack,art,createCanvas)
const levels=Array(pack.anchors.length).fill(1)
const targets=levels.slice()
for(let i=0;i<30*18;i++){
  const t=i/30
  // Review choreography only. No synthetic presence in the server.
  targets[0]=t>=2 && t<9 ? 0:1
  targets[4]=t>=6 && t<13 ? 0:1
  targets[5]=t>=8 && t<12 ? 0:1
  fade(levels,targets,1/30)
  const events=[]
  for(const [kind,start] of [['shadow',9],['blink',6],['meteor',14]]){
    const event=pack.events.find(e=>e.kind===kind)
    const p=(t-start)/event.duration
    if(p>=0 && p<1)events.push({event,p,pane:event.panes?.[1]})
  }
  render(t,levels,events)
  if(!process.stdout.write(canvas.data()))await once(process.stdout,'drain')
}
