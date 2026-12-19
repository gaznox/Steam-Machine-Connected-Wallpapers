// Supplementary end-to-end test for a host that can start Chromium and bind
// loopback. Wait for listening rather than racing the development server.
import {spawn} from 'node:child_process'
import {chromium} from 'playwright'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
const host=spawn(process.execPath,['tools/serve.js'],{env:{...process.env,PORT:'51133'},stdio:['ignore','pipe','inherit']})
let browser
try{
  await Promise.race([once(host.stdout,'data'),once(host,'exit').then(()=>{throw Error('Loopback unavailable')})])
  browser=await chromium.launch()
  const errors=[]
  const context=await browser.newContext()
  context.on('page',page=>page.on('pageerror',e=>errors.push(e.message)))
  const preview=await context.newPage()
  await preview.goto(pathToFileURL('dist/Last Train/index.html').href)
  await preview.waitForSelector("canvas[data-rendered]")
  for(const [width,height] of [[3840,2160],[1920,1080],[1280,720],[1280,800]]){
    await preview.setViewportSize({width,height})
    const box=await preview.locator('canvas').boundingBox()
    assert.equal(box.width,width)
    assert(Math.abs(box.height-width*9/16)<1)
    await preview.screenshot({path:'review/host-'+width+'x'+height+'.png'})
  }
  const a=await context.newPage(),b=await context.newPage()
  const url='http://127.0.0.1:51133/'
  const roomLit=(lit)=>a.waitForFunction(expected=>{
    const c=document.querySelector('canvas').getContext('2d')
    return (c.getImageData(3160,1860,1,1).data[0]>110)===expected
  },lit)
  await a.goto(url)
  await a.waitForFunction(()=>document.querySelector('canvas').getContext('2d').getImageData(540,621,1,1).data[0]>120)
  await roomLit(false)
  await b.goto(url)
  await roomLit(true)
  await b.close()
  await roomLit(false)
  assert.deepEqual(errors,[])
}finally{
  await browser?.close()
  host.kill()
}
