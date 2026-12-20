// Finds whatever catches the eye in a film. Splits it into blocks and lists
// where and when one changes far more than it usually does.
//   node tools/motion.js review/ten-minutes.mp4
import {spawn} from 'node:child_process'
const W=192,H=108,B=12,X=W/B,Y=H/B
const ffmpeg=spawn('ffmpeg',['-loglevel','error','-i',process.argv[2],'-vf',`scale=${W}:${H}:flags=area`,
  '-f','rawvideo','-pix_fmt','gray','-'],{stdio:['ignore','pipe','inherit']})
let rest=Buffer.alloc(0),prior,count=0
const peaks=[],sum=new Float64Array(X*Y)
for await(const bytes of ffmpeg.stdout){
  rest=Buffer.concat([rest,bytes])
  while(rest.length>=W*H){
    const frame=rest.subarray(0,W*H)
    if(prior){
      const part=new Float32Array(X*Y)
      for(let i=0;i<W*H;i++)part[Math.floor(Math.floor(i/W)/B)*X+Math.floor(i%W/B)]+=Math.abs(frame[i]-prior[i])/B/B
      const half=Math.floor(count/15)
      const peak=peaks[half]??=new Float32Array(X*Y)
      part.forEach((v,k)=>{sum[k]+=v;peak[k]=Math.max(peak[k],v)})
      count++
    }
    prior=Buffer.from(frame)
    rest=rest.subarray(W*H)
  }
}
console.log(count+1,'frames. Average change per block, top to bottom:')
for(let y=0;y<Y;y++)console.log(Array.from(sum.subarray(y*X,y*X+X),v=>(v/count).toFixed(2)).join(' '))
const found=[]
for(let k=0;k<X*Y;k++){
  const usual=peaks.map(p=>p[k]).sort((a,b)=>a-b)[peaks.length>>1]
  peaks.forEach((p,i)=>{if(p[k]>3*usual+.5)found.push({k,at:i/2,v:p[k]})})
}
// One line for each thing that happened, at its strongest.
const events=[]
for(const f of found.sort((a,b)=>a.at-b.at)){
  const same=events.find(e=>f.at-e.last<=1 && Math.abs(e.k%X-f.k%X)<=2 && Math.abs(Math.floor(e.k/X)-Math.floor(f.k/X))<=2)
  if(!same)events.push({...f,first:f.at,last:f.at})
  else{same.last=f.at;if(f.v>same.v)Object.assign(same,{k:f.k,v:f.v})}
}
console.log('\nSudden changes, strongest first. Places are in 1672 × 941 drawing units:')
for(const e of events.sort((a,b)=>b.v-a.v).slice(0,25))
  console.log(`${e.first.toFixed(1).padStart(7)}–${e.last.toFixed(1)} s   x ${Math.round((e.k%X+.5)*1672/X)}, y ${Math.round((Math.floor(e.k/X)+.5)*941/Y)}   ${e.v.toFixed(1)}`)
