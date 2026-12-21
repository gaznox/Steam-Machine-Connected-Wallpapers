// Standalone test entry. It never sends an activation token, even when
// launched from Preview. Do not include diagnostics in the regular saver.
import {createRenderer,Timeline} from './scene.js'
import {createLive} from './live.js'
import {createPace} from './pace.js'
import {createWorld} from './world.js'
let canvas=document.querySelector('canvas')
const panel=document.querySelector('output')
const pack=SCENE
let network=ENDPOINT?'Connecting':'No endpoint configured'
let fps=0,frames=0,last=0,since=0,visible=0,frame,transition='Opened'
let assets='Loading', socket
let sky='Starting',cost=''
function status(){
  const device=window.devicePixelRatio||1
  const width=Math.round(innerWidth*device),height=Math.round(innerHeight*device)
  panel.textContent=[
    'LAST TRAIN   /   STEAM CHECK',
    'View    '+width+' × '+height+'   ·   '+fps+' fps',
    'Canvas  '+canvas.width+' × '+canvas.height+'   ·   '+assets,
    'Host    '+location.origin,
    'State   '+transition+'   ·   '+Math.floor(visible/1000)+' s visible',
    'Sky     '+sky,
    ...cost?['Frame   '+cost]:[],
    'Socket  '+network,
    'No windows assigned'
  ].join('\n')
}
function probe(){
  if(!ENDPOINT || document.hidden)return
  network='Connecting'
  try{
    const ws=socket=new WebSocket(ENDPOINT)
    const timeout=setTimeout(()=>{if(socket===ws){network='Timed out';ws.close()}},8000)
    ws.onopen=()=>{if(socket===ws)ws.send('probe')}
    ws.onmessage=({data})=>{if(socket===ws && data==='ready-v1')network='Connected'}
    ws.onclose=()=>{
      clearTimeout(timeout)
      if(socket===ws && network==='Connecting')network='Unavailable'
    }
  }catch{network='Unavailable'}
}
document.addEventListener('visibilitychange',()=>{
  transition=document.hidden?'Hidden':'Resumed'
  if(document.hidden){socket?.close();socket=null}
  else{last=since=frames=visible=0;probe()}
  status()
})
addEventListener('pagehide',()=>{cancelAnimationFrame(frame);socket?.close()})
async function start(){
  status()
  probe()
  const makeCanvas=(w,h)=>{
    const out=document.createElement('canvas')
    out.width=w
    out.height=h
    return out
  }
  const load=async names=>{
    const art={}
    await Promise.all(names.map(async name=>{
      const image=new Image()
      image.src=name+'.png'
      await image.decode()
      art[name]=image
    }))
    return art
  }
  const art=await load(pack.textures),world=createWorld(pack)
  let live,began=performance.now()
  try{
    live=await createLive(canvas,pack,load,makeCanvas)
    sky=live?'Live   ·   ready in '+Math.round(performance.now()-began)+' ms   ·   '+live.info:'Painted   ·   no WebGL2 graphics here'
  }catch(err){
    sky='Painted   ·   '+String(err.message||err).slice(0,60)
    const next=canvas.cloneNode()
    canvas.replaceWith(next)
    canvas=next
  }
  if(live)canvas.addEventListener('webglcontextlost',()=>{sky='Lost the GPU after '+Math.floor(visible/1000)+' s';status()})
  const render=live?createRenderer(live.city,live.buffer,pack,{...art,...live.art},live.make||makeCanvas,world.wind):
    createRenderer(canvas,makeCanvas(canvas.width,canvas.height),pack,art,makeCanvas,world.wind)
  const times=[]
  const timeline=new Timeline({...pack,events:(live?world.events:pack.events).filter(e=>e.kind!=='birds')})
  const levels=pack.anchors.map(()=>1)
  assets='Loaded'
  const pace=createPace()
  let detail=1
  function draw(now){
    const due=!document.hidden && now-last>=1000/30-.5
    detail=pace(now,due)
    if(due){
      visible+=last?Math.min(250,now-last):0
      last=now
      const a=performance.now()
      const time=visible/1000,state=live && world.at(0,Date.now(),time)
      render(time,levels,timeline.at(time,levels),undefined,undefined,state?.air)
      const b=performance.now()
      live?.present(state,render.patches,render.flyers,detail,render.changed)
      frames++
      // Wait for the GPU on a few frames each second to see its real cost.
      if(live && frames%6===0){
        live.sync()
        times.push([b-a,performance.now()-b])
        if(times.length>40)times.shift()
        const middle=i=>times.map(v=>v[i]).sort((a,b)=>a-b)[times.length>>1].toFixed(1)
        cost=middle(0)+' ms city   ·   '+middle(1)+' ms sky and light   ·   clouds '+Math.round(100*detail)+'%'
      }
      if(!since || now-since>=1000){
        fps=since?Math.round(1000*frames/(now-since)):0
        frames=0
        since=now
        status()
      }
    }
    frame=requestAnimationFrame(draw)
  }
  frame=requestAnimationFrame(draw)
}
start().catch(()=>{assets='Image or renderer unavailable';status()})
