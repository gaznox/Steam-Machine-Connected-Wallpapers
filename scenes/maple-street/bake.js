import {createCanvas,loadImage} from '@napi-rs/canvas'
import {writeFile} from 'node:fs/promises'

// Authoring step for Maple Street. Every texture is derived from the single
// approved 4K drawing, so glass, frames, curtains and plants stay registered
// at every hour and every occupancy.
const clamp=n=>Math.min(1,Math.max(0,n))
const smooth=n=>{const x=clamp(n);return x*x*(3-2*x)}
const lum=(r,g,b)=>.3*r+.59*g+.11*b

// How strongly a pixel reads as lit glass. The lit panes in this drawing are
// a bright, saturated amber. Sunlit stone is too pale, brick too red and
// dark, frames too dark, so they keep their texture when a room goes dark.
export function glow(r,g,b){
  const sat=(r-b)/Math.max(r,1)
  return smooth((lum(r,g,b)-95)/50)*smooth((sat-.36)/.16)*smooth((g/Math.max(r,1)-.45)/.12)
}

// Unoccupied glass by day matches the unlit panes in the drawing: a dark,
// warm mauve grey that keeps the curtains and interior detail readable.
export function darkGlass(r,g,b){
  const l=lum(r,g,b)
  return [20+.31*l,16+.28*l,21+.28*l]
}

// Light sources keep their color at night: warm bright pixels, plus the
// near-white hot centers of lamp glass. Pale roofs and awnings stay dark.
export function emissive(r,g,b,lamp=false){
  const l=lum(r,g,b),warm=smooth((l-115)/85)*smooth((r-b-45)/50)
  return lamp?Math.max(warm,smooth((l-185)/45)):warm
}

// Separable box blur used to make shop light coherent across an interior.
export function blur(src,W,H,radius){
  const tmp=new Float32Array(W*H),out=new Float32Array(W*H),n=2*radius+1
  for(let y=0;y<H;y++){
    let acc=0
    for(let x=-radius;x<=radius;x++)acc+=src[y*W+Math.min(W-1,Math.max(0,x))]
    for(let x=0;x<W;x++){
      tmp[y*W+x]=acc/n
      acc+=src[y*W+Math.min(W-1,x+radius+1)]-src[y*W+Math.max(0,x-radius)]
    }
  }
  for(let x=0;x<W;x++){
    let acc=0
    for(let y=-radius;y<=radius;y++)acc+=tmp[Math.min(H-1,Math.max(0,y))*W+x]
    for(let y=0;y<H;y++){
      out[y*W+x]=acc/n
      acc+=tmp[Math.min(H-1,y+radius+1)*W+x]-tmp[Math.max(0,y-radius)*W+x]
    }
  }
  return out
}

// Moonlit blue exposure. Values follow the forest night so the scenes match.
export function grade(r,g,b){
  const l=.22*r+.48*g+.3*b
  return [6+.15*l+.06*b,10+.19*l+.1*b,24+.26*l+.22*b]
}

