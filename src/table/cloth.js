// Static light outside the playing area. Keep the centre free of glints
// that could be mistaken for action prompts or matching discards.
function tableLight(moon,silk){
 const source=moon?'#b5eeff':silk?'#ffbe68':'#ffe096'
 const beam=moon?'#93cbff':silk?'#ff9845':'#dfea88'
 const pool='<radialGradient id="rimLight">'+
  '<stop stop-color="'+source+'" stop-opacity=".86"/><stop offset=".24" stop-color="'+beam+'" stop-opacity=".32"/>'+
  '<stop offset="1" stop-color="'+beam+'" stop-opacity="0"/></radialGradient>'
 const glints=moon?[[70,110,14],[203,171,8],[47,415,6],[1376,382,8],[1477,141,6],[1552,446,13],[1590,468,5]]:
  silk?[[95,156,11],[146,189,6],[261,74,8],[1480,554,11],[1506,485,6]]:[]
 const scatter=glints.map(([x,y,r])=>group('translate('+x+' '+y+')',
  disk(0,0,r,'url(#rimLight)')+disk(0,0,r*.121,source),'opacity=".82"')).join('')
 const halo=(x,y,w,h,amount)=>group('translate('+x+' '+y+') scale('+w+' '+h+')',disk(0,0,1,'url(#rimLight)'),'opacity="'+amount+'"')
 if(moon)return pool+halo(105,144,295,208,.21)+halo(1520,369,225,324,.16)+scatter
 if(silk)return pool+halo(73,164,314,219,.19)+halo(1490,561,366,257,.15)+scatter
 // Sun filtered by bamboo above the left rim. The overlapping silhouettes
 // lie in the same plane as the original woven illustration.
 const leaves=[[110,31,21,1],[152,45,46,.9],[186,60,4,1.17],[234,67,32,.89],[137,31,-16,.94]]
 return pool+halo(212,73,430,221,.32)+group('',
   path('M88 18Q171 43 277 83Q182 38 90 12','#012920')+
   leaves.map(([x,y,a,k])=>group('translate('+x+' '+y+') rotate('+a+') scale('+k+')',
    path('M0 0Q43 -13 103 23Q62 26 0 0','#01251a'))).join(''),'opacity=".22"')
}
function felt(){
 if(skin==='pals'||skin==='coast'){
  return grad('daylight','#ffffff20 #ffffff00 #09484e30',false,true)+
   rect(0,0,1600,750,0,'url(#daylight)')
 }
 const silk=skin==='silk',moon=skin==='moon'
 // Light follows the illustrated bamboo, brocade and water. Transparent
 // stops keep the original weave visible through the middle of the mat.
 const key=moon?'#85eaff':silk?'#ffaf68':'#e5ef9b'
 const wash=moon?'#0b214617 #18489308 #0c194312 #060e3640 #01082665':
  silk?'#ff9e450e #ff975d06 #710e2508 #2c001831 #11031b64':
  '#12392209 #0a714109 #0051470f #002c2a32 #03151e61'
 const defs='<defs>'+grad('feltWash',wash,false,true)+
  `<radialGradient id="feltLight" cx=".18" cy=".23" r=".59">
   <stop stop-color="${key}" stop-opacity="${moon ? .21 : silk ? .15 : .16}"/>
   <stop offset=".5" stop-color="${key}" stop-opacity=".055"/>
   <stop offset="1" stop-color="${key}" stop-opacity="0"/>
  </radialGradient>`+(moon?
   grad('feltWater','#c7f9ff0a #d1feff90 #89ebff1d #c9faff65 #98cbff00',false,true):
   grad('feltWood',silk?'#36121a #953b2b #681e19 #411218 #290811':'#281615 #7a4729 #542b1f #311713 #190e0e')+
   grad('feltBrass','#955526 #ffdd84 #fffae5 #cf8540 #ffe8a4 #996027 #61391c')+
   `<linearGradient id="feltLip">
    <stop stop-color="#120c0e"/><stop offset=".14" stop-color="#ce7f46"/>
    <stop offset=".24" stop-color="#fff0b7"/><stop offset=".34" stop-color="#b06231"/>
    <stop offset=".75" stop-color="#5b2416"/><stop offset="1" stop-color="#1a0d0c"/>
   </linearGradient>
   <linearGradient id="feltSeam">
    <stop stop-color="#030611" stop-opacity=".8"/>
    <stop offset=".22" stop-color="#030611" stop-opacity=".32"/>
    <stop offset="1" stop-color="#030611" stop-opacity="0"/>
   </linearGradient>`)+'</defs>'
 // Taper the ripples to a hairline beside the lotus and the koi.
 const water=moon?group('',path(
  'M-40 139C-21 186 209 189 231 128C216 193 -20 189 -40 139Z'+
  'M35 194Q139 218 239 159Q147 220 35 194Z'+
  'M1297 332C1330 403 1567 414 1624 333C1568 420 1327 404 1297 332Z'+
  'M1350 399Q1458 439 1576 395Q1459 444 1350 399Z','url(#feltWater)'),'opacity=".65"'):''
 // The two rails use the original 139:770 slope. The lit left rail
 // casts a longer contact shadow onto the cloth than its counterpart.
 const corner=moon?'':range(2,k=>group(k?'translate(1600 0) scale(-1 1)':'',
  group('matrix(1 0 -.18052 1 99.39 0)',
   rect(-63,0,53,750,0,'url(#feltWood)')+
   path('M-55 0Q-47 62 -54 185T-51 439M-44 0C-50 121 -39 105 -44 315M-59 85Q-56 166 -61 242','none',edge('#ffbc6c38',1.6))+
   rect(-40,0,24,750,0,'#180c0a')+rect(-37,0,18,750,0,'url(#feltLip)')+
   rect(-37,0,18,750,0,'url(#feltWood)','opacity=".48"')+
   rect(-12,0,k?22:40,750,0,'url(#feltSeam)')+
   rect(-14,0,4,750,0,'url(#feltBrass)')+rect(-1,0,2,750,0,'url(#feltBrass)')+
   (k?rect(-63,0,64,750,0,'#170613','opacity=".23"'):''))))
 const arc='M800 325m-310 0a310 235 0 1 0 620 0a310 235 0 1 0 -620 0'
 const mark=moon?range(2,k=>group('translate(800 328) scale('+[1,.95][k]+' '+[.82,.78][k]+')',disk(0,0,320,'none',edge('#a5dbff',1.2)),'opacity=".12"')):
   silk?path(arc,'none',edge('#ffcc83',1.5)+' opacity=".16"')+group('translate(800 325) scale(1 .76)',range(16,i=>group('rotate('+i*22.5+')',path('M0 -305 Q65 -259 0 -202 Q-65 -259 0 -305 M0 -294V-225','none',edge('#ffd184',2)))),'opacity=".11"'):''
 return defs+rect(0,0,1600,750,0,'url(#feltWash)')+rect(0,0,1600,750,0,'url(#feltLight)')+
  water+tableLight(moon,silk)+mark+corner
}
