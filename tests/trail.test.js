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

import {distances} from '../scenes/lantern-trail/depth.js'
import {loadImage} from '@napi-rs/canvas'
import {openAt} from '../engine/world.js'
test('the distance map puts trunks, bridge and glow in order',async()=>{
  const c=createCanvas(836,470),g=c.getContext('2d')
  g.drawImage(await loadImage('concepts/lantern-trail-refined.png'),0,0,836,470)
  const d=distances(g.getImageData(0,0,836,470).data,836,470),at=(x,y)=>d[(y>>1)*836+(x>>1)]
  const near=at(120,400),big=at(1290,260),middle=at(835,260),glow=at(570,390)
  assert(near<.12 && near<big && big<middle && middle<glow && glow>.85,[near,big,middle,glow].join())
  assert(at(1250,900)<at(1250,640),'The walk should run away from the viewer')
})
test('wind moves shafts without a jump and clouds cover the sun gradually',()=>{
  const source=shafts(15,0,1,0)[0]
  // As wide as the sun blurs them where they first show.
  const seenAt=(x,w)=>{let n=0;for(let k=-4;k<=4;k++)n+=transmission(source,x+k,[w,w*1.4,w*1.8])/9;return n}
  for(let x=200;x<1500;x+=3)for(let w=-12;w<12;w++)assert(Math.abs(seenAt(x,w)-seenAt(x,w+.1))<.02)
  const seen=[]
  for(let t=0;t<86400;t+=1/2){
    const v=openAt(1.8e9+t)
    if(seen.length)assert(Math.abs(v-seen.at(-1))<.08)
    seen.push(v)
  }
  assert(seen.some(v=>v<.05) && seen.some(v=>v>.95))
})

import {foliage} from '../scenes/lantern-trail/foliage.js'
import {createBreeze,carried,COLUMNS,ROWS} from '../scenes/lantern-trail/breeze.js'
import {createWind} from '../engine/wind.js'
import {pack as trail} from '../scenes/lantern-trail/pack.js'
test('only leaves are loose, and nothing built or rooted is',async()=>{
  const {loose}=foliage(await loadImage('concepts/lantern-trail-refined.png'))
  const d=loose.getContext('2d').getImageData(0,0,1672,941).data,at=(x,y)=>[d[4*(y*1672+x)],d[4*(y*1672+x)+1]]
  // Maple tip, fern tip, moss end.
  for(const [x,y] of [[725,137],[300,845],[325,290]]){
    let near=0
    for(let j=-6;j<=6;j++)for(let i=-6;i<=6;i++)near=Math.max(near,at(x+i,y+j)[0])
    assert(near>150 && at(x,y)[1]>60,[x,y,near,...at(x,y)].join())
  }
  for(const [x,y,w,h] of trail.lamps)assert(at(Math.round(x),Math.round(y))[0]*at(Math.round(x),Math.round(y))[1]<400,'Lantern at '+x)
  // The owl, its perch, trunks, the bridge and the boards.
  for(const [x,y] of [[290,190],[360,225],[120,300],[835,260],[1290,260],[560,490],[1000,850],[1300,700]])
    assert(at(x,y)[0]*at(x,y)[1]<400,[x,y,...at(x,y)].join())
})
test('branches follow the wind smoothly and a drifting leaf never jumps',()=>{
  const wind=createWind({...trail.wind,seed:9}),breeze=createBreeze(wind)
  assert(breeze(0).every(v=>v===0),'Opens as painted')
  let before=breeze(0).slice(),most=0
  for(let t=1/30;t<90;t+=1/30){
    const now=breeze(t)
    now.forEach((v,i)=>{assert(Math.abs(v-before[i])<.09,i+' at '+t);most=Math.max(most,Math.abs(v))})
    before=now.slice()
  }
  assert(most>.5 && most<=2)
  assert.equal(before.length,3*COLUMNS*ROWS.length)
  const air=wind({x:500,distance:10})
  for(let t=0;t<12;t+=1/30)assert(Math.abs(carried(air,40,40+t+1/30)-carried(air,40,40+t))<.12)
})

import {raft,trip,feet,reach} from '../scenes/lantern-trail/stream.js'
test('a leaf rides the stream without a jump and stays in it',()=>{
  let [a,b]=raft(0)
  for(let t=1/30;t<=trip;t+=1/30){
    const [x,y]=raft(t)
    assert(Math.hypot(x-a,y-b)<3 && x>reach[0] && x<reach[2] && y>reach[1] && y<reach[3],t+': '+[x-a,y-b])
    assert(y>=b-.4,'Water does not run uphill')
    ;[a,b]=[x,y]
  }
  assert(feet.every(([x,y])=>x>reach[0] && x<reach[2] && y<reach[3]))
})

