import {leafEvents} from './leaves.js'
import {signals} from './presence.js'
export const pack={
  name:'Lantern Trail',renderer:'lantern-trail',live:true,
  // One breeze through the whole forest. See engine/wind.js.
  wind:{seed:1,speed:2.2,center:836,focal:800},
  // The live light. Textures here are only loaded when the host can use them.
  sky:{textures:['map','loose','behind','water','dry'],effects:{sky:true,lanterns:true,shafts:true,mist:true,weather:true,wind:true,stream:true,owl:true,rain:true,drying:true,fireflies:true}},
  size:[1672,941],textures:['bare','shine','night','lamps','canopy'],
  cycle:true,anchors:signals,
  offline:signals.map(s=>+(s.kind==="lantern" ? s.index<5 || s.index===6 || s.index===8 : s.index<26)),
  // Center, pane dimensions and the state in the approved drawing. The
  // boards mirror the first and the fifth.
  lamps:[[1552,686,105,82,1],[674,461,19,17,1],[912,505,29,23,1],
    [368.5,416,13,13,1],[1245,550,39,31,1],[423,466,16,17,0],
    [324,427,10,12,1],[1025,538,30,23,0],[445,405,8,10,1],
    [744,488,20,19,0],[1475,554,49,39,0],[286,452,16,15,0]],
  // Where the boards mirror them, as [left, top, width, height]. Its texture
  // holds this part twice: the fifth lantern's light, then the first's.
  mirror:[1150,580,290,361],
  // Edges that drip after rain: left, right, height and how far it falls.
  ledges:[[1448,1656,650,200],[1424,1530,537,90],[1210,1280,533,76],[994,1058,525,92],[896,930,490,40],
    [236,258,318,190],[300,350,314,250],[372,390,279,320],[466,478,246,420],[520,760,168,430],
    [850,1180,150,420],[1330,1640,122,400],[470,660,548,60],[1540,1672,395,230]],
  events:[
    ...leafEvents,
    {kind:'raft',start:[25,70],duration:28,repeat:[70,190]},
    {kind:'deer',start:[150,420],duration:46,repeat:[540,1300]},
    {kind:'owl',start:[15,55],duration:3,repeat:[60,160]},
    {kind:'rain',start:[720,1500],duration:300,repeat:[1200,2600]},
    {kind:'butterfly',start:[95,260],duration:17,repeat:[320,520]}
  ]
}
