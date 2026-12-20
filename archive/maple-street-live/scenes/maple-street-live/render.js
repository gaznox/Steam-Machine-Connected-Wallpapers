// Maple Street Live renderer. The street and its resident windows are
// composed exactly as in Maple Street. Animated actors are drawn on top, and
// only the rectangles they touch are repainted each frame.
import {composer,dusk,nightStep} from '../maple-street/render.js'

const clamp=u=>Math.min(1,Math.max(0,u))
const smooth=u=>{const x=clamp(u);return x*x*(3-2*x)}
const mod=(a,n)=>((a%n)+n)%n
const zero=([x,y])=>!x && !y
const painted={x:0,y:0,alpha:1,frame:'a',moving:false}

// Stable pseudo-random number in [0, 1) for an actor and an index.
export function rand(id,n){
  let h=2166136261
  for(const c of id+':'+n){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}
  h^=h>>>13;h=Math.imul(h,0x5bd1e995);h^=h>>>15
  return (h>>>0)/4294967296
}

export function polyline(path){
  const segs=[]
  let len=0
  for(let i=1;i<path.length;i++){
    const [ax,ay]=path[i-1],[bx,by]=path[i],l=Math.hypot(bx-ax,by-ay)
    segs.push({ax,ay,bx,by,from:len,l})
    len+=l
  }
  const upto=i=>segs.slice(0,i).reduce((s,g)=>s+g.l,0)
  return {len,upto,at(d){
    let g=segs[0]
    for(const s of segs){g=s;if(d<=s.from+s.l)break}
    const u=g.l?clamp((d-g.from)/g.l):0
    return [g.ax+(g.bx-g.ax)*u,g.ay+(g.by-g.ay)*u,(g.bx-g.ax)/(g.l||1),(g.by-g.ay)/(g.l||1)]
  }}
}

// Where an actor is at a moment. Pure functions of time, so a dropped frame
// or a paused screen never desynchronizes anything.
const step=(a,d)=>a.stride && mod(Math.floor(d/a.stride+1e-6),2)?'b':'a'

// Out, rest, back, rest. At time zero everyone is where they were painted.
export function walker(a){
  const p=polyline(a.path),lead=p.upto(a.path.findIndex(zero)),[home,far]=a.rest
  const T=p.len/a.speed,cycle=2*T+home+far
  // Set off the way the artist drew them looking, even if that is homeward.
  const i=a.path.findIndex(zero),dx=(a.path[i+1]??a.path[i])[0]-(a.path[i+1]?a.path[i]:a.path[i-1])[0]
  const phase=dx*a.face<0?T+far+(p.len-lead)/a.speed:lead/a.speed
  return t=>{
    const u=mod(t+phase,cycle)
    const out=u<T+far,d=out?Math.min(p.len,u*a.speed):Math.max(0,p.len-(u-T-far)*a.speed)
    const [x,y,dx]=p.at(d),way=out?1:-1
    // A short hop with every stride for running children.
    const hop=a.bob?a.bob*Math.abs(Math.sin(Math.PI*(d-lead)/a.stride)):0
    return {x,y:y-(d>0 && d<p.len?hop:0),alpha:1,frame:step(a,out?d-lead:lead-d),flip:dx*way*a.face<0,moving:d>0 && d<p.len}
  }
}

export function driver(a,traffic){
  const idle=a.every?poser(a):null
  const trips=a.trips.map(tr=>{
    const p=polyline(tr.path),v=tr.speed,pass=tr.pass!==undefined
    // Cars pull away and draw up over 40 drawing pixels. People just walk.
    const ease=!a.stride && !pass,start=ease && zero(tr.path[0]),end=ease && zero(tr.path.at(-1))
    const da=Math.min(40,p.len/3),ta=2*da/v,n=+start + +end
    // A passing trip is timed by when it crosses the painted spot.
    const at=mod(pass?tr.pass-p.upto(tr.path.findIndex(zero))/v:tr.at,traffic)
    return {...tr,at,p,v,start,end,da,ta,T:(p.len-da*n)/v+ta*n}
  }).sort((x,y)=>x.at-y.at)
  const dist=(tr,u)=>{
    if(tr.start && u<tr.ta)return tr.v*u*u/(2*tr.ta)
    const r=tr.T-u
    if(tr.end && r<tr.ta)return tr.p.len-tr.v*r*r/(2*tr.ta)
    return (tr.start?tr.da:0)+(u-(tr.start?tr.ta:0))*tr.v
  }
  return t=>{
    const tau=mod(t,traffic)
    const tr=trips.filter(x=>x.at<=tau).at(-1)??trips.at(-1),u=mod(tau-tr.at,traffic)
    if(u<tr.T){
      const d=dist(tr,u),[x,y,dx,dy]=tr.p.at(d)
      return {x,y,dx,dy,alpha:1,frame:step(a,d),flip:!!a.face && dx*a.face<0,moving:true}
    }
    // Otherwise the actor rests where its most recent trip ended.
    if(tr.away)return null
    const [x,y]=tr.path.at(-1),working=idle && !x && !y && idle(t).b>.5
    return {x,y,dx:0,dy:0,alpha:1,frame:working?'b':'a',flip:false,moving:false}
  }
}

