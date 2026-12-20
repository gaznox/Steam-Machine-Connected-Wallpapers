import {createCanvas,loadImage} from '@napi-rs/canvas'
import {writeFile} from 'node:fs/promises'
import {bake as original} from '../last-train/bake.js'
import {skies} from './palette.js'

const clamp=n=>Math.min(1,Math.max(0,n))
const mix=(a,b,f)=>a+(b-a)*f
const smooth=n=>{const u=clamp(n);return u*u*(3-2*u)}
function ramp(stops,y){
  let i=1
  while(i<stops.length-1 && stops[i][0]<y)i++
  const a=stops[i-1],b=stops[i]
  const u=clamp((y-a[0])/(b[0]-a[0]))
  return a.slice(1).map((n,j)=>mix(n,b[j+1],u))
}

// The source sky is brightest near the moon and the city haze. Estimate
// cloud coverage relative to the local clear sky, keeping the pixel edges.
const atmosphere=[[0,108],[100,108],[200,114],[280,123],[318,131],[352,143],[389,160],[430,177],[475,195]]
// The far tower is as bright as the sky around it. [left, top, right, bottom]
// in drawing units, from the spire down.
const solid=[[1269.6,293,1272.6,340],[1264.5,334,1275.5,348],[1261.5,340,1280,348],
  [1254.5,346,1287.5,366],[1243.5,364,1296,398],[1221.5,396,1313.5,475],
  // The palest rooftops on the horizon, left to right.
  [1081,450,1090,475],[1090,444,1096,475],[1096,441,1102,475],[1102,438,1121,475],[1121,437,1129,475],
  [1129,432,1164.5,475],[1136,426.5,1152,475],[1164.5,406.5,1198.5,475],[1198.5,432,1221.5,475],
  [1203,429,1216,475],[1207,426.5,1213,475],[1313.5,431,1318,475],[1318,434,1322,475],[1322,438,1328,475],
  [1328,421.5,1393,475],[1333,419.5,1378.5,475],[1343,412.5,1370,475],[1376,412.5,1378.5,475],
  [1393,450,1398,475],[1398,447,1401,475],[1401,444,1412,475],[1412,450,1415,475],[1415,457,1423,475],
  [1423,448,1511,475],[1446,437.5,1467,475],[1470,437.5,1494,475],[1511,394.5,1561,475]]

export function skyAt(x,y,b){
  if(solid.some(([l,t,r,b])=>x>=l && x<r && y>=t && y<b))return 0
  if(x>1268 && x<1274 && y>292 && y<336)return 1
  if(x<519 && y>122+x*.105 || y>475)return 0
  if(x>232 && x<355 && y<110 && y>Math.max(0,(x-323)*.66,(262-x)*.67))return 0
  const edge=78+smooth((y-240)/118)*38+Math.max(0,y-355)*.5
  if(x<875 && y>300 && y<451)return smooth((b-edge+16)/16)
  return smooth((b-edge)/16)
}
function clouds(x,y,b,base){
  const d=(x-1356)**2+(y-140)**2
  if(d<26**2)return [0,0]
  const moon=38*Math.exp(-d/11500)+8*Math.exp(-d/48000)
  const residual=b-moon-base-14*(1-smooth((d-1800)/5900))
  const a=smooth((residual-7)/24)*smooth((d-26**2)/1300)
  const rim=smooth((residual-34)/30)
  const fade=1-smooth((y-322)/68)
  return [a*fade,rim*fade]
}

function skyColor(p,k,x,y,b,base,palette,sky,day,focus){
  const [body,edge]=clouds(x,y,b,base)
  const light=Math.exp(-(((x-focus)/354)**2+((y-365)/180)**2))
  for(let n=0;n<3;n++){
    const blue=mix(palette[n],palette[n+3],body)
    const color=mix(blue,palette[n+6],edge)
    const scatter=day ? .05 : [.73,.55,.14][n]
    p[k+n]=mix(p[k+n],color+(255-color)*scatter*light,sky)
  }
}

