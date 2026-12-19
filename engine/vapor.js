// Project a trail of expanding parcels into one density field. Each parcel
// has a fixed birth time, so changes travel up the plume and a skipped frame
// never pauses the wind. Coordinates here are in the scene's drawing units.
const {sin,cos,exp,floor,ceil}=Math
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

export function createVapor(m,sx,sy){
  // Match the square edges of the drawing without fractional-pixel seams.
  const step=m.step
  const originX=Math.round(m.x*sx),originY=Math.round(m.y*sy)
  const left=ceil(m.h*.4*sx/step)
  const cols=left+ceil((m.dx+m.h*.89)*sx/step)
  const rows=ceil(m.h*1.35*sy/step)
  const x0=originX-left*step,y0=originY-rows*step
  const density=new Float32Array(cols*rows)
  const seed=m.seed
  const night=m.color.split(',').map(Number)
  let color,palette

  function fieldAt(time){
    density.fill(0)
    // Sample the full emission history at midpoint ages. This keeps a
    // steady stream at the source even when the frame interval varies.
    for(let n=0;n<64;n++){
      const u=(n+.5)/64,born=time-u*m.period
      // Fast vertical jet at the lip. It slows as it entrains cool air and
      // turns into the prevailing wind. Average the gust over its travel.
      const lift=u*(1.22-.22*u)
      const wind=1+.15*sin(.42*(time+born)/2)+.105*sin(.83*born+seed)
      const a=born*2.5+seed,b=born*4.1+seed*2
      const radius=m.radius+m.h*(.19*u+.025*sin(u*3.14))
      const curl=a+u*4.2
      const x=m.dx*u*u*(1.72-.72*u)*wind+
        m.h*u*(.089*sin(a)+.06*cos(b)+.05*sin(1.28*born+seed))
      const y=m.h*(lift+.043*u*sin(b+u*2))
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
          r*sx/step,r*.92*sy/step,-u*r*.5*sx/step,
          strength*m.h/(64*radius))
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
    for(let j=0;j<rows;j++){
      const height=(rows-j-.5)*drift
      const age=height*(.8+.2*height)
      const flow=(age-travel)*32+seed
      const wobble=cos(flow*.75+travel*2.7)
      const rough=Math.min(1,age*3.2)*.034/drift
      let start=0,prev=0
      for(let i=0;i<=cols;i++){
        let alpha=0
        if(i<cols && Math.abs(i-left-m.dx/m.h*height*height/drift)<8+height*.68/drift){
          const u=((i-left+.5)*drift-m.dx/m.h*age*age*(1.72-.72*age))*27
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
