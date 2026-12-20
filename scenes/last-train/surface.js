// What each pixel of the night drawing is made of. The bakers and the live
// lighting all read the painting through these, so they agree on what is
// sky, lamp, leaf, wet roof or distance.
export const clamp=n=>Math.min(1,Math.max(0,n))
export const smooth=n=>{const u=clamp(n);return u*u*(3-2*u)}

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

export function surface(x,y,r,g,b){
  const near=x<519 || (x>1185 && y>625) || (x>878 && y>915) || (x<880 && y>812)
  const plant=(x>1200 && y>525 && (y<625 || y<726 && x<1380 || y<868 && x<1305 || y>804 && y<868 && x<1380 && r<140) || x>560 && x<655 && y>740 && y<812 || x<190 && y>460 && y<547)
  const green=plant && r<160 && (g<120 || r<g*1.18)?smooth((g-b*.76-4)/19)*smooth((g*1.55-r)/25):0
  const warm=clamp((r-b*.51)/140)
  const cool=clamp((g-b*.51)/112)
  const lamp=clamp(Math.max(warm,cool))
  const depth=smooth((b-72)/118)*(1-lamp*.75)
  const wet=near && (y>888 || y>613 && y<647 || y>810 && y<835)
  return {near,green,lamp,depth,wet}
}