// Separate the cool ambient component, amber lamplight and green foliage.
// Blue intensity in this illustration also encodes distance through the haze.
const columns=[[22,74],[124,177],[221,279],[345,392],[441,483]]
function glass(x,y){
  if(x>=490 || y<220 || y>645)return false
  const row=y<360?y-222-x*.075:y<515?y-380-x*.04:y-540-x*.01
  return row>0 && row<97 && columns.some(([l,r])=>x>=l && x<=r)
}
function cityColor(p,k,x,y,r,g,b,day,dawn,focus){
  const near=x<519 || (x>1185 && y>625) || (x>878 && y>915) || (x<880 && y>812)
  const plant=(x>1200 && y>525 && (y<625 || y<726 && x<1380 || y<868 && x<1305 || y>804 && y<868 && x<1380 && r<140) || x>560 && x<655 && y>740 && y<812 || x<190 && y>460 && y<547)
  const green=plant && r<160 && (g<120 || r<g*1.18)?smooth((g-b*.76-4)/19)*smooth((g*1.55-r)/25):0
  const warm=clamp((r-b*.51)/140)
  const cool=clamp((g-b*.51)/112)
  const lamp=clamp(Math.max(warm,cool))
  const depth=smooth((b-72)/118)*(1-lamp*.75)
  const far=near?0:depth
  const bright=clamp((b-17)/91)
  const texture=(r*.36+g*.64-b*.445)*(1-lamp)**3
  const ink=clamp((b-6)/35)
  const ambient=ink*(day?.86:.53)
  const toward=Math.exp(-(((x-focus)/375)**2+((y-421)/242)**2))
  // Sun warms upper masonry and exposed roof edges. The cat and railings
  // stay dark against the sky. Recessed walls are cooler than the parapets.
  const wall=x<519 && y>124+x*.1 || x>1185 && y>650
  const brick=wall?smooth((b-39)/29)*(1-smooth((b-72)/26)):0
  const light=day?clamp(.92-y/1300+x/4500):clamp(.84-y/1100)
  // A nearby building casts a stepped shadow across the left wall.
  const edge=day?370+x*.6:dawn?190+x*.56:510-x*.42
  const shade=x<519 ? smooth((Math.floor(edge/3)*3-y)/7) : 0
  const window=glass(x,y)
  const hit=brick*light*(.54+.84*shade)*(window?.6:1)
  const beam=shade*smooth((b-27)/40)*(1-lamp)*(window?.47:1)
  const wet=near && (y>888 || y>613 && y<647 || y>810 && y<835)
  const spec=wet?smooth((b-82)/85):0
  const haze=day?[218,235,241]:dawn?[244,189,182]:[246,142,127]
  const bounce=day?[69,78,79]:dawn?[68,51,94]:[76,35,80]
  const sky=day?[151,213,246]:dawn?[254,192,173]:[255,133,116]
  for(let n=0;n<3;n++){
    const lit=day?[54,72,101][n]:[43,39,85][n]
    let color=[9,13,30][n]+ambient*lit+bright*bounce[n]+texture*.9
    color+=hit*(day?[72,26,-12]:[89,26,-15])[n]
    color+=beam*(day?[46,33,10]:dawn?[39,18,4]:[72,29,3])[n]
    color=mix(color,haze[n],far*.82)
    color+=(255-color)*toward*far*(day?.08:[.6,.36,.21][n])
    color=mix(color,sky[n],spec*.84)
    if(!day && wet){
      const shine=Math.exp(-(((x-focus)/154)**2))*smooth((b-51)/92)
      color=mix(color,[255,203,123][n],shine*.82)
    }
    const leaf=[.77,.98,.51][n]*(g*(day?1.08:.79)+ambient*48)
    color=mix(color,leaf,green)
    const emission=[r,g,b][n]
    const interior=day?[255,229,169][n]:[255,199,136][n]
    const strength=day?.61:.88
    p[k+n]=mix(color,emission*strength+interior*(1-strength),lamp*(1-green))
  }
}

// The original illustration includes a disc and a blue bloom. Reconstruct
// the small clear patch from local sky levels and attenuate the surrounding
// light falloff, retaining the contours of the original cloud banks.
export function moonless(p,W,sx,sy){
  const clear=[32,47,111]
  for(let j=0;j<290*sy;j++)for(let i=Math.floor(1176*sx);i<1536*sx;i++){
    const x=(i+.5)/sx,y=(j+.5)/sy
    const d=Math.hypot(x-1356,y-140)
    if(d>=142)continue
    const k=(j*W+i)*4
    const blend=smooth((d-18)/17)
    const falloff=(1-smooth((d-18)/124))
    for(let n=0;n<3;n++){
      const sky=clear[n]+(y-140)*.038
      const shaded=Math.max(sky,p[k+n]-[28,33,62][n]*falloff)
      p[k+n]=mix(sky,shaded,blend)
    }
  }
}

export async function bakeLighting(pack,out,W,H){
  const names=[]
  const [w,h]=pack.size,sx=W/w,sy=H/h
  for(const key of ['city','rail','shadows']){
    const image=await loadImage(out+'/'+key+'.png')
    const canvas=createCanvas(image.width,image.height),ctx=canvas.getContext('2d')
    ctx.drawImage(image,0,0)
    const data=ctx.getImageData(0,0,image.width,image.height),p=data.data,original=p.slice()
    const areas=key==='shadows'?pack.tiles:[[0,0,image.width,image.height,0,0]]
    const [lx,ty]=pack.events.find(e=>e.kind==='passage').clip
    const mask=key==='city'?ctx.createImageData(W,Math.ceil(475*sy)):null
    for(const variant of Object.keys(skies)){
      const day=variant==='day',dawn=variant==='dawn'
      const focus=dawn?pack.cycle.east:day?1140:pack.cycle.west
      for(const [u,v,width,height,dx,dy] of areas){
        for(let j=0;j<height;j++){
          const y=key==='rail'?ty+j:(dy+j+.5)/sy
          const palette=ramp(skies[variant],y),[base]=ramp(atmosphere,y)
          for(let i=0;i<width;i++){
            const k=4*((v+j)*image.width+u+i)
            if(!p[k+3])continue
            const x=key==='rail'?lx+i:(dx+i+.5)/sx
            const r=original[k],g=original[k+1],b=original[k+2]
            const sky=mask?skyAt(x,y,b):0
            if(sky<1)cityColor(p,k,x,y,r,g,b,day,dawn,focus)
            if(sky)skyColor(p,k,x,y,b,base,palette,sky,day,focus)
            if(mask && dawn && k<mask.data.length){
              const [cover]=clouds(x,y,b,base)
              mask.data[k+3]=255*sky*(1-.77*cover)
            }
          }
        }
      }
      ctx.putImageData(data,0,0)
      const name=variant+key
      names.push(name)
      await writeFile(out+'/'+name+'.png',await canvas.encode('png'))
    }
    if(mask){
      if(pack.cycle.moon){
        moonless(original,W,sx,sy)
        p.set(original)
        ctx.putImageData(data,0,0)
        await writeFile(out+'/city.png',await canvas.encode('png'))
      }
      const sky=createCanvas(W,mask.height)
      sky.getContext('2d').putImageData(mask,0,0)
      await writeFile(out+'/sky.png',await sky.encode('png'))
      names.push('sky')
    }
  }
  return names
}

export async function bake(pack,out,W,H){
  const textures=await original(pack,out,W,H)
  return textures.concat(await bakeLighting(pack,out,W,H))
}
