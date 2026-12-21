import {lighting,sunPainter} from './cycle.js'
import {moonPosition,moonPainter} from './moon.js'
import {shower,aircraft,drips,planeAt} from './weather.js'
import {createVapor} from './vapor.js'
import {createMarks,offsetAt,plan,rock,sparks,tailLamps,trainGleam,createTrainLight} from './train.js'
import {eye,pose,shift} from './cat.js'
import {car,drawCar,flock} from './street.js'
import {screens} from './rooms.js'
import {createSway} from './sway.js'
import {createWind} from './wind.js'
const range=([lo,hi],rng)=>lo+(hi-lo)*rng()
const tau=Math.PI*2

export class Timeline {
  constructor(pack,rng=Math.random){
    this.rng=rng
    this.cues=pack.events.map(event=>({
      event, next:range(event.start,rng), start:null
    }))
  }
  // Ready says whether conditions suit an event. Otherwise it waits.
  at(time,levels,ready){
    const active=[]
    for(const cue of this.cues){
      const e=cue.event
      if(time>=cue.next){
        if(ready && !ready(e)){cue.next=time+30;continue}
        const conflict=this.cues.some(a=>a.start!==null && time-a.start<a.event.duration &&
          (e.excludes?.includes(a.event.kind)||a.event.excludes?.includes(e.kind)))
        // Preserve an upcoming priority event if a long flight would cover it.
        const reserved=this.cues.some(a=>e.excludes?.includes(a.event.kind) &&
          a.next<time+e.duration)
        if(conflict || reserved){cue.next=time+15;continue}
        cue.start=time
        cue.dice=this.rng()
        cue.next=time+e.duration+range(e.repeat,this.rng)
        if(e.panes){
          const eligible=e.panes.filter(p=>levels[p.anchor]>.9)
          cue.pane=eligible[Math.floor(this.rng()*eligible.length)]
        }
      }
      if(e.panes && (!cue.pane || levels[cue.pane.anchor]<.9)) cue.start=null
      if(cue.start!==null && time-cue.start<e.duration)
        active.push({event:e,p:(time-cue.start)/e.duration,pane:cue.pane,dice:cue.dice})
    }
    return active
  }
}

// Preserve the authored light for one session. A shared light carries a
// small extra glow, with diminishing returns and a hard luminance cap.
export function intensity(count){
  return count>0 ? 1+Math.min(.28,.085*Math.log2(count)) : 0
}

export function fade(levels,counts,dt){
  for(let i=0;i<levels.length;i++){
    const d=intensity(counts[i])-levels[i]
    levels[i]+=Math.sign(d)*Math.min(Math.abs(d),dt*(levels[i]>=1 && counts[i]>0 ? .10 : (d>0?1/1.5:1/3)))
  }
}

const smoothly=u=>{const v=Math.min(1,Math.max(0,u));return v*v*(3-2*v)}
function glow(ctx,x,y,r,rgb,k){
  const gradient=ctx.createRadialGradient(x,y,0,x,y,r)
  gradient.addColorStop(0,'rgba('+rgb+','+k+')')
  gradient.addColorStop(1,'rgba('+rgb+',0)')
  ctx.fillStyle=gradient
  ctx.fillRect(x-r,y-r,2*r,2*r)
}

function ambient(c,m,t,levels,shine=1){
  const {x,y,period}=m, phase=t/period
  switch(m.kind){
    case 'beacon': {
      const k=Math.pow(.5-.5*Math.cos(tau*phase),10)
      glow(c,x,y,12,'255,52,91',k*.56)
      c.fillStyle='rgba(255,210,143,'+k+')'
      c.fillRect(x-1,y-3,2,4)
      break
    }
    case 'glint':
      for(let j=0;j<6;j++){
        const f=phase*(1+j*.08)+j*1.62
        const a=(levels[m.anchor]??1)*.35*shine*Math.pow(Math.sin(f),6)
        c.fillStyle=m.anchor===undefined?'rgba(144,184,252,'+a+')':'rgba(255,211,127,'+a+')'
        c.fillRect(x+Math.floor(m.span*((j*.38)%1)+4*Math.sin(f)),y+(j%3)*3,5+j,1.5)
      }
  }
}

