import {Pic,W,H,hex,mix,rng,noise,fbm,noise2,fbm2,bayer,stars,clouds,beam} from './pix.js';

const warm=hex('ffb85c'),amber=hex('ffcf7a'),glowc=[255,170,80];

// 1 ─ Lighthouse Cove: a fishing village under a sweeping beam
export function cove(){const p=new Pic(),R=rng(11),sea=160;
  p.grad(0,sea,['0a0d26','10163a','18214c','22305f','2f4271','3e5584'].map(hex));
  stars(p,R,260,120,hex('dfe6ff'));
  clouds(p,8,95,4,['1a2350','222d5e','2d3b6e','3b4c7e'].map(hex),.55,.018);
  // far headlands
  p.ridge(x=>sea-6-fbm(x*.02,3)*14,hex('27345e'),sea);
  // lighthouse headland on the right
  p.ridge(x=>x<290?H:sea-2-Math.min(1,(x-290)/40)*(42+fbm(x*.05,5)*10),hex('151b37'),sea+4);
  const lx=412,top=58,base=112;
  for(let y=top;y<base;y++){const t=(y-top)/(base-top),hw=3.5+t*3;for(let x=Math.round(lx-hw);x<lx+hw;x++){
    const band=Math.floor((y-top)/9)%2===1,sh=x>lx+hw*.3;let c=band?hex('a6384a'):hex('d8dbe8');if(sh)c=mix(c,hex('1a2045'),.45);p.set(x,y,c)}}
  p.rect(lx-6,top-2,12,2,hex('1b1f38'));p.rect(lx-4,top-9,8,7,hex('fff1c0'));p.rect(lx-5,top-12,10,3,hex('1b1f38'));p.rect(lx-1,top-14,2,2,hex('1b1f38'));
  p.rect(lx+8,base-10,12,10,hex('c9cddd'));p.rect(lx+7,base-12,14,2,hex('8a3040'));p.rect(lx+12,base-7,3,3,amber);
  // beam sweeping left over the sea
  beam(p,lx,top-6,Math.PI+.2,.11,420,[255,236,180],.38);beam(p,lx,top-6,-.05,.08,120,[255,236,180],.25);
  p.glow(lx,top-6,46,[255,240,190],.9,5);
  // village tumbling down the left slope
  const ground=x=>x<210?110+x*.25+fbm(x*.04,7)*8:H;p.ridge(ground,hex('1c2244'),sea+2);
  const lit=[];
  for(let k=0;k<26;k++){const x=6+R()*196|0,gy=ground(x)+R()*26,w=10+R()*8|0,h=8+R()*5|0,y=Math.round(gy-h);
    const wall=mix(hex('5a6690'),hex('8a93b8'),R()),roof=R()<.5?hex('3a2c4a'):hex('2b2f52');
    p.rect(x,y,w,h,wall);p.rect(x+w*.55,y,w*.45,h,mix(wall,hex('1c2244'),.35));
    p.poly([[x-1,y],[x+w/2,y-5],[x+w+1,y]],roof);if(R()<.4)p.rect(x+w-4,y-6,2,4,hex('2b2f52'));
    for(let i=0;i<Math.max(1,w/6|0);i++){const wx=x+2+i*6,wy=y+2,on=R()<.4;p.rect(wx,wy,3,3,on?amber:hex('1e2442'));if(on)lit.push([wx+1.5,wy+1.5])}}
  p.ridge(x=>x<240?150+x*.06+fbm(x*.1,9)*3:H,hex('121630'),sea+1);
  // the sea reflects everything above it
  p.reflect(sea,H,hex('0c1430'),.32,4);
  for(let y=sea;y<H;y+=2)for(let x=0;x<W;x++)if(bayer(x,y)<.05*noise2(x*.03,y*.2,5))p.set(x,y,hex('7c8fc4'),.6);
  // beam glints on the water
  for(let y=sea+2;y<sea+70;y++)for(let x=60;x<330;x++){const v=noise2(x*.15,y*.9,21);if(v>.8-(y-sea)*.001&&Math.abs(x-(200-(y-sea)*1.2))<90)p.set(x,y,hex('ffe8a8'),.35+(v-.7))}
  // harbour wall and boats with mast lanterns
  p.poly([[150,sea+12],[262,sea+16],[262,sea+20],[150,sea+17]],hex('2a2f4e'));p.rect(150,sea+12,112,1,hex('5a6488'));
  for(const [bx,by,s] of [[175,sea+24,1],[215,sea+28,1.2],[120,sea+40,1.5],[292,sea+22,.9]]){const w=16*s,h=4*s;
    p.poly([[bx,by],[bx+w,by],[bx+w-3*s,by+h],[bx+3*s,by+h]],hex('3b2a3a'));p.rect(bx+2*s,by-3*s,w*.45,3*s,hex('c7c9d8'));
    p.line(bx+w*.6,by,bx+w*.6,by-16*s,hex('1a1d33'));p.set(bx+w*.6,by-16*s,amber);p.glow(bx+w*.6,by-16*s,6*s,glowc,.8,3);
    for(let r=0;r<10*s;r++)if(r%2===0)p.set(bx+w*.6+(noise(r,bx)-.5)*2,by+h+2+r,amber,.5-r*.04/s)}
  for(const [x,y] of lit){p.glow(x,y,7,glowc,.7,3);for(let r=0;r<10;r++)if(r%2===0&&y+(sea-y)*2+r<H)p.set(x+(noise(r,x)-.5)*2,sea+(sea-y)*.35+r,amber,.35-r*.03)}
  // foreground rocks, a post and a gull
  p.poly([[0,240],[60,232],[110,250],[140,270],[0,270]],hex('0c0f22'));p.poly([[360,270],[410,238],[480,228],[480,270]],hex('0c0f22'));
  p.rect(432,206,5,26,hex('1b1c2e'));p.rect(432,206,5,1,hex('4a5070'));
  p.rect(430,200,8,5,hex('d6d9e6'));p.rect(436,198,4,3,hex('d6d9e6'));p.set(440,199,hex('e8b048'));p.rect(429,202,3,2,hex('5c6078'));p.set(438,199,hex('111'));
  return p}

