// The deer in the far clearing. It is a small solid body, not a drawing, so
// it can walk round in a curve and turn its head to us. It wades out from
// behind the bush on the right, grazes, looks up and goes back the same way.
// Every pose is a pure function of the time since it set off.
import {noise} from '../../engine/wind.js'
const {sin,cos,sqrt,hypot,floor,max,min,abs,PI}=Math
const clamp=u=>min(1,max(0,u)),smooth=u=>{const v=clamp(u);return v*v*(3-2*v)}
const ramp=(s,a,b)=>smooth((s-a)/(b-a)),fract=n=>n-floor(n),mix=(a,b,f)=>a+(b-a)*f

// Top of the bush, leaf by leaf, in drawing units.
const ridge=[[588,424],[592,420.5],[595,417.8],[598,416.2],[602,414.2],[606,413.6],[610,414],[614,413],[617,410.8],[619,408.6],[621,406.4],[624,403.8],[627,401.8],[631,400.6],[635,398.6],[639,396],[643,393],[648,390],[660,384]]
export function crest(x){
  const i=max(1,ridge.findIndex(p=>p[0]>=x)),[a,b]=x>660?[ridge.at(-2),ridge.at(-1)]:[ridge[i-1],ridge[i]]
  return mix(a[1],b[1],(x-a[0])/(b[0]-a[0]))
}
// Leaves and sprigs along it: place, size, lean, and how loosely they hang.
const leafy=Array.from({length:96},(_,i)=>{
  const x=588+.74*i,u=fract(i*.618034),v=fract(i*.754878),tall=noise(71,i*.23)*.5+.5
  return [x,crest(x)+1-(.6+2.6*tall)*u,1.25+.9*v,(v-.5)*1.6,u]
})

// Walk in, stay, come round towards us in a half circle, and walk out.
const IN=16,ROUND=39.5,SPEED=6.6,FROM=652,WIDTH=4.6,SLOW=3.1
export const visit=62
const GO=1.4
// Distance covered, with a gentle start and stop.
const paced=(s,length,total)=>{
  const u=clamp(s/length),e=GO/length
  return total*(u<e?u*u/(2*e):u>1-e?1-e-(1-u)**2/(2*e):u-e/2)/(1-e)
}
export function deer(s){
  const inward=SPEED*(IN-GO),half=PI*WIDTH
  // The turn and the way back are one unbroken walk.
  // It comes round slowly, then picks up its pace.
  const after=(t,length)=>t<=0?0:t<length?t*t/(2*length):t-length/2
  const back=SLOW*after(s-ROUND,1.2)+(SPEED-SLOW)*after(s-ROUND-4.6,1.6),gone=paced(s,IN,inward)
  // Turned: pi is left, half of that is towards us, 0 is right.
  const heading=u=>PI*(1-mix(u,smooth(u),.6)),turn=heading(min(1,back/half))
  let x=FROM-gone,near=0
  if(back>0){
    // Follow the heading round, a little at a time.
    const steps=24,reach=min(back,half)
    for(let i=0;i<steps;i++){
      const at=(i+.5)/steps*reach,h=heading(at/half)
      x+=cos(h)*reach/steps;near+=sin(h)*reach/steps
    }
    x+=max(0,back-half)
  }
  const graze=ramp(s,18.5,20.2)-ramp(s,26,27.4)+ramp(s,31.5,33)-ramp(s,37.6,38.8)
  const look=ramp(s,27.2,27.9)-ramp(s,30.6,31.4)+ramp(s,38.7,39.4)-ramp(s,41.6,45)
  const walking=ramp(s,0,1)-ramp(s,IN-1.2,IN)+ramp(s,ROUND,ROUND+1)
  return {x,y:418.2+.17*near,turn,graze,look,walking,gone:gone+back}
}
// How hard it is brushing through the bush, and where.
export function rustle(s){
  const d=deer(s),edge=d.x-5*cos(d.turn)
  const amount=smooth((edge-588)/8)*smooth((650-edge)/14)*d.walking
  return amount>.01?[edge,crest(edge)+3,15,amount]:null
}

