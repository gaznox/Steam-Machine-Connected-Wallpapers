// Time-lapse of the live sky, written to stdout as JPEG frames.
//   node tools/sky-film.js START_ISO HOURS FRAMES WIDTH [STRIDE]
// START is local civil time. The same instant drives the weather, the lights
// and the moon, exactly as the running scene would.
import {once} from 'node:events'
import {localHour} from '../engine/cycle.js'
import {climate} from '../engine/climate.js'
import {createHeavens} from '../engine/heavens.js'
import {pack} from '../scenes/last-train-cycle/pack.js'
import * as palette from '../scenes/last-train-cycle/palette.js'
import {openStudio} from './sky-studio.js'

const [iso,hours,frames,width,stride=1]=process.argv.slice(2).map((v,i)=>i?+v:v)
const start=+new Date(iso),heavens=createHeavens(pack.cycle,palette)
const studio=await openStudio({width,height:width*9/16,train:false})
try{
  for(let i=0;i<frames;i+=stride){
    const ms=start+i/frames*hours*3600000,date=new Date(ms)
    const label=String(date.getHours()).padStart(2,'0')+':'+String(date.getMinutes()).padStart(2,'0')
    const bytes=await studio.shoot({...heavens(localHour(date),ms),climate:climate(ms/1000)},'image/jpeg',label)
    if(!process.stdout.write(bytes))await once(process.stdout,'drain')
  }
}finally{await studio.close()}