// 2 ─ Winter Pass: cabins in a snowy valley at blue hour
export function winter(){const p=new Pic(),R=rng(22);
  p.grad(0,140,['17204a','222c5c','34386e','524a84','7d5f96','b47c9e','dfa3a4'].map(hex));
  stars(p,R,90,50,hex('e8ecff'));
  clouds(p,20,80,6,['6b5c94','8a6fa4','b58aaa'].map(hex),.4,.015);
  const range=(s,b,peaks)=>{const pk=peaks.map(([c,h,k])=>[c,h,k]);const f=x=>{let m=-1e9,c0=0;for(const[c,h,k]of pk){const v=h-Math.abs(x-c)*k;if(v>m){m=v;c0=c}}return[b-m-fbm(x*.08,s,3)*5,c0]};return f};
  const far=range(31,128,[[40,60,.9],[150,80,.8],[260,62,.95],[360,88,.75],[470,58,.9]]),mid=range(41,150,[[0,40,.6],[110,48,.7],[220,30,.6],[330,52,.65],[440,36,.6]]);
  const mount=(fn,c,cs,snow,sh,line)=>{for(let x=0;x<W;x++){const[t,pc]=fn(x),lit=x<pc;for(let y=Math.max(0,Math.round(t));y<H;y++){
    const sn=y<line+fbm(x*.05,9,3)*28-14&&!(noise2(x*.35,y*.06,5)>.72);p.set(x,y,sn?(lit?snow:sh):(lit?c:cs))}}};
  mount(far,hex('5d5f96'),hex('4a4a80'),hex('e2ddf2'),hex('a39ec8'),92);mount(mid,hex('3f4678'),hex('323866'),hex('cfd2ec'),hex('8c91c0'),112);
  const near=x=>176-fbm(x*.02,51,4)*40;
  // pines on the middle slopes
  const pine=(x,y,h,c,snow)=>{const tier=Math.max(3,h/5|0);for(let j=0;j<h;j++){const w=Math.round(h*.3*(j/h)*(.55+.45*((j%tier)/tier))+.5);p.rect(x-w,y-h+j,w*2+1,1,c);if(j%tier===0&&j>1)p.rect(x-w,y-h+j,w+1,1,snow,.85)}p.rect(x,y,1,2,hex('2a2030'))};
  for(let k=0;k<160;k++){const x=R()*W|0,y=mid(x)+8+R()*30;pine(x,y,5+R()*5|0,hex('283058'),hex('b8bee0'))}
  p.ridge(near,hex('2c3260'));for(let x=0;x<W;x++){const t=Math.round(near(x));for(let y=t;y<t+3;y++)p.set(x,y,hex('c9d0ec'))}
  for(let k=0;k<120;k++){const x=R()*W|0;pine(x,near(x)+6+R()*14,6+R()*6|0,hex('1c2246'),hex('b8bee0'))}
  // valley floor and the frozen lake
  p.ridge(x=>186+fbm(x*.03,61)*10-8,hex('c3cbea'));p.grad(196,H,['c7cfec','d5dcf2','e2e7f8','eef1fb'].map(hex));
  const lake=(x,y)=>((x-250)/120)**2+((y-210)/16)**2<1;const src=Float32Array.from(p.d);
  for(let y=194;y<230;y++)for(let x=120;x<380;x++)if(lake(x,y)){const sy=Math.round(2*192-y),i=(sy*W+x)*3;p.set(x,y,mix([src[i],src[i+1],src[i+2]],hex('8a97c8'),.45));if(noise2(x*.2,y*.8,3)>.8)p.set(x,y,hex('eef2ff'),.5)}
  // cabins: the lit windows are the people
  const lit=[];const cabin=(x,y,s,on)=>{const w=18*s,h=9*s;p.rect(x,y-h,w,h,hex('4a2f3e'));p.rect(x+w*.6,y-h,w*.4,h,hex('3a2533'));
    p.poly([[x-2*s,y-h],[x+w/2,y-h-8*s],[x+w+2*s,y-h]],hex('e6eaf8'));p.poly([[x+w/2,y-h-8*s],[x+w+2*s,y-h],[x+w/2,y-h]],hex('b9c1e2'));
    p.rect(x+w*.7,y-h-9*s,2*s,5*s,hex('3a2533'));
    for(let i=0;i<2;i++){const wx=x+3*s+i*7*s,wy=y-h+3*s;p.rect(wx,wy,3*s,3*s,on[i]?amber:hex('241c34'));if(on[i])lit.push([wx+1.5*s,wy+1.5*s,s])}
    if(on[0]||on[1])for(let k=0;k<26;k++){const t=k/26;p.set(x+w*.7+s+t*28*s+Math.sin(k*.5)*2*s,y-h-10*s-t*34*s,hex('c7c3dc'),.5-t*.45);p.set(x+w*.7+s+t*28*s+1,y-h-10*s-t*34*s,hex('c7c3dc'),.3-t*.28)}};
  [[40,190,1.1,[1,0]],[96,178,.8,[0,1]],[300,182,.9,[1,1]],[392,186,1,[0,0]],[180,174,.6,[1,0]],[430,170,.6,[0,1]],[70,240,1.6,[1,1]],[335,236,1.4,[0,1]]].forEach(c=>cabin(...c));
  for(const [x,y,s] of lit){p.glow(x,y,10*s,glowc,.75,3);p.glow(x,y+12*s,9*s,[255,190,120],.35,3,4*s)}
  // big near pines and a fox with its tracks
  for(const [x,h] of [[8,120],[28,90],[462,130],[444,96],[478,80]])pine(x,H-4,h,hex('141a38'),hex('9aa4d0'));
  for(let k=0;k<14;k++)p.set(270+k*7,258-k*1.6,hex('9aa3cc'));
  p.rect(372,232,10,4,hex('d86a2a'));p.rect(380,229,4,4,hex('d86a2a'));p.set(381,228,hex('d86a2a'));p.set(383,228,hex('d86a2a'));
  p.rect(365,233,7,2,hex('d86a2a'));p.rect(362,234,4,2,hex('f2eee8'));p.rect(373,236,1,3,hex('3a2020'));p.rect(380,236,1,3,hex('3a2020'));p.rect(374,234,6,2,hex('f2eee8'));p.set(384,231,hex('201010'));
  // falling snow
  for(let k=0;k<700;k++){const x=R()*W,y=R()*H,b=R();p.set(x,y,hex('f4f6ff'),.35+b*.5);if(b>.85)p.set(x+1,y,hex('f4f6ff'),.5)}
  return p}

