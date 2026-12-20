// What the wind does to branches and ferns. They take a moment to follow
// it, swing a little past, and settle. Read from the shared wind at a grid
// of places, so a gust crosses the forest instead of shaking all of it.
import {noise} from '../../engine/wind.js'
const {sin,exp,PI,max,min,tanh}=Math
export const COLUMNS=6,ROWS=[6,12,25]
const smooth=u=>{const v=min(1,max(0,u));return v*v*(3-2*v)}

// Near plants are small and quick, far boughs slow.
const STEP=.16
const springs=ROWS.map((_,n)=>{
  const rate=[.46,.36,.27][n],ring=[.8,1.05,1.4][n]
  const w=Array.from({length:22},(_,k)=>exp(-k*STEP/ring)*sin(2*PI*rate*(k+.5)*STEP))
  const sum=w.reduce((a,b)=>a+b)
  return w.map(v=>v/sum)
})
export function createBreeze(wind){
  const places=ROWS.flatMap((distance,row)=>Array.from({length:COLUMNS},(_,i)=>({row,feel:wind({distance,x:1672*i/(COLUMNS-1)}),id:700+row*COLUMNS+i})))
  const out=new Float32Array(3*places.length)
  // For each place: how far it leans, how hard it shakes, how it bobs.
  return time=>{
    const open=smooth(time/6)
    places.forEach(({row,feel,id},n)=>{
      let push=0
      springs[row].forEach((w,k)=>{const b=feel(max(0,time-(k+.5)*STEP));push+=w*b.across*(.55+.45*b.strength)})
      const now=feel(time).strength
      out[3*n]=1.5*tanh((push-.45)/1.5)*open
      out[3*n+1]=min(2,now*now)*open
      out[3*n+2]=(.65*noise(id,time/2.3)+.35*noise(id+40,time/1.1))*now*open
    })
    return out
  }
}
// How far the wind has carried something light, let go at one time and seen
// at another, in metres.
export function carried(feel,from,to){
  const steps=Math.ceil((to-from)/.25)
  let x=0
  for(let i=0;i<steps;i++){
    const a=from+i*.25,b=min(to,a+.25)
    x+=feel((a+b)/2).across*(b-a)
  }
  return x
}
