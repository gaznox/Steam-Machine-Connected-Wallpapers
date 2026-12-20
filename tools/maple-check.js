// Run the installed Maple Street bundle with decoded assets and a controllable
// local clock, then check every presence window with the production renderer.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {mkdir,mkdtemp,readFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
import {install} from './install.js'
import {serveScene} from './serve-scene.js'
import {pack} from '../scenes/maple-street/pack.js'
import {createRenderer} from '../scenes/maple-street/render.js'

const W=3840,H=2160,sx=W/1672,sy=H/941
const root=await mkdtemp(join(tmpdir(),'maple-street-'))
async function mount(folder){
  const canvas=createCanvas(W,H),events={},art={}
  for(const key of pack.textures)art[key]=await loadImage(join(folder,key+'.png'))
  let next,index=0,wall
  const addEventListener=(name,fn)=>{events[name]=fn}
  runInNewContext(await readFile(join(folder,'main.js'),'utf8'),{
    location:new URL('file:///index.html'),console,addEventListener,
    document:{querySelector:()=>canvas,createElement:()=>createCanvas(W,H),addEventListener},
    Date:class extends Date{constructor(){super(wall)}},
    requestAnimationFrame(fn){next=fn;return 1},
    cancelAnimationFrame(){next=undefined},
    Image:class{
      constructor(){
        const key=pack.textures[index++],img=art[key]
        Object.defineProperty(img,'src',{set(file){assert.equal(file,key+'.png')}})
        img.decode=()=>Promise.resolve()
        return img
      }
    }
  })
  await new Promise(resolve=>setImmediate(resolve))
  return {art,canvas,tick(ms,hour){wall=+new Date(2026,9,20,hour,0,0,ms);next(ms)},
    wake(){events.pagehide();events.pageshow()}}
}
// Mean luminance over the inner part of each pane, where the glass is.
function panes(ctx){
  return pack.windows.map(([x0,y0,x1,y1])=>{
    const w=x1-x0,h=y1-y0
    const data=ctx.getImageData(Math.round((x0+w*.2)*sx),Math.round((y0+h*.2)*sy),
      Math.round(w*.6*sx),Math.round(h*.6*sy)).data
    let n=0
    for(let i=0;i<data.length;i+=4)n+=.3*data[i]+.59*data[i+1]+.11*data[i+2]
    return n*4/data.length
  })
}
try{
  await mkdir(join(root,'steamui/screensavers'),{recursive:true})
  const {dest}=await install('maple',{root})
  const view=await mount(dest)
  const ctx=view.canvas.getContext('2d')
  view.tick(0,23)
  const night=panes(ctx)
  const on=night.filter((_,i)=>pack.offline[i]),off=night.filter((_,i)=>!pack.offline[i])
  assert(Math.min(...on)>Math.max(...off),'Offline residents must outshine empty rooms at night')
  const level=()=>{
    const data=ctx.getImageData(0,0,W,H).data
    let n=0
    for(let i=0;i<data.length;i+=64)n+=data[i]+data[i+1]+data[i+2]
    return n*64/data.length
  }
  const dark=level()
  view.tick(40,23)
  view.wake()
  view.tick(0,13)
  assert(level()>dark*1.8,'Daylight returns after wake')
  console.log('Installed bundle: offline residents, night, wake and daylight passed')

  // Every position must stay visible after foreground occlusion, by day and night.
  const render=createRenderer(view.canvas,createCanvas(W,H),pack,view.art)
  const empty=Array(64).fill(0),full=Array(64).fill(1)
  // Daylight contrast is lower by design. Window 25 is painted with a pale
  // sky reflection in its upper panes and is the weakest by day.
  for(const [hour,margin] of [[23,40],[13,15]]){
    render(1,empty,[],hour)
    const dark=panes(ctx)
    render(2,full,[],hour)
    const change=panes(ctx).map((v,i)=>v-dark[i])
    change.forEach((d,i)=>assert(d>margin,'Window '+i+' barely changes at '+hour+':00 ('+d.toFixed(1)+')'))
    const weakest=change.indexOf(Math.min(...change))
    console.log('All 64 windows change at '+hour+':00. Weakest is window '+weakest+' at '+
      change[weakest].toFixed(0)+', median '+change.sort((a,b)=>a-b)[32].toFixed(0)+' luminance')
  }

  // A fully occupied afternoon reproduces the approved drawing exactly,
  // apart from the soft spill around each window and the two spare panes
  // that are always dark.
  render(3,full,[],13)
  const ref=createCanvas(W,H).getContext('2d')
  ref.drawImage(await loadImage(pack.source),0,0)
  const a=ctx.getImageData(0,0,W,H).data,b=ref.getImageData(0,0,W,H).data
  const near=new Uint8Array(W*H)
  const mark=(x0,y0,x1,y1)=>{
    for(let y=Math.max(0,Math.floor(y0*sy));y<Math.min(H,y1*sy);y++)
      near.fill(1,y*W+Math.max(0,Math.floor(x0*sx)),y*W+Math.min(W,Math.ceil(x1*sx)))
  }
  for(const [x0,y0,x1,y1] of pack.windows){
    const r=Math.max(x1-x0,y1-y0)*1.3,cx=(x0+x1)/2,cy=(y0+y1)/2
    mark(cx-r,cy-r,cx+r,cy+r)
  }
  for(const [x0,y0,x1,y1] of pack.dark)mark(x0-2,y0-2,x1+2,y1+2)
  let changed=0
  for(let i=0,k=0;i<W*H;i++,k+=4)if(!near[i] && (a[k]!==b[k]||a[k+1]!==b[k+1]||a[k+2]!==b[k+2]))changed++
  assert.equal(changed,0,changed+' pixels changed away from the windows')
  console.log('Full afternoon matches the approved art pixel for pixel away from the windows')
}finally{await rm(root,{recursive:true,force:true})}

for(const file of ['','main.js',...pack.textures.map(name=>name+'.png')]){
  const res={setHeader(){},end(bytes){this.body=bytes}}
  await serveScene({url:'/maple/'+file},res)
  assert.deepEqual(res.body,await readFile('dist/'+pack.name+'/'+(file||'index.html')))
}
console.log('Local multiplayer served the complete Maple Street bundle')
