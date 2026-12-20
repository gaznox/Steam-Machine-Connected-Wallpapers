// One breeze over the whole city, felt differently at each distance.
//
// A slow regional wind wanders in strength and heading. Gusts are eddies
// carried along by it, so the same gust reaches each roof in turn rather
// than everywhere at once. Each depth also has smaller eddies of its own.
// Everything is a pure function of time: skipped frames change nothing.
const {floor,cos,sin,min,max}=Math
const smooth=u=>u*u*(3-2*u)

function scatter(n){
  const a=Math.imul(n^(n>>>16),0x7feb352d)
  const b=Math.imul(a^(a>>>15),0x846ca68b)
  return ((b^(b>>>16))>>>0)/4294967296
}

// Smooth noise in -1..1 that never repeats on a schedule.
export function noise(seed,t){
  const i=floor(t),f=t-i
  const at=k=>2*scatter((Math.imul(k,0x9e3779b1)^Math.imul(seed+1,0x85ebca6b))|0)-1
  const a=at(i)
  return a+(at(i+1)-a)*f*f*f*(f*(6*f-15)+10)
}

// Strength 1 and heading 0 reproduce the authored left-to-right drift.
// Returned `across` is the part seen on screen. `along` points away from
// the viewer, where the same wind only makes the steam look more upright.
export function createWind({seed=1,speed=3.5,center=836,focal=800}={}){
  seed=floor(seed)
  return function plane({x=center,distance=20}={}){
    // Drawing units per metre shrink with distance, so equal gaps in the
    // picture are longer trips for a gust among the far roofs.
    const metres=(x-center)*distance/focal
    const lag=(metres+.6*distance)/speed
    const own=seed+101+floor(x)
    // A large far plume averages out the little eddies that tug a near one.
    const fine=1/(1+distance/45)
    return time=>{
      const t=time-lag
      const strength=(.88+.42*noise(seed,time/71))*
        (1+.36*noise(seed+1,t/13)+.2*noise(own,t/9.3)+.24*fine*noise(own+1,t/4.7))
      const heading=.2+2.3*noise(seed+2,time/59)+.8*noise(seed+3,t/23)+
        .5*noise(own+2,t/17)
      // Open on the approved drawing, then let the weather take over.
      const k=smooth(min(1,max(0,time/20)))
      return {
        strength:1+(strength-1)*k,
        across:1+(strength*cos(heading)-1)*k,
        along:strength*sin(heading)*k
      }
    }
  }
}
