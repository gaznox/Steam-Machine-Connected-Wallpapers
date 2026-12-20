// Everything in the forest that gives to the wind. Leaves are told from
// what is behind them by color, inside areas drawn around each plant.
import {createCanvas} from '@napi-rs/canvas'
import {box,smooth} from './depth.js'
const W=1672,H=941

// How a pixel is known to be leaf: near means darker than the haze behind,
// red and green go by color.
const near=(r,g,b)=>smooth((104-b)/22)
const red=(r,g,b)=>smooth((r-b-62)/34)*smooth((r-g-30)/24)*smooth((r-118)/34)
const green=(r,g,b)=>smooth((g-b-13)/18)*smooth((g-r+38)/17)*smooth((g-52)/26)
// Ferns with the tan ribs they hang from.
const fern=(r,g,b)=>Math.max(green(r,g,b),smooth((r-b-42)/22)*smooth((r-100)/24)*smooth((g-.53*r)/12))
// Leaves with the thin dark twigs between them.
const spray=(r,g,b)=>Math.max(red(r,g,b),smooth((37-(r+g+b)/3)/9))
const either=(...c)=>Math.max(red(...c),green(...c))

// Area, kind, distance in metres, how far it gives, and the place it grows
// from with the length over which it comes free.
export const plants=[
  // The bough over the stream, held by the trunk and the owl's perch.
  {is:near,far:9,give:1,root:[330,110],free:430,area:[[300,0],[600,0],[680,6],[680,56],[614,64],[614,86],[672,82],[712,110],[770,138],[770,160],[737,182],[690,184],[640,170],[634,207],[598,207],[560,165],[528,182],[562,214],[560,224],[541,252],[486,248],[484,186],[468,182],[405,168],[364,156],[362,64],[300,62]]},
  {is:near,far:8,give:.62,hangs:[[228,240],[300,243],[350,234],[400,217],[484,186]],free:75,area:[[226,232],[330,212],[484,178],[486,252],[392,288],[347,324],[236,326]]},
  {is:red,far:7,give:.55,root:[110,-60],free:130,area:[[0,0],[300,0],[300,60],[232,66],[200,48],[60,56],[0,62]]},
  {is:red,far:24,give:.5,root:[1195,70],free:260,area:[[832,0],[1188,0],[1188,150],[1130,206],[1000,190],[982,172],[1062,118],[1000,84],[958,102],[926,66],[832,92]]},
  {is:spray,far:9,give:.9,root:[1690,60],free:330,area:[[1298,0],[1672,0],[1672,96],[1652,114],[1580,136],[1556,102],[1518,82],[1452,112],[1400,128],[1340,134],[1298,104]]},
  {is:red,far:10,give:.8,root:[1700,330],free:150,area:[[1512,372],[1512,330],[1566,256],[1672,252],[1672,402],[1620,402],[1550,380]]},
  {is:red,far:6,give:.8,root:[40,700],free:170,area:[[0,508],[88,508],[168,548],[168,684],[110,694],[0,694]]},
  {is:red,far:14,give:.8,root:[450,745],free:100,area:[[376,622],[480,618],[546,680],[540,728],[440,704],[376,660]]},
  {is:red,far:24,give:.5,root:[1130,490],free:170,area:[[934,395],[1000,350],[1180,350],[1168,440],[1080,484],[1000,484],[1060,440],[940,420]]},
  {is:either,far:15,give:.8,root:[1380,520],free:130,area:[[1250,450],[1320,410],[1440,410],[1440,520],[1410,570],[1300,580],[1290,500]]},
  {is:either,far:12,give:.8,root:[1640,470],free:170,area:[[1400,390],[1672,386],[1672,570],[1500,560],[1400,500]]},
  {is:either,far:11,give:.6,root:[1385,628],free:80,area:[[1254,560],[1430,548],[1430,620],[1310,612],[1254,598]]},
  {is:green,far:13,give:.95,root:[356,620],free:110,area:[[248,528],[390,518],[478,590],[478,622],[400,650],[290,650],[248,580]]},
  {is:either,far:11,give:.95,root:[812,640],free:110,area:[[684,650],[716,574],[820,568],[880,610],[860,690],[740,716],[700,700]]},
  {is:either,far:9,give:1,root:[985,700],free:120,area:[[850,670],[930,596],[1060,606],[1100,650],[1100,720],[1040,738],[940,752],[836,762],[834,680]]},
  {is:fern,far:5,give:1.25,root:[80,835],free:230,area:[[0,690],[170,664],[210,676],[285,770],[350,900],[340,925],[280,880],[130,870],[120,941],[0,941]]},
  {is:either,far:5,give:.5,root:[398,935],free:120,area:[[338,800],[400,780],[470,850],[440,925],[350,925]]},
  {is:either,far:5,give:.85,root:[1610,880],free:130,area:[[1586,730],[1672,706],[1672,870],[1600,850]]},
  {is:green,far:5,give:.7,root:[1510,872],free:90,area:[[1430,800],[1515,784],[1522,880],[1480,880],[1430,862]]}
]
// What stands firm in front of them.
const solid=[
  [[1440,642],[1448,612],[1500,562],[1622,566],[1670,638],[1632,650],[1632,744],[1590,752],[1590,862],[1515,862],[1515,752],[1474,742],[1474,660]],
  [[1420,532],[1445,498],[1506,498],[1532,536],[1506,540],[1506,590],[1446,590],[1444,540]],
  [[1204,532],[1222,508],[1264,508],[1284,532],[1270,570],[1258,612],[1232,612],[1220,570]],
  [[990,524],[1008,500],[1044,500],[1060,524],[1048,622],[1012,622]]
]
const rails=[[[700,878],[900,806],[915,770],[1110,742],[1205,694],[1216,664],[1170,628],[1040,586],[838,546]],
  [[1255,602],[1430,650],[1492,700],[1476,742],[1412,800],[1412,870],[1470,941]]]

