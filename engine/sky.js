// A live sky behind the city, drawn on the GPU.
//
// Low clouds are a real volume: a tiling 3D noise field carved by coverage,
// seen in perspective so near banks are large and far ones line up along the
// horizon. Each sample knows how much cloud lies between it and the light.
// Higher sheets are thin enough to treat as flat. The volume is measured at
// half resolution, then given its edges, tones and color at full 4K.
import {CELLS} from './climate.js'
import {clouds as quality} from './pace.js'
const ROWS=12
const screen=`#version 300 es
void main(){
  vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(p*2.-1.,0.,1.);
}`
// Falling rain and the rings it makes. Needs a vec4 called damp, with the
// strength of the rain first.
export const rainfall=`// Two even random numbers for a pair of whole ones.
vec2 dice(vec2 c,float n){
  uvec3 v=uvec3(vec3(c+40000.,n+1.));
  v=v*1664525u+1013904223u;
  v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;
  v^=v>>16u;
  v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;
  return vec3(v).xy/4294967295.;
}
// One depth of falling rain, as how much of a streak covers this spot.
float streaks(vec2 p,float lean,float fall,vec2 cell,vec2 size,float share,float n){
  float x=(p.x-lean*(p.y-470.))/cell.x,column=floor(x);
  vec2 own=dice(vec2(column,0.),n);
  float y=(p.y-fall*(.85+.3*own.x))/cell.y+own.y,drop=floor(y);
  vec2 d=dice(vec2(column,drop),n+1.);
  float along=(y-drop)*cell.y/(size.y*(.6+.7*d.y));
  float across=abs(x-column-(.15+.7*d.y))*cell.x;
  return step(d.x,share)*step(across,size.x)*smoothstep(0.,.5,along)*smoothstep(1.,.75,along);
}
// Rings where drops meet standing water, flattened by the low view.
float rings(vec2 p,float t){
  float ring=0.;
  for(int i=0;i<2;i++){
    vec2 q=p/vec2(17.,6.5)+float(i)*vec2(.5,.37),c=floor(q);
    vec2 own=dice(c,float(20+i));
    float beat=t*(.8+.1*floor(own.x*4.))+own.y*7.,n=floor(beat),u=beat-n;
    vec2 d=dice(c+n*vec2(7.,13.),float(30+i));
    float far=length(q-c-.5-(d-.5)*.35);
    ring+=step(d.x,damp.x)*smoothstep(.07,.02,abs(far-u*.34))*(1.-u)*(1.-u);
  }
  return ring;
}
`
const head=`#version 300 es
precision highp float;
precision highp int;
precision highp sampler3D;
`
// Perlin-Worley in red, three octaves of billows in the others. Every octave
// wraps on the cube so the field repeats without a seam.
const noiseShader=head+`
uniform float slice,period;
uniform vec2 size;
out vec4 o;
uvec3 mixer(uvec3 v){
  v=v*1664525u+1013904223u;
  v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;
  v^=v>>16u;
  v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;
  return v;
}
vec3 hash(vec3 c,float n){
  return vec3(mixer(uvec3(mod(c,n))+uvec3(n)*7u))/4294967295.;
}
float billow(vec3 p,float n){
  p*=n;
  vec3 c=floor(p),f=p-c;
  float d=1.;
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){
    vec3 g=vec3(x,y,z),r=g+hash(c+g,n)-f;
    d=min(d,dot(r,r));
  }
  return 1.-sqrt(d);
}
float perlin(vec3 p,float n){
  p*=n;
  vec3 c=floor(p),f=p-c,u=f*f*f*(f*(f*6.-15.)+10.);
  float v[8];
  for(int i=0;i<8;i++){
    vec3 g=vec3(i&1,(i>>1)&1,(i>>2)&1);
    v[i]=dot(normalize(hash(c+g,n)*2.-1.),f-g);
  }
  return mix(mix(mix(v[0],v[1],u.x),mix(v[2],v[3],u.x),u.y),
    mix(mix(v[4],v[5],u.x),mix(v[6],v[7],u.x),u.y),u.z);
}
void main(){
  vec3 p=vec3(gl_FragCoord.xy/size,slice);
  float a=0.,k=1.,n=period;
  for(int i=0;i<4;i++){a+=k*perlin(p,n);k*=.55;n*=2.;}
  a=clamp(a*.75+.5,0.,1.);
  float w1=billow(p,period),w2=billow(p,period*2.),w3=billow(p,period*4.),w4=billow(p,period*8.);
  float w=w1*.625+w2*.25+w3*.125;
  o=vec4(mix(w,1.,a)*a*1.18,w,w2*.625+w3*.25+w4*.125,w3*.7+w4*.3);
}`

