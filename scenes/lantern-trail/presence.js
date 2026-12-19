// Activation order for a 100-position room. Keep each occupied slot
// stable as its neighbors leave. Indices are zero-based.
export const signals=Array.from({length:100},(_,slot)=>{
  const lantern=slot<96 && slot%8===0
  return lantern ? {kind:'lantern',index:slot/8} :
    {kind:'firefly',index:slot-Math.min(12,Math.ceil(slot/8))}
})

// A smooth pulse every 5–9 seconds, with independent timing per insect.
// Multiply by the session fade so departing insects cannot flash again.
export function blink(index,seconds){
  const period=5+4*((index*.41421356)%1)
  const phase=(seconds/period+index*.61803399)%1
  return phase<.22 ? Math.sin(Math.PI*phase/.22)**2 : 0
}
