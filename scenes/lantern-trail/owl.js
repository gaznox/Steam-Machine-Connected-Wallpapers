// The owl on the bough. By day it sleeps and now and then peers out of one
// eye. From dusk it is awake: it turns its head in quick steps and holds it
// there, tilts it to judge a distance, blinks, ruffles and watches leaves
// fall. Every pose is a pure function of time.
import {noise} from '../../engine/wind.js'
import {chance,hold} from '../../engine/cat.js'
const {sin,PI,max,min,floor}=Math
const smooth=u=>{const v=min(1,max(0,u));return v*v*(3-2*v)}
const roll=(seed,n)=>.5+.5*noise(seed,n)

// Where it looks, held for a few seconds, then a turn of a third of a second.
function looking(seed,time){
  const slot=6.5,n=floor(time/slot),start=3.2*roll(seed,n)
  const at=k=>{
    const a=2*roll(seed+1,k)-1
    return [a*1.5,(2*roll(seed+2,k)-1)*.8,(2*roll(seed+3,k)-1)*(roll(seed+4,k)>.56?1.4:.35)]
  }
  const f=smooth((time-n*slot-start)/.38),a=at(n-1),b=at(n)
  return a.map((v,i)=>max(-1,min(1,v+(b[i]-v)*f)))
}
// Between several leaves it looks from one to the next without a jump, each
// weighed by how near it is. Leaves are given as {x, y, near}.
export function attention(leaves){
  let sum=0,x=0,y=0,none=1
  for(const l of leaves){
    const w=l.near**3
    sum+=w;x+=w*l.x;y+=w*l.y;none*=1-l.near
  }
  return sum>1e-9?{x:x/sum,y:y/sum,near:1-none}:null
}
// Leaf is the place of one falling near it, and how closely it is followed.
export function owl(seed,time,{night=0,rain=0,leaf=null}={}){
  const settle=smooth((time-3)/4),awake=smooth((night-.25)/.5)
  let [yaw,pitch,tilt]=looking(seed,time).map(v=>v*awake)
  const wide=smooth(1.7*awake)
  let eyes=[wide,wide]
  // Asleep, the head sinks and rises a little as it dozes.
  const doze=1-awake
  pitch+=doze*(.22+.18*noise(seed+5,time/13))
  tilt+=doze*.25*noise(seed+6,time/29)
  const peek=chance(seed+7,time,71,.6,3,6)
  if(peek){
    const k=.55*hold(peek,.7)*doze,side=peek.dice<.5?0:1
    eyes[side]=max(eyes[side],k)
    if(peek.dice%.2<.08)eyes[1-side]=max(eyes[1-side],k)
  }
  if(leaf){
    // Eyes to the leaf, from the middle of its face.
    const k=leaf.near*(.25+.75*awake),dx=(leaf.x-296)/150,dy=(leaf.y-158)/150,far=max(1,Math.hypot(dx,dy))
    yaw+=(dx/far-yaw)*k
    pitch+=(dy/far-pitch)*k
    tilt+=(.35*dx/far-tilt)*k
    eyes=eyes.map(v=>max(v,.75*leaf.near))
  }
  // Blinks, some of them slow.
  const blink=chance(seed+8,time,5.5,.8,.18,.5)
  if(blink){const shut=1-sin(PI*blink.u)**.6;eyes=eyes.map(v=>v*shut)}
  eyes=eyes.map(v=>v*(1-.45*rain))
  // Now and then it puffs up, shakes and settles, more often in the rain.
  const ruffle=chance(seed+9,time,47,.45+.5*rain,2.2,3.4)
  let puff=.55*rain,shake=0
  if(ruffle){
    const k=hold(ruffle,.6)
    puff+=k*(1-.4*rain)
    shake=sin(2*PI*5.5*ruffle.t)*smooth((ruffle.u-.3)/.12)*smooth((.78-ruffle.u)/.2)
    eyes=eyes.map(v=>v*(1-.8*k))
  }
  const breath=sin(2*PI*(.24-.05*doze)*time+.8*noise(seed+10,time/17))
  const lean=.5*noise(seed+11,time/9)*awake
  return {turn:[yaw*settle,pitch*settle,tilt*settle,shake*settle],body:[breath*settle,puff*settle,lean*settle,0],eyes:eyes.map(v=>v*settle)}
}
