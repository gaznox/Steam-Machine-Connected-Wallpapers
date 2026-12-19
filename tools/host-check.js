// Run the actual bundle with a small DOM and in-memory transport. This
// exercises the canvas, frame and visibility paths without claiming to test
// Steam's host lifecycle or external connectivity.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {Hub} from '../server/hub.js'
import {build} from 'esbuild'
import {readFile} from 'node:fs/promises'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
const cycle=process.argv.includes('--cycle')
const base=cycle?'dist/Last Train Cycle/':'dist/Last Train/'
const bundle=await readFile(base+'main.js','utf8')
const pack=JSON.parse(await readFile(cycle?'dist/cycle.json':'dist/layout.json'))
const endpoint='wss://staging.example.invalid/presence'
async function compile(entry){
  const result=await build({entryPoints:[entry],bundle:true,write:false,
    define:{SCENE:JSON.stringify(pack),ENDPOINT:JSON.stringify(endpoint)}})
  return result.outputFiles[0].text
}
const online=await compile('engine/main.js')
const probe=await compile('engine/probe.js')
const images={}
for(const name of pack.textures)images[name+'.png']=await loadImage(base+name+'.png')
const clock={now:0}
const hub=new Hub({clock:()=>clock.now,schedule:fn=>queueMicrotask(fn)})
const room=hub.room
let opens=0
class Socket{
  constructor(url){
    assert(['ws://127.0.0.1:5173/presence',endpoint].includes(url))
    opens++
    this.readyState=0
    this.server={readyState:1,send:data=>this.onmessage({data}),close:()=>this.close()}
    hub.add(this.server)
    queueMicrotask(()=>{this.readyState=1;this.onopen()})
  }
  send(data){hub.message(this.server,data)}
  close(){
    if(this.readyState===3)return
    this.readyState=3
    hub.drop(this.server)
    this.onclose()
  }
}
function mount(live,script=bundle,local=0){
  const panel={}
  const canvas=createCanvas(3840,2160)
  const events={}
  const addEventListener=(name,f)=>{events[name]=f}
  const document={
    hidden:false,addEventListener,querySelector:name=>name==='canvas'?canvas:panel,createElement:()=>createCanvas(1,1)
  }
  let next,frame=0
  const environment={
    WebSocket:Socket, document, crypto,setTimeout,clearTimeout,performance:{now:()=>clock.now},console,
    innerWidth:3840,innerHeight:2160,devicePixelRatio:1,
    location:new URL(live==='steam'?'https://uioverride-last-train-online.steamscreensavers.host/index.html':live?'http://127.0.0.1:5173/':'file:///Last%20Train/index.html'),
    addEventListener, requestAnimationFrame:f=>{next=f;return ++frame},
    cancelAnimationFrame:()=>{next=undefined}
  }
  if(cycle){
    // The same UTC instant observed in two different time zones.
    environment.Date=class extends Date{
      constructor(){super(Date.UTC(2026,11,24,0)+clock.now)}
      getHours(){return local}
      getMinutes(){return this.getUTCMinutes()}
      getSeconds(){return this.getUTCSeconds()}
    }
  }
  // Real decoded image objects pass through the same await img.decode() path.
  const files=Object.values(images)
  let index=0
  environment.Image=class{
    constructor(){
      const img=files[index++]
      Object.defineProperty(img,"src",{set(file){assert.equal(images[file],img)},configurable:true})
      img.decode=()=>Promise.resolve()
      return img
    }
  }
  environment.window=environment
  runInNewContext(script,environment)
  return {
    tick(){
      const f=next
      assert(f)
      next=undefined
      f(clock.now)
    },
    events,panel,canvas,
    brightness:(x,y)=>canvas.getContext('2d').getImageData(x,y,1,1).data[0],
    hide(){document.hidden=true;events.visibilitychange();assert(!next)},
    resume(){document.hidden=false;events.visibilitychange()},
    pagehide(){events.pagehide();assert(!next)}
  }
}
const flush=()=>new Promise(resolve=>setImmediate(resolve))
const a=mount(true), b=mount(true,bundle,12)
await flush()
a.tick()
await flush()
async function advance(n,...clients){
  for(let i=0;i<n;i++){
    clock.now+=250
    for(const client of clients)client.tick()
    await flush()
  }
}
await advance(7,a)
assert.equal(room.members.size,1)
assert(a.brightness(540,621)>120)
assert(a.brightness(3160,1860)<60)
b.tick()
await flush()
await advance(7,a,b)
assert.equal(room.members.size,2)
assert(a.brightness(3160,1860)>120)
if(cycle){
  const sky=client=>client.canvas.getContext('2d').getImageData(2110,100,1,1).data[2]
  assert(sky(a)<130 && sky(b)>180)
  assert(b.brightness(540,621)>160 && b.brightness(3160,1860)>160)
  const sheet=createCanvas(2560,720)
  const ctx=sheet.getContext('2d')
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(a.canvas,0,0,1280,720)
  ctx.drawImage(b.canvas,1280,0,1280,720)
  const {writeFile}=await import('node:fs/promises')
  await writeFile('review/shared-city.png',await sheet.encode('png'))
  const lit=b.brightness(540,621)
  a.hide()
  await advance(13,b)
  assert(b.brightness(540,621)<lit-25)
  a.resume()
  await advance(8,a,b)
  assert.equal(b.brightness(540,621),lit)
  assert.equal(room.members.size,2)
}
b.hide()
assert.equal(room.members.size,1)
await advance(13,a)
assert(a.brightness(3160,1860)<60)
b.resume()
await advance(2,a,b)
assert.equal(room.members.size,2)
a.pagehide()
b.pagehide()
assert.equal(room.members.size,0)
if(cycle){
  console.log('Cycle passed simultaneous midnight and noon, both departures, returns and teardown')
}else{
const preview=mount(false)
await flush()
preview.tick()
assert(preview.brightness(540,621)>120 && preview.brightness(3160,1860)>120)
assert.equal(room.members.size,0)
preview.pagehide()
const before=opens
const short=mount('steam',online)
await flush()
await advance(9,short)
short.hide()
assert.equal(opens,before)
const steam=mount('steam',online)
await flush()
await advance(41,steam)
assert.equal(room.members.size,1)
steam.events.freeze()
assert.equal(room.members.size,0)
steam.events.resume()
await advance(41,steam)
assert.equal(room.members.size,1)
clock.now+=6000
steam.tick()
assert.equal(room.members.size,0)
steam.pagehide()
const file=mount(false,online)
await flush()
await advance(42,file)
assert.equal(room.members.size,0)
file.pagehide()
const check=mount('steam',probe)
await flush()
await advance(6,check)
assert.match(check.panel.textContent,/Connected/)
assert.match(check.panel.textContent,/3840 × 2160/)
assert.equal(room.members.size,0)
check.pagehide()
console.log('Steam simulation passed short preview, freeze, resume, stalled frames, file isolation and no-seat probe')
console.log('Packaged scripts passed two-viewer activation, visibility, return, teardown and offline checks')

}
