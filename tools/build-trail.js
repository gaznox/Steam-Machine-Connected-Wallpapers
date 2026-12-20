import {createCanvas,loadImage} from '@napi-rs/canvas'
import {mkdir,writeFile} from 'node:fs/promises'
import {pack} from '../scenes/lantern-trail/pack.js'
import {bakeLight,bakeMap} from '../scenes/lantern-trail/bake.js'
import {foliage} from '../scenes/lantern-trail/foliage.js'
import {bakeStream} from '../scenes/lantern-trail/stream.js'
import {packageScene,validateURL} from './package.js'
const out='dist/'+pack.name
await mkdir(out,{recursive:true})
const W=3840,H=2160,c=createCanvas(W,H),g=c.getContext('2d')
const source=await loadImage('concepts/lantern-trail-refined.png')
if(source.width!==1672 || source.height!==941)throw Error('Unexpected composition')
g.imageSmoothingQuality='high'
g.drawImage(source,0,0,W,H)
const base=g.getImageData(0,0,W,H),p=base.data
const lamps=g.createImageData(W,H),q=lamps.data
const clamp=n=>Math.min(1,Math.max(0,n))
// Projected foreground silhouettes and scattered light on the forest floor.
// Use the original leaf and bark edges to break up light behind the trees.
const field=createCanvas(836,362),fc=field.getContext('2d')
fc.drawImage(source,0,0,836,470.5)
const depth=fc.getImageData(0,0,836,362)
const smooth=t=>{const v=clamp(t);return v*v*(3-2*v)}
for(let y=0;y<724;y+=2)for(let x=0;x<1672;x+=2){
  const k=y*1672+x*2
  const [r,a,b]=depth.data.subarray(k,k+3)
  const edge=410+Math.max(0,x-500)*.22+22*Math.sin(x*.012)
  const ground=smooth((y-edge+48)/115)
  const leaf=smooth((r-b-26)/48)*smooth((r-a-15)/45)
  let open=smooth((x-215)/115)*smooth((1610-x)/160)
  if(y<240)open*=1-.96*leaf
  if(x<507 && y<274)open*=smooth((b-45)/55)
  for(const [cx,radius,foot] of [[835,37,433],[1072,32,364],[1246,67,448],[1544,48,329]]){
    const trunk=smooth((radius+12+26*(y/foot)**4-Math.abs(x-cx))/14)*smooth((foot-y)/75)
    open*=1-.94*trunk
  }
  const haze=.78+.12*Math.sin(x*.012+y*.038)+.1*Math.cos(y*.073-x*.016)
  const receiver=smooth((a-28)/108)*(.32+.68*smooth((r-40)/110))
  depth.data[k+3]=255*open*(haze*(1-ground)+receiver*ground)
}
fc.putImageData(depth,0,0)
await writeFile(out+'/canopy.png',await field.encode('png'))
await bakeMap(source,field,out)
await writeFile(out+'/water.png',await bakeStream(source,createCanvas).encode('png'))
for(const [name,image] of Object.entries(foliage(source)))await writeFile(out+'/'+name+'.png',await image.encode('png'))
// Reduce the fixed diagonal bands across the two central trunks. Sample
// unlit bark above and below in the same column to retain vertical grain.
const bark=p.slice()
for(let j=Math.floor(H*114/941);j<H*348/941;j++){
  const y=j*941/H
  for(let i=Math.floor(W*731/1672);i<W*1000/1672;i++){
    const x=i*1672/W
    const k=(j*W+i)*4
    const band=Math.max(...[[.54,162,24],[.61,210,12],[.69,255,16],[.76,300,15]].map(
      ([slope,center,r])=>smooth((r+10-Math.abs(y-center-slope*(x-835)))/13)))
    const weight=band*.82*smooth((x-740)/54)*smooth((996-x)/40)*smooth((y-114)/30)*
      smooth((348-y)/36)*smooth((165-bark[k])/39)
    if(!weight)continue
    const samples=[]
    for(let off=-108;off<=108;off+=8)samples.push(bark[k+off*4*W])
    samples.sort((a,b)=>a-b)
    const lift=Math.min(33,Math.max(0,bark[k]-samples[6]-3))*weight
    p[k]-=lift
    p[k+1]-=.61*lift
    p[k+2]-=.23*lift
  }
}
for(const [x,y,w,h,on] of pack.lamps){
  for(let j=Math.floor((y-h)*H/941);j<(y+h)*H/941;j++){
    for(let i=Math.floor((x-w)*W/1672);i<(x+w)*W/1672;i++){
      const u=((i+.5)*1672/W-x)/w,v=((j+.5)*941/H-y)/h
      const k=(j*W+i)*4,r=p[k],a=p[k+1],b=p[k+2]
      const pane=clamp((.52-Math.max(Math.abs(u),Math.abs(v)))*32)
      if(on){
        const amber=clamp((r-b-15)/62)
        // The hot paper centers approach white. Keep them opaque even as chroma falls.
        const mask=clamp((r-108)/130)*Math.max(amber,pane*clamp((a-110)/65))*clamp((.93-Math.hypot(u,v))*4)
        if(!mask)continue
        q.set([r,a,b,255*mask*clamp((.61-Math.max(Math.abs(u),Math.abs(v)))*14)],k)
        const f=mask*(.49+.51*pane)
        p[k]+=f*(55+.18*a-r)
        p[k+1]+=f*(36+.16*a-a)
        p[k+2]+=f*(49+.16*a-b)
      }else if(pane){
        const f=clamp((r+a+b-148)/107)
        q.set([255,140+78*f,58+78*f,255*f*pane],k)
      }
    }
  }
}
async function save(name,data){
  g.putImageData(data,0,0)
  await writeFile(out+'/'+name+'.png',await c.encode('png'))
}
await save('lamps',lamps)
await bakeLight(base,out,W,H)
for(let k=0;k<p.length;k+=4){
  const r=p[k],a=p[k+1],b=p[k+2],l=.22*r+.48*a+.3*b
  p[k]=4+.13*l+.105*b
  p[k+1]=8+.19*l+.16*b
  p[k+2]=19+.24*l+.36*b
}
await save('night',base)
await packageScene(pack)
const url=validateURL(process.env.PRESENCE_URL)
if(url)await packageScene(pack,url)
