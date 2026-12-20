// One set of conditions for everything in the scene. Effects read the wind,
// weather and light from here, and none of them make up their own.
import {climate,weatherAt} from './climate.js'
import {createHeavens} from './heavens.js'
import {paletteRows} from './sky.js'
import {createWind} from './wind.js'

// A scene that never leaves the night keeps its moon where it was painted.
function nightly({palette,moon}){
  const still={
    light:null,sun:[moon[0],478,0,23],moon,beam:0,phase:[1,1,0,0],
    sunTint:[1,.9,.7],glowTint:[.5,.65,1]
  }
  const rows=paletteRows(palette.night)
  return ()=>({...still,rows})
}

export function createWorld(pack){
  const heavens=pack.sky && (pack.cycle?createHeavens(pack.cycle,pack.sky.palette):nightly(pack.sky))
  return {
    wind:createWind(pack.wind),
    // Everything overhead at one instant. Weather follows world time, so all
    // viewers see the same clouds. Hour is the local clock of this viewer.
    at(hour,utcMs){
      return {...heavens(hour,utcMs),climate:climate(utcMs/1000)}
    },
    // Rain needs a storm overhead for as long as it plans to fall.
    allows(event,utcMs){
      if(event.kind!=='shower')return true
      const t=utcMs/1000
      return [0,.5,1].every(u=>weatherAt(t+u*event.duration).storm>.4)
    }
  }
}
