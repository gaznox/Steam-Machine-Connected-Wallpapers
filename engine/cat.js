// The cat on the parapet. Mostly it sits. Now and then a tail flick, an ear
// turn, a glance, a wash or a stretch, each on its own irregular schedule.
// It watches trains go by and hunches in the rain. Every pose is a pure
// function of time, so nothing jumps after a pause.
import {noise} from './wind.js'
const {sin,PI,max,min,floor,abs,atan2}=Math
const smooth=u=>{const v=min(1,max(0,u));return v*v*(3-2*v)}
const roll=(seed,n)=>.5+.5*noise(seed,n)

// How each movement shifts a point of the drawing, in drawing units, for a
// pose value of 1. Places are measured from the painted cat.
export const moves={
  // Root by the hip, free at the tip.
  tail:(x,y)=>[9*smooth((613-y)/24)*smooth((x-1339)/5),0],
  curl:(x,y)=>{
    const w=smooth((603-y)/7)*smooth((x-1341)/3)
    return [(601-y)*w*.36,(x-1349)*w*.36]
  },
  // Turns about the top of the spine. Positive lifts the chin.
  nod:(x,y)=>{const w=head(x,y);return [(590-y)*w,(x-1311)*w]},
  reach:(x,y)=>[-head(x,y),0],
  duck:(x,y)=>[0,head(x,y)],
  near:(x,y)=>[smooth((571-y)/6)*smooth((1307-x)/3),0],
  far:(x,y)=>[smooth((571-y)/6)*smooth((x-1306)/3)*smooth((1322-x)/4),0],
  flat:(x,y)=>[0,smooth((572-y)/7)*smooth((1322-x)/4)],
  breath:(x,y)=>[(x-1320)/18*smooth((y-588)/10)*smooth((619-y)/8)*smooth((1343-x)/4),0],
  // Squash toward the feet. Negative sits up taller.
  hunch:(x,y)=>[0,smooth((620-y)/48)*smooth((1345-x)/6)]
}
const head=(x,y)=>smooth((595-y)/11)*smooth((1325-x)/7)
export const names=Object.keys(moves)
// Right of this line is tail, left is body. Neither borrows from the other.
export const split=1339.5
export const eye=[1302,579]

// One chance per slot of time, starting somewhere inside it. Returns how far
// along the action is, or null, and the dice it was given.
export function chance(seed,time,slot,odds,least,most){
  const n=floor(time/slot),dice=roll(seed,n)
  // Rolls bunch around the middle, so even them out.
  const even=abs(dice*57.31%1)
  if(even>=odds)return null
  const length=least+(most-least)*(dice*91.7%1),start=(dice*33.9%1)*(slot-length)
  const t=time-n*slot-start
  return t>0 && t<length?{t,length,dice:dice*17.3%1,u:t/length}:null
}
export const hold=(a,ease)=>smooth(a.t/ease)*smooth((a.length-a.t)/ease)

// Train is where the middle of a passing one is, or null, and watch how
// closely it is being followed, 0 to 1.
export function pose(seed,time,{train=null,watch=0,rain=0}={}){
  const p=Object.fromEntries(names.map(n=>[n,0])),calm=1-.8*rain
  const flick=chance(seed+1,time,8,.5,.9,1.7)
  if(flick){
    const side=flick.dice<.3?-.45:.5+.5*flick.dice
    p.tail+=side*sin(PI*smooth(flick.u*1.1))*calm
    p.curl+=side*.9*sin(PI*smooth(flick.u*1.25-.2))*calm
  }
  // Some stretches of slow swishing.
  const mood=smooth((noise(seed+2,time/31)-.25)/.3)*calm
  p.tail+=.3*mood*noise(seed+3,time/1.9)
  p.curl+=.5*mood*noise(seed+4,time/1.3)
  const turn=chance(seed+5,time,9,.5,.35,.7)
  if(turn)p[turn.dice<.5?'near':'far']+=(turn.dice%.5<.25?2:-1.5)*abs(sin(PI*turn.u*(turn.dice%.2<.1?2:1)))

  const wash=chance(seed+6,time,83,.4,7,12),busy=wash?hold(wash,1):0
  const washing=busy*(1-watch)*(1-rain)
  const glance=chance(seed+7,time,23,.6,4,11)
  if(glance){
    const k=hold(glance,.45)*(1-busy)*(1-watch)*calm,up=glance.dice>.55
    p.nod+=k*(up?.1+.12*glance.dice:-.07-.16*glance.dice)
    p.reach+=k*(up?-.8:.9)
  }
  if(wash){
    // Short strokes of the tongue, in bursts.
    const burst=smooth((sin(wash.t*1.7)+.45)/.5)
    p.nod-=washing*(.3+.05*burst*sin(2*PI*1.9*wash.t))
    p.duck+=washing*(2.4+.5*burst*sin(2*PI*1.9*wash.t))
    p.reach-=washing*1.4
  }
  const stretch=chance(seed+8,time,211,.45,4.5,6.5)
  if(stretch){
    const k=hold(stretch,1.5)*(1-busy)*(1-watch)*(1-rain)
    p.hunch-=2.4*k;p.nod+=.17*k;p.tail+=.35*k;p.reach+=k
  }
  if(train!==null){
    // The line of sight drops as the train comes closer below.
    const down=atan2(120,max(40,1300-train))
    p.nod-=watch*(.03+.2*down)
    p.reach+=watch*1.5
    p.near-=watch*.8
  }
  p.hunch+=3.6*rain
  p.duck+=1.3*rain
  p.flat+=1.7*rain
  p.nod-=.06*rain
  p.breath=.38*sin(2*PI*.27*time+noise(seed+9,time/19))
  p.nod=max(-.37,min(.2,p.nod))
  // Open on the painting, then come to life.
  const awake=smooth((time-5)/4)
  return names.map(n=>p[n]*awake)
}
export function shift(values,x,y){
  let dx=0,dy=0
  names.forEach((n,i)=>{const [a,b]=moves[n](x,y);dx+=a*values[i];dy+=b*values[i]})
  return [dx,dy]
}
