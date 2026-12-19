// Run each installed bundle with decoded assets and a controllable local
// clock. The original ZIP and its unpacked directory are read-only here.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {mkdir,mkdtemp,readFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
import {install} from './install.js'
import {serveScene} from './serve-scene.js'

import {pack} from '../scenes/lantern-trail/pack.js'
const root=await mkdtemp(join(tmpdir(),'train-trail-'))
const W=3840,H=2160
async function mount(folder,textures){
  const canvas=createCanvas(W,H)
  const events={},art={}
  for(const key of textures)art[key]=await loadImage(join(folder,key+'.png'))
  let next,index=0,wall
  const addEventListener=(name,fn)=>{events[name]=fn}
  const environment={
    location:new URL('file:///index.html'),console,addEventListener,
    document:{querySelector:()=>canvas,createElement:()=>createCanvas(1,1),addEventListener},
    Date:class extends Date{constructor(){super(wall)}},
    requestAnimationFrame(fn){next=fn;return 1},
    cancelAnimationFrame(){next=undefined},
    Image:class{
      constructor(){
        const key=textures[index++],img=art[key]
        Object.defineProperty(img,'src',{set(file){assert.equal(file,key+'.png')}})
        img.decode=()=>Promise.resolve()
        return img
      }
    }
  }
  runInNewContext(await readFile(join(folder,'main.js'),'utf8'),environment)
  await new Promise(resolve=>setImmediate(resolve))
  return {
    art,canvas,
    tick(ms,hour){
      wall=+new Date(2026,6,1,hour,0,0,ms)
      next(ms)
    },
    wake(){events.pagehide();events.pageshow()}
  }
}
try{
  await mkdir(join(root,"steamui/screensavers"),{recursive:true})
  const {dest}=await install('trail',{root})
  const view=await mount(dest,pack.textures)
  const ctx=view.canvas.getContext('2d')
  const red=(x,y)=>ctx.getImageData(x*W/1672,y*H/941,1,1).data[0]
  view.tick(0,17)
  const sunset=red(570,360)
  view.tick(50,17)
  view.wake()
  view.tick(0,23)
  assert(red(570,360)<sunset-80)
  assert(red(1530,666)>150)
  const {createRenderer}=await import('../scenes/lantern-trail/render.js')
  // Hot paper centers with almost white RGB must not punch holes in
  // the lamp texture. Sample every bright interior pixel on the original.
  const {loadImage:load}=await import('@napi-rs/canvas')
  const ref=createCanvas(W,H).getContext('2d')
  ref.imageSmoothingQuality='high'
  ref.drawImage(await load('concepts/lantern-trail-refined.png'),0,0,W,H)
  const mask=createCanvas(W,H).getContext('2d')
  mask.drawImage(view.art.lamps,0,0)
  let samples=0
  for(const [x,y,w,h,on] of pack.lamps){
    if(!on)continue
    const region=[(x-.4*w)*W/1672,(y-.4*h)*H/941,.8*w*W/1672,.8*h*H/941]
    const original=ref.getImageData(...region).data
    const layer=mask.getImageData(...region).data
    for(let k=0;k<original.length;k+=4){
      if(original[k]<245 || original[k+1]<214 || original[k+2]<191)continue
      samples++
      assert(layer[k+3]>240,'Transparent hot pane at '+x)
    }
  }
  assert(samples>100)
  console.log(samples,'bright pane pixels checked')
  const render=createRenderer(view.canvas,createCanvas(W,H),pack,view.art)
  const levels=Array(100).fill(0)
  function sample(){
    return pack.lamps.map(([x,y,w,h])=>{
      const data=ctx.getImageData((x-w*.35)*W/1672,(y-h*.35)*H/941,w*.7*W/1672,h*.7*H/941).data
      let n=0
      for(let i=0;i<data.length;i+=4)n+=data[i]
      return n*4/data.length
    })
  }
  render(1,levels,[],23,0)
  const dark=sample()
  levels.fill(1)
  render(1,levels,[],23,0)
  sample().forEach((value,i)=>assert(value>dark[i]+40,'Dim lamp '+i))
  render(6,levels,pack.events.map(event=>({event,p:.5})),14,0)
  console.log('Installed forest, clock, all 12 lanterns and combined events passed')
}finally{await rm(root,{recursive:true,force:true})}

// Local multiplayer must serve exactly the files included in the package.
for(const file of ['','main.js',...pack.textures.map(name=>name+'.png')]){
  const res={setHeader(){},end(bytes){this.body=bytes}}
  await serveScene({url:'/trail/'+file},res)
  assert.deepEqual(res.body,await readFile('dist/Lantern Trail/'+(file||'index.html')))
}
console.log('Local multiplayer served the complete Lantern Trail bundle')