// 3 ─ Lantern Alley: a rainy night market, one lantern per person
export function alley(){const p=new Pic(),R=rng(33),vx=240,vy=118,P=(X,Y,z)=>[vx+230*X/z,vy+150*Y/z];
  p.grad(0,H,['1a1030','24143a','2e1a44'].map(hex));
  // far street seen through the end of the alley
  const zf=7,[fx0,fy0]=P(-1,-2,zf),[fx1,fy1]=P(1,1,zf);p.grad(Math.round(fy0),Math.round(fy1),['3a2a5a','6a4878','b06a7c','e09a7a'].map(hex),Math.round(fx0),Math.round(fx1));
  p.glow((fx0+fx1)/2,fy1-6,40,[255,150,110],.6,4,16);
  const face=(X,z0,z1,Y0,Y1,c,a=1)=>{const a0=P(X,Y0,z0),a1=P(X,Y0,z1),b1=P(X,Y1,z1),b0=P(X,Y1,z0);p.poly([a0,a1,b1,b0],c,a)};
  for(const s of[-1,1]){for(let z=.9;z<zf;z+=.5){const t=(z-.9)/6,c=mix(s<0?hex('3a2440'):hex('2e1e3c'),hex('5a3a5e'),t*.7);face(s,z,z+.5,-3,1,c);
      face(s,z,z+.04,-3,1,hex('1a1028'))}
    for(let z=1.2;z<zf-.4;z+=.9)for(const[y0,y1]of[[-2.4,-1.9],[-1.6,-1.1],[-.8,-.35]]){const on=R()<.3;face(s,z,z+.45,y0,y1,on?hex('ffc070'):hex('20152e'));
      if(!on)face(s,z,z+.45,y1-.08,y1,hex('6a4a70'));else{const[gx,gy]=P(s,(y0+y1)/2,z+.22);p.glow(gx,gy,14/z*2,glowc,.5,3)}}
    // shop awnings and stalls
    for(let z=1.4;z<6;z+=1.6){const[a0]=[P(s,-.1,z)],a1=P(s,-.1,z+1.1),b1=P(s*.72,.15,z+1.1),b0=P(s*.72,.15,z);p.poly([a0,a1,b1,b0],R()<.5?hex('8a2c3a'):hex('2c5a5a'));
      for(let k=0;k<6;k++){const zz=z+k*.18;p.line(...P(s*.72,.15,zz),...P(s*.72,.2,zz),hex('d8c8a8'))}
      face(s*.95,z+.1,z+1,.35,1,hex('4a2a2a'));const[sx,sy]=P(s*.85,.3,z+.5);p.glow(sx,sy,30/z,[255,180,110],.55,4);
      for(let k=0;k<30;k++){const t=k/30;p.set(sx+Math.sin(k*.7+z)*4/z*2,sy-t*60/z,hex('e8d8e8'),.35-t*.33)}}}
  // ground: wet stone that mirrors the lanterns
  const g0=P(-1,1,zf),g1=P(1,1,zf);p.poly([[0,H],[W,H],[g1[0],g1[1]],[g0[0],g0[1]]],hex('1a1226'));
  for(let y=Math.round(g0[1]);y<H;y++)for(let x=0;x<W;x++){const z=150/Math.max(.01,(y-vy));if(Math.abs(x-vx)>230/z)continue;
    if(((Math.floor((x-vx)*z/23)+Math.floor(z*4))&1)&&bayer(x,y)<.25)p.set(x,y,hex('241a32'))}
  // strings of paper lanterns
  const lanterns=[];for(let z=1.6;z<6.6;z+=.9){for(let k=0;k<=24;k++){const t=k/24,X=-1+2*t,Y=-.95+Math.sin(t*Math.PI)*.3;const[x,y]=P(X,Y,z);p.set(x,y,hex('1a1020'));
      if(k%4===2)lanterns.push([X,Y+.12,z,R()<.55])}}
  lanterns.sort((a,b)=>b[2]-a[2]);
  for(const[X,Y,z,on]of lanterns){const[x,y]=P(X,Y,z),s=Math.max(1,6/z),c=on?hex('ff6a4a'):hex('4a2a3a');
    p.rect(x-s,y-s*1.2,s*2,s*2.4,c);p.rect(x-s,y-s*1.2,s*2,1,hex('201018'));if(on){p.rect(x-s*.4,y-s*.6,s*.8,s*1.2,hex('ffd08a'));p.glow(x,y,s*9,[255,110,70],.7,4);
      const gy=P(X,1,z)[1],ry=gy+(gy-y)*.7;p.glow(x,ry,s*3,[255,100,70],.55,3,s*10)}}
  // rain
  for(let k=0;k<900;k++){const x=R()*W,y=R()*H,l=3+R()*7;p.line(x,y,x-l*.25,y+l,hex('a8a0d0'),.12+R()*.18)}
  // a cat on a crate, out of the rain
  p.rect(58,222,26,18,hex('3a2a24'));p.rect(58,222,26,1,hex('6a5040'));p.rect(66,212,9,10,hex('15101a'));p.rect(67,207,7,6,hex('15101a'));p.set(67,206,hex('15101a'));p.set(73,206,hex('15101a'));
  p.set(69,209,hex('d8e060'));p.set(72,209,hex('d8e060'));p.rect(75,219,6,2,hex('15101a'));
  return p}

