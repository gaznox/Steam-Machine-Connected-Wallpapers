import {createCanvas,loadImage} from '@napi-rs/canvas'
import {writeFile} from 'node:fs/promises'
import {bake as bakeStreet,grade} from '../maple-street/bake.js'

// Authoring step for Maple Street Live. The street textures come from the
// Maple Street bake run on a live base: the approved drawing with the empty
// street painted under every car and walker, so nobody is left behind as a
// ghost when they move. Sprites get a matching night exposure: the same
// moonlit grade, plus whatever lamp halo or shop glow falls on that spot.
export async function bake(pack,out,W,H){
  if(!pack.frames)throw Error('Run python3 tools/maple-live-cast.py to cut the cast first')
  const [atlas,master]=await Promise.all([loadImage(pack.atlas),loadImage(pack.source)])
  const base=createCanvas(W,H),b=base.getContext('2d')
  b.drawImage(master,0,0)
  const frames=Object.entries(pack.frames)
  for(const [key,f] of frames)if(key.endsWith(':under'))b.drawImage(atlas,f.x,f.y,f.w,f.h,f.at[0],f.at[1],f.w,f.h)
  // Exposures of the untouched drawing give the light that falls on each
  // actor where the artist painted it.
  const ref=await bakeStreet(pack,null,W,H,{image:master,keep:true})
  // The bus takes its lit windows along, so its spot on the street is dark.
  const cars=pack.cast.filter(a=>a.kind==='drive').map(a=>a.box)
  const inside=([a,b,c,d],[x0,y0,x1,y1])=>a>=x0-8 && b>=y0-8 && c<=x1+8 && d<=y1+8
  const shops=pack.shops.filter(z=>!cars.some(box=>inside(z,box)))
  await bakeStreet({...pack,shops},out,W,H,{image:base})

  const A=atlas.width,B=atlas.height
  const c=createCanvas(A,B),g=c.getContext('2d')
  g.drawImage(atlas,0,0)
  // Under patches are only needed for the base. Occluders keep their alpha.
  for(const [key,f] of frames)if(key.endsWith(':under'))g.clearRect(f.x,f.y,f.w,f.h)
  const day=g.getImageData(0,0,A,B)
  const night=g.createImageData(A,B)
  const D=day.data,N=night.data,RD=ref.day.data,RN=ref.night.data
  for(const [key,f] of frames){
    if(key.endsWith(':under'))continue
    for(let y=0;y<f.h;y++)for(let x=0;x<f.w;x++){
      const k=4*((f.y+y)*A+f.x+x),hx=f.at[0]+x,hy=f.at[1]+y
      if(!D[k+3])continue
      N[k+3]=D[k+3]
      if(hx<0||hy<0||hx>=W||hy>=H)continue
      const r=4*(hy*W+hx)
      const [lr,lg,lb]=grade(RD[r],RD[r+1],RD[r+2])
      const [nr,ng,nb]=grade(D[k],D[k+1],D[k+2])
      N[k]=nr+RN[r]-lr;N[k+1]=ng+RN[r+1]-lg;N[k+2]=nb+RN[r+2]-lb
    }
  }
  const save=async(name,data)=>{
    g.clearRect(0,0,A,B)
    g.putImageData(data,0,0)
    await writeFile(out+'/'+name+'.png',await c.encode('png'))
  }
  await save('sprites',day)
  await save('spritesnight',night)
  return pack.textures
}
