import test from 'node:test'
import assert from 'node:assert/strict'
import {bend} from '../engine/sway.js'
import {createWind} from '../engine/wind.js'
import {pack} from '../scenes/last-train/pack.js'

// The cat moves by its own will.
const plants=pack.plants.filter(p=>!p.cat)
const airs=plants.map(p=>createWind(pack.wind)({x:p.root[0],distance:p.distance}))
test('plants open exactly as they were painted',()=>{
  plants.forEach((p,n)=>assert(bend(airs[n],p,0).every(v=>Math.abs(v)<1e-9)))
})
test('a plant moves a few units at most, and never snaps',()=>{
  plants.forEach((p,n)=>{
    let last=bend(airs[n],p,0)
    for(let t=1/15;t<3600;t+=1/15){
      const now=bend(airs[n],p,t),turn=now.reduce((a,v)=>a+Math.abs(v),0)
      assert(turn*p.height<(p.sky?3:6),'too far at '+t)
      assert(now.reduce((a,v,i)=>a+Math.abs(v-last[i]),0)*p.height<1.4,'snapped at '+t)
      last=now
    }
  })
})
test('a plant leans the way the wind blows',()=>{
  const p=plants[0]
  let agree=0,total=0
  for(let t=60;t<3600;t+=1){
    const {across}=airs[0](t-.5)
    if(Math.abs(across-1)<.4)continue
    total++
    if(Math.sign(across-1)===Math.sign(bend(airs[0],p,t)[0]))agree++
  }
  assert(agree/total>.97,agree+' of '+total)
})
