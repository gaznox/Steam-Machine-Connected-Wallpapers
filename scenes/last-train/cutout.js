// Cut the painted sky out of a city plate so a live one can move behind it.
// The mask is read once from the night drawing, where sky and buildings are
// easiest to tell apart, then applied to every exposure.

export function skyMask(p,W,H,sx,sy,skyAt){
  const rows=Math.ceil(475*sy),mask=new Float32Array(W*rows)
  for(let j=0;j<rows;j++)for(let i=0;i<W;i++){
    const x=(i+.5)/sx,y=(j+.5)/sy
    mask[j*W+i]=skyAt(x,y,p[4*(j*W+i)+2])
  }
  return {mask,rows}
}

// Edge pixels hold a blend of wall and old sky. Take their color from the
// solid wall beside them so no halo of the painted sky is left behind.
export function cutSky(p,W,{mask,rows}){
  const source=p.slice(0,4*W*rows)
  for(let j=0;j<rows;j++)for(let i=0;i<W;i++){
    const s=mask[j*W+i]
    if(!s)continue
    const k=4*(j*W+i)
    p[k+3]=255*(1-s)
    if(s===1){p[k]=p[k+1]=p[k+2]=0;continue}
    let r=0,g=0,b=0,n=0
    for(let v=-3;v<=3;v++)for(let u=-3;u<=3;u++){
      const a=i+u,c=j+v
      if(a<0 || a>=W || c<0 || c>=rows || mask[c*W+a]>.02)continue
      const w=1/(1+u*u+v*v),q=4*(c*W+a)
      r+=w*source[q];g+=w*source[q+1];b+=w*source[q+2];n+=w
    }
    if(n){p[k]=r/n;p[k+1]=g/n;p[k+2]=b/n}
  }
}