function passing(c,art,e,offset,w,h,light,pass){
  const [x,y,r,b]=e.clip
  c.save()
  c.beginPath()
  c.moveTo(x,y)
  for(const [px,py] of e.edge)c.lineTo(px,py)
  c.lineTo(x,b)
  c.closePath()
  c.clip()
  // Two iron bars of the foreground service ladder stay in front.
  c.beginPath()
  for(const [dx,dy,a,b] of e.gaps)c.rect(x+dx,y+dy,a,b)
  c.clip()
  c.translate(offset,pass.bob)
  c.beginPath()
  for(const [px,py] of e.path)c.lineTo(px,py)
  c.closePath()
  c.clip()
  // Lights blend in by the hour. The rear face is kept under the rail strip.
  const body=prefix=>{
    c.drawImage(art[prefix+'city'],0,0,w,h)
    if(!pass.away)return
    const [l,t,right,bottom]=e.rear
    c.drawImage(art[prefix+'rail'],0,b-y,right-l,bottom-t,l,t,right-l,bottom-t)
  }
  body(light?.from||'')
  if(light?.amount){
    c.globalAlpha=light.amount
    body(light.to)
    c.globalAlpha=1
  }
  const [tx,ty]=e.tail
  if(pass.away)tailLamps(c,e)
  else{
    c.fillStyle='#ec8c79'
    c.fillRect(tx,ty,3,2)
    glow(c,tx,ty,6,'255,85,46',.35)
  }
  c.restore()
  const [lx,ly]=e.light
  if(!pass.away && lx+offset>x && lx+offset<r)glow(c,lx+offset,ly,18,'255,167,73',.19)
}

function perform(c,{event:e,p,pane}){
  if(e.kind==='meteor'){
    for(let i=0;i<=40;i++){
      const u=(1.32*p-i*.008)
      if(u<0 || u>1)continue
      const a=.86*(1-i/41)*Math.sin(Math.PI*u)
      c.fillStyle='rgba(204,222,255,'+a+')'
      const x=Math.round(e.from[0]+(e.to[0]-e.from[0])*u)
      const y=Math.round(e.from[1]+(e.to[1]-e.from[1])*u)
      c.fillRect(x,y,i<3?3:2,i<3?2:1)
    }
  } else if(e.kind==='blink'){
    const [x,y]=e.at
    c.fillStyle='#090b1b'
    c.fillRect(x-3,y-1,6,2)
    if(p<.25 || p>.75){ c.fillStyle='#827047'; c.fillRect(x-2,y-1,1,1) }
  } else if(e.kind==='shadow'){
    const [first,last]=pane.rects
    const x=first[0]-12+p*(last[2]-first[0]+24), y=first[3]-14
    c.save()
    c.beginPath()
    for(const [l,t,r,b] of pane.rects)c.rect(l,t,r-l,b-t)
    c.clip()
    c.fillStyle='rgba(32,17,34,'+(.46*Math.sin(Math.PI*p))+')'
    c.translate(Math.round(x),Math.round(y+Math.sin(9*Math.PI*p)))
    c.beginPath()
    c.rect(-4,-7,8,9);c.rect(-5,-5,10,5);c.rect(-3,2,6,4)
    c.rect(-7,5,15,15);c.rect(-9,7,19,16)
    c.fill()
    c.restore()
  }
}

const still={murk:0,rain:0,wet:1,drip:0,mist:0}
// Keep the stationary exposure in a separate buffer. At rest only the
// small moving rectangles are restored each tick, even on a 4K screen.
function surface(w,h){
  const out=document.createElement('canvas')
  out.width=w
  out.height=h
  return out
}

