// Lift plants and antennas off the painting so the wind can move them. Each
// becomes a cut-out plus a clean piece of whatever is behind it, both with
// the rooms around it lit and with them empty.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {writeFile} from 'node:fs/promises'
import {clamp,smooth} from './surface.js'

const green=(r,g,b)=>smooth((g-b*.76-4)/19)*smooth((g*1.55-r)/25)
// Where each thing is, in drawing units, and how to tell it from its
// surroundings. Pots, sills and masts' footings stay behind. Wide asks for
// everything around it that must not be mistaken for background.
const shapes={
  planter:{dark:128,
    inside:(x,y)=>x>1370 && x<1444.6 && y>546 && (y<590.2 || x<1383.2 && y<594),
    solid:(x,y)=>!(y<590.2 && x<1446 || x<1383 && y<597)},
  ivy:{dark:80,leafy:true,
    inside:(x,y)=>x>1453 && x<1572 && y>525 && (y<578.6 || x<1466.5 && y<593 || x>1562.5 && y<583),
    solid:(x,y)=>y>=578.6 && x>1465 && x<1564 || y>593 || x<1450},
  rooftop:{dark:0,leafy:true,
    inside:(x,y)=>x>1203 && x<1292 && y>812 && (y<858 || x<1212.5 && y<864) && !(x>1262 && y<824.5),
    solid:(x,y)=>y>=858 && x>1211 || y>864 || x>1262 && y<824},
  terrace:{dark:66,leafy:true,
    inside:(x,y)=>x>568.5 && x<650 && y>746 && (y<789.4 || x<575 && y<793),
    solid:(x,y)=>y>=789.4 && x>574 || y>793 || x<567},
  vine:{dark:0,leafy:true,
    inside:(x,y)=>x>1241 && y>648 && y<826 && x<(y<723?1358:1303) && !(y>800 && x<1264),
    solid:(x,y)=>x>1303 && y>721 || y>798 && x<1266,
    // Courses of brick run level, so plain wall beside the vine can stand in
    // for the wall behind it.
    twin:(x,y)=>y<722?118:-54},
  sill:{dark:0,leafy:true,
    inside:(x,y)=>x>124 && x<174 && y>484 && y<537,
    solid:(x,y)=>y<484,
    twin:(x,y)=>y>500?-52:0},
  aerial:{dark:122,thin:85,
    inside:(x,y)=>x>414 && x<545 && y>(x<500?91:96) && y<164.5,
    solid:(x,y)=>y>165},
  // From the paws up. Its shadow and the foot of the tail stay on the wall.
  cat:{dark:104,margin:9,
    inside:(x,y)=>x>1292 && x<1357 && y>560 && y<(x<1326?617.5:612),
    solid:(x,y)=>y>=(x<1326?617.5:611)},
  mast:{dark:122,thin:85,
    inside:(x,y)=>x<78 && y>22 && y<82 && !(x>72 && y>70),
    solid:(x,y)=>y>83 || x>74 && y>70}
}