export function poser(a){
  const blend=a.blend??.25
  const slack=Math.max(0,a.every-a.hold-2*blend)
  return t=>{
    const k=Math.floor(t/a.every),start=k*a.every+blend+rand(a.id,k)*slack,u=t-start
    let b=0
    if(u>=0 && u<=a.hold)b=a.step?(Math.floor(u/a.step)%2?0:1):smooth(Math.min(u,a.hold-u)/blend)
    return {x:0,y:0,alpha:1,b,frame:'a',moving:false}
  }
}

// Moonlit grade used by the bake, for colors drawn at run time.
const grade=([r,g,b])=>{const l=.22*r+.48*g+.3*b;return [6+.15*l+.06*b,10+.19*l+.1*b,24+.26*l+.22*b]}
const shade=(c,night,a)=>{
  const n=grade(c),m=c.map((v,i)=>Math.round(v+(n[i]-v)*night))
  return 'rgba('+m.join(',')+','+a+')'
}
const leafColors=[[217,130,43],[232,163,58],[196,90,42],[240,192,72],[170,74,38]]

// Procedural touches. Each returns a state for a time, the drawing-space
// bounds of that state, and a painter. Water and smoke refresh 15 times a
// second; falling leaves move every frame.
export function effects(fx={}){
  const out=[]
  const L=fx.leaves
  if(L)for(let i=0;i<L.count;i++){
    const period=11+rand('leaf',i)*8,fall=6+rand('fall',i)*3,lead=rand('lead',i)*period
    out.push({id:'leaf'+i,foot:1e9,at(t){
      const k=Math.floor((t+lead)/period),u=t+lead-k*period
      if(u>fall)return null
      const [x0,y0,x1,y1,drop]=L.trees[Math.floor(rand('tree'+i,k)*L.trees.length)]
      const p=u/fall,x=x0+(x1-x0)*rand('x'+i,k)+(8+10*rand('w'+i,k))*p+3.5*Math.sin(u*2.1+i)
      const y=y0+(y1-y0)*rand('y'+i,k)+drop*p
      return {x,y,spin:Math.cos(u*3.3+i*1.7),c:leafColors[Math.floor(rand('c'+i,k)*leafColors.length)],
        alpha:Math.min(1,u/.6,(fall-u)/1.2),sig:Math.round(x*4)+','+Math.round(y*4)+','+Math.round(u*8)}
    },
    bounds:st=>[st.x-3,st.y-3,st.x+3,st.y+3],
    draw(g,st,night,sx,sy){
      g.save()
      g.translate(st.x*sx,st.y*sy)
      g.rotate(st.x*.37)
      g.scale(Math.max(.25,Math.abs(st.spin)),1)
      g.fillStyle=shade(st.c,night,.95*st.alpha)
      g.beginPath()
      g.ellipse(0,0,1.5*sx,.85*sy,0,0,2*Math.PI)
      g.fill()
      g.restore()
    }})
  }
  const F=fx.fountain
  if(F){
    const [jx,jy]=F.jet,[bx,by,brx,bry]=F.bowl,[cx,cy,crx,cry]=F.basin
    out.push({id:'fountain',foot:cy+cry,at:t=>({t:Math.floor(t*15)/15,sig:Math.floor(t*15)}),
      bounds:()=>[cx-crx-2,jy-6,cx+crx+2,cy+cry+2],
      draw(g,{t},night,sx,sy){
        const drop=(x,y,a,r=.55)=>{g.fillStyle=shade([236,244,255],night,a);g.fillRect((x-r)*sx,(y-r)*sy,2*r*sx,2*r*sy)}
        // The top jet arcs out onto the upper bowl.
        for(let i=0;i<8;i++){
          const p=(t*.9+i/8)%1,side=i%2?1:-1
          drop(jx+side*(2+8*p)+(i%4<2?0:1.5)*p,jy-5*p+16*p*p,.55*(1-p*.4))
        }
        // A curtain falls from the front of the bowl into the basin.
        for(let i=0;i<16;i++){
          const th=Math.PI*(i+.5)/16,p=(t*1.15+rand('fall',i))%1
          const x0=bx+brx*Math.cos(th)*1.04,y0=by+bry*Math.sin(th)
          drop(x0+Math.cos(th)*2.5*p,y0+(cy-by-2+cry*.4*Math.sin(th))*p*p,.42*(1-p*.5),.45)
        }
        // Glints where the water lands.
        for(let i=0;i<7;i++){
          const k=Math.floor(t*2.3+rand('glint',i)*9),p=(t*2.3+rand('glint',i)*9)%1
          const th=Math.PI*(.1+.8*rand('gx'+i,k))
          drop(cx+crx*.72*Math.cos(th),cy+cry*.5*Math.sin(th)-1,.5*Math.sin(Math.PI*p),.6)
        }
      }})
  }
  for(const [i,[x,y]] of (fx.smoke||[]).entries())out.push({id:'smoke'+i,foot:1e9,
    at:t=>({t:Math.floor(t*15)/15,sig:Math.floor(t*15)}),
    bounds:()=>[x-14,y-64,x+36,y+4],
    draw(g,{t},night,sx,sy){
      // Soft puffs rise, swell and drift downwind.
      for(let j=0;j<7;j++){
        const p=(t/8+j/7+rand('smoke',i))%1
        const px=(x+20*p*p+2.5*Math.sin(t*.6+j))*sx,py=(y-56*p)*sy,r=(2.5+9*p)*sx
        const gr=g.createRadialGradient(px,py,0,px,py,r)
        gr.addColorStop(0,shade([226,222,216],night*.8,.16*Math.sin(Math.PI*p)))
        gr.addColorStop(1,shade([226,222,216],night*.8,0))
        g.fillStyle=gr
        g.fillRect(px-r,py-r,2*r,2*r)
      }
    }})
  return out
}

