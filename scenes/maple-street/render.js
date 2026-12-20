// Maple Street renderer. A resident window fades between the unlit plate and
// its lit glass. After dusk the street switches to the night exposure and
// occupied windows cast a soft warm spill onto the surrounding facade.
const smooth=n=>{const x=Math.min(1,Math.max(0,n));return x*x*(3-2*x)}
const wrap=h=>((h%24)+24)%24

export function nightAmount(twilight,hour){
  const t=wrap(hour),{dusk:[a,b],dawn:[c,d]}=twilight
  if(t>=b || t<c)return 1
  if(t>=a)return smooth((t-a)/(b-a))
  if(t<d)return 1-smooth((t-c)/(d-c))
  return 0
}

// Paints the street for one night amount and occupancy into context s.
export function composer(canvas,s,pack,art){
  const [w,h]=pack.size,sx=canvas.width/w,sy=canvas.height/h
  const rects=pack.windows.map(([x0,y0,x1,y1])=>{
    const l=Math.floor(x0*sx)-2,t=Math.floor(y0*sy)-2
    return [l,t,Math.ceil(x1*sx)+2-l,Math.ceil(y1*sy)+2-t]
  })
  return (night,levels)=>{
    s.globalAlpha=1
    if(night<1)s.drawImage(art.day,0,0)
    if(night>0){
      s.globalAlpha=night
      s.drawImage(art.night,0,0)
    }
    if(night>0 && night<1){
      // A brief violet hour between the golden afternoon and the blue night.
      s.globalAlpha=1
      s.fillStyle=dusk(night)
      s.fillRect(0,0,canvas.width,canvas.height)
    }
    for(const [i,[l,t,rw,rh]] of rects.entries()){
      const k=Math.min(1,levels[i]||0)
      if(k<=0)continue
      if(night<1){
        s.globalAlpha=k*(1-night)
        s.drawImage(art.lit,l,t,rw,rh,l,t,rw,rh)
      }
      if(night>0){
        s.globalAlpha=k*night
        s.drawImage(art.nightlit,l,t,rw,rh,l,t,rw,rh)
      }
    }
    // Spill and shared-light bloom, drawn additively over the facade.
    s.save()
    s.globalCompositeOperation='lighter'
    s.scale(sx,sy)
    for(const [i,[x0,y0,x1,y1]] of pack.windows.entries()){
      const level=levels[i]||0
      if(level<=0)continue
      const strength=Math.min(1,level)*(.03+.2*night)+Math.max(0,level-1)*.5
      if(strength<.004)continue
      const cx=(x0+x1)/2,cy=(y0+y1)/2,r=Math.max(x1-x0,y1-y0)*1.25
      const gr=s.createRadialGradient(cx,cy,0,cx,cy,r)
      gr.addColorStop(0,'rgba(255,170,84,'+strength+')')
      gr.addColorStop(1,'rgba(255,150,70,0)')
      s.globalAlpha=1
      s.fillStyle=gr
      s.fillRect(cx-r,cy-r,2*r,2*r)
    }
    s.restore()
    s.globalAlpha=1
  }
}

export const dusk=night=>'rgba(96,58,120,'+(.16*Math.sin(Math.PI*night))+')'
// Quantize the clock so a steady street is not recomposed every second.
export const nightStep=(pack,hour)=>Math.round(nightAmount(pack.twilight,hour)*256)/256

export function createRenderer(canvas,buffer,pack,art){
  const g=canvas.getContext('2d',{alpha:false}),s=buffer.getContext('2d',{alpha:false})
  const compose=composer(canvas,s,pack,art)
  let key
  return (time,levels,events,hour=12)=>{
    const night=nightStep(pack,hour)
    const next=night+':'+levels.join(',')
    if(next===key && time)return
    key=next
    compose(night,levels)
    g.drawImage(buffer,0,0)
  }
}
