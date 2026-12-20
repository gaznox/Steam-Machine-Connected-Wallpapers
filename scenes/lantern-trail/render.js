import {drawMoth,firefly,moths} from './critters.js'
import {createDeer,rustle,visit} from './deer.js'
import {raft,trip} from './stream.js'
import {leaf,leafAfloat,leafAt,notice,leafEvents,metres} from './leaves.js'
import {carried} from './breeze.js'
import {createBeams} from './beams.js'
import {blink} from './presence.js'
import {drips,shower,showerStrength} from '../../engine/weather.js'
import {lunarPhase} from '../../engine/moon.js'
const {sin,cos,PI}=Math
const fract=n=>n-Math.floor(n)
const smooth=n=>{const v=Math.min(1,Math.max(0,n));return v*v*(3-2*v)}
const falls=[[548,583,19,25],[603,641,16,30],[681,710,45,30],[785,790,42,29]]
function glow(g,x,y,w,h,color,strength){
  g.save()
  g.translate(x,y)
  g.scale(w,h)
  const gradient=g.createRadialGradient(0,0,0,0,0,1)
  gradient.addColorStop(0,'rgba('+color+','+strength+')')
  gradient.addColorStop(1,'rgba('+color+',0)')
  g.fillStyle=gradient
  g.fillRect(-1,-1,2,2)
  g.restore()
}
const rain={duration:300,wind:.13,layers:[{count:560,speed:268,length:8,alpha:.105},{count:240,speed:384,length:11,alpha:.16}],pools:[[1318,717,115],[1140,873,195],[535,613,54],[710,751,40]]}
export function createRenderer(canvas,buffer,pack,art,makeCanvas,wind){
  // With the live light only what moves is drawn here, over nothing.
  const open=!!art.map
  const g=canvas.getContext('2d',{alpha:open}),s=buffer.getContext('2d',{alpha:open})
  const sx=canvas.width/1672,sy=canvas.height/941
  const drawBeams=!open && createBeams(canvas,art.canopy)
  const drawDeer=open && createDeer(makeCanvas)
  let prior,last,old=[]
  const airs=new Map(wind?leafEvents.map(e=>[e.seed,wind({x:e.x,distance:metres(e.size)})]):[])
  const bugs=pack.anchors.flatMap((a,slot)=>a.kind==='firefly'?[{i:a.index,slot}]:[])
  return function render(t,levels,events,hour,utc,air){
    const day=smooth((hour-5)/2)*smooth((20-hour)/2)
    const night=1-day
    const wet=events.find(a=>a.event.kind==='rain')
    const cover=open?air?.rain||0:wet?showerStrength(wet.p):0
    if(open)render.flyers={levels,hour,utc,cover,wind,leaves:[],bugs:[],rustle:null}
    if(open)g.clearRect(0,0,canvas.width,canvas.height)
    else if(last!==hour || prior!==cover || !t || pack.lamps.some((_,i)=>old[i*8]!==levels[i*8])){
      last=hour
      prior=cover
      old=levels.slice()
      s.drawImage(art.bare,0,0)
      s.globalAlpha=night
      if(night)s.drawImage(art.night,0,0)
      // Light mirrored on the boards goes with the lantern it came from.
      s.globalCompositeOperation='lighter'
      for(const [n,i] of [4,0].entries()){
        const w=art.shine.width/2,h=art.shine.height
        s.globalAlpha=Math.min(1,levels[i*8])*(1-.55*night)
        s.drawImage(art.shine,n*w,0,w,h,Math.round(pack.mirror[0]*sx),Math.round(pack.mirror[1]*sy),w,h)
      }
      s.globalCompositeOperation='source-over'
      s.globalAlpha=1
      s.save()
      s.scale(sx,sy)
      drawBeams(s,hour,utc,day,cover)
      if(night)glow(s,580,326,440,510,'129,165,245',night*.23*lunarPhase(utc).lit)
      if(day && hour>9 && hour<16){
        s.fillStyle='rgba(92,151,168,'+(.135*sin(PI*(hour-9)/7))+')'
        s.fillRect(0,0,1672,941)
      }
      for(const [i,[x,y,w,h]] of pack.lamps.entries()){
        const value=levels[i*8]
        if(!value)continue
        s.globalAlpha=Math.min(value,1)
        const size=Math.max(w,14)
        glow(s,x,y,size*1.9,size*1.6,'255,139,53',(.19+.25*night)*value)
        glow(s,i===0?1330:x-w*.2,i===0?828:y+h*2,size*1.1,size*.32,'255,155,66',(.2+.24*night)*value)
        s.drawImage(art.lamps,(x-w)*sx,(y-h)*sy,2*w*sx,2*h*sy,x-w,y-h,2*w,2*h)
        s.globalAlpha=1
      }
      s.restore()
    }
    if(!open)g.drawImage(buffer,0,0)
    g.save()
    g.scale(sx,sy)
    if(!open)for(const [x,y,w,h] of falls){
      for(let j=0;j<28;j++){
        const f=fract(t*(1.32+.42*fract(j*.318))+j*.618)
        const px=x+Math.floor((fract(j*.386)-.5)*w)
        g.fillStyle='rgba(211,229,255,'+((.17+.15*day)*sin(PI*f))+')'
        g.fillRect(px,Math.floor(y+h*f*f),1,1+Math.floor(f*6))
        g.fillRect(px+Math.floor(3*sin(j+t*3)),y+h+Math.floor(2*cos(j)),3,1)
      }
    }
    // Small fronds at the edge of the foreground. The roots remain fixed.
    if(!open)for(const [x,y,d] of [[72,934,1],[1610,927,-1],[153,945,-1]]){
      const sway=sin(t*.68+x)*2+sin(t*1.24)*.7
      for(let j=0;j<20;j++){
        const f=j/20
        const px=x+d*(69*f+sway*f*f),py=y-88*f+30*f*f
        g.fillStyle='rgb('+[85-61*night,87-47*night,50+18*night].join(',')+')'
        g.fillRect(Math.round(px),Math.round(py),4,5)
        for(const sign of [-1,1]){
          g.save()
          g.translate(Math.round(px),Math.round(py))
          g.rotate(-.72+sign*.94)
          g.fillStyle='rgb('+[108+6*sign-78*night,110+7*sign-60*night,57+24*night].join(',')+')'
          g.fillRect(0,-1,Math.round(14*sin(PI*f))+2,3)
          g.restore()
        }
      }
    }
    // Roofs, moss and boughs go on dripping after the rain has passed.
    const drip=open?Math.max(0,((air?.drip||0)-.25)/.75):0
    if(drip>0){
      g.fillStyle='rgba('+(day>.5?'226,234,246,':'150,180,238,')+(.42+.18*day)+')'
      for(const [x,y,length] of drips(pack.ledges,t,drip))g.fillRect(Math.round(x),y,1,length)
    }
    for(const {i,slot} of bugs){
      const pulse=blink(i,t)*levels[slot]
      if(!pulse)continue
      const [x,y,size]=firefly(i,t)
      g.globalAlpha=Math.min(1,pulse)
      const halo=13*Math.max(.8,size)
      glow(g,x,y,halo,halo,'222,244,97',.48)
      g.fillStyle='#fffbb2'
      const dot=size>1.1?4:3
      g.fillRect(Math.round(x)-1,Math.round(y)-1,dot,dot)
      if(open)render.flyers.bugs.push([x,y,Math.min(1,pulse),size])
    }
    if(open && night>.3)for(const moth of moths(pack.lamps,levels,t,night,cover))drawMoth(g,moth,night)
    g.globalAlpha=1
    for(const {event:e,p} of events){
      if(e.kind==='rain'){if(!open)shower(g,rain,p,pack.size,levels);continue}
      g.save()
      g.globalAlpha=sin(PI*p)
      if(e.kind==='owl' && !open){
        const lids=smooth(p*10)*smooth((1-p)*10)
        for(const [x,y] of [[286.5,157],[309,160]]){
          g.fillStyle='#3e251f'
          g.beginPath()
          g.ellipse(x,y,6,6*lids,0,0,2*PI)
          g.fill()
          g.fillStyle='#f5d2a2'
          g.fillRect(x-3,y-3,2,2)
        }
      }
      if(e.kind==='leaf'){
        // It goes wherever the wind has been blowing since it let go.
        const went=airs.has(e.seed)?carried(airs.get(e.seed),t-p*e.duration,t):p*e.duration*.8
        const carry=went*e.size*.55
        leaf(g,e,p,t,day,carry)
        // The owl follows those that fall close to it.
        const place=leafAt(e,p,t,carry),near=smooth(notice(e,p,place))
        if(open && near>0)render.flyers.leaves.push({x:place[0],y:place[1],near})
      }
      if(e.kind==='raft'){
        const [x,y]=raft(p*trip),size=4+5*smooth((y-575)/250)
        g.globalAlpha=Math.min(1,p*14,(1-p)*9)
        leafAfloat(g,x,y,size,.5*t+2*sin(.7*t),day)
      }
      if(e.kind==='deer' && drawDeer){drawDeer(g,p*visit,day);render.flyers.rustle=rustle(p*visit)}
      if(e.kind==='butterfly' && day){
        g.globalAlpha*=day*(1-cover)
        g.translate(410+p*510,541+44*sin(p*10)+6*cos(t*4))
        g.fillStyle='#e6d6af'
        const w=2+3*Math.abs(sin(t*13))
        g.fillRect(-w,-3,w,5)
        g.fillRect(1,-4,w,5)
      }
      g.restore()
    }
    if(cover && !open)g.fillStyle="rgba(32,46,77,"+cover*.08+")"
    if(cover && !open)g.fillRect(0,0,1672,941)
    g.restore()
  }
}
