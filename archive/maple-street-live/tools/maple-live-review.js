// Review stills and films for Maple Street Live, rendered with the packaged
// textures and the production renderer.
//   node tools/maple-live-review.js shots DIR HOUR T1 T2 ...   half-size stills
//   node tools/maple-live-review.js film FROM SECONDS HOUR [HOUR2] [STEP]  raw RGBA on stdout
//   node tools/maple-live-review.js strip OUT HOUR '[x0,y0,x1,y1]' '[t1,t2,...]'  crops played at 30 fps
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {writeFile} from 'node:fs/promises'
import {once} from 'node:events'
import {pack} from '../scenes/maple-street-live/pack.js'
import {createRenderer} from '../scenes/maple-street-live/render.js'
const art={}
for(const k of pack.textures)art[k]=await loadImage('dist/'+pack.name+'/'+k+'.png')
const W=3840,H=2160
const fresh=()=>{const c=createCanvas(W,H);return [c,createRenderer(c,createCanvas(W,H),pack,art,createCanvas)]}
const levels=pack.offline
const [mode,...args]=process.argv.slice(2)
if(mode==='shots'){
  const [dir,hour,...times]=args
  for(const t of times.map(Number)){
    const [c,render]=fresh()
    render(t,levels,[],+hour)
    const half=createCanvas(W/2,H/2)
    half.getContext('2d').drawImage(c,0,0,W/2,H/2)
    await writeFile(`${dir}/live-${t}.png`,await half.encode('png'))
  }
}else if(mode==='film'){
  // STEP > 1 renders a time-lapse: each video frame advances STEP/30 s.
  const [from,seconds,h0,h1=h0,step=1]=args.map(Number)
  const [c,render]=fresh()
  const n=Math.round(seconds*30)
  for(let i=0;i<n;i++){
    const t=from+i*step/30
    render(t||1e-6,levels,[],h0+(h1-h0)*i/n)
    if(!process.stdout.write(c.data()))await once(process.stdout,'drain')
    await new Promise(resolve=>setImmediate(resolve))
  }
}
else if(mode==='strip'){
  const [out,hour,box,times]=[args[0],+args[1],JSON.parse(args[2]),JSON.parse(args[3])]
  const [c,render]=fresh()
  const k=W/pack.size[0],[x0,y0,x1,y1]=box.map(v=>Math.round(v*k)),cw=x1-x0,ch=y1-y0
  const cols=Math.min(times.length,6),rows=Math.ceil(times.length/cols)
  const sheet=createCanvas(cols*(cw+6),rows*(ch+6)),g=sheet.getContext('2d')
  // Play through at 30 fps so the incremental repaint is what gets checked.
  let i=0
  render(0,levels,[],hour)
  for(let f=Math.floor(Math.min(...times)*30);f<=Math.ceil(Math.max(...times)*30);f++){
    render(f/30||1e-6,levels,[],hour)
    // Reading the pixels settles Node's canvas, which otherwise hoards memory.
    c.data()
    await new Promise(resolve=>setImmediate(resolve))
    for(const want of times)if(Math.abs(want-f/30)<1/60){
      g.drawImage(c,x0,y0,cw,ch,(i%cols)*(cw+6),Math.floor(i/cols)*(ch+6),cw,ch);i++
    }
  }
  await writeFile(out,await sheet.encode('png'))
}