const common=`
uniform sampler3D field;
uniform sampler2D ribbon;
uniform vec3 view;       // center x, horizon y, focal length
uniform vec2 downwind;
// Where each scale of noise has drifted to. Wrapped in full precision before
// it gets here, so the sky is as sharp after a year as on the first night.
uniform vec3 shift[17];
const float BASE=1.,DEEP=1.5;
// Cover, density, thickness and raggedness, then storm, haze, ice, ripples.
vec4 weather(vec2 ground,float row){
  return textureLod(ribbon,vec2(dot(ground,downwind)/128.+.5,row),0.);
}
float remap(float v,float a,float b){return clamp((v-a)/(b-a),0.,1.);}
const mat2 TURN_A=mat2(.819,.574,-.574,.819),TURN_B=mat2(.292,.956,-.956,.292),TURN_C=mat2(-.530,.848,-.848,-.530);
// Leans the noise cube so its rows never face the viewer.
const mat3 LEAN=mat3(0.9105,0.4112,-0.0424,-0.3377,0.799,0.4975,0.2385,-0.4387,0.8664);
vec3 ray(vec2 at){return normalize(vec3((at.x-view.x)/view.z,(view.y-at.y)/view.z,1.));}
`
const cloudy=`
float density(vec3 p,vec4 low,bool fine,float lod){
  float h=(p.y-BASE)/low.z;
  if(h<=0. || h>=1.)return 0.;
  vec2 a=TURN_A*p.xz,b=TURN_B*p.xz,e=TURN_C*p.xz;
  // Broad patches of wetter and drier air decide where banks can form.
  // Each scale is turned by an odd angle so the repeats never line up.
  float patchy=(textureLod(field,vec3(a*.023,0.)+shift[0],0.).g-.5)*1.5
    +(textureLod(field,vec3(b*.061,0.)+shift[1],0.).r-.5)*1.1;
  float c=clamp(low.x+patchy*(1.15-.75*low.x),0.,1.);
  if(c<=.01)return 0.;
  float tall=mix(.28,1.,smoothstep(.1,.9,c));
  float body=smoothstep(0.,.07,h)*(1.-smoothstep(tall*.4,tall,h));
  vec4 m=textureLod(field,LEAN*(vec3(e.x,p.y,e.y)*vec3(.37,.47,.37))+shift[3],lod);
  // The medium billows push the large ones around, which rounds them off.
  vec4 n=textureLod(field,LEAN*(vec3(b.x,p.y,b.y)*vec3(.115,.19,.115))+(m.gbr-.5)*.05+shift[2],lod);
  float d=(n.r*.62+m.r*.2+m.g*.18-.24)/.42;
  d=remap(clamp(d,0.,1.)*body,1.-c,1.);
  if(d<=0.)return 0.;
  if(fine){
    vec4 f=textureLod(field,LEAN*(vec3(b.x,p.y,b.y)*vec3(1.31,1.5,1.31))+(m.brg-.5)*.16+shift[4],lod);
    float billows=f.g*.6+f.b*.4;
    // Wind shreds the base into wisps and leaves the crown in lobes.
    float wisps=mix(1.-billows,billows,clamp(h*4.,0.,1.));
    d=remap(d,(1.-wisps)*low.w,1.);
  }
  return d*(.55+.75*h);
}
`
const marchShader=head+common+cloudy+`
uniform vec2 cell;       // drawing units per target pixel
uniform float rows;
uniform float samples;
uniform vec3 light;
out vec4 o;
void main(){
  vec2 at=vec2(gl_FragCoord.x,rows-gl_FragCoord.y)*cell;
  vec3 r=ray(at);
  if(r.y<.004){o=vec4(0.,0.,1.,1.);return;}
  float from=BASE/r.y,to=min((BASE+DEEP)/r.y,from+9.);
  if(from>46.){o=vec4(0.,0.,1.,1.);return;}
  int N=int(samples);
  float ds=(to-from)/samples,T=1.,lit=0.,sky=0.,far=0.,w=0.;
  float lod=clamp(log2(from*.16),0.,3.);
  float s=from+ds*.5;
  for(int i=0;i<64;i++){
    if(i>=N)break;
    vec3 p=r*s;
    vec4 low=weather(p.xz,.25);
    float d=density(p,low,true,lod);
    if(d>.002){
      // How much cloud the light crossed to get here.
      float thick=0.,l=.05;
      for(int j=0;j<6;j++){
        thick+=density(p+light*l,low,j<2,lod+float(j)*.4)*l*.75;
        l*=1.75;
      }
      float tau=thick*low.y;
      // Light scattered many times goes deeper than a straight beam.
      float beam=.62*exp(-tau)+.27*exp(-tau*.28)+.11*exp(-tau*.07);
      float powder=1.-.45*exp(-d*low.y*.35);
      float h=(p.y-BASE)/low.z;
      float step=1.-exp(-d*low.y*ds);
      lit+=T*step*beam*powder;
      sky+=T*step*(.3+.7*h);
      far+=T*step*s;
      w+=T*step;
      T*=1.-step;
      if(T<.012)break;
    }
    s+=ds;
  }
  o=w>0.?vec4(lit/w,sky/w,T<.015?0.:T,far/w/46.):vec4(0.,0.,1.,1.);
}`

// Sunlight or moonlight left after the clouds, for every column of the
// picture and every distance into it. Looking the answer up by distance
// lets one shadow slide over roofs of any shape.
const NEAR=.012,REACH=5.3
const shadeShader=head+common+cloudy+`
uniform vec2 size;
uniform float width;
uniform vec3 light;
out vec4 o;
void main(){
  vec2 uv=gl_FragCoord.xy/size;
  float away=${NEAR}*exp(uv.y*${REACH});
  vec2 ground=vec2((uv.x*width-view.x)/view.z,1.)*away;
  const int N=12;
  float tau=0.;
  for(int i=0;i<N;i++){
    float y=BASE+DEEP*(float(i)+.5)/float(N);
    vec3 p=vec3(ground+light.xz/light.y*y,y).xzy;
    vec4 low=weather(p.xz,.25);
    tau+=density(p,low,false,2.5)*low.y*DEEP/float(N);
  }
  o=vec4(exp(-tau*.9),0.,0.,1.);
}`

