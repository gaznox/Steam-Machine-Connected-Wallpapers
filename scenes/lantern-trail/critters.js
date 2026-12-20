// The small lives of the forest: fireflies that wander and light the ferns
// they pass, and moths around lit lanterns.
// Places are pure functions of time, so nothing jumps after a pause.
import {noise} from '../../engine/wind.js'
const {sin,cos,floor,max,min,abs,PI}=Math
const fract=n=>n-floor(n)
const smooth=u=>{const v=min(1,max(0,u));return v*v*(3-2*v)}

// Left, top, width and height of where each swarm keeps to, and how large
// things are at that distance.
export const haunts=[[245,327,114,155,.6],[714,560,237,115,1],[1060,323,445,146,.8],[292,529,156,102,.9],
  [780,350,223,100,.6],[558,690,160,116,1.1],[1340,180,265,176,.9],[205,680,211,116,1.25]]
export function firefly(i,t){
  const [l,top,w,h,size]=haunts[i%haunts.length]
  const x=l+w*fract(i*.618+.16),y=top+h*fract(i*.414+.4)
  // Long idle curves with a bob in them.
  return [x+size*(34*noise(800+i,t/7.5)+9*noise(900+i,t/2.2)),
    y+size*(19*noise(1000+i,t/6.1)+6*noise(1100+i,t/1.9)),size]
}

// The brightest few, for the shader. The last of them is always at nothing,
// so one taking another's place is never seen.
export function brightest(bugs,most){
  if(bugs.length<=most)return bugs
  const list=bugs.slice().sort((a,b)=>b[2]-a[2]),floor_=list[most][2]
  return list.slice(0,most).map(([x,y,v,size])=>[x,y,(v-floor_)/Math.max(1e-6,1-floor_),size])
}

// Up to three moths to a lantern, coming and going. Nobody home, no moths.
export function moths(lamps,levels,t,night,rain){
  const out=[]
  for(const [i,[x,y,w,h]] of lamps.entries()){
    if(w<15)continue
    const lit=smooth((levels[i*8]-.4)/.5)*night*(1-smooth(rain*3))
    if(!lit)continue
    for(let k=0;k<(w>60?3:2);k++){
      const id=1200+i*5+k,here=smooth((noise(id,t/37)-.05)/.3)*lit
      if(here<=0)continue
      const turn=t*(1.5+.5*fract(id*.618))*(k%2?1:-1)+2.4*noise(id+200,t/1.7)
      const wide=w*(.62+.30*noise(id+300,t/2.9)),tall=h*(.50+.34*noise(id+400,t/2.1))
      const px=x+wide*cos(turn),py=y-h*.08+tall*sin(turn*1.31+k)+w*.06*noise(id+500,t/.35)
      // Round the back it slips behind the lantern.
      const clear=max(smooth((abs(px-x)/w-.46)/.12),smooth((abs(py-y)/h-.52)/.12)),shown=here*max(clear,smooth((sin(turn)+.35)/.4))
      if(shown>.02)out.push({x:px,y:py,size:max(1,w/46),flap:abs(sin(t*(19+3*k)+id)),shown})
    }
  }
  return out
}
export function drawMoth(g,{x,y,size,flap,shown},night){
  g.globalAlpha=shown*.9
  g.fillStyle='rgb('+[236,206,158].map(v=>Math.round(v*(.8+.2*night))).join(',')+')'
  const s=max(1,Math.round(size)),wing=Math.round(s*(1+1.5*flap))
  g.fillRect(Math.round(x)-wing,Math.round(y)-(flap>.5?s:0),wing,s)
  g.fillRect(Math.round(x)+s,Math.round(y)-(flap>.5?s:0),wing,s)
  g.fillStyle='rgb(120,88,62)'
  g.fillRect(Math.round(x),Math.round(y)-s,s,2*s)
}
