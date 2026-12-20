// What the roofs look like dry. The painting is of a wet night, so a dry roof
// is the same roof without its shine: bright streaks and mirrored windows sink
// to the tone of the bare surface around them, and the joints stay as drawn.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {writeFile} from 'node:fs/promises'
import {clamp,smooth,surface} from './surface.js'

// The part of the picture that holds every roof, in drawing units.
export const TOP=600
const pot=(x,y)=>x>1214 && x<1268 && y<899
const inside=(x,y)=>pot(x,y)?0:smooth(Math.min(
  x<880?Math.min(x-519,834-y):y<700?Math.min(x-1185,641-y):x-880,
  x<880?y-811:y<700?y-614:y-889)/2.5)
const luma=(p,i)=>p[i]*.3+p[i+1]*.5+p[i+2]*.2

// Half size, in two halves. Above: the dry tone by night, how long a spot
// stays wet, and where roof is. Below: the dry tone at dawn, by day and at dusk.
export async function bakeRoofs(pack,out,W,H,variants=[]){
  const [,h0]=pack.size,sx=W/pack.size[0],sy=H/h0,w=W/2,top=Math.round(TOP*sy/2),h=H/2-top
  const sheet=createCanvas(w,2*h),s=sheet.getContext('2d'),image=s.createImageData(w,2*h),o=image.data
  const plate=createCanvas(W,H),c=plate.getContext('2d')
  for(const [n,variant] of ['',...variants].entries()){
    c.drawImage(await loadImage(out+'/'+variant+'city.png'),0,0)
    const p=c.getImageData(0,0,W,H).data
    const at=(i,j)=>4*(2*(j+top)*W+2*i)
    const tone=new Float32Array(w*h),roof=new Float32Array(w*h)
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      roof[j*w+i]=inside((2*i+1)/sx,(2*(j+top)+1)/sy)
      tone[j*w+i]=luma(p,at(i,j))
    }
    // The bare tone is a low one among the roof nearby. Look along the roof
    // more than across it, since the courses run that way.
    const coarse=8,cw=Math.ceil(w/coarse),ch=Math.ceil(h/coarse),base=new Float32Array(cw*ch)
    for(let b=0;b<ch;b++)for(let a=0;a<cw;a++){
      const near=[]
      for(let j=Math.max(0,b*coarse-10);j<Math.min(h,(b+1)*coarse+10);j+=2)
        for(let i=Math.max(0,a*coarse-52);i<Math.min(w,(a+1)*coarse+52);i+=4)if(roof[j*w+i]>.9)near.push(tone[j*w+i])
      near.sort((x,y)=>x-y)
      base[b*cw+a]=near.length>20?near[Math.floor(near.length*.45)]:-1
    }
    // Spread over gaps, then smooth so no grid shows.
    for(let round=0;round<60;round++){
      const last=base.slice()
      for(let b=0;b<ch;b++)for(let a=0;a<cw;a++){
        let sum=0,count=0
        for(const [u,v] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]]){
          const x=a+u,y=b+v
          if(x>=0 && y>=0 && x<cw && y<ch && last[y*cw+x]>=0){sum+=last[y*cw+x];count++}
        }
        if(count && (last[b*cw+a]<0 || round>54))base[b*cw+a]=sum/count
      }
    }
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const q=4*((n?j+h:j)*w+i),a=Math.min(cw-1.001,Math.max(0,(i+.5)/coarse-.5)),b=Math.min(ch-1.001,Math.max(0,(j+.5)/coarse-.5))
      const u=a|0,v=b|0,f=a-u,g=b-v,k=v*cw+u
      const t=Math.max(0,(base[k]*(1-f)+base[k+1]*f)*(1-g)+(base[k+cw]*(1-f)+base[k+cw+1]*f)*g)
      // Bare concrete is a little paler than soaked concrete.
      o[q+(n?n-1:0)]=Math.min(255,t*(n===2?1.12:1.06))
      o[q+3]=255
      if(n)continue
      const x=(2*i+1)/sx,y=(2*(j+top)+1)/sy,[r,gr,bl]=[p[at(i,j)],p[at(i,j)+1],p[at(i,j)+2]]
      // The painted mirrors are the puddles, and puddles go last.
      const pool=clamp((tone[j*w+i]-t*1.25)/(40+t*.5))*(surface(x,y,r,gr,bl).green<.2?1:0)
      o[q+1]=pool*255
      o[q+2]=255*roof[j*w+i]
    }
    if(!n){
      // Puddles have soft round banks, not the ragged edge of their glints.
      let v=Float32Array.from({length:w*h},(_,i)=>o[4*i+1]/255)
      for(const [step,count,other,stride,r] of [[1,w,h,w,26],[w,h,w,1,9],[1,w,h,w,26],[w,h,w,1,9]]){
        const blurred=new Float32Array(v.length)
        for(let j=0;j<other;j++){
          let sum=0
          for(let i=-r;i<count;i++){
            if(i+r<count)sum+=v[j*stride+(i+r)*step]
            if(i-r-1>=0)sum-=v[j*stride+(i-r-1)*step]
            if(i>=0)blurred[j*stride+i*step]=sum/(2*r+1)
          }
        }
        v=blurred
      }
      for(let i=0;i<w*h;i++){
        const x=i%w,y=(i-x)/w
        // Uneven ground dries in patches of its own.
        const patch=.5+.2*Math.sin(x*.021+y*.06)+.18*Math.sin(x*.047-y*.11+2)+.12*Math.sin(x*.093+y*.19+4)
        o[4*i+1]=255*clamp(.96-.2*patch-.62*smooth(v[i]/.42))
      }
    }
  }
  s.putImageData(image,0,0)
  await writeFile(out+'/roofs.png',await sheet.encode('png'))
}
