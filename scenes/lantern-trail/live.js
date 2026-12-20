// The live light of the forest, in one pass over the painting. Lanterns
// light the wood, bark and leaves near them. Shafts of sun and moon come
// through crowns that move in the wind, and catch in drifting mist.
import {buildNoise,compile,plain,rainfall} from '../../engine/sky.js'
import {noise} from '../../engine/wind.js'
import {lunarPhase} from '../../engine/moon.js'
import {COLUMNS,ROWS,createBreeze} from './breeze.js'
import {feet,reach} from './stream.js'
import {brightest} from './critters.js'
import {attention,owl} from './owl.js'
import {distance,shafts,transmission} from './beams.js'

const COUNT=12,BUGS=32
const shader=`#version 300 es
precision highp float;
precision highp int;
precision highp sampler3D;
uniform sampler2D bare,shine,lamps,map,crowns,moving,loose,behind,water,dry;
uniform sampler3D field;
uniform vec2 size;
uniform vec4 lamp[${COUNT}];     // x, y, half width, half height
uniform vec3 feel[${COUNT}];     // brightness, distance, reach
uniform vec4 shaft[2];           // slope, x, power
uniform vec3 tint[2];
uniform vec4 hour;               // day, noon, moonlight, dawn
uniform vec4 air;                // gloom, mist, wetness
uniform vec4 drift;              // where the mist has got to
uniform vec2 corner;             // of the mirrored part
uniform vec4 wanted;             // lanterns, shafts, mist, wind
uniform vec3 gust[${COLUMNS*ROWS.length}];          // lean, shake and bob, by place and distance
uniform vec4 turn,body;          // of the owl: yaw, nod, tilt, shake; breath, puff, lean
uniform vec2 eyes;
uniform vec4 damp;               // rain, how wet the walk is, seconds
uniform vec3 slant;
uniform vec4 bug[${BUGS}];            // place, brightness, size
uniform int bugs;
uniform vec4 stir;               // a bush being pushed through: place, reach, how hard
uniform vec4 run;                // stream clocks, and whether it runs
uniform vec4 flow;               // clocks that run from 0 to 1
out vec4 o;
${rainfall}
float through(int row,float x){
  float i=clamp(x,0.,1671.),f=floor(i);
  return mix(texelFetch(crowns,ivec2(int(f),row),0).r,texelFetch(crowns,ivec2(int(f)+1,row),0).r,i-f);
}
// The wind at a place, between the ones it was worked out for.
vec3 blows(float x,float metres){
  float u=clamp(x/1672.,0.,.9999)*${COLUMNS-1}.,f=fract(u);
  float v=metres<${ROWS[1]}.?clamp((metres-${ROWS[0]}.)/${ROWS[1]-ROWS[0]}.,0.,1.):1.+clamp((metres-${ROWS[1]}.)/${ROWS[2]-ROWS[1]}.,0.,.999),h=fract(v);
  int i=int(u)+${COLUMNS}*int(v),j=min(i+${COLUMNS},${COLUMNS*(ROWS.length-1)}+int(u));
  return mix(mix(gust[i],gust[i+1],f),mix(gust[j],gust[j+1],f),h);
}
// Where a spot on the owl was before it moved. Its outline barely changes
// when it turns its head, so the face slides round inside it.
vec2 perched(vec2 at){
  vec2 h=at-vec2(294.,157.);
  float r=length(h/vec2(33.,27.)),skull=1.-smoothstep(1.,1.5,r),dome=pow(max(0.,1.-r*r),.8);
  vec2 d=dome*vec2(turn.x*(turn.x<0.?8.2:10.),turn.y*6.);
  d+=skull*(turn.z*.23*vec2(-h.y,h.x)+vec2(turn.w*1.3,-.45*body.x-1.2*body.y));
  vec2 b=at-vec2(281.,197.);
  float chest=(1.-smoothstep(.7,1.3,length(b/vec2(46.,36.))))*(1.-smoothstep(210.,221.,at.y));
  d.x+=chest*(b.x/40.*(.8*body.x+3.4*body.y)+turn.w*1.1*sin(at.y*.35));
  d.y-=chest*(1.-skull)*(.35*body.x+.8*body.y);
  d.x+=body.z*clamp((220.-at.y)/70.,0.,1.)*(1.-smoothstep(1.,1.35,length((at-vec2(284.,180.))/vec2(52.,50.))));
  return at-d;
}
// One eye: nearly black, with a brown rim and a glint. Drawn to the same
// coarse grid as the rest of the bird.
vec3 eye(vec3 paint,vec2 p,vec2 c,float r,float slope,float open_){
  if(open_<.06)return paint;
  vec2 q=floor(p)+.5-c;
  q.y-=slope*q.x*(1.-open_);
  float tall=max(1.2,r*open_),edge=length(q/vec2(r,tall));
  if(edge>1.28)return paint;
  vec3 ring=vec3(.16,.09,.09),iris=vec3(.27,.14,.09),deep=vec3(.055,.03,.045);
  vec3 made=edge>1.?mix(ring,paint,.35):edge>.80?iris:deep;
  vec2 g=q-vec2(turn.x*1.2-r*.34,-r*.36);
  if(open_>.45 && abs(g.x)<1.05 && abs(g.y)<1.05)made=vec3(1.,.93,.86);
  if(open_>.7 && length(q-vec2(r*.36,r*.42))<.9)made=vec3(.42,.28,.24);
  return made;
}
// Water carried along for a while, then started over. Two of these half a
// turn apart hide each other's start.
vec3 slid(vec2 at,vec2 way,float phase,vec3 paint){
  vec2 p=at-way*(phase-.5);
  float wet=textureLod(water,(p-vec2(${reach[0]}.,${reach[1]}.))/vec2(${reach[2]-reach[0]}.,${reach[3]-reach[1]}.),0.).b;
  return mix(paint,textureLod(bare,p/vec2(1672.,941.),0.).rgb,wet);
}
void main(){
  vec2 at=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y)*1672./size.x,uv=vec2(at.x/1672.,at.y/(size.y*1672./size.x));
  vec3 paint=textureLod(bare,uv,0.).rgb;
  vec4 m=textureLod(map,uv,0.);
  if(stir.w>0.){
    vec2 e=(at-stir.xy)/stir.z;
    float k=stir.w*exp(-2.5*dot(e,e));
    if(k>.01){
      vec2 q=at/26.;
      vec2 d=vec2(textureLod(field,vec3(q,flow.y*5.),0.).r-textureLod(field,vec3(q+.5,flow.y*5.),0.).r,
        .6*(textureLod(field,vec3(q,flow.y*5.),0.).g-textureLod(field,vec3(q+.5,flow.y*5.),0.).g));
      paint=textureLod(bare,uv-5.*k*d/vec2(1672.,941.),0.).rgb;
    }
  }
  if(eyes.x>=0. && at.x>226. && at.x<346. && at.y>118. && at.y<224.){
    vec2 from=perched(at);
    paint=textureLod(bare,from/vec2(1672.,941.),0.).rgb;
    m=mix(m,textureLod(map,from/vec2(1672.,941.),0.),.9);
    paint=eye(paint,from,vec2(286.5,156.5),6.6,.28,eyes.x);
    paint=eye(paint,from,vec2(309.,159.5),5.8,-.2,eyes.y);
  }
  // Leaves move over what is behind them, and nothing else does.
  vec4 tie=textureLod(loose,uv,0.);
  if(tie.g>.004 && wanted.w>0.){
    vec3 wind=blows(at.x,tie.b*31.9);
    float give=tie.g*1.3;
    vec2 twig=textureLod(field,vec3(at/310.,flow.x),0.).rg-textureLod(field,vec3(at/310.+.5,flow.x),0.).rg;
    vec2 blade=textureLod(field,vec3(at/95.,flow.y),0.).gb-textureLod(field,vec3(at/95.+.5,flow.y),0.).gb;
    vec2 d=give*(vec2(wind.x*6.2,abs(wind.x)*.9+wind.z*2.3)+twig*vec2(6.,4.2)*wind.y+blade*vec2(2.3,2.)*wind.y);
    vec2 from=uv-d/vec2(1672.,941.);
    // Its blurred rim goes with it.
    vec2 rim=vec2(1.3/1672.,1.3/941.);
    float was=max(max(tie.r,textureLod(loose,uv+rim,0.).r),max(textureLod(loose,uv-rim,0.).r,max(textureLod(loose,uv+rim*vec2(1.,-1.),0.).r,textureLod(loose,uv+rim*vec2(-1.,1.),0.).r)));
    float went=was*smoothstep(0.,.8,length(d)),came=textureLod(loose,from,0.).r;
    paint=mix(paint,textureLod(behind,uv,0.).rgb,went);
    paint=mix(paint,textureLod(bare,from,0.).rgb,came);
    m=mix(m,textureLod(map,from,0.),came);
  }
  // The walk dries over an hour or so, and loses the sky in it.
  float walk=smoothstep(.6,.9,m.g);
  vec2 grid=(floor(at*1.4)+.5)/1.4;
  if(walk>0. && damp.y<1.){
    vec3 parched=textureLod(dry,(at-vec2(700.,536.))/vec2(800.,405.),0.).rgb;
    if(at.x>700. && at.x<1500.)paint=mix(paint,parched,walk*(1.-damp.y));
  }
  float plop=damp.x>.01?rings(grid,damp.z)*smoothstep(.3,.5,m.g):0.;
  float far=m.r,day=hour.x,night=1.-day;

  float wet=0.,foam=0.,glint=0.;
  if(run.w>0. && at.x>${reach[0]}. && at.x<${reach[2]}. && at.y>${reach[1]}. && at.y<${reach[3]}.){
    vec4 s=textureLod(water,(at-vec2(${reach[0]}.,${reach[1]}.))/vec2(${reach[2]-reach[0]}.,${reach[3]-reach[1]}.),0.);
    vec2 way=(s.rg*255.-128.)*.5;
    wet=s.b*(1.-smoothstep(.3,1.,textureLod(loose,uv,0.).r));
    float steep=smoothstep(18.,26.,way.y);
    float lip=smoothstep(13.,30.,way.y);
    wet*=1.-3.6*lip*(1.-lip);
    if(wet>.01){
      // Pools turn over every two seconds, falls three times as quickly.
      float a=mix(run.x,run.y,step(.5,steep)),b=fract(a+.5),span=mix(2.,.625,step(.5,steep));
      // Threads of a fall keep their own time, side by side.
      float own=steep>.5?.9*textureLod(field,vec3(at.x/70.,.3,.6),0.).g:.5*textureLod(field,vec3(at/260.,.3),0.).r;
      a=fract(a+own);b=fract(b+own);
      vec3 moved=mix(slid(at,way*span,a,paint),slid(at,way*span,b,paint),abs(2.*a-1.));
      paint=mix(paint,moved,wet);
      // Ripples ride on it, long across the pools and long down the falls.
      // Clocks are only ever multiplied by whole numbers, or they would skip.
      vec2 q=steep>.5?vec2(at.x/46.,at.y/420.):vec2(at.x/120.-way.x*.02*sin(6.2832*run.x),at.y/22.),down=vec2(0.,steep>.5?2.:1.)*run.z;
      float n=textureLod(field,vec3(q-down,run.z*2.),0.).g*.6+textureLod(field,vec3(q*2.7+.4-3.*down,run.z*3.),0.).b*.4;
      paint*=1.+wet*mix(.55,.8,steep)*(n-.46);
      glint=wet*smoothstep(.56,.76,n)*(1.-.4*steep);
    }
    for(int i=0;i<${feet.length};i++){
      vec3 f=vec3[](${feet.map(f=>`vec3(${f.map(v=>v.toFixed(1)).join(',')})`).join(',')})[i];
      vec2 e=(at-f.xy)/vec2(f.z,4.+f.z*.12);
      float n=textureLod(field,vec3(at/vec2(26.,15.)-vec2(0.,run.z*5.),run.z*7.+float(i)*.2),0.).g;
      foam+=exp(-2.*dot(e,e))*smoothstep(.42,.72,n);
    }
    foam=min(1.,foam);
  }

  // Daylight. The painting is the last hour of sun. Noon has less rose in it.
  float tone=dot(paint,vec3(.3,.5,.2));
  vec3 light=paint*mix(vec3(1.),vec3(.88,1.05,1.0),hour.y*.8);
  light=mix(light,vec3(.80,.90,.80)*tone*1.12,hour.y*.3*far);
  light=mix(light,mix(vec3(tone),vec3(.80,.86,.98),.12)*vec3(.94,1.,1.07),hour.w*.28);
  light=mix(light,tone*vec3(.86,.95,1.02),air.x*.42)*(1.-.30*air.x);
  vec3 dark=vec3(4.,8.,19.)/255.+(.22*paint.r+.48*paint.g+.3*paint.b)*vec3(.13,.19,.24)+paint.b*vec3(.105,.16,.36);
  dark*=1.-.22*air.x;
  dark+=vec3(.50,.65,.96)*.20*hour.z*far*exp(-2.2*dot((at-vec2(580.,326.))/vec2(440.,420.),(at-vec2(580.,326.))/vec2(440.,420.)));
  vec3 c=mix(dark,light,day);

  // Broken water and ripples catch whatever light there is.
  vec3 sheen=mix(vec3(.12,.18,.34)*(.5+1.3*hour.z),mix(vec3(.96,.84,.92),vec3(.88,.95,.97),hour.y),day)*(1.-.3*air.x);
  c+=(1.-c)*sheen*(.62*foam+.30*glint+.34*plop);

  // Mist lies between the trunks in long banks, and drifts.
  vec3 haze=mix(mix(vec3(.17,.25,.50)*(.62+.5*hour.z),mix(vec3(.93,.66,.64),vec3(.72,.84,.80),hour.y),day),vec3(.62,.68,.76)*mix(.30,1.,day),air.x*.6);
  vec2 q=vec2(at.x/900.,at.y/420.);
  float bank=textureLod(field,vec3(q.x+far*.37-drift.x,q.y+far*.21,drift.z),1.).r*.6
    +textureLod(field,vec3(q*2.3+vec2(.3-drift.y,far*.5),drift.z*2.),1.).g*.4;
  float lies=smoothstep(.22,.6,far)*smoothstep(60.,330.,at.y)*(1.-smoothstep(560.,760.,at.y));
  float puff=smoothstep(.36,.80,bank);
  c=mix(c,haze,puff*lies*air.y*wanted.z*.55);

  // Shafts, through three layers of crowns. A wide sun blurs them lower down.
  if(wanted.y>0. && at.y<724.)for(int i=0;i<2;i++){
    if(shaft[i].z<=.002)continue;
    float spread=1.+at.y/${distance}.,lean=at.y*(shaft[i].x-shaft[i].y/${distance}.),wide=3.+at.y*.027;
    float x=(at.x-lean)/spread;
    if(x-wide<0. || x+wide>1671.)continue;
    float open_=pow(max(0.,through(i,x+wide)-through(i,x-wide))/(2.*wide),.72);
    float fog=smoothstep(25.,145.,at.y)*smoothstep(670.,335.,at.y)*(.62+.85*puff);
    float ground=smoothstep(390.,490.,at.y)*smoothstep(724.,584.,at.y);
    float gain=shaft[i].z*(.42*fog+.34*ground)*open_*m.b;
    c+=(1.-c)*tint[i]*clamp(gain,0.,1.);
  }

  // Lanterns. Their light falls off with distance across the picture and
  // into it, and is colored by whatever it lands on.
  vec3 own=paint*vec3(1.05,1.,.86)+.02;
  float most=.14+.86*night,warm=0.;
  for(int i=0;i<${COUNT};i++){
    float on=feel[i].x;
    if(on<=0.)continue;
    vec2 d=at-lamp[i].xy;
    float reach=feel[i].z;
    if(abs(d.x)>reach*3. || abs(d.y)>reach*3.)continue;
    float deep=(far-feel[i].y)*5.;
    vec2 e=d/reach;
    // The roof keeps most of it from going up.
    float below=mix(.28,1.,smoothstep(-.75,.05,e.y));
    float r2=e.x*e.x+e.y*e.y*.85+deep*deep;
    float fall=exp(-2.3*sqrt(r2+.02))*below*smoothstep(3.,2.,max(abs(e.x),abs(e.y)));
    warm+=fall*on;
    c+=own*vec3(1.,.58,.22)*3.1*(1.-.5*far)*fall*on*most*wanted.x;
    // A little hangs in the air around it, more in mist.
    c+=(1.-c)*vec3(1.,.52,.12)*(.07+.11*air.y*far)*exp(-5.*(e.x*e.x+e.y*e.y))*on*most*wanted.x;
    vec2 box=abs(d)/lamp[i].zw;
    if(max(box.x,box.y)<1.){
      vec4 glass=textureLod(lamps,uv,0.);
      c=mix(c,glass.rgb*(1.+.10*(on-1.)),glass.a*min(1.,on));
    }
  }
  c+=vec3(1.,.55,.22)*warm*most*wanted.x*(1.4*glint+.7*foam+1.1*plop);
  // Each firefly lights the leaves around it, more where they are near.
  for(int i=0;i<bugs;i++){
    vec2 d=(at-bug[i].xy)/(30.*bug[i].w);
    if(abs(d.x)>2. || abs(d.y)>2.)continue;
    float near_=exp(-2.4*dot(d,d))*bug[i].z*(.22+.78*night);
    c+=(paint*1.15+.015)*vec3(.62,.95,.20)*near_*(1.-.6*far);
    c+=vec3(.6,.9,.3)*glint*near_;
  }
  // The mirrored light on the boards belongs to two of them.
  if(at.x>corner.x && at.y>corner.y){
    float tremble=1.+.22*(textureLod(field,vec3(at.x/210.,at.y/26.-flow.z,flow.w),0.).g-.45)*air.z;
    // Read pixel for pixel, as it was cut.
    ivec2 tile=ivec2(textureSize(shine,0).x/2,textureSize(shine,0).y),p=ivec2(gl_FragCoord.x,size.y-gl_FragCoord.y)-ivec2(floor(corner*vec2(size.x/1672.,size.y/941.)+.5));
    vec3 mirrored=vec3(0.);
    if(p.x>=0 && p.y>=0 && p.x<tile.x && p.y<tile.y)
      mirrored=texelFetch(shine,p,0).rgb*feel[4].x+texelFetch(shine,p+ivec2(tile.x,0),0).rgb*feel[0].x;
    // In poor light it is the lantern's color, not the sunset's.
    float dim=max(night,min(1.,1.3*air.x));
    mirrored=mix(mirrored,dot(mirrored,vec3(.45,.4,.15))*vec3(1.28,.74,.36),dim*.8);
    c+=mirrored*wanted.x*(1.-.18*night)*tremble*mix(.22,1.,damp.y)*(1.+1.5*plop);
  }
  if(damp.x>.01){
    // Trees hold most of it back. It falls freely in the clearing.
    float clear_=.30+.70*max(m.b,smoothstep(.45,.8,far));
    vec3 drops=vec3(
      streaks(grid,slant.x,damp.z*250.,vec2(4.,30.),vec2(.45,6.),.12+.34*damp.x,1.)*smoothstep(.2,.5,far),
      streaks(grid,slant.y,damp.z*400.,vec2(9.,52.),vec2(.45,12.),.08+.34*damp.x,3.)*smoothstep(.08,.25,far),
      streaks(grid,slant.z,damp.z*720.,vec2(26.,150.),vec2(.8,25.),.03+.2*damp.x,5.));
    float fine=dot(drops,vec3(.25,.29,.20))*clear_*smoothstep(0.,.12,damp.x);
    c=mix(c,mix(vec3(.50,.62,.92),vec3(.93,.95,1.),day),fine*(1.-.25*day));
    c+=vec3(.5,.30,.12)*fine*warm*most;
  }
  vec4 over=texelFetch(moving,ivec2(gl_FragCoord.x,size.y-gl_FragCoord.y),0);
  o=vec4(c*(1.-over.a)+over.rgb,1.);
}`

