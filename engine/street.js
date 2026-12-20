// What passes at the edge of notice: a car on the street behind the viaduct
// and a few birds at first and last light. Pure functions of time.
import {noise} from './wind.js'
const {sin,PI,min,max,floor}=Math
const smooth=u=>{const v=min(1,max(0,u));return v*v*(3-2*v)}
const fract=v=>v-floor(v)

// How likely a car is in each slot of time, by the local hour.
export function traffic(hour){
  if(hour===undefined || hour===null)return .34
  const evening=smooth((hour-16)/2)*smooth((23.5-hour)/2.5),morning=smooth((hour-6.5)/1)*smooth((10-hour)/1.5)
  return .12+.4*evening+.2*morning
}
// The car now passing, if any: how far along, its direction and its lamps.
export function car(seed,time,hour){
  const slot=17,n=floor(time/slot),dice=.5+.5*noise(seed+820,n)
  if(n<2 || fract(dice*71.3)>traffic(hour))return null
  const length=3.4+1.6*fract(dice*19.7),start=fract(dice*43.1)*(slot-length),u=(time-n*slot-start)/length
  return u>0 && u<1?{u,left:fract(dice*97.9)<.5}:null
}
// Only its light is seen, sweeping the wall beyond the arches.
export function drawCar(c,{arches,from,to,y},{u,left},day,murk){
  const x=left?to+(from-to)*u:from+(to-from)*u,sign=left?-1:1
  const k=(1-.85*day)*sin(PI*u)**.5
  if(k<.02)return
  c.save()
  c.beginPath()
  for(const arch of arches){
    arch.forEach(([px,py],i)=>i?c.lineTo(px,py):c.moveTo(px,py))
    c.closePath()
  }
  c.clip()
  c.globalCompositeOperation='screen'
  const pool=(cx,cy,rx,ry,rgb,a)=>{
    c.save()
    c.translate(cx,cy)
    c.scale(1,ry/rx)
    const g=c.createRadialGradient(0,0,0,0,0,rx)
    g.addColorStop(0,'rgba('+rgb+','+a+')')
    g.addColorStop(.45,'rgba('+rgb+','+a*.42+')')
    g.addColorStop(1,'rgba('+rgb+',0)')
    c.fillStyle=g
    c.fillRect(-rx,-rx,2*rx,2*rx)
    c.restore()
  }
  pool(x+sign*30,y,58,26+10*murk,'255,206,148',.3*k)
  pool(x,y+4,17,11,'255,226,178',.4*k)
  pool(x-sign*34,y+4,15,9,'255,74,58',.22*k)
  c.restore()
}

// A loose flock crossing the sky. Each bird beats, then glides.
// Returns [x, y, half span, wing lift] for each, in drawing units.
export function flock(dice,p,duration){
  const count=4+floor(fract(dice*31.7)*4),left=fract(dice*17.9)<.5,t=p*duration
  const high=165+120*fract(dice*53.3),climb=40*(fract(dice*77.1)-.6)
  return Array.from({length:count},(_,i)=>{
    const a=noise(830,i+dice*1000|0),b=noise(831,i+dice*1000|0)
    const along=-70+1390*p-26*i-9*a+5*sin(t*.5+i*2)
    const beat=smooth((noise(832+i,t/1.7)+.25)/.3),rate=2.5+.5*b
    const span=3.3+.8*b
    return [left?1735-along:410+along,
      high+climb*p+11*(i%2?1:-1)*(.5+i*.32)+7*a+4*sin(t*.37+i*1.3)+1.2*beat*sin(2*PI*rate*t+i),
      span,.28+.62*beat*sin(2*PI*rate*t+i*1.7)]
  })
}
