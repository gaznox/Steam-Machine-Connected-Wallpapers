// Checks the live view in a real browser with a GPU. Run the builds first.
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {openStage} from './live-stage.js'

const calm={cover:0,density:15,height:.5,ragged:.5,storm:0,haze:0,veil:0,ripples:0}
for(const cycle of [false,true]){
  const stage=await openStage({cycle,width:960}),{page}=stage
  const utc=+new Date('2026-12-19T22:00')
  try{
    for(const hour of cycle?[12.5,17.9,23]:[22]){
      const r=await page.evaluate(([q,s])=>against.painted(q,s),[{time:20,utc,hour},calm])
      console.log(stage.pack.name,hour,'under a clear sky:',r.off,'of',r.count,'city pixels differ, worst',r.worst)
      assert(r.off<r.count*.0005,'The city changed under a neutral sky')
    }
    // How much brighter each window is with someone home, next to the painting.
    let worst=[Infinity]
    for(const hour of cycle?[0,6.2,7,9,13,17,18.3,19.4]:[22]){
      const gaps=sky=>page.evaluate(q=>windows(q),{time:20,utc,hour,sky})
      const painted=await gaps(calm)
      for(const sky of ['clear','scattered','veiled','broken','storm'])
        (await gaps(sky)).forEach((v,i)=>{const kept=v/painted[i];if(kept<worst[0])worst=[kept,i,sky,hour,v,painted[i]]})
    }
    console.log('Most weakened window:',worst[1],'keeps',Math.round(100*worst[0])+'% of its contrast in',worst[2],'at',worst[3],'('+worst[5].toFixed(1),'to',worst[4].toFixed(1)+')')
    assert(worst[0]>.7,'A lit window looks empty')
    const q={time:95,utc,hour:17.4},other={time:400,utc:utc+9e6,hour:3,levels:[1,0,1]}
    const off=await page.evaluate(([q,o])=>against.itself(q,o),[q,[other,{...other,hour:12}]])
    assert.equal(off,0,'A frame depends on the ones before it')
    console.log('A frame is the same however it is reached')
  }finally{await stage.close()}
}

// The forest. Every lantern reads as lit or dark in all light and weather,
// and a dark one leaves no light behind on the boards.
{
  const stage=await openStage({trail:true,width:960}),{page}=stage,utc=+new Date('2026-12-24T22:00')
  try{
    let worst=[Infinity]
    for(const hour of [0,7,12.5,17,18.5])for(const sky of ['clear','broken','storm'])
      (await page.evaluate(q=>windows(q),{time:20,utc,hour,sky})).forEach((v,i)=>{if(v<worst[0])worst=[v,i,sky,hour]})
    console.log('Faintest lantern:',worst[1],'gains',worst[0].toFixed(0),'in',worst[2],'at',worst[3])
    assert(worst[0]>25,'A lit lantern looks dark')
    const warmth=on=>page.evaluate(on=>{
      const levels=Array(100).fill(0)
      if(on)levels[0]=levels[32]=1
      paint({time:20,utc:+new Date('2026-12-24T22:00'),hour:22,sky:'clear',levels})
      return glowing([1200,640,1420,900])
    },on)
    const [dark,lit]=[await warmth(false),await warmth(true)]
    console.log('Warm light on the boards:',dark.toFixed(1),'with nobody there,',lit.toFixed(1),'with two')
    assert(dark<2 && lit>12)
    const q={time:95,utc,hour:17.4},other={time:400,utc:utc+9e6,hour:3,levels:[1,0,1]}
    assert.equal(await page.evaluate(([q,o])=>against.itself(q,o),[q,[other,{...other,hour:12}]]),0,'A frame depends on the ones before it')
  }finally{await stage.close()}
}

// The installed files in every kind of host.
const host=spawn(process.execPath,['tools/serve.js'],{env:{...process.env,PORT:'51134'},stdio:['ignore','pipe','inherit']})
const browser=await chromium.launch({args:['--use-angle=gl-egl','--enable-gpu','--ignore-gpu-blocklist']})
try{
  await Promise.race([once(host.stdout,'data'),once(host,'exit').then(()=>{throw Error('Loopback unavailable')})])
  async function visit(name,url,live,before){
    const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    if(before)await page.addInitScript(before)
    await page.goto(url)
    await page.waitForSelector('canvas[data-rendered]')
    const kind=()=>page.evaluate(()=>document.querySelector('canvas').getContext('webgl2')?'live':'painted')
    assert.equal(await kind(),live?'live':'painted',name)
    await page.waitForTimeout(400)
    assert.deepEqual(errors,[],name)
    console.log(name+':',live?'live sky':'painted sky')
    return {page,kind,errors}
  }
  const base='http://127.0.0.1:51134/'
  for(const path of ['','cycle/','trail/']){
    const {page,kind,errors}=await visit('Served '+(path||'night'),base+path,true)
    // Suspend can take the GPU away. The scene must come back by itself.
    await page.evaluate(()=>document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
    await page.waitForTimeout(2500)
    assert.equal(await kind(),'live')
    assert.deepEqual(errors,[])
    await page.close()
  }
  console.log('Recovered after losing the GPU')
  await (await visit('Opened from disk',pathToFileURL('dist/Last Train/index.html').href,false)).page.close()
  await (await visit('Forest from disk',pathToFileURL('dist/Lantern Trail/index.html').href,false)).page.close()
  await (await visit('No WebGL2',base+'cycle/',false,()=>{
    const get=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(kind,...rest){return kind==='webgl2'?null:get.call(this,kind,...rest)}
  })).page.close()
  const plain=await chromium.launch({args:['--disable-gpu']}),page=await plain.newPage()
  await page.goto(base)
  await page.waitForSelector('canvas[data-rendered]',{timeout:60000})
  assert(await page.evaluate(()=>!!document.querySelector('canvas').getContext('2d')),'Software drawing should keep the painted sky')
  console.log('No graphics chip: painted sky')
  await plain.close()
}finally{
  await browser.close()
  host.kill()
}
