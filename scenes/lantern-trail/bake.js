// Extra textures for the live light: the painting without any lantern light
// on the boards, that light by itself, and a map of the forest.
import {createCanvas} from '@napi-rs/canvas'
import {writeFile} from 'node:fs/promises'
import {pack} from './pack.js'
import {box,distances,smooth} from './depth.js'

// The wet walk, then the strips of it where lanterns are mirrored.
const boards=[[838,536],[1000,556],[1130,585],[1250,608],[1400,645],[1485,690],[1480,718],[1420,770],[1395,815],
  [1400,860],[1430,941],[715,941],[800,900],[960,840],[1130,745],[1215,690],[1215,655],[1165,625],[1010,588],[838,552]]
const strips=[[1186,588,1306,846],[1282,636,1436,960],[1150,800,1330,990]]
const stream=[[[505,540],[620,540],[700,640],[725,690],[835,735],[835,830],[700,815],[640,735],[560,650]]]
const {mirror}=pack
const luma=(r,g,b)=>.3*r+.5*g+.2*b
function shape(W,H,points,blur){
  const c=createCanvas(W,H),g=c.getContext('2d')
  g.scale(W/1672,H/941)
  g.beginPath()
  points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y))
  g.fill()
  const d=g.getImageData(0,0,W,H).data,a=new Float32Array(W*H)
  for(let i=0;i<a.length;i++)a[i]=d[4*i+3]/255
  return blur?box(a,W,H,blur):a
}

// Plate holds the 4K painting with its lanterns already dark.
export async function bakeLight(plate,out,W,H){
  const p=plate.data,k=W/1672,walk=shape(W,H,boards)
  const [ml,mt,mw,mh]=mirror,w=Math.round(mw*k),h=Math.round(mh*k),left=Math.round(ml*k),top=Math.round(mt*k)
  const glow=createCanvas(2*w,h),g=glow.getContext('2d'),lit=g.createImageData(2*w,h),q=lit.data
  // Board color without a lantern in it, row by row from the plain parts.
  const rows=[]
  for(let y=Math.floor(580*k);y<H;y++){
    const seen=[]
    for(let x=Math.floor(840*k);x<1400*k;x+=5){
      if(!walk[y*W+x] || strips.some(([l,t,r,b])=>x/k>l && x/k<r && y/k>t-12 && y/k<b+12))continue
      const i=4*(y*W+x)
      seen.push([p[i],p[i+1],p[i+2]])
    }
    if(seen.length>12){
      seen.sort((a,b)=>luma(...a)-luma(...b))
      rows[y]=seen[Math.floor(seen.length*.5)]
    }
  }
  // Where the two strips meet there is no plain board. Blend across.
  const known=Object.keys(rows).map(Number)
  for(let y=known[0];y<H;y++){
    if(rows[y])continue
    const a=known.findLast(v=>v<y),b=known.find(v=>v>y)??a,f=b>a?(y-a)/(b-a):0
    const near=(n,d)=>[0,1,2].map(c=>{let s=0,m=0;for(let j=0;j<40;j++){const r=rows[n+d*j];if(r && known.includes(n+d*j)){s+=r[c];m++}}return s/m})
    const u=near(a,-1),v=near(b,1)
    rows[y]=u.map((n,c)=>n+(v[c]-n)*f)
  }
  const usual=y=>{
    const sum=[0,0,0]
    let n=0
    for(let j=y-26;j<=y+26;j+=2)if(rows[j]){for(let c=0;c<3;c++)sum[c]+=rows[j][c];n++}
    return sum.map(v=>v/Math.max(1,n))
  }
  for(let y=top;y<Math.min(H,top+h);y++){
    const plain=usual(y),tone=luma(...plain)
    for(let x=left;x<left+w;x++){
      const n=y*W+x,i=4*n,u=x/k,v=y/k
      if(!walk[n])continue
      const on=Math.max(...strips.map(([l,t,r,b])=>smooth((u-l)/22)*smooth((r-u)/22)*smooth((v-t)/16)*smooth((b-v)/16)))
      const now=luma(p[i],p[i+1],p[i+2]),over=now-tone*1.02
      if(!on || over<=0)continue
      for(let c=0;c<3;c++){
        // Keep a little of the grain so the strip does not look wiped.
        const bare=plain[c]*(1.02+.26*Math.min(1,over/110)),cut=on*Math.max(0,p[i+c]-bare)
        p[i+c]-=cut
        const part=smooth((u+.0024*Math.max(0,v-640)**2-1262)/56),at=4*((y-top)*2*w+x-left)
        q[at+c]=cut*(1-part)
        q[at+4*w+c]=cut*part
      }
    }
  }
  for(let i=3;i<q.length;i+=4)q[i]=255
  g.putImageData(lit,0,0)
  await writeFile(out+'/shine.png',await glow.encode('png'))
  const bare=createCanvas(W,H)
  bare.getContext('2d').putImageData(plate,0,0)
  await writeFile(out+'/bare.png',await bare.encode('png'))
  await writeFile(out+'/dry.png',await bakeDry(plate,W,H).encode('png'))
}