const paintShader=head+common+`
uniform sampler2D clouds;
uniform vec2 used;        // the part of it measured this time
uniform vec2 scale;       // target pixels per drawing unit
uniform vec2 size;        // target pixels
uniform vec2 city;        // storm and haze overhead
uniform vec4 sun;         // x, y, strength, radius
uniform vec4 moon;        // x, y, strength, radius
uniform vec4 phase;       // lit fraction, side, daylight, blue hour
uniform vec3 air[${ROWS}],shade[${ROWS}],bright[${ROWS}];
uniform vec3 sunTint,glowTint;
uniform float tones;
uniform vec4 craft;       // x, y, visibility, strobe
uniform vec4 meteor;      // head, and how far back the tail reaches
uniform float flare;      // brightness of the meteor
uniform vec4 birds[8];    // x, y, half span, wing lift
uniform vec4 brood;       // a box around all of them
#ifdef CITY
uniform sampler2D city_,surface,shadow,mirror,roofs;
uniform vec3 wanted;      // shadows, weather, reflections
uniform vec2 beams;       // direct light from the sun and the moon
uniform vec4 damp;        // rain, wet ground, seconds, drying wanted
uniform vec4 mist;        // how far banks have drifted, their churn, and how thick
uniform vec3 slant;       // lean of the rain far off, midway and close by
uniform vec4 hours;       // how much of night, dawn, day and dusk
${rainfall}#endif
out vec4 o;
vec3 row(vec3 t[${ROWS}],float y){
  float f=clamp(y/475.,0.,1.)*float(${ROWS-1});
  int i=min(int(f),${ROWS-2});
  return mix(t[i],t[i+1],f-float(i));
}
// Smooth interpolation of the half-size measurements. Plain linear sampling
// would show its diamond pattern once the tones are separated.
vec4 measure(vec2 uv){
  vec2 n=vec2(textureSize(clouds,0)),p=uv*used-.5,c=floor(p),f=p-c,end=used-.5;
  vec2 f2=f*f,f3=f2*f;
  vec2 w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f2+3.*f3)/6.,w3=f3/6.,w2=1.-w0-w1-w3;
  vec2 a=w0+w1,b=w2+w3,p0=min(c-.5+w1/a,end)/n,p1=min(c+1.5+w3/b,end)/n;
  return (texture(clouds,p0)*a.x+texture(clouds,vec2(p1.x,p0.y))*b.x)*a.y
    +(texture(clouds,vec2(p0.x,p1.y))*a.x+texture(clouds,p1)*b.x)*b.y;
}
// Broad shapes are magnified far past the noise grid. Cubic weights keep
// their outlines round where straight interpolation would fold.
vec4 soft(vec3 t,float lod){
  float n=128./exp2(floor(lod));
  vec2 p=t.xy*n-.5,c=floor(p),f=p-c,f2=f*f,f3=f2*f;
  vec2 w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f2+3.*f3)/6.,w3=f3/6.,w2=1.-w0-w1-w3;
  vec2 a=w0+w1,b=w2+w3,p0=(c-.5+w1/a)/n,p1=(c+1.5+w3/b)/n;
  return (textureLod(field,vec3(p0,t.z),lod)*a.x+textureLod(field,vec3(p1.x,p0.y,t.z),lod)*b.x)*a.y
    +(textureLod(field,vec3(p0.x,p1.y,t.z),lod)*a.x+textureLod(field,vec3(p1,t.z),lod)*b.x)*b.y;
}
// Flat painted steps with a soft lip so the contours stay clean at 4K.
float steps(float v,float n,float soft){
  v=clamp(v,0.,1.)*n;
  float i=floor(v),f=v-i;
  return (i+smoothstep(.5-soft,.5+soft,f))/n;
}
float forward(float cosine,float g){
  return (1.-g*g)/pow(1.+g*g-2.*g*cosine,1.5);
}
vec3 over(vec3 under,vec3 add){return 1.-(1.-under)*(1.-clamp(add,0.,1.));}
vec3 heaven(vec2 at,vec2 uv){
  vec3 r=ray(at);
  vec3 sunRay=ray(sun.xy),moonRay=ray(moon.xy);
  float ds=distance(at,sun.xy),dm=distance(at,moon.xy);
  vec3 clear=row(air,at.y),dark=row(shade,at.y),edge=row(bright,at.y);
  float gloom=city.x,night=1.-phase.z;

  // High sheets first, since everything else is in front of them.
  float elevation=max(r.y,.03);
  vec2 plane=r.xz/elevation;
  // Ice falls out of the high wind in long combed strands. More ice means
  // more and wider strands, never a sheet that fades in.
  float veilAt=weather(plane*8.,.75).z,flockAt=weather(plane*3.5,.75).w;
  vec2 c=TURN_A*(plane*.16);
  vec2 warp=soft(vec3(c*.33,0.)+shift[11],0.).rg-.5;
  c+=warp*.5;
  float streak=textureLod(field,vec3(c*vec2(.42,.95),0.)+shift[12],0.).r*.6
    +textureLod(field,vec3(c*vec2(.9,3.1)+warp*.4,0.)+shift[13],0.).r*.28
    +textureLod(field,vec3(c*vec2(2.1,8.3)+warp*.9,0.)+shift[14],.5).g*.12;
  float first=mix(.6,.3,veilAt);
  float veil=(.35+.65*veilAt)*1.1*smoothstep(first,first+.3,streak)*smoothstep(.02,.12,r.y);
  vec2 m=plane*.21;
  float flock=textureLod(field,vec3(m*.34,0.)+shift[15],0.).g;
  float rip=textureLod(field,vec3(m*vec2(1.5,2.5)+warp*.3,0.)+shift[16],0.).g;
  float ripples=min(1.,.35+flockAt)*smoothstep(0.,.3,flock*.7+rip*.5-mix(1.02,.6,flockAt))*smoothstep(.035,.14,r.y);
  // Optical depth of the high sheets. Both stay thin.
  float thin=veil*.85+ripples*1.1;

  vec4 v=measure(uv);
  // Lobes and curls too small for the volume, placed on the cloud itself so
  // they travel with it. Only their size on screen depends on distance.
  float reach=max(v.w*46.,BASE/max(r.y,.03));
  vec3 spot=LEAN*vec3(TURN_B*(r.xz*reach),r.y*reach).xzy;
  // Each bank is as dark as the weather it belongs to.
  float storm=weather(r.xz*reach,.75).x;
  vec3 lobes=textureLod(field,spot*2.3+shift[5],max(0.,log2(reach*.128))).gbr;
  float coarse=lobes.x;
  vec4 grain=textureLod(field,spot*6.1+(lobes-.5)*.3+shift[6],max(0.,log2(reach*.34)));
  float curl=coarse*.6+grain.g*.4;
  float cover=1.-v.z;
  // Eat into the soft outline to leave a drawn one. Thin cloud keeps a veil.
  float bite=clamp((.78-curl)*1.5,.02,.8);
  float crisp=smoothstep(bite,bite+.2,cover);
  cover=mix(cover*.45,1.,steps(crisp,3.,.22))*smoothstep(0.,.05,cover);
  float T=1.-cover;

  // Sky, with the air glowing around whatever is shining through it.
  float gs=sun.z*(1.-.75*gloom),gm=moon.z*night*(1.-.7*gloom);
  vec3 base=clear;
  base=over(base,sunTint*gs*(.5*exp(-ds*ds/30000.)+.3*exp(-ds/190.)));
  base=over(base,glowTint*gm*(.3*exp(-dm*dm/5200.)+.22*exp(-dm/130.)));

  // Discs, drawn in the same chunky rows as the original.
  vec2 q=floor((at-sun.xy)/2.)*2.+1.;
  float disc=step(length(q),sun.w)*sun.z;
  vec2 z=at-moon.xy;
  vec2 b=vec2(z.x*phase.y,floor(z.y)+.5);
  float half_=sqrt(max(0.,moon.w*moon.w-b.y*b.y));
  float inside=step(abs(b.x),half_)*step(abs(b.y),moon.w);
  float lune=inside*smoothstep(-.5,.5,b.x-half_*(1.-2.*phase.x));
  float lowMoon=smoothstep(265.,395.,moon.y);
  vec3 moonTint=mix(vec3(.80,.89,1.),vec3(1.,.89,.76),lowMoon);

  float thinPass=exp(-thin*1.15);
  vec3 sheet=mix(mix(dark,edge,.62),clear,.12);
  sheet=mix(sheet,dark,gloom*.6);
  float ss=clamp(gs*(.2*forward(dot(r,sunRay),.8)*.12+.9*exp(-ds/120.)),0.,1.);
  float sm=clamp(gm*(.9*exp(-dm/75.)),0.,1.);
  vec3 sheetLit=over(over(sheet,sunTint*ss*.75),glowTint*sm*.7);
  float sheetAlpha=1.-exp(-thin*.95);
  sheetAlpha=mix(sheetAlpha,steps(sheetAlpha,7.,.2),.75);
  base=mix(base,sheetLit,sheetAlpha);
  base=mix(base,mix(base,vec3(.15,.22,.45),.7),inside*(1.-lune)*moon.z*night*.45);
  base=mix(base,moonTint*(1.-.26*phase.z),lune*moon.z*thinPass*(1.-.6*phase.z));
  base=mix(base,vec3(1.,.992,.89),disc*thinPass);

  // Droplets bend moonlight into a small colored corona. Blue inside, rust
  // outside. Ice crystals make the wide pale ring at 22 degrees.
  float mist=(thin+(1.-T)*1.6)*exp(-(thin*1.2+(1.-T)*3.2))*2.2;
  float bright_=gm*night*phase.x;
  vec3 ring=vec3(exp(-pow((dm-49.)/13.,2.)),exp(-pow((dm-42.)/13.,2.)),exp(-pow((dm-34.)/14.,2.)))*vec3(.62,.46,.62)
    +vec3(exp(-pow((dm-80.)/12.,2.)),exp(-pow((dm-73.)/12.,2.)),exp(-pow((dm-65.)/13.,2.)))*vec3(.22,.17,.23);
  base=over(base,ring*mist*bright_*.62);
  float ice=veilAt*smoothstep(.35,.9,veilAt)*(1.-gloom)*(.35+.65*smoothstep(.1,.5,veil));
  float am=acos(clamp(dot(r,moonRay),-1.,1.))*57.2958,as=acos(clamp(dot(r,sunRay),-1.,1.))*57.2958;
  // Refraction turns red least, so the inner rim is warm and crisp.
  vec3 hm=vec3(smoothstep(21.2,21.9,am),smoothstep(21.5,22.2,am),smoothstep(21.8,22.6,am))*exp(-max(0.,am-22.)*.75);
  vec3 hs=vec3(smoothstep(21.2,21.9,as),smoothstep(21.5,22.2,as),smoothstep(21.8,22.6,as))*exp(-max(0.,as-22.)*.75);
  base=over(base,hm*ice*bright_*.2*glowTint+hs*ice*gs*.22);

  // Aircraft and meteors are above the weather, so it can hide them.
  if(craft.z>0.){
    vec2 d=floor((at-craft.xy)*1.4+.5)/1.4;
    if(abs(d.x)<9. && abs(d.y)<6.){
      float hull=max(step(abs(d.x),5.)*step(abs(d.y-1.),1.),step(abs(d.x),2.)*step(abs(d.y-1.),2.));
      base=mix(base,mix(vec3(.13,.16,.35),vec3(.50,.60,.74),phase.z),hull*craft.z);
      float port=step(length(d-vec2(-4.,1.5)),1.),starboard=step(length(d-vec2(3.,1.5)),1.);
      base=mix(base,vec3(.95,.45,.42),port*craft.z*(1.-.6*phase.z));
      base=mix(base,vec3(.50,.90,.80),starboard*craft.z*(1.-.6*phase.z));
      float lamp_=step(length(d-vec2(5.,.7)),1.2)+.35*exp(-dot(d-vec2(5.,.7),d-vec2(5.,.7))/9.);
      base=over(base,vec3(1.,.96,.84)*lamp_*craft.z*(.25+.75*craft.w)*(1.-.6*phase.z));
    }
  }
  if(flare>0.){
    vec2 d=at-meteor.xy;
    float back=dot(d,meteor.zw)/dot(meteor.zw,meteor.zw);
    float side=length(d-meteor.zw*clamp(back,0.,1.));
    float glow_=smoothstep(1.5*(1.-.6*clamp(back,0.,1.)),.4,side)*(1.-clamp(back,0.,1.))*(1.-clamp(back,0.,1.));
    base=over(base,vec3(.80,.87,1.)*glow_*flare);
  }

  // Low clouds. Reduce the lighting to a ramp of painted tones.
  float beam=v.x,top=v.y,away=clamp(v.w*46./30.,0.,1.);
  float cs=dot(r,sunRay),cm=dot(r,moonRay);
  float light=beam*(1.-.5*storm)*mix(.78,1.,top)+top*.16-.05;
  float tex=(curl-.5)*.42;
  float ramp=steps(smoothstep(.1,.86,light+tex),tones,.2);
  // Undersides roll. Follow the base of the layer out to the horizon.
  // Bending each scale by the last hides any straight rows in the noise.
  vec2 under_=r.xz*BASE/max(r.y,.045);
  float flat_=log2(1.+BASE/max(r.y,.045)*.12);
  vec2 bend=soft(vec3(TURN_C*under_*.031,0.)+shift[7],0.).rg-.5;
  vec2 f1=TURN_A*under_*.083+bend*.55;
  vec4 large=soft(vec3(f1,0.)+shift[8],0.);
  vec4 medium=soft(vec3(TURN_B*f1*2.9+large.rg*.35,0.)+shift[9],0.);
  vec4 small=textureLod(field,vec3(TURN_C*f1*9.1+medium.rg*.4,0.)+shift[10],flat_*1.6);
  float roll=large.r*.5+medium.g*.3+small.g*.2;
  float belly=steps(smoothstep(.3,.66,roll),9.,.16);
  vec3 under=mix(dark,dark*vec3(.60,.64,.72),clamp((1.-top)*.5+storm*.65,0.,1.)*smoothstep(.3,1.,cover));
  under=mix(under,vec3(dot(under,vec3(.3,.5,.2)))*vec3(.94,.99,1.1),storm*.45);
  float solid=smoothstep(.55,1.,cover);
  under*=1.+(belly-.5)*(.12+.62*storm)*solid;
  under=mix(under,mix(clear,edge,.3),pow(belly,2.5)*storm*.3*solid);
  vec3 cloud=mix(under,mix(dark,edge,.35),smoothstep(0.,.45,ramp));
  cloud=mix(cloud,edge,smoothstep(.4,1.,ramp)*(1.-.55*storm));
  // Near the source, light pours forward through thin edges and dies in the
  // thick middle. This is what draws the silver lining.
  float through=smoothstep(.02,.5,T)*.75+.25*pow(beam,1.5);
  float silverS=gs*(exp(-ds/95.)+.35*exp(-ds/270.))*through;
  float silverM=gm*(exp(-dm/95.)+.5*exp(-dm/210.))*(through+.3*v.y)*1.35;
  float silver=steps(clamp(silverS+silverM,0.,1.),8.,.22);
  vec3 tint=silverS>silverM?sunTint:glowTint;
  cloud=over(cloud,tint*silver*.88);
  // Colored fringe where a thin edge crosses the corona.
  cloud=over(cloud,ring*bright_*.3*smoothstep(.1,.6,T));
  cloud=mix(cloud,mix(clear,dark,.25),smoothstep(.3,1.,away)*.8);
  vec3 sky=mix(base,cloud,cover);
  // Birds fly below the cloud.
  if(at.x>brood.x && at.y>brood.y && at.x<brood.z && at.y<brood.w){
    vec2 p=(floor(at*1.6)+.5)/1.6;
    for(int i=0;i<8;i++){
      if(birds[i].z<=0.)break;
      vec2 d=(p-birds[i].xy)/birds[i].z;
      float a=abs(d.x);
      // Two arched wings and a small body.
      float wing=-birds[i].w*(a*1.25-.6*a*a);
      float ink=step(a,1.)*smoothstep(.3,.16,abs(d.y-wing)*(1.+.5*a));
      ink=max(ink,smoothstep(.34,.2,length(d*vec2(.75,1.3))));
      sky=mix(sky,dark*vec3(.36,.36,.46),ink*.85);
    }
  }

  // Haze and distant rain gather at the horizon.
  float mistiness=city.y*smoothstep(130.,470.,at.y);
  sky=mix(sky,mix(clear,vec3(dot(clear,vec3(.3,.5,.2))),.3*gloom),mistiness*.72);
  return sky*(1.-.16*gloom*(1.-.3*phase.z));
}
#ifndef CITY
void main(){
  vec2 uv=gl_FragCoord.xy/size;
  o=vec4(heaven(vec2(gl_FragCoord.x,size.y-gl_FragCoord.y)/scale,uv),1.);
}
#else
// The painting is the city under a clear sky. Everything here is a change
// from that, so fair weather leaves it exactly as it was drawn.
void main(){
  vec2 uv=gl_FragCoord.xy/size,at=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y)/scale;
  vec4 c=texelFetch(city_,ivec2(gl_FragCoord.x,size.y-gl_FragCoord.y),0);
  vec3 behind=c.a<.998?heaven(at,uv):vec3(0.);
  vec4 m=textureLod(surface,vec2(uv.x,1.-uv.y),0.);
  vec3 color=c.rgb;
  float day=phase.z,tone,wet=1.;
  // Dry ground is the same roof with its shine taken down to bare stone.
  float low=(at.y-600.)/341.;
  if(damp.w>0. && low>0.){
    vec4 bare=textureLod(roofs,vec2(uv.x,low*.5),0.);
    float stone=dot(hours,vec4(bare.r,textureLod(roofs,vec2(uv.x,low*.5+.5),0.).rgb));
    wet=1.-smoothstep(0.,.3,bare.g-damp.y)*bare.b;
    tone=dot(color,vec3(.3,.5,.2));
    float matte=min(tone,stone+.14*max(0.,tone-stone));
    // What is left of a mirrored window is a faint warmth on the stone.
    vec3 dull=mix(color*matte/max(tone,.01),matte*vec3(.97,.98,1.1),.3+.5*day);
    color=mix(dull,color,wet);
  }
  // Rooms, lamps and the train make their own light and keep it.
  float lamp=max(m.r*smoothstep(.2,.36,color.r),(1.-day)*smoothstep(.08,.3,color.r-color.b));
  float open_=1.-lamp;
  // Direct light stops at the clouds. Pale roofs and edges lose the most.
  tone=dot(color,vec3(.3,.5,.2));
  // Far shadows are lost in the air between.
  float lost=(1.-textureLod(shadow,vec2(uv.x,m.b),0.).r)*wanted.x*open_*(1.-.5*m.b*m.b);
  // Warm masonry is where the sun was painted. Without it the wall falls
  // back to the same cool tone as the part that was already in shade.
  float sunny=smoothstep(.04,.22,color.r-color.b)*smoothstep(.5,.64,color.b/max(color.r,.01));
  // At dawn and dusk shade is violet, and the far haze keeps its own glow.
  float twilight=hours.y+hours.w;
  sunny*=1.-.75*m.b*twilight;
  vec3 cool=tone*mix(vec3(.93,.98,1.27),vec3(1.03,.85,1.25),twilight)*mix(1.,.68,sunny);
  color=mix(color,cool,sunny*lost*beams.x);
  float dimmer=lost*(.4+.6*smoothstep(.05,.5,tone));
  color*=mix(vec3(1.),vec3(.70,.77,.89),dimmer*beams.x*(1.-.6*sunny));
  color*=mix(vec3(1.),vec3(.74,.79,.86),dimmer*beams.y);
  // Wet roofs carry whatever the sky has that the painted one did not.
  vec2 up=vec2(at.x,clamp(2.*view.y-at.y,6.,440.));
  vec2 look=vec2(uv.x,1.-up.y*scale.y/size.y);
  vec3 seen=(textureLod(mirror,look,0.).rgb*2.+textureLod(mirror,look+vec2(.0015,.016),0.).rgb
    +textureLod(mirror,look-vec2(.0015,.016),0.).rgb)*.25;
  color=clamp(color+(seen-row(air,up.y))*m.g*open_*wanted.z*.55*c.a*wet,0.,1.);
  // A storm takes the color and then the light. Distance fills with rain.
  float gloom=city.x*wanted.y,murk=(max(0.,city.y-.2)+.28*damp.x)*wanted.y;
  tone=dot(color,vec3(.3,.5,.2));
  color=mix(color,tone*vec3(.93,.98,1.1),gloom*.36*open_);
  color*=1.-gloom*open_*mix(.2,.3,day);
  vec3 air_=mix(row(air,455.),row(shade,430.),.45);
  vec3 fog=mix(air_,vec3(dot(air_,vec3(.3,.5,.2)))*vec3(.94,.99,1.08),.35*gloom)*(1.-.16*gloom);
  color=mix(color,fog*c.a,murk*m.b*m.b*.62*(1.-.7*lamp));
  if(mist.w>0.){
    // Long low banks slide between the rows of buildings. Nearer ones pass
    // faster, so depth shifts the whole pattern.
    vec2 q=vec2(at.x/760.,at.y/330.);
    float slow=1.-.45*m.b;
    float bank=textureLod(field,vec3(q.x+m.b*.31-mist.x,q.y+m.b*.17,mist.z),1.).r*.62
      +textureLod(field,vec3(q*2.1+vec2(.4-mist.y,m.b*.43),mist.z*2.),1.).g*.38;
    float lie=smoothstep(.1,.5,m.b)*smoothstep(400.,690.,at.y)*(1.-.35*smoothstep(780.,900.,at.y));
    color=mix(color,fog*(1.05+.34*(1.-day))*c.a,smoothstep(.4,.78,bank)*lie*mist.w*slow*.75*(1.-.6*lamp));
  }
  if(damp.x>0.){
    // Drawn on the same coarse grid as everything else.
    vec2 p=(floor(at*1.4)+.5)/1.4;
    if(m.g>.04 && low>0.)color*=1.+1.1*rings(p,damp.z)*smoothstep(.04,.3,m.g);
    vec3 drops=vec3(
      streaks(p,slant.x,damp.z*250.,vec2(4.,30.),vec2(.45,6.),.12+.34*damp.x,1.),
      streaks(p,slant.y,damp.z*400.,vec2(9.,52.),vec2(.45,12.),.08+.34*damp.x,3.),
      streaks(p,slant.z,damp.z*720.,vec2(26.,150.),vec2(.8,25.),.04+.3*damp.x,5.));
    float fine=dot(drops,vec3(.13,.17,.13))*(.55+.45*damp.x)*smoothstep(0.,.12,damp.x);
    // Drops take the color of the air, and flash in front of a lamp.
    vec3 sheen=mix(vec3(.75,.83,1.),vec3(1.),day*.6);
    o=vec4(behind*(1.-c.a)+color,1.);
    o.rgb=mix(o.rgb,sheen,fine*(1.-.35*day))+lamp*c.a*fine*vec3(.5,.36,.2);
    return;
  }
  o=vec4(behind*(1.-c.a)+color,1.);
}
#endif
`

