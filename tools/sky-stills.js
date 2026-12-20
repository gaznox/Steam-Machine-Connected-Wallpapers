// Render the weather and time-of-day study in a real browser.
//   node tools/sky-stills.js [weather,...] [time,...]
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {mkdir,writeFile} from 'node:fs/promises'
import {skies as weathers,steady} from '../engine/climate.js'
import {createHeavens} from '../engine/heavens.js'
import {pack} from '../scenes/last-train-cycle/pack.js'
import * as palette from '../scenes/last-train-cycle/palette.js'
import {openStudio} from './sky-studio.js'

const out='review/sky',times={dawn:6.95,day:10.2,dusk:17.95,night:22}
const [only,when]=process.argv.slice(2).map(a=>a.split(','))
await mkdir(out,{recursive:true})
const heavens=createHeavens(pack.cycle,palette)
// An evening with a nearly full moon.
const utc=Date.UTC(2026,11,24,6)
const studio=await openStudio()
try{
  const names=Object.keys(weathers).filter(n=>!only || only.includes(n))
  const hours=Object.keys(times).filter(n=>!when || when.includes(n))
  const w=960,h=540,sheet=createCanvas(w*hours.length,h*names.length),g=sheet.getContext('2d')
  g.imageSmoothingQuality='high'
  for(const [row,name] of names.entries())for(const [col,time] of hours.entries()){
    const seed=1+Object.keys(weathers).indexOf(name)*2+Object.keys(times).indexOf(time)*.6
    const bytes=await studio.shoot({...heavens(times[time],utc),climate:steady(weathers[name],seed)})
    await writeFile(out+'/'+name+'-'+time+'.png',bytes)
    g.drawImage(await loadImage(bytes),col*w,row*h,w,h)
    sheet.data()
  }
  await writeFile(out+'/sheet.png',await sheet.encode('png'))
}finally{await studio.close()}
