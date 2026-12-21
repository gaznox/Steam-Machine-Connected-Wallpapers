import {civilClock} from './cycle.js'
import {createRenderer} from './renderer.js'
import {Timeline,fade,intensity} from './scene.js'
import {shown} from './rooms.js'
import {join} from './presence.js'
import {createLive} from './live.js'
import {createPace} from './pace.js'
import {createWorld} from './world.js'
let canvas=document.querySelector('canvas')
const pack=SCENE
// Different weather each time the screensaver loads.
if(pack.wind)pack.wind.seed=Math.floor(Math.random()*1e6)
const local=location.protocol==='http:' && ['127.0.0.1','localhost'].includes(location.hostname)
const steam=location.protocol==='https:' && location.hostname.endsWith('.steamscreensavers.host')
const endpoint=steam ? ENDPOINT : local ? 'ws://'+location.host+'/presence' : ''
const warmup=steam?10000:0

function makeCanvas(w,h){
  const out=document.createElement('canvas')
  out.width=w
  out.height=h
  return out
}
async function load(names){
  const art={}
  await Promise.all(names.map(async key=>{
    const img=new Image()
    img.src=key+'.png'
    await img.decode()
    art[key]=img
  }))
  return art
}

async function start(){
  const art=await load(pack.textures)
  const world=createWorld(pack)
  let live,render,tries=0
  async function open(){
    live=undefined
    try{
      if(tries++<2)live=await createLive(canvas,pack,load,makeCanvas)
    }catch(err){
      console.warn('Using the painted sky',err)
      renew()
    }
    if(live)canvas.addEventListener('webglcontextlost',()=>{render=undefined;renew();open()},{once:true})
    render=live?createRenderer(live.city,live.buffer,pack,{...art,...live.art},live.make||makeCanvas,world.wind):
      createRenderer(canvas,makeCanvas(canvas.width,canvas.height),pack,art,makeCanvas,world.wind)
  }
  // A canvas stays tied to the GPU once it has been used there.
  function renew(){
    const next=canvas.cloneNode()
    canvas.replaceWith(next)
    canvas=next
  }
  await open()
  const hour=pack.cycle ? civilClock() : null
  const count=pack.anchors.length
  const levels=Array(count).fill(0)
  const solo=Array(count).fill(0),glow=Array(count).fill(0)
  const offline=pack.offline ? [...pack.offline] : Array(count).fill(1)
  let date,sampled,epoch
  const pace=createPace()
  let targets,frame,started,last,timeline,connection,seen
  function state(counts,self){
    if(!counts){targets=offline;return}
    solo.fill(0)
    solo[self]=1
    if(!seen){
      // Existing neighbors are already home. Warm only the arriving light.
      for(let i=0;i<count;i++)if(i!==self || counts[i]>1)levels[i]=intensity(counts[i])
      seen=true
    }
    targets=counts
  }
  function tick(now){
    if(document.hidden || document.prerendering){stop();return}
    // A compositor pause may arrive without a DOM lifecycle event.
    if(started!==undefined && now-last>5000)stop()
    if(started===undefined) {
      started=last=now
      timeline=new Timeline({...pack,events:live?world.events:pack.events.filter(e=>e.kind!=='birds')})
      levels.fill(endpoint?0:1)
      if(!endpoint && pack.offline)levels.splice(0,count,...pack.offline)
      solo.fill(0)
      solo[0]=1
      const onlineAvailable=typeof navigator==='undefined' || navigator.onLine!==false
      targets=endpoint?(onlineAvailable?solo:offline):levels
      seen=false
    }
    if(!render){last=now;frame=requestAnimationFrame(tick);return}
    const elapsed=now-started,due=!elapsed || now-last>=1000/30-.5,detail=pace(now,due)
    if(due){
      if(endpoint && !connection && elapsed>=warmup)connection=join(endpoint,count,state,undefined,()=>{targets=offline})
      connection?.tick(now)
      if(endpoint)fade(levels,targets,Math.min(.25,(now-last)/1000))
      if(hour && (!elapsed || sampled!==Math.floor(elapsed/1000))){
        date=new Date()
        sampled=Math.floor(elapsed/1000)
      }
      if(live && !elapsed)epoch=Date.now()
      const time=elapsed/1000,local=hour?.(time,date),utc=epoch+elapsed
      const sky=live && world.at(local,utc,time)
      // Scenes with homes let each light come on in its own way.
      if(pack.screens)for(let i=0;i<count;i++)glow[i]=shown(i,levels[i])
      render(time,pack.screens?glow:levels,timeline.at(time,levels,live && (e=>world.allows(e,utc,local))),local,date?.getTime(),sky?.air)
      live?.present(sky,render.patches,render.flyers,detail,render.changed)
      if(!elapsed)canvas.setAttribute?.("data-rendered","true")
      last=now
    }
    frame=requestAnimationFrame(tick)
  }
  function stop(){
    pace.rest()
    cancelAnimationFrame(frame)
    frame=started=undefined
    connection?.close()
    connection=undefined
  }
  function activate(){
    if(document.hidden || document.prerendering)stop()
    else if(frame===undefined)frame=requestAnimationFrame(tick)
  }
  addEventListener('pagehide',stop)
  addEventListener('pageshow',activate)
  document.addEventListener('freeze',stop)
  document.addEventListener('resume',activate)
  document.addEventListener('prerenderingchange',activate)
  document.addEventListener('visibilitychange',activate)
  activate()
}
start().catch(err=>console.error('Scene load failed',err))
