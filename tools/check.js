import {createCanvas, loadImage} from '@napi-rs/canvas'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {createRenderer,Timeline} from '../engine/scene.js'
const pack=JSON.parse(await readFile('dist/layout.json'))
const art={}
for(const k of ['city','rail','shadows'])art[k]=await loadImage('dist/'+pack.name+'/'+k+'.png')
await mkdir('review',{recursive:true})
const canvas=createCanvas(3840,2160)
const render=createRenderer(canvas,createCanvas(3840,2160),pack,art,createCanvas)
const c=canvas.getContext('2d')
const levels=Array(pack.anchors.length).fill(1)
render(0,levels)
assert.equal(art.city.width,3840)
assert.equal(art.city.height,2160)
const data=()=>Buffer.from(c.getImageData(0,0,3840,2160).data.buffer)
const opening=data()
const source=createCanvas(3840,2160).getContext('2d')
source.imageSmoothingQuality='high'
source.drawImage(await loadImage(pack.reference),0,0,3840,2160)
// Every pixel outside the five vent regions must still match the approved
// source, including on the first frame. Also require actual moving vapor
// in each region, not a baked plume with no motion.
const reference=Buffer.from(source.getImageData(0,0,3840,2160).data.buffer)
const vents=[[574,300,728,424],[632,676,816,820],[1397,419,1558,580],
             [906,474,1007,550],[1180,416,1312,519]]
const restored=vents.map(()=>0),active=vents.map(()=>0)
const clean=createCanvas(3840,2160).getContext('2d')
clean.drawImage(art.city,0,0)
const background=clean.getImageData(0,0,3840,2160).data
// A room's own light is the one other thing that may differ, and only a little.
const lit=new Uint8Array(3840*2160),masks=createCanvas(art.shadows.width,art.shadows.height).getContext('2d')
masks.drawImage(art.shadows,0,0)
const shade=masks.getImageData(0,0,art.shadows.width,art.shadows.height).data
for(const [u,v,w,h,x,y] of pack.tiles)for(let j=0;j<h;j++)for(let i=0;i<w;i++)
  if(shade[4*((v+j)*art.shadows.width+u+i)+3])lit[(y+j)*3840+x+i]=1
for(let k=0;k<opening.length;k+=4){
  const changed=lit[k/4]?[0,1,2].some(n=>Math.abs(opening[k+n]-reference[k+n])>42):
    opening.readUInt32LE(k)!==reference.readUInt32LE(k)
  const moving=opening[k]!==background[k]
  if(!changed && !moving)continue
  const x=k/4%3840*1672/3840,y=Math.floor(k/4/3840)*941/2160
  const id=vents.findIndex(([l,t,r,b])=>x>=l && x<=r && y>=t && y<=b)
  assert(id>=0,'Unexpected change at '+x+','+y)
  if(reference[k]-background[k]>15)restored[id]++
  if(moving)active[id]++
}
assert(restored.every(n=>n>300) && active.every(n=>n>300))
render(0,levels)
assert(opening.equals(data()),'redrawing the first frame changed it')
async function snapshot(file,w,h,x=0,y=0,width=3840,height=2160){
 const preview=createCanvas(w,h)
 const g=preview.getContext('2d')
 g.imageSmoothingQuality='high'
 g.drawImage(canvas,x,y,width,height,0,0,w,h)
 await writeFile(file+'.png',await preview.encode('png'))
}
await writeFile('review/last-train-4k.png',await canvas.encode('png'))
await snapshot('/tmp/start',1280,720)
render(2,levels)
await snapshot('/tmp/train',1000,270,1770,1460,1000,270)
render(10,levels)
await snapshot('/tmp/rail',1000,270,1770,1460,1000,270)
levels.fill(0)
render(12,levels)
await snapshot('/tmp/empty',1672,941)
levels[0]=1
render(16,levels)
await snapshot('review/one-room-4k',3840,2160)
await snapshot('/tmp/solo',1280,720)
await snapshot('/tmp/window',700,800,220,400,700,800)
const timeline=new Timeline(pack,()=>0)
levels.fill(1)
render(300,levels,timeline.at(300,levels))
render(306,levels,timeline.at(306,levels))
await snapshot('/tmp/arrival',1000,270,1770,1460,1000,270)
for(const event of pack.events){
 const cue={event,p:.5,pane:event.panes?.[0]}
 render(320,levels,[cue])
 await snapshot('/tmp/'+event.kind,1280,720)
 render(330,levels)
}
levels.fill(1.28)
render(340,levels)
await snapshot('/tmp/stacked',1280,720)
levels.fill(1)
render(341,levels)
const dryFrame=data()
render(341,levels,[{event:pack.events.find(e=>e.kind==='shower'),p:.4}])
assert(!dryFrame.equals(data()),'shower missing')
render(341,levels)
assert(dryFrame.equals(data()),'rain left a residual layer')
console.log('Verified 4K scene outside five animated vents, rendered empty, solo and event frames')
