import test from 'node:test'
import assert from 'node:assert/strict'
import {duplexPair} from 'node:stream'
import {WebSocket} from 'ws'
import {join} from '../engine/presence.js'
import {Hub} from '../server/hub.js'

test('one simulated hour with 96 viewers, reconnect storms, power loss and wake',async()=>{
  let now=0
  const pending=[]
  const hub=new Hub({clock:()=>now,schedule:(fn,ms)=>pending.push({fn,at:now+ms})})
  const flush=()=>new Promise(resolve=>setImmediate(resolve))
  function viewer(i){
    const user={size:[32,64,100][i%3]}
    user.client=join('memory',user.size,(counts,self)=>Object.assign(user,{counts,self}),()=>{
      const [a,b]=duplexPair()
      const client=new WebSocket(null,[],{closeTimeout:200})
      const server=new WebSocket(null,[],{closeTimeout:200})
      user.cut=()=>{client.terminate();server.terminate()}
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
  const users=Array.from({length:96},(_,i)=>viewer(i))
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
  function check(){
    assert.equal(hub.room.members.size,users.length)
    assert.equal(hub.peers.size,users.length)
    for(const u of users){
      assert.deepEqual(u.counts,hub.room.tiers.get(u.size))
      assert.equal(u.counts.reduce((a,b)=>a+b,0),users.length)
      assert(u.counts[u.self]>0)
    }
  }
  await step(0)
  await step(200)
  check()
  for(let minute=0;minute<60;minute++){
    const before=users.map(u=>u.self)
    for(let i=minute%4;i<users.length;i+=4)users[i].cut()
    await flush()
    await step(2000)
    await step(1000)
    check()
    assert.deepEqual(users.map(u=>u.self),before)
    // A third of viewers vanish without sending leave. Expire the grace
    // period before new activations replace them.
    for(const u of users.splice(0,32))u.cut()
    await flush()
    await step(6000)
    await step(1000)
    check()
    for(let i=0;i<32;i++)users.push(viewer(i))
    await step(0)
    await step(1000)
    for(let i=0;i<7;i++)await step(7000)
    check()
  }
  for(const u of users.splice(0))u.client.close()
  await flush()
  await step(6000)
  check()
  assert.equal(hub.byToken.size,0)
  for(const counts of hub.room.tiers.values())assert(counts.every(n=>n===0))
})
