// Lift growing things off the painting so the wind can move them. Each one
// becomes a cut-out plus a clean piece of whatever is behind it.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {writeFile} from 'node:fs/promises'

// Dark leaves over pale haze. Returns how much of each pixel is plant, and
// which pixels are certain to be background.
function matte(p,w,h,at,{inside,dark}){
  const leaf=new Uint8Array(w*h),open=new Uint8Array(w*h),alpha=new Float32Array(w*h)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++)if(inside(...at(i,j)) && p[4*(j*w+i)+2]<dark)leaf[j*w+i]=1
  const R=4
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    let near=!inside(...at(i,j),true)
    for(let v=-R;v<=R && !near;v++)for(let u=-R;u<=R;u++)
      if(i+u>=0 && i+u<w && j+v>=0 && j+v<h && leaf[(j+v)*w+i+u]){near=true;break}
    open[j*w+i]=near?0:1
  }
  return {leaf,open,alpha}
}
// Spread the surroundings smoothly across the hole.
function fill(p,w,h,open){
  const out=Float32Array.from(p)
  let mean=[0,0,0],n=0
  for(let i=0;i<w*h;i++)if(open[i]){n++;for(let k=0;k<3;k++)mean[k]+=p[4*i+k]}
  for(let i=0;i<w*h;i++)if(!open[i])for(let k=0;k<3;k++)out[4*i+k]=mean[k]/n
  // Over-relaxed sweeps settle a hole this size in a few hundred rounds.
  for(let round=0;round<500;round++)for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const q=j*w+i
    if(open[q])continue
    const l=i?q-1:q+1,r=i<w-1?q+1:q-1,u=j?q-w:q+w,d=j<h-1?q+w:q-w
    for(let k=0;k<3;k++)out[4*q+k]+=1.85*((out[4*l+k]+out[4*r+k]+out[4*u+k]+out[4*d+k])/4-out[4*q+k])
  }
  return out
}

const shapes={
  // The plain planter beside the cat. Its rim and the vent pipe stay put.
  planter:{dark:128,inside(x,y,wide){
    if(wide)return y<590.2 && x<1446 || x<1383 && y<597
    return x>1370 && x<1444.6 && y>546 && (y<590.2 || x<1383.2 && y<594)
  }}
}

// Also leaves behind a way to clear the plants off another picture, for the
// lighting map.
export async function bakePlants(pack,source,out,W,H,variants=['']){
  const sx=W/pack.size[0],sy=H/pack.size[1]
  const boxes=pack.plants.map(({box:[l,t,r,b]})=>{
    // Even numbers line up with the half-size lighting map.
    const even=n=>2*Math.round(n/2),x=even(l*sx),y=even(t*sy)
    return {x,y,w:even(r*sx)-x,h:even(b*sy)-y}
  })
  // Night decides what is leaf, where it is easiest to tell.
  const crop=(p,{x,y,w,h})=>{
    const c=new Uint8ClampedArray(4*w*h)
    for(let j=0;j<h;j++)c.set(p.subarray(4*((y+j)*W+x),4*((y+j)*W+x+w)),4*j*w)
    return c
  }
  const masks=pack.plants.map((plant,n)=>{
    const {x,y,w,h}=boxes[n],p=crop(source,boxes[n])
    const m=matte(p,w,h,(i,j)=>[(x+i+.5)/sx,(y+j+.5)/sy],shapes[plant.shape])
    const back=fill(p,w,h,m.open),{inside}=shapes[plant.shape]
    const depth=new Float32Array(w*h)
    for(let i=0;i<w*h;i++)depth[i]=back[4*i+2]-p[4*i+2]
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const q=j*w+i
      if(m.open[q] || !inside((x+i+.5)/sx,(y+j+.5)/sy))continue
      // Compare with the darkest neighbor to see how full this pixel is.
      let most=40
      for(let v=-3;v<=3;v++)for(let u=-3;u<=3;u++)if(i+u>=0 && i+u<w && j+v>=0 && j+v<h)most=Math.max(most,depth[(j+v)*w+i+u])
      const a=Math.max(0,Math.min(1,(depth[q]/most-.06)/.74))
      m.alpha[q]=a
    }
    return m
  })
  let width=0,height=0
  pack.plants.forEach((plant,n)=>{
    const {x,y,w,h}=boxes[n]
    plant.sheet=[0,height,w,h,x,y]
    width=Math.max(width,2*w);height+=h
  })
  const names=[]
  pack.plants.clean=c=>{
    for(const [n,{open}] of masks.entries()){
      const {x,y,w,h}=boxes[n],image=c.getImageData(x,y,w,h)
      const back=fill(image.data,w,h,open)
      for(let i=0;i<w*h;i++)if(!open[i])for(let k=0;k<3;k++)image.data[4*i+k]=back[4*i+k]
      c.putImageData(image,x,y)
    }
  }
  for(const variant of variants){
    const plate=createCanvas(W,H),c=plate.getContext('2d')
    c.drawImage(await loadImage(out+'/'+variant+'city.png'),0,0)
    const whole=c.getImageData(0,0,W,H).data
    const sheet=createCanvas(width,height),s=sheet.getContext('2d')
    for(const [n,{alpha,open}] of masks.entries()){
      const {w,h}=boxes[n],p=crop(whole,boxes[n]),back=fill(p,w,h,open)
      const image=s.createImageData(2*w,h),o=image.data
      for(let j=0;j<h;j++)for(let i=0;i<w;i++){
        const q=j*w+i,a=alpha[q],left=4*(j*2*w+i),right=left+4*w
        for(let k=0;k<3;k++)o[left+k]=back[4*q+k]
        o[left+3]=255
        if(!a)continue
        for(let k=0;k<3;k++)o[right+k]=Math.max(0,Math.min(255,(p[4*q+k]-(1-a)*back[4*q+k])/a))
        o[right+3]=255*a
      }
      s.putImageData(image,0,pack.plants[n].sheet[1])
    }
    names.push(variant+'plants')
    await writeFile(out+'/'+variant+'plants.png',await sheet.encode('png'))
  }
  return names
}
