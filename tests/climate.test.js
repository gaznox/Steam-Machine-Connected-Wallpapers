import test from 'node:test'
import assert from 'node:assert/strict'
import {climate,weatherAt,CELLS,SPAN} from '../engine/climate.js'
import {createHeavens} from '../engine/heavens.js'
import {pack} from '../scenes/last-train-cycle/pack.js'
import * as palette from '../scenes/last-train-cycle/palette.js'

const start=Date.UTC(2026,11,24)/1000
test('weather never jumps from one second to the next',()=>{
  let last=climate(start)
  for(let t=1;t<3600;t++){
    const now=climate(start+t)
    for(let i=0;i<now.rows.length;i++){
      const scale=i%4===1 && i<4*CELLS?25:1
      assert(Math.abs(now.rows[i]-last.rows[i])<.012*scale,'weather jumped at '+t)
    }
    // Wind may surge, never stall, reverse or leap.
    const step=Math.hypot(now.low[0]-last.low[0],now.low[1]-last.low[1])
    assert(step>.002 && step<.016,'wind '+step)
    assert(now.low[0]>last.low[0])
    last=now
  }
})
test('weather arrives from upwind instead of changing in place',()=>{
  const now=climate(start),later=climate(start+3600)
  // The same pattern, carried along by the distance the wind covered.
  const moved=(later.low[0]-now.low[0])*now.dir[0]+(later.low[1]-now.low[1])*now.dir[1]
  const cell=2*SPAN/CELLS,shift=moved/cell
  let error=0,still=0,n=0
  for(let i=0;i+Math.ceil(shift)<CELLS;i++){
    const at=i+shift,j=Math.floor(at),f=at-j
    const carried=later.rows[4*j]*(1-f)+later.rows[4*(j+1)]*f
    error+=Math.abs(carried-now.rows[4*i]);still+=Math.abs(later.rows[4*i]-now.rows[4*i]);n++
  }
  assert(error/n<.01,'pattern changed on the way: '+error/n)
  assert(still/n>.05)
})
test('a season holds every kind of sky',()=>{
  let clear=0,storm=0,ice=0,n=0
  for(let t=0;t<90*86400;t+=900){
    const w=weatherAt(start+t);n++
    clear+=w.cover<.3;storm+=w.storm>.6;ice+=w.veil>.6
    for(const k in w)assert(Number.isFinite(w[k]))
  }
  for(const share of [clear/n,storm/n,ice/n])assert(share>.05 && share<.45,'share '+share)
})
test('light and color move smoothly through a whole day',()=>{
  const sky=createHeavens(pack.cycle,palette)
  const at=m=>sky((m/60)%24,(start+m*60)*1000)
  let last=at(0)
  for(let m=.25;m<1440;m+=.25){
    const now=at(m)
    for(let i=0;i<now.rows.length;i++)assert(Math.abs(now.rows[i]-last.rows[i])<.01,'color jumped at minute '+m)
    for(const k of ['sun','moon'])assert(Math.abs(now[k][2]-last[k][2])<.04,k+' popped at minute '+m)
    assert(Math.abs(now.phase[2]-last.phase[2])<.01)
    last=now
  }
})
