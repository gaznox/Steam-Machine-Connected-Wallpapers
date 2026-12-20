// Puts any moments of the live scene side by side in one picture.
//   node tools/look.js OUT.png COLUMNS WIDTH '[["cycle",{"hour":18.2,"sky":"broken"}],["night",{"crop":[760,600,430]}]]'
// Everything window.paint and window.photo take in live-stage.js works here:
// time, utc, hour, levels, sky, seed, events, air, detail, crop and label.
import {writeFile} from 'node:fs/promises'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {openStage} from './live-stage.js'

const [out,columns,wide,list]=process.argv.slice(2),shots=JSON.parse(list),width=+wide,height=Math.round(width*9/16)
const sheet=createCanvas(width*columns,height*Math.ceil(shots.length/columns)),c=sheet.getContext('2d')
for(const scene of new Set(shots.map(s=>s[0]))){
  const stage=await openStage({cycle:scene==='cycle',width})
  try{
    for(const [i,[name,q]] of shots.entries()){
      if(name!==scene)continue
      c.drawImage(await loadImage(await stage.shoot(q)),i%columns*width,Math.floor(i/columns)*height)
    }
  }finally{await stage.close()}
}
await writeFile(out,await sheet.encode('png'))
