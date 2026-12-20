// Maple Street Live. The same street, windows and presence layout as Maple
// Street, with its people and traffic animated. Coordinates are in the
// approved 1672 x 941 drawing. Paths are offsets from each actor's painted
// position, so every actor starts the day exactly where the artist put it.
import {readFileSync,existsSync} from 'node:fs'
import {pack as maple} from '../maple-street/pack.js'

// Everything that uses the road shares one 20 minute timetable. Each vehicle
// leaves its painted spot once and comes back once, so the street is complete
// most of the time and nobody is ever in a car's way.
const traffic=1200

// Outline of a lamp post from its center line and [y, half width] pairs.
const post=(x,rows)=>[...rows.map(([y,r])=>[x-r,y]),...rows.toReversed().map(([y,r])=>[x+r,y])]

export const pack={
  ...maple,
  name:'Maple Street Live',renderer:'maple-street-live',
  textures:[...maple.textures,'sprites','spritesnight'],
  plates:{clean:'concepts/maple-live/clean.png',pose:'concepts/maple-live/pose.png',
    xray:'concepts/maple-live/xray.png',xclean:'concepts/maple-live/xclean.png',
    matteA:'concepts/maple-live/matte-a.png',matteB:'concepts/maple-live/matte-b.png',
    feet:'concepts/maple-live/feet.png'},
  atlas:'concepts/maple-live/atlas.png',
  traffic,
  cast:[
    // The traffic timetable. A trip starts `at` a second of the loop; the
    // actor then rests where the trip ended, or is out of sight if `away`.
    // `xray` sprites are completed from the plate with foreground roofs and
    // lamps removed, so a car can leave from behind a roof.
    {id:'bus',kind:'drive',box:[405,680,655,886],xray:true,idle:[-.91,.41],
      hull:[[430,772],[440,760],[545,690],[632,704],[642,778],[638,790],[505,868],[432,866],[430,800]],lights:[[446,832],[486,836]],
      trips:[{at:240,speed:30,away:true,path:[[0,0],[-60,38],[-420,266]]},
        {at:600,speed:30,path:[[930,-500],[700,-420],[470,-277],[370,-237],[270,-192],[170,-132],[90,-67],[0,0]]}]},
    {id:'wagon',kind:'drive',box:[462,470,645,575],xray:true,
      hull:[[465,495],[488,474],[530,476],[575,492],[598,505],[624,518],[630,540],[608,553],[580,560],[540,552],[492,546],[466,535]],lights:[[600,538],[618,529]],
      trips:[{at:470,speed:34,away:true,path:[[0,0],[246,40],[446,50],[640,90]]},
        {at:930,speed:34,path:[[-700,-170],[0,0]]}]},
    {id:'blue',kind:'drive',box:[48,304,214,394],
      hull:[[56.3,329.9],[72.3,326.3],[85.0,317.2],[97.7,315.8],[135.8,317.9],[144.1,320.1],[165.9,335.7],[193.8,346.3],[198.6,353.9],[198.9,366.2],[192.7,374.6],[163.0,380.0],[153.9,382.2],[143.4,375.7],[90.4,364.0],[82.4,366.9],[73.0,361.9],[67.9,356.8],[57.8,353.2],[55.6,343.0]],lights:[[174,363],[198,355]],
      trips:[{at:660,speed:34,away:true,path:[[0,0],[45,32],[420,132],[670,200],[870,222],[1050,262]]},
        {at:1010,speed:30,path:[[-320,-64],[-50,-6],[0,0]]}]},
    // Two women stand behind the hatchback, so it has a plate of its own.
    {id:'hatch',kind:'drive',box:[468,394,652,484],street:'feet',
      hull:[[490.7,442.2],[495.5,434.5],[499.4,429.1],[512.5,421.7],[531.0,417.3],[540.8,409.5],[553.9,405.6],[580.0,406.4],[600.0,412.5],[608.3,414.9],[619.6,425.2],[627.4,432.4],[628.3,443.9],[631.8,446.5],[631.8,451.3],[627.9,456.5],[617.0,463.5],[595.2,467.0],[588.7,469.2],[582.2,474.0],[573.5,472.2],[567.4,464.4],[522.3,457.9],[514.7,460.5],[506.0,457.9],[501.6,450.0],[492.5,447.0]],lights:[[496,437]],tails:[[599.6,448.7],[625.7,438.9]],
      trips:[{at:820,speed:34,away:true,path:[[0,0],[-42,38],[-520,-68],[-780,-128]]},
        {at:1130,speed:30,path:[[640,168],[440,128],[240,115],[60,38],[-20,18],[0,0]]}]},
    // The red sedan pulls out before the bus needs its side of the street and
    // comes back around the corner from behind the rooftops.
    {id:'red',kind:'drive',box:[1110,380,1275,476],
      hull:[[1133.0,442.0],[1137.9,429.2],[1154.8,422.3],[1169.8,404.9],[1193.6,393.2],[1203.2,393.2],[1227.3,399.6],[1243.9,410.1],[1259.3,409.2],[1261.6,411.8],[1262.7,418.8],[1264.8,420.5],[1264.8,426.3],[1252.6,433.3],[1251.1,439.1],[1243.9,443.8],[1229.4,442.0],[1201.8,452.5],[1196.6,460.6],[1188.7,463.2],[1178.6,458.3],[1137.3,451.9],[1133.0,446.7]],tails:[[1139.4,436.2],[1166.9,445.8]],
      trips:[{at:545,speed:30,away:true,path:[[0,0],[40,-18],[120,-66],[340,-186]]},
        {at:1100,speed:30,path:[[-590,372],[-508,306],[-420,208],[-382,166],[-299,118],[-213,98],[-130,80],[-60,42],[0,0]]}]},
    // The cyclist rides through four times a loop, first from the crosswalk.
    {id:'cyclist',kind:'drive',box:[743,443,808,534],
      trips:[0,400,760,1060].map(pass=>({pass,speed:42,away:true,
        path:[[-850,-158],[-588,-114],[-378,-71],[-218,-36],[0,0],[172,35],[400,86]]}))},
    // People who step into the road cross between cars.
    {id:'mail',kind:'drive',fill:[[677,536],[686,532],[693,534],[690,550],[679,553]],box:[640,505,702,594],face:1,stride:7,waist:560,
      trips:[{at:30,speed:13,path:[[0,0],[25,14],[100,62],[138,84]]},{at:130,speed:13,path:[[138,84],[100,62],[25,14],[0,0]]}]},
    {id:'backpack',kind:'drive',box:[901,434,946,505],face:1,stride:7,waist:477,
      trips:[{at:180,speed:13,away:true,path:[[0,0],[78,26],[148,49],[220,86]]},
        {at:330,speed:13,path:[[220,86],[148,49],[78,26],[0,0],[-72,-10],[-150,-24]]},
        {at:425,speed:13,path:[[-150,-24],[-72,-10],[0,0]]}]},
    // The sweeper works on the leaf pile and steps aside for the bus and sedan.
    {id:'sweeper',kind:'drive',box:[646,631,714,717],face:1,stride:7,every:45,hold:16,step:.7,
      trips:[{at:585,speed:12,path:[[0,0],[-78,-42]]},{at:645,speed:12,path:[[-78,-42],[0,0]]},
        {at:1088,speed:12,path:[[0,0],[-78,-42]]},{at:1112,speed:12,path:[[-78,-42],[0,0]]}]},
    // Strollers. Each walks to the end of the line, waits `rest` seconds,
    // turns and walks back. `face` is the way the artist drew them looking.
    // Below `waist` the second pose supplies the stride; bags stay put.
    {id:'dogwalker',kind:'walk',box:[134,240,203,321],face:1,speed:12,stride:6,waist:274,rest:[45,25],path:[[0,0],[30,-16],[75,-18],[145,-14]]},
    {id:'dogwalker2',kind:'walk',box:[343,330,416,398],face:1,speed:14,stride:7,waist:364,rest:[80,20],path:[[-450,-99],[0,0],[62,13]]},
    {id:'satchel',kind:'walk',box:[54,634,107,711],face:1,speed:13,stride:7,waist:684,rest:[70,30],path:[[-130,-36],[0,0],[52,-9],[107,-4],[170,6],[305,33]]},
    {id:'pink',kind:'walk',box:[115,630,154,697],face:-1,speed:11,stride:6,waist:663,rest:[95,35],path:[[-175,-34],[0,0],[52,7],[115,20],[190,36]]},
    {id:'briefcase',kind:'walk',box:[1447,494,1491,564],face:1,speed:13,stride:7,waist:528,rest:[40,90],path:[[0,0],[46,11],[82,23],[240,65]]},
    {id:'shopper',kind:'walk',box:[1610,533,1649,601],face:1,speed:12,stride:6,waist:573,rest:[35,75],path:[[-283,-89],[-233,-73],[-188,-56],[-78,-14],[-45,-10],[0,0],[90,26]]},
    {id:'gent',kind:'walk',box:[1103,784,1146,850],face:1,speed:11,stride:6,waist:829,rest:[60,40],path:[[0,0],[74,21]]},
    {id:'purple',kind:'walk',box:[458,130,494,186],face:-1,speed:11,stride:6,waist:166,rest:[30,50],path:[[-95,-33],[0,0],[25,8]]},
    // `fill` adds parts the silhouette plate missed.
    // The children dash after a ball that rolls between them.
    {id:'kid-blue',kind:'walk',fill:[[224.4,319.0],[228.0,317.4],[232.4,318.8],[230.4,322.4],[227.6,327.2],[224.8,327.8],[223.6,323.0]],box:[219,284,262,342],face:1,speed:15,stride:6,bob:1.6,rest:[2.6,3.4],path:[[0,0],[9,2]]},
    {id:'kid-red',kind:'walk',box:[259,279,296,334],face:1,speed:15,stride:6,bob:1.6,rest:[3.1,2.2],path:[[-5,-1],[0,0],[4,1]]},
    {id:'kid-yellow',kind:'walk',fill:[[318.2,273.6],[321.0,272.0],[328.0,272.2],[330.8,274.8],[330.6,279.2],[327.6,282.8],[323.0,284.8],[320.0,281.4],[317.6,277.2]],box:[314,268,349,325],face:-1,speed:14,stride:6,bob:1.6,rest:[2.4,3.8],path:[[0,0],[7,2]]},
    {id:'ball',kind:'walk',hull:[[312.2,322.4],[311.2,325.9],[308.6,328.5],[305.0,329.4],[301.4,328.5],[298.8,325.9],[297.8,322.4],[298.8,318.9],[301.4,316.3],[305.0,315.4],[308.6,316.3],[311.2,318.9]],box:[296,315,315,336],face:1,speed:20,rest:[2.3,1.7],path:[[0,0],[11,-4]]},
    // Bystanders who never move but stand in front of passing traffic.
    {id:'couple',kind:'still',box:[885,532,958,602],foot:640},
    {id:'stroller',kind:'still',box:[925,575,1000,652],foot:652},
    // People in place. Every `every` seconds (varied by a third either way)
    // the second pose shows for `hold` seconds. With `step` the two poses
    // alternate during the hold: strumming, sweeping, a roller on a wall.
    {id:'reader',kind:'pose',box:[100,180,161,248],every:60,hold:1.4},
    {id:'bench',kind:'pose',box:[190,154,250,209],every:80,hold:6},
    {id:'busker',kind:'pose',box:[338,194,425,277],every:70,hold:24,step:.5},
    {id:'cart',kind:'pose',loose:true,box:[1028,355,1118,488],every:7,hold:3.5,blend:1.2},
    {id:'cleaner',kind:'pose',box:[1405,688,1450,770],every:35,hold:8,step:.6},
    {id:'pigeons',kind:'pose',loose:true,box:[120,741,222,800],every:5,hold:.6},
    {id:'painter',kind:'pose',loose:true,box:[140,824,205,900],every:30,hold:10,step:.8},
    // Groups are split into individuals so one person moves at a time.
    {id:'terrace-left',kind:'pose',loose:true,box:[762,74,796,104],every:37,hold:5},
    {id:'terrace-right',kind:'pose',loose:true,box:[800,64,826,100],every:52,hold:4},
    {id:'balcony-man',kind:'pose',loose:true,box:[1157,582,1190,618],every:34,hold:5},
    {id:'balcony-woman',kind:'pose',loose:true,box:[1190,590,1214,622],every:47,hold:6},
    {id:'stop-paper',kind:'pose',loose:true,box:[310,792,345,852],every:56,hold:7},
    {id:'stop-pair',kind:'pose',loose:true,box:[362,772,402,842],every:41,hold:6},
    {id:'diner-dark',kind:'pose',loose:true,box:[872,764,902,806],every:44,hold:5},
    {id:'diner-pink',kind:'pose',loose:true,box:[908,766,936,808],every:33,hold:4},
    {id:'diner-purple',kind:'pose',loose:true,box:[946,792,978,836],every:39,hold:4},
    {id:'diner-white',kind:'pose',loose:true,box:[978,794,1008,838],every:58,hold:6},
    {id:'waiter',kind:'pose',loose:true,box:[1006,774,1054,840],every:48,hold:9},
    {id:'florist',kind:'pose',loose:true,box:[1343,814,1380,862],every:36,hold:6},
    {id:'browser',kind:'pose',loose:true,box:[1352,424,1384,500],every:62,hold:8},
    {id:'raker',kind:'pose',box:[1106,846,1172,930],every:40,hold:12,step:.7}
  ],
  // Procedural touches drawn over the street.
  fx:{
    // Leaves fall from these canopies: [x0, y0, x1, y1, drop].
    leaves:{count:10,trees:[[20,20,320,140,90],[470,250,545,320,70],[1215,205,1290,280,70],
      [1490,380,1580,440,80],[850,575,915,615,60],[1080,560,1150,600,60]]},
    // Top jet, upper bowl rim and basin as ellipses [cx, cy, rx, ry].
    fountain:{jet:[280,202],bowl:[280,224,22,6],basin:[280,249,44,12]},
    // Chimney pots that smoke.
    smoke:[[636,757],[664,812],[128,388]]
  },
  // Buildings that hide a passing actor. `solid` is always in front. Inside
  // `edge`, only pixels that do not read as the street behind are kept, so a
  // roofline with chimneys and treetops is followed exactly.
  occluders:[
    {id:'rowhouses',over:['wagon','blue','hatch','cyclist'],road:[[180,395,240,425],[420,440,470,470],[0,330,100,345]],
      solid:[[0,418],[470,498],[512,492],[512,600],[0,600]],
      edge:[[0,362],[470,440],[520,462],[520,600],[0,600]]},
    {id:'stone',over:['wagon','blue','hatch','cyclist','bus','backpack'],road:[[930,560,990,600],[1100,470,1150,490]],
      solid:[[1004,560],[1070,540],[1350,560],[1350,770],[1004,770]],
      edge:[[985,535],[1050,505],[1360,520],[1360,780],[985,780]]},
    {id:'lamp-west',over:['wagon','blue','hatch','cyclist'],solid:post(630.2,[[482,1.5],[485,2],[487,4],[492,10.5],[494,10],[495,8],[509,5.5],[511,3.5],[519,3.2],[526,2.5],[574,2.5],[577,4],[583,6],[585,4]])},
    {id:'lamp-island',over:['bus','red','wagon','blue','hatch','cyclist','mail'],solid:post(843.3,[[552,1.5],[558,3],[560,5],[564,11],[566,10.5],[567,9],[582,7.5],[585,4],[590,3.6],[602,3],[630,3.2],[644,4],[650,5.5],[652,3.8],[668,6.5],[674,9],[683,9],[685,6]])},
    {id:'lamp-books',over:['bus','red'],solid:post(1268.3,[[334,1.5],[340,3],[342,5],[347,10.5],[349,9],[364,5],[370,3.5],[382,3.2],[384,2.6],[446,2.6],[449,4],[457,6.5],[460,4.5],[480,6],[486,8],[493,9],[495,5]])},
    {id:'lamp-park',over:['purple'],solid:post(435.5,[[130.5,1.5],[134,4],[141,10.3],[143,8.5],[157,5.5],[160,3],[245,2.6]])},
    {id:'planter',over:['dogwalker'],solid:[[204,290],[209,282],[222,282],[229,291],[226,311],[207,311]]},
    {id:'tree-pit',over:['satchel','pink'],solid:[[183,600],[191,600],[191,686],[204,690],[204,711],[168,711],[168,690],[183,686]]},
    ...[['b1',51,277,319],['b2',181,322,346],['b3',249,337,366],['b4',318,351,380]].map(([id,x,y0,y1])=>
      ({id,over:['dogwalker2'],solid:[[x-4.5,y0],[x+4.5,y0],[x+4.5,y1],[x-4.5,y1]]})),
    ...[['b5',1439,527,552],['b6',1584,557,585],['b7',1658,574,604]].map(([id,x,y0,y1])=>
      ({id,over:['briefcase','shopper'],solid:[[x-4.5,y0],[x+4.5,y0],[x+4.5,y1],[x-4.5,y1]]})),
    {id:'bookshop',over:['bus','red'],solid:[[1303,268],[1303,362],[1286,364],[1286,505],[1672,600],[1672,190],[1303,190]]},
    {id:'roofs',over:['bus','red'],
      solid:[[494,941],[494,884],[580,789],[619,801],[619,775],[628,774],[628,757],[645,757],[645,774],[657,776],[657,772],[685,759],
        [708,768],[708,744],[717,743],[717,734],[736,734],[736,743],[744,746],[744,776],[783,794],[780,860],[780,941]]},
    {id:'tree-corner',over:['bus','red'],road:[[385,880,430,897]],solid:[[458,922],[482,922],[482,941],[458,941]],
      edge:[[416,941],[422,914],[455,896],[490,898],[520,922],[520,941]]},
    {id:'tree-cafe',over:['bus','red'],road:[[690,640,745,690]],solid:[[780,745],[800,745],[800,775],[780,775]],
      edge:[[738,716],[838,708],[840,800],[740,800]]}
  ]
}
// Frame rectangles are written by tools/maple-live-cast.py next to the atlas.
const atlas=new URL('./atlas.json',import.meta.url)
pack.frames=existsSync(atlas)?JSON.parse(readFileSync(atlas,'utf8')):null
