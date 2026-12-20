// Films the live scene and writes JPEG frames to stdout.
//   node tools/sky-film.js night|cycle START_ISO SECONDS FRAMES WIDTH
// START is local civil time and drives the weather, lights and moon. With as
// many seconds as the film lasts it runs at real speed, opening train
// included. Otherwise the sky is sped up while steam keeps its own pace.
import {once} from 'node:events'
import {openStage} from './live-stage.js'
import {fade} from '../engine/scene.js'
import {shown} from '../engine/rooms.js'

const [scene,iso,...rest]=process.argv.slice(2),[seconds,frames,width]=rest.map(Number)
// EVENTS="passage@3:0.004 blink@9" starts events that many seconds in.
const cues=(process.env.EVENTS||'').split(' ').filter(Boolean).map(v=>{
  const [kind,rest]=v.split('@'),[at,dice]=rest.split(':').map(Number)
  return {kind,at,dice}
})
// ROOMS="5@2:1 9@4:0" sends people home or out that many seconds in. Every
// room named starts the other way round, and all others are home.
const moves=(process.env.ROOMS||'').split(' ').filter(Boolean).map(v=>v.split(/[@:]/).map(Number))
const start=+new Date(iso),real=seconds<=frames/24
const stage=await openStage({cycle:scene==='cycle',width})
const people=stage.pack.anchors.map(()=>1),seen=new Set()
for(const [id,,count] of moves)if(!seen.has(id)){seen.add(id);people[id]=count?0:1}
const levels=people.slice()
try{
  for(let i=0;i<frames;i++){
    const utc=start+i/frames*seconds*1000,date=new Date(utc)
    const label=real?'':[date.getHours(),date.getMinutes()].map(v=>String(v).padStart(2,'0')).join(':')
    const now=real?i/frames*seconds:i/30
    const events=cues.flatMap(({kind,at,dice})=>{
      const p=(now-at)/stage.pack.events.find(e=>e.kind===kind).duration
      return p>=0 && p<1?[[kind,p,dice]]:[]
    })
    for(const [id,at,count] of moves)if(now>=at)people[id]=count
    fade(levels,people,1/30)
    const bytes=await stage.shoot({utc,label,events,levels:levels.map((l,id)=>shown(id,l)),crop:process.env.CROP?.split(',').map(Number),time:+(process.env.FROM||0)+(real?i/frames*seconds:20+i/30)},'image/jpeg')
    if(!process.stdout.write(bytes))await once(process.stdout,'drain')
  }
}finally{await stage.close()}
