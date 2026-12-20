import test from 'node:test'
import assert from 'node:assert/strict'
import {pack as maple} from '../scenes/maple-street/pack.js'
import {pack} from '../scenes/maple-street-live/pack.js'
import {walker,driver,poser,effects} from '../scenes/maple-street-live/render.js'

const overlap=([a,b,c,d],[e,f,g,h])=>a<g && e<c && b<h && f<d
const of=kind=>pack.cast.filter(a=>a.kind===kind)
const [W,H]=pack.size,sx=3840/W,sy=2160/H
const box=(a,s)=>a.box.map((v,i)=>v+(i%2?s.y:s.x))

test('the live street keeps every resident of Maple Street',()=>{
  assert.deepEqual(pack.windows,maple.windows)
  assert.deepEqual(pack.anchors,maple.anchors)
  assert.deepEqual(pack.offline,maple.offline)
  assert.notEqual(pack.name,maple.name)
  assert.equal(new Set(pack.cast.map(a=>a.id)).size,pack.cast.length)
})

test('everyone starts exactly where the artist painted them',()=>{
  for(const a of [...of('walk'),...of('drive')]){
    const s=(a.kind==='walk'?walker(a):driver(a,pack.traffic))(0)
    assert(s && Math.hypot(s.x,s.y)<.01 && s.frame==='a' && !s.flip,a.id)
  }
})

test('nobody appears, vanishes or jumps in plain sight',()=>{
  const covers=id=>pack.occluders.filter(o=>o.over.includes(id)).map(o=>{
    const pts=o.solid;return [0,1].map(i=>Math.min(...pts.map(p=>p[i]))).concat([0,1].map(i=>Math.max(...pts.map(p=>p[i]))))
  })
  for(const a of [...of('walk'),...of('drive')]){
    const at=a.kind==='walk'?walker(a):driver(a,pack.traffic)
    const speed=a.speed??Math.max(...a.trips.map(t=>t.speed))
    let was=at(0)
    for(let t=.1;t<pack.traffic+1;t+=.1){
      const now=at(t)
      if(was && now)assert(Math.hypot(now.x-was.x,now.y-was.y)<=speed*.1+(a.bob||0)+.01,a.id+' jumps at '+t.toFixed(1))
      else if(was || now){
        const b=box(a,now||was)
        const gone=!overlap(b,[0,0,W,H]) || covers(a.id).some(c=>overlap(b,c))
        assert(gone,a.id+' pops at '+t.toFixed(1)+' '+b)
      }
      was=now
    }
  }
})

test('traffic is occasional and the street is complete most of the time',()=>{
  for(const a of of('drive').filter(a=>a.trips[0].speed>=30 && !a.trips[0].pass && a.id!=='cyclist')){
    const at=driver(a,pack.traffic)
    let home=0
    for(let t=0;t<pack.traffic;t++){const s=at(t);if(s && !s.x && !s.y)home++}
    assert(home>pack.traffic/2,a.id+' is parked only '+home+' s')
    assert.equal(a.trips.length,2)
  }
})

test('people in place move now and then, on their own schedules',()=>{
  const reader=poser(pack.cast.find(a=>a.id==='reader'))
  let turns=0,was=0
  for(let t=0;t<3600;t+=.05){const b=reader(t).b>.5;if(b && !was)turns++;was=b}
  assert(turns>=58 && turns<=61,'pages per hour '+turns)
  for(const a of of('pose')){
    const at=poser(a)
    let on=0
    for(let t=0;t<1200;t+=.1)if(at(t).b>.5)on++
    const share=on/12000
    assert(share>.01 && share<.6,a.id+' '+share)
    assert.equal(at(0).b,0,a.id+' starts as painted')
  }
})

test('positions depend only on the clock, so a pause never desynchronizes',()=>{
  for(const a of of('walk')){
    const one=walker(a),two=walker(a)
    for(let t=0;t<900;t+=7)one(t)
    assert.deepEqual(one(901.3),two(901.3))
  }
  for(const e of effects(pack.fx))assert.deepEqual(e.at(500.2),effects(pack.fx).find(x=>x.id===e.id).at(500.2))
})

test('the atlas holds every frame and leaves resident windows alone',()=>{
  const F=pack.frames
  for(const a of pack.cast){
    assert(F[a.id+':a'],a.id)
    if(a.kind==='pose' || a.waist)assert(F[a.id+':b'],a.id+' second pose')
    if(a.kind==='walk' || a.kind==='drive')assert(F[a.id+':under'],a.id+' street')
  }
  for(const o of pack.occluders){
    assert(F['occ:'+o.id],o.id)
    for(const id of o.over)assert(pack.cast.some(a=>a.id===id),o.id+' over '+id)
  }
  // A window that is repainted by the street patch would lose its resident.
  for(const [key,f] of Object.entries(F))if(key.endsWith(':under')){
    const r=[f.at[0]/sx,f.at[1]/sy,(f.at[0]+f.w)/sx,(f.at[1]+f.h)/sy]
    for(const [i,w] of pack.windows.entries())assert(!overlap(r,w),key+' covers window '+i)
  }
})
