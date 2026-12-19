// Smoke-test the service without adding a session to the population.
import {WebSocket} from 'ws'
import {validateURL} from './package.js'
import assert from 'node:assert/strict'
const endpoint=validateURL(process.env.PRESENCE_URL)
if(!endpoint)throw Error('Set PRESENCE_URL to the staging WebSocket endpoint')
const url=new URL(endpoint)
url.protocol='https:'
url.pathname='/health'
const health=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(8000)})
assert(health.ok)
assert.deepEqual(await health.json(),{service:'last-train',protocol:1})
await new Promise((resolve,reject)=>{
  const ws=new WebSocket(endpoint,{
    origin:'https://uioverride-skyline-check.steamscreensavers.host',
    handshakeTimeout:8000,maxPayload:256
  })
  const end=setTimeout(()=>{ws.terminate();reject(Error('Probe timed out'))},10000)
  ws.once('open',()=>ws.send('probe'))
  ws.once('error',reject)
  ws.once('message',data=>{
    if(data.toString()==='ready-v1')resolve()
    else reject(Error('Unknown server response'))
    ws.close()
  })
  ws.once('close',()=>{clearTimeout(end);reject(Error('Socket closed before acknowledgement'))})
})
console.log('Service health and non-occupying WebSocket probe passed.')