export function createRenderer(canvas,buffer,pack,art,
  make=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h})){
  const g=canvas.getContext('2d',{alpha:false}),s=buffer.getContext('2d',{alpha:false})
  const compose=composer(canvas,s,pack,art)
  const [w,h]=pack.size,sx=canvas.width/w,sy=canvas.height/h
  const F=pack.frames
  let scratch=make(64,64),sc=scratch.getContext('2d')
  const room=(rw,rh)=>{
    if(rw<=scratch.width && rh<=scratch.height)return
    scratch=make(Math.max(rw,scratch.width),Math.max(rh,scratch.height))
    sc=scratch.getContext('2d')
  }
  const occluders=pack.occluders.map(o=>({...o,f:F['occ:'+o.id]}))
  const covering=new Map()
  for(const o of occluders)for(const id of o.over)covering.set(id,[...(covering.get(id)||[]),o])
  const actors=pack.cast.map(a=>({...a,
    at:a.kind==='walk'?walker(a):a.kind==='drive'?driver(a,pack.traffic):a.kind==='pose'?poser(a):()=>painted,
    a:F[a.id+':a'],b:F[a.id+':b'],occ:covering.get(a.id)||[]}))

  const extras=effects(pack.fx)

  // Current placement of an actor in canvas pixels, or null when away.
  function place(actor,st){
    const ox=Math.round(st.x*sx),oy=Math.round(st.y*sy)
    const f=actor.kind==='pose'?actor.a:actor[st.frame]||actor.a
    // A turned figure is mirrored about the middle of its painted box.
    let l=ox+(st.flip?Math.round((actor.box[0]+actor.box[2])*sx)-f.at[0]-f.w:f.at[0]),t=f.at[1]+oy,r=l+f.w,b=t+f.h
    const px=l,py=t
    if(actor.kind==='pose' && actor.b){
      l=Math.min(l,actor.b.at[0]);t=Math.min(t,actor.b.at[1])
      r=Math.max(r,actor.b.at[0]+actor.b.w);b=Math.max(b,actor.b.at[1]+actor.b.h)
    }
    const glow=Math.ceil(36*sx)
    for(const [lx,ly] of [...actor.lights||[],...actor.tails||[]]){
      const x=(lx+st.x)*sx,y=(ly+st.y)*sy
      l=Math.min(l,x-glow);t=Math.min(t,y-glow);r=Math.max(r,x+glow);b=Math.max(b,y+glow)
    }
    return {f,px,py,rect:[Math.floor(l)-1,Math.floor(t)-1,Math.ceil(r)+1,Math.ceil(b)+1],foot:(actor.foot??actor.box[3])+st.y}
  }

  function sprite(g,f,x,y,alpha,night,flip){
    if(alpha<=0)return
    if(flip){
      g.save()
      g.translate(2*x+f.w,0)
      g.scale(-1,1)
      sprite(g,f,x,y,alpha,night)
      g.restore()
      return
    }
    if(night>0 && night<1){
      // Twilight: blend the exposures and add the violet hour in a scratch
      // canvas so it lands on the actor only.
      room(f.w,f.h)
      sc.globalCompositeOperation='copy'
      sc.globalAlpha=1
      sc.drawImage(art.sprites,f.x,f.y,f.w,f.h,0,0,f.w,f.h)
      sc.globalCompositeOperation='source-over'
      sc.globalAlpha=night
      sc.drawImage(art.spritesnight,f.x,f.y,f.w,f.h,0,0,f.w,f.h)
      sc.globalAlpha=1
      sc.globalCompositeOperation='source-atop'
      sc.fillStyle=dusk(night)
      sc.fillRect(0,0,f.w,f.h)
      sc.globalCompositeOperation='source-over'
      g.globalAlpha=alpha
      g.drawImage(scratch,0,0,f.w,f.h,x,y,f.w,f.h)
    }else{
      g.globalAlpha=alpha
      g.drawImage(night?art.spritesnight:art.sprites,f.x,f.y,f.w,f.h,x,y,f.w,f.h)
    }
    g.globalAlpha=1
  }

  // Head and tail lights after dark while the vehicle is running.
  function beams(g,actor,st,night){
    g.globalCompositeOperation='lighter'
    const [dx,dy]=st.moving?[st.dx,st.dy]:actor.idle
    for(const [lx,ly] of actor.tails||[]){
      const x=(lx+st.x)*sx,y=(ly+st.y)*sy,r=8*sx,gr=g.createRadialGradient(x,y,0,x,y,r)
      gr.addColorStop(0,'rgba(255,70,44,'+.6*night+')')
      gr.addColorStop(1,'rgba(255,40,30,0)')
      g.fillStyle=gr
      g.fillRect(x-r,y-r,2*r,2*r)
    }
    for(const [lx,ly] of actor.lights||[]){
      const x=(lx+st.x)*sx,y=(ly+st.y)*sy
      for(const [cx,cy,r,a] of [[x,y,7*sx,.55],[x+dx*14*sx,y+dy*14*sy,20*sx,.1]]){
        const gr=g.createRadialGradient(cx,cy,0,cx,cy,r)
        gr.addColorStop(0,'rgba(255,214,150,'+a*night*st.alpha+')')
        gr.addColorStop(1,'rgba(255,190,120,0)')
        g.fillStyle=gr
        g.fillRect(cx-r,cy-r,2*r,2*r)
      }
    }
  }

  // Draw into a layer, cut away whatever stands in front, then add the layer
  // to the picture. Each actor is masked alone, so depth order stays true.
  let layer=make(64,64),lc=layer.getContext('2d')
  function masked([l,t,r,b],occs,mode,fn){
    const lw=r-l,lh=b-t
    if(lw>layer.width || lh>layer.height){
      layer=make(Math.max(lw,layer.width),Math.max(lh,layer.height))
      lc=layer.getContext('2d')
    }
    // Clear all of it: Node's canvas can keep stale pixels after a partial clear.
    lc.clearRect(0,0,layer.width,layer.height)
    lc.save()
    lc.translate(-l,-t)
    fn(lc)
    lc.restore()
    // Untranslated on purpose: Skia's canvas bounds composite modes wrongly
    // under a large translation, and the review tools draw with it.
    lc.save()
    lc.globalCompositeOperation='destination-out'
    for(const {f} of occs){
      const L=Math.max(l,f.at[0]),T=Math.max(t,f.at[1]),w=Math.min(r,f.at[0]+f.w)-L,h=Math.min(b,f.at[1]+f.h)-T
      lc.drawImage(art.sprites,f.x+L-f.at[0],f.y+T-f.at[1],w,h,L-l,T-t,w,h)
    }
    lc.restore()
    g.save()
    g.globalCompositeOperation=mode
    g.drawImage(layer,0,0,lw,lh,l,t,lw,lh)
    g.restore()
  }

  function draw({actor,st,p},night){
    if(actor.draw){
      g.save()
      actor.draw(g,st,night,sx,sy)
      g.restore()
      return
    }
    if(actor.kind==='pose'){
      sprite(g,actor.a,actor.a.at[0],actor.a.at[1],1,night)
      if(st.b>0 && actor.b)sprite(g,actor.b,actor.b.at[0],actor.b.at[1],st.b,night)
      return
    }
    const occs=actor.occ.filter(o=>hit(p.rect,[o.f.at[0],o.f.at[1],o.f.at[0]+o.f.w,o.f.at[1]+o.f.h]))
    const lit=(actor.lights || actor.tails) && night>.05 && (st.moving || actor.idle)
    if(occs.length){
      masked(p.rect,occs,'source-over',c=>sprite(c,p.f,p.px,p.py,st.alpha,night,st.flip))
      if(lit)masked(p.rect,occs,'lighter',c=>beams(c,actor,st,night))
      return
    }
    sprite(g,p.f,p.px,p.py,st.alpha,night,st.flip)
    if(lit){
      g.save()
      beams(g,actor,st,night)
      g.restore()
    }
  }

  const hit=([l,t,r,b],[L,T,R,B])=>l<R && L<r && t<B && T<b
  function paint(rect,list,night){
    const [l,t,r,b]=rect
    g.save()
    g.beginPath()
    g.rect(l,t,r-l,b-t)
    g.clip()
    g.drawImage(buffer,l,t,r-l,b-t,l,t,r-l,b-t)
    for(const e of list.filter(e=>hit(e.p.rect,rect)).sort((x,y)=>x.p.foot-y.p.foot))draw(e,night)
    g.restore()
  }

  let key,shown=new Map()
  return (time,levels,events,hour=12)=>{
    const night=nightStep(pack,hour)
    const next=night+':'+levels.join(',')
    const list=[]
    for(const actor of actors){
      const st=actor.at(time)
      if(!st)continue
      const p=place(actor,st)
      list.push({actor,st,p,sig:p.rect.join()+':'+(st.frame)+':'+Math.round(st.alpha*48)+':'+Math.round((st.b||0)*48)+':'+(st.moving?1:0)+(st.flip?'f':'')})
    }
    for(const actor of extras){
      const st=actor.at(time)
      if(!st)continue
      const [l,t,r,b]=actor.bounds(st)
      list.push({actor,st,sig:st.sig,p:{foot:actor.foot,rect:[Math.floor(l*sx)-2,Math.floor(t*sy)-2,Math.ceil(r*sx)+2,Math.ceil(b*sy)+2]}})
    }
    if(next!==key || !time){
      key=next
      compose(night,levels)
      paint([0,0,canvas.width,canvas.height],list,night)
      shown=new Map(list.map(e=>[e.actor.id,e]))
      return
    }
    // Repaint the old and new footprint of every actor that changed.
    let dirty=[]
    const now=new Map(list.map(e=>[e.actor.id,e]))
    for(const actor of [...actors,...extras]){
      const was=shown.get(actor.id),is=now.get(actor.id)
      if(was?.sig===is?.sig)continue
      if(was)dirty.push(was.p.rect)
      if(is)dirty.push(is.p.rect)
    }
    shown=now
    if(!dirty.length)return
    // Merge overlapping rectangles so nothing is drawn twice.
    for(let merged=true;merged;){
      merged=false
      for(let i=0;i<dirty.length && !merged;i++)for(let j=i+1;j<dirty.length;j++){
        if(!hit(dirty[i],dirty[j]))continue
        const [a,b]=[dirty[i],dirty[j]]
        dirty[i]=[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])]
        dirty.splice(j,1)
        merged=true
        break
      }
    }
    for(const rect of dirty)paint(rect.map((v,i)=>Math.max(0,Math.min(i%2?canvas.height:canvas.width,v))),list,night)
  }
}