// 4 ─ Canyon Camp: tents and fires under the Milky Way
export function canyon(){const p=new Pic(),R=rng(44);
  p.grad(0,180,['04050d','080a1c','0e1129','181838','2a2240','3c2a44'].map(hex));
  // milky way band from lower left to upper right
  const band=(x,y)=>{const d=(y-(170-x*.42))/38;return Math.exp(-d*d)};
  for(let y=0;y<175;y++)for(let x=0;x<W;x++){const b=band(x,y),dust=fbm2(x*.03,y*.05,7,5),lane=fbm2(x*.05,y*.09,8,4);
    let v=b*(dust*.9)-(lane>.62?b*.25:0);if(v>.18+bayer(x,y)*.25)p.set(x,y,mix(hex('2c2c55'),hex('b8a6c8'),Math.min(1,v-.1)),.7)}
  stars(p,R,700,175,hex('f2f0ff'));for(let k=0;k<900;k++){const x=R()*W|0,y=R()*175|0;if(R()<band(x,y))p.set(x,y,hex('ffffff'),.3+R()*.5)}
  // crescent moon setting low on the right
  p.circle(420,128,6,hex('f4e2b8'));p.circle(422,126,6,hex('181838'));p.glow(420,128,22,[200,180,160],.4,4);
  // mesas
  const mesa=(base,tops,c,cap)=>{for(const[a,b,t]of tops){p.poly([[a-10,base],[a,t],[b,t],[b+12,base]],c);p.rect(a,t,b-a,2,cap)}p.rect(0,base,W,H-base,c)};
  mesa(176,[[20,90,142],[150,200,150],[300,380,136],[410,470,154]],hex('2a1a30'),hex('5a3a4a'));
  mesa(196,[[-20,60,165],[230,290,170],[380,500,160]],hex('3a2232'),hex('7a4a48'));
  // the river carries the sky
  const river=y=>240+Math.sin(y*.06)*40-(y-196)*.4;
  const src=Float32Array.from(p.d);for(let y=196;y<H;y++){const c=river(y),w=4+(y-196)*.6;for(let x=Math.round(c-w);x<c+w;x++){const sy=Math.max(0,Math.min(175,Math.round(360-y*1.2))),i=(sy*W+x)*3;
    p.set(x,y,mix([src[i],src[i+1],src[i+2]],hex('101830'),.3))}}
  // plateau with tents: each glowing tent is a person
  for(let x=0;x<W;x++){const t=Math.round(206+fbm(x*.03,9)*10);for(let y=t;y<H;y++){const k=(y-t)/(H-t);p.set(x,y,bayer(x,y)<(k*3%1)?mix(hex('3e2430'),hex('22141e'),Math.ceil(k*3)/3):mix(hex('3e2430'),hex('22141e'),Math.floor(k*3)/3))}}
  const tent=(x,y,s,on)=>{p.poly([[x-8*s,y],[x,y-9*s],[x+8*s,y]],on?hex('e88a3a'):hex('3a2a3a'));p.poly([[x-1.5*s,y],[x,y-5*s],[x+1.5*s,y]],on?hex('ffd890'):hex('1a1220'));
    if(on){p.glow(x,y-3*s,22*s,[255,150,70],.6,4);p.glow(x,y+2,20*s,[255,140,60],.35,3,5*s)}};
  const fire=(x,y,s)=>{p.glow(x,y,26*s,[255,130,50],.8,5);p.rect(x-2*s,y-1,4*s,2,hex('3a1a10'));p.rect(x-1*s,y-4*s,2*s,3*s,hex('ffb040'));p.set(x,y-5*s,hex('fff0a0'));
    for(let k=0;k<8;k++)p.set(x+(R()-.5)*8*s,y-8*s-R()*20*s,hex('ffb060'),.6)};
  [[60,214,.7,1],[110,218,.8,0],[330,212,.6,1],[390,216,.7,1],[160,236,1.1,1],[350,244,1.3,0],[420,250,1.5,1],[80,256,1.6,0]].forEach(t=>tent(...t));
  fire(132,240,1);fire(370,226,.7);
  // saguaros, sage and a coyote on the rock
  const sag=(x,y,h)=>{p.rect(x-2,y-h,5,h,hex('140c14'));p.rect(x-9,y-h*.6,4,h*.25,hex('140c14'));p.rect(x-9,y-h*.6+h*.25-3,9,3,hex('140c14'));p.rect(x+5,y-h*.75,4,h*.3,hex('140c14'));p.rect(x+2,y-h*.45,7,3,hex('140c14'))};
  sag(26,H,90);sag(458,H-6,60);
  p.poly([[300,H],[330,236],[372,230],[400,246],[420,H]],hex('1a0e16'));
  const cx=354,cy=230;p.rect(cx,cy-6,12,5,hex('1a0e16'));p.rect(cx+10,cy-11,4,6,hex('1a0e16'));p.rect(cx+12,cy-15,3,4,hex('1a0e16'));p.set(cx+14,cy-16,hex('1a0e16'));
  p.rect(cx,cy-1,1,2,hex('1a0e16'));p.rect(cx+10,cy-1,1,2,hex('1a0e16'));p.rect(cx-4,cy-5,4,2,hex('1a0e16'));p.line(cx+10,cy-11,cx+13,cy-16,hex('7a4a48'));
  for(let k=0;k<40;k++){const x=R()*W,y=225+R()*45;p.rect(x,y,3+R()*4,2,hex('2a1a22'))}
  return p}

