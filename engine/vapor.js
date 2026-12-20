// Project a trail of expanding parcels into one density field. Each parcel
// has a fixed birth time, so changes travel up the plume and a skipped frame
// never pauses the wind. Coordinates here are in the scene's drawing units.
import {createWind,noise} from './wind.js'
const {sin,cos,exp,floor,ceil,min,max}=Math
const PARCELS=64
const smooth=u=>u*u*(3-2*u)

function deposit(field,stride,rows,x,y,rx,ry,tilt,mass){
  const top=Math.max(0,ceil(y-ry)),bottom=Math.min(rows-1,floor(y+ry))
  for(let j=top;j<=bottom;j++){
    const dy=(j-y)/ry
    const cx=x+dy*tilt
    const left=Math.max(0,ceil(cx-rx)),right=Math.min(stride-1,floor(cx+rx))
    for(let i=left;i<=right;i++){
      const dx=(i-cx)/rx
      const k=1-dx*dx-dy*dy
      if(k>0)field[j*stride+i]+=mass*k*k
    }
  }
}

export function createVapor(m,sx,sy,wind=createWind()){
  // Match the square edges of the drawing without fractional-pixel seams.
  const step=m.step
  const originX=Math.round(m.x*sx),originY=Math.round(m.y*sy)
  // Room for a full gust to the right, a lighter one back to the left and
  // the taller column that stands up in a lull.
  const left=ceil((m.dx*.95+m.h*.4)*sx/step)
  const cols=left+ceil((m.dx*1.3+m.h*.75)*sx/step)
  const rows=ceil(m.h*1.5*sy/step)
  const x0=originX-left*step,y0=originY-rows*step
  const density=new Float32Array(cols*rows)
  const seed=m.seed
  const night=m.color.split(',').map(Number)
  let color,palette
  // Distant steam is bigger than it looks, so it has to roll more slowly.
  const pace=m.pace??1
  const breeze=wind(m)
  const gusts=Array(PARCELS+1)
  // Where the middle of the stream is at each age, in drawing units.
  const pathX=new Float32Array(PARCELS),pathY=new Float32Array(PARCELS)

  // A parcel has been pushed by every gust since it left the pipe, so add
  // up the wind it met at each age. A gust bends the young steam at once
  // and the bend then climbs the plume. Rise slackens as the wind lays the
  // plume over. Steady wind of 1 gives the authored curve exactly.
  function follow(time){
    for(let j=0;j<=PARCELS;j++)gusts[j]=breeze(time-j*m.period/PARCELS)
    for(let n=0;n<PARCELS;n++){
      const age=(n+.5)/PARCELS
      let x=0,y=0
      for(let k=0;k<=n;k++){
        const from=k/PARCELS,to=min(age,(k+1)/PARCELS)
        const {across,strength}=gusts[n-k]
        x+=across*(to*to*(1.72-.72*to)-from*from*(1.72-.72*from))
        y+=(to*(1.22-.22*to)-from*(1.22-.22*from))*
          max(.82,min(1.12,1-.2*(strength-1)))
      }
      // Ease into the extremes instead of meeting the edge of the grid.
      pathX[n]=m.dx*(x>1?1+.35*Math.tanh((x-1)/.35):x<-.4?-.4-.4*Math.tanh((-x-.4)/.4):x)
      pathY[n]=m.h*y
    }
  }

  function fieldAt(time){
    density.fill(0)
    follow(time)
    // Sample the full emission history at midpoint ages. This keeps a
    // steady stream at the source even when the frame interval varies.
    for(let n=0;n<PARCELS;n++){
      const u=(n+.5)/PARCELS,born=time-u*m.period
      // Wandering phases keep the billows from ticking like a clock.
      const roll=born*pace
      const a=roll*2.5+seed+1.5*noise(seed*10|0,roll/3.1)
      const b=roll*4.1+seed*2+1.5*noise(seed*10+7|0,roll/2.3)
      const {across,along}=gusts[n]
      // Steam blown toward the viewer swells a little, and away shrinks.
      const radius=(m.radius+m.h*(.19*u+.025*sin(u*3.14)))*
        (1-.14*u*max(-1,min(1,along)))
      const curl=a+u*4.2
      const x=pathX[n]+
        m.h*u*(.089*sin(a)+.06*cos(b)+.05*sin(1.28*roll+seed))
      const y=pathY[n]+m.h*.043*u*sin(b+u*2)
      const strength=(.87+.17*sin(a*1.23)+.13*sin(b*.58))*
        (1-smooth(u))*(.58+.42*Math.min(1,u*9))
      // The two sides of a billow roll at different rates. Combine their
      // densities before compositing so there are no visible sprite edges.
      for(let sign=-1;sign<=1;sign+=2){
        const spin=curl+sign*(b*.27+u*3)
        const cx=x+sign*radius*(.24+.4*sin(spin))
        const cy=y+radius*.48*cos(spin)
        const r=radius*(.9+.16*sin(spin*1.3))
        deposit(density,cols,rows,left-.5+cx*sx/step,rows-.5-cy*sy/step,
          r*sx/step,r*.92*sy/step,-u*r*.5*across*sx/step,
          strength*m.h/(PARCELS*radius))
      }
    }
    return density
  }

  // Advect two scales of eddies with the rising gas. Sample the density
  // through this flow before mapping it to opacity on the pixel grid.
  function sample(x,y){
    const i=floor(x),j=floor(y)
    if(i<0 || i+1>=cols || j<0 || j>=rows)return 0
    const a=x-i,b=y-j,k=j*cols+i,r=j+1<rows?k+cols:k
    return (1-b)*(density[k]*(1-a)+density[k+1]*a)+b*(density[r]*(1-a)+density[r+1]*a)
  }
  const drift=step/sx/m.h
  function draw(c,time,light,steam){
    let tint=m.color
    if(light && steam){
      const from=steam[light.from]||night,to=steam[light.to]||night
      tint=from.map((v,i)=>Math.round(v+(to[i]-v)*light.amount)).join(',')
    }
    if(color!==tint){
      color=tint
      palette=Array.from({length:65},(_,i)=>'rgba('+color+','+i/64+')')
    }
    fieldAt(time)
    c.save()
    c.resetTransform()
    const travel=time/m.period
    for(let j=0,n=PARCELS-1;j<rows;j++){
      // The eddies ride with the stream, so find its middle on this row.
      const rise=(rows-j-.5)*step/sy
      while(n>0 && pathY[n-1]>=rise)n--
      const y0n=n?pathY[n-1]:0,x0n=n?pathX[n-1]:0
      const middle=(x0n+(pathX[n]-x0n)*min(1,max(0,(rise-y0n)/(pathY[n]-y0n))))*sx/step
      const height=(rows-j-.5)*drift
      const age=height*(.8+.2*height)
      const flow=(age-travel)*32+seed
      const wobble=cos(flow*.75+travel*2.7)
      const rough=Math.min(1,age*3.2)*.034/drift
      let start=0,prev=0
      for(let i=0;i<=cols;i++){
        let alpha=0
        if(i<cols && Math.abs(i-left-middle)<8+height*.8/drift){
          const u=(i-left+.5-middle)*drift*27
          const a=sin(flow+sin(u+flow*.32))
          const b=cos(u*1.65+wobble*2)
          const dx=rough*(a+.43*sin(2.5*flow+b*2))
          const dy=rough*(b+.4*cos(2.79*u+flow))
          const d=.86*sample(i+dx,j+dy)+.14*density[j*cols+i]
          alpha=Math.round(64*m.opacity*(1-exp(-2*d)))
        }
        if(alpha===prev)continue
        if(prev){
          c.fillStyle=palette[prev]
          c.fillRect(x0+start*step,y0+j*step,(i-start)*step,step)
        }
        prev=alpha
        start=i
      }
    }
    c.restore()
  }
  return {draw,fieldAt,cols,rows,bounds:[x0/sx,y0/sy,(x0+cols*step)/sx,originY/sy]}
}
