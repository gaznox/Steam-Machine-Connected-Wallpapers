import {leafEvents} from './leaves.js'
import {signals} from './presence.js'
export const pack={
  name:'Lantern Trail',renderer:'lantern-trail',size:[1672,941],textures:['trail','night','lamps','canopy'],
  cycle:true,anchors:signals,
  offline:signals.map(s=>+(s.kind==="lantern" ? s.index<5 || s.index===6 || s.index===8 : s.index<26)),
  // Center, pane dimensions and the state in the approved drawing.
  lamps:[[1552,686,105,82,1],[674,461,19,17,1],[912,505,29,23,1],
    [368.5,416,13,13,1],[1245,550,39,31,1],[423,466,16,17,0],
    [324,427,10,12,1],[1025,538,30,23,0],[445,405,8,10,1],
    [744,488,20,19,0],[1475,554,49,39,0],[286,452,16,15,0]],
  events:[
    ...leafEvents,
    {kind:'owl',start:[15,55],duration:3,repeat:[60,160]},
    {kind:'rain',start:[720,1500],duration:300,repeat:[1200,2600]},
    {kind:'butterfly',start:[95,260],duration:17,repeat:[320,520]}
  ]
}
