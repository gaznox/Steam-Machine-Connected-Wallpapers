// The live light of the forest, in one pass over the painting. Lanterns
// light the wood, bark and leaves near them. Shafts of sun and moon come
// through crowns that move in the wind, and catch in drifting mist.
import {buildNoise,compile,plain} from '../../engine/sky.js'
import {noise} from '../../engine/wind.js'
import {lunarPhase} from '../../engine/moon.js'
import {distance,shafts,transmission} from './beams.js'

const COUNT=12
const shader=`#version 300 es
precision highp float;
precision highp int;
precision highp sampler3D;
uniform sampler2D bare,shine,lamps,map,crowns,moving;
uniform sampler3D field;
uniform vec2 size;
uniform vec4 lamp[${COUNT}];     // x, y, half width, half height
uniform vec3 feel[${COUNT}];     // brightness, distance, reach
uniform vec4 shaft[2];           // slope, x, power
uniform vec3 tint[2];
uniform vec4 hour;               // day, noon, moonlight, dawn
uniform vec4 air;                // gloom, mist, wetness, seconds
uniform vec4 drift;              // where the mist has got to
uniform vec2 corner;             // of the mirrored part
uniform vec4 wanted;             // lanterns, shafts, mist, weather
out vec4 o;
float through(int row,float x){
  float i=clamp(x,0.,1671.),f=floor(i);
  return mix(texelFetch(crowns,ivec2(int(f),row),0).r,texelFetch(crowns,ivec2(int(f)+1,row),0).r,i-f);
}
void main(){
  vec2 at=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y)*1672./size.x,uv=vec2(at.x/1672.,at.y/(size.y*1672./size.x));
  vec3 paint=textureLod(bare,uv,0.).rgb;
  vec4 m=textureLod(map,uv,0.);
  float far=m.r,day=hour.x,night=1.-day;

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
  float most=.14+.86*night;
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
    c+=own*vec3(1.,.58,.22)*3.1*(1.-.5*far)*fall*on*most*wanted.x;
    // A little hangs in the air around it, more in mist.
    c+=(1.-c)*vec3(1.,.52,.12)*(.07+.11*air.y*far)*exp(-5.*(e.x*e.x+e.y*e.y))*on*most*wanted.x;
    vec2 box=abs(d)/lamp[i].zw;
    if(max(box.x,box.y)<1.){
      vec4 glass=textureLod(lamps,uv,0.);
      c=mix(c,glass.rgb*(1.+.10*(on-1.)),glass.a*min(1.,on));
    }
  }
  // The mirrored light on the boards belongs to two of them.
  if(at.x>corner.x && at.y>corner.y){
    float tremble=1.+.22*(textureLod(field,vec3(at.x/210.,at.y/26.-air.w*.035,air.w*.021),0.).g-.45)*air.z;
    // Read pixel for pixel, as it was cut.
    ivec2 tile=ivec2(textureSize(shine,0).x/2,textureSize(shine,0).y),p=ivec2(gl_FragCoord.x,size.y-gl_FragCoord.y)-ivec2(floor(corner*vec2(size.x/1672.,size.y/941.)+.5));
    vec3 mirrored=vec3(0.);
    if(p.x>=0 && p.y>=0 && p.x<tile.x && p.y<tile.y)
      mirrored=texelFetch(shine,p,0).rgb*feel[4].x+texelFetch(shine,p+ivec2(tile.x,0),0).rgb*feel[0].x;
    c+=mirrored*mix(vec3(1.06,.70,.42),vec3(1.),day)*wanted.x*(1.-.18*night)*tremble;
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
  const names=['bare','shine','lamps','map','crowns','moving']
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
  let breeze
  return {
    art,info,city,buffer:makeCanvas(1,1),
    sync(){g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(4))},
    // Levels and the hour come with the moving layer, from render.js.
    present({climate,time,air},patches,{levels,hour,utc,cover,wind}){
      breeze??=[26,17,11].map((distance,i)=>wind({distance,x:700+120*i}))
      const day=smooth((hour-5)/2)*smooth((20-hour)/2),noon=smooth((hour-7.5)/2.5)*smooth((17.6-hour)/2.8)
      const dawn=smooth((hour-5)/1.2)*smooth((9-hour)/2),gloom=want.weather?Math.max(climate.storm,.8*cover):0
      const open=want.weather?(air.open??1)*(1-.9*cover):1
      // Crowns swing a few units with the wind, the lowest the most.
      const sway=breeze.map((feel,i)=>{const b=feel(time);return (5+2.5*i)*b.across*b.strength+1.6*noise(610+i,time/1.9)*b.strength})
      const beams=shafts(hour,utc,day,0),power=[]
      beams.forEach((source,n)=>{
        power[n]=source.power*open
        if(power[n]<=.002)return
        let sum=0
        for(let x=0;x<1672;x++)sums[n*1673+x+1]=sum+=transmission(source,x,sway)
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
      const moon=lunarPhase(utc).lit*(1-day)*(.35+.65*open),turn=v=>v-Math.floor(v)
      g.uniform4f(at.hour,day,noon,moon,dawn)
      g.uniform4f(at.air,gloom,Math.min(1,air.mist+.25),Math.max(.35,air.wet),time%3600)
      // The same air carries the mist, and turns it over as it goes.
      g.uniform4f(at.drift,turn(utc/1000*.0021),turn(utc/1000*.0037),turn(utc/1000/310),0)
      g.uniform4f(at.wanted,+want.lanterns,+want.shafts,+want.mist,0)
      g.drawArrays(g.TRIANGLES,0,3)
    }
  }
}
