import test from 'node:test'
import assert from 'node:assert/strict'
import {Timeline,fade,intensity} from '../engine/scene.js'
import {pack} from '../scenes/last-train/pack.js'

test('every light lies on the plate and event targets exist',()=>{
  assert.equal(pack.anchors.length,32)
  for(const [l,t,r,b] of pack.anchors)assert(l>=0 && t>=0 && r<=pack.size[0] && b<=pack.size[1] && l<r && t<b)
  for(const [id] of pack.reflections)assert(pack.anchors[id])
  for(const event of pack.events){
    for(const p of event.panes||[])assert(pack.anchors[p.anchor])
    assert(event.duration>0 && event.repeat[0]>0)
  }
})
test('a light can reverse smoothly and stays lit for a shared room',()=>{
  const levels=[0,1]
  fade(levels,[1,2],.75)
  assert.deepEqual(levels,[.5,1.075])
  fade(levels,[0,1],.75)
  assert.deepEqual(levels,[.25,1])
  fade(levels,[0,0],3)
  assert.deepEqual(levels,[0,0])
})
test('random events respect cooldowns, cancel in empty rooms and do not alter occupancy',()=>{
  const levels=Array(32).fill(0)
  const time=new Timeline(pack,()=>0)
  const kinds=t=>time.at(t,levels).map(a=>a.event.kind)
  assert.deepEqual(kinds(0),[])
  assert(kinds(9).includes('blink'))
  assert(!kinds(34).includes('shadow'))
  levels[1]=1
  assert(kinds(104).includes('shadow'))
  levels[1]=0
  assert(!kinds(105).includes('shadow'))
  assert(kinds(240).includes('meteor'))
  assert(kinds(300).includes('passage'))
  assert(!kinds(316).includes('passage'))
  assert(!kinds(612).includes('passage'))
  assert(kinds(616).includes('passage'))
  assert(levels.every(n=>n===0))
})

test('showers and aircraft have quiet gaps and do not cut each other off',()=>{
  const t=new Timeline(pack,()=>0)
  const levels=Array(32).fill(1)
  let rain=false,flight=false
  for(let i=0;i<3600;i++){
    const kinds=t.at(i,levels).map(a=>a.event.kind)
    if(kinds.includes('shower')){
      assert(i>=720)
      assert(!kinds.includes('meteor'))
      rain=true
    }
    if(kinds.includes('aircraft')){
      assert(i>=90)
      assert(!kinds.some(k=>['passage','shower','meteor'].includes(k)))
      flight=true
    }
  }
  assert(rain&&flight)
})

import {showerStrength} from '../engine/weather.js'
test('rain eases to and from the unchanged city',()=>{
  assert.equal(showerStrength(0),0)
  assert.equal(showerStrength(.05),.5)
  assert.equal(showerStrength(.5),1)
  assert.equal(showerStrength(1),0)
})

test('shared lights recede gradually and are capped at high occupancy',()=>{
  assert.equal(intensity(1),1)
  assert(intensity(2)>1)
  assert.equal(intensity(1024),1.28)
  const levels=[intensity(4)]
  fade(levels,[2],.5)
  assert(levels[0]>intensity(2)&&levels[0]<intensity(4))
  fade(levels,[1],2)
  assert.equal(levels[0],1)
  fade(levels,[0],3)
  assert.equal(levels[0],0)
})