export function compile(g,fragment,flag){
  if(flag)fragment=fragment.replace('#version 300 es','#version 300 es\n#define '+flag)
  const program=g.createProgram()
  for(const [type,source] of [[g.VERTEX_SHADER,screen],[g.FRAGMENT_SHADER,fragment]]){
    const shader=g.createShader(type)
    g.shaderSource(shader,source)
    g.compileShader(shader)
    if(!g.getShaderParameter(shader,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(shader))
    g.attachShader(program,shader)
  }
  g.linkProgram(program)
  if(!g.getProgramParameter(program,g.LINK_STATUS))throw Error(g.getProgramInfoLog(program))
  const at={}
  const n=g.getProgramParameter(program,g.ACTIVE_UNIFORMS)
  for(let i=0;i<n;i++){
    const name=g.getActiveUniform(program,i).name.replace('[0]','')
    at[name]=g.getUniformLocation(program,name)
  }
  return {program,at}
}

export function buildNoise(g,N=128){
  const texture=g.createTexture()
  g.bindTexture(g.TEXTURE_3D,texture)
  g.texStorage3D(g.TEXTURE_3D,8,g.RGBA8,N,N,N)
  for(const axis of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T,g.TEXTURE_WRAP_R])g.texParameteri(g.TEXTURE_3D,axis,g.REPEAT)
  g.texParameteri(g.TEXTURE_3D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR)
  g.texParameteri(g.TEXTURE_3D,g.TEXTURE_MAG_FILTER,g.LINEAR)
  const {program,at}=compile(g,noiseShader)
  const target=g.createFramebuffer()
  g.bindFramebuffer(g.FRAMEBUFFER,target)
  g.useProgram(program)
  g.viewport(0,0,N,N)
  g.uniform2f(at.size,N,N)
  g.uniform1f(at.period,4)
  for(let i=0;i<N;i++){
    g.framebufferTextureLayer(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,texture,0,i)
    g.uniform1f(at.slice,(i+.5)/N)
    g.drawArrays(g.TRIANGLES,0,3)
  }
  g.bindFramebuffer(g.FRAMEBUFFER,null)
  g.deleteFramebuffer(target)
  g.deleteProgram(program)
  g.bindTexture(g.TEXTURE_3D,texture)
  g.generateMipmap(g.TEXTURE_3D)
  return texture
}

