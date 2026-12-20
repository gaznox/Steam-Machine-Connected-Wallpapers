// Run the built package in headless Chromium for a while and report how long
// each frame takes to draw and whether memory grows.
//   node tools/maple-live-browser.js [SECONDS]
import {chromium} from 'playwright'
import {readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const seconds=+(process.argv[2]||60),name=process.env.SCENE||'Maple Street Live'
const browser=await chromium.launch({args:(process.env.CHROME_ARGS||'').split(' ').filter(Boolean)})
// Memory of every Chromium process, shared pages counted once.
const ids=async()=>{
  const c=await browser.newBrowserCDPSession(),{processInfo}=await c.send('SystemInfo.getProcessInfo')
  await c.detach()
  return processInfo.map(p=>p.id)
}
const memory=async()=>{
  let sum=0
  for(const id of await ids())try{sum+=+/^Pss:\s+(\d+)/m.exec(await readFile('/proc/'+id+'/smaps_rollup','utf8'))[1]}catch{}
  return Math.round(sum/1024)
}
try{
  const page=await browser.newPage({viewport:{width:1920,height:1080}}),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{
    const raf=window.requestAnimationFrame.bind(window)
    window.cost=[];window.gaps=[];let last
    window.requestAnimationFrame=fn=>raf(t=>{const a=performance.now();fn(t);const d=performance.now()-a;if(d>.3){cost.push(d);if(last)gaps.push(t-last);last=t}})
  })
  await page.goto(pathToFileURL('dist/'+name+'/index.html').href)
  await page.waitForSelector('canvas[data-rendered]')
  const log=[]
  for(let i=0;i<=6;i++){log.push(await memory());if(i<6)await page.waitForTimeout(seconds*1000/6)}
  const stat=await page.evaluate(()=>{
    const q=(v,p)=>+[...v].sort((a,b)=>a-b)[Math.floor(v.length*p)]?.toFixed(1)
    return {frames:cost.length,draw:[q(cost,.5),q(cost,.95),q(cost,.999)],gap:[q(gaps,.5),q(gaps,.95)]}
  })
  console.log(name+': '+stat.frames+' frames in '+seconds+' s. Script per frame median '+stat.draw[0]+' ms, 95% '+stat.draw[1]+' ms, worst '+stat.draw[2]+' ms. Frame interval median '+stat.gap[0]+' ms, 95% '+stat.gap[1]+' ms')
  console.log('Memory over time (MB): '+log.join(' '))
  assert.deepEqual(errors,[])
}finally{await browser.close()}