// The body as balls: place along it, height, side, size, and how pale.
const STRIDE=8.6,STANCE=.64
function build(d,s){
  const balls=[],add=(x,y,z,r,pale=0)=>balls.push([x,y,z,r,pale])
  const tube=(a,b,ra,rb,pale=0,n=max(2,Math.ceil(hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])/(.5*min(ra,rb)))))=>{
    for(let i=0;i<=n;i++){const f=i/n;add(mix(a[0],b[0],f),mix(a[1],b[1],f),mix(a[2],b[2],f),mix(ra,rb,f),pale)}
  }
  const step=d.gone/STRIDE,bob=.16*sin(4*PI*step)*d.walking,breath=.05*sin(s*1.9)
  const up=v=>v+bob
  // Back, flank and belly make it taller than it is wide.
  tube([4.1,up(10.9),0],[-.2,up(10.9),0],1.75,1.55)
  tube([-.2,up(10.9),0],[-5.1,up(11.2),0],1.55,1.8)
  tube([4,up(9.2),0],[-.5,up(9.3),0],1.85+breath,1.65+breath)
  tube([-.5,up(9.3),0],[-4.6,up(9.6),0],1.6+breath,1.7,.25)
  tube([-6.4,up(11.2),0],[-7.6,up(9.2),.25*sin(s*5)*smooth(noise(72,s/3)*3)],.75,.5,1)
  for(const side of [-1,1]){
    const limb=(hip,rest,hind,phase,r)=>{
      const u=fract(step+phase),stand=u<STANCE,go=STRIDE*STANCE
      // A foot on the ground stays where it was put while the body passes.
      const swing=stand?go*(.5-u/STANCE):go*(smooth((u-STANCE)/(1-STANCE))-.5)
      const lift=stand?0:1.7*sin(PI*(u-STANCE)/(1-STANCE))
      const foot=[rest+swing*d.walking,.35+lift*d.walking,side*1.15],top=[hip[0],up(hip[1]),side*1.15]
      const dx=foot[0]-top[0],dy=foot[1]-top[1],far=hypot(dx,dy),bone=hind?4.75:4.25
      const bend=sqrt(max(.05,bone*bone-far*far/4))*(hind?-1:1)
      const knee=[(top[0]+foot[0])/2-dy/far*bend,(top[1]+foot[1])/2+dx/far*bend,side*1.15]
      tube(top,knee,r,.62);tube(knee,foot,.58,.42);add(foot[0]+.2,foot[1],foot[2],.5)
    }
    limb([3.6,8.6],3.5,false,side<0?.25:.75,1.15)
    limb([-4.6,9.4],-5,true,side<0?0:.5,1.75)
  }
  // Neck and head. Looking round is shared between them.
  const low=d.graze,nibble=low*.05*sin(s*7)*smooth(noise(73,s/1.4)*2+.6)
  const pitch=mix(1.06,-1.05,low)+.03*sin(4*PI*step)*d.walking,swing=-d.look*1.35+.2*low*noise(74,s/2.6)
  const aim=(from,yaw,tilt,length)=>[from[0]+length*cos(tilt)*cos(yaw),from[1]+length*sin(tilt),from[2]+length*cos(tilt)*sin(yaw)]
  const root=[4.4,up(11.2-1.2*low),0],bow=aim(root,swing*.3,pitch,2.8+.9*low),skull=aim(bow,swing*.55,pitch+mix(.14,-.1,low),2.6+1.2*low)
  tube(root,bow,1.95,1.4);tube(bow,skull,1.4,1.05)
  const face=mix(-.28,-1.2,low)+nibble,nose=aim(skull,swing,face,2.9)
  add(...skull,1.25);tube(skull,nose,1.1,.56);add(...nose,.5,.5)
  for(const side of [-1,1]){
    const flick=max(0,noise(75+side,s*1.7)-.45)*1.6
    const tip=aim(skull,swing+side*(1.75-.35*flick),mix(.75,.35,low)-flick*.5,2.3)
    tube(aim(skull,swing+side*1.6,.7,.8),tip,.5,.26,.35)
  }
  return {balls,skull,yaw:swing}
}