// Palette stops are [y, sky, shaded cloud, lit cloud] in 0..255.
export function paletteRows(stops){
  const out=new Float32Array(9*ROWS)
  for(let n=0;n<ROWS;n++){
    const y=475*n/(ROWS-1)
    let i=1
    while(i<stops.length-1 && stops[i][0]<y)i++
    const a=stops[i-1],b=stops[i],u=Math.max(0,Math.min(1,(y-a[0])/(b[0]-a[0])))
    for(let k=0;k<9;k++)out[9*n+k]=(a[k+1]+(b[k+1]-a[k+1])*u)/255
  }
  return out
}
export const mixRows=(a,b,f)=>a.map((v,i)=>v+(b[i]-v)*f)

// The same turns as the shader, applied to the wind's path at full precision.
const turn=([c,s],[x,z])=>[c*x-s*z,s*x+c*z]
const LEAN=[[0.9105, -0.3377, 0.2385], [0.4112, 0.799, -0.4387], [-0.0424, 0.4975, 0.8664]]
const A=[.819,.574],B=[.292,.956],C=[-.530,.848]
function shifts({low,rise,age,high,middle}){
  const p=low.map(v=>-v),a=turn(A,p),b=turn(B,p),c=turn(C,p)
  const ba=turn(B,a),ca=turn(C,a),h=turn(A,high.map(v=>-v*.16)),m=middle.map(v=>-v*.21)
  const flat=([x,y],u,v,z)=>[x*u,y*v,z],solid=([x,z],u,v)=>LEAN.map(([i,j,k])=>i*x*u-j*rise*v+k*z*u)
  return Float32Array.from([
    flat(a,.023,.023,.37+age*.05),flat(b,.061,.061,.71-age*.04),
    solid(b,.115,.19),solid(c,.37,.47),solid(b,1.31,1.5),solid(b,2.3,2.3),solid(b,6.1,6.1),
    flat(c,.031,.031,.12+age*.03),flat(a,.083,.083,.3+age*.09),
    flat(ba,.083*2.9,.083*2.9,.6+age*.12),flat(ca,.083*9.1,.083*9.1,.8+age*.2),
    flat(h,.33,.33,.2+age*.02),flat(h,.42,.95,.55+age*.05),flat(h,.9,3.1,.15+age*.07),flat(h,2.1,8.3,.4+age*.1),
    flat(m,.34,.34,.83+age*.05),flat(m,1.5,2.5,.45+age*.12)
  ].flat().map(v=>v-Math.floor(v)))
}

