import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,rainAt,wetAt} from '../engine/world.js'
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
test('rain only falls from a storm and the ground remembers it',()=>{
  let rained=0,dry=0,soaked=0,last=wetAt(start/1000)
  for(let m=0;m<30*1440;m+=2){
    const t=start/1000+m*60,rain=rainAt(t),wet=wetAt(t)
    if(rain>.05){rained++;assert(weatherAt(t).storm>.5)}
    // Two minutes never change it much, so drying has no steps.
    assert(Math.abs(wet-last)<.45 && last-wet<.06)
    dry+=wet===0;soaked+=wet>.9;last=wet
  }
  const n=30*720
  assert(rained/n>.05 && rained/n<.25,'It rains '+rained/n)
  assert(dry/n>.3 && soaked/n>.04)
})
test('wetness does not depend on when the scene was opened',()=>{
  const t=start/1000+7*3600
  const fresh=wetAt(t+30)
  for(let k=0;k<400;k++)wetAt(t-4000+k*10)
  assert.equal(wetAt(t+30),fresh)
})
test('dew keeps night roofs damp and rain follows the wind',()=>{
  const world=createWorld(night)
  for(let h=0;h<200;h+=.5){
    const s=world.at(undefined,start+h*3600e3,h*40)
    assert(s.air.wet>=.5)
    assert(s.slant.every(v=>Math.abs(v)<.4))
  }
  assert(world.events.every(e=>e.kind!=='shower') && shower)
})
test('an event that is not ready is put off, not lost',()=>{
  const timeline=new Timeline({events:[{kind:'shower',start:[1,1],repeat:[50,50],duration:5}]},()=>0)
  assert.equal(timeline.at(2,[],()=>false).length,0)
  assert.equal(timeline.at(20,[],()=>true).length,0)
  assert.equal(timeline.at(33,[],()=>true).length,1)
})
