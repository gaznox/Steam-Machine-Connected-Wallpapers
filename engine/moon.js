// Low-precision geocentric longitudes, using Paul Schlyter's orbital
// elements and lunar perturbations (https://stjarnhimlen.se/comp/ppcomp.html).
// One phase for the whole world at a given instant. No local date rounding.
const rad=Math.PI/180
const sin=d=>Math.sin(d*rad)
const wrap=d=>d-360*Math.floor(d/360)
const smooth=t=>{const u=Math.max(0,Math.min(1,t));return u*u*(3-2*u)}

function anomaly(mean,e){
  const m=wrap(mean)*rad
  let a=m
  for(let i=0;i<4;i++)a-=(a-e*Math.sin(a)-m)/(1-e*Math.cos(a))
  return Math.atan2(Math.sqrt(1-e*e)*Math.sin(a),Math.cos(a)-e)/rad
}

export function lunarPhase(utcMs){
  const d=utcMs/86400000-10956 // 1999-12-31 00:00 UTC
  const s=356.0470+.9856002585*d
  const perihelion=282.9404+.0000470935*d
  const sun=perihelion+anomaly(s,.016709-1.151e-9*d)
  const node=125.1228-.0529538083*d
  const perigee=318.0634+.1643573223*d
  const m=115.3654+13.0649929509*d
  const u=(perigee+anomaly(m,.0549))*rad
  const f=perigee+m
  const elongation=node+f-perihelion-s
  const twice=2*elongation
  const perturbation=-1.274*sin(m-twice)+.658*sin(twice)-.186*sin(s)
    -.059*sin(2*m-twice)-.057*sin(m-twice+s)+.053*sin(m+twice)
    +.046*sin(twice-s)+.041*sin(m-s)-.035*sin(elongation)
    -.031*sin(m+s)-.015*sin(2*f-twice)+.011*sin(m-2*twice)
  const longitude=node+Math.atan2(Math.sin(u)*Math.cos(5.1454*rad),Math.cos(u))/rad+perturbation
  const angle=wrap(longitude-sun)
  return {angle,lit:(1-Math.cos(angle*rad))/2,waxing:angle<180}
}

// Shift the scene's sunrise by the Moon's angular separation from the Sun.
// This is an art-directed 12-hour arc, independent of geographic latitude.
export function moonPosition(cycle,hour,utcMs,daylight){
  const {angle,lit,waxing}=lunarPhase(utcMs)
  const {east,west,height,horizon}=cycle.moon
  const age=wrap((hour-cycle.sunrise)*15-angle+90)/15-6
  if(age<-.5 || age>12.5 || lit<.001)return null
  const x=east+(west-east)*age/12
  const y=horizon-height*Math.sin(Math.PI*age/12)
  const visibility=smooth((horizon+34-y)/55)*smooth((lit-.001)/.022)
  if(!visibility)return null
  return {x,y,lit,waxing,visibility,daylight}
}

// The terminator on each horizontal slice is the projected half-ellipse
// of a sunlit sphere. A right-hand crescent waxes in the northern view.
export function moonPainter(makeCanvas,mask,sx,sy,config){
  const r=156
  const lens=makeCanvas(Math.ceil(2*r*sx),Math.ceil(2*r*sy))
  const g=lens.getContext('2d')
  // Reuse the solar mask, allowing some moonlight through thin clouds.
  // A fully opaque building still blocks every layer.
  const veil=makeCanvas(lens.width,lens.height)
  const v=veil.getContext('2d')
  return (scene,{x,y,lit,waxing,visibility,daylight})=>{
    const l=(x-r)*sx,t=(y-r)*sy
    g.clearRect(0,0,lens.width,lens.height)
    g.save()
    g.scale(sx,sy)
    g.translate(r,r)
    const low=smooth((y-265)/130)
    const halo=g.createRadialGradient(0,0,0,0,0,r)
    halo.addColorStop(0,'rgba(132,172,255,.78)')
    halo.addColorStop(.15,'rgba(107,152,255,.54)')
    halo.addColorStop(.52,'rgba(98,131,255,.26)')
    halo.addColorStop(1,'rgba(84,122,255,0)')
    g.globalAlpha=(1-daylight)*Math.pow(lit,.7)
    g.fillStyle=halo
    g.fillRect(-r,-r,2*r,2*r)
    g.restore()
    g.save()
    g.translate(Math.round(r*sx),Math.round(r*sy))
    const radius=config.radius
    const side=waxing!==!!config.southern ? 1 : -1
    g.scale(side,1)
    const tone='rgb('+Math.round(196+59*low)+','+Math.round(222+4*low)+','+Math.round(255-62*low)+')'
    for(let j=-radius;j<radius;j++){
      const half=Math.round(Math.sqrt(radius*radius-(j+.5)**2))
      const w=Math.round(half*sx)
      const edge=w*(1-2*lit)
      const top=Math.round(j*sy),height=Math.round((j+1)*sy)-top
      // Faint earthshine on the unlit hemisphere. Keep the terminator
      // fractional so a thin crescent can grow without jumping a whole pixel.
      g.globalAlpha=(1-daylight)*.7
      g.fillStyle='#263973'
      g.fillRect(-w,top,w+edge,height)
      g.globalAlpha=1-.74*daylight
      g.fillStyle=tone
      g.fillRect(edge,top,w-edge,height)
    }
    g.restore()
    g.globalCompositeOperation='destination-in'
    v.clearRect(0,0,veil.width,veil.height)
    for(let i=0;i<3;i++)v.drawImage(mask,-l,-t)
    g.drawImage(veil,0,0)
    g.globalCompositeOperation='source-over'
    scene.globalAlpha=visibility
    scene.drawImage(lens,l,t)
    scene.globalAlpha=1
  }
}