// With cut-out plates in the art, the sky is left transparent for a live one.
export function createRenderer(canvas,buffer,pack,art,makeCanvas=surface,wind=createWind(pack.wind)){
  const open=!!art.cut
  const c=canvas.getContext('2d',{alpha:open})
  const s=buffer.getContext('2d',{alpha:open})
  const [w,h]=pack.size
  const sx=canvas.width/w,sy=canvas.height/h
  const sun=!open && pack.cycle && sunPainter(makeCanvas,art.sky,sx,sy)
  const drawMoon=!open && pack.cycle?.moon && moonPainter(makeCanvas,art.sky,sx,sy,pack.cycle.moon)
  let light,lastHour,moon,lastSecond
  let previous=[],dirty=[],initial=true,restored=null
  const plumes=pack.motions.filter(m=>m.kind==='vapor').map(m=>createVapor(m,sx,sy,wind))
  const sway=pack.plants && art.plants && createSway(pack.plants,art,wind,sx,sy,makeCanvas,pack.wind?.seed)
  const otherMotions=pack.motions.filter(m=>m.kind!=='vapor')
  // A breeze over standing water is what makes it glitter.
  const ripple=otherMotions.map(m=>m.kind==='glint' && pack.wind?wind({x:m.x,distance:10}):null)
  const train=pack.events.find(e=>e.kind==='passage')
  const trainLight=train && createTrainLight(train,pack.size,makeCanvas)
  const marks=open && train && art.surface && createMarks(train,art.surface,sx,sy,makeCanvas)
  function saveRect(x,y,r,b){
    const a=Math.max(0,Math.floor(x*sx)),d=Math.max(0,Math.floor(y*sy))
    const width=Math.min(canvas.width,Math.ceil(r*sx))-a
    const height=Math.min(canvas.height,Math.ceil(b*sy))-d
    dirty.push([a,d,width,height])
  }
  function exposure(s,prefix,levels,opening){
    if(open){
      const cut=art[prefix+'cut'],{width,height}=canvas,rest=height-cut.height
      s.clearRect(0,0,width,height)
      s.drawImage(cut,0,0)
      s.drawImage(art[prefix+'city'],0,cut.height,width,rest,0,cut.height,width,rest)
    }else s.drawImage(art[prefix+'city'],0,0)
    if(train && !opening){
      const [x,y,r,b]=train.clip
      s.drawImage(art[prefix+'rail'],0,0,r-x,b-y,x*sx,y*sy,(r-x)*sx,(b-y)*sy)
    }
    for(const [i,[u,v,a,b,x,y]] of pack.tiles.entries()){
      if(levels[i]>=1){
        if(levels[i]>1){
          const [l,t,r,bottom]=pack.anchors[i]
          s.save()
          s.globalAlpha=1
          s.globalCompositeOperation='screen'
          s.scale(sx,sy)
          glow(s,(l+r)/2,(t+bottom)/2,Math.max(r-l,bottom-t)*.96,'255,172,84',levels[i]-1)
          s.restore()
        }
        continue
      }
      s.globalAlpha=1-levels[i]
      s.drawImage(art[prefix+'shadows'],u,v,a,b,x,y,a,b)
    }
    s.globalAlpha=1
  }
  // Air is what the weather is doing to everything outdoors.
  function render(time,levels,events=[],hour,utcMs,air=still){
    // The still picture, train and all. In any other light the train is drawn
    // like every later one, or it would show through itself.
    const opening=time===0 && !(open && pack.cycle && lighting(pack.cycle,hour))
    let changed=false
    if(drawMoon && utcMs===undefined)utcMs=Date.now()
    const clockMoved=hour!==lastHour
    if(pack.cycle && clockMoved){
      const next=lighting(pack.cycle,hour)
      changed=light?.from!==next?.from || light?.to!==next?.to ||
        light?.amount!==next?.amount || !!sun && (!!next?.sun || !!light?.sun)
      lastHour=hour
      light=next
    }
    if(drawMoon && (opening || initial || clockMoved || lastSecond!==Math.floor(utcMs/1000))){
      const next=moonPosition(pack.cycle,hour,utcMs,light?.daylight||0)
      changed=changed || !!moon || !!next
      moon=next
      lastSecond=Math.floor(utcMs/1000)
    }
    if(initial || opening || changed || levels.some((l,i)=>l!==previous[i])){
      exposure(s,light?.from||'',levels,opening)
      if(light?.amount){
        // The display is scratch space until the composed frame is ready.
        // Blend complete exposures so partially lit glass and reflections
        // use identical weights without an extra full-size render target.
        exposure(c,light.to,levels,opening)
        s.globalAlpha=light.amount
        s.drawImage(canvas,0,0)
        s.globalAlpha=1
      }
      if(sun && light?.sun)sun(s,light)
      if(moon)drawMoon(s,moon)
      sway?.clear(s)
      previous=Array.from(levels)
      if(open)c.clearRect(0,0,canvas.width,canvas.height)
      c.drawImage(buffer,0,0)
      initial=opening
      restored=null
    }else{
      for(const rect of dirty){
        if(open)c.clearRect(...rect)
        c.drawImage(buffer,...rect,...rect)
      }
      restored=dirty
    }
    dirty=[]
    const run=events.find(a=>a.event===train)
    const around={rain:air.rain,train:null,watch:0}
    if(run){
      // Its middle, while any of it is in the gap.
      const {away}=plan(run.dice)
      around.train=965+offsetAt(train,run.p,away)
      around.watch=smoothly(Math.min(run.p-.04,.97-run.p)*9)
    }
    if(sway){
      for(const area of sway.bounds)saveRect(...area)
      sway.draw(c,time,light,levels,around)
    }
    for(const plume of plumes){
      saveRect(...plume.bounds)
      plume.draw(c,time,light,pack.cycle?.steam)
    }
    if(marks)marks.place(null)
    render.flyers=undefined
    if(opening)return
    c.save()
    c.scale(sx,sy)
    // The reference shows the first train already halfway across.
    if(train && (time<train.opening || run)){
      const pass=run ? plan(run.dice) : {away:false,spark:null,seed:3}
      const dx=run ? offsetAt(train,run.p,pass.away) : time*train.to/train.opening
      const [l,t,r,b]=train.clip,offset=Math.round(dx*sx)/sx
      pass.bob=Math.round(rock(dx,pass.seed)*smoothly(run?1:time/3)*sy)/sy
      saveRect(l-20,t-50,r+20,b+28)
      // The light comes into the gap before the train and leaves after it.
      const shine=smoothly(run?Math.min(run.p,1-run.p)*12:Math.min(1,time/2,(train.opening-time)/1.5))
      trainLight(c,buffer,offset,pass,{murk:air.murk,day:light?.daylight||0},shine)
      passing(c,art,train,offset,w,h,light,pass)
      if(marks)marks.place(offset)
      if(run)sparks(c,train,offset,run.p,pass)
      for(const [x,y,span] of train.gleams)saveRect(x-2,y-2,x+span+14,y+14)
      trainGleam(c,train,offset,time,air.wet,light?.daylight||0)
    }
    if(open && air.drip>0)for(const [x,y,d] of drips(pack.sky.drips,time,air.drip)){
      saveRect(x-2,y-d-2,x+2,y+2)
      c.fillStyle='rgba(190,212,255,.5)'
      c.fillRect(x-.6,y-d,1.2,d)
    }
    if(pack.screens)screens(c,pack.screens,levels,pack.wind.seed,time,light?.daylight||0,saveRect)
    if(pack.street && open){
      const passing=car(pack.wind.seed,time,hour)
      if(passing){
        for(const arch of pack.street.arches)saveRect(Math.min(...arch.map(p=>p[0])),Math.min(...arch.map(p=>p[1])),
          Math.max(...arch.map(p=>p[0])),Math.max(...arch.map(p=>p[1])))
        drawCar(c,pack.street,passing,light?.daylight||0,air.murk)
      }
    }
    for(const [n,m] of otherMotions.entries()){
      saveRect(m.x-22,m.y-(m.h||0)-20,m.x+(m.dx||m.span||0)+30,m.y+21)
      const gust=ripple[n]?.(time).strength
      ambient(c,m,time,levels,gust===undefined || !open?1:Math.min(1.5,.35+.65*gust)*smoothly((air.wet-.15)/.4))
    }
    if(open)render.flyers={}
    for(const a of events){
      const e=a.event
      // With a live sky these belong to it, so clouds can pass in front.
      if(open && e.kind==='aircraft'){render.flyers.plane=planeAt(e,a.p);continue}
      if(open && e.kind==='meteor'){
        const u=Math.min(1.2,1.3*a.p)
        render.flyers.meteor=[e.from[0]+(e.to[0]-e.from[0])*u,e.from[1]+(e.to[1]-e.from[1])*u,
          (e.from[0]-e.to[0])*.3,(e.from[1]-e.to[1])*.3,.9*Math.sin(Math.PI*a.p)*(1-(light?.daylight||0))]
        continue
      }
      if(e.kind==='birds'){
        if(open)render.flyers.birds=flock(a.dice,a.p,e.duration)
        continue
      }
      if(e.kind==='passage' || e.kind==='shower')continue
      if(e.kind==='aircraft'){
        const x=e.from[0]+a.p*(e.to[0]-e.from[0])
        const y=e.from[1]+a.p*(e.to[1]-e.from[1])
        saveRect(x-9,y-6,x+9,y+6)
        aircraft(c,e,a.p)
        continue
      }
      if(e.kind==='meteor')saveRect(e.to[0]-5,e.from[1]-5,e.from[0]+5,e.to[1]+5)
      if(e.kind==='blink'){
        saveRect(e.at[0]-9,e.at[1]-9,e.at[0]+9,e.at[1]+9)
        // The eyelid goes where the head does.
        const [dx,dy]=sway && pack.wind?shift(pose(pack.wind.seed+900,time,around),...eye):[0,0]
        c.save()
        c.translate(Math.round(dx*sx)/sx,Math.round(dy*sy)/sy)
        perform(c,a)
        c.restore()
        continue
      }
      if(a.pane)for(const rect of a.pane.rects)saveRect(...rect)
      if(e.kind==='meteor' && light){
        c.globalAlpha=1-light.daylight
        perform(c,a)
        c.globalAlpha=1
      }else perform(c,a)
    }
    const rain=events.find(a=>a.event.kind==='shower')
    if(rain){
      dirty=[]
      saveRect(0,0,w,h)
      shower(c,rain.event,rain.p,pack.size,levels)
    }
    c.restore()
  }
  // Pieces of the lighting map that move with the picture.
  render.patches=[...sway?.patches||[],...marks?[marks]:[]]
  // What the last frame changed: put back from the still picture, then drawn
  // over, mostly in the same places. Nothing means all of it.
  Object.defineProperty(render,'changed',{get:()=>restored &&
    [...new Map([...restored,...dirty].map(r=>[r.join(),r])).values()]})
  return render
}
