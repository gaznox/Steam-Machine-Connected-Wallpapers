import test from 'node:test'
import assert from 'node:assert/strict'
import {car,flock,traffic} from '../engine/street.js'
import {createWorld} from '../engine/world.js'
import {Timeline} from '../engine/scene.js'
import {weatherAt} from '../engine/climate.js'
import {pack} from '../scenes/last-train-cycle/pack.js'

test('cars are most common in the evening and absent at the start',()=>{
  const seen=hour=>{let n=0;for(let seed=1;seed<60;seed++)for(let t=40;t<900;t+=1)if(car(seed,t,hour))n++;return n}
  assert(seen(19)>2*seen(3) && seen(3)>0 && traffic(19)<.6)
  for(let seed=1;seed<60;seed++)for(let t=0;t<30;t++)assert.equal(car(seed,t,19),null)
})
test('birds cross from edge to edge without a jump',()=>{
  for(let d=0;d<1;d+=.05){
    let last=flock(d,0,44)
    const across=b=>b.every(([x])=>x<415 || x>1672)
    assert(across(last),'visible at the start')
    for(let i=1;i<=1320;i++){
      const now=flock(d,i/1320,44)
      now.forEach(([x,y],k)=>assert(Math.hypot(x-last[k][0],y-last[k][1])<2.2))
      last=now
    }
  }
})
test('birds keep to twilight and nothing flies into a storm',()=>{
  const world=createWorld(pack),start=Date.UTC(2026,11,20),birds=pack.events.find(e=>e.kind==='birds'),plane=pack.events.find(e=>e.kind==='aircraft')
  let some=0
  for(let h=0;h<240;h+=.25){
    const utc=start+h*3600e3,hour=h%24
    if(world.allows(birds,utc,hour)){some++;assert(hour>5 && hour<8.8 || hour>16 && hour<20)}
    if(world.allows(plane,utc,hour))assert(weatherAt(utc/1000).storm<.4)
  }
  assert(some>10)
})
test('birds never share the sky with a train, aircraft or meteor',()=>{
  const world=createWorld(pack)
  for(let seed=1;seed<6;seed++){
    let n=seed*7919
    const rng=()=>(n=(n*16807)%2147483647)/2147483647
    const timeline=new Timeline({...pack,events:world.events},rng),levels=pack.anchors.map(()=>1)
    let flew=0
    for(let t=0;t<7200;t+=1){
      const now=timeline.at(t,levels,()=>true).map(a=>a.event.kind)
      if(!now.includes('birds'))continue
      flew++
      assert(t>=40)
      assert(!now.some(k=>['passage','aircraft','meteor'].includes(k)),now.join())
    }
    assert(flew>0)
  }
})
