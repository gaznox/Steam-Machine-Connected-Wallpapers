import {createCanvas,loadImage} from '@napi-rs/canvas'
import {readFile,writeFile} from 'node:fs/promises'
import {once} from 'node:events'
import {createRenderer,fade} from '../engine/scene.js'

const pack=JSON.parse(await readFile('dist/cycle.json'))
const art={}
for(const k of pack.textures)art[k]=await loadImage('dist/'+pack.name+'/'+k+'.png')
const canvas=createCanvas(3840,2160)
const render=createRenderer(canvas,createCanvas(3840,2160),pack,art,createCanvas)
const utc=hour=>Date.UTC(2026,11,23,8)+hour*3600000
const levels=pack.anchors.map((_,i)=>+(i<13))
const train=pack.events.find(e=>e.kind==='passage')
if(process.argv.includes('--film')){
  const target=levels.slice()
  for(let i=0;i<30*24;i++){
    const t=i/30
    const hour=t<11?4+t*.6:t<13?10.6+(t-11)*1.9:14.4+(t-13)*.6
    if(i===80 || i===460)target[1]=0
    if(i===241 || i===595)target[1]=1
    fade(levels,target,1/30)
    const p=(t-6)/train.duration
    render(t+50,levels,p>=0 && p<1?[{event:train,p}]:[],hour,utc(hour))
    if(!process.stdout.write(canvas.data()))await once(process.stdout,'drain')
  }
}else{
  const small=createCanvas(1280,720),s=small.getContext('2d')
  s.imageSmoothingQuality='high'
  const sheet=createCanvas(1920,1080),ctx=sheet.getContext('2d')
  ctx.imageSmoothingQuality='high'
  for(const [idx,hour] of [6.85,12,18,22,5.8,7.85,16.2,18.45,19.15].entries()){
    render(3,levels,[],hour,utc(hour))
    if(idx<4)ctx.drawImage(canvas,idx%2*960,Math.floor(idx/2)*540,960,540)
    s.drawImage(canvas,0,0,1280,720)
    await writeFile('/tmp/clock-'+hour+'.png',await small.encode('png'))
  }
  await writeFile('review/local-time.png',await sheet.encode('png'))
}
