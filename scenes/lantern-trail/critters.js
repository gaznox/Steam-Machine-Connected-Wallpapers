// The small lives of the forest: fireflies that wander and light the ferns
// they pass, moths around lit lanterns, and rarely a deer in the clearing.
// Places are pure functions of time, so nothing jumps after a pause.
import {noise} from '../../engine/wind.js'
const {sin,cos,floor,max,min,abs,PI}=Math
const fract=n=>n-floor(n)
const smooth=u=>{const v=min(1,max(0,u));return v*v*(3-2*v)}

// Left, top, width and height of where each swarm keeps to, and how large
// things are at that distance.
export const haunts=[[245,327,114,155,.6],[714,560,237,115,1],[1060,323,445,146,.8],[292,529,156,102,.9],
  [780,350,223,100,.6],[558,690,160,116,1.1],[1340,180,265,176,.9],[205,680,211,116,1.25]]
export function firefly(i,t){
  const [l,top,w,h,size]=haunts[i%haunts.length]
  const x=l+w*fract(i*.618+.16),y=top+h*fract(i*.414+.4)
  // Long idle curves with a bob in them.
  return [x+size*(34*noise(800+i,t/7.5)+9*noise(900+i,t/2.2)),
    y+size*(19*noise(1000+i,t/6.1)+6*noise(1100+i,t/1.9)),size]
}

// The brightest few, for the shader. The last of them is always at nothing,
// so one taking another's place is never seen.
export function brightest(bugs,most){
  if(bugs.length<=most)return bugs
  const list=bugs.slice().sort((a,b)=>b[2]-a[2]),floor_=list[most][2]
  return list.slice(0,most).map(([x,y,v,size])=>[x,y,(v-floor_)/Math.max(1e-6,1-floor_),size])
}

// Up to three moths to a lantern, coming and going. Nobody home, no moths.
export function moths(lamps,levels,t,night,rain){
  const out=[]
  for(const [i,[x,y,w,h]] of lamps.entries()){
    if(w<15)continue
    const lit=smooth((levels[i*8]-.4)/.5)*night*(1-smooth(rain*3))
    if(!lit)continue
    for(let k=0;k<(w>60?3:2);k++){
      const id=1200+i*5+k,here=smooth((noise(id,t/37)-.05)/.3)*lit
      if(here<=0)continue
      const turn=t*(1.5+.5*fract(id*.618))*(k%2?1:-1)+2.4*noise(id+200,t/1.7)
      const wide=w*(.62+.30*noise(id+300,t/2.9)),tall=h*(.50+.34*noise(id+400,t/2.1))
      const px=x+wide*cos(turn),py=y-h*.08+tall*sin(turn*1.31+k)+w*.06*noise(id+500,t/.35)
      // Round the back it slips behind the lantern.
      const clear=max(smooth((abs(px-x)/w-.46)/.12),smooth((abs(py-y)/h-.52)/.12)),shown=here*max(clear,smooth((sin(turn)+.35)/.4))
      if(shown>.02)out.push({x:px,y:py,size:max(1,w/46),flap:abs(sin(t*(19+3*k)+id)),shown})
    }
  }
  return out
}
export function drawMoth(g,{x,y,size,flap,shown},night){
  g.globalAlpha=shown*.9
  g.fillStyle='rgb('+[236,206,158].map(v=>Math.round(v*(.8+.2*night))).join(',')+')'
  const s=max(1,Math.round(size)),wing=Math.round(s*(1+1.5*flap))
  g.fillRect(Math.round(x)-wing,Math.round(y)-(flap>.5?s:0),wing,s)
  g.fillRect(Math.round(x)+s,Math.round(y)-(flap>.5?s:0),wing,s)
  g.fillStyle='rgb(120,88,62)'
  g.fillRect(Math.round(x),Math.round(y)-s,s,2*s)
}

