import test from 'node:test'
import assert from 'node:assert/strict'
import {signals,blink} from '../scenes/lantern-trail/presence.js'
import {Room} from '../server/room.js'
test('100 independent trail signals share arrivals with the city',()=>{
  assert.equal(new Set(signals.map(s=>s.kind+s.index)).size,100)
  assert.equal(signals.filter(s=>s.kind==='lantern').length,12)
  const room=new Room()
  const people=signals.map((_,i)=>room.enter(crypto.randomUUID(),i%2?32:100,()=>{},0))
  assert(room.tiers.get(100).every(v=>v===1))
  people[99].leave()
  assert.equal(room.tiers.get(100)[99],0)
  assert.equal(room.tiers.get(32).reduce((a,b)=>a+b),99)
  for(let i=0;i<88;i++){
    const pulses=Array.from({length:200},(_,j)=>blink(i,j/20))
    assert(Math.max(...pulses)>.95 && Math.min(...pulses)===0)
  }
})

import {leafEvents} from '../scenes/lantern-trail/leaves.js'
import {shafts} from '../scenes/lantern-trail/beams.js'
import {Timeline} from '../engine/scene.js'

test('maple leaves have separate release clocks and span multiple depths',()=>{
  let seed=28
  const events=new Timeline({events:leafEvents},()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296))
  assert.equal(new Set(events.cues.map(c=>c.next)).size,leafEvents.length)
  assert.equal(new Set(leafEvents.map(e=>e.duration)).size,leafEvents.length)
  assert(leafEvents.some(e=>e.size<=8 && e.floor<430))
  assert(leafEvents.some(e=>e.size>=22 && e.floor>800))
  const seen=new Set()
  for(let i=0;i<300;i++)for(const a of events.at(i/10,[]))seen.add(a.event)
  assert.equal(seen.size,leafEvents.length)
})

test('sun shafts reverse with moonrise and respect phase and rain',()=>{
  const full=Date.UTC(2026,11,24,1,28)
  const at=(h,d=0)=>shafts(h,full,d,0)
  assert(at(19,.5)[0].slope<at(16,1)[0].slope)
  assert(at(21)[1].slope<at(1)[1].slope)
  assert(at(21)[1].power>.5)
  assert.equal(at(15,1)[1].power,0)
  assert.equal(at(8)[1].power,0)
  assert.equal(shafts(0,Date.UTC(2026,11,9,0,52),0,0)[1].power,0)
  assert(shafts(19,full,.5,1).every(s=>s.power===0))
  assert(Math.abs(at(23.99999)[1].slope-at(0)[1].slope)<.001)
})

import {transmission,createBeams} from '../scenes/lantern-trail/beams.js'
import {createCanvas} from '@napi-rs/canvas'
test('a canopy opening can close and reopen independently of nearby openings',()=>{
  const at=(h,x)=>transmission(shafts(h,0,1,0)[0],x)
  assert(at(15,1010)>.35 && at(17,1010)===0 && at(18,1010)>.7)
  assert(at(15,1140)===0 && at(17,1140)>.7 && at(18,1140)<.05)
  for(let x=300;x<1500;x+=5)assert(Math.abs(at(17,x)-at(17+1/3600,x))<.02)
})
test('a solid foreground silhouette cuts off transmitted light',()=>{
  const mask=createCanvas(836,362),m=mask.getContext('2d')
  m.fillRect(0,0,836,362)
  m.clearRect(0,108,836,12)
  const canvas=createCanvas(1672,724),g=canvas.getContext('2d')
  const draw=createBeams(canvas,mask)
  draw(g,17,0,1,0)
  const lit=y=>g.getImageData(0,y,1672,1).data.some((v,k)=>k%4===3 && v>10)
  assert(lit(204) && !lit(224) && lit(256))
  g.clearRect(0,0,1672,724)
  draw(g,17,0,1,1)
  assert(!lit(204))
})
