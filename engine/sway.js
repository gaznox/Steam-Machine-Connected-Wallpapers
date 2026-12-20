// Things that move with the same wind as the steam. Standing plants turn
// about the soil, held still at the base and free at the tips. Hanging ones
// swing from the top with a ripple running down them. Masts only tremble.
import {moves,names,pose,split} from './cat.js'
const {cos,sin,round,min,max,hypot,atan2,abs}=Math
const tau=Math.PI*2
const smooth=u=>{const v=min(1,max(0,u));return v*v*(3-2*v)}

// Turn in radians for the whole plant and for two sets of leaves. Zero at
// the start, which leaves the first frame as it was painted.
const REACH=6
export function bend(wind,{stiff=1,pace=1,phase=0,height=50},time){
  // Stems take a moment to follow, then slightly overrun.
  const ago=s=>wind(max(0,time-s)).across
  const push=.3*ago(.12)+.35*ago(.4)+.22*ago(.8)+.13*ago(1.3)
  const lean=(.045*(push-1)+.02*(ago(.1)-ago(1.1)))/stiff
  const {strength}=wind(time)
  const flutter=.0105*strength*strength*smooth(time/4)/stiff
  const t=time*pace
  const turns=[lean,
    flutter*(sin(tau*.53*t+phase)+.55*sin(tau*.89*t+2*phase)),
    flutter*(sin(tau*.61*t+1.7+phase)+.5*sin(tau*1.07*t+.6))]
  // The harder it blows, the less each extra bit bends it. Tips never move
  // further than the reach, in drawing units.
  const far=(abs(turns[0])+abs(turns[1])+abs(turns[2]))*height/REACH
  return far>1e-6?turns.map(v=>v*Math.tanh(far)/far):[0,0,0]
}

