// Run each installed bundle with decoded assets and a controllable local
// clock. The original ZIP and its unpacked directory are read-only here.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {mkdir,mkdtemp,readFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
import {install} from './install.js'
import {moonPosition} from '../engine/moon.js'
import {createRenderer} from '../engine/scene.js'

const pack=JSON.parse(await readFile('dist/cycle.json'))
const root=await mkdtemp(join(tmpdir(),'train-cycle-'))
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
    // Both bundles must draw the same weather to be compared.
    Math:Object.assign(Object.create(Math),{random:()=>.5}),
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
// The only permitted differences at night are the erased original moon
// and the time-dependent disc and bloom. Compare the rest of every row.
function checkNight(base,live,hour,ms){
  const a=base.canvas.data(),b=live.canvas.data()
  const utc=+new Date(2026,6,1,hour,0,0,ms)
  const body=moonPosition(pack.cycle,hour,utc,0)
  const regions=[[1356,140,143]]
  if(body)regions.push([body.x,body.y,158])
  const sx=W/pack.size[0],sy=H/pack.size[1]
  for(let y=0;y<H;y++){
    const ignore=regions.filter(([,cy,r])=>Math.abs(cy-y/sy)<r)
      .map(([cx,,r])=>[Math.floor((cx-r)*sx),Math.ceil((cx+r)*sx)])
      .sort((a,b)=>a[0]-b[0])
    let left=0
    for(const [right,end] of [...ignore,[W,W]]){
      const i=4*(y*W+left),j=4*(y*W+right)
      if(j>i)assert(a.subarray(i,j).equals(b.subarray(i,j)),'Night changed at row '+y)
      left=Math.max(left,end)
    }
  }
  const sample=(x,y)=>live.canvas.getContext('2d').getImageData(Math.round(x*sx),Math.round(y*sy),1,1).data[0]
  if(!body || Math.hypot(body.x-1356,body.y-140)>30)assert(sample(1356,140)<100,'Static moon still visible')
  if(body && body.lit>.7 && body.visibility>.9)assert(sample(body.x,body.y)>100,'Moving moon is missing')
}
try{
  await mkdir(join(root,'steamui/screensavers'),{recursive:true})
  const {dest}=await install('cycle',{root})
  const base=await mount('dist/Last Train',['city','shadows','rail','plants'])
  const live=await mount(dest,pack.textures)
  for(const ms of [0,1350,3200,7100,8200]){
    base.tick(ms,22)
    live.tick(ms,22)
    checkNight(base,live,22,ms)
  }
  live.wake()
  live.tick(0,12)
  const blue=live.canvas.getContext('2d').getImageData(2100,100,1,1).data[2]
  assert(blue>180,'Local noon failed')
  live.wake()
  live.tick(0,0)
  base.wake()
  base.tick(0,0)
  checkNight(base,live,0,0)
  console.log('Installed bundle preserves the city outside both lunar regions and follows the clock at wake.')
  const c=createCanvas(W,H)
  const render=createRenderer(c,createCanvas(W,H),pack,live.art,createCanvas)
  const levels=pack.anchors.map(()=>0)
  const instant=Date.UTC(2026,11,24,1,28)
  for(const h of [5,6.65,9.5,12,15.5,18.35,20]){
    render(11,levels,[],h,instant)
    const dark=c.getContext('2d').getImageData(540,621,1,1).data[0]
    levels[0]=1
    render(11,levels,[],h,instant)
    const lit=c.getContext('2d').getImageData(540,621,1,1).data[0]
    assert(lit>dark+25,'Insufficient room contrast at '+h+' ('+dark+' to '+lit+')')
    levels[0]=0
    render(11,levels,[],h-.0001,instant)
    const a=Buffer.from(c.data())
    render(11,levels,[],h+.0001,instant)
    const b=c.data()
    let difference=0
    for(let i=0;i<a.length;i+=4)difference+=Math.abs(a[i]-b[i])
    assert(difference/(W*H)<.35,'Discontinuity at '+h)
  }
  console.log('Room contrast and transitions passed at all stops and noon.')
}finally{
  await rm(root,{recursive:true,force:true})
}

import {serveScene} from './serve-scene.js'
for(const url of ['/','/cycle/','/cycle/main.js',...pack.textures.map(k=>'/cycle/'+k+'.png'),'/cycle','/cycle/../package.json','/sky.png']){
  const res={
    status:200,
    writeHead(code,headers){this.status=code;this.headers=headers;return this},
    setHeader(key,value){this.type=value},
    end(data){this.data=data}
  }
  await serveScene({url},res)
  if(url==='/cycle'){
    assert.equal(res.status,302)
    assert.equal(res.headers.Location,'/cycle/')
  }else if(url.includes('..') || url==='/sky.png')assert.equal(res.status,404)
  else{
    assert.equal(res.status,200)
    const file=url==='/'?'dist/Last Train/index.html':'dist/Last Train Cycle/'+(url.slice(7)||'index.html')
    assert(res.data.equals(await readFile(file)),url)
  }
}
console.log('Local preview routes and all Cycle assets passed')
