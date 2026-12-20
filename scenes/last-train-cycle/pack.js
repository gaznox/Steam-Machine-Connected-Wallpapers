import {pack as city} from '../last-train/pack.js'
import {skies} from './palette.js'

// Local civil hours. Only the lunar phase uses absolute time.
export const pack={
  ...city,name:'Last Train Cycle',
  sky:{...city.sky,textures:['surface','roofs','cut','dawncut','daycut','duskcut'],palette:{...city.sky.palette,skies}},
  cycle:{
    stops:[[5,''],[6.65,'dawn'],[9.5,'day'],[15.5,'day'],[18.35,'dusk'],[20,'']],
    sunrise:6.5, sunset:18.5, east:808, west:1430, horizon:415, height:640,
    moon:{east:812,west:1468,horizon:453,height:320,radius:17,southern:false},
    steam:{dawn:[255,217,195],day:[241,249,255],dusk:[255,192,158]}
  }
}
