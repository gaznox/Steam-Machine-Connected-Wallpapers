import {createCanvas,loadImage} from '@napi-rs/canvas'
import {readFile,writeFile} from 'node:fs/promises'
import {once} from 'node:events'
import {createRenderer} from '../engine/scene.js'
import {moonPosition} from '../engine/moon.js'
import {lighting} from '../engine/cycle.js'

const pack=JSON.parse(await readFile('dist/cycle.json'))
const art={}
for(const k of pack.textures)art[k]=await loadImage('dist/'+pack.name+'/'+k+'.png')
const canvas=createCanvas(3840,2160)
const render=createRenderer(canvas,createCanvas(3840,2160),pack,art,createCanvas)
const levels=pack.anchors.map((_,i)=>+(i<16))
const train=pack.events.find(e=>e.kind==='passage')
// A fixed UTC-8 December night, reproducible regardless of the build machine.
const instant=(day,hour)=>Date.UTC(2026,11,day,8)+hour*3600000
if(process.argv.includes('--film')){
  for(let i=0;i<30*20;i++){
    const t=i/30
    const hour=19.25+t*.75
    const p=(t-3)/train.duration
    render(t+50,levels,p>=0 && p<1?[{event:train,p}]:[],hour,instant(26,hour))
    if(!process.stdout.write(canvas.data()))await once(process.stdout,'drain')
  }
}else{
  const small=createCanvas(1280,720),s=small.getContext('2d')
  s.imageSmoothingQuality='high'
  const sheet=createCanvas(1600,800),ctx=sheet.getContext('2d')
  const phases=[[13,21],[16,23],[19,20],[23,23.5],[27,1.5],[30,4],[33,4.5],[8,22]]
  for(const [i,[day,hour]] of phases.entries()){
    const utc=instant(day,hour)
    const moon=moonPosition(pack.cycle,hour,utc,lighting(pack.cycle,hour)?.daylight||0)
    render(3,levels,[],hour,utc)
    const x=Math.round((moon?.x??1356)*3840/1672)
    const y=Math.round((moon?.y??140)*2160/941)
    ctx.drawImage(canvas,x-200,Math.max(0,y-200),400,400,i%4*400,Math.floor(i/4)*400,400,400)
    s.drawImage(canvas,0,0,1280,720)
    await writeFile('/tmp/moon-'+day+'.png',await small.encode('png'))
    if(day===19)await writeFile('review/moon-evening-4k.png',await canvas.encode('png'))
  }
  await writeFile('review/moon-phases.png',await sheet.encode('png'))
}
