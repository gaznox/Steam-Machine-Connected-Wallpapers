import test from 'node:test'
import assert from 'node:assert/strict'
import {kindOf,kinds,screen,screens,shown,warmth} from '../engine/rooms.js'
import {pack} from '../scenes/last-train/pack.js'

test('however a light comes on, empty is dark and occupied is full',()=>{
  for(let id=0;id<32;id++){
    assert.equal(shown(id,0),0)
    for(const l of [1,1.1,1.28])assert.equal(shown(id,l),l)
    let last=0
    for(let l=0;l<=1;l+=.005){
      const v=shown(id,l)
      assert(v>=0 && v<=1 && Math.abs(v-last)<.1)
      last=v
    }
  }
  assert.equal(new Set(Array.from({length:32},(_,i)=>kindOf(i))).size,kinds.length)
})
test('bulbs stay warm and close to one another',()=>{
  for(let id=0;id<32;id++)for(const v of warmth(id))assert(v>.78 && v<1.36)
})
test('a screen never shows in an empty room',()=>{
  let drawn=0
  const pad=new Proxy({},{get:(_,k)=>k==='fillRect'?()=>drawn++:k==='createLinearGradient'?()=>({addColorStop(){}}):()=>{},set:()=>true})
  const empty=pack.anchors.map(()=>0),half=pack.anchors.map(()=>.9),home=pack.anchors.map(()=>1)
  for(let t=0;t<7200;t+=5)for(const levels of [empty,half])screens(pad,pack.screens,levels,1,t,0,()=>{})
  assert.equal(drawn,0)
  for(let t=0;t<7200;t+=5)screens(pad,pack.screens,home,1,t,0,()=>{})
  assert(drawn>0)
})
test('screens are occasional and none is on at the start',()=>{
  let on=0,n=0
  for(let seed=1;seed<40;seed++)for(const [id] of pack.screens){
    assert.equal(screen(seed,id,10),null)
    for(let t=60;t<3600;t+=60){n++;if(screen(seed,id,t))on++}
  }
  assert(on/n>.08 && on/n<.35,String(on/n))
})
