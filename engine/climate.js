// Weather as something that travels, not something that fades.
//
// A long ribbon of weather lies along the wind and blows across the city.
// What is overhead now was on the horizon earlier, so a storm is seen coming
// and clear air follows it in. Clouds ride the same wind, which keeps every
// bank inside the weather that made it. All of it is a pure function of the
// time, so every viewer shares one sky and no frame depends on the last.
import {noise} from './wind.js'
const {min,max,hypot}=Math
const smooth=u=>{const v=min(1,max(0,u));return v*v*(3-2*v)}

//   cover    how much of the low sky holds cloud
//   density  how quickly a cloud swallows light, per kilometre
//   height   depth of the low layer in kilometres
//   ragged   how far wind frays the edges
//   storm    darkness of the undersides
//   haze     murk gathering at the horizon
//   veil     thin ice cloud, the source of halos
//   ripples  small mid-level clouds
const keys=['cover','density','height','ragged','storm','haze','veil','ripples']
export const skies={
  clear:    {cover:.14,density:15,height:.5,ragged:.55,veil:.12,ripples:0,haze:.12,storm:0},
  scattered:{cover:.48,density:17,height:.85,ragged:.5,veil:.22,ripples:.1,haze:.15,storm:0},
  veiled:   {cover:.2,density:13,height:.5,ragged:.55,veil:.8,ripples:.62,haze:.25,storm:0},
  broken:   {cover:.62,density:19,height:1.1,ragged:.46,veil:.3,ripples:.3,haze:.3,storm:.18},
  storm:    {cover:.9,density:22,height:1.5,ragged:.4,veil:.5,ripples:.5,haze:.75,storm:.9}
}
const stages=[[0,skies.clear],[.38,skies.scattered],[.7,skies.broken],[1,skies.storm]]

// Kilometres and seconds. Low cloud crosses at about 25 km/h, drifting right
// and a little toward the viewer. High ice moves faster on its own heading.
const WIND=[.0064,-.0029],SPEED=hypot(...WIND),DIR=WIND.map(v=>v/SPEED)
export const SPAN=64,CELLS=128

function unrest(t){
  return min(1,max(0,.47+.6*noise(501,t/5600)+.33*noise(502,t/2300)+.1*noise(503,t/900)))
}
// The ribbon itself, read at any moment of its passage.
export function weatherAt(t){
  const a=unrest(t)
  let i=1
  while(i<stages.length-1 && stages[i][0]<a)i++
  const [p,from]=stages[i-1],[q,to]=stages[i],u=(a-p)/(q-p)
  const out={}
  for(const k of keys)out[k]=from[k]+(to[k]-from[k])*u
  // Ice cloud usually runs ahead of a front, so it reads the near future.
  out.veil=min(.95,max(.04,.3+.42*noise(504,t/7100)+.2*noise(505,t/2900)+.32*smooth((unrest(t+2400)-.45)/.5)))
  out.ripples=min(.8,max(0,.18+.5*noise(506,t/5200)+.22*noise(507,t/2100)))
  return out
}

function pack(read){
  const rows=new Float32Array(8*CELLS)
  for(let i=0;i<CELLS;i++){
    const w=read(((i+.5)/CELLS*2-1)*SPAN)
    for(let k=0;k<4;k++){
      rows[4*i+k]=w[keys[k]]
      rows[4*(CELLS+i)+k]=w[keys[k+4]]
    }
  }
  return rows
}
// What the city itself feels: the sky overhead and a little to each side.
function local(rows){
  let storm=0,haze=0,n=0
  for(let i=0;i<CELLS;i++){
    const s=((i+.5)/CELLS*2-1)*SPAN,w=Math.exp(-(((s+2)/9)**2))
    storm+=w*rows[4*(CELLS+i)];haze+=w*rows[4*(CELLS+i)+1];n+=w
  }
  return {storm:storm/n,haze:haze/n}
}

export function climate(seconds){
  // Gentle surges and slants, written as distance so the path never jumps.
  const t=seconds
  const push=1.6*noise(511,t/2300)+.5*noise(512,t/800)
  const slant=1.3*noise(513,t/2900)
  const along=SPEED*t+push
  const low=[DIR[0]*along-DIR[1]*slant,DIR[1]*along+DIR[0]*slant]
  const rows=pack(s=>weatherAt((along-s)/SPEED))
  return {
    rows,dir:DIR,low,
    // Warm air climbs through a cloud in about half an hour, so lobes swell
    // up and new ones follow from below.
    rise:t*.00052,age:t/2400,
    high:[.0021*t+.22*noise(514,t/3100),-.0006*t],
    middle:[.0024*t+.2*noise(515,t/2700),-.0011*t],
    ...local(rows)
  }
}
// One unchanging sky, for stills.
export function steady(weather,seed=1){
  const rows=pack(()=>weather)
  return {rows,dir:DIR,low:[-seed*3.7,-seed*1.9],rise:-seed*.13,age:seed*.13,
    high:[-seed*1.3,-seed*.4],middle:[-seed*1.1,-seed*.6],...local(rows)}
}
