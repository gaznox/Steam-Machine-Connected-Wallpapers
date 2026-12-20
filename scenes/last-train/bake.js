import {createCanvas,loadImage} from '@napi-rs/canvas'
import {writeFile} from 'node:fs/promises'
import {skyAt} from './surface.js'
import {bakePlants,fill} from './plants.js'
import {warmth} from '../../engine/rooms.js'
import {bakeRoofs} from './roofs.js'
import {bakeSurface,cutSky,skyMask} from './cutout.js'

// Only the authoring pipeline needs to know the layout and palette of this city.
export async function bake(pack,out,W,H){
  const [w,h] = pack.size
  const canvas=createCanvas(W,H), ctx=canvas.getContext('2d')
  const source=await loadImage(pack.reference)
  const quiet=await loadImage(pack.empty)
  for(const img of [source,quiet]){
    if(img.width!==w || img.height!==h) throw Error('Unexpected layout size')
  }
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(source,0,0,W,H)
  await clearVents(ctx,W/w,H/h)
  await writeFile(out+'/city.png',await canvas.encode('png'))

  // Bake shadow layers once. Work from the same exposure for lit and unlit
  // so stairs, books, curtains, window frames and plants never change position.
  const layers=pack.anchors.map(([x,y,r,b,p],id)=>{
    const rects=[[x-p,y-p,r+p,b+p],...pack.reflections.filter(a=>a[0]===id).map(a=>a.slice(1))]
    const left=Math.max(0,Math.floor(Math.min(...rects.map(a=>a[0]))*W/w))
    const top=Math.max(0,Math.floor(Math.min(...rects.map(a=>a[1]))*H/h))
    const width=Math.min(W,Math.ceil(Math.max(...rects.map(a=>a[2]))*W/w))-left
    const height=Math.min(H,Math.ceil(Math.max(...rects.map(a=>a[3]))*H/h))-top
    return {left,top,width,height,patch:ctx.createImageData(width,height)}
  })
  const pixels=ctx.getImageData(0,0,W,H).data
  const opening=skyMask(pixels,W,H,W/w,H/h,skyAt)
  const clamp=x=>Math.min(1,Math.max(0,x))
  for(let j=0;j<H;j++) {
    const y=(j+.5)*h/H
    const candidates=pack.anchors.map((a,i)=>i).filter(i=>j>=layers[i].top && j<layers[i].top+layers[i].height)
    if(!candidates.length) continue
    for(let i=0;i<W;i++){
      const x=(i+.5)*w/W
      const k=(j*W+i)*4
      const r=pixels[k],g=pixels[k+1],b=pixels[k+2]
      if(r<b*.49 && g<b*.58) continue
      if(x>=799 && x<1186 && y>=675 && y<=736) continue
      let id=-1, distance=Infinity,reflected=false
      for(const n of candidates){
        const [x0,y0,x1,y1,radius]=pack.anchors[n]
        const a=Math.max(x0-x,0,x-x1),c=Math.max(y0-y,0,y-y1)
        const d=a*a+c*c
        if(d<=radius*radius && d<distance) {distance=d;id=n}
      }
      for(const [n,x0,y0,x1,y1] of pack.reflections){
        if(x>=x0 && x<x1 && y>=y0 && y<y1) {id=n; reflected=true; break}
      }
      if(id<0) continue
      const {left,top,width,patch}=layers[id]
      const q=((j-top)*width+i-left)*4
      const brightness=clamp((r*.44+g*.56)/232)
      const near=x<518 || x>1186 && y>625 || y>816 && x<840
      const depth=near ? 0 : y<645 || x>830 ? 1 : .48
      const base=depth*(x>910 && y>770 ? 57 : 26)
      const warmth=Math.max(r-.54*b,g-.62*b)
      const mask=clamp((warmth-1)/14)
      if(!mask) continue
      // Retain the underlying blue value in the masonry and fog.
      // Attenuate the orange component without outlining individual bricks.
      const spill=reflected || distance>0
      const blue=spill ? Math.min(near ? 91 : 138, b*.85 + brightness*38) :
        Math.min(b*.62 + brightness*38 + 12, 26+base*1.85+brightness*54)
      const z=Math.max(blue,base*1.65+brightness*22)
      patch.data[q]=Math.min(r,z*.418)
      patch.data[q+1]=Math.min(g,z*.46)
      patch.data[q+2]=z
      patch.data[q+3]=255*mask
    }
  }
  // Trim transparent borders on each patch. One atlas, one decode, integer
  // source and destination coordinates at UHD, including angled sills.
  const atlas=createCanvas(2048,4096), ac=atlas.getContext('2d')
  let u=0,v=0,row=0
  pack.tiles=layers.map(({left,top,width,height,patch},id)=>{
    let x0=width,x1=-1,y0=height,y1=-1
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      if(patch.data[4*(y*width+x)+3]){
        x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1)
      }
    }
    if(x1<x0) throw Error('Empty anchor '+id)
    const a=x1-x0+1,b=y1-y0+1
    if(u+a>atlas.width){v+=row+2;u=0;row=0}
    if(v+b>atlas.height) throw Error('Atlas overflow')
    ac.putImageData(patch,u-x0,v-y0,x0,y0,a,b)
    const tile=[u,v,a,b,left+x0,top+y0]
    row=Math.max(row,b); u+=a+2
    return tile
  })
  const trim=createCanvas(atlas.width,v+row)
  trim.getContext('2d').drawImage(atlas,0,0)
  await writeFile(out+'/shadows.png',await trim.encode('png'))

  // Give each room its own bulb. The shadow masks know what its light touches.
  const reach=atlas.getContext('2d').getImageData(0,0,trim.width,trim.height).data
  const warm=ctx.getImageData(0,0,W,H)
  pack.tiles.forEach(([u,v,a,b,x,y],id)=>{
    const tint=warmth(id)
    for(let j=0;j<b;j++)for(let i=0;i<a;i++){
      const k=reach[4*((v+j)*trim.width+u+i)+3]/255,q=4*((y+j)*W+x+i)
      if(k)for(let n=0;n<3;n++)warm.data[q+n]*=1+(tint[n]-1)*k
    }
  })
  ctx.putImageData(warm,0,0)
  await cutSky(warm.data,W,opening,out+'/cut.png')
  await writeFile(out+'/city.png',await canvas.encode('png'))

  // Only the disoccluded strip behind the vehicle comes from the second study.
  const passage=pack.events.find(e=>e.kind==='passage')
  const [l,t,r,b]=passage.clip
  const [bl,bt,br,bb]=passage.rear
  const rail=createCanvas(r-l,b-t+bb-bt), rc=rail.getContext('2d')
  rc.drawImage(quiet,-l,-t)
  const strip=rc.getImageData(0,0,r-l,b-t)
  for(let i=0;i<strip.data.length;i+=4){
    strip.data[i]*=1.087
    strip.data[i+1]*=.948
    strip.data[i+2]*=.817
    const x=i/4%rail.width, y=Math.floor(i/4/rail.width)
    const edge=16.8-5.9*x/300
    strip.data[i+3]=255*clamp(Math.min((y-edge+2)/2,(b-t-y)/4,(337-x)/20))
  }
  rc.clearRect(0,0,rail.width,rail.height)
  rc.putImageData(strip,0,0)
  // Under it, the front of the train with its headlights painted out. Going
  // the other way, this is the back.
  const face=createCanvas(br-bl,bb-bt),fc=face.getContext('2d')
  fc.drawImage(source,-bl,-bt)
  const patch=fc.getImageData(0,0,br-bl,bb-bt),off=new Uint8Array((br-bl)*(bb-bt)).fill(1)
  for(const [x0,y0,x1,y1] of passage.dark)for(let y=y0;y<y1;y++)off.fill(0,(y-bt)*(br-bl)+x0-bl,(y-bt)*(br-bl)+x1-bl)
  const plain=fill(patch.data,br-bl,bb-bt,off)
  const across=br-bl,hidden=i=>!off[i] || !off[i-1] || !off[i+1] || !off[i-across] || !off[i+across]
  for(let i=0;i<off.length;i++){
    if(!off[i])for(let k=0;k<3;k++)patch.data[4*i+k]=plain[4*i+k]
    if(!hidden(i))patch.data[4*i+3]=0
  }
  rc.putImageData(patch,0,b-t)
  await writeFile(out+'/rail.png',await rail.encode('png'))
  // The lighting needs the city as it stands after the first train has gone.
  ctx.drawImage(rail,0,0,r-l,b-t,l*W/w,t*H/h,(r-l)*W/w,(b-t)*H/h)
  const plants=await bakePlants(pack,pixels,out,W,H)
  pack.plants.clean(ctx)
  delete pack.plants.clean
  await bakeSurface(ctx.getImageData(0,0,W,H).data,W,H,W/w,H/h,opening,pack.anchors,out+'/surface.png')
  await bakeRoofs(pack,out,W,H)
  return ['city','shadows','rail',...plants]
}

