// Install the Maple Street Live package into a temporary Steam folder, run the
// bundled script, and compare what it paints with the approved street.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {mkdir,mkdtemp,readFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
import {install} from './install.js'
import {serveScene} from './serve-scene.js'
import {pack} from '../scenes/maple-street-live/pack.js'
import {createRenderer,effects} from '../scenes/maple-street-live/render.js'
import {pack as maple} from '../scenes/maple-street/pack.js'
import {createRenderer as streetRenderer} from '../scenes/maple-street/render.js'

const W=3840,H=2160,sx=W/pack.size[0],sy=H/pack.size[1]
const pixels=c=>c.getContext('2d').getImageData(0,0,W,H).data
// Node's canvas records every draw, with a copy of the 4K street, until its
// pixels are read. Settle each frame or a short loop fills the machine's RAM.
const settle=canvas=>{canvas.data();return new Promise(resolve=>setImmediate(resolve))}
const root=await mkdtemp(join(tmpdir(),'maple-live-'))
try{
  await mkdir(join(root,'steamui/screensavers'),{recursive:true})
  const {dest}=await install('maple-live',{root})
  const canvas=createCanvas(W,H),events={},art={}
  for(const key of pack.textures)art[key]=await loadImage(join(dest,key+'.png'))
  let next,index=0,wall
  const addEventListener=(name,fn)=>{events[name]=fn}
  runInNewContext(await readFile(join(dest,'main.js'),'utf8'),{
    location:new URL('file:///index.html'),console,addEventListener,
    document:{querySelector:()=>canvas,createElement:()=>createCanvas(W,H),addEventListener},
    Date:class extends Date{constructor(){super(wall)}},
    requestAnimationFrame(fn){next=fn;return 1},cancelAnimationFrame(){next=undefined},
    Image:class{constructor(){
      const key=pack.textures[index++],img=art[key]
      Object.defineProperty(img,'src',{set(file){assert.equal(file,key+'.png')}})
      img.decode=()=>Promise.resolve()
      return img
    }}
  })
  await new Promise(resolve=>setImmediate(resolve))
  const tick=(ms,hour)=>{wall=+new Date(2026,9,20,hour,0,0,ms);next(ms)}
  tick(0,13)
  const first=pixels(canvas)
  for(let ms=40;ms<=2000;ms+=40){tick(ms,13);await settle(canvas)}
  const later=pixels(canvas)
  let moved=0
  for(let k=0;k<first.length;k+=4)if(Math.abs(first[k]-later[k])+Math.abs(first[k+1]-later[k+1])+Math.abs(first[k+2]-later[k+2])>30)moved++
  assert(moved>5000,'The installed bundle animates')
  assert(moved<W*H*.02,'Motion stays small: '+moved)
  console.log('Installed bundle animates; '+(100*moved/W/H).toFixed(2)+'% of the picture changed in two seconds')

  // The opening frame is the static Maple Street except right around the cast,
  // whose outlines and the ground beneath them are repainted.
  const full=Array(64).fill(1)
  const scene=()=>{const c=createCanvas(W,H);return [c,createRenderer(c,createCanvas(W,H),pack,art,createCanvas)]}
  const [c,render]=scene()
  render(0,full,[],13)
  const still={},ref=createCanvas(W,H)
  for(const key of maple.textures)still[key]=await loadImage('dist/'+maple.name+'/'+key+'.png')
  streetRenderer(ref,createCanvas(W,H),maple,still)(0,full,[],13)
  const near=new Uint8Array(W*H)
  const moving=[...pack.cast.map(a=>a.box),...effects(pack.fx).map(e=>[e,e.at(0)]).filter(([,st])=>st).map(([e,st])=>e.bounds(st))]
  for(const [x0,y0,x1,y1] of moving)for(let y=Math.max(0,Math.floor((y0-12)*sy));y<Math.min(H,(y1+12)*sy);y++)
    near.fill(1,y*W+Math.max(0,Math.floor((x0-12)*sx)),y*W+Math.min(W,Math.ceil((x1+12)*sx)))
  const a=pixels(c),b=pixels(ref)
  let around=0,away=0
  for(let i=0,k=0;k<a.length;i++,k+=4){
    const d=Math.abs(a[k]-b[k])+Math.abs(a[k+1]-b[k+1])+Math.abs(a[k+2]-b[k+2])
    if(near[i]){if(d>60)around++}else if(d)away++
  }
  assert.equal(away,0,away+' pixels changed away from the cast')
  assert(around<W*H*.02)
  console.log('Opening frame matches Maple Street exactly away from the cast; '+(100*around/W/H).toFixed(1)+'% repainted around them')

  // Repainting only what moved must give the same picture as painting
  // everything, at every hour and while traffic passes behind things.
  const [one,step]=[c,render],[two,whole]=scene()
  for(const [hour,from,to] of [[13,612,626],[22,1098,1112],[18.2,478,492]]){
    step(from-.1,full,[],hour)
    for(let t=from;t<to;t+=1/10){step(t,full,[],hour);await settle(one)}
    step(to,full,[],hour)
    whole(0,full,[],hour===13?22:13)
    await settle(two)
    whole(to,full,[],hour)
    const p=pixels(one),q=pixels(two)
    let worst=0,wrong=0
    for(let k=0;k<p.length;k++){const d=Math.abs(p[k]-q[k]);if(d>worst)worst=d;if(d>6)wrong++}
    assert(wrong<40,'Trails at '+hour+':00, '+wrong+' values, worst '+worst)
    console.log('No trails after '+(to-from)+' s of traffic at '+hour+' h (largest difference '+worst+')')
  }

  // Street life never hides a resident: each window still changes at night
  // through a whole timetable, except while something really passes.
  const panes=ctx=>pack.windows.map(([x0,y0,x1,y1])=>{
    const w=x1-x0,h=y1-y0,d=ctx.getImageData(Math.round((x0+w*.2)*sx),Math.round((y0+h*.2)*sy),Math.round(w*.6*sx),Math.round(h*.6*sy)).data
    let n=0
    for(let i=0;i<d.length;i+=4)n+=.3*d[i]+.59*d[i+1]+.11*d[i+2]
    return n*4/d.length
  })
  const [v,view]=[c,render],ctx=v.getContext('2d'),empty=Array(64).fill(0)
  for(const t of [0,315,620,700,1105]){
    view(t||1e-6,empty,[],23)
    const dark=panes(ctx)
    view(t+.01,full,[],23)
    const change=panes(ctx).map((x,i)=>x-dark[i]),low=Math.min(...change)
    await settle(v)
    assert(low>40,'Window '+change.indexOf(low)+' barely changes at '+t+' s')
  }
  console.log('All 64 windows still show their resident at five points of the timetable')
}finally{await rm(root,{recursive:true,force:true})}
for(const file of ['','main.js',...pack.textures.map(name=>name+'.png')]){
  const res={setHeader(){},end(bytes){this.body=bytes}}
  await serveScene({url:'/maple-live/'+file},res)
  assert.deepEqual(res.body,await readFile('dist/'+pack.name+'/'+(file||'index.html')))
}
console.log('Local multiplayer served the complete Maple Street Live bundle')
console.log('Peak memory '+Math.round(process.resourceUsage().maxRSS/1024)+' MB')
