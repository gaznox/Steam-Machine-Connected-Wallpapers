// Review stills and a silent time-lapse for Maple Street, rendered with the
// packaged textures and the production renderer.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {writeFile} from 'node:fs/promises'
import {once} from 'node:events'
import {pack} from '../scenes/maple-street/pack.js'
import {createRenderer} from '../scenes/maple-street/render.js'
const art={}
for(const k of pack.textures)art[k]=await loadImage('dist/'+pack.name+'/'+k+'.png')
const W=3840,H=2160,c=createCanvas(W,H)
const render=createRenderer(c,createCanvas(W,H),pack,art)
const n=pack.windows.length
const people=count=>Array.from({length:n},(_,i)=>+(i<count))
const out=process.argv[2]||'review'
if(process.argv.includes('--film')){
  // 20 seconds: afternoon into night while people arrive and a few leave.
  const levels=Array(n).fill(0)
  for(let i=0;i<600;i++){
    const t=i/30,hour=16.5+t*.19
    for(let j=0;j<n;j++){
      const arrive=.3+j*.22,leave=j%7===3?arrive+6:99
      const target=t>=arrive && t<leave?1:0
      levels[j]+=Math.sign(target-levels[j])*Math.min(Math.abs(target-levels[j]),target?1/45:1/90)
    }
    render(t||1/30,levels,[],hour)
    if(!process.stdout.write(c.data()))await once(process.stdout,'drain')
  }
}else{
  const shots=[['Afternoon · 6 online',15,people(6)],['Dusk · 24 online',18.3,people(24)],
    ['Night · 12 online',22,people(12)],['Night · all 64 online',23,people(64)]]
  const sheet=createCanvas(1920,1080),g=sheet.getContext('2d')
  g.imageSmoothingQuality='high'
  for(const [i,[label,hour,levels]] of shots.entries()){
    render(i+1,levels,[],hour)
    g.drawImage(c,i%2*960,Math.floor(i/2)*540,960,540)
    g.font='bold 22px sans-serif';g.fillStyle='rgba(0,0,0,.55)'
    g.fillRect(i%2*960+12,Math.floor(i/2)*540+12,g.measureText(label).width+20,34)
    g.fillStyle='#fff';g.fillText(label,i%2*960+22,Math.floor(i/2)*540+37)
    if(i===2)await writeFile(out+'/maple-street-night-4k.png',await c.encode('png'))
  }
  await writeFile(out+'/maple-street.png',await sheet.encode('png'))
  // Close-up of resident windows at night with the shared-light bloom.
  const levels=people(64)
  levels[0]=1.2
  render(9,levels,[],22)
  const crop=createCanvas(1600,900)
  crop.getContext('2d').drawImage(c,1950,380,1600,900,0,0,1600,900)
  await writeFile(out+'/maple-street-windows.png',await crop.encode('png'))
  // Numbered map of the presence windows in activation order.
  render(10,people(64),[],13)
  const map=createCanvas(1920,1080),m=map.getContext('2d')
  m.imageSmoothingQuality='high'
  m.drawImage(c,0,0,1920,1080)
  const k=1920/pack.size[0]
  m.font='bold 15px sans-serif'
  m.textAlign='center'
  for(const [i,[x0,y0,x1,y1]] of pack.windows.entries()){
    m.strokeStyle=i<8?'#ff3df2':'#38f2ff'
    m.lineWidth=2
    m.strokeRect(x0*k-1,y0*k-1,(x1-x0)*k+2,(y1-y0)*k+2)
    const tx=(x0+x1)/2*k,ty=y0*k-5
    m.lineWidth=4;m.strokeStyle='#000';m.strokeText(String(i+1),tx,ty)
    m.fillStyle=i<8?'#ff9df8':'#fff';m.fillText(String(i+1),tx,ty)
  }
  await writeFile(out+'/maple-street-map.png',await map.encode('png'))
}
