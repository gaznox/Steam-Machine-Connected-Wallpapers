// Times whole 4K frames on this computer's graphics chip, in milliseconds.
// Each line gives the median and the slowest twentieth.
import {openStage} from './live-stage.js'
const cases={calm:{sky:'broken'},rain:{sky:'storm',air:{rain:1,wet:1,drip:1,murk:.8}},
  train:{sky:'broken',events:[['passage',.5,.0055]]}}
for(const cycle of [false,true]){
  const stage=await openStage({cycle,width:960})
  try{
    if(!cycle)console.log(stage.info)
    for(const [name,q] of Object.entries(cases)){
      const [cpu,all]=await stage.speed({hour:cycle?13:22,...q})
      console.log(stage.pack.name.padEnd(17),name.padEnd(6),'script',cpu.join(' / '),'  whole frame',all.join(' / '))
    }
  }finally{await stage.close()}
}
