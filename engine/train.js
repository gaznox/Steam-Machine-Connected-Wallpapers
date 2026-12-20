// A passing train with weight and light. It eases through the gap, rocks a
// little on the joints, and everything it lights moves with it.
import {noise} from './wind.js'
const {sin,PI,max,min,floor,round}=Math
const smooth=u=>{const v=min(1,max(0,u));return v*v*(3-2*v)}
const fract=v=>v-floor(v)

// Every choice for one pass comes from a single roll of the dice, so a pass
// looks the same however its frames are reached.
export function plan(dice=0){
  return {
    // Right is toward the viewer, with headlights. Left shows the rear.
    away:fract(dice*97.31)<.5,
    // At most one pass in six throws a spark.
    spark:fract(dice*41.77)<.16?.3+.4*fract(dice*13.13):null,
    seed:floor(dice*1e4)
  }
}
// Slower at both ends of the gap than in the middle. Never stops.
export const glide=p=>p-.05*sin(2*PI*p)

export function offsetAt(e,p,away){
  const u=glide(away?1-p:p)
  return e.from+(e.to-e.from)*u
}

function pool(c,x,y,rx,ry,rgb,k){
  if(k<=0)return
  c.save()
  c.translate(x,y)
  c.scale(1,ry/rx)
  const g=c.createRadialGradient(0,0,0,0,0,rx)
  g.addColorStop(0,'rgba('+rgb+','+k+')')
  g.addColorStop(.5,'rgba('+rgb+','+k*.38+')')
  g.addColorStop(1,'rgba('+rgb+',0)')
  c.fillStyle=g
  c.fillRect(-rx,-rx,2*rx,2*rx)
  c.restore()
}

// Light that falls on the rails, the parapet and the walls behind. It is
// gathered on two small pads first, since blending each piece with the city
// would make the GPU copy all of it. Light on the walls is multiplied by what
// is painted there, so brick stays brick. The rest is added to the air.
export function createTrainLight(e,size,makeCanvas){
  const [l,,r]=e.clip,top=630,w=r-l,h=136
  const pads=[0,1].map(()=>makeCanvas(w,h).getContext('2d'))
  return (c,city,offset,{away},{murk=0,day=0}={},shine=1)=>{
    const night=(1-.8*day)*shine,[wall,air]=pads
    if(night<=0)return
    for(const p of pads){
      p.setTransform(1,0,0,1,0,0)
      p.globalCompositeOperation='source-over'
      p.clearRect(0,0,w,h)
      p.translate(-l,-top)
    }
    wall.fillStyle='#000'
    wall.fillRect(l,top,w,h)
    for(const p of pads)p.globalCompositeOperation='lighter'
    for(const [x,width] of e.windows){
      const at=x+offset+width/2
      if(at<l-60 || at>r+60)continue
      pool(wall,at,733,width*.75+9,13,'255,205,150',.46*night)
      pool(wall,at,668,width*.8+16,24,'255,196,146',.17*night)
      pool(air,at,731,width*.75+8,9,'255,158,70',.2*night)
    }
    const front=away?e.tail[0]+offset-2:e.light[0]+offset
    const sign=away?-1:1
    // The beam runs ahead along the rails, and shows more in thick air.
    pool(wall,front+sign*46,727,74,9,'255,214,160',.6*night)
    pool(air,front+sign*38,727,60,7,'255,170,86',.26*night)
    const reach=120+50*murk,k=(.10+.2*murk)*night
    const beam=air.createLinearGradient(front,0,front+sign*reach,0)
    beam.addColorStop(0,'rgba(255,205,140,'+k+')')
    beam.addColorStop(.35,'rgba(255,196,132,'+k*.4+')')
    beam.addColorStop(1,'rgba(255,190,130,0)')
    air.fillStyle=beam
    air.beginPath()
    air.moveTo(front,704)
    air.lineTo(front+sign*reach,690)
    air.lineTo(front+sign*reach,733)
    air.lineTo(front,712)
    air.fill()
    pool(air,front,708,22+14*murk,18+10*murk,'255,186,110',(.16+.16*murk)*night)
    // A thin rim on the corner of the near wall as the light goes behind it.
    const near=smooth(1-Math.abs(r-(e.windows[0][0]+offset+140))/190)
    c.save()
    c.globalCompositeOperation='screen'
    c.fillStyle='rgba(255,160,92,'+.2*near*night+')'
    c.fillRect(r,690,1.4,48)
    // Open air between the two near walls, from the facades to the arches.
    c.beginPath()
    for(const [i,[x,y]] of e.air.entries())i?c.lineTo(x,y):c.moveTo(x,y)
    c.closePath()
    c.clip()
    c.drawImage(air.canvas,l,top)
    const sx=city.width/size[0],sy=city.height/size[1]
    wall.globalCompositeOperation='multiply'
    wall.drawImage(city,l*sx,top*sy,w*sx,h*sy,l,top,w,h)
    c.globalCompositeOperation='lighter'
    c.drawImage(wall.canvas,l,top)
    c.restore()
  }
}