function matte(p,w,h,at,{inside,solid,dark,leafy,thin=40,margin=leafy?6:4},twin){
  const R=margin
  const leaf=new Uint8Array(w*h),open=new Uint8Array(w*h),alpha=new Float32Array(w*h)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const q=j*w+i,[r,g,b]=[p[4*q],p[4*q+1],p[4*q+2]]
    if(inside(...at(i,j)) && (b<dark || leafy && green(r,g,b)>.35))leaf[q]=1
  }
  const close=new Uint8Array(w*h)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++)if(leaf[j*w+i])
    for(let v=Math.max(0,j-R);v<=Math.min(h-1,j+R);v++)close.fill(1,v*w+Math.max(0,i-R),v*w+Math.min(w,i+R+1))
  for(let j=0;j<h;j++)for(let i=0;i<w;i++)open[j*w+i]=close[j*w+i] || solid(...at(i,j))?0:1
  const back=fill(p,w,h,open,twin)
  // How far each pixel is from the background, against the most its
  // neighbors manage, says how full of leaf it is.
  const far=new Float32Array(w*h)
  for(let q=0;q<w*h;q++){
    const d=[0,1,2].map(k=>back[4*q+k]-p[4*q+k])
    far[q]=leafy?Math.max(0,d[0]*.3+d[1]*.5+d[2]*.2,dark?d[2]*.8:0):Math.max(0,d[2])
  }
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const q=j*w+i
    if(!close[q] || !inside(...at(i,j)))continue
    let most=leafy?14:thin
    for(let v=Math.max(0,j-3);v<=Math.min(h-1,j+3);v++)for(let u=Math.max(0,i-3);u<=Math.min(w-1,i+3);u++)most=Math.max(most,far[v*w+u])
    const a=clamp((far[q]/most-.06)/.74)
    alpha[q]=leafy?Math.max(a,smooth(green(p[4*q],p[4*q+1],p[4*q+2])*1.8)):a
  }
  // Nothing thin enough to lack a solid middle belongs to the cut-out.
  const cut=alpha.map((a,q)=>a && a<.7 && !beside(alpha,w,h,q,.7).length?0:a)
  // Pots, sills and ledges are neither, and keep their own paint.
  const kept=cut.map((a,q)=>!a && solid(...at(q%w,Math.floor(q/w)))?1:0)
  return {open,alpha:cut,kept}
}
function beside(alpha,w,h,q,least){
  const i=q%w,j=(q-i)/w,out=[]
  for(let v=Math.max(0,j-3);v<=Math.min(h-1,j+3);v++)for(let u=Math.max(0,i-3);u<=Math.min(w-1,i+3);u++)
    if(alpha[v*w+u]>=least)out.push([v*w+u,1/(1+(u-i)**2+(v-j)**2)])
  return out
}
// Spread the surroundings smoothly across the hole. With a twin patch from
// elsewhere, its detail is kept and only the difference is spread.
export function fill(p,w,h,open,twin){
  const out=Float32Array.from(p),mean=[0,0,0]
  if(twin)for(let i=0;i<out.length;i++)out[i]-=twin[i]
  let n=0
  for(let i=0;i<w*h;i++)if(open[i]){n++;for(let k=0;k<3;k++)mean[k]+=out[4*i+k]}
  for(let i=0;i<w*h;i++)if(!open[i])for(let k=0;k<3;k++)out[4*i+k]=mean[k]/n
  // Over-relaxed sweeps settle a hole this size in a few hundred rounds.
  const holes=[]
  for(let j=0;j<h;j++)for(let i=0;i<w;i++)if(!open[j*w+i])holes.push([j*w+i,i?-1:1,i<w-1?1:-1,j?-w:w,j<h-1?w:-w])
  for(let round=0;round<400;round++)for(const [q,l,r,u,d] of holes)for(let k=0;k<3;k++){
    const i=4*q+k
    out[i]+=1.85*((out[i+4*l]+out[i+4*r]+out[i+4*u]+out[i+4*d])/4-out[i])
  }
  if(twin)for(let i=0;i<out.length;i++)out[i]=Math.max(.7*twin[i],Math.min(255,out[i]+twin[i]))
  return out
}