export function createSway(plants,art,wind,sx,sy,makeCanvas,seed=1){
  const live=!!art.cut,pages={}
  // Every plant in one lighting: background, leaves, both again with the
  // rooms empty, and which room lights each pixel.
  function page(name){
    if(pages[name])return pages[name]
    const image=art[name+'plants'],canvas=makeCanvas(image.width,image.height)
    const c=canvas.getContext('2d',{willReadFrequently:true})
    c.drawImage(image,0,0)
    return pages[name]=plants.map(({sheet:[u,v,w,h]})=>
      [0,1,2,3,4].map(n=>c.getImageData(u+n*w,v,w,h).data))
  }
  // Pages opened from disk may not read their own pictures. Then nothing
  // here runs and the plants stay as painted.
  try{page('')}catch{return null}
  const bodies=plants.map((plant,n)=>{
    const [,,w,h,left,top]=plant.sheet,[rx,ry]=plant.root
    const leaf=pages[''][n][1],reach=round((plant.cat?8:plant.sky?3:REACH)*sx),near=new Uint8Array(w*h)
    // Only pixels a leaf can get to are ever touched.
    for(let j=0;j<h;j++)for(let i=0;i<w;i++)if(leaf[4*(j*w+i)+3])
      for(const v of plant.cat?[j-18,j-14,j-10,j-6,j-3,j,j+3,j+6,j+10,j+14,j+18]:[j-9,j-5,j,j+5,j+9])if(v>=0 && v<h)near.fill(1,v*w+max(0,i-reach),v*w+min(w,i+reach+1))
    // Nothing at the soil ever moves, so the painting can stay there.
    const still=q=>{
      if(plant.cat)return false
      const y=(top+Math.floor(q/w)+.5)/sy
      return plant.hangs?y<ry:y>ry
    }
    const spots=[]
    for(let q=0;q<w*h;q++)if(near[q] && (plant.sky || !still(q)))spots.push(q)
    const size=spots.length
    const ax=new Float32Array(size),ay=ax.slice(),c1=ax.slice(),c2=ax.slice()
    const fields=plant.cat && names.map(()=>[ax.slice(),ax.slice()])
    spots.forEach((q,k)=>{
      if(fields){
        names.forEach((name,i)=>{
          const [dx,dy]=moves[name]((left+q%w+.5)/sx,(top+Math.floor(q/w)+.5)/sy)
          fields[i][0][k]=dx*sx
          fields[i][1][k]=dy*sy
        })
        return
      }
      const x=(left+q%w+.5)/sx-rx,y=ry-(top+Math.floor(q/w)+.5)/sy
      if(plant.hangs){
        const down=-y/plant.height
        ax[k]=smooth(down)*plant.height*sx
        // Two waves a quarter turn apart make one that travels down.
        c1[k]=cos(5.5*down+x*.05)
        c2[k]=sin(5.5*down+x*.05)
        return
      }
      const free=smooth(y/(.7*plant.height))*(plant.sky?1:min(1.15,.45+.6*hypot(x,y)/plant.height))
      const angle=plant.sky?0:atan2(x,max(1,y))
      ax[k]=y*free*sx
      ay[k]=x*free*sy
      c1[k]=cos(2.6*angle)
      c2[k]=sin(2.6*angle)
    })
    const canvas=makeCanvas(w,h),c=canvas.getContext('2d')
    // Moving leaves carry their own distance into the lighting.
    let patch
    if(art.surface && !plant.sky){
      const half=makeCanvas(w/2,h/2).getContext('2d',{willReadFrequently:true})
      half.drawImage(art.surface,left/2,top/2,w/2,h/2,0,0,w/2,h/2)
      const {data}=half.getImageData(0,0,w/2,h/2)
      patch={x:left/2,y:top/2,w:w/2,h:h/2,still:data,data:new Uint8Array(data)}
    }
    const image=c.createImageData(w,h),pixels=4*w*h
    const xs=Float32Array.from(spots,q=>q%w+.5),ys=Float32Array.from(spots,q=>Math.floor(q/w)+.5)
    const coarse=patch?Int32Array.from(spots.filter(q=>!(q%w&1) && !(Math.floor(q/w)&1))):null
    const back=new Uint8ClampedArray(pixels),front=new Uint8ClampedArray(pixels)
    const body={plant,w,h,left,top,ax,ay,c1,c2,canvas,c,image,patch,back,front,xs,ys,coarse,when:NaN,fields,split:round(split*sx)-left,
      mx:new Float32Array(size),my:new Float32Array(size),
      spots:Int32Array.from(spots),out32:new Uint32Array(image.data.buffer),
      back32:new Uint32Array(back.buffer),front32:new Uint32Array(front.buffer),
      air:wind({x:rx,distance:plant.distance}),rooms:pages[''][n][4],seen:null}
    // The live sky shows through where a mast was painted on the old one.
    if(plant.sky && live){
      const hole=makeCanvas(w,h),g=hole.getContext('2d'),erase=g.createImageData(w,h)
      for(const q of spots)erase.data[4*q+3]=255
      g.putImageData(erase,0,0)
      body.hole=hole
    }
    return body
  })
  // Mix the colors for this hour and for who is home. A room that is shared
  // glows a little past its painted light, as its walls do.
  function tint(n,light,levels){
    const b=bodies[n],{w,h,rooms,back,front,plant}=b
    const from=page(light?.from||'')[n],to=light?.amount?page(light.to)[n]:from,f=light?.amount||0
    const on=levels.map(l=>min(1,l))
    const glows=plant.glow?.filter(([id])=>levels[id]>1).map(([id,x,y,r])=>[x*sx-b.left,y*sy-b.top,r*sx,levels[id]-1])||[]
    for(let q=0;q<w*h;q++){
      const i=4*q,room=rooms[i],lit=room?on[room-1]:1
      for(const [out,k] of [[back,0],[front,1]]){
        const a=from[k],d=from[k+2],a2=to[k],d2=to[k+2]
        if(!(a[i+3] || a2[i+3])){out[i+3]=0;continue}
        for(let p=0;p<3;p++){
          const one=d[i+p]+(a[i+p]-d[i+p])*lit
          let v=f?one+(d2[i+p]+(a2[i+p]-d2[i+p])*lit-one)*f:one
          for(const [x,y,r,level] of glows){
            const g=level*max(0,1-hypot(q%w-x,q/w-y)/r)
            v=255-(255-v)*(1-g*[1,.675,.33][p])
          }
          out[i+p]=v
        }
        out[i+3]=a[i+3]
      }
      if(b.hole)back[i+3]=0
    }
  }
  let turn=0
  const spread=new Uint8Array(max(...bodies.map(b=>b.w*b.h)))
  return {
    patches:bodies.flatMap(b=>b.patch||[]),
    bounds:bodies.map(({left,top,w,h})=>[left/sx,top/sy,(left+w)/sx,(top+h)/sy]),
    // Take masts out of the still picture when the sky behind them is live.
    clear(s){
      for(const b of bodies)if(b.hole){
        s.globalCompositeOperation='destination-out'
        s.drawImage(b.hole,b.left,b.top)
        s.globalCompositeOperation='source-over'
      }
    },
    // Around says what the cat can see and feel.
    draw(c,time,light,levels,around){
      c.save()
      c.resetTransform()
      turn=(turn+1)%bodies.length
      for(const [n,b] of bodies.entries()){
        const {plant,w,h,spots,xs,ys,ax,ay,c1,c2,image,out32,back,front,back32,front32,patch,coarse,hole,seen}=b,o=image.data
        const phase=(light?.from||'')+'|'+(light?.to||''),amount=light?.amount||0
        const homes=plant.rooms.map(id=>levels[id])
        // The clock shifts color by a hair each second. Share that work out,
        // one plant per frame, but answer people and new hours at once.
        const shift=!seen || seen.phase!==phase || abs(seen.amount-amount)>.002 || homes.some((v,i)=>v!==seen.homes[i])
        if(shift || seen.amount!==amount && n===turn){
          tint(n,light,levels)
          b.seen={phase,amount,homes}
        }
        // Fifteen poses a second suit the drawing. Half the plants change on
        // each frame, and a pose depends only on the time.
        const rate=b.fields?30:15,half=b.fields?0:(n&1)/2
        const when=max(0,Math.floor(time*rate+half+1e-6)-half)/rate
        const limbs=b.fields && pose(seed+900,when,around)
        const same=limbs?b.limbs?.every((v,i)=>abs(v-limbs[i])<.004):b.when===when
        if(!shift && same && !(seen.amount!==amount && n===turn)){
          c.drawImage(b.canvas,b.left,b.top)
          continue
        }
        b.when=when
        const {mx,my}=b
        if(limbs){
          b.limbs=limbs
          mx.fill(0);my.fill(0)
          limbs.forEach((v,i)=>{
            if(!v)return
            const [fx,fy]=b.fields[i]
            for(let k=0;k<mx.length;k++){mx[k]+=v*fx[k];my[k]+=v*fy[k]}
          })
        }else{
          const [s0,s1,s2]=bend(b.air,plant,when)
          for(let k=0;k<mx.length;k++){
            const swing=s0+c1[k]*s1+c2[k]*s2
            mx[k]=ax[k]*swing;my[k]=ay[k]*swing
          }
        }
        for(let k=0;k<spots.length;k++){
          const q=spots[k]
          let u=(xs[k]-mx[k])|0,v=(ys[k]-my[k])|0
          if(u<0)u=0
          else if(u>=w)u=w-1
          if(v<0)v=0
          else if(v>=h)v=h-1
          const at=v*w+u,color=limbs && (q%w<b.split)!==(u<b.split)?0:front32[at],a=color>>>24
          if(a===255 || a && hole)out32[q]=color
          else if(!a)out32[q]=hole || limbs || front32[q]>>>24?back32[q]:0
          else{
            const i=4*q,j=4*at,f=a/255
            o[i]=back[i]+(front[j]-back[i])*f
            o[i+1]=back[i+1]+(front[j+1]-back[i+1])*f
            o[i+2]=back[i+2]+(front[j+2]-back[i+2])*f
            o[i+3]=255
          }
          spread[q]=a
        }
        if(patch)for(let k=0;k<coarse.length;k++){
          const q=coarse[k],x=q%w,m=4*((q-x)/w/2*patch.w+x/2)
          patch.data[m+2]=spread[q]>127?0:patch.still[m+2]
        }
        b.c.putImageData(image,0,0)
        c.drawImage(b.canvas,b.left,b.top)
      }
      c.restore()
    }
  }
}
