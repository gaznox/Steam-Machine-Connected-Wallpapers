import test from 'node:test'
import assert from 'node:assert/strict'
import {duplexPair} from 'node:stream'
import {WebSocket} from 'ws'
import {pack} from '../scenes/maple-street/pack.js'
import {nightAmount} from '../scenes/maple-street/render.js'
import {glow,darkGlass,emissive} from '../scenes/maple-street/bake.js'
import {join} from '../engine/presence.js'
import {Hub} from '../server/hub.js'
import {TIERS} from '../server/room.js'

const overlap=([a,b,c,d],[e,f,g,h])=>a<g && e<c && b<h && f<d

test('64 windows fit an existing service layout and never overlap',()=>{
  assert.equal(pack.anchors.length,64)
  assert(TIERS.includes(pack.anchors.length))
  assert.equal(pack.offline.length,64)
  const [W,H]=pack.size
  for(const [i,box] of pack.windows.entries()){
    const [x0,y0,x1,y1]=box
    assert(x0>=0 && y0>=0 && x1<=W && y1<=H && x1-x0>=10 && y1-y0>=8,'Window '+i)
    for(const other of pack.windows.slice(i+1))assert(!overlap(box,other),'Overlap at window '+i)
    for(const shop of pack.shops)assert(!overlap(box,shop),'Window '+i+' inside a shop')
    for(const dark of pack.dark)assert(!overlap(box,dark),'Window '+i+' over a spare')
  }
})

test('the first arrivals spread across the whole street',()=>{
  const centers=pack.windows.map(([a,b,c,d])=>[(a+c)/2,(b+d)/2])
  const first=centers.slice(0,8)
  let closest=Infinity
  for(let i=0;i<first.length;i++)for(let j=i+1;j<first.length;j++)
    closest=Math.min(closest,Math.hypot(first[i][0]-first[j][0],first[i][1]-first[j][1]))
  assert(closest>250,'First eight windows only '+closest.toFixed(0)+' apart')
  const quadrant=([x,y])=>(x<836?0:1)+(y<470?0:2)
  assert.equal(new Set(centers.slice(0,8).map(quadrant)).size,4)
  assert(new Set(centers.slice(0,4).map(quadrant)).size>=3)
})

test('night arrives at dusk, holds overnight and lifts at dawn',()=>{
  const at=h=>nightAmount(pack.twilight,h)
  assert.equal(at(12),0)
  assert.equal(at(16.9),0)
  assert.equal(at(21),1)
  assert.equal(at(2),1)
  assert.equal(at(26),1)
  assert.equal(at(-3),1)
  assert(at(18)>0 && at(18)<1)
  assert(at(6.5)>0 && at(6.5)<1)
  for(let h=17;h<19.5;h+=.05)assert(at(h+.05)>=at(h))
  for(let h=5.5;h<7.5;h+=.05)assert(at(h+.05)<=at(h))
})

test('lit glass, stone, brick and lamp glass are told apart',()=>{
  assert(glow(232,178,92)>.9,'amber pane')
  assert(glow(214,176,136)<.15,'sunlit stone')
  assert(glow(158,88,70)<.2,'brick')
  assert(glow(52,40,36)===0,'frame')
  const [r,,b]=darkGlass(232,178,92)
  assert(r<100 && b<100)
  assert(emissive(250,246,236,true)>.9 && emissive(250,246,236)<.1,'hot white only in a lamp')
  assert(emissive(236,174,88)>.8)
})

test('Maple Street viewers each light their own window in a shared room',async()=>{
  let now=0
  const pending=[]
  const hub=new Hub({clock:()=>now,schedule:(fn,ms)=>pending.push({fn,at:now+ms})})
  const flush=()=>new Promise(resolve=>setImmediate(resolve))
  function viewer(size){
    const user={size}
    user.client=join('memory',size,(counts,self)=>Object.assign(user,{counts,self}),()=>{
      const [a,b]=duplexPair()
      const client=new WebSocket(null,[],{closeTimeout:200})
      const server=new WebSocket(null,[],{closeTimeout:200})
      client._isServer=false
      server.setSocket(a,Buffer.alloc(0),{maxPayload:200})
      assert(hub.add(server))
      server.on('message',data=>hub.message(server,data.toString()))
      server.on('close',()=>hub.drop(server))
      queueMicrotask(()=>client.setSocket(b,Buffer.alloc(0),{maxPayload:4096}))
      return client
    })
    return user
  }
  async function step(ms){
    now+=ms
    for(const u of users)u.client.tick(now)
    await flush()
    hub.sweep()
    for(const item of pending.slice())if(item.at<=now){
      pending.splice(pending.indexOf(item),1)
      item.fn()
    }
    await flush()
  }
  const size=pack.anchors.length
  const users=[...Array.from({length:5},()=>viewer(size)),viewer(32),viewer(100)]
  await step(0)
  await step(200)
  const maple=users.filter(u=>u.size===size)
  assert.equal(new Set(maple.map(u=>u.self)).size,5)
  for(const u of maple){
    assert.equal(u.counts.length,64)
    assert.equal(u.counts.reduce((a,b)=>a+b,0),users.length)
    assert.equal(u.counts[u.self],1)
  }
  // Viewers of other scenes also count: two windows on the street are theirs.
  assert.equal(maple[0].counts.filter(Boolean).length,7)
  const gone=maple[2].self
  maple[2].client.close()
  users.splice(users.indexOf(maple[2]),1)
  await step(200)
  await step(200)
  assert.equal(maple[0].counts[gone],0)
  assert.equal(maple[0].counts.reduce((a,b)=>a+b,0),6)
  for(const u of users)u.client.close()
  await flush()
})
