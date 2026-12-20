import {night} from './palette.js'
// Positions in the approved 1672 x 941 drawing. One rectangle includes all
// panes of an apartment. The fifth number is the reach of reflected light.
export const pack = {
  name: 'Last Train',
  size: [1672, 941],
  reference: 'concepts/last-train.png',
  empty: 'concepts/last-train-quiet.png',
  anchors: [
    [217,230,284,342,117], [1301,728,1407,877,105], [762,527,800,582,21],
    [119,381,192,490,65], [1466,732,1563,885,92], [527,655,571,720,24],
    [337,541,411,652,94], [990,592,1033,641,18], [119,696,192,804,85],
    [717,655,760,718,20], [646,883,707,941,54], [438,401,485,494,12],
    [818,595,850,642,10], [217,848,279,941,91], [748,882,812,941,42],
    [621,476,646,520,10], [657,655,694,717,12], [1557,504,1579,534,8],
    [526,741,571,804,16], [894,575,915,605,6], [658,478,684,518,7],
    [818,528,849,579,8], [1115,798,1148,838,6], [1011,797,1031,836,7],
    [991,797,1010,835,6], [914,791,934,811,5], [927,655,950,677,4],
    [894,655,916,677,4], [1153,545,1171,570,4], [1177,545,1195,570,4],
    [1200,545,1219,570,4], [1245,545,1263,570,4]
  ],
  // Secondary receivers for each room. A sill, wet roof or brick catches
  // the same light without making a second occupant.
  reflections: [
    [0,257,339,331,448], [6,330,501,407,541], [13,218,741,425,936], [6,243,450,364,508],
    [1,1210,888,1456,941], [4,1456,886,1620,941],
    [17,1392,619,1535,639], [10,600,816,744,838],[21,819,655,849,675]
  ],
  // Shared breeze. Speed is how fast a gust crosses the city in metres per
  // second. Focal turns a distance in metres into drawing units per metre.
  wind: {seed:1,speed:3.5,center:836,focal:800},
  // The live sky. Textures here are only loaded when the host can draw it.
  // This scene stays at night with its moon where it was painted.
  sky: {
    textures:['cut','surface','roofs'],palette:{night},moon:[1356,140,1,17],
    // Each part can be turned off alone. With sky off the painting returns.
    effects:{sky:true,shadows:true,weather:true,reflections:true,rain:true,drying:true,mist:true,flyers:true},
    // Ledges that drip, as [left, right, height, fall].
    drips:[[1187,1229,692,90],[1296,1412,727,70],[1127,1139,862,38],[996,1006,831,60],[214,288,345,60],[118,192,494,40],[564,650,806,26]]
  },
  // Things that answer the wind. Standing plants bend up from their root,
  // hanging ones swing down from it, and masts only tremble. Root and height
  // are in drawing units, distance in metres. A stiffer one moves less.
  plants: [
    {shape:'planter',box:[1362,540,1448,598],root:[1412,591],height:43,distance:11,stiff:1,pace:1,phase:.4},
    {shape:'ivy',box:[1446,520,1578,598],root:[1512,580],height:52,distance:10,stiff:1.15,pace:.9,phase:2.1},
    {shape:'rooftop',box:[1197,806,1298,868],root:[1246,859],height:44,distance:8,stiff:1.5,pace:1.1,phase:4},
    {shape:'terrace',box:[561,740,656,798],root:[609,790],height:41,distance:18,stiff:1.1,pace:.95,phase:1.2},
    {shape:'vine',box:[1235,646,1364,832],root:[1262,650],height:170,distance:9,stiff:3.4,pace:.7,phase:3,hangs:true},
    {shape:'sill',box:[118,482,180,542],root:[148,486],height:50,distance:12,stiff:1.1,pace:.9,phase:5.2,hangs:true},
    {shape:'aerial',box:[408,82,550,168],root:[478,168],height:78,distance:14,stiff:6,pace:2.6,phase:.9,sky:true},
    {shape:'cat',box:[1282,552,1366,626],root:[1320,621],height:57,distance:10,cat:true},
    {shape:'mast',box:[0,16,84,86],root:[32,86],height:62,distance:15,stiff:5,pace:2.9,phase:2.6,sky:true}
  ],
  // Rooms where a screen is sometimes on, and the glass it shows through.
  screens:[
    [5,[[530,660.5,547,683],[550,660.5,566.5,683],[530,687,547,708],[550,687,566.5,708]]],
    [9,[[723,660.5,737,683],[740,660.5,754,683],[723,687,737,708],[740,687,754,708]]],
    [8,[[124,707,148,748],[153,707,180.5,748],[124,753,148,793],[153,753,180.5,776]]],
    [10,[[652,890.5,674.5,924],[679,890.5,701,924],[652,928.5,674.5,941],[679,928.5,701,941]]],
    [14,[[753.5,890.5,777,924],[782,890.5,804,924],[782,929,804,941]]]
  ],
  // The street behind the viaduct, as seen through two of its arches.
  street:{from:940,to:1215,y:872,arches:[[[1002,836],[1054,836],[1054,893],[1002,900]],
    [[1102,869],[1138,869],[1141,838],[1155,838],[1155,878],[1102,886]]]},
  motions: [
    // The lip is the last visible row of each plume. Wind, height and
    // apparent size are in drawing units, the density grid in UHD pixels.
    // Distance is metres from the viewer, judged from the windows beside
    // each vent. Far plumes are larger, so they climb and roll more slowly.
    {kind:'vapor',x:607.5,y:420,dx:59,h:89,period:7.6,seed:1.3,distance:45,pace:0.87,
      radius:2.55,step:4,opacity:.49,color:'178,183,244'},
    {kind:'vapor',x:669,y:791,dx:72,h:83,period:5.2,seed:7.6,distance:18,pace:1,
      radius:4.5,step:4,opacity:.55,color:'181,170,226'},
    {kind:'vapor',x:1445,y:571,dx:46,h:114,period:7.3,seed:12.6,distance:12,pace:1,
      radius:4,step:5,opacity:.39,color:'165,166,233'},
    {kind:'vapor',x:932.5,y:544,dx:41,h:56,period:7.4,seed:2.9,distance:60,pace:0.77,
      radius:2.2,step:3,opacity:.36,color:'171,176,234'},
    {kind:'vapor',x:1213.5,y:516,dx:53,h:76,period:9,seed:4.7,distance:80,pace:0.68,
      radius:1.85,step:3,opacity:.27,color:'165,161,222'},
    {kind:'beacon', x:1271,y:298,period:3.6},
    {kind:'glint', x:1332,y:907,span:84,period:4,anchor:1},
    {kind:'glint', x:1486,y:920,span:74,period:3,anchor:4},
    {kind:'glint', x:633,y:827,span:97,period:5,anchor:10},
    {kind:'glint', x:1144,y:919,span:52,period:5.5}
  ],
  events: [
    {kind:'aircraft',excludes:['passage','meteor','shower'],start:[90,220],repeat:[320,700],duration:53,
      from:[565,271],to:[1640,91]},
    {kind:'shower',excludes:['meteor'],start:[720,1500],repeat:[1200,2600],duration:300,wind:.145,
      layers:[{count:710,speed:297,length:7,alpha:.105},
        {count:290,speed:480,length:14,alpha:.16}],
      pools:[[1290,905,110,1],[1120,919,68],[613,821,118,10],[1399,625,90,17],[1495,914,69,4]]},
    {kind:'passage', start:[300,420], repeat:[300,420], duration:15,
      opening:8, gaps:[[0,0,9,79],[13,22,5,57],[21,0,366,79],[13,0,8,22]],
      from:-320, to:436, path:[[820,692],[822,683],[828,675],[943,673],[1080,670],[1101,673],
      [1108,681],[1108,718],[1103,726],[1094,732],[1032,732],[1023,726],
      [835,726],[823,721],[820,714]], edge:[[1176,658],[1182,671],[1185,674],[1185,690],[1186,692],[1186,737]], tail:[823,711], clip:[799,658,1186,737], light:[1101,708],
      // Lit windows as [left, width], the two lamps, and the open air around
      // the viaduct that the train's light can reach.
      windows:[[828,15],[846,27],[877,11],[922,15],[966,17],[987,24],[1015,18]],
      body:[821,673,1108,731],lamps:[[1078.5,707],[1103,706.5]],
      // The face of the cab, the parts of it lit by the headlights, and the
      // puddles below that mirror the windows as [left, top, width].
      rear:[1064,694,1110,722],dark:[[1068,699,1086,716],[1097,699,1108,716]],
      gleams:[[1078,912,58],[1136,904,44]],
      air:[[799,640],[1165,640],[1167,650],[1176,652],[1182,671],[1185,690],[1186,760],[799,760]]},
    {kind:'birds',excludes:['passage','aircraft','meteor'],start:[40,160],repeat:[170,460],duration:44},
    {kind:'meteor',start:[240,2400],repeat:[1800,5400],duration:1.7,
      from:[937,22],to:[701,140]},
    {kind:'blink',start:[9,26],repeat:[19,59],duration:0.44,at:[1302,579]},
    {kind:'shadow',start:[34,89],repeat:[65,155],duration:4.1,
      // Paths confined to visible glass, interrupted by the pane frames.
      panes:[{anchor:0,rects:[[222,287,246,329],[251,289,275,330]]},
             {anchor:1,rects:[[1318,802,1345,861],[1353,802,1401,863]]},
             {anchor:8,rects:[[125,754,147,792],[153,753,181,792]]}]}
  ]
}
