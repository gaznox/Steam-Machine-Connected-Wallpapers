import {lunarPhase} from '../../engine/moon.js'
const smooth=t=>{const u=Math.min(1,Math.max(0,t));return u*u*(3-2*u)}
// Local time moves two distant emitters. The moon reaches the horizon
// later as the lunar phase advances.
export function shafts(hour,utc,day,cover){
  const {lit,angle}=lunarPhase(utc)
  const age=((hour-6.5-angle/15)%24+24)%24
  const moon=smooth(age/1.7)*smooth((12-age)/1.7)*Math.sqrt(lit)*(1-day)
  const sun=smooth((hour-6)/14)
  const retreat=smooth((hour-15)/5)
  return [
    {slope:.7-1.22*sun-.59*retreat,x:440+780*sun,
      power:day*(1-cover),color:[255,207,143]},
    {slope:-1.11+1.32*smooth(age/11),x:1220-460*smooth(age/11),
      power:moon*(1-cover)*.64,color:[134,183,255]}
  ]
}

// Fixed gaps between crowns in three layers. Each row spans the entire
// scene. Smaller clumps break up the edges of the larger openings.
const layers=[
  [-240,[[70,218],[296,376],[433,560],[636,800],[877,920],[987,1106],[1196,1350],[1404,1566],[1658,1795]]],
  [-74,[[182,309],[377,490],[522,574],[605,752],[821,977],[1006,1120],[1155,1293],[1374,1488],[1536,1662]]],
  [44,[[232,396],[505,632],[671,791],[844,930],[955,1189],[1297,1405],[1442,1523]]]
]
function crown(gaps,seed){
  const row=new Float32Array(2200)
  let n=seed
  const rand=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)
  for(const [left,right] of gaps){
    const l=left-12,r=right+12
    for(let x=l;x<r;x++)row[x+200]=smooth((x-l)/14)*smooth((r-x)/17)
    for(let j=0;j<(r-l)/15;j++){
      const center=l+rand()*(r-l),width=2+rand()**2*13
      const density=.22+.72*rand()
      for(let i=Math.floor(center-width);i<=center+width;i++)
        row[i+200]*=1-density*smooth((width-Math.abs(i-center))/3)
    }
  }
  return row
}
const screens=layers.map(([height,gaps],i)=>[height,crown(gaps,27+i*19)])
export const distance=3100
// Trace the line from the emitter through each fixed canopy layer.
// Index each path by its crossing at y=0. A branch in any layer can
// interrupt it, so light on the ground and in the mist stays connected.
// Wind moves the crowns, each layer by its own amount.
export function transmission(source,x,sway=[0,0,0]){
  const slope=source.slope+(x-source.x)/distance
  let value=Math.exp(-(((x-source.x)/510)**2))
  for(const [n,[height,screen]] of screens.entries()){
    const k=x+height*slope+200+sway[n],i=Math.floor(k)
    if(i<0 || i>=screen.length-1)return 0
    value*=screen[i]+(screen[i+1]-screen[i])*(k-i)
  }
  return value
}
function surface(canvas,w,h){
  if(!canvas.ownerDocument)return new canvas.constructor(w,h)
  const layer=canvas.ownerDocument.createElement('canvas')
  layer.width=w
  layer.height=h
  return layer
}
export function createBeams(canvas,mask){
  const w=836,h=362,layer=surface(canvas,w,h),ctx=layer.getContext('2d')
  const pixels=ctx.createImageData(w,h),data=pixels.data
  const sum=new Float64Array(1673)
  return (g,hour,utc,day,cover)=>{
    g.save()
    g.globalCompositeOperation='screen'
    for(const source of shafts(hour,utc,day,cover)){
      if(source.power<=0)continue
      for(let x=0;x<1672;x++)sum[x+1]=sum[x]+transmission(source,x)
      const [red,green,blue]=source.color
      for(let j=0;j<h;j++){
        const y=j*2,spread=1+y/distance
        const shift=y*(source.slope-source.x/distance)
        // A finite disc gives a wider penumbra farther from the canopy.
        const width=3+y*.027
        const fog=smooth((y-25)/120)*smooth((670-y)/335)
        const gain=source.power*255*(.42*fog+.34*smooth((y-390)/100)*smooth((724-y)/140))
        for(let i=0;i<w;i++){
          const x=(i*2-shift)/spread
          const k=(j*w+i)*4
          data[k]=red;data[k+1]=green;data[k+2]=blue
          const l=x-width,u=x+width
          if(l<0 || u>=1672){data[k+3]=0;continue}
          const a=Math.floor(l),z=Math.floor(u)
          const low=sum[a]+(l-a)*(sum[a+1]-sum[a])
          const high=sum[z]+(u-z)*(sum[z+1]-sum[z])
          data[k+3]=gain*Math.pow(Math.max(0,(high-low)/(2*width)),.72)
        }
      }
      ctx.putImageData(pixels,0,0)
      ctx.globalCompositeOperation='destination-in'
      ctx.drawImage(mask,0,0)
      ctx.globalCompositeOperation='source-over'
      g.drawImage(layer,0,0,1672,724)
    }
    g.restore()
  }
}
