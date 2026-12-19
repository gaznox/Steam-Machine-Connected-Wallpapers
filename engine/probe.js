// Standalone test entry. It never sends an activation token, even when
// launched from Preview. Do not include diagnostics in the regular saver.
import {createRenderer,Timeline} from './scene.js'
const canvas=document.querySelector('canvas')
const panel=document.querySelector('output')
const pack=SCENE
let network=ENDPOINT?'Connecting':'No endpoint configured'
let fps=0,frames=0,last=0,since=0,visible=0,frame,transition='Opened'
let assets='Loading', socket
function status(){
  const device=window.devicePixelRatio||1
  const width=Math.round(innerWidth*device),height=Math.round(innerHeight*device)
  panel.textContent=[
    'LAST TRAIN   /   STEAM CHECK',
    'View    '+width+' × '+height+'   ·   '+fps+' fps',
    'Canvas  '+canvas.width+' × '+canvas.height+'   ·   '+assets,
    'Host    '+location.origin,
    'State   '+transition+'   ·   '+Math.floor(visible/1000)+' s visible',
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
  const art={}, buffer=document.createElement('canvas')
  buffer.width=canvas.width
  buffer.height=canvas.height
  await Promise.all(pack.textures.map(async name=>{
    const image=new Image()
    image.src=name+'.png'
    await image.decode()
    art[name]=image
  }))
  const render=createRenderer(canvas,buffer,pack,art)
  const timeline=new Timeline(pack)
  const levels=pack.anchors.map(()=>1)
  assets='Loaded'
  function draw(now){
    if(!document.hidden && now-last>=1000/30-.5){
      visible+=last?Math.min(250,now-last):0
      last=now
      render(visible/1000,levels,timeline.at(visible/1000,levels))
      frames++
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
