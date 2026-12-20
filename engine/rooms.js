// Small differences between homes. None of this can light an empty room: it
// only shapes light that a resident already brought.
import {noise} from './wind.js'
const {min,max,floor,round}=Math
const smooth=u=>{const v=min(1,max(0,u));return v*v*(3-2*v)}
const own=(id,n)=>.5+.5*noise(700+n,id)

// Some lights are on a dimmer, some snap on at the ceiling and some are old
// lamps that catch at the second try. From the steady level to the one shown.
export const kinds=['dimmer','ceiling','lamp']
export const kindOf=id=>kinds[floor((own(id,1)*37.7)%1*3)]
export function shown(id,level){
  if(level<=0 || level>=1)return level
  const kind=kindOf(id)
  if(kind==='dimmer')return smooth(level)
  if(kind==='ceiling')return smooth((level-.2)/.35)
  const dip=(at,width,deep)=>1-deep*max(0,1-Math.abs(level-at)/width)
  return smooth((level-.15)/.4)*dip(.5,.09,.6)*dip(.72,.06,.35)
}

// Bulbs differ a little, from candle amber to a cooler white. Baked into the
// pictures once, so a room always looks like itself. Returns red, green, blue.
export function warmth(id){
  const t=2*own(id,2)-1
  return t<0?[1,1+.05*t,1+.2*t]:[1-.05*t,1+.03*t,1+.2*t]
}

// Now and then someone has a screen on. Returns how strong its light is and
// how bright the picture is at this instant.
export function screen(seed,id,time){
  const slot=420+160*own(id,3),at=time/slot+own(id,4),n=floor(at),u=(at-n)*slot
  const dice=.5+.5*noise(seed+31*id+740,n)
  if((dice*57.3)%1>.34)return null
  const length=slot*(.45+.4*((dice*91.3)%1))
  const on=smooth(u/3)*smooth((length-u)/3)*smooth((time-20)/10)
  if(on<=0)return null
  // Cuts between shots, with a little movement inside each.
  const shot=time/(1.6+1.2*own(id,5)),k=floor(shot)
  const level=n=>.5+.5*noise(seed+id*17+760,n*1.37+.5)
  const bright=level(k-1)+(level(k)-level(k-1))*smooth((shot-k)*9)
  return {on,bright:max(0,min(1,.25+.65*bright+.1*noise(id+770,time*2.3)))}
}

// Drawn over the glass of rooms that can have one.
export function screens(c,rooms,levels,seed,time,day,save){
  for(const [id,glass] of rooms){
    const home=smooth((levels[id]-.9)/.1)
    const s=home && screen(seed,id,time)
    if(!s)continue
    const top=glass[0][1],bottom=glass.at(-1)[3],k=s.on*home*(1-.6*day),v=k*s.bright
    const g=c.createLinearGradient(0,bottom,0,top)
    g.addColorStop(0,'rgb('+[34,62,118].map(n=>round(n*v))+')')
    g.addColorStop(1,'rgb('+[14,28,62].map(n=>round(n*v))+')')
    for(const [l,t,r,b] of glass){
      save(l-1,t-1,r+1,b+1)
      // The lamp goes down for the film, then the picture lights the room.
      c.fillStyle='rgba(26,28,78,'+.34*k+')'
      c.fillRect(l,t,r-l,b-t)
      c.globalCompositeOperation='lighter'
      c.fillStyle=g
      c.fillRect(l,t,r-l,b-t)
      c.globalCompositeOperation='source-over'
    }
  }
}
