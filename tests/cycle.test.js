import test from 'node:test'
import assert from 'node:assert/strict'
import {localHour,civilClock,lighting} from '../engine/cycle.js'
import {pack} from '../scenes/last-train-cycle/pack.js'
const at=h=>lighting(pack.cycle,h)
const date=(h,m=0,s=0)=>new Date(2026,6,2,h,m,s)
test('activation and wake use the local clock, including a midnight crossing',()=>{
  const clock=civilClock()
  assert.equal(localHour(date(7,45)),7.75)
  assert.equal(clock(0,date(23,59,59)),23+59/60+59/3600)
  assert(Math.abs(clock(1,date(0)))<1e-10)
  assert.equal(clock(0,date(17,30)),17.5)
  assert.equal(clock(.1,date(17,30)),17.5)
})
test('a clock correction eases into the new time without restarting the scene',()=>{
  const clock=civilClock()
  clock(0,date(7))
  const first=clock(1,date(8,0,1))
  assert(first>7 && first<7.02)
  assert(Math.abs(clock(60,date(8,1))-8-1/60)<1e-8)
  assert(clock(61,date(7,1,1))>7.98)
})
test('the four exposures meet continuously and preserve full night across midnight',()=>{
  for(const h of [-1,0,4.9,20,23,24])assert.equal(at(h),null)
  function weights(h){
    const light=at(h)
    const w={'':0,dawn:0,day:0,dusk:0}
    if(!light)w['']=1
    else{
      w[light.from]+=1-light.amount
      w[light.to]+=light.amount
    }
    return Object.values(w)
  }
  for(const [t] of pack.cycle.stops){
    const a=weights(t-.0001),b=weights(t+.0001)
    assert(a.every((n,i)=>Math.abs(n-b[i])<.000001))
  }
  assert.deepEqual(weights(12),[0,0,1,0])
  assert(at(6.85).sun>.99 && at(18).sun>.99)
  assert.equal(at(12).sun,0)
  assert(at(6.85).x<at(18).x)
})
