// Tiny pixel-art toolkit: draw at 480x270, save at 4x with nearest neighbour.
import {createCanvas} from '@napi-rs/canvas';
import fs from 'node:fs';
export const W=480,H=270;
export const hex=h=>{h=h.replace('#','');return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16))};
export const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const B4=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v=>(v+.5)/16);
export const bayer=(x,y)=>B4[((y&3)<<2)|(x&3)];
export function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const hash=(i,s)=>{let h=Math.imul(i^s*374761393,668265263);h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296};
export function noise(x,s=1){const i=Math.floor(x),f=x-i,u=f*f*(3-2*f);return hash(i,s)*(1-u)+hash(i+1,s)*u}
export function fbm(x,s=1,o=4){let v=0,a=.5,f=1,n=0;for(let k=0;k<o;k++){v+=noise(x*f,s+k*17)*a;n+=a;a*=.5;f*=2}return v/n}
export function noise2(x,y,s=1){const xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);
  const h=(a,b)=>hash(a*7919+b*104729,s);return (h(xi,yi)*(1-u)+h(xi+1,yi)*u)*(1-v)+(h(xi,yi+1)*(1-u)+h(xi+1,yi+1)*u)*v}
export function fbm2(x,y,s=1,o=4){let v=0,a=.5,f=1,n=0;for(let k=0;k<o;k++){v+=noise2(x*f,y*f,s+k*31)*a;n+=a;a*=.5;f*=2}return v/n}

