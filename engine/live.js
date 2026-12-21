// The live view. The city is drawn as before, on its own transparent canvas.
// Then one pass on the GPU puts the sky behind it and lights it to match.
import {createSky} from './sky.js'

// The city and everything drawn into it are drawn by the processor. On the
// Steam Machine's AMD chip, Chromium's GPU drawing of these canvases leaves
// stray part-transparent lines across the city. Only the parts that changed
// are then handed to the GPU, which keeps the cost to about 4 ms a 4K frame.
export function soft(makeCanvas){
  return (w,h)=>{
    const canvas=makeCanvas(w,h),get=canvas.getContext.bind(canvas)
    canvas.getContext=(kind,options)=>get(kind,kind==='2d'?{...options,willReadFrequently:true}:options)
    return canvas
  }
}

// Resolves to null when the host cannot do this. Throws if it fails part way,
// and then the canvas cannot be used for the painted scene.
export async function createLive(canvas,pack,load,makeCanvas){
  if(!pack.sky?.effects.sky)return null
  const sky=createSky(canvas,pack.size,pack.sky)
  if(!sky)return null
  const art=await load(pack.sky.textures)
  // Pages opened from disk may not hand pictures to the GPU. Find out now.
  sky.attach(art.surface,art.roofs)
  const make=soft(makeCanvas)
  return {
    art,info:sky.info,sync:sky.sync,make,
    city:make(canvas.width,canvas.height),
    buffer:make(canvas.width,canvas.height),
    // Changed says which parts of the city are new since the last frame:
    // a list of [x, y, width, height] in pixels, or nothing for all of it.
    present(state,patches=[],flyers,detail=1,changed){
      for(const patch of patches)sky.patch(patch)
      sky({...state,flyers,detail},this.city,changed)
    }
  }
}
