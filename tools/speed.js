// Times whole 4K frames on this computer's graphics chip, in milliseconds.
// Each line gives the median and the slowest twentieth.
import {openStage} from './live-stage.js'
const cases={calm:{sky:'broken'},rain:{sky:'storm',air:{rain:1,wet:1,drip:1,murk:.8}},
  train:{sky:'broken',events:[['passage',.5,.0055]]}}
for(const scene of ['night','cycle','trail']){
  const stage=await openStage({[scene]:true,width:960})
  try{
    if(scene==='night')console.log(stage.info)
    for(const [name,q] of Object.entries(cases)){
      if(scene==='trail' && name==='train')continue
      const [cpu,all]=await stage.speed({hour:scene==='cycle'?13:22,...q})
      console.log(stage.pack.name.padEnd(17),name.padEnd(6),'script',cpu.join(' / '),'  whole frame',all.join(' / '))
    }
  }finally{await stage.close()}
}
