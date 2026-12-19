import {createCanvas,loadImage} from '@napi-rs/canvas'
import {writeFile} from 'node:fs/promises'
import {once} from 'node:events'
import {pack} from '../scenes/lantern-trail/pack.js'
import {createRenderer} from '../scenes/lantern-trail/render.js'
import {Timeline} from '../engine/scene.js'
const art={}
for(const k of pack.textures)art[k]=await loadImage('dist/Lantern Trail/'+k+'.png')
const c=createCanvas(3840,2160)
const render=createRenderer(c,createCanvas(3840,2160),pack,art)
const levels=Array(100).fill(1)
const utc=hour=>Date.UTC(2026,11,23,8)+hour*3600000
let seed=28
const cues=new Timeline(pack,()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296))
if(process.argv.includes('--film')){
  for(let i=0;i<480;i++){
    const t=i/30
    const h=16.25+t*.76
    render(t,levels,cues.at(t,levels),h%24,utc(h))
    if(!process.stdout.write(c.data()))await once(process.stdout,'drain')
  }
}else{
  const sheet=createCanvas(1920,1080),g=sheet.getContext('2d')
  g.imageSmoothingQuality='high'
  for(const [i,h] of [16.5,18.75,21,26].entries()){
    render(5,levels,[],h%24,utc(h))
    if(i===2){
      const lamps=createCanvas(960,240),ctx=lamps.getContext('2d')
      for(const [j,[x,y]] of [pack.lamps[2],pack.lamps[4],pack.lamps[7],pack.lamps[10]].entries()){
        ctx.drawImage(c,Math.round(x*3840/1672)-90,Math.round(y*2160/941)-90,180,180,j*240,0,240,240)
      }
      await writeFile('review/trail-lanterns.png',await lamps.encode('png'))
    }
    g.drawImage(c,i%2*960,Math.floor(i/2)*540,960,540)
  }
  await writeFile('review/trail.png',await sheet.encode('png'))
}
