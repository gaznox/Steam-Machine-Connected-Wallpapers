// Where the lights are and what color the air is, for a given local hour.
import {lighting} from './cycle.js'
import {moonPosition} from './moon.js'
import {mixRows,paletteRows} from './sky.js'

export function createHeavens(cycle,{skies,night}){
  const rows={'':paletteRows(night)}
  for(const name in skies)rows[name]=paletteRows(skies[name])
  return (hour,utcMs)=>{
    const light=lighting(cycle,hour),day=light?.daylight||0
    const body=moonPosition(cycle.moon?cycle:{...cycle,moon:cycle},hour,utcMs,day)
    const glow=body?body.visibility*Math.pow(body.lit,.7):0
    const colors=light?mixRows(rows[light.from],rows[light.to],light.amount):rows[''].slice()
    // Without a moon the clouds keep only what the city and sky give them.
    const dull=.6*(1-day)*(1-glow)
    for(let n=0;n<colors.length;n+=9)for(let k=0;k<3;k++)
      colors[n+6+k]+=(colors[n+3+k]-colors[n+6+k])*dull
    // Low sun is amber, high sun nearly white.
    const warm=light?Math.max(0,Math.min(1,(light.y+60)/330)):1
    // How much direct sunlight there is, even with the disc out of frame.
    const up=light?Math.max(0,Math.min(1,(cycle.horizon+30-light.y)/110)):0
    const side=body && body.waxing!==!!cycle.moon.southern?1:-1
    return {
      light,rows:colors,
      sun:light?[light.x,light.y,light.sun,23]:[cycle.west,cycle.horizon,0,23],
      moon:body?[body.x,body.y,body.visibility,cycle.moon.radius]:[836,100,0,17],
      beam:up*up*(3-2*up)*day,
      phase:[body?.lit||0,side,day,0],
      sunTint:[1,.97-.19*warm,.88-.42*warm],glowTint:[.5,.65,1]
    }
  }
}
