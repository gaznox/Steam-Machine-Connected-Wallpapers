import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld} from '../engine/world.js'
import {Timeline} from '../engine/scene.js'
import {weatherAt} from '../engine/climate.js'
import {pack as night} from '../scenes/last-train/pack.js'
import {pack as cycle} from '../scenes/last-train-cycle/pack.js'

const start=Date.UTC(2026,11,20)
const shower=night.events.find(e=>e.kind==='shower')

test('the same moment always gives the same world',()=>{
  const a=createWorld(cycle),b=createWorld(cycle)
  b.at(3,start-5e6)
  assert.deepEqual(a.at(14.2,start),b.at(14.2,start))
})
test('the night scene keeps its moon in place and no sun',()=>{
  const world=createWorld(night)
  for(const hours of [0,7,16]){
    const now=world.at(undefined,start+hours*3600e3)
    assert.deepEqual(now.moon.slice(0,2),[1356,140])
    assert.equal(now.beam,0)
    assert.equal(now.light,null)
  }
})
test('direct sunlight rises and sets without a jump',()=>{
  const world=createWorld(cycle)
  let last=world.at(0,start).beam,most=0
  for(let h=0;h<=24;h+=1/60){
    const {beam}=world.at(h%24,start)
    assert(beam>=0 && beam<=1 && Math.abs(beam-last)<.05)
    most=Math.max(most,beam)
    last=beam
  }
  assert.equal(world.at(12,start).beam,1)
  assert.equal(world.at(23,start).beam,0)
})
test('rain waits for a storm that will outlast it',()=>{
  const world=createWorld(night)
  let wet=0
  for(let t=0;t<30*86400;t+=600){
    const utc=start+t*1000
    if(!world.allows(shower,utc))continue
    wet++
    for(const u of [0,.5,1])assert(weatherAt(utc/1000+u*shower.duration).storm>.4)
  }
  assert(wet>100,'It should still rain sometimes')
  assert(world.allows({kind:'meteor'},start))
})
test('an event that is not ready is put off, not lost',()=>{
  const timeline=new Timeline({events:[{kind:'shower',start:[1,1],repeat:[50,50],duration:5}]},()=>0)
  assert.equal(timeline.at(2,[],()=>false).length,0)
  assert.equal(timeline.at(20,[],()=>true).length,0)
  assert.equal(timeline.at(33,[],()=>true).length,1)
})
