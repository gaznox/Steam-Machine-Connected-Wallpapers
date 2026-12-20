// The live view. The city is drawn as before, on its own transparent canvas.
// Then one pass on the GPU puts the sky behind it and lights it to match.
import {createSky} from './sky.js'

// Resolves to null when the host cannot do this. Throws if it fails part way,
// and then the canvas cannot be used for the painted scene.
export async function createLive(canvas,pack,load,makeCanvas){
  if(!pack.sky?.effects.sky)return null
  const sky=createSky(canvas,pack.size,pack.sky)
  if(!sky)return null
  const art=await load(pack.sky.textures)
  // Pages opened from disk may not hand pictures to the GPU. Find out now.
  sky.attach(art.surface,art.roofs)
  return {
    art,info:sky.info,sync:sky.sync,
    city:makeCanvas(canvas.width,canvas.height),
    buffer:makeCanvas(canvas.width,canvas.height),
    present(state,patches=[],flyers,detail=1){
      for(const patch of patches)sky.patch(patch)
      sky({...state,flyers,detail},this.city)
    }
  }
}