import {owl} from '../scenes/lantern-trail/owl.js'
test('the owl sleeps by day, wakes at night and never jumps',()=>{
  assert(Object.values(owl(5,0)).flat().every(v=>Math.abs(v)<1e-9),'Opens as painted')
  const mean=night=>{let s=0;for(let t=10;t<610;t+=.5)s+=owl(5,t,{night}).eyes[0]/1200;return s}
  assert(mean(0)<.1 && mean(1)>.8,mean(0)+' '+mean(1))
  for(const night of [0,1])for(const rain of [0,1]){
    let a=owl(5,0,{night,rain})
    for(let t=1/30;t<400;t+=1/30){
      const b=owl(5,t,{night,rain})
      for(const k of ['turn','body'])b[k].forEach((v,i)=>{
        // The shake of a ruffle is meant to be quick.
        assert(Math.abs(v-a[k][i])<(i===3?1.2:.36),k+i+' at '+t)
        assert(Math.abs(v)<1.7)
      })
      a=b
    }
  }
  const watching=owl(5,60,{night:1,leaf:{x:420,y:260,near:1}}),other=owl(5,60,{night:1,leaf:{x:240,y:60,near:1}})
  assert(watching.turn[0]>.5 && other.turn[0]<-.2 && other.turn[1]<watching.turn[1])
})

import {firefly,moths} from '../scenes/lantern-trail/critters.js'
import {deer,visit,crest,rustle} from '../scenes/lantern-trail/deer.js'
test('fireflies wander smoothly, moths need a lit lantern, and the deer leaves as it came',()=>{
  for(let i=0;i<88;i+=3){
    let [a,b]=firefly(i,0),far=0
    const [p,q]=[a,b]
    for(let t=1/30;t<60;t+=1/30){
      const [x,y]=firefly(i,t)
      assert(Math.hypot(x-a,y-b)<2 && x>0 && x<1672 && y>60 && y<941)
      far=Math.max(far,Math.hypot(x-p,y-q));[a,b]=[x,y]
    }
    assert(far>12,'It should go somewhere')
  }
  const on=Array(100).fill(1),off=Array(100).fill(0)
  let seen=0
  for(let t=0;t<600;t+=2){
    seen+=moths(trail.lamps,on,t,1,0).length
    assert.equal(moths(trail.lamps,off,t,1,0).length+moths(trail.lamps,on,t,0,0).length+moths(trail.lamps,on,t,1,1).length,0)
  }
  assert(seen>300 && seen<3000,seen+'')
  let a=deer(0)
  assert(a.x>620 && deer(visit).x>625,'Starts and ends behind the bush')
  for(const s of [0,visit])assert(deer(s).y-17>crest(deer(s).x-5),'Hidden by the bush at '+s)
  let turning=0
  for(let s=1/30;s<visit;s+=1/30){
    const d=deer(s)
    assert(Math.abs(d.x-a.x)<.5 && Math.abs(d.y-a.y)<.1 && Math.abs(d.turn-a.turn)<.08,'Jumps at '+s)
    assert(Math.abs(d.graze-a.graze)<.08 && Math.abs(d.look-a.look)<.09 && d.gone>=a.gone-1e-9,'Jerks at '+s)
    // It walks round: it never turns on the spot, nor slides without stepping.
    if(a.turn-d.turn>1e-4){turning+=1/30;assert(d.gone>a.gone,'Spins at '+s)}
    assert(Math.hypot(d.x-a.x,(d.y-a.y)/.17)<d.gone-a.gone+.02,'Slides at '+s)
    a=d
  }
  assert(turning>3,'The turn takes its time: '+turning)
  assert(rustle(7) && !rustle(25) && !rustle(0),'Leaves stir only as it pushes through')
})

import {attention} from '../scenes/lantern-trail/owl.js'
import {brightest} from '../scenes/lantern-trail/critters.js'
import {leafAt,notice} from '../scenes/lantern-trail/leaves.js'
test('the owl looks from leaf to leaf, and firefly light never snaps',()=>{
  let seed=77
  const events=new Timeline({events:leafEvents},()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296))
  const smooth=v=>{const u=Math.min(1,Math.max(0,v));return u*u*(3-2*u)}
  let before=null,followed=0
  for(let t=0;t<900;t+=1/30){
    const leaf=attention(events.at(t,[]).map(({event,p})=>{const [x,y]=leafAt(event,p,t);return {x,y,near:smooth(notice(event,p,[x,y]))}}).filter(l=>l.near>0))
    const now=owl(5,t,{night:1,leaf})
    if(leaf?.near>.5)followed++
    if(before)for(let i=0;i<3;i++)assert(Math.abs(now.turn[i]-before.turn[i])<.36,'Jumps at '+t+': '+(now.turn[i]-before.turn[i]))
    before=now
  }
  assert(followed>600,'It should follow some')
  // Forty lights, each swelling in its own time, through a list of twelve.
  const at=t=>brightest(Array.from({length:40},(_,i)=>[i,0,Math.max(0,Math.sin(t*(.5+.013*i)+i)),1]),12)
  let old=new Map(at(0).map(b=>[b[0],b[2]]))
  for(let t=.01;t<60;t+=.01){
    const now=new Map(at(t).map(b=>[b[0],b[2]]))
    for(const i of new Set([...old.keys(),...now.keys()]))assert(Math.abs((now.get(i)||0)-(old.get(i)||0))<.2,i+' at '+t)
    old=now
  }
})
