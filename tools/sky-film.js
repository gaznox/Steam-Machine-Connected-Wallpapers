// Films the live scene and writes JPEG frames to stdout.
//   node tools/sky-film.js night|cycle START_ISO SECONDS FRAMES WIDTH
// START is local civil time and drives the weather, lights and moon. With as
// many seconds as the film lasts it runs at real speed, opening train
// included. Otherwise the sky is sped up while steam keeps its own pace.
import {once} from 'node:events'
import {openStage} from './live-stage.js'

const [scene,iso,...rest]=process.argv.slice(2),[seconds,frames,width]=rest.map(Number)
const start=+new Date(iso),real=seconds<=frames/24
const stage=await openStage({cycle:scene==='cycle',width})
try{
  for(let i=0;i<frames;i++){
    const utc=start+i/frames*seconds*1000,date=new Date(utc)
    const label=real?'':[date.getHours(),date.getMinutes()].map(v=>String(v).padStart(2,'0')).join(':')
    const bytes=await stage.shoot({utc,label,crop:process.env.CROP?.split(',').map(Number),time:+(process.env.FROM||0)+(real?i/frames*seconds:20+i/30)},'image/jpeg')
    if(!process.stdout.write(bytes))await once(process.stdout,'drain')
  }
}finally{await stage.close()}