// The walk with the water gone: no sky in it, paler and less red. Leaves on
// it stay as they are.
export const dryPart=[700,536,800,405]
export function bakeDry(plate,W,H){
  const [l,t,w,h]=dryPart,c=createCanvas(W,H)
  c.getContext('2d').putImageData(plate,0,0)
  const out=createCanvas(w,h),g=out.getContext('2d')
  g.imageSmoothingQuality='high'
  g.drawImage(c,l*W/1672,t*H/941,w*W/1672,h*H/941,0,0,w,h)
  const image=g.getImageData(0,0,w,h),p=image.data,tone=new Float32Array(w*h)
  for(let i=0;i<w*h;i++)tone[i]=luma(p[4*i],p[4*i+1],p[4*i+2])
  // Boards without their shine are about as bright as the middle of the row.
  for(let y=0;y<h;y++){
    const row=[]
    for(let j=Math.max(0,y-5);j<=Math.min(h-1,y+5);j++)for(let x=0;x<w;x+=3){
      const i=j*w+x,[r,,b]=p.subarray(4*i,4*i+3)
      if(r-b<75 && r>b && tone[i]>24)row.push(tone[i])
    }
    row.sort((a,b)=>a-b)
    const usual=row[Math.floor(row.length*.42)]||70
    for(let x=0;x<w;x++){
      const i=y*w+x,[r,gr,b]=p.subarray(4*i,4*i+3),leafy=smooth((r-b-92)/30)
      const over=Math.max(0,tone[i]-usual),kept=tone[i]-over*.80
      const wood=[1.42,.95,.73].map(v=>v*(kept*1.10+5))
      for(let k=0;k<3;k++)p[4*i+k]=wood[k]*(1-leafy)+[r,gr,b][k]*leafy
    }
  }
  g.putImageData(image,0,0)
  return out
}

// Red is distance, green is standing water, blue is open air under the crowns.
export async function bakeMap(source,air,out){
  const w=836,h=470,c=createCanvas(w,h),g=c.getContext('2d')
  g.imageSmoothingQuality='high'
  g.drawImage(source,0,0,w,h)
  const d=g.getImageData(0,0,w,h),far=distances(d.data,w,h)
  const wet=shape(w,h,boards,2),water=stream.map(s=>shape(w,h,s,3))
  const open=air.getContext('2d').getImageData(0,0,836,362).data
  for(let i=0;i<w*h;i++)d.data.set([255*far[i],255*Math.max(wet[i],...water.map(s=>.5*s[i])),i<w*362?open[4*i+3]:0,255],4*i)
  g.putImageData(d,0,0)
  await writeFile(out+'/map.png',await c.encode('png'))
}
