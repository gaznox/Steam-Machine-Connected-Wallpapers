import test from 'node:test'
import assert from 'node:assert/strict'
import {createVapor} from '../engine/vapor.js'
import {pack} from '../scenes/last-train/pack.js'

const vents=pack.motions.filter(m=>m.kind==='vapor')
const sx=3840/pack.size[0],sy=2160/pack.size[1]
test('all five vapor trails stay attached to their lips, spread downwind and disperse',()=>{
  assert.equal(vents.length,5)
  for(const m of vents){
    const {fieldAt,cols,rows,bounds}=createVapor(m,sx,sy)
    const lip=Math.round((m.x-bounds[0])*sx/m.step)
    for(const t of [0,.5,2,4.5,9,30,90,7200]){
      const field=fieldAt(t)
      const at=(i,j)=>field[j*cols+i]
      assert(at(lip,rows-1)+at(lip-1,rows-1)>.05,'detached at '+m.x)
      assert.equal(field.slice(0,cols).some(d=>d>0),false)
      let left=0,right=0
      for(let y=0;y<rows;y++){
        assert.equal(at(0,y)+at(cols-1,y),0,'clipped plume')
        if(y>rows-m.h*sy/m.step*.45)continue
        for(let i=0;i<cols;i++){
          if(i<lip)left+=at(i,y)
          else right+=at(i,y)
        }
      }
      assert(right>left)
    }
  }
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