// 5 ─ Canal Dusk: houseboats along a city canal
export function canal(){const p=new Pic(),R=rng(55),vx=240,vy=128,P=(X,Y,z)=>[vx+200*X/z,vy+100*Y/z],wl=.6;
  p.grad(0,H,['242656','3a3470','6a4a88','a8648e','e0898a','f4b48a','f4b48a','f4b48a'].map(hex));
  clouds(p,10,90,8,['8a5a8e','b8708e','e8a090'].map(hex),.45,.016);
  p.glow(240,126,110,[255,170,110],.45,5,34);
  const face=(X,z0,z1,Y0,Y1,c)=>p.poly([P(X,Y0,z0),P(X,Y0,z1),P(X,Y1,z1),P(X,Y1,z0)],c);
  const lit=[],houses=[];
  for(const s of[-1,1]){let z=.3;while(z<12){const d=.45+R()*.35;houses.push([s,z,d,-2.2-R()*1.4,[hex('5a2e3a'),hex('3a3050'),hex('6a4030'),hex('2e3a4e')][R()*4|0],R()]);z+=d}}
  const house=([s,z,d,top,c0,r])=>{const t=Math.min(1,(z-.5)/9),col=mix(c0,hex('b07890'),t*.65),r2=rng(r*1e9|0);
    face(s*1.8,z,z+d,top,.45,col);p.poly([P(s*1.8,top,z),P(s*1.8,top-.6,z+d/2),P(s*1.8,top,z+d)],col);
    for(let row=0;row<4;row++)for(let c=0;c<2;c++){const y0=top+.25+row*.62,z0=z+.08+c*d*.48;if(y0>.1)continue;const on=r2()<.35;
      face(s*1.8,z0,z0+d*.32,y0,y0+.38,on?hex('ffc27a'):mix(hex('201c34'),col,t*.5));if(on){const[x,y]=P(s*1.8,y0+.2,z0+d*.16);lit.push([x,y,z])}}
    face(s*1.8,z,z+.02,top,.45,mix(hex('1a1426'),col,t*.5));
    p.poly([P(s*1.8,.45,z),P(s*1.8,.45,z+d),P(s,.45,z+d),P(s,.45,z)],mix(hex('5a4a5a'),hex('a07888'),t*.5));face(s,z,z+d,.45,wl,mix(hex('3a2a3a'),hex('8a6078'),t*.5))};
  const zb=3.6;houses.filter(h=>h[1]>=zb).sort((a,b)=>b[1]-a[1]).forEach(house);
  // stone bridge with an open arch
  for(let X=-2.2;X<=2.2;X+=.004){const[x,yt]=P(X,-.05,zb),[,yd]=P(X,.18,zb),ar=Math.abs(X)<1.05?P(X,.6-.5*Math.sqrt(Math.max(0,1-(X/1.05)**2)),zb)[1]:P(X,wl,zb)[1];
    for(let y=Math.round(yt);y<ar;y++)p.set(x,y,y<yd?hex('6a4258'):hex('5a3a4e'));p.set(x,yt,hex('c08890'))}
  for(const X of[-1.9,-1,0,1,1.9]){const[x,y]=P(X,-.05,zb);p.rect(x,y-6,1,6,hex('2a1a2a'));p.rect(x-1,y-8,3,2,amber);lit.push([x,y-7,1.5])}
  houses.filter(h=>h[1]<zb).sort((a,b)=>b[1]-a[1]).forEach(house);
  // houseboats on both sides: dark hulls, small cabins, warm portholes
  for(const s of[-1,1])for(let z=3.2;z>.6;z-=.95){const z1=z+.8,in_=s*.68,hull=s<0?hex('1e3a3e'):hex('3e2030');
    p.poly([P(s,.36,z),P(s,.36,z1),P(in_,.36,z1),P(in_,.36,z)],hex('4a3a46'));face(in_,z,z1,.36,wl,hull);face(in_,z,z1,.36,.39,hex('c8a070'));
    face(s*.8,z+.1,z1-.12,.14,.36,s<0?hex('2e5250'):hex('5a2e3e'));p.poly([P(s*.98,.12,z+.06),P(s*.98,.12,z1-.08),P(s*.76,.12,z1-.08),P(s*.76,.12,z+.06)],hex('2a2030'));
    for(let k=0;k<3;k++){const zz=z+.25+k*.17,on=R()<.5,[x,y]=P(s*.8,.24,zz),r=Math.max(1,2.6/z);p.circle(x,y,r,on?hex('ffc27a'):hex('1a1626'));if(on)lit.push([x,y,z*1.5])}
    const[px,py]=P(s*.84,.14,z1-.18);for(let k=0;k<5;k++)p.rect(px-k*2/z,py-2-2*(k%2)/z,2/z+1,2/z+1,k%2?hex('3a6a3a'):hex('c85a6a'))}
  // water mirrors about the boats' waterline
  const src=Float32Array.from(p.d);
  for(let x=0;x<W;x++){const ad=Math.max(.5,Math.abs(x-vx)),yw=vy+100*wl*ad/(200*.68);for(let y=Math.ceil(yw);y<H;y++){
    const off=Math.round((noise2(x*.06,y*.7,3)-.5)*(1+(y-vy)*.06)),sy=Math.max(0,Math.round(2*yw-y));const i=(sy*W+Math.max(0,Math.min(W-1,x+off)))*3;
    let c=mix([src[i],src[i+1],src[i+2]],hex('1a2040'),.38+Math.min(.25,(y-yw)*.004));if(noise2(x*.12,y*.5,4)>.78)c=mix(c,hex('f4c0a0'),.35);p.set(x,y,c)}}
  for(const[x,y,z]of lit)p.glow(x,y,9/Math.sqrt(z),glowc,.7,3);
  // ducks with wakes
  for(const[x,y]of[[276,214],[288,219]]){p.rect(x,y,5,2,hex('3a2a24'));p.rect(x+3,y-2,2,2,hex('2a4a2a'));p.set(x+5,y-1,hex('e8a040'));for(let k=1;k<14;k++){p.set(x-k,y+1+k*.3,hex('f4c0a0'),.45-k*.03);p.set(x-k,y+2-k*.05,hex('f4c0a0'),.3-k*.02)}}
  // willow in front: trunk, a crown and hanging strands
  p.poly([[0,0],[16,0],[12,H],[0,H]],hex('1a1814'));
  for(let k=0;k<60;k++){const x0=R()*150,len=50+R()*140,sway=.04+R()*.1;let lx=x0;for(let j=0;j<len;j++){lx=x0+Math.sin(j*.025)*j*sway;if(j%3!==2)p.set(lx,j,R()<.35?hex('5a7a32'):hex('2c3e1c'))}
    for(let j=4;j<len;j+=5)p.set(lx+1,j,hex('6a8a3a'),.7)}
  for(let k=0;k<1400;k++){const x=R()*170,y=R()*24;if(R()<.7-x/300)p.set(x,y,R()<.3?hex('4a6a2a'):hex('223218'))}
  return p}

