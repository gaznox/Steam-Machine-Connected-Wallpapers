import test from 'node:test'
import assert from 'node:assert/strict'
import {clouds,createPace} from '../engine/pace.js'

// Plays a screen at some refresh rate whose frames take as long as given.
function play(pace,seconds,hz,cost,from=0){
  const beat=1000/hz,seen=[]
  let now=from,last=-Infinity,detail=1
  while(now<from+seconds*1000){
    const due=now-last>=1000/30-.5
    detail=pace(now,due)
    seen.push([now/1000,detail])
    if(due){last=now;now+=beat*Math.max(1,Math.ceil(cost(detail,now/1000)/beat-1e-6))}
    else now+=beat
  }
  return {seen,now,detail}
}
test('a fast machine keeps every detail at any refresh rate',()=>{
  for(const hz of [24,30,40,50,60,75,90,120,144,165,240])
    assert.equal(play(createPace(),300,hz,()=>9).detail,1,hz+' Hz')
  assert.deepEqual(clouds(1),{samples:64,scale:1})
})
test('a slow machine settles where it keeps up, without a visible step',()=>{
  const {seen,detail}=play(createPace(),120,60,d=>24+18*d)
  assert(detail<=.5 && detail>=.25,'settled at '+detail)
  for(let i=1;i<seen.length;i++)assert(Math.abs(seen[i][1]-seen[i-1][1])<.006)
})
test('a few slow frames, a pause or a wake change nothing',()=>{
  const pace=createPace()
  let {now,detail}=play(pace,60,60,(d,t)=>Math.floor(t*30)%60<3?45:9)
  assert.equal(detail,1)
  ;({now,detail}=play(pace,60,60,()=>9,now+9e6))
  assert.equal(detail,1)
  pace.rest()
  assert.equal(play(pace,60,60,()=>9,now+100).detail,1)
})
test('detail comes back after a busy spell and does not keep hunting',()=>{
  const busy=play(createPace(),1800,60,(d,t)=>t<40?60:9)
  assert(Math.min(...busy.seen.map(v=>v[1]))<.6)
  assert.equal(busy.detail,1)
  // Full detail is always too much here. Count how often it is tried.
  const {seen}=play(createPace(),7200,60,d=>24+12*d)
  let turns=0
  for(let i=2;i<seen.length;i++)if(seen[i][1]>seen[i-1][1] && seen[i-1][1]<=seen[i-2][1])turns++
  assert(turns<=5,turns+' tries in two hours')
})
