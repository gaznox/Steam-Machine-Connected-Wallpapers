import test from 'node:test'
import assert from 'node:assert/strict'
import {names,pose,shift} from '../engine/cat.js'
const FPS=30,minutes=10
const run=(seed,around)=>Array.from({length:minutes*60*FPS},(_,i)=>pose(seed,i/FPS,around))

test('the cat opens as painted and never jerks',()=>{
  assert(pose(1,0).every(v=>Math.abs(v)<1e-9))
  for(const seed of [1,2,3]){
    let last=pose(seed,0)
    for(const p of run(seed)){
      for(const [x,y] of [[1300,565],[1313,565],[1296,580],[1320,600],[1346,592]]){
        const [ax,ay]=shift(p,x,y),[bx,by]=shift(last,x,y)
        assert(Math.hypot(ax-bx,ay-by)<1.7,'snap')
        assert(Math.abs(ax)<16 && Math.abs(ay)<9)
      }
      last=p
    }
  }
})
test('it keeps still most of the time',()=>{
  const limbs=names.map((n,i)=>n==='breath'?-1:i).filter(i=>i>=0)
  for(const seed of [1,2,3]){
    const poses=run(seed)
    let still=0
    for(let i=1;i<poses.length;i++)if(limbs.every(k=>Math.abs(poses[i][k]-poses[i-1][k])<.003))still++
    assert(still/poses.length>.5)
  }
})
test('ten minutes hold no repeating pattern',()=>{
  const tail=run(5).filter((_,i)=>i%6===0).map(p=>p[names.indexOf('tail')]),n=tail.length
  const power=tail.reduce((t,v)=>t+v*v,0)/n
  for(let lag=100;lag<n/2;lag++){
    let sum=0
    for(let i=lag;i<n;i++)sum+=tail[i]*tail[i-lag]
    assert(sum/(n-lag)<.75*power,'repeats after '+lag/5+' s')
  }
})
test('it leans to a passing train and hunches in rain',()=>{
  const at=(p,n)=>p[names.indexOf(n)]
  // Average out whatever else it is doing.
  const mean=(n,around)=>Array.from({length:400},(_,i)=>at(pose(3,60+i,around),n)).reduce((a,b)=>a+b)/400
  assert(mean('nod',{train:1100,watch:1})<mean('nod')-.05)
  assert(mean('hunch',{rain:1})>3)
})