function trace(g,points){
  g.beginPath()
  points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y))
}
function mask(draw){
  const c=createCanvas(W,H),g=c.getContext('2d')
  draw(g)
  const d=g.getImageData(0,0,W,H).data
  return Float32Array.from({length:W*H},(_,i)=>d[4*i+3]/255)
}
const line=(points,x)=>{
  const i=Math.max(1,points.findIndex(p=>p[0]>=x)),[a,b]=[points[i-1],points[i]]
  return a[1]+(b[1]-a[1])*Math.min(1,Math.max(0,(x-a[0])/(b[0]-a[0])))
}

// Fills the marked part of a picture from what surrounds it, coarse to fine.
function fill(p,hole){
  const levels=[{w:W,h:H,c:Float32Array.from({length:4*W*H},(_,i)=>{const a=1-hole[i>>2];return (i&3)===3?a:p[i]*a})}]
  while(levels.at(-1).w>2){
    const {w,h,c}=levels.at(-1),u=Math.ceil(w/2),v=Math.ceil(h/2),d=new Float32Array(4*u*v)
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)for(let k=0;k<4;k++)d[4*((y>>1)*u+(x>>1))+k]+=c[4*(y*w+x)+k]/4
    levels.push({w:u,h:v,c:d})
  }
  for(let n=levels.length-2;n>=0;n--){
    const {w,h,c}=levels[n],up=levels[n+1]
    const at=(x,y,k)=>up.c[4*(Math.min(up.h-1,Math.max(0,y))*up.w+Math.min(up.w-1,Math.max(0,x)))+k]
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=4*(y*w+x),a=c[i+3]
      if(a>=1)continue
      const u=(x-.5)/2,v=(y-.5)/2,l=Math.floor(u),t=Math.floor(v),f=u-l,g=v-t
      const take=k=>(at(l,t,k)*(1-f)+at(l+1,t,k)*f)*(1-g)+(at(l,t+1,k)*(1-f)+at(l+1,t+1,k)*f)*g
      const whole=Math.max(1e-4,take(3))
      for(let k=0;k<4;k++)c[i+k]+=(1-a)*take(k)/whole
    }
  }
  return levels[0].c
}

// From the painting at its own size: which pixels are leaf, how far each
// may move and how far off it is, and the picture without them.
export function foliage(source){
  const c=createCanvas(W,H),g=c.getContext('2d')
  g.drawImage(source,0,0)
  const image=g.getImageData(0,0,W,H),p=image.data
  const hazy=new Float32Array(W*H),leaf=new Float32Array(W*H),give=new Float32Array(W*H),far=new Float32Array(W*H).fill(60)
  for(const plant of plants){
    const inside=mask(g=>{trace(g,plant.area);g.fill()}),reach=box(box(mask(g=>{trace(g,plant.area);g.fill();g.lineWidth=14;g.stroke()}),W,H,4),W,H,4)
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const i=y*W+x
      if(!reach[i])continue
      const along=plant.hangs?y-line(plant.hangs,x):Math.hypot(x-plant.root[0],y-plant.root[1])
      // The owl's tail hangs among the moss.
      const tail=plant.hangs && x>250 && x<281 && y<285
      const a=tail?0:inside[i]*plant.is(p[4*i],p[4*i+1],p[4*i+2])
      leaf[i]=Math.max(leaf[i],along>0?a:0)
      if(plant.is===near)hazy[i]=Math.max(hazy[i],inside[i])
      // Nor does the perch give, under the weight of the bough.
      const perch=plant===plants[0]?smooth((y-150)/22)*(1-smooth((x-482)/55)):0
      const move=plant.give*smooth(along/plant.free)*reach[i]*(tail?0:1)*(1-perch)
      if(move>give[i]){give[i]=move;far[i]=plant.far}
    }
  }
  // Neighbours that touch should not tear.
  const ease=box(box(give,W,H,5),W,H,5),away=box(box(far.map(v=>Math.min(v,30)),W,H,8),W,H,8)
  // Single pixels are more often bark or light than leaf.
  const around=box(leaf,W,H,2)
  for(let i=0;i<leaf.length;i++)leaf[i]*=smooth((around[i]-.16)/.2)
  const firm=mask(g=>{
    for(const s of solid){trace(g,s);g.fill()}
    g.lineWidth=20;g.lineJoin='round'
    for(const r of rails){trace(g,r);g.stroke()}
  })
  // A little wider than the leaves, so no rim of them is left behind.
  const hole=box(leaf,W,H,2).map((v,i)=>Math.min(1,Math.max(leaf[i],hazy[i]>.5?smooth((138-p[4*i+2])/34):v*7)))
  const back=fill(p,hole),out=createCanvas(W,H),o=out.getContext('2d')
  // Faint mottling, so what shows is not smoother than the rest.
  const shade=g.createImageData(W,H)
  for(let i=0;i<W*H;i++){
    for(let k=0;k<3;k++)shade.data[4*i+k]=back[4*i+k]
    shade.data[4*i+3]=255
  }
  o.putImageData(shade,0,0)
  for(let i=0;i<W*H;i++)p.set([255*leaf[i],255*Math.min(1,ease[i]/1.3)*(firm[i]>.5?0:1),8*away[i],255],4*i)
  g.putImageData(image,0,0)
  return {loose:c,behind:out}
}