// Returns null without WebGL2 on a real graphics chip, so the painted sky can
// stay. Throws on software drawing, which would take seconds per frame.
export function plain(g,texture,W,H,format){
  g.bindTexture(g.TEXTURE_2D,texture)
  if(format)g.texStorage2D(g.TEXTURE_2D,1,format,W,H)
  for(const [k,v] of [[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_MAG_FILTER,g.LINEAR],
    [g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE]])g.texParameteri(g.TEXTURE_2D,k,v)
  return texture
}
// A city can be attached, to be lit and drawn over the sky.
export function createSky(canvas,[w,h],{effects={}}={}){
  let g
  try{g=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,
    powerPreference:'high-performance',failIfMajorPerformanceCaveat:true})}catch{}
  if(!g)return null
  const debug=g.getExtension('WEBGL_debug_renderer_info')
  const info=String(g.getParameter(debug?debug.UNMASKED_RENDERER_WEBGL:g.RENDERER))
  // Some hosts offer software drawing without admitting it is slow.
  if(/swiftshader|llvmpipe|softpipe|software|basic render/i.test(info))throw Error('No graphics chip: '+info)
  const float=g.getExtension('EXT_color_buffer_float') || g.getExtension('EXT_color_buffer_half_float')
  const field=buildNoise(g)
  const march=compile(g,marchShader),paint=compile(g,paintShader)
  const W=Math.ceil(canvas.width/2),H=Math.ceil(canvas.height/2)
  const into=(texture)=>{
    const target=g.createFramebuffer()
    g.bindFramebuffer(g.FRAMEBUFFER,target)
    g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,texture,0)
    return target
  }
  const clouds=plain(g,g.createTexture(),W,H,float?g.RGBA16F:g.RGBA8),target=into(clouds)
  const ribbon=plain(g,g.createTexture(),CELLS,2,g.RGBA16F)
  let below,held
  const view=[836,478,1000]
  function direction(x,y){
    const v=[(x-view[0])/view[2],(view[1]-y)/view[2],1]
    // Light from a little above and beside, so banks near the source still
    // show a shaded base and a bright crown.
    v[1]=v[1]*.8+.42
    v[2]*=.5
    const l=Math.hypot(...v)
    return v.map(n=>n/l)
  }
  // Straight at the light, unlike the softened direction used for shading.
  // Never so low that a shadow would come from beyond the weather.
  function aim([x,y]){
    const v=[(x-view[0])/view[2],Math.max(.12,(view[1]-y)/view[2]),1],l=Math.hypot(...v)
    return v.map(n=>n/l)
  }
  let map
  function patch({x,y,w,h,data}){
    g.activeTexture(g.TEXTURE4)
    g.bindTexture(g.TEXTURE_2D,map)
    g.texSubImage2D(g.TEXTURE_2D,0,x,y,w,h,g.RGBA,g.UNSIGNED_BYTE,data)
  }
  function attach(surface,roofs){
    const bind=unit=>{g.activeTexture(g.TEXTURE0+unit);return plain(g,g.createTexture())}
    bind(3)
    map=bind(4)
    g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,surface)
    bind(7)
    g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,roofs || surface)
    const size=[[256,64],[Math.ceil(canvas.width/8),Math.ceil(canvas.height/8)]]
    const [shadow,mirror]=size.map(([W,H],i)=>{
      g.activeTexture(g.TEXTURE5+i)
      return into(plain(g,g.createTexture(),W,H,g.RGBA8))
    })
    below={shadow,mirror,size,shade:compile(g,shadeShader),join:compile(g,paintShader,'CITY')}
  }
  function render({rows,climate:m,sun,moon,phase,sunTint,glowTint,beam=0,tones=7,light=null,flyers,air={rain:0,wet:1},slant=[0,0,0],time=0,detail=1},city,changed){
    const {samples,scale}=quality(detail),mW=Math.round(W*scale),mH=Math.round(H*scale)
    const moved=shifts(m)
    const shared=({at})=>{
      g.uniform1i(at.field,0)
      g.uniform1i(at.ribbon,2)
      g.uniform3f(at.view,...view)
      g.uniform2f(at.downwind,...m.dir)
      g.uniform3fv(at.shift,moved)
    }
    g.activeTexture(g.TEXTURE2)
    g.bindTexture(g.TEXTURE_2D,ribbon)
    g.texSubImage2D(g.TEXTURE_2D,0,0,0,CELLS,2,g.RGBA,g.FLOAT,m.rows)
    g.activeTexture(g.TEXTURE0)
    g.bindTexture(g.TEXTURE_3D,field)
    g.bindFramebuffer(g.FRAMEBUFFER,target)
    g.viewport(0,0,mW,mH)
    g.useProgram(march.program)
    shared(march)
    g.uniform2f(march.at.cell,w/mW,h/mH)
    g.uniform1f(march.at.rows,mH)
    g.uniform1f(march.at.samples,samples)
    // Hand the clouds from one light to the other through twilight. With no
    // moon up, what is left comes from the open sky.
    const s=direction(sun[0],sun[1]),n=direction(moon[0],moon[1]),day=phase[2]
    const dir=[-.1,.93,-.35].map((v,i)=>s[i]*day+(1-day)*(v+(n[i]-v)*moon[2]))
    const l=Math.hypot(...dir)
    g.uniform3f(march.at.light,...dir.map(v=>v/l))
    g.drawArrays(g.TRIANGLES,0,3)
    const part=o=>Float32Array.from({length:3*ROWS},(_,i)=>rows[9*Math.floor(i/3)+o+i%3])
    const colors=[0,3,6].map(part)
    const draw=(pass,output,W,H)=>{
      g.bindFramebuffer(g.FRAMEBUFFER,output)
      g.viewport(0,0,W,H)
      g.useProgram(pass.program)
      shared(pass)
      const {at}=pass
      g.uniform1i(at.clouds,1)
      g.uniform2f(at.used,mW,mH)
      g.uniform2f(at.scale,W/w,H/h)
      g.uniform2f(at.size,W,H)
      g.uniform2f(at.city,m.storm,m.haze)
      g.uniform4f(at.sun,...sun)
      g.uniform4f(at.moon,...moon)
      g.uniform4f(at.phase,...phase)
      g.uniform3f(at.sunTint,...sunTint)
      g.uniform3f(at.glowTint,...glowTint)
      g.uniform1f(at.tones,tones)
      const {plane=[0,0,0,0],meteor=[0,0,1,0,0],birds=[]}=effects.flyers && flyers || {}
      g.uniform4f(at.craft,...plane)
      g.uniform4f(at.meteor,...meteor.slice(0,4))
      g.uniform1f(at.flare,meteor[4])
      const xs=birds.map(b=>b[0]),ys=birds.map(b=>b[1])
      g.uniform4f(at.brood,...birds.length?[Math.min(...xs)-9,Math.min(...ys)-9,Math.max(...xs)+9,Math.max(...ys)+9]:[0,0,0,0])
      g.uniform4fv(at.birds,Float32Array.from({length:32},(_,i)=>birds[i>>2]?.[i&3]||0))
      g.uniform3fv(at.air,colors[0])
      g.uniform3fv(at.shade,colors[1])
      g.uniform3fv(at.bright,colors[2])
    }
    const flat=()=>{g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,clouds)}
    flat()
    if(!city){
      draw(paint,null,canvas.width,canvas.height)
      g.drawArrays(g.TRIANGLES,0,3)
      return
    }
    const [[sw,sh],[mw,mh]]=below.size
    draw(paint,below.mirror,mw,mh)
    g.drawArrays(g.TRIANGLES,0,3)
    // The sun hands over to the moon while neither casts a shadow.
    const {shade,join}=below
    g.bindFramebuffer(g.FRAMEBUFFER,below.shadow)
    g.viewport(0,0,sw,sh)
    g.useProgram(shade.program)
    shared(shade)
    g.uniform2f(shade.at.size,sw,sh)
    g.uniform1f(shade.at.width,w)
    g.uniform3f(shade.at.light,...aim(day>.5?sun:moon))
    g.drawArrays(g.TRIANGLES,0,3)
    draw(join,null,canvas.width,canvas.height)
    g.activeTexture(g.TEXTURE3)
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true)
    // Only what changed, once the whole city has been handed over.
    if(!changed || held!==city){
      g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,city)
      held=city
    }else for(const [x,y,w,h] of changed){
      if(w<=0 || h<=0)continue
      g.pixelStorei(g.UNPACK_SKIP_PIXELS,x)
      g.pixelStorei(g.UNPACK_SKIP_ROWS,y)
      g.texSubImage2D(g.TEXTURE_2D,0,x,y,w,h,g.RGBA,g.UNSIGNED_BYTE,city)
    }
    g.pixelStorei(g.UNPACK_SKIP_PIXELS,0)
    g.pixelStorei(g.UNPACK_SKIP_ROWS,0)
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
    const part_=name=>light?(light.from===name)*(1-light.amount)+(light.to===name)*light.amount:+!name
    g.uniform4f(join.at.hours,...['','dawn','day','dusk'].map(part_))
    // Fall starts over every ten minutes, well before its numbers grow coarse.
    g.uniform4f(join.at.damp,air.rain,air.wet,time%600,effects.drying?1:0)
    g.uniform3f(join.at.slant,...slant)
    // Wrapped here in full precision, like the clouds.
    const turn_=v=>v-Math.floor(v)
    g.uniform4f(join.at.mist,turn_(m.low[0]*400/760),turn_(m.low[0]*520*2.1/760),turn_(m.age*1.9),air.mist||0)
    for(const [i,name] of ['city_','surface','shadow','mirror','roofs'].entries())g.uniform1i(join.at[name],3+i)
    g.uniform3f(join.at.wanted,...['shadows','weather','reflections'].map(k=>effects[k]?1:0))
    g.uniform2f(join.at.beams,beam,moon[2]*phase[0]*Math.max(0,1-2*day))
    g.drawArrays(g.TRIANGLES,0,3)
  }
  return Object.assign(render,{
    attach,patch,info,
    // Waits for the GPU, for honest timing.
    sync(){g.bindFramebuffer(g.FRAMEBUFFER,null);g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(4))}
  })
}
