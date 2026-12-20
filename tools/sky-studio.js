// A browser page that composites the live sky behind the cut-out city.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {pack} from '../scenes/last-train-cycle/pack.js'
import {skyAt} from '../scenes/last-train-cycle/bake.js'
import {cutSky,skyMask} from '../scenes/last-train/cutout.js'

const W=3840,H=2160,cache='dist/sky-study',plates='dist/Last Train Cycle/'
async function cutPlates(){
  await mkdir(cache,{recursive:true})
  const pixels=async file=>{
    const canvas=createCanvas(W,H),c=canvas.getContext('2d')
    c.drawImage(await loadImage(file),0,0)
    return {canvas,c,data:c.getImageData(0,0,W,H)}
  }
  const original=await pixels('dist/Last Train/city.png')
  const mask=skyMask(original.data.data,W,H,W/pack.size[0],H/pack.size[1],skyAt)
  for(const name of ['','dawn','day','dusk']){
    const {canvas,c,data}=await pixels(plates+name+'city.png')
    cutSky(data.data,W,mask)
    c.clearRect(0,0,W,H)
    c.putImageData(data,0,0)
    await writeFile(cache+'/'+name+'city.png',await canvas.encode('png'))
    await writeFile(cache+'/'+name+'rail.png',await readFile(plates+name+'rail.png'))
  }
}

export async function openStudio({width=W,height=H,train=true}={}){
  await cutPlates()
  const bundle=(await build({stdin:{contents:"export {createSky} from './engine/sky.js'",resolveDir:process.cwd()},
    bundle:true,format:'iife',globalName:'live',write:false})).outputFiles[0].text
  const browser=await chromium.launch({args:['--use-angle=gl-egl','--enable-gpu','--ignore-gpu-blocklist']})
  const page=await browser.newPage()
  page.on('console',m=>console.error(m.text()))
  await page.route('http://study.test/**',async route=>{
    const file=new URL(route.request().url()).pathname.slice(1)
    if(!file)return route.fulfill({contentType:'text/html',body:'<!doctype html>'})
    return route.fulfill({contentType:'image/png',body:await readFile(cache+'/'+file)})
  })
  await page.goto('http://study.test/')
  await page.addScriptTag({content:bundle})
  await page.evaluate(async({W,H,width,height,size,anchors,clip})=>{
    const make=(w=W,h=H)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c}
    const load=async name=>{const image=new Image();image.src='/'+name+'.png';await image.decode();return image}
    const sx=W/size[0],sy=H/size[1],art={}
    for(const name of ['','dawn','day','dusk']){
      const plate=make(),c=plate.getContext('2d')
      c.drawImage(await load(name+'city'),0,0)
      if(clip){const [l,t,r,b]=clip;c.drawImage(await load(name+'rail'),l*sx,t*sy,(r-l)*sx,(b-t)*sy)}
      art[name]=plate
    }
    const gl=make(),render=live.createSky(gl,size),city=make(),s=city.getContext('2d')
    const flat=make(width,height),c=flat.getContext('2d')
    c.imageSmoothingQuality='high'
    window.frame=async(state,type='image/png',label='')=>{
      state.climate.rows=Float32Array.from(state.climate.rows)
      render(state)
      s.globalCompositeOperation='copy'
      s.drawImage(art[state.light?.from||''],0,0)
      s.globalCompositeOperation='source-over'
      if(state.light?.amount){s.globalAlpha=state.light.amount;s.drawImage(art[state.light.to],0,0);s.globalAlpha=1}
      // Stand-in for the step where the city answers to the weather.
      const storm=state.climate.storm
      c.drawImage(gl,0,0,width,height)
      c.filter='saturate('+(1-.5*storm)+') brightness('+(1-.2*storm)+')'
      c.drawImage(city,0,0,width,height)
      c.filter='none'
      c.globalAlpha=.8*storm
      for(const [l,t,r,b] of anchors)c.drawImage(city,l*sx,t*sy,(r-l)*sx,(b-t)*sy,
        l*width/size[0],t*height/size[1],(r-l)*width/size[0],(b-t)*height/size[1])
      c.globalAlpha=1
      if(label){
        c.font='600 '+Math.round(height/42)+'px system-ui, sans-serif'
        c.fillStyle='rgba(8,10,28,.55)'
        c.fillRect(width*.018,height*.938,c.measureText(label).width+height*.026,height*.04)
        c.fillStyle='#fff'
        c.fillText(label,width*.018+height*.013,height*.966)
      }
      const blob=await new Promise(done=>flat.toBlob(done,type,.95))
      const reader=new FileReader()
      return new Promise(done=>{reader.onload=()=>done(reader.result.split(',')[1]);reader.readAsDataURL(blob)})
    }
  },{W,H,width,height,size:pack.size,anchors:pack.anchors,clip:train?null:pack.events.find(e=>e.kind==='passage').clip})
  return {
    async shoot(state,type,label){
      // Typed arrays do not survive the trip into the page.
      const plain={...state,rows:[...state.rows],climate:{...state.climate,rows:[...state.climate.rows]}}
      return Buffer.from(await page.evaluate(([s,t,l])=>frame(s,t,l),[plain,type,label]),'base64')
    },
    close:()=>browser.close()
  }
}
