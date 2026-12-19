import test from 'node:test'
import assert from 'node:assert/strict'
import {Room} from '../server/room.js'
import {join} from '../engine/presence.js'

test('two clients observe arrivals and immediate wake, no duplicate on reconnect',()=>{
  const room=new Room()
  let a,b
  const token=crypto.randomUUID()
  const one=room.enter(token,32,x=>a=x.slice(),0)
  const two=room.enter(crypto.randomUUID(),32,x=>b=x.slice(),100)
  assert.deepEqual(a,b)
  assert.deepEqual(a.slice(0,3),[1,1,0])
  one.lost(300)
  room.enter(token,32,x=>a=x.slice(),500)
  one.leave()
  assert.equal(room.members.size,2)
  two.leave()
  two.leave()
  assert.deepEqual(a.slice(0,3),[1,0,0])
})
test('lease expiry and cross-theme overflow count everyone once',()=>{
  const room=new Room([2,4])
  const sessions=[2,2,4].map(size=>room.enter(crypto.randomUUID(),size,()=>{},0))
  assert.deepEqual(room.tiers.get(2),[2,1])
  assert.deepEqual(room.tiers.get(4),[1,1,1,0])
  sessions[0].lost(1000)
  sessions[2].renew(10000)
  room.sweep(6000)
  assert.deepEqual(room.tiers.get(2),[1,1])
  room.sweep(30000)
  assert.deepEqual(room.tiers.get(2),[1,0])
  room.sweep(40000)
  assert.deepEqual(room.tiers.get(4),[0,0,0,0])
  assert.throws(()=>room.enter(crypto.randomUUID(),999,()=>{},0))
})
test('visible frames renew, stale data expires, and an old socket cannot relight a room',()=>{
  const states=[],sockets=[]
  const connection=join('example',2,s=>states.push(s),()=>{
    const ws={readyState:1,sent:[],send(v){this.sent.push(v)},close(){this.readyState=3}}
    sockets.push(ws)
    return ws
  })
  connection.tick(0)
  const first=sockets[0]
  first.onopen()
  first.onmessage({data:'{"v":1,"self":0,"counts":[1,2]}'})
  first.onmessage({data:'{"v":1,"self":0,"counts":[1,-1]}'})
  assert.deepEqual(states,[[1,2]])
  connection.tick(10001)
  assert.equal(first.sent.at(-1),'renew')
  connection.tick(performance.now()+31000)
  assert.equal(states.at(-1),null)
  first.onmessage({data:'{"v":1,"self":0,"counts":[0,1]}'})
  assert.equal(states.at(-1),null)
  connection.tick(36000)
  sockets[1].onopen()
  connection.close()
  assert.equal(sockets[1].sent.at(-1),'leave')
  connection.tick(50000)
  assert.equal(sockets.length,2)
})