// Also leaves behind a way to clear the plants off another picture, for the
// lighting map.
export async function bakePlants(pack,source,out,W,H,variants=['']){
  const sx=W/pack.size[0],sy=H/pack.size[1]
  const boxes=pack.plants.map(({box:[l,t,r,b]})=>{
    // Even numbers line up with the half-size lighting map.
    const even=n=>2*Math.round(n/2),x=even(l*sx),y=even(t*sy)
    return {x,y,w:even(r*sx)-x,h:even(b*sy)-y}
  })
  // Night decides what is leaf, where it is easiest to tell.
  const crop=(p,{x,y,w,h})=>{
    const c=new Uint8ClampedArray(4*w*h)
    for(let j=0;j<h;j++)c.set(p.subarray(4*((y+j)*W+x),4*((y+j)*W+x+w)),4*j*w)
    return c
  }
  const twinOf=(p,{x,y,w,h},{twin})=>{
    if(!twin)return
    const c=new Float32Array(4*w*h)
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const shift=Math.round(twin((x+i+.5)/sx,(y+j+.5)/sy)*sx)
      // No twin here means plain spreading.
      if(shift)for(let k=0;k<3;k++)c[4*(j*w+i)+k]=p[4*((y+j)*W+x+i+shift)+k]
    }
    return c
  }
  const masks=pack.plants.map((plant,n)=>{
    const {x,y,w,h}=boxes[n]
    return matte(crop(source,boxes[n]),w,h,(i,j)=>[(x+i+.5)/sx,(y+j+.5)/sy],shapes[plant.shape],twinOf(source,boxes[n],shapes[plant.shape]))
  })
  // Which room's light falls on each pixel. Most are read straight from the
  // shadow masks. The rest follow the room that reaches this plant most.
  const atlas=await loadImage(out+'/shadows.png'),rooms=createCanvas(atlas.width,atlas.height).getContext('2d')
  rooms.drawImage(atlas,0,0)
  const shade=rooms.getImageData(0,0,atlas.width,atlas.height).data
  const homes=boxes.map(({x,y,w,h})=>{
    const room=new Uint8Array(w*h),count={}
    pack.tiles.forEach(([u,v,a,b,tx,ty],id)=>{
      for(let j=Math.max(0,ty-y);j<Math.min(h,ty+b-y);j++)for(let i=Math.max(0,tx-x);i<Math.min(w,tx+a-x);i++)
        if(shade[4*((v+y+j-ty)*atlas.width+u+x+i-tx)+3]>8){room[j*w+i]=id+1;count[id+1]=(count[id+1]||0)+1}
    })
    const [main]=Object.entries(count).sort((a,b)=>b[1]-a[1])[0]||[0]
    return room.map(v=>v||+main)
  })
  let width=0,height=0
  pack.plants.forEach((plant,n)=>{
    const {x,y,w,h}=boxes[n]
    plant.sheet=[0,height,w,h,x,y]
    plant.rooms=[...new Set(homes[n])].filter(Boolean).map(v=>v-1)
    // Rooms whose extra glow, when shared, reaches this far.
    plant.glow=pack.anchors.map(([l,t,r,b],id)=>[id,(l+r)/2,(t+b)/2,Math.max(r-l,b-t)*.96])
      .filter(([,cx,cy,r])=>cx+r>x/sx && cx-r<(x+w)/sx && cy+r>y/sy && cy-r<(y+h)/sy)
    plant.rooms=[...new Set([...plant.rooms,...plant.glow.map(g=>g[0])])]
    width=Math.max(width,5*w);height+=h
  })
  const names=[]
  pack.plants.clean=c=>{
    for(const [n,{open,kept}] of masks.entries()){
      const {x,y,w,h}=boxes[n],image=c.getImageData(x,y,w,h)
      const back=fill(image.data,w,h,open,twinOf(c.getImageData(0,0,W,H).data,boxes[n],shapes[pack.plants[n].shape]))
      for(let i=0;i<w*h;i++)if(!open[i] && !kept[i])for(let k=0;k<3;k++)image.data[4*i+k]=back[4*i+k]
      c.putImageData(image,x,y)
    }
  }
  for(const variant of variants){
    const plate=createCanvas(W,H),c=plate.getContext('2d')
    c.drawImage(await loadImage(out+'/'+variant+'city.png'),0,0)
    const states=[c.getImageData(0,0,W,H).data]
    const dim=await loadImage(out+'/'+variant+'shadows.png')
    for(const [u,v,a,b,x,y] of pack.tiles)c.drawImage(dim,u,v,a,b,x,y,a,b)
    states.push(c.getImageData(0,0,W,H).data)
    const sheet=createCanvas(width,height),s=sheet.getContext('2d')
    // Panes from left to right: lit background, lit leaves, the same two
    // with every room empty, then the room numbers.
    for(const [n,{alpha,open,kept}] of masks.entries()){
      const {w,h}=boxes[n],image=s.createImageData(5*w,h),o=image.data
      for(const [state,whole] of states.entries()){
        const p=crop(whole,boxes[n]),back=fill(p,w,h,open,twinOf(whole,boxes[n],shapes[pack.plants[n].shape]))
        for(let j=0;j<h;j++)for(let i=0;i<w;i++){
          const q=j*w+i,a=alpha[q],left=4*(j*5*w+i+2*state*w),right=left+4*w
          for(let k=0;k<3;k++)o[left+k]=kept[q]?p[4*q+k]:back[4*q+k]
          o[left+3]=255
          if(!a)continue
          // Soft edges hold a little of the old background. Take it out, but
          // never stray far from the solid part beside them.
          const solid=a<.9?beside(alpha,w,h,q,.9):[]
          if(solid.length){
            for(let k=0;k<3;k++){
              const near=solid.map(([at])=>p[4*at+k]),clean=(p[4*q+k]-(1-a)*back[4*q+k])/a
              // Against open sky the faintest fringe shows, so use theirs alone.
              o[right+k]=pack.plants[n].sky?near.reduce((t,v,i)=>t+v*solid[i][1],0)/solid.reduce((t,v)=>t+v[1],0):Math.max(Math.min(...near)-12,Math.min(Math.max(...near)+12,clean))
            }
          }else for(let k=0;k<3;k++)o[right+k]=p[4*q+k]
          o[right+3]=255*a
        }
      }
      for(let j=0;j<h;j++)for(let i=0;i<w;i++){
        const at=4*(j*5*w+i+4*w)
        o[at]=homes[n][j*w+i];o[at+3]=255
      }
      s.putImageData(image,0,pack.plants[n].sheet[1])
    }
    names.push(variant+'plants')
    await writeFile(out+'/'+variant+'plants.png',await sheet.encode('png'))
  }
  return names
}