// The deer, about sixteen units tall at that distance.
export const visit=46
const ramp=(s,a,b)=>smooth((s-a)/(b-a))
// What it is doing so long after it appeared: where it stands, which way it
// is turned (-1 left, 1 right), how low its head is, and if it looks at us.
export function deer(s){
  // Sets off and stops gently.
  const walk=(a,b,from,to)=>{
    const u=min(1,max(0,(s-a)/(b-a))),e=.12
    return from+(to-from)*(u<e?u*u/(2*e):u>1-e?1-e-(1-u)**2/(2*e):u-e/2)/(1-e)
  }
  const x=s<30?walk(0,12.5,630,551):walk(34.5,visit,551,636)
  const head=ramp(s,14.5,16)-ramp(s,20,21.2)+ramp(s,23.4,24.8)-ramp(s,28.6,29.6)
  return {x,y:419.5,turn:-cos(PI*ramp(s,32,34.4)),head,look:ramp(s,29.8,30.2)-ramp(s,33.2,34),walking:ramp(s,0,1)-ramp(s,11.5,12.5)+ramp(s,34.5,35.5)}
}
// The bush it steps out from behind.
const screen=[[430,360],[616,360],[616,396],[600,400],[588,405],[577,412],[573,416],[575,421],[583,430],[430,430]]
const WIDE=44,TALL=26,FINE=1.6
export function createDeer(makeCanvas){
  // Drawn coarsely and enlarged, like the painting around it.
  const pad=makeCanvas(WIDE*FINE,TALL*FINE),c=pad.getContext('2d')
  return (g,seconds,day)=>{
    const d=deer(seconds),mix=(a,b)=>'rgb('+a.map((v,i)=>Math.round(v+(b[i]-v)*day)).join(',')+')'
    const dark=mix([27,42,84],[138,80,92]),far=mix([33,50,96],[160,98,104]),pale=mix([58,80,136],[214,152,134])
    c.setTransform(1,0,0,1,0,0)
    c.clearRect(0,0,pad.width,pad.height)
    // Turning round shows less of its length, never quite none.
    const across=(d.turn<0?1:-1)*max(.3,abs(d.turn))
    c.setTransform(FINE*across,0,0,FINE,WIDE*FINE/2,(TALL-2)*FINE)
    c.lineCap=c.lineJoin='round'
    const line=(color,...parts)=>{
      c.strokeStyle=color
      for(const [w,x1,y1,x2,y2] of parts){c.lineWidth=w;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke()}
    }
    const leg=(color,x,y,hind,phase)=>{
      const step=d.x/2.75+phase,swing=2.1*sin(step)*d.walking,lift=1.3*max(0,cos(step))*d.walking
      const knee=[x+swing*.45+(hind?1:-.1),y*.5-lift*.5],foot=[x+swing,-lift]
      line(color,[hind?2.1:1.5,x,y,...knee],[.85,...knee,...foot])
    }
    leg(far,-2.6,-8.4,false,PI);leg(far,6.4,-8.6,true,PI*1.6)
    // Back, rump and belly.
    c.fillStyle=dark
    c.beginPath()
    c.moveTo(-5.4,-10.4)
    c.bezierCurveTo(-5,-13,-3,-13.4,-1,-12.8)
    c.bezierCurveTo(2,-12.2,4,-13.2,6.3,-12.8)
    c.bezierCurveTo(8.2,-12.2,8.5,-9.6,7.2,-7.9)
    c.bezierCurveTo(5,-7.3,3,-8,1,-7.6)
    c.bezierCurveTo(-2,-7,-5,-7.2,-5.4,-10.4)
    c.fill()
    line(pale,[1.2,7.9,-11.4,8.5,-9.3])
    leg(dark,-3.9,-8.4,false,0);leg(dark,5.7,-8.8,true,PI*.6)
    // The neck swings down from the shoulder.
    const a=(-122-112*d.head)*PI/180,reach=7.2+1.3*d.head
    const nx=-4+reach*cos(a),ny=-11.6+reach*sin(a)
    line(dark,[3.4,-3.6,-11,-4+reach*.45*cos(a),-11.6+reach*.45*sin(a)],[2.2,-4+reach*.35*cos(a),-11.6+reach*.35*sin(a),nx,ny])
    const b=(160-52*d.head)*PI/180,side=1-.85*d.look
    line(dark,[1.9,nx,ny,nx+1.6*side*cos(b),ny+1.6*sin(b)],[1.15,nx,ny,nx+3.4*side*cos(b),ny+3.4*sin(b)+.9*d.look])
    const flick=fract(seconds*.37)<.07?.8:0,up=[cos(b)*-.3,-1]
    for(const s of [-1,1])line(dark,[.95,nx+.3,ny-.5,nx+.5+s*(.5+1.4*d.look)/max(.5,abs(across))*(.6+.4*abs(across))+up[0],ny-2.5+.9*d.head+(s>0?flick:0)])
    g.save()
    g.beginPath()
    screen.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y))
    g.clip()
    g.globalAlpha=.82
    g.imageSmoothingEnabled=true
    g.drawImage(pad,d.x-WIDE/2,d.y-TALL+2,WIDE,TALL)
    g.restore()
  }
}