// Restore only the small areas originally hidden by painted steam. Rows
// describe [height, left, right] in the original drawing. The feather runs
// inside each mask and protects adjacent details and foreground foliage.
const cutouts=[
  [[338,621,679],[361,615,679],[375,614,670],[391,599,655],
    [403,596,640],[418,599,620],[421,603,613]],
  [[719,691,742],[737,683,741],[759,669,727],[772,657,714],
    [793,656,699],[800,659,683],[810,660,680],[819,662,678]],
  [[458,1461,1495],[475,1458,1495],[484,1442,1495],[508,1442,1492],
    [526,1430,1488],[542,1429,1468],[557,1430,1463],[567,1436,1459],[576,1441,1456]],
  [[494,937,978],[513,930,977],[531,923,963],[541,924,950],[545,928,939]],
  [[448,1235,1271],[470,1219,1271],[491,1210,1258],[505,1205,1235],[517,1209,1222]]
]
// Local color offsets match the haze and masonry at each depth.
// Behind the last stack the pale sky and darker tower need separate ramps.
const balance=[[1,0,-9],[4,2,-2],[-4,-5,-18],[5,3,-4],[3,2,-6]]
const sky=[10,7,3]
async function clearVents(ctx,sx,sy){
  const plate=await loadImage('scenes/last-train/clear.png')
  for(const [index,lines] of cutouts.entries()){
    const left=Math.floor(Math.min(...lines.map(a=>a[1]))*sx)
    const top=Math.floor(lines[0][0]*sy)
    const width=Math.ceil(Math.max(...lines.map(a=>a[2]))*sx)-left
    const height=Math.ceil(lines.at(-1)[0]*sy)-top
    const crop=createCanvas(width,height).getContext('2d')
    crop.imageSmoothingQuality='high'
    crop.drawImage(plate,-left,-top,plate.width*sx,plate.height*sy)
    const replacement=crop.getImageData(0,0,width,height).data
    const patch=ctx.getImageData(left,top,width,height)
    for(let j=0;j<height;j++){
      const y=(top+j+.5)/sy
      const n=lines.findIndex(([row])=>row>y)
      if(n<=0)continue
      const [ay,al,ar]=lines[n-1], [by,bl,br]=lines[n]
      const u=(y-ay)/(by-ay)
      const l=al+u*(bl-al),r=ar+u*(br-ar)
      for(let i=0;i<width;i++){
        const x=(left+i+.5)/sx
        const k=4*(j*width+i)
        // The foreground chimney has a cap in the clean exposure.
        const feather=index===1 ? 4:3
        const edge=Math.min(x-l,r-x,y-lines[0][0],lines.at(-1)[0]-y)
        const mix=Math.max(0,Math.min(1,edge/feather))
        const haze=index===4 && y<495 ? Math.max(0,Math.min(1,(replacement[k+2]-153)/14)) : 0
        for(let p=0;p<3;p++){
          const bias=balance[index][p]*(1-haze)+sky[p]*haze
          patch.data[k+p]+=mix*(replacement[k+p]+bias-patch.data[k+p])
        }
      }
    }
    ctx.putImageData(patch,left,top)
  }
}
