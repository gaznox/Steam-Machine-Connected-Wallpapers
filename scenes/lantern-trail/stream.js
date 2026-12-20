// The stream under the bridge: pools that slide towards the next fall, the
// falls, and the feet of them where the water breaks.
import {smooth} from './depth.js'

// Left, top, right and bottom of the part of the picture with water in it.
export const reach=[500,536,860,848]
// Outline, where its water leaves, and how fast it goes in units a second.
export const pools=[
  [[[545,552],[566,554],[583,570],[581,581],[538,583],[537,574],[556,572],[543,560]],[556,586],5],
  [[[509,613],[545,607],[566,609],[594,616],[592,628],[627,634],[624,639],[588,639],[576,626],[560,619],[542,623],[532,635],[520,628]],[603,641],8],
  [[[564,672],[590,670],[619,670],[652,680],[654,688],[646,696],[653,700],[707,704],[705,712],[640,712],[611,706],[592,690],[580,678]],[672,714],10],
  [[[602,751],[640,741],[700,735],[714,738],[692,748],[671,758],[680,768],[735,775],[734,791],[667,791],[638,771],[616,762]],[700,794],13],
  [[[726,815],[774,818],[767,832],[745,836],[728,826]],[770,846],14],
  [[[805,755],[860,757],[860,776],[824,775]],[842,784],11]
]
export const falls=[
  [[[540,582],[574,582],[568,612],[538,612]],30],
  [[[587,636],[618,636],[617,672],[591,672]],40],
  [[[640,709],[703,709],[709,738],[650,741]],46],
  [[[667,788],[729,788],[736,818],[679,820]],52],
  [[[829,779],[859,781],[858,803],[833,809]],50]
]
// Middle and half width of the broken water below each fall.
export const feet=[[554,611,15],[604,671,15],[680,739,32],[708,818,30],[846,806,13]]
// A fallen leaf takes this way down: place, and seconds from the bridge.
const way=[[547,575,0],[555,583,2.4],[554,609,3.2],[572,620,5.6],[599,637,8.8],[603,669,9.6],[626,684,12],[666,709,15.2],[674,736,15.9],[660,751,17.8],[688,773,21],[704,789,22.8],[711,815,23.4],[744,825,26],[768,833,28]]
export const trip=way.at(-1)[2]
export function raft(seconds){
  const i=Math.max(1,way.findIndex(p=>p[2]>=seconds)),a=way[i-1],b=way[i],f=Math.min(1,Math.max(0,(seconds-a[2])/(b[2]-a[2])))
  // Ease along the pools, so it lingers before each edge.
  const before=way[Math.max(0,i-2)],after=way[Math.min(way.length-1,i+1)]
  const at=k=>{
    const span=b[2]-a[2],m=(b[k]-before[k])/(b[2]-before[2])*span,n=(after[k]-a[k])/(after[2]-a[2])*span
    return a[k]*(2*f**3-3*f*f+1)+m*(f**3-2*f*f+f)+b[k]*(3*f*f-2*f**3)+n*(f**3-f*f)
  }
  return [at(0),at(1)]
}

// Red and green say which way and how fast, blue how surely it is water.
export function bakeStream(source,createCanvas){
  const [l,t,r,b]=reach,w=2*(r-l),h=2*(b-t),c=createCanvas(w,h),g=c.getContext('2d')
  g.drawImage(source,l,t,r-l,b-t,0,0,w,h)
  const image=g.getImageData(0,0,w,h),p=image.data
  const inside=points=>{
    const m=createCanvas(w,h),o=m.getContext('2d')
    o.scale(2,2);o.translate(-l,-t);o.beginPath()
    points.forEach(([x,y],i)=>i?o.lineTo(x,y):o.moveTo(x,y))
    o.fill()
    return o.getImageData(0,0,w,h).data
  }
  const flat=pools.map(([points,out,speed])=>({m:inside(points),out,speed})),steep=falls.map(([points,speed])=>({m:inside(points),speed}))
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=4*(y*w+x),[R,G,B]=[p[i],p[i+1],p[i+2]],u=l+x/2,v=t+y/2
    let vx=0,vy=0,on=0
    for(const {m,out,speed} of flat)if(m[i+3]){
      const dx=out[0]-u,dy=Math.max(2,out[1]-v),d=Math.hypot(dx,dy)
      vx=speed*dx/d;vy=.6*speed*dy/d;on=m[i+3]/255
    }
    for(const {m,speed} of steep)if(m[i+3]){vx=0;vy=speed;on=m[i+3]/255}
    // Moss, fallen leaves and bare rock in the way stay put.
    on*=smooth((B-R+38)/20)*smooth((B-G+6)/12)*smooth((B-44)/22)
    p.set([128+2*vx,128+2*vy,255*on,255],i)
  }
  g.putImageData(image,0,0)
  return c
}