const WIDE=40,TALL=28,FINE=4,SOFT=1.9
export function createDeer(makeCanvas){
  const w=WIDE*FINE,h=TALL*FINE,solid=makeCanvas(w,h),c=solid.getContext('2d')
  const image=c.createImageData(w,h),p=image.data,depth=new Float32Array(w*h)
  const pad=makeCanvas(WIDE*SOFT,TALL*SOFT),soft=pad.getContext('2d')
  return (g,s,day)=>{
    const d=deer(s),{balls,skull,yaw}=build(d,s),ct=cos(d.turn),st=sin(d.turn)
    const tone=(a,b)=>a.map((v,i)=>v+(b[i]-v)*day)
    const dark=tone([21,34,74],[112,64,80]),body=tone([31,48,94],[146,88,94]),pale=tone([50,70,122],[196,136,124]),rim=tone([74,104,170],[250,190,146])
    p.fill(0);depth.fill(-1e3)
    for(const [bx,by,bz,r,light] of balls){
      const x=(WIDE/2+bx*ct-bz*st)*FINE,z=bx*st+bz*ct,y=(TALL-3-by+.17*z)*FINE,q=r*FINE
      for(let j=max(0,Math.ceil(y-q-.5));j<min(h,y+q-.5);j++)for(let i=max(0,Math.ceil(x-q-.5));i<min(w,x+q-.5);i++){
        const u=(i+.5-x)/q,v=(j+.5-y)/q,k=1-u*u-v*v
        if(k<=0)continue
        const n=sqrt(k),n_=j*w+i,away=z+n*r
        if(away<=depth[n_])continue
        depth[n_]=away
        const under=smooth((v+.55)/1.4)
        for(let m=0;m<3;m++)p[4*n_+m]=mix(mix(body[m],pale[m],light),dark[m],under*(1-.6*light)*.85)
        p[4*n_+3]=255
      }
    }
    // The glow is behind and above it, so only its outline catches light,
    // and a near part stands out a little from one far behind it.
    for(let j=h-1;j>=0;j--)for(let i=0;i<w;i++){
      const n=j*w+i
      if(!p[4*n+3])continue
      let edge=0
      const open=(x,y)=>x<0 || x>=w || y<0 || !p[4*(y*w+x)+3]?1:depth[n]-depth[y*w+x]>3?.3:0
      for(let k=1;k<4;k++)edge+=(open(i,j-k)*.8+.14*(open(i-k,j)+open(i+k,j)))/3
      edge=min(1,edge)*.8
      for(let m=0;m<3;m++)p[4*n+m]=mix(p[4*n+m],rim[m],edge)
    }
    c.putImageData(image,0,0)
    soft.globalCompositeOperation='source-over'
    soft.clearRect(0,0,pad.width,pad.height)
    soft.imageSmoothingEnabled=true
    soft.imageSmoothingQuality='high'
    // A little shade where it stands.
    soft.save()
    soft.scale(SOFT,SOFT)
    soft.translate(WIDE/2,TALL-2.6)
    soft.scale(3+5*abs(ct),1.1+.5*abs(st))
    const shade=soft.createRadialGradient(0,0,0,0,0,1),ink=dark.map(Math.round).join(',')
    shade.addColorStop(0,'rgba('+ink+',.34)');shade.addColorStop(1,'rgba('+ink+',0)')
    soft.fillStyle=shade
    soft.fillRect(-1,-1,2,2)
    soft.restore()
    soft.drawImage(solid,0,0,pad.width,pad.height)
    const left=d.x-WIDE/2,top=d.y-TALL+3
    // The bush stands in front, leaf by leaf.
    soft.globalCompositeOperation='destination-out'
    soft.fillStyle='#000'
    soft.beginPath()
    soft.moveTo((588-left)*SOFT,(450-top)*SOFT)
    for(let x=588;x<=660;x+=2)soft.lineTo((x-left)*SOFT,(crest(x)+.8-top)*SOFT)
    soft.lineTo((700-left)*SOFT,(380-top)*SOFT)
    soft.lineTo((700-left)*SOFT,(450-top)*SOFT)
    soft.fill()
    // Under the branches it is in their shade and the mist, so it comes out
    // of them by degrees. The painting shows no edge there to step round.
    const veil=soft.createLinearGradient((603-left)*SOFT,0,(631-left)*SOFT,0)
    for(let i=0;i<=6;i++)veil.addColorStop(i/6,'rgba(0,0,0,'+smooth(i/6)+')')
    soft.fillStyle=veil
    soft.fillRect(0,0,pad.width,pad.height)
    soft.fillStyle='#000'
    const push=rustle(s)
    for(const [x,y,r,lean,loose] of leafy){
      if(abs(x-d.x)>WIDE/2+2)continue
      const give=push?push[3]*smooth(1.3-abs(x-push[0])/12)*loose*1.6*sin(s*8+x*.7):0
      soft.beginPath()
      soft.ellipse((x+give-left)*SOFT,(y-top)*SOFT,r*SOFT,r*.7*SOFT,lean,0,2*PI)
      soft.fill()
    }
    g.save()
    g.globalAlpha=.93
    g.imageSmoothingEnabled=true
    g.drawImage(pad,left,top,WIDE,TALL)
    // Its eyes shine back at night.
    const facing=sin(d.turn+yaw)
    if(day<.5 && facing>.8 && d.x<590){
      g.globalAlpha=(1-2*day)*smooth((facing-.8)/.15)*.85
      g.fillStyle='rgb(190,226,178)'
      const x=d.x+skull[0]*ct-skull[2]*st,y=d.y-skull[1]+.17*(skull[0]*st+skull[2]*ct)+.3
      for(const side of [-.75,.75])g.fillRect(x+side-.22,y-.35,.45,.45)
    }
    // Bits of leaf it shook loose.
    for(let k=0;k<7;k++){
      const at=[6.1,7,7.8,8.9,53.6,54.6,55.8][k],t=s-at
      if(t<0 || t>1.9)continue
      const x=deer(at).x+3*noise(76,k*3.1),y=crest(max(589,x))-1+1.5*t+2.6*t*t
      g.globalAlpha=smooth(t*6)*smooth((1.9-t)*2)*.6
      g.fillStyle='rgb('+rim.map(Math.round).join(',')+')'
      g.fillRect(x+1.3*sin(t*5+k),y,1,.8)
    }
    g.restore()
  }
}
