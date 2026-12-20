// Individual canopy openings, ordered from distant trees to the camera.
// Each source has its own clock and a resting point at its depth.
const sources=[
  [478,227,396,6],[652,196,405,7],[939,134,367,8],[1078,79,390,9],
  [1506,285,494,10],[742,104,541,13],[357,100,519,14],[545,75,685,17],
  [1282,-20,740,22],[208,-34,857,26],[890,-40,965,32],[1582,40,907,23]
]
export const leafEvents=sources.map(([x,y,floor,size],i)=>({
  kind:'leaf',x,y,floor,size,seed:i*2.39996,
  start:[.3+i%3,5+2*i],duration:5.3+(i*3.79)%5+size*.11,repeat:[12+i%5,43+i]
}))

// Lobed maple silhouette with a midrib and a tapering stem.
const blade=[
'.......1.......',
'.......2.......',
'....2.121.2....',
'....2123212....',
'.1..2123212..2.',
'..22112322122..',
'122222332222221',
'.1122233222211.',
'...112332211...',
'..12222322221..',
'.1112113112111.',
'....1..3..1....',
'.......3.......',
'........3......',
'........3......']
const colors=[
 [[123,47,31],[186,73,39],[236,138,65]],
 [[140,71,31],[211,115,46],[246,181,87]],
 [[104,35,40],[162,51,37],[221,99,53]]
]
const {sin,cos,PI}=Math
// The same leaf lying on water, seen from low down.
export function leafAfloat(g,x,y,size,turn,day){
  g.save()
  g.translate(x,y)
  g.scale(size/15,.5*size/15)
  g.rotate(turn)
  shape(g,colors[0],1,day)
  g.restore()
}
function shape(g,palette,bright,day){
  for(let i=1;i<=3;i++){
    const tint=palette[i-1].map((v,j)=>Math.round(v*bright*day+[28,43,73][j]*(1-day)*(.52+i*.29)))
    g.fillStyle='rgb('+tint.join(',')+')'
    g.beginPath()
    for(let row=0;row<15;row++)for(let col=0;col<15;col++){
      if(+blade[row][col]===i)g.rect(col-7,row-7,1,1)
    }
    g.fill()
  }
}
// How far away a leaf this size is falling.
export const metres=size=>170/size
// Drift is how far the wind has carried it, in drawing units.
export function leafAt(e,p,t,carry=0){
  const {x,y,size,floor,seed}=e
  const age=p*e.duration
  const phase=seed+age*(2.35+.54*cos(seed))
  const drift=1.6*size*(sin(phase*.67)-sin(seed*.67))
  const breeze=size*(sin(.83*t+seed)+.45*sin(phase))*sin(PI*p)
  const px=x+drift+breeze+carry
  const py=y+(floor-y)*p+size*.65*sin(phase*1.4)*sin(PI*p)
  return [px,py,phase]
}
// How closely the owl would follow a leaf here, from 0 to 1.
export function notice(e,p,[x,y]){
  if(e.size<9)return 0
  const near=Math.hypot(x-296,(y-158)*.8)
  return near<270?Math.min(1,(270-near)/110,p*7,(1-p)*5):0
}
export function leaf(g,e,p,t,day,carry=0){
  const {size,seed}=e,[px,py,phase]=leafAt(e,p,t,carry)
  const roll=sin(phase+.45*sin(phase*.57))
  const alpha=Math.min(1,p*13,(1-p)*9)
  g.save()
  g.globalAlpha=alpha*(size<10?.64:.96)
  g.translate(Math.round(px),Math.round(py))
  g.rotate(.8*roll+.42*cos(phase*.71))
  const scale=size/15
  g.scale(scale*(.28+.72*Math.abs(cos(phase*.85))),scale)
  const palette=colors[Math.round(seed/2.39996)%3]
  shape(g,palette,.78+.18*roll,day)
  g.restore()
}
