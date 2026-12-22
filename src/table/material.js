const themes={
 jade:{title:'竹影茶庭',note:'竹青绒面 · 立体手牌',trim:'#ffd690',dim:'#15392d',light:'#a1f5d8',
  gilt:'#fffad1 #dea857 #ffe88b #b87639',panel:'#244b42 #0b302f #062529',back:'#75ddb0 #139363 #026344',toe:'#007247 #063f31',face:'#ffffff #fffef4 #fff6df #f6e7c4',edge:'#fffaeb #dccc9a #a08252'},
 moon:{title:'月下锦鲤',note:'蓝湖月色 · 正向横排',trim:'#a4e9ff',dim:'#101c43',light:'#b9eeff',
  gilt:'#d8ffff #809ce3 #a3ffff #6685da',panel:'#253e77 #132e61 #121c43',back:'#a4e4fc #4e90d4 #434ea7',toe:'#486db4 #132688',face:'#ffffff #ffffff #f4fbff #d1e5f9',edge:'#ebf5ff #bfd7e9 #7688ab'},
 silk:{title:'锦城灯火',note:'朱红蜀锦 · 四方牌面',trim:'#ffdb8c',dim:'#3e1520',light:'#ffd6a6',
  gilt:'#fffcbb #e1943d #ffe898 #91461f',panel:'#682837 #4b1023 #2b0717',back:'#ffce6a #e38422 #ae451a',toe:'#b7431f #772025',face:'#fffffc #fffef4 #fff3da #ffe9bf',edge:'#fff8cf #d9b769 #9c572f'},
 pals:{title:'奶油野餐',note:'猫咪草地 · 蜂蜜猫爪',trim:'#ffda90',dim:'#294d44',light:'#e7f6d6',
  gilt:'#fff7dc #ffce82 #ffdfae #d99657',panel:'#336657 #244f45 #193f38',back:'#ffe6a4 #ffc172 #ed8748',toe:'#e58b4d #bd652e',face:'#fffefd #fff8ea #f7ecd0',edge:'#fff3d8 #f1cf8d #c89556'},
 coast:{title:'晴空海岸',note:'海风蓝湾 · 白帆浪花',trim:'#ffdc8b',dim:'#0c3656',light:'#c1efff',
  gilt:'#eeffff #9ed3ed #fff6cc #9bcade',panel:'#1c6485 #135575 #103c5f',back:'#87ecf6 #0fa4cc #1371ad',toe:'#1978ae #0e5287',face:'#ffffff #f5fbff #daedf3',edge:'#effdff #a9ccda #6893b0'}
}
const defaultSkin='moon'
let skin=defaultSkin
const tint=()=>themes[skin]
// The two portrait side panels give the river more width when Safari
// reduces the viewport. Below that band, align the labels beside the faces.
const miniPanel=()=>skin==='moon'&&tableH>=450&&tableH<570
const sidePanel=()=>tableH>=570||miniPanel()
const showRail=()=>(use3D||skin!=='moon')&&tableH>=570&&Math.max(padL,padR)<(use3D?121:158)
const orientRiver=d=>skin==='silk'?[0,-90,180,90][d]:0
// The 3D shells are rendered once by tools/bake-tiles.mjs. A change of
// skin instantiates only two maps and the shared contact shadow in <defs>.
// BEGIN TILE MATERIALS
const tileMaps={
 'jade':'data:image/webp;base64,{{art:base64:tile-jade}}',
 'jade-back':'data:image/webp;base64,{{art:base64:tile-jade-back}}',
 'moon':'data:image/webp;base64,{{art:base64:tile-moon}}',
 'moon-back':'data:image/webp;base64,{{art:base64:tile-moon-back}}',
 'silk':'data:image/webp;base64,{{art:base64:tile-silk}}',
 'silk-back':'data:image/webp;base64,{{art:base64:tile-silk-back}}',
 'shadow':'data:image/webp;base64,{{art:base64:tile-shadow}}'
}
// END TILE MATERIALS
function tileInks(){
 return grad('lacquerInk','#0c0c16 #282633 #10111a',false,true)+
  grad('lacquerVermilion','#9f061e #d31735 #ab0625',false,true)+
  grad('lacquerRed','#a50420 #dc1034 #ae0623',false,true)+
  grad('lacquerGreen','#12351a #386426 #123e1d',false,true)+
  grad('cutRim','#2517079c #64421529 #fffef5bc #ffffff',false,true)
}
function materialDefs(){
 // Keep decoded maps in shared paint servers. Cloned <use> elements only
 // reference a fill, so WebKit does not clone a data URL for every tile.
 const bitmap=(name,id,w=80,h=110)=>
  '<pattern id="'+id+'Map" width="'+w+'" height="'+h+'" patternUnits="userSpaceOnUse">'+
   '<image width="'+w+'" height="'+h+'" preserveAspectRatio="none" xlink:href="'+tileMaps[name]+'"/></pattern>'+
  rect(0,0,w,h,0,'url(#'+id+'Map)','id="'+id+'"')
 const daylight=skin==='pals'||skin==='coast'
 const face=skin==='pals'?'jade':skin==='coast'?'moon':skin
 const back=daylight?'<g id="resinBack">'+rect(1,0,78,105,9,'url(#toe)')+
  rect(1.7,1,76.6,96,9,'url(#glaze)',edge('#fffae3aa',1.6))+'</g>':bitmap(face+'-back','resinBack')
 return bitmap(face,'resin')+back+bitmap('shadow','penumbra',112,150)+
  tileInks()+
  grad('skyBounce','#f7feff00 #f8ffff15 #eaffff69 #ffffff0e #ffffff00',false,true)+
  grad('coolFalloff','#2b426900 #2138654a #16245195',false,true)+
  grad('railCap',skin==='moon'?'#89a3c6 #fbffff #c4d9ed':'#aa8860 #fff8de #e0c493',false,true)+
  grad('railSide',tint().back+' '+tint().toe,false,true)+
  // Keep a contained ivory silhouette underneath while the WebP decodes.
  '<g id="shell">'+rect(1.5,4,77,103,9,'url(#toe)')+rect(1.5,2,77,95,8,'url(#bone)')+(daylight?
   '<clipPath id="dayLip">'+rect(0,0,80,101,8,'white')+'</clipPath>'+use('resin','','clip-path="url(#dayLip)"'):use('resin',''))+'</g>'
}
function tiles(){
 return range(27,t=>{
  const n=t%9+1,pic=t<9?wan(n):t<18?dotFace(n):bamboo(n)
  return '<g id="z'+t+'">'+use('shell','')+
   group('translate(3.8 2.3) scale(.905 .89)',pic,'id="suit'+t+'"')+'</g>'
 })
}
// Soft occlusion below each row is drawn before the faces, never over a
// neighbour. A lifted tile casts a broader, more distant shadow.
function tileShade(x,y,w,h,up=false){
 const sx=w/80*(up?1.1:1),sy=h/110*(up?1.06:1)
 return use('penumbra','translate('+x+' '+(y+h*(up ? .113 : .005))+') scale('+sx+' '+sy+') translate(-56 -69)',
  'pointer-events="none" opacity="'+(up ? .83 : .9)+'"')
}
function faceAt(t,x,y,w=40,h=w*1.3,a=0){
 return use(t==null?'back':'z'+t,'translate('+x+' '+y+') rotate('+a+') scale('+w/80+' '+h/110+') translate(-40 -55)')
}
const artBank=new Map()
function defs(){
 if(!artBank.has(skin))artBank.set(skin,tableDefs())
 return artBank.get(skin)
}
function instrumentDefs(){
 // Shared metals reflect the same broad light across the hub and all four seats.
 const moon=skin==='moon',silk=skin==='silk'
 const metal=skin==='pals'?'#fff3d9 #ffc989 #d48b4a #ffe0ac':skin==='coast'?'#deffff #8fd6e8 #f5f5de #8dbbdd':moon?'#9ccbe9 #f4ffff #8ab4ce #49688c #b5d9eb #52729a':
  silk?'#f6b867 #fff0bc #cc8c46 #864522 #f4c36c #87401b':
  '#d6ab68 #fff1bf #c29653 #79502c #e6c682 #835d37'
 const enamel=skin==='pals'?'#406e60 #2d594a #21443b':skin==='coast'?'#266489 #134766 #0b324f':moon?'#26476a #102846 #081933 #0b203d':
  silk?'#723442 #471525 #2b0a16 #411321':
  '#24534c #0d3734 #062320 #0a302e'
 return grad('instMetal',metal,false,true)+grad('instEnamel',enamel,false,true)+
  grad('instInset','#020813 #132030 '+(moon?'#6088aa':silk?'#a7694d':'#659281'),false,true)+
  '<radialGradient id="instGloss" cx=".24" cy="-.09" r=".74">'+
  '<stop stop-color="#fff" stop-opacity=".24"/><stop offset=".43" stop-color="#fff" stop-opacity=".055"/>'+
  '<stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>'
}
// Use the same 32-unit insignia on SVG backs and on the 3D atlas.
function travelSeal(theme){
 const cream='#fff9e6'
 return theme==='pals'?
  path('M-10 9C-13 4-8 2-5-2Q0-8 5-2C8 2 13 4 10 9Q8 13 1 11Q-7 14-10 9Z',cream)+
  [[-11,-4],[-4.2,-10],[4.2,-10],[11,-4]].map(([x,y])=>disk(x,y,3.35,cream)).join(''):
  path('M-1-14V4H-13ZM2-10L12 4H2ZM-14 7H14L9 12H-8Z',cream)
}
function tableDefs(){
 const c=tint()
 const seal=skin==='pals'||skin==='coast'?travelSeal(skin):skin==='silk'?range(4,i=>group('rotate('+i*90+')',path('M0 0Q-7 -6 0 -10Q7 -6 0 0','#fff2af'))):
  path('M-8 7Q-1 0 0 -11Q6 -2 -8 7M-6 10Q-1 1 10 0Q7 7 -6 10','#e2ffec')
 return '<defs>'+instrumentDefs()+materialDefs()+grad('bone',c.face,false,true)+grad('edgeIvory',c.edge)+grad('toe',c.toe)+
  grad('gilt',c.gilt,false,true)+grad('metal',c.panel)+grad('glaze',c.back,false,true)+
  '<g id="back">'+rect(1.5,3,77,103,9,'url(#glaze)')+use('resinBack','')+
  rect(7,7,66,81,5,'none',edge('url(#gilt)',1.2)+' opacity=".75"')+
  group('translate(40 46) scale(1.9)',seal,'opacity=".85"')+'</g>'+
  '<g id="stood">'+rect(-18,-21,38,51,5,'#020b17','opacity=".5"')+
  rect(-18.5,-26,37,51,4.6,'url(#railCap)',edge('#413427',1))+
  use('resinBack','translate(-18.5 -15) scale(.4625 .375)')+
  rect(-14.6,-11.5,29.2,30,2.5,'none',edge('url(#gilt)',1)+' opacity=".65"')+
  path('M-16 -17H16M-14 -24H13','none',edge('#fff',1.25))+
  group('translate(0 3) scale(.8)',seal,'opacity=".8"')+'</g>'+
  tiles()+'</defs>'
}
