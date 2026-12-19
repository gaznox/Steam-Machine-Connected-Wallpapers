import test from 'node:test'
import assert from 'node:assert/strict'
import {duplexPair} from 'node:stream'
import {WebSocket} from 'ws'
import worker,{Skyline,allowedOrigin} from '../server/worker.js'
import {Hub} from '../server/hub.js'
import {join} from '../engine/presence.js'
import {validateURL} from '../tools/package.js'

function fakePeer(){
  return {
    readyState:1, packets:[],
    send(s){this.packets.push(s)},
    close(code){this.readyState=3;this.code=code},
    serializeAttachment(a){this.saved=structuredClone(a)},
    deserializeAttachment(){return structuredClone(this.saved)}
  }
}
const hello=(token=crypto.randomUUID(),size=32)=>JSON.stringify({token,size,v:1})
test('route accepts Steam only, rejects wrong method, missing upgrade and excess joins',async()=>{
  const steam='https://uioverride-last-train-online.steamscreensavers.host'
  assert(allowedOrigin(steam))
  assert(!allowedOrigin('https://uioverride-last-train.steamscreensavers.host.example.com'))
  assert(!allowedOrigin('null'))
  assert(!allowedOrigin('https://example.com'))
  assert(allowedOrigin('https://test.example','https://test.example'))
  const root='https://example.com'
  const headers={Origin:steam,Upgrade:'websocket','CF-Connecting-IP':'192.0.2.3'}
  let success=false
  const env={JOINS:{limit:async()=>({success})},
    SKYLINE:{idFromName:x=>x,get:id=>({fetch:()=>new Response(id)})}}
  const request=(h={},p='/presence',method='GET')=>worker.fetch(new Request(root+p,{headers:h,method}),env)
  assert.equal((await request()).status,426)
  assert.equal((await request(headers,'/presence','POST')).status,405)
  assert.equal((await request({...headers,Origin:'null'})).status,403)
  assert.equal((await request(headers)).status,429)
  assert.equal((await request(headers,'/presence?name=Alice')).status,404)
  assert.equal((await request({},'/health')).status,200)
  success=true
  assert.equal(await (await request(headers)).text(),'world-v1')
})
test('endpoint must be a clean WSS URL',()=>{
  assert.equal(validateURL('wss://service.example/presence'),'wss://service.example/presence')
  for(const url of ['ws://service.example/presence','wss://service.example/','wss://a:b@service.example/presence','wss://service.example/presence?a=1'])assert.throws(()=>validateURL(url))
})
test('rehydration keeps exact window assignments even with a gap and reverse ordering',async()=>{
  const sockets=[fakePeer(),fakePeer(),fakePeer()]
  let alarm
  const ctx={getWebSockets:()=>sockets.slice().reverse(),storage:{setAlarm:n=>{alarm=n}}}
  const first=new Skyline(ctx)
  for(const ws of sockets){
    first.hub.add(ws)
    first.webSocketMessage(ws,hello())
  }
  first.webSocketMessage(sockets[0],'leave')
  const restored=new Skyline(ctx)
  const {room}=restored.hub
  assert.equal(room.members.size,2)
  assert.deepEqual(room.tiers.get(32).slice(0,3),[0,1,1])
  assert.equal(room.members.get(sockets[2].saved.token).positions.get(32),2)
  await restored.alarm()
  assert.equal(alarm,Math.min(...sockets.slice(1).map(ws=>ws.saved.expires)))
  restored.hub.clock=()=>alarm+30000
  await restored.alarm()
  assert.equal(room.members.size,0)
  assert(sockets.every(ws=>ws.readyState===3))
})
test('malformed frames, rapid renewals and unclaimed handshakes are bounded',()=>{
  let t=0
  const hub=new Hub({clock:()=>t,schedule:()=>{}})
  for(const input of ['not json',new Uint8Array(10),hello('bad'),hello(undefined,48),'x'.repeat(201),'renew']){
    const ws=fakePeer()
    hub.add(ws)
    hub.message(ws,input)
    assert.equal(ws.code,1008)
  }
  const ws=fakePeer()
  hub.add(ws);hub.message(ws,hello());hub.message(ws,'renew')
  assert.equal(ws.code,1008)
  const silent=fakePeer()
  hub.add(silent);t=5001;hub.sweep()
  assert.equal(hub.room.members.size,0)
  assert.equal(hub.peers.size,0)
})
test('one batched snapshot per viewer during a 1000-session burst, then complete expiry',()=>{
  let t=0
  const queue=[],hub=new Hub({clock:()=>t,schedule:f=>queue.push(f)})
  const list=Array.from({length:1000},()=>fakePeer())
  for(const [i,ws] of list.entries()){hub.add(ws);hub.message(ws,hello(undefined,i%2?32:64))}
  assert.equal(queue.length,1)
  queue.shift()()
  for(const ws of list){
    assert.equal(ws.packets.length,1)
    const {counts,self}=JSON.parse(ws.packets[0])
    assert.equal(counts.reduce((a,b)=>a+b,0),1000)
    assert(counts[self]>=1)
    assert(!ws.packets[0].includes(ws.saved.token))
  }
  t=30_000
  hub.sweep()
  assert.equal(hub.room.members.size,0)
  assert.equal(hub.peers.size,0)
})
test('real WebSocket framing over duplex streams carries joins, heartbeats and wake',async()=>{
  let now=0
  const hub=new Hub({clock:()=>now,schedule:fn=>queueMicrotask(fn)})
  function connect(){
    const [a,b]=duplexPair()
    const client=new WebSocket(null,[],{closeTimeout:200})
    const server=new WebSocket(null,[],{closeTimeout:200})
    client._isServer=false
    server.setSocket(a,Buffer.alloc(0),{maxPayload:200})
    hub.add(server)
    server.on('message',(data,binary)=>hub.message(server,binary?null:data.toString()))
    server.on('close',()=>hub.drop(server))
    queueMicrotask(()=>client.setSocket(b,Buffer.alloc(0),{maxPayload:4096}))
    return client
  }
  const flush=()=>new Promise(r=>setImmediate(r))
  const received=[]
  const a=join('in-memory',32,(v,i)=>received.push([v,i]),connect)
  const b=join('in-memory',64,()=>{},connect)
  a.tick(now);await flush()
  b.tick(now);await flush()
  assert.deepEqual(received.at(-1)[0].slice(0,3),[1,1,0])
  assert.equal(received.at(-1)[1],0)
  for(now=10000;now<=40000;now+=10000){
    a.tick(now);b.tick(now);await flush();hub.sweep()
    assert.equal(hub.room.members.size,2)
  }
  b.close();await flush()
  assert.deepEqual(received.at(-1)[0].slice(0,3),[1,0,0])
  a.close();await flush()
  assert.equal(hub.room.members.size,0)
})