// 6 ─ Harvest Moon: farmland, a windmill and lit farmhouses
export function harvest(){const p=new Pic(),R=rng(66);
  p.grad(0,200,['1a1c44','2a2c5c','46406e','74567c','b0707a','e0947a','e8a07a'].map(hex));
  stars(p,R,120,70,hex('f0eaff'));
  p.glow(150,118,60,[255,170,90],.5,5);p.circle(150,118,14,hex('f6c27a'));p.circle(146,114,4,hex('e8ac68'));p.circle(156,122,3,hex('e8ac68'));p.circle(152,110,2,hex('eab26c'));
  for(const[y,x0,x1]of[[112,90,220],[120,40,180],[96,250,400]])for(let x=x0;x<x1;x++){const n=noise(x*.06,y);for(let j=0;j<3;j++)if(bayer(x,y+j)<(.8-j*.25)*n*1.4*Math.min(1,(x-x0)/30,(x1-x)/30))p.set(x,y+j,hex('6a5080'))}
  // rolling hills, hazier with distance
  const hill=(b,a,f,s)=>x=>b-a*Math.sin(x*f+s)-fbm(x*.02,s,3)*8;
  const h1=hill(150,8,.012,1),h2=hill(170,12,.009,2),h3=hill(192,10,.014,3);
  p.ridge(h1,hex('4a4270'));p.ridge(h2,hex('3c3a5e'));
  // crop rows on the middle hill
  for(let x=0;x<W;x++)for(let y=Math.round(h2(x));y<H;y++)if(((x+y*2.2)>>2)%3===0&&bayer(x,y)<.5)p.set(x,y,hex('46406a'));
  // mist in the valley
  for(let y=160;y<200;y++)for(let x=0;x<W;x++){const v=fbm2(x*.02,y*.08,5,3)*(1-Math.abs(y-180)/20);if(v>.25+bayer(x,y)*.25)p.set(x,y,hex('8a7aa0'),.55)}
  p.ridge(h3,hex('2e2c48'));
  // farmhouses; lit windows are the people
  const lit=[];const farm=(x,s,on)=>{const y=Math.round(x<W?(s>1?h3(x):h2(x)):0)+2,w=16*s,h=8*s;p.rect(x,y-h,w,h,hex('6a5a6a'));p.rect(x+w*.65,y-h,w*.35,h,hex('4a3e52'));
    p.poly([[x-2*s,y-h],[x+w*.35,y-h-7*s],[x+w*.7,y-h-7*s],[x+w+2*s,y-h]],hex('5a2a32'));p.rect(x+w*.8,y-h-9*s,2*s,4*s,hex('4a3e52'));
    for(let i=0;i<2;i++){const wx=x+3*s+i*6*s,wy=y-h+2.5*s;p.rect(wx,wy,2.5*s,3*s,on[i]?amber:hex('241c34'));if(on[i])lit.push([wx+1.2*s,wy+1.5*s,s])}};
  farm(40,.7,[1,0]);farm(210,.6,[0,1]);farm(300,.8,[1,1]);farm(120,1.2,[0,1]);farm(400,1.3,[1,0]);
  for(const[x,y,s]of lit)p.glow(x,y,10*s,glowc,.7,3);
  // windmill on the right hill
  const mx=356,my=Math.round(h2(356))-2;p.poly([[mx-8,my],[mx-5,my-34],[mx+5,my-34],[mx+8,my]],hex('d8c8b8'));p.poly([[mx+1,my],[mx+3,my-34],[mx+5,my-34],[mx+8,my]],hex('9a8a98'));
  p.poly([[mx-6,my-34],[mx,my-42],[mx+6,my-34]],hex('3a2a3a'));p.rect(mx-1,my-6,3,6,hex('3a2a3a'));p.rect(mx-1,my-22,2,3,amber);lit.push([mx,my-21,1]);p.glow(mx,my-21,8,glowc,.7,3);
  const hx=mx,hy=my-36;for(let k=0;k<4;k++){const a=.35+k*Math.PI/2,ex=hx+Math.cos(a)*30,ey=hy+Math.sin(a)*30;p.line(hx,hy,ex,ey,hex('2a2030'));
    for(let j=6;j<30;j++){const bx=hx+Math.cos(a)*j,by=hy+Math.sin(a)*j;for(let w=1;w<5;w++)if((j+w)%2===0)p.set(bx-Math.sin(a)*w,by+Math.cos(a)*w,hex('c8b8a8'))}}
  p.circle(hx,hy,2,hex('2a2030'));
  // hay bales
  for(const[x,y]of[[240,206],[262,210],[190,214]]){p.circle(x,y,4,hex('b08850'));p.circle(x+1,y+1,3,hex('8a6a40'))}
  // wheat in front, bent by the wind
  for(let k=0;k<2600;k++){const x=R()*(W+20)-10,y=218+R()*60,h=8+R()*14+(y-218)*.25,bend=2+noise(x*.03,9)*6;
    const c=mix(hex('5a3a3a'),hex('d8a060'),Math.min(1,R()*.4+.2+(1-(y-218)/60)*.3));
    for(let j=0;j<h;j++){const t=j/h;p.set(x+bend*t*t,y-j,c)}p.rect(x+bend-1,y-h-2,2,3,mix(c,hex('f0c070'),.5))}
  // fence and an owl on a post
  for(let x=20;x<200;x+=22){p.rect(x,226-x*.05,3,22,hex('2a1e22'))}p.line(20,232,200,222,hex('2a1e22'));p.line(20,238,200,228,hex('2a1e22'));
  const ox=64,oy=222;p.rect(ox-3,oy-11,9,10,hex('6a5040'));p.rect(ox-2,oy-14,7,4,hex('6a5040'));p.set(ox-2,oy-15,hex('6a5040'));p.set(ox+4,oy-15,hex('6a5040'));
  p.set(ox-1,oy-12,hex('f8c040'));p.set(ox+3,oy-12,hex('f8c040'));p.set(ox+1,oy-11,hex('3a2a20'));p.rect(ox-1,oy-8,5,5,hex('a08868'));
  return p}

export const all={cove,winter,alley,canyon,canal,harvest};
