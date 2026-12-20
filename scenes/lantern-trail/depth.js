// How far away each part of the painting is, read from its haze. Near things
// always hold some nearly black paint. The farther something stands, the
// paler even its darkest strokes become.
const clamp=n=>Math.min(1,Math.max(0,n))
export const smooth=n=>{const v=clamp(n);return v*v*(3-2*v)}

// Mean over a square window, in constant time per pixel.
export function box(a,w,h,r){
  const out=new Float32Array(w*h),row=new Float64Array((w+1)*(h+1))
  for(let y=0;y<h;y++){
    let s=0
    for(let x=0;x<w;x++){s+=a[y*w+x];row[(y+1)*(w+1)+x+1]=row[y*(w+1)+x+1]+s}
  }
  for(let y=0;y<h;y++){
    const t=Math.max(0,y-r),b=Math.min(h,y+r+1)
    for(let x=0;x<w;x++){
      const l=Math.max(0,x-r),q=Math.min(w,x+r+1)
      out[y*w+x]=(row[b*(w+1)+q]-row[t*(w+1)+q]-row[b*(w+1)+l]+row[t*(w+1)+l])/((b-t)*(q-l))
    }
  }
  return out
}
function lowest(a,w,h,r){
  let from=a
  for(const [dx,dy] of [[1,0],[0,1]]){
    const to=new Float32Array(w*h)
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      let m=1
      for(let k=-r;k<=r;k++){
        const i=Math.min(w-1,Math.max(0,x+dx*k)),j=Math.min(h-1,Math.max(0,y+dy*k))
        m=Math.min(m,from[j*w+i])
      }
      to[y*w+x]=m
    }
    from=to
  }
  return from
}
// Smooths one map while keeping to the outlines in another.
export function follow(guide,a,w,h,r,eps){
  const mul=(p,q)=>p.map((v,i)=>v*q[i]),mean=p=>box(p,w,h,r)
  const g=mean(guide),m=mean(a),gg=mean(mul(guide,guide)),gm=mean(mul(guide,a))
  const slope=gg.map((v,i)=>(gm[i]-g[i]*m[i])/(v-g[i]*g[i]+eps))
  const base=m.map((v,i)=>v-slope[i]*g[i]),s=mean(slope),b=mean(base)
  return guide.map((v,i)=>clamp(s[i]*v+b[i]))
}
// Pixels are RGBA. The answer runs from 0 up close to 1 in the far glow.
export function distances(p,w,h){
  const dark=new Float32Array(w*h),tone=new Float32Array(w*h)
  for(let i=0;i<w*h;i++){
    const [r,g,b]=[p[4*i],p[4*i+1],p[4*i+2]]
    // Green and blue show the haze. Red is high in lit leaves too.
    dark[i]=Math.min(g,b)/255
    tone[i]=(.3*r+.5*g+.2*b)/255
  }
  const low=lowest(dark,w,h,5).map((v,i)=>{
    // The boards and the stream are wet, and shine though they are near.
    const y=Math.floor(i/w)*941/h
    return smooth((v-.1)/.36)*(1-.75*smooth((y-430)/190))
  })
  // Open up the near half, and let the ground run away from the viewer.
  return follow(tone,low,w,h,9,.0008).map((v,i)=>{
    const y=Math.floor(i/w)*941/h
    return Math.max(v**.6,.34*smooth((941-y)/520)*smooth((y-380)/60))
  })
}
