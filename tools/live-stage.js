// Runs the real live view in Chromium and photographs any moment of it.
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {readFile} from 'node:fs/promises'
import {localHour} from '../engine/cycle.js'

export const W=3840,H=2160
export async function openStage({cycle=false,trail=false,width=W,effects={},scissor}={}){
  const base=trail?'dist/Lantern Trail/':cycle?'dist/Last Train Cycle/':'dist/Last Train/'
  const pack=trail?structuredClone((await import('../scenes/lantern-trail/pack.js')).pack):JSON.parse(await readFile(cycle?'dist/cycle.json':'dist/layout.json'))
  Object.assign(pack.sky.effects,effects)
  const bundle=(await build({stdin:{contents:`export * from '${trail?'./scenes/lantern-trail/live.js':'./engine/live.js'}';export * from './engine/world.js'
    export * from './engine/scene.js'${trail?";export {createRenderer} from './scenes/lantern-trail/render.js'":''};export {steady,skies,climate} from './engine/climate.js'`,resolveDir:process.cwd()},
    bundle:true,format:'iife',globalName:'app',write:false})).outputFiles[0].text
  const browser=await chromium.launch({args:['--use-angle=gl-egl','--enable-gpu','--ignore-gpu-blocklist','--enable-gpu-rasterization']})
  const page=await browser.newPage()
  page.on('console',m=>console.error(m.text()))
  page.on('pageerror',e=>console.error(e))
  await page.route('http://stage.test/**',async route=>{
    const file=new URL(route.request().url()).pathname.slice(1)
    if(!file)return route.fulfill({contentType:'text/html',body:'<!doctype html>'})
    return route.fulfill({contentType:'image/png',body:await readFile(base+file)})
  })
  await page.goto('http://stage.test/')
  await page.addScriptTag({content:bundle})
  const info=await page.evaluate(async({pack,width,W,H})=>{
    const make=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c}
    const load=async names=>Object.fromEntries(await Promise.all(names.map(async n=>{
      const image=new Image();image.src='/'+n+'.png';await image.decode();return [n,image]})))
    const places=pack.lamps?pack.lamps.map(([x,y,w,h])=>[x-w*.35,y-h*.35,x+w*.35,y+h*.35]):pack.anchors
    const art=await load(pack.textures),canvas=make(W,H),world=app.createWorld(pack)
    const began=performance.now()
    const live=await app.createLive(canvas,pack,load,make)
    // The city's own canvases, drawn as the live view draws them.
    const city=live.make||make
    const draw=app.createRenderer(live.city,live.buffer,pack,{...art,...live.art},city,world.wind)
    const flat=make(width,width*9/16),f=flat.getContext('2d')
    f.imageSmoothingQuality='high'
    // What is wanted: elapsed seconds, instant, local hour, occupancy, and
    // optionally a fixed sky and running events as [kind, progress]. The
    // third leaf event is leaf#2.
    window.paint=({time=20,utc,hour,levels,sky,seed=1,events=[],air,detail})=>{
      const on=levels?pack.anchors.map((_,i)=>levels[i]??0):pack.anchors.map(()=>1)
      const running=events.map(([kind,p,dice=.1,pane])=>{const [name,nth]=kind.split('#'),event=pack.events.filter(e=>e.kind===name)[+nth||0];return {event,p,dice,pane:event.panes?.[pane||0]}})
      const state=world.at(hour,utc,time)
      // A fixed sky leaves the painted, wet roofs unless told otherwise.
      if(sky){
        state.climate=app.steady(typeof sky==='string'?app.skies[sky]:sky,seed)
        state.air={rain:0,wet:1,murk:0,drip:0,mist:0}
      }
      Object.assign(state.air,air)
      draw(time,on,running,pack.cycle?hour:undefined,pack.cycle?utc:undefined,state.air)
      live.present(state,draw.patches,draw.flyers,detail,draw.changed)
      return state
    }
    window.photo=async(q,type)=>{
      paint(q)
      const z=W/pack.size[0],[l,t,r]=q.crop||[0,0,pack.size[0]]
      f.imageSmoothingEnabled=!q.crop
      f.drawImage(canvas,l*z,t*z,r*z,r*z*9/16,0,0,flat.width,flat.height)
      if(q.label){
        const u=flat.height/42
        f.font='600 '+Math.round(u)+'px system-ui, sans-serif'
        f.fillStyle='rgba(8,10,28,.55)'
        f.fillRect(u,flat.height-2.6*u,f.measureText(q.label).width+u*1.1,u*1.7)
        f.fillStyle='#fff'
        f.fillText(q.label,u*1.55,flat.height-1.4*u)
      }
      const blob=await new Promise(done=>flat.toBlob(done,type,.95)),reader=new FileReader()
      return new Promise(done=>{reader.onload=()=>done(reader.result.split(',')[1]);reader.readAsDataURL(blob)})
    }
    // Compare whole frames inside the page. Returns how many pixels differ
    // by more than a hair, skipping any the filter rejects.
    const pads=[0,1].map(()=>make(W,H).getContext('2d',{willReadFrequently:true}))
    const read=(i,source)=>{pads[i].clearRect(0,0,W,H);pads[i].drawImage(source,0,0);return pads[i].getImageData(0,0,W,H).data}
    // Cut-outs at rest against the same city without any, plant by plant.
    window.still=(level,hour)=>{
      const levels=pack.anchors.map(()=>level),utc=Date.UTC(2026,11,20),shots=[]
      for(const plants of [undefined,pack.plants]){
        const c=make(W,H),r=app.createRenderer(c,make(W,H),{...pack,plants},art,make)
        r(0,levels,[],pack.cycle?hour:undefined,pack.cycle?utc:undefined)
        shots.push(read(shots.length,c))
      }
      return Object.fromEntries(pack.plants.map(({shape,sheet:[,,w,h,x,y]})=>{
        let worst=0,off=0
        for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){
          let d=0
          for(let k=0;k<3;k++)d=Math.max(d,Math.abs(shots[0][4*(j*W+i)+k]-shots[1][4*(j*W+i)+k]))
          if(d>6)off++
          worst=Math.max(worst,d)
        }
        return [shape,+(100*off/w/h).toFixed(2)]
      }))
    }
    window.against={
      painted(q,still){
        // Drawn the way the live view draws its city, so only the sky differs.
        const c=city(W,H),old=app.createRenderer(c,city(W,H),pack,art,city)
        const levels=pack.anchors.map(()=>1)
        // Two frames, since the first is the opening one.
        old(0,levels,[],q.hour,q.utc);old(q.time,levels,[],q.hour,q.utc)
        paint({...q,sky:still})
        const a=read(0,c),b=read(1,canvas)
        const cutout=read_(live.art.cut),map=read_(live.art.surface),w=W/2
        const masts=pack.plants.filter(p=>p.sky).map(p=>p.sheet)
        let worst=0,off=0,count=0
        for(let y=0;y<H;y++)for(let x=0;x<W;x++){
          const i=4*(y*W+x)
          if(y<live.art.cut.height && cutout[i+3]<255)continue
          if(map[4*((y>>1)*w+(x>>1))+1])continue
          // Sky shows wherever a mast has leaned away.
          if(masts.some(([,,w,h,l,t])=>x>=l && x<l+w && y>=t && y<t+h))continue
          let d=0
          for(let k=0;k<3;k++)d=Math.max(d,Math.abs(a[i+k]-b[i+k]))
          count++;worst=Math.max(worst,d);if(d>2)off++
        }
        return {count,worst,off}
      },
      itself(q,others){
        paint(q)
        const a=read(0,canvas).slice()
        for(const o of others)paint(o)
        paint(q)
        const b=read(1,canvas)
        let off=0
        for(let i=0;i<a.length;i++)if(Math.abs(a[i]-b[i])>1)off++
        return off
      }
    }
    function read_(image){const c=make(image.width,image.height).getContext('2d');c.drawImage(image,0,0);return c.getImageData(0,0,image.width,image.height).data}
    // Mean brightness of each resident's window, lit and empty.
    window.windows=q=>{
      const look=on=>{
        paint({...q,levels:pack.anchors.map(()=>on)})
        read(0,canvas)
        return places.map(([l,t,r,b])=>{
          const s=W/pack.size[0],d=pads[0].getImageData(l*s,t*s,(r-l)*s,(b-t)*s).data
          let n=0
          for(let i=0;i<d.length;i+=4)n+=d[i]
          return 4*n/d.length
        })
      }
      const on=look(1),off=look(0)
      return on.map((v,i)=>v-off[i])
    }
    // How much redder than blue one part of the picture is.
    window.glowing=([l,t,r,b])=>{
      const s=W/pack.size[0]
      read(0,canvas)
      const d=pads[0].getImageData(l*s,t*s,(r-l)*s,(b-t)*s).data
      let n=0
      for(let i=0;i<d.length;i+=4)n+=Math.max(0,d[i]-d[i+2])
      return 4*n/d.length
    }
    window.speed=(q,n=60)=>{
      const cost=[[],[]]
      for(let i=0;i<n+5;i++){
        const a=performance.now()
        paint({...q,time:20+i/30,utc:q.utc+i*33})
        const b=performance.now()
        live.sync()
        if(i>4){cost[0].push(b-a);cost[1].push(performance.now()-a)}
      }
      return cost.map(v=>v.sort((a,b)=>a-b)).map(v=>[v[n>>1],v[Math.floor(n*.95)]].map(x=>+x.toFixed(2)))
    }
    return live.info+', ready in '+Math.round(performance.now()-began)+' ms'
  },{pack,width,W,H})
  const complete=q=>({utc:+new Date('2026-12-19T22:00'),...q,hour:q.hour??localHour(new Date(q.utc??'2026-12-19T22:00'))})
  return {
    pack,info,page,
    async shoot(q,type='image/png'){return Buffer.from(await page.evaluate(([q,t])=>photo(q,t),[complete(q),type]),'base64')},
    speed:(q,n)=>page.evaluate(([q,n])=>speed(q,n),[complete(q),n]),
    close:()=>browser.close()
  }
}
