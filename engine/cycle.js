// Times are local hours. Keep network presence and the animation timeline
// independent of the wall clock, including timezone or daylight saving jumps.
const smooth=n=>{const x=Math.min(1,Math.max(n,0));return x*x*(3-2*x)}
const wrap=h=>((h%24)+24)%24
export function localHour(date){
  return date.getHours()+date.getMinutes()/60+date.getSeconds()/3600+date.getMilliseconds()/3600000
}
export function civilClock(){
  let last,hour
  return (elapsed,date=new Date())=>{
    if(elapsed && Math.floor(last)===Math.floor(elapsed))return hour
    const wall=localHour(date)
    if(!elapsed || last===undefined || elapsed<last)hour=wall
    else{
      const dt=elapsed-last
      hour+=dt/3600
      const delta=wrap(wall-hour+12)-12
      // Catch up gradually after a manual clock change while still running.
      const step=dt/60
      hour=wrap(hour+Math.max(-step,Math.min(step,delta)))
    }
    last=elapsed
    return hour
  }
}

export function lighting(cycle,hour){
  const {stops,sunrise,sunset,east,west,height,horizon}=cycle
  const t=wrap(hour)
  const i=stops.findIndex(([h])=>h>t)
  if(i<=0)return null
  const [a,from]=stops[i-1],[b,to]=stops[i]
  const amount=from===to?0:smooth((t-a)/(b-a))
  const phase=(t-sunrise)/(sunset-sunrise)
  const x=east+(west-east)*phase,y=horizon-height*Math.sin(Math.PI*phase)
  const sun=smooth((horizon+45-y)/72)*smooth((y+210)/180)
  const daylight=from===''?amount:to===''?1-amount:1
  return {from,to,amount,daylight,x,y,sun}
}

// An alpha map of the original skyline keeps the sun behind antennas,
// towers and the thicker cloud banks. Work on just the surrounding sky.
export function sunPainter(makeCanvas,mask,sx,sy){
  const r=207,side=2*r
  const lens=makeCanvas(Math.ceil(side*sx),Math.ceil(side*sy))
  const g=lens.getContext('2d')
  return (s,{x,y,sun})=>{
    if(!sun)return
    const l=(x-r)*sx,t=(y-r)*sy
    g.clearRect(0,0,lens.width,lens.height)
    g.save()
    g.scale(sx,sy)
    const glow=g.createRadialGradient(r,r,0,r,r,r)
    glow.addColorStop(0,'#fffbe0')
    glow.addColorStop(.115,'#fff3b2')
    glow.addColorStop(.19,'rgba(255,226,144,.74)')
    glow.addColorStop(.4,'rgba(255,193,117,.33)')
    glow.addColorStop(1,'rgba(255,169,119,0)')
    g.fillStyle=glow
    g.fillRect(0,0,side,side)
    g.fillStyle='#fffde3'
    for(let j=-11;j<=11;j++){
      const half=2*Math.round(Math.sqrt(11.5**2-j*j))
      g.fillRect(r-half,r+j*2-1,2*half,2)
    }
    g.restore()
    g.globalCompositeOperation='destination-in'
    g.drawImage(mask,-l,-t)
    g.globalCompositeOperation='source-over'
    s.globalAlpha=sun
    s.drawImage(lens,l,t)
    s.globalAlpha=1
  }
}
