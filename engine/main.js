import {civilClock} from './cycle.js'
import {createRenderer} from './renderer.js'
import {Timeline,fade,intensity} from './scene.js'
import {join} from './presence.js'
const canvas=document.querySelector('canvas')
const buffer=document.createElement('canvas')
buffer.width=canvas.width
buffer.height=canvas.height
const pack=SCENE
// Different weather each time the screensaver loads.
if(pack.wind)pack.wind.seed=Math.floor(Math.random()*1e6)
const local=location.protocol==='http:' && ['127.0.0.1','localhost'].includes(location.hostname)
const steam=location.protocol==='https:' && location.hostname.endsWith('.steamscreensavers.host')
const endpoint=steam ? ENDPOINT : local ? 'ws://'+location.host+'/presence' : ''
const warmup=steam?10000:0

async function start(){
  const art={}
  await Promise.all(pack.textures.map(async key=>{
    const img=new Image()
    img.src=key+'.png'
    await img.decode()
    art[key]=img
  }))
  const render=createRenderer(canvas,buffer,pack,art)
  const hour=pack.cycle ? civilClock() : null
  const count=pack.anchors.length
  const levels=Array(count).fill(0)
  const solo=Array(count).fill(0)
  const offline=pack.offline ? [...pack.offline] : Array(count).fill(1)
  let date,sampled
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
      timeline=new Timeline(pack)
      levels.fill(endpoint?0:1)
      if(!endpoint && pack.offline)levels.splice(0,count,...pack.offline)
      solo.fill(0)
      solo[0]=1
      const onlineAvailable=typeof navigator==='undefined' || navigator.onLine!==false
      targets=endpoint?(onlineAvailable?solo:offline):levels
      seen=false
    }
    const elapsed=now-started
    if(!elapsed || now-last>=1000/30-.5){
      if(endpoint && !connection && elapsed>=warmup)connection=join(endpoint,count,state,undefined,()=>{targets=offline})
      connection?.tick(now)
      if(endpoint)fade(levels,targets,Math.min(.25,(now-last)/1000))
      if(hour && (!elapsed || sampled!==Math.floor(elapsed/1000))){
        date=new Date()
        sampled=Math.floor(elapsed/1000)
      }
      render(elapsed/1000,levels,timeline.at(elapsed/1000,levels),hour?.(elapsed/1000,date),date?.getTime())
      if(!elapsed)canvas.setAttribute?.("data-rendered","true")
      last=now
    }
    frame=requestAnimationFrame(tick)
  }
  function stop(){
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
