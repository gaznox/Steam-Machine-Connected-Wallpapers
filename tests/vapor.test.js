import test from 'node:test'
import assert from 'node:assert/strict'
import {createVapor} from '../engine/vapor.js'
import {createWind} from '../engine/wind.js'
import {pack} from '../scenes/last-train/pack.js'

const vents=pack.motions.filter(m=>m.kind==='vapor')
const sx=3840/pack.size[0],sy=2160/pack.size[1]
const winds=[1,42,977,31337].map(seed=>createWind({...pack.wind,seed}))
test('all five vapor trails stay attached to their lips, lean with the wind and disperse',()=>{
  assert.equal(vents.length,5)
  for(const m of vents){
    const sides=new Set()
    for(const wind of winds){
      const {fieldAt,cols,rows,bounds}=createVapor(m,sx,sy,wind)
      const lip=Math.round((m.x-bounds[0])*sx/m.step)
      const breeze=wind(m)
      for(const t of [0,.5,2,4.5,9,...Array.from({length:120},(_,i)=>20+i*7.3),7200]){
        const field=fieldAt(t)
        const at=(i,j)=>field[j*cols+i]
        assert(at(lip,rows-1)+at(lip-1,rows-1)>.05,'detached at '+m.x)
        let left=0,right=0
        for(let i=0;i<cols;i++)assert.equal(at(i,0),0,'clipped top')
        for(let y=0;y<rows;y++){
          assert.equal(at(0,y)+at(cols-1,y),0,'clipped plume')
          if(y>rows-m.h*sy/m.step*.45)continue
          for(let i=0;i<cols;i++){
            if(i<lip)left+=at(i,y)
            else right+=at(i,y)
          }
        }
        // The upper plume must answer to the wind it passed through.
        const felt=Array.from({length:20},(_,i)=>breeze(t-m.period*i/20).across)
        if(Math.min(...felt)>.6){assert(right>left);sides.add('right')}
        if(Math.max(...felt)<-.6){assert(left>right);sides.add('left')}
      }
    }
    assert.equal(sides.size,2,'always drifts one way at '+m.x)
  }
})
test('wind opens on the drawing, stays gentle and favors no fixed rhythm',()=>{
  for(const wind of winds)for(const m of vents){
    const breeze=wind(m)
    const {strength,across,along}=breeze(0)
    assert(strength===1 && across===1 && along===0)
    let previous=breeze(0).across
    for(let t=.25;t<1200;t+=.25){
      const {across}=breeze(t)
      assert(Math.abs(across-previous)<.12,'jolt at '+t)
      previous=across
    }
  }
})
test('a gust reaches nearer roofs before far ones',()=>{
  // Average over many days of weather to find the delay between planes.
  const near=vents.find(m=>m.distance===18),far=vents.find(m=>m.distance===80)
  const score=lag=>{
    let sum=0
    for(let seed=0;seed<60;seed++){
      const wind=createWind({...pack.wind,seed:seed*131})
      const a=wind(near),b=wind(far)
      for(let t=60;t<360;t+=3)sum+=(a(t).strength-b(t+lag).strength)**2
    }
    return sum
  }
  assert(score(22)<score(0))
  assert(score(22)<score(-22))
})
test('the whole plume evolves smoothly and is independent of frame history',()=>{
  for(const m of vents){
    const {fieldAt}=createVapor(m,sx,sy)
    const reference=fieldAt(4.25).slice()
    const sum=reference.reduce((n,x)=>n+x,0)
    function change(t){
      return fieldAt(t).reduce((n,x,i)=>n+Math.abs(x-reference[i]),0)/sum
    }
    assert(change(4.25+1/30)<.15)
    assert(change(5.25)>.3)
    assert(change(4.25+m.period)>.25)
    assert.deepEqual(fieldAt(4.25),reference)
  }
})
