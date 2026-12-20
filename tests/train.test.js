import test from 'node:test'
import assert from 'node:assert/strict'
import {glide,offsetAt,plan,rock} from '../engine/train.js'
import {pack} from '../scenes/last-train/pack.js'
const train=pack.events.find(e=>e.kind==='passage')

test('trains run both ways and rarely spark',()=>{
  const n=5000,passes=Array.from({length:n},(_,i)=>plan((i+.5)/n))
  const share=f=>passes.filter(f).length/n
  assert(Math.abs(share(p=>p.away)-.5)<.05)
  assert(share(p=>p.spark!==null)<=1/6)
  assert(passes.every(p=>p.spark===null || p.spark>.25 && p.spark<.75))
})
test('a pass starts and ends out of sight and never stops or jumps',()=>{
  for(const away of [false,true]){
    assert.equal(Math.round(offsetAt(train,0,away)),away?train.to:train.from)
    assert.equal(Math.round(offsetAt(train,1,away)),away?train.from:train.to)
    let last=offsetAt(train,0,away),slow=Infinity,fast=0
    for(let i=1;i<=450;i++){
      const at=offsetAt(train,i/450,away),step=(at-last)*(away?-1:1)
      slow=Math.min(slow,step);fast=Math.max(fast,step);last=at
    }
    assert(slow>.8 && fast<2.6 && fast>slow*1.4)
  }
  assert(glide(.5)===.5)
})
test('the ride is a pixel or two, not a wobble',()=>{
  for(let x=-320;x<436;x++)assert(Math.abs(rock(x,3))<.8)
})
