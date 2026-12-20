// Sample drops from their position in a fall cycle so they never queue up
// after a stall. Depth controls apparent speed, length and contrast.
const fract=n=>n-Math.floor(n)
const smooth=t=>t*t*(3-2*t)

function scatter(n){
  const a=Math.imul(n^(n>>>16),0x7feb352d)
  const b=Math.imul(a^(a>>>15),0x846ca68b)
  return ((b^(b>>>16))>>>0)/4294967296
}

export function showerStrength(p){
  return smooth(Math.max(0,Math.min(1,p*10,(1-p)*10)))
}

export function shower(c,e,p,[w,h],levels){
  const strength=showerStrength(p)
  if(!strength)return
  const time=p*e.duration
  const wind=e.wind*(1+.15*Math.sin(time*.48))
  c.save()
  c.globalAlpha=strength
  c.fillStyle='rgba(16,25,70,.095)'
  c.fillRect(0,0,w,h)
  for(const [depth,layer] of e.layers.entries()){
    const {count,speed,length,alpha}=layer
    c.strokeStyle='rgba(191,211,255,'+alpha+')'
    c.lineWidth=depth===0 ? .8 : 1.2
    c.beginPath()
    for(let i=1;i<=count;i++){
      const phase=scatter(i+depth*5000)
      const fall=time*speed*(.85+.32*scatter(i+2500))/(h+length)+phase
      const y=fract(fall)*(h+length)-length
      const start=w*scatter(i+Math.floor(fall)*1601+depth*3097)
      const x=(start+wind*y+w)%w
      const size=length*(.6+.65*scatter(i+8100))
      c.moveTo(Math.round(x),Math.round(y))
      c.lineTo(Math.round(x+wind*size),Math.round(y+size))
    }
    c.stroke()
  }
  // Sparse expanding reflections on horizontal roof surfaces only.
  for(const [i,[x,y,width,anchor]] of e.pools.entries()){
    for(let n=0;n<3;n++){
      const cycle=time*(1.15+i*.06)+n/3
      const u=fract(cycle)
      const cx=x+width*fract((Math.floor(cycle)+n*13+i)*.61803)
      const cy=y+Math.round(fract(cx*.37)*8)
      c.globalAlpha=strength*.36*Math.sin(Math.PI*u)*(1-u)
      c.strokeStyle=anchor!=null && levels[anchor]>.5?'#ffd097':'#bed4ff'
      c.beginPath()
      c.ellipse(cx,cy,2+u*9,.65+u*1.5,0,0,Math.PI*2)
      c.stroke()
    }
  }
  c.restore()
}

// Water gathering on a ledge and letting go. Fewer drops fall as it dries.
// Returns [x, y, length] of each one now in the air.
export function drips(ledges,time,wet){
  const out=[]
  for(const [n,[left,right,top,fall]] of ledges.entries()){
    const count=Math.ceil((right-left)/16)
    for(let i=0;i<count;i++){
      const beat=time/(1.9+.5*scatter(n*97+i))+scatter(n*31+i),slot=Math.floor(beat)
      if(scatter(slot*613+n*97+i)>.75*wet)continue
      const t=(beat-slot)*2.2,x=left+(right-left)*(i+.2+.6*scatter(n*7+i*13))/count
      // Swells for a second, then drops.
      const y=t<1?1.5*t:1.5+230*(t-1)**2
      if(y<fall)out.push([x,top+y,t<1?1+t:Math.min(6,2+9*(t-1))])
    }
  }
  return out
}

// The same aircraft for the live sky: place, visibility and strobe.
export function planeAt(e,p){
  return [e.from[0]+p*(e.to[0]-e.from[0]),e.from[1]+p*(e.to[1]-e.from[1]),
    showerStrength(p)*.8,Math.max(0,1-fract(e.duration*p/1.65)*6)]
}

export function aircraft(c,e,p){
  const x=Math.round(e.from[0]+p*(e.to[0]-e.from[0]))
  const y=Math.round(e.from[1]+p*(e.to[1]-e.from[1]))
  const pulse=Math.max(0,1-fract(e.duration*p/1.65)*6)
  c.save()
  c.globalAlpha=showerStrength(p)*.73
  c.fillStyle='#202958'
  c.fillRect(x-5,y,10,2)
  c.fillRect(x-2,y-1,4,4)
  c.fillStyle='#e2908f'
  c.fillRect(x-4,y+1,1.5,1)
  c.fillStyle='#94d6cf'
  c.fillRect(x+2,y+1,1.5,1)
  c.globalAlpha*=.35+.65*pulse
  c.fillStyle='#fff6d5'
  c.fillRect(x+4,y,2,1.5)
  c.restore()
}