// Seen from behind, the cab shows two red lamps and no beam.
export function tailLamps(c,e){
  c.save()
  for(const [x,y] of e.lamps){
    c.globalCompositeOperation='screen'
    pool(c,x,y,10,8,'255,58,46',.55)
    c.globalCompositeOperation='source-over'
    c.fillStyle='#c22f38'
    c.fillRect(x-2.2,y-2,4.4,4)
    c.fillStyle='#ff6a55'
    c.fillRect(x-1.2,y-1.2,2.4,2)
  }
  c.restore()
}

// Wet roofs below the viaduct pick up the windows as they go by.
export function trainGleam(c,e,offset,time,wet,day){
  const k=wet*(1-.8*day)
  if(k<=0)return
  c.save()
  c.globalCompositeOperation='screen'
  for(const [x,y,span] of e.gleams)for(let j=0;j<7;j++){
    const at=x+span*fract(j*.381+.13)
    // Only the windows straight above a puddle show in it.
    let lit=0
    for(const [l,w] of e.windows)lit+=max(0,1-Math.abs(l+offset+w/2-at*.82-178)/w)
    const a=k*.34*min(1,lit)*(.7+.3*sin(time*(2.1+j*.3)+j*2))
    if(a<.01)continue
    c.fillStyle='rgba(255,176,104,'+a+')'
    c.fillRect(round(at),y+j%4*3,6+j%3*3,1.5)
  }
  c.restore()
}

// Thrown from the shoe where the wheel meets the rail, gone in half a second.
export function sparks(c,e,offset,p,{spark,seed}){
  if(spark===null)return
  const t=(p-spark)*e.duration
  if(t<0 || t>.6)return
  const x=e.windows[2][0]+offset,y=729
  const [l,,r]=e.clip
  if(x<l+4 || x>r-4)return
  c.save()
  c.globalCompositeOperation='screen'
  const flash=(t<.07?1:t>.12 && t<.17?.7:0)+.25*max(0,1-t/.3)
  pool(c,x,y,34,22,'176,206,255',.75*flash)
  for(let i=0;i<9;i++){
    const a=noise(seed+i,.5),b=noise(seed+40+i,.5),life=.28+.3*Math.abs(b)
    if(t>life)continue
    const px=x+a*95*t,py=y-(22+26*b)*t+170*t*t
    c.fillStyle='rgba(255,'+round(236-150*t/life)+','+round(180-170*t/life)+','+(1-t/life)+')'
    c.fillRect(px,py,1.3,1.3)
  }
  c.restore()
}

// The lighting map marks what glows by itself. Lit windows on the move mark
// their own place in it, so a storm cannot grey them. The whole train also
// brings its distance, or fog would show the railing through it.
export function createMarks(e,surface,sx,sy,makeCanvas){
  const [l,t,r,b]=e.clip,kx=sx/2,ky=sy/2
  const x=floor(l*kx),y=floor(t*ky),w=Math.ceil(r*kx)-x,h=Math.ceil(b*ky)-y
  const c=makeCanvas(w,h).getContext('2d',{willReadFrequently:true})
  c.drawImage(surface,x,y,w,h,0,0,w,h)
  const still=c.getImageData(0,0,w,h).data,data=new Uint8Array(still)
  const spots=[...e.windows.map(([x,w])=>[x,685,x+w,702]),[1087,684,1096,698]]
  let shown=null
  return {
    x,y,w,h,data,
    place(offset){
      if(shown===offset)return
      shown=offset
      data.set(still)
      if(offset===null)return
      const [x0,y0,x1,y1]=e.body,depth=still[4*(min(h-1,round(y1*ky)-y)*w+(w>>1))+2]
      const a=max(0,round((x0+offset)*kx)-x),z=min(w,round((x1+offset)*kx)-x)
      for(let j=round(y0*ky)-y;j<round(y1*ky)-y;j++)for(let i=a;i<z;i++){
        // The front is rounded at the top.
        if((j+y)/ky<y0+6-(x1+offset-(i+x)/kx)*.7)continue
        data.set([0,0,depth],4*(j*w+i))
      }
      for(const [a,top,z,bottom] of spots){
        const from=max(0,round((a+offset)*kx)-x),to=min(w,round((z+offset)*kx)-x)
        for(let j=round(top*ky)-y;j<round(bottom*ky)-y;j++)for(let i=from;i<to;i++)data[4*(j*w+i)]=255
      }
    }
  }
}

// Joints in the rail, felt as a step of a pixel or two.
export const rock=(offset,seed)=>.45*noise(seed+7,offset/21)+.3*noise(seed+8,offset/9)