export class Pic{
  constructor(){this.d=new Float32Array(W*H*3)}
  set(x,y,c,a=1){x=Math.floor(x);y=Math.floor(y);if(x<0||y<0||x>=W||y>=H||a<=0)return;const d=this.d,i=(y*W+x)*3;
    if(a>=1){d[i]=c[0];d[i+1]=c[1];d[i+2]=c[2]}else{d[i]+=(c[0]-d[i])*a;d[i+1]+=(c[1]-d[i+1])*a;d[i+2]+=(c[2]-d[i+2])*a}}
  add(x,y,c,a=1){x=Math.floor(x);y=Math.floor(y);if(x<0||y<0||x>=W||y>=H)return;const d=this.d,i=(y*W+x)*3;d[i]+=c[0]*a;d[i+1]+=c[1]*a;d[i+2]+=c[2]*a}
  get(x,y){x=Math.max(0,Math.min(W-1,Math.floor(x)));y=Math.max(0,Math.min(H-1,Math.floor(y)));const i=(y*W+x)*3;return [this.d[i],this.d[i+1],this.d[i+2]]}
  rect(x,y,w,h,c,a=1){for(let j=Math.floor(y);j<y+h;j++)for(let i=Math.floor(x);i<x+w;i++)this.set(i,j,c,a)}
  // dithered alpha rect: pixel on/off by bayer
  drect(x,y,w,h,c,a){for(let j=Math.floor(y);j<y+h;j++)for(let i=Math.floor(x);i<x+w;i++)if(bayer(i,j)<a)this.set(i,j,c)}
  poly(p,c,a=1,dith=false){let y0=Infinity,y1=-Infinity;for(const[,y]of p){y0=Math.min(y0,y);y1=Math.max(y1,y)}
    for(let y=Math.max(0,Math.floor(y0));y<=Math.min(H-1,Math.ceil(y1));y++){const yc=y+.5,xs=[];
      for(let k=0;k<p.length;k++){const[ax,ay]=p[k],[bx,by]=p[(k+1)%p.length];if((ay<=yc)!==(by<=yc))xs.push(ax+(yc-ay)/(by-ay)*(bx-ax))}
      xs.sort((a,b)=>a-b);for(let k=0;k+1<xs.length;k+=2)for(let x=Math.round(xs[k]);x<Math.round(xs[k+1]);x++){if(dith){if(bayer(x,y)<a)this.set(x,y,c)}else this.set(x,y,c,a)}}}
  circle(cx,cy,r,c,a=1){for(let y=Math.floor(cy-r);y<=cy+r;y++)for(let x=Math.floor(cx-r);x<=cx+r;x++)if((x+.5-cx)**2+(y+.5-cy)**2<=r*r)this.set(x,y,c,a)}
  line(x0,y0,x1,y1,c,a=1){const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0),1);for(let k=0;k<=n;k++)this.set(Math.round(x0+(x1-x0)*k/n),Math.round(y0+(y1-y0)*k/n),c,a)}
  // vertical gradient between palette stops, dithered between neighbours
  grad(y0,y1,stops,x0=0,x1=W){for(let y=y0;y<y1;y++){const t=(y-y0)/Math.max(1,y1-y0-1)*(stops.length-1),i=Math.min(stops.length-2,Math.floor(t)),f=t-i;
    for(let x=x0;x<x1;x++)this.set(x,y,bayer(x,y)<f?stops[i+1]:stops[i])}}
  // stepped additive glow
  glow(cx,cy,r,c,a=1,steps=4,ry=r){for(let y=Math.floor(cy-ry);y<=cy+ry;y++)for(let x=Math.floor(cx-r);x<=cx+r;x++){
    const d=Math.hypot((x+.5-cx)/r,(y+.5-cy)/ry);if(d>=1)continue;let f=(1-d)**2*steps;const q=Math.floor(f+bayer(x,y)*.999)/steps;if(q>0)this.add(x,y,c,q*a*.5)}}
  // ridge: filled silhouette from height function to bottom (or to yb)
  ridge(fn,c,yb=H,x0=0,x1=W){for(let x=x0;x<x1;x++){const top=Math.round(fn(x));for(let y=Math.max(0,top);y<yb;y++)this.set(x,y,c)}}
  // mirror rows above `wy` into the water below, with ripple and tint
  reflect(wy,y1,tint,ta,s=3){const src=Float32Array.from(this.d);for(let y=wy;y<y1;y++){const dy=y-wy,sy=wy-1-dy;if(sy<0)break;
    for(let x=0;x<W;x++){const off=Math.round((noise2(x*.05,y*.9,s)-.5)*(2+dy*.06)),xx=Math.max(0,Math.min(W-1,x+off)),i=(sy*W+xx)*3;
      let c=[src[i],src[i+1],src[i+2]];c=mix(c,tint,ta+Math.min(.35,dy*.004));if(bayer(x,y)<(.12+((y-wy)%3===0?.25:0))*(noise2(x*.08,y*.5,s+9)))c=mix(c,tint,.5);this.set(x,y,c)}}}
  save(file,s=4){const cv=createCanvas(W*s,H*s),ctx=cv.getContext('2d'),img=ctx.createImageData(W*s,H*s),o=img.data;
    for(let y=0;y<H*s;y++)for(let x=0;x<W*s;x++){const i=((y/s|0)*W+(x/s|0))*3,j=(y*W*s+x)*4;o[j]=this.d[i];o[j+1]=this.d[i+1];o[j+2]=this.d[i+2];o[j+3]=255}
    ctx.putImageData(img,0,0);fs.writeFileSync(file,cv.toBuffer('image/png'))}
}
// little helpers shared by scenes
export function stars(p,R,n,ymax,col,mask=()=>true){for(let k=0;k<n;k++){const x=R()*W|0,y=R()*ymax|0;if(!mask(x,y))continue;const b=R();p.set(x,y,col,.25+b*.6);if(b>.93){p.set(x+1,y,col,.3);p.set(x-1,y,col,.3);p.set(x,y+1,col,.3);p.set(x,y-1,col,.3)}}}
export function clouds(p,y0,y1,s,cols,cover=.5,scale=.02){for(let y=y0;y<y1;y++)for(let x=0;x<W;x++){
  const v=fbm2(x*scale,y*scale*2.6,s,5)-(1-cover)*.6-.2,e=Math.min(1,Math.max(0,(y-y0)/12))*Math.min(1,Math.max(0,(y1-y)/12));const t=v*e*3;
  if(t>.05+bayer(x,y)*.12){const k=Math.min(cols.length-1,Math.floor(t*cols.length*.9));p.set(x,y,cols[k])}}}
// a soft cone of light from (x0,y0) toward angle `ang`
export function beam(p,x0,y0,ang,half,len,col,a){for(let y=0;y<H;y++)for(let x=0;x<W;x++){const dx=x+.5-x0,dy=y+.5-y0,d=Math.hypot(dx,dy);if(d>len||d<2)continue;
  let da=Math.atan2(dy,dx)-ang;da=Math.atan2(Math.sin(da),Math.cos(da));const e=1-Math.abs(da)/half;if(e<=0)continue;
  const v=Math.pow(e,.8)*(1-d/len)**1.2*a,q=Math.floor((v*5)+bayer(x,y))/5;if(q>0)p.add(x,y,col,q)}}
