// One set of conditions for everything in the scene. Effects read the wind,
// weather and light from here, and none of them make up their own.
import {climate,weatherAt} from './climate.js'
import {createHeavens} from './heavens.js'
import {paletteRows} from './sky.js'
import {createWind,noise} from './wind.js'
const smooth=u=>{const v=Math.min(1,Math.max(0,u));return v*v*(3-2*v)}

// A scene that never leaves the night keeps its moon where it was painted.
function nightly({palette,moon}){
  const still={
    light:null,sun:[moon[0],478,0,23],moon,beam:0,phase:[1,1,0,0],
    sunTint:[1,.9,.7],glowTint:[.5,.65,1]
  }
  const rows=paletteRows(palette.night)
  return ()=>({...still,rows})
}

// A scene that hides the sky only needs to know how light it is outside.
function outdoors(hour){
  const day=smooth((hour-5)/2)*smooth((20-hour)/2),dawn=smooth((hour-5)/1.2)*smooth((9-hour)/2)
  return {phase:[1,1,day,0],light:{from:'dawn',to:'',amount:1-dawn}}
}
// How freely the sun or moon shines at this moment, as clouds cross it.
export function openAt(t){
  const {cover,storm}=weatherAt(t)
  return (1-smooth((cover-.22)*1.5+.42*noise(601,t/48)+.2*noise(602,t/17)))*(1-.8*storm)
}

// Rain falls from the darkest cloud, in waves, for as long as it is overhead.
export function rainAt(t){
  return smooth((weatherAt(t).storm-.5)/.38)*(.72+.28*noise(521,t/210))
}
// How wet the ground is, from 0 to 1. Found by going back over the weather
// of the last two hours, so it is right however the scene was started.
// Soaking takes minutes. Drying takes a little over an hour.
const STEP=60,BACK=120,memory=new Map()
function soaked(n){
  if(memory.has(n))return memory.get(n)
  let wet=0
  for(let i=n-BACK;i<n;i++){
    const rain=rainAt(i*STEP)
    wet=Math.min(1,Math.max(0,wet+rain*(1-wet)*STEP/260-(1-rain)*STEP/4300))
  }
  if(memory.size>8)memory.delete(memory.keys().next().value)
  memory.set(n,wet)
  return wet
}
export function wetAt(t){
  const n=Math.floor(t/STEP),f=t/STEP-n
  return soaked(n)*(1-f)+soaked(n+1)*f
}

// Mist lies between the buildings, thicker at dawn and while wet ground
// gives its water back after rain.
function mistAt(light,soak,rain){
  const dawn=light?(light.from==='dawn')*(1-light.amount)+(light.to==='dawn')*light.amount:0
  return .34+.46*dawn+.42*smooth((soak-.25)/.5)*(1-rain)
}

export function createWorld(pack){
  const heavens=pack.sky && (!pack.sky.palette?outdoors:pack.cycle?createHeavens(pack.cycle,pack.sky.palette):nightly(pack.sky))
  const wind=createWind(pack.wind),{effects={}}=pack.sky||{}
  // The wind at three distances, for rain far off, midway and close by.
  const depths=[60,25,9].map(distance=>wind({distance}))
  return {
    wind,
    // Events the live view handles itself, from the weather.
    events:pack.events.filter(e=>e.kind!=='shower' && !(effects.rain && e.kind==='rain')),
    // Everything overhead at one instant. Weather follows world time, so all
    // viewers see the same clouds. Hour is the local clock of this viewer.
    // Time is seconds since the scene opened, which the wind runs on.
    at(hour,utcMs,time=0){
      const t=utcMs/1000,sky=heavens(hour,utcMs),above=climate(t),day=sky.phase[2]
      const rain=effects.rain?rainAt(t):0,soak=effects.drying?wetAt(t):1
      return {...sky,climate:above,time,
        // A drop takes a moment to take up the wind it falls through.
        slant:depths.map(air=>.115*[.2,.7,1.2,1.7].reduce((s,ago)=>s+air(Math.max(0,time-ago)).across/4,0)),
        // Night air leaves dew, so roofs only dry right through by day.
        air:{rain,open:openAt(t),wet:Math.max(soak,.5*(1-day)),drip:Math.max(rain,smooth((soak-.5)/.45)),
          murk:Math.min(1,.6*above.haze+.5*rain),
          mist:effects.mist?mistAt(sky.light,soak,rain):0}}
    },
    // Aircraft and birds keep clear of storms, and birds only cross at first
    // and last light.
    allows({kind},utcMs,hour){
      if(kind==='deer')return weatherAt(utcMs/1000).storm<.45
      if(kind==='rain')return weatherAt(utcMs/1000).storm>.5
      if(kind!=='aircraft' && kind!=='birds')return true
      if(weatherAt(utcMs/1000).storm>=.4)return false
      if(kind==='aircraft')return true
      const {light}=heavens(hour,utcMs),part=n=>(light.from===n)*(1-light.amount)+(light.to===n)*light.amount
      return !!light && part('dawn')+part('dusk')>.35
    }
  }
}
