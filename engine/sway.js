// Plants that lean with the same wind as the steam. Every point turns about
// the root, held still at the soil and free at the tips. Leaves on different
// sides answer a little apart, so a gust runs through the plant.
const {cos,sin,round,min,max,hypot,atan2}=Math
const tau=Math.PI*2
const smooth=u=>{const v=min(1,max(0,u));return v*v*(3-2*v)}

// Turn in radians for the whole plant and for two sets of leaves. Zero at
// the start, which leaves the first frame as it was painted.
export function bend(wind,{stiff=1,pace=1,phase=0},time){
  // Stems take a moment to follow, then slightly overrun.
  const ago=s=>wind(max(0,time-s)).across
  const push=.3*ago(.12)+.35*ago(.4)+.22*ago(.8)+.13*ago(1.3)
  const lean=(.045*(push-1)+.02*(ago(.1)-ago(1.1)))/stiff
  const {strength}=wind(time)
  const flutter=.0105*strength*strength*smooth(time/4)/stiff
  const t=time*pace
  return [lean,
    flutter*(sin(tau*.53*t+phase)+.55*sin(tau*.89*t+2*phase)),
    flutter*(sin(tau*.61*t+1.7+phase)+.5*sin(tau*1.07*t+.6))]
}

export function createSway(plants,art,wind,sx,sy,makeCanvas){
  const pages={}
  // Pages opened from disk may not read their own pictures. Then nothing
  // here runs and the plants stay as painted.
  function page(name){
    if(pages[name])return pages[name]
    const image=art[name+'plants'],canvas=makeCanvas(image.width,image.height)
    const c=canvas.getContext('2d',{willReadFrequently:true})
    c.drawImage(image,0,0)
    return pages[name]=plants.map(({sheet:[u,v,w,h]})=>[c.getImageData(u,v,w,h).data,c.getImageData(u+w,v,w,h).data])
  }
  try{page('')}catch{return null}
  const bodies=plants.map((plant,n)=>{
    const [,,w,h,left,top]=plant.sheet,[rx,ry]=plant.root
    const leaf=pages[''][n][1],reach=round(6*sx),near=new Uint8Array(w*h)
    // Only pixels a leaf can get to are ever touched.
    for(let j=0;j<h;j++)for(let i=0;i<w;i++)if(leaf[4*(j*w+i)+3]){
      for(let v=max(0,j-reach);v<=min(h-1,j+reach);v+=2)near.fill(1,v*w+max(0,i-reach),v*w+min(w,i+reach+1))
      i+=1
    }
    for(let j=1;j<h;j+=1)for(let i=0;i<w;i++)if(near[(j-1)*w+i]===1 && !near[j*w+i])near[j*w+i]=2
    const spots=[]
    for(let q=0;q<w*h;q++)if(near[q])spots.push(q)
    const ax=new Float32Array(spots.length),ay=ax.slice(),c1=ax.slice(),c2=ax.slice()
    spots.forEach((q,k)=>{
      const x=(left+q%w+.5)/sx-rx,y=ry-(top+Math.floor(q/w)+.5)/sy
      const free=smooth(y/(.7*plant.height))*min(1.15,.45+.6*hypot(x,y)/plant.height)
      const angle=atan2(x,max(1,y))
      ax[k]=y*free*sx
      ay[k]=x*free*sy
      c1[k]=cos(2.6*angle)
      c2[k]=sin(2.6*angle)
    })
    const canvas=makeCanvas(w,h),c=canvas.getContext('2d')
    // Moving leaves carry their own distance into the lighting.
    let patch
    if(art.surface){
      const half=makeCanvas(w/2,h/2).getContext('2d',{willReadFrequently:true})
      half.drawImage(art.surface,left/2,top/2,w/2,h/2,0,0,w/2,h/2)
      const {data}=half.getImageData(0,0,w/2,h/2)
      patch={x:left/2,y:top/2,w:w/2,h:h/2,still:data,data:new Uint8Array(data)}
    }
    return {patch,plant,w,h,left,top,spots:Int32Array.from(spots),ax,ay,c1,c2,canvas,c,image:c.createImageData(w,h),
      air:wind({x:rx,distance:plant.distance})}
  })
  let shown='',colors
  function expose(light){
    const key=light?light.from+'|'+light.to+'|'+light.amount:''
    if(colors && key===shown)return
    shown=key
    const a=page(light?.from||''),b=light?.amount?page(light.to):null,f=light?.amount||0
    colors=b?a.map((pair,n)=>pair.map((from,k)=>from.map((v,i)=>v+(b[n][k][i]-v)*f))):a
  }
  return {
    patches:bodies.flatMap(b=>b.patch||[]),
    bounds:bodies.map(({left,top,w,h})=>[left/sx,top/sy,(left+w)/sx,(top+h)/sy]),
    draw(c,time,light){
      expose(light)
      for(const [n,b] of bodies.entries()){
        const [back,leaf]=colors[n],{w,h,spots,ax,ay,c1,c2,image}=b,o=image.data
        const {patch}=b
        const [s0,s1,s2]=bend(b.air,b.plant,time)
        for(let k=0;k<spots.length;k++){
          const q=spots[k],turn=s0+c1[k]*s1+c2[k]*s2
          const x=q%w,y=(q-x)/w
          const u=round(x-ax[k]*turn),v=round(y-ay[k]*turn)
          const i=4*q,j=u>=0 && u<w && v>=0 && v<h?4*(v*w+u):-1
          const a=j<0?0:leaf[j+3]/255
          if(patch && !(x&1) && !(y&1)){
            const m=4*((y>>1)*patch.w+(x>>1))
            patch.data[m+2]=a>.5?0:patch.still[m+2]
          }
          // Where nothing moved in and nothing moved out, keep the painting.
          if(!a && !leaf[i+3]){o[i+3]=0;continue}
          for(let p=0;p<3;p++)o[i+p]=back[i+p]+(a?(leaf[j+p]-back[i+p])*a:0)
          o[i+3]=255
        }
        b.c.putImageData(image,0,0)
        c.save()
        c.resetTransform()
        c.drawImage(b.canvas,b.left,b.top)
        c.restore()
      }
    }
  }
}