const smooth=n=>{const v=Math.min(1,Math.max(0,n));return v*v*(3-2*v)}
export async function createLive(canvas,pack,load,makeCanvas){
  const want=pack.sky.effects
  if(!want.sky)return null
  let g
  try{g=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,
    powerPreference:'high-performance',failIfMajorPerformanceCaveat:true})}catch{}
  if(!g)return null
  const debug=g.getExtension('WEBGL_debug_renderer_info')
  const info=String(g.getParameter(debug?debug.UNMASKED_RENDERER_WEBGL:g.RENDERER))
  if(/swiftshader|llvmpipe|softpipe|software|basic render/i.test(info))throw Error('No graphics chip: '+info)
  const art=await load([...pack.sky.textures,'bare','shine','lamps'])
  const field=buildNoise(g),pass=compile(g,shader),{at}=pass
  const names=['bare','shine','lamps','map','loose','behind','water','dry','crowns','moving']
  const units=Object.fromEntries(names.map((name,i)=>{
    g.activeTexture(g.TEXTURE0+i)
    const texture=plain(g,g.createTexture())
    if(art[name])g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,art[name])
    return [name,{i,texture}]
  }))
  g.activeTexture(g.TEXTURE0+names.length)
  g.bindTexture(g.TEXTURE_3D,field)
  g.activeTexture(g.TEXTURE0+units.crowns.i)
  for(const k of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,k,g.NEAREST)
  const sums=new Float32Array(2*1673),city=makeCanvas(canvas.width,canvas.height)
  let breeze,sway
  const turn=v=>v-Math.floor(v)
  return {
    art,info,city,buffer:makeCanvas(1,1),
    sync(){g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(4))},
    // Levels and the hour come with the moving layer, from render.js.
    present({climate,time,air,slant},patches,{levels,hour,utc,cover,wind,leaves,bugs,rustle}){
      breeze??=[26,17,11].map((distance,i)=>wind({distance,x:700+120*i}))
      sway??=createBreeze(wind)
      const day=smooth((hour-5)/2)*smooth((20-hour)/2),noon=smooth((hour-7.5)/2.5)*smooth((17.6-hour)/2.8)
      const dawn=smooth((hour-5)/1.2)*smooth((9-hour)/2),gloom=want.weather?Math.max(climate.storm,.8*cover,.7*air.rain):0
      const open=want.weather?(air.open??1)*(1-.9*cover):1
      // Crowns swing a few units with the wind, the lowest the most.
      const swing=breeze.map((feel,i)=>{const b=feel(time);return (5+2.5*i)*b.across*b.strength+1.6*noise(610+i,time/1.9)*b.strength})
      const beams=shafts(hour,utc,day,0),power=[]
      beams.forEach((source,n)=>{
        power[n]=source.power*open
        if(power[n]<=.002)return
        let sum=0
        for(let x=0;x<1672;x++)sums[n*1673+x+1]=sum+=transmission(source,x,swing)
      })
      g.viewport(0,0,canvas.width,canvas.height)
      g.useProgram(pass.program)
      g.activeTexture(g.TEXTURE0+units.crowns.i)
      g.texImage2D(g.TEXTURE_2D,0,g.R32F,1673,2,0,g.RED,g.FLOAT,sums)
      g.activeTexture(g.TEXTURE0+units.moving.i)
      g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true)
      g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,city)
      g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
      for(const name of names)g.uniform1i(at[name],units[name].i)
      g.uniform1i(at.field,names.length)
      g.uniform2f(at.size,canvas.width,canvas.height)
      g.uniform2f(at.corner,...pack.mirror.slice(0,2))
      g.uniform4fv(at.lamp,pack.lamps.flatMap(([x,y,w,h])=>[x,y,w,h]))
      g.uniform3fv(at.feel,pack.lamps.flatMap(([,,w],i)=>{
        // A flame is never quite steady.
        const flame=1+.035*noise(620+i,time/.9)+.03*noise(640+i,time/3.7)
        return [levels[i*8]*flame,Math.min(.7,5.2/w),Math.max(w,12)*2.1]
      }))
      g.uniform4fv(at.shaft,beams.flatMap((s,n)=>[s.slope,s.x,power[n],0]))
      g.uniform3fv(at.tint,beams.flatMap(s=>s.color.map(v=>v/255)))
      const moon=lunarPhase(utc).lit*(1-day)*(.35+.65*open)
      g.uniform4f(at.hour,day,noon,moon,dawn)
      g.uniform4f(at.air,gloom,Math.min(1,air.mist+.25),Math.max(.35,air.wet),0)
      // The same air carries the mist, and turns it over as it goes.
      g.uniform4f(at.drift,turn(utc/1000*.0021),turn(utc/1000*.0037),turn(utc/1000/310),0)
      g.uniform4f(at.wanted,+want.lanterns,+want.shafts,+want.mist,+want.wind)
      g.uniform3fv(at.gust,sway(time))
      const bird=owl(pack.wind.seed+900,time,{night:1-day,rain:air.rain,leaf:attention(leaves)})
      g.uniform4f(at.turn,...bird.turn)
      g.uniform4f(at.body,...bird.body)
      g.uniform2f(at.eyes,...want.owl?bird.eyes:[-1,-1])
      // Under trees nothing ever dries right out, least of all at dusk.
      g.uniform4f(at.damp,air.rain,want.drying?Math.max(air.wet,.74-.42*noon):1,time%600,0)
      g.uniform3f(at.slant,...slant)
      const near=want.fireflies?brightest(bugs,BUGS):[]
      g.uniform4f(at.stir,...rustle||[0,0,1,0])
      g.uniform1i(at.bugs,near.length)
      if(near.length)g.uniform4fv(at.bug,near.flat())
      g.uniform4f(at.run,turn(time/2),turn(time/.625),turn(time*.11),+want.stream)
      g.uniform4f(at.flow,turn(time*.061),turn(time*.17),turn(time*.035),turn(time*.021))
      g.drawArrays(g.TRIANGLES,0,3)
    }
  }
}