// `image` replaces the source drawing; `keep` returns the day and night
// exposures instead of only the texture names. Without `out` nothing is written.
export async function bake(pack,out,W,H,{image,keep=false}={}){
  const [w,h]=pack.size,sx=W/w,sy=H/h
  const img=image??await loadImage(pack.source)
  if(img.width!==W || img.height!==H)throw Error('Expected a '+W+' x '+H+' source')
  const canvas=createCanvas(W,H),ctx=canvas.getContext('2d')
  ctx.drawImage(img,0,0)
  const source=ctx.getImageData(0,0,W,H)
  const orig=source.data.slice()
  const cover=new Float32Array(W*H)
  // A pane switches in proportion to its glow, inside the authored box plus
  // one drawing pixel. Edges follow the artwork rather than the rectangle.
  for(const [x0,y0,x1,y1] of [...pack.windows,...pack.dark]){
    const L=Math.max(0,Math.floor((x0-1)*sx)),T=Math.max(0,Math.floor((y0-1)*sy))
    const R=Math.min(W,Math.ceil((x1+1)*sx)),B=Math.min(H,Math.ceil((y1+1)*sy))
    // Lift partial glow so a pane switches as a whole rather than in
    // speckles, then soften by one pixel inside the box.
    const bw=R-L,bh=B-T,m=new Float32Array(bw*bh)
    for(let y=0;y<bh;y++)for(let x=0;x<bw;x++){
      const k=4*((T+y)*W+L+x)
      m[y*bw+x]=Math.min(1,1.8*glow(orig[k],orig[k+1],orig[k+2]))
    }
    for(let y=0;y<bh;y++)for(let x=0;x<bw;x++){
      let sum=0,n=0
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
        const xx=x+dx,yy=y+dy
        if(xx<0||yy<0||xx>=bw||yy>=bh)continue
        sum+=m[yy*bw+xx];n++
      }
      const i=(T+y)*W+L+x
      cover[i]=Math.max(cover[i],m[y*bw+x],Math.min(1,1.3*sum/n))
    }
  }
  const day=ctx.createImageData(W,H),night=ctx.createImageData(W,H)
  const lit=ctx.createImageData(W,H),nightlit=ctx.createImageData(W,H)
  const D=day.data,N=night.data,Ld=lit.data,Ln=nightlit.data
  const zones=new Float32Array(W*H)
  for(const [x0,y0,x1,y1] of pack.shops){
    for(let y=Math.floor(y0*sy);y<Math.ceil(y1*sy);y++)zones.fill(1,y*W+Math.floor(x0*sx),y*W+Math.ceil(x1*sx))
  }
  for(const [x,y] of pack.lamps){
    const r=7
    for(let j=Math.floor((y-r)*sy);j<(y+r)*sy;j++)zones.fill(2,j*W+Math.floor((x-r)*sx),j*W+Math.ceil((x+r)*sx))
  }
  // Inside shops and lamp heads, spread the light over the interior so dim
  // shelves and diners stay warm instead of breaking into speckles.
  for(let i=0,k=0;i<W*H;i++,k+=4)if(zones[i])zones[i]=emissive(orig[k],orig[k+1],orig[k+2],zones[i]===2)
  const spread=blur(zones,W,H,Math.round(2.2*sx))
  for(let i=0;i<W*H;i++)zones[i]=zones[i] || spread[i]>.02 ? Math.max(zones[i],Math.min(1,spread[i]*1.9)) : 0
  for(let k=0,i=0;i<W*H;i++,k+=4){
    const r=orig[k],g=orig[k+1],b=orig[k+2],m=cover[i]
    let dr=r,dg=g,db=b
    if(m>.01){
      const [ur,ug,ub]=darkGlass(r,g,b)
      dr=r+(ur-r)*m;dg=g+(ug-g)*m;db=b+(ub-b)*m
    }
    D[k]=dr;D[k+1]=dg;D[k+2]=db;D[k+3]=255
    let [nr,ng,nb]=grade(dr,dg,db)
    if(zones[i] && !m){
      const e=zones[i]
      nr+=(Math.min(255,r*1.02)-nr)*e;ng+=(g*.96-ng)*e;nb+=(b*.86-nb)*e
    }
    N[k]=nr;N[k+1]=ng;N[k+2]=nb;N[k+3]=255
    if(m>.01){
      Ld[k]=r;Ld[k+1]=g;Ld[k+2]=b;Ld[k+3]=255
      Ln[k]=nr+(Math.min(255,r*1.06)-nr)*m
      Ln[k+1]=ng+(Math.min(255,g*1.04)-ng)*m
      Ln[k+2]=nb+(b-nb)*m
      Ln[k+3]=255
    }
  }
  const save=async(name,data,after)=>{
    ctx.putImageData(data,0,0)
    after?.(ctx)
    if(out)await writeFile(out+'/'+name+'.png',await canvas.encode('png'))
  }
  await save('day',day)
  await save('lit',lit)
  await save('nightlit',nightlit)
  // Static halos are baked into the night exposure. Only resident windows
  // glow at run time.
  await save('night',night,c=>{
    c.save()
    c.scale(sx,sy)
    c.globalCompositeOperation='lighter'
    const halo=(x,y,r,a)=>{
      const gr=c.createRadialGradient(x,y,0,x,y,r)
      gr.addColorStop(0,'rgba(255,176,92,'+a+')')
      gr.addColorStop(.35,'rgba(255,150,70,'+a*.35+')')
      gr.addColorStop(1,'rgba(255,140,60,0)')
      c.fillStyle=gr
      c.fillRect(x-r,y-r,2*r,2*r)
    }
    for(const [x,y,r] of pack.lamps)halo(x,y,r,.3)
    for(const [x0,y0,x1,y1,a=.12] of pack.shops)if(a)halo((x0+x1)/2,(y0+y1)/2,Math.max(x1-x0,y1-y0)*.75,a)
    c.restore()
  })
  return keep?{day,night:ctx.getImageData(0,0,W,H)}:pack.textures
}
