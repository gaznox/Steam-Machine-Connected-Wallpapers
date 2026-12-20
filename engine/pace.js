// Gives the clouds less detail when this machine cannot keep up, and a little
// more again after a long smooth spell. Detail only ever glides, so nobody
// sees it change.
const WINDOW=90        // drawn frames looked at together, about three seconds
const FLOOR=0,STEP=.25,GLIDE=.04
export function createPace(){
  let want=1,detail=1,refresh=1000/60
  let last,drawn,settle=0,smooth=0,patience=300
  const beats=[],gaps=[]
  function judge(){
    // Screens refresh at different rates, so learn what on time means here.
    // Gaps this long could be a slow screen or a slow machine, so they teach nothing.
    const quick=beats.splice(0).filter(v=>v>3).sort((a,b)=>a-b)
    const shortest=quick[Math.floor(quick.length*.1)]
    if(shortest<30)refresh=shortest
    const due=Math.ceil((1000/30-.5)/refresh-.05)*refresh
    const list=gaps.splice(0),late=list.filter(v=>v>due+Math.max(9.5,.5*refresh)).length/list.length
    const span=list.reduce((a,b)=>a+b,0)/1000
    if(settle>0){settle-=span;return}
    if(late>.2){
      if(want>FLOOR){
        // Trying for more did not work out. Wait longer before the next try.
        if(smooth<0)patience=Math.min(7200,patience*2)
        want=Math.max(FLOOR,want-STEP)
        settle=STEP/GLIDE+2
      }
      smooth=0
    }else if(want<1){
      smooth+=span
      if(smooth>patience){
        want=Math.min(1,want+STEP)
        settle=STEP/GLIDE
        smooth=-30
      }
    }
  }
  // Call on every screen refresh, saying whether a frame was drawn.
  function pace(now,drew){
    const beat=last===undefined?0:now-last
    last=now
    // A pause is not slowness.
    if(beat>400){drawn=undefined;beats.length=gaps.length=0}
    else if(beat)beats.push(beat)
    if(!drew)return detail
    if(drawn!==undefined){
      const gap=now-drawn,by=GLIDE*gap/1000
      gaps.push(gap)
      detail+=Math.max(-by,Math.min(by,want-detail))
      if(gaps.length>=WINDOW)judge()
    }
    drawn=now
    return detail
  }
  pace.rest=()=>{last=drawn=undefined;beats.length=gaps.length=0}
  return pace
}

// What a level of detail means for the clouds: first fewer samples along each
// line of sight, then a coarser picture of them.
export function clouds(detail){
  const part=(from,to)=>Math.max(0,Math.min(1,(detail-from)/(to-from)))
  return {samples:Math.round(30+34*part(.5,1)),scale:.6+.4*part(0,.5)}
}
