// Plays an hour of a built scene as fast as the machine allows and watches its
// memory. Needs a GPU. Run it under a memory cap:
//   systemd-run --user --scope -p MemoryMax=8G node tools/hour-check.js [cycle|trail]
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {readFile,readdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'

const HOURS=+process.env.HOURS||1,PORT='51136'
const host=spawn(process.execPath,['tools/serve.js'],{env:{...process.env,PORT},stdio:['ignore','pipe','inherit']})
const browser=await chromium.launch({args:['--use-angle=gl-egl','--enable-gpu','--ignore-gpu-blocklist','--enable-gpu-rasterization']})
// Resident memory of this script's own browser, every process of it.
async function resident(){
  const parents=new Map(),sizes=new Map()
  for(const id of await readdir('/proc')){
    if(!/^\d+$/.test(id))continue
    try{
      const s=await readFile('/proc/'+id+'/status','utf8')
      parents.set(+id,+/PPid:\s+(\d+)/.exec(s)[1])
      sizes.set(+id,+(/VmRSS:\s+(\d+)/.exec(s)?.[1]||0))
    }catch{}
  }
  const ours=id=>id===process.pid || parents.has(id) && id>1 && ours(parents.get(id))
  return [...sizes].filter(([id])=>id!==process.pid && id!==host.pid && ours(id)).reduce((a,[,v])=>a+v,0)/1024
}
try{
  await Promise.race([once(host.stdout,'data'),once(host,'exit').then(()=>{throw Error('Loopback unavailable')})])
  const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{
    // One steady frame after another on a clock of our own.
    let now=0,calls=[]
    const began=Date.now(),channel=new MessageChannel()
    Date.now=()=>began+now
    window.clock=()=>now/1000
    window.requestAnimationFrame=f=>{calls.push(f);if(calls.length===1)channel.port2.postMessage(0);return calls.length}
    window.cancelAnimationFrame=()=>{}
    const px=new Uint8Array(4)
    let n=0
    channel.port1.onmessage=()=>{
      const list=calls
      calls=[]
      now+=1000/30
      for(const f of list)f(now)
      // Wait for the GPU now and then so that work cannot pile up.
      if(++n%6===0){
        const g=document.querySelector('canvas')?.getContext('webgl2')
        g?.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px)
      }
    }
  })
  await page.goto('http://127.0.0.1:'+PORT+'/'+(process.argv[2]||'cycle')+'/')
  await page.waitForSelector('canvas[data-rendered]')
  assert(await page.evaluate(()=>!!document.querySelector('canvas').getContext('webgl2')),'The live sky did not start')
  const tools=await page.context().newCDPSession(page),seen=[]
  for(let part=0;part<=12;part++){
    const until=60+part*HOURS*300
    await page.waitForFunction(t=>clock()>=t,until,{timeout:0,polling:500})
    await tools.send('HeapProfiler.collectGarbage')
    const heap=(await tools.send('Runtime.getHeapUsage')).usedSize/2**20,all=await resident()
    seen.push([heap,all])
    console.log(String(Math.round(until/60)).padStart(3)+' min   scripts '+heap.toFixed(1)+' MB   whole browser '+all.toFixed(0)+' MB')
  }
  assert.deepEqual(errors,[])
  const mean=(list,i)=>list.reduce((a,v)=>a+v[i],0)/list.length
  const early=seen.slice(2,6),late=seen.slice(-4)
  assert(mean(late,0)-mean(early,0)<3,'Script memory keeps growing')
  assert(mean(late,1)-mean(early,1)<120,'Browser memory keeps growing')
  console.log('No growth across '+HOURS+' simulated hour'+(HOURS===1?'':'s'))
}finally{
  await browser.close()
  host.kill()
}
