// Films the live scene and writes JPEG frames to stdout.
//   node tools/sky-film.js night|cycle|trail START_ISO SECONDS FRAMES WIDTH
// START is local civil time and drives the weather, lights and moon. With as
// many seconds as the film lasts it runs at real speed, opening train
// included. Otherwise the sky is sped up while steam keeps its own pace.
import {once} from 'node:events'
import {openStage} from './live-stage.js'
import {fade,Timeline} from '../engine/scene.js'
import {createWorld} from '../engine/world.js'
import {localHour} from '../engine/cycle.js'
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
// WATCH=7 leaves everything to the screensaver's own schedule, with that seed,
// while a few people come and go.
let seed=+process.env.WATCH
const chance=()=>(seed=seed*16807%2147483647)/2147483647
if(seed)for(let i=0;i<9;i++)chance()
const start=+new Date(iso),real=seconds<=frames/24
const stage=await openStage({[scene]:true,width})
const people=stage.pack.anchors.map(()=>1),seen=new Set()
for(const [id,,count] of moves)if(!seen.has(id)){seen.add(id);people[id]=count?0:1}
const world=createWorld(stage.pack),timeline=seed && new Timeline({...stage.pack,events:world.events},chance)
let visit=12
const levels=people.slice(),log=[]
try{
  for(let i=0;i<frames;i++){
    const utc=start+i/frames*seconds*1000,date=new Date(utc)
    const label=real?'':[date.getHours(),date.getMinutes()].map(v=>String(v).padStart(2,'0')).join(':')
    const now=real?i/frames*seconds:i/30
    const events=cues.flatMap(({kind,at,dice})=>{
      const p=(now-at)/(([name,nth])=>stage.pack.events.filter(e=>e.kind===name)[+nth||0])(kind.split('#')).duration
      return p>=0 && p<1?[[kind,p,dice]]:[]
    })
    if(seed){
      const local=localHour(date)
      for(const a of timeline.at(now,levels,e=>world.allows(e,utc,local))){
        events.push([a.event.kind+'#'+stage.pack.events.filter(e=>e.kind===a.event.kind).findIndex(e=>JSON.stringify(e)===JSON.stringify(a.event)),a.p,a.dice,a.event.panes?.indexOf(a.pane)])
        if(a.p*a.event.duration<1/30)log.push(now.toFixed(1)+' '+a.event.kind)
      }
      if(now>visit){
        const id=Math.floor(chance()*people.length)
        people[id]=people[id]?0:1
        log.push(now.toFixed(1)+' room '+id+(people[id]?' in':' out'))
        visit+=15+40*chance()
      }
    }
    for(const [id,at,count] of moves)if(now>=at)people[id]=count
    fade(levels,people,1/30)
    const bytes=await stage.shoot({utc,label,events,levels:stage.pack.screens?levels.map((l,id)=>shown(id,l)):levels,crop:process.env.CROP?process.env.CROP.split(',').map(Number):undefined,time:+(process.env.FROM||0)+(real?i/frames*seconds:20+i/30)},'image/jpeg')
    if(!process.stdout.write(bytes))await once(process.stdout,'drain')
  }
  if(log.length)console.error(log.join('\n'))
}finally{await stage.close()}
