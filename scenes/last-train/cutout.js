import {createCanvas} from '@napi-rs/canvas'
import {writeFile} from 'node:fs/promises'
import {smooth,surface} from './surface.js'
// Cut the painted sky out of a city plate so a live one can move behind it.
// The mask is read once from the night drawing, where sky and buildings are
// easiest to tell apart, then applied to every exposure.

export function skyMask(p,W,H,sx,sy,skyAt){
  const rows=Math.ceil(475*sy),mask=new Float32Array(W*rows)
  for(let j=0;j<rows;j++)for(let i=0;i<W;i++){
    const x=(i+.5)/sx,y=(j+.5)/sy
    mask[j*W+i]=skyAt(x,y,p[4*(j*W+i)+2])
  }
  return {mask,rows}
}

// Edge pixels hold a blend of wall and old sky. Take their color from the
// solid wall beside them so no halo of the painted sky is left behind.
// Only the rows that touch the sky are written. The rest of the city is
// drawn from its ordinary plate.
export async function cutSky(source,W,{mask,rows},file){
  const canvas=createCanvas(W,rows),ctx=canvas.getContext('2d')
  const image=ctx.createImageData(W,rows),p=image.data
  p.set(source.subarray(0,4*W*rows))
  for(let j=0;j<rows;j++)for(let i=0;i<W;i++){
    const s=mask[j*W+i]
    if(!s)continue
    const k=4*(j*W+i)
    p[k+3]=255*(1-s)
    if(s===1){p[k]=p[k+1]=p[k+2]=0;continue}
    let r=0,g=0,b=0,n=0
    for(let v=-3;v<=3;v++)for(let u=-3;u<=3;u++){
      const a=i+u,c=j+v
      if(a<0 || a>=W || c<0 || c>=rows || mask[c*W+a]>.02)continue
      const w=1/(1+u*u+v*v),q=4*(c*W+a)
      r+=w*source[q];g+=w*source[q+1];b+=w*source[q+2];n+=w
    }
    if(n){p[k]=r/n;p[k+1]=g/n;p[k+2]=b/n}
  }
  ctx.putImageData(image,0,0)
  await writeFile(file,await canvas.encode('png'))
}

// A half-size map the live lighting reads: how much each spot shines by its
// own light, how much wet roof it shows, and how far away it is.
export async function bakeSurface(p,W,H,sx,sy,{mask,rows},rooms,file){
  const w=W/2,h=H/2,canvas=createCanvas(w,h),ctx=canvas.getContext('2d'),image=ctx.createImageData(w,h)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const x=(2*i+1)/sx,y=(2*j+1)/sy,k=4*(2*j*W+2*i),q=4*(j*w+i)
    const r=p[k],g=p[k+1],b=p[k+2],at=surface(x,y,r,g,b)
    const roof=at.wet && x>519 && (x<880?y<835:y>888 || x>1185 && y<647)
    const sheen=roof?smooth((b-38)/62):0
    // Even a dim room has to read as lit, so its glass always counts.
    const pane=rooms.some(([l,t,r,b])=>x>=l && x<r && y>=t && y<b)
    image.data[q]=255*Math.max(smooth((at.lamp*(1-at.green)-.1)/.35),pane?smooth((r-b*.55)/16):0)
    image.data[q+1]=255*sheen*(1-at.green)
    image.data[q+2]=255*(at.near?0:.12+.88*at.depth)
    image.data[q+3]=255
    // Nothing solid here, only steam or rain passing in front of the sky.
    if(2*j<rows && mask[2*j*W+2*i]>.5){image.data[q]=image.data[q+1]=0;image.data[q+2]=128}
  }
  ctx.putImageData(image,0,0)
  await writeFile(file,await canvas.encode('png'))
}
