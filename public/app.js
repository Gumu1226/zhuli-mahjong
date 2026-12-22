const suit = t => Math.floor(t/9)
const label = t => t == null ? '暗牌' : (t%9+1)+'万筒条'[suit(t)]
const range = (n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const rect = (x,y,w,h,r,c,more='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" ${more}/>`
const disk = (x,y,r,c,more='')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" ${more}/>`
const path = (d,c,more='')=>`<path d="${d}" fill="${c}" ${more}/>`
const group = (tf,s,att='')=>`<g transform="${tf}" ${att}>${s}</g>`
const use = (id,tf,att='')=>`<use href="#${id}" xlink:href="#${id}" transform="${tf}" ${att}/>`
const edge = (s,w=2)=>`stroke="${s}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`
const ink='#17243c',blue='#15458d',green='#007354',red='#c52526',gold='#ffdf9d'
const serif='KaiTi, STKaiti, Kaiti SC, Noto Serif CJK SC, SimSun, serif'
const txt=(x,y,s,size,c='#fffbec',font='sans-serif',w=600,anchor='middle',more='')=>`<text x="${x}" y="${y}" font-size="${size}" font-family="${font}" font-weight="${w}" text-anchor="${anchor}" fill="${c}" ${more}>${s}</text>`
const grad=(id,colors,radial=false,angle=false)=>{
 let tag=radial?'radialGradient':'linearGradient'
 return `<${tag} id="${id}" ${radial?'':angle?'x2="1" y2="1"':'x2="0" y2="1"'}>${colors.split(' ').map((c,i,a)=>`<stop offset="${i/(a.length-1)}" stop-color="${c}"/>`).join('')}</${tag}>`
}
function pip(x,y,r,c){
 let d=disk(0,0,11,c)+disk(0,0,8.1,'none',edge('#ffffed',1.1))+disk(0,0,4.1,'none',edge('#fffad9',1.35))+disk(0,0,1.25,'#fff9da')
 if(r>15)d+=range(12,i=>group('rotate('+i*30+')',disk(0,6.1,0.71,'#fff9d2')))
 return group(`translate(${x} ${y}) scale(${r/11})`,d)
}
function dotFace(n){
 if(n===1)return group('translate(40 51)',disk(0,0,33,blue)+disk(0,0,30,'#fff8de')+disk(0,0,29,green)+range(12,i=>group(`rotate(${i*30})`,path('M0 -28 Q8 -21 0 -15 Q-8 -21 0 -28','#ffecaf')+disk(0,-22,2,blue)))+disk(0,0,16,'#fff5cb')+pip(0,0,14,red))
 if(n===2)return pip(40,29,20,green)+pip(40,74,20,blue)
 if(n===3)return pip(21,21,15,blue)+pip(40,51,15,red)+pip(59,81,15,green)
 if(n<6)return [[21,23],[59,23],[21,79],[59,79]].map(([x,y],i)=>pip(x,y,15.6,i===0||i===3?green:blue)).join('')+(n===5?pip(40,51,15,red):'')
 if(n===7)return pip(16,15,10,green)+pip(40,25,10,green)+pip(64,35,10,green)+range(4,i=>pip(24+32*(i%2),57+27*(i>>1),12.5,red))
 const cols=n===6?2:n===8?2:3
 return range(n,i=>pip(cols===3?16+24*(i%3):24+32*(i%2),n===8?15+24*(i>>1):20+31*Math.floor(i/cols),n===6?14:11,n===8?blue:n===6?(i<2?green:red):[blue,red,green][Math.floor(i/3)]))
}
function stem(x,y,z,c,angle=0){
 return group(`translate(${x} ${y}) rotate(${angle}) scale(${z})`,path('M-4 -18H4L3 -2L4 18H-4L-3 1Z',c)+[-17,0,17].map(v=>rect(-6,v-2,12,4,1.9,c)).join('')+path('M-1 -14V-4 M-1 3V14','none',edge('#fffae5',1.3)))
}
function bamboo(n){
 if(n===1)return path('M32 60 Q20 67 7 93 L25 81 L20 94 Q40 82 48 63',blue)+path('M18 32 Q9 21 22 17 Q40 9 46 27 L67 32 L47 37 Q41 44 56 62 Q28 84 16 57 Q11 44 24 32',green)+path('M42 29 L71 34 L43 37 M21 17 Q20 10 12 4 Q31 7 33 17',red)+path('M21 23 Q38 12 43 31 Q34 35 33 49 Q30 62 52 63 Q29 77 22 57 Q15 45 29 33', '#fff6d7')+disk(31,25,4.5,ink)+disk(32,24,1.2,'white')+path('M26 38Q10 53 6 76 Q20 71 30 57 Q22 74 14 79 Q41 75 39 55',green)+path('M40 66 l14 18h13 M34 70l9 15h9','none',edge(red,3))+path('M13 68L28 47 M22 73L33 55','none',edge('#e4df9a',2))
 if(n===2)return stem(40,27,1.05,blue)+stem(40,76,1.05,green)
 if(n===3)return stem(40,29,1.15,green)+stem(21,73,1.08,blue)+stem(59,73,1.08,green)
 if(n===8)return range(8,i=>stem(13+i%4*18,i<4?29:74,.94,(i%4===0||i%4===3)?green:blue,[0,-21,21,0,0,21,-21,0][i]))
 if(n===7)return stem(40,18,.7,red)+range(6,i=>stem(18+i%3*22,50+32*(i>2),.75,i%3===1?blue:green))
 if(n===9)return range(9,i=>stem(18+i%3*22,19+32*Math.floor(i/3),.74,i%3===1?red:green))
 const m=n===6?3:2
 return range(2*m,i=>stem(m===3?18+i%3*22:17+i%2*46,i<m?28:75,1.04,i%m===1?blue:green))+(n===5?stem(40,51,1.08,red):'')
}
// Inked paths keep the markings identical on Windows, iOS and Android.
// Brush terminals and counters are drawn at the scale of an 80 by 110 tile.
const blackRanks=[
 'M12 25Q22 26 55 20Q63 18 68 24Q72 30 62 30Q40 29 22 34Q14 35 11 28Z',
 'M22 12Q32 13 49 9Q54 8 58 12Q60 16 54 17L31 21Q23 21 22 12M12 35Q30 34 55 30Q66 28 69 36Q70 41 62 40Q39 39 24 43Q15 44 12 35',
 'M20 9Q30 10 48 6Q55 4 59 9Q61 14 52 14L29 17Q22 17 20 9M23 23Q31 24 47 20Q55 19 57 24Q57 28 50 28L31 31Q24 30 23 23M12 38Q27 38 53 34Q63 32 68 39Q71 45 61 44Q41 42 22 46Q15 46 12 38',
 'M13 10Q19 9 23 11L56 7Q61 5 67 12L60 40Q58 47 53 43L26 44Q20 49 18 40ZM24 17L27 37L52 35L56 14L47 15L46 25Q47 27 53 26L52 32Q39 36 39 27L40 15L37 16Q37 31 27 34L26 31Q31 26 30 16Z',
 'M18 10L51 6Q61 5 62 11Q62 14 53 14L42 15L39 21L50 19Q56 18 60 24L55 36L61 35Q67 35 69 41Q68 44 61 43Q37 42 20 46Q13 46 11 39L24 38L28 28L23 29Q17 29 16 23L31 21L33 16L27 17Q20 17 18 10M37 27L33 37L46 36L48 26Z',
 'M32 5Q41 4 46 10Q48 14 42 18Q36 17 32 5M12 21Q31 21 57 16Q65 16 68 21Q70 25 62 25Q38 25 22 29Q15 30 12 21M28 28Q34 29 36 34Q31 42 15 46Q22 40 28 28M44 29Q56 30 61 37Q64 44 59 45Q53 44 44 29',
 'M11 24L30 20L29 6Q34 4 39 9L38 18L57 12Q63 11 68 17Q70 21 61 21L38 25L38 34Q39 40 53 37Q58 36 60 26Q61 35 65 39Q66 44 54 45Q30 49 30 36L30 27L20 31Q14 31 11 24',
 'M25 12Q34 11 37 19Q31 38 11 43Q22 31 25 12M42 8Q50 7 51 14Q56 29 70 38Q67 43 56 42Q47 35 42 8',
 'M28 5Q34 4 39 9L38 17L49 13Q54 12 59 19Q53 29 53 35Q54 39 61 36L65 26Q65 35 69 40Q66 46 52 45Q39 44 48 22L36 25Q31 41 10 46Q23 37 26 27L18 29Q13 29 11 22L29 19Z'
]
const redWan='M7 8L20 7L18 2Q23 0 27 4L28 6L38 5L40 0Q48 0 47 4L53 3Q59 3 60 8L45 9L40 14L36 14L37 10L29 11L28 15L23 15L21 12L12 13Q9 13 7 8M13 17L19 16L45 13L52 16L48 33L37 34L37 37L53 35Q56 34 60 38L60 54Q59 61 52 60L45 54L52 54L52 41L37 42L37 47L42 46L40 43Q45 42 49 48Q50 52 46 53L44 51L22 55Q19 55 17 50L29 48L29 43L15 45L16 57Q13 62 9 56L6 39L14 40L29 38L29 35L18 37Q15 37 14 32ZM21 20L21 24L29 23L29 19ZM36 19L36 22L44 21L44 18ZM22 28L22 31L29 30L29 27ZM36 26L36 30L43 29L43 25Z'
function wan(n){
 return path(blackRanks[n-1],ink,'fill-rule="evenodd"')+group('translate(9 47) scale(.93 .84)',path(redWan,'#b82b1c','fill-rule="evenodd"'))
}
const themes={
 jade:{title:'竹影茶庭',note:'竹青绒面 · 立体手牌',trim:'#ffd690',dim:'#15392d',light:'#a1f5d8',
  gilt:'#fffad1 #dea857 #ffe88b #b87639',panel:'#244b42 #0b302f #062529',back:'#75ddb0 #139363 #026344',toe:'#007247 #063f31',face:'#ffffff #fffef4 #fff6df #f6e7c4',edge:'#fffaeb #dccc9a #a08252'},
 moon:{title:'月下锦鲤',note:'蓝湖月色 · 正向横排',trim:'#a4e9ff',dim:'#101c43',light:'#b9eeff',
  gilt:'#d8ffff #809ce3 #a3ffff #6685da',panel:'#253e77 #132e61 #121c43',back:'#a4e4fc #4e90d4 #434ea7',toe:'#486db4 #132688',face:'#ffffff #ffffff #f4fbff #d1e5f9',edge:'#ebf5ff #bfd7e9 #7688ab'},
 silk:{title:'锦城灯火',note:'朱红蜀锦 · 四方牌面',trim:'#ffdb8c',dim:'#3e1520',light:'#ffd6a6',
  gilt:'#fffcbb #e1943d #ffe898 #91461f',panel:'#682837 #4b1023 #2b0717',back:'#ffce6a #e38422 #ae451a',toe:'#b7431f #772025',face:'#fffffc #fffef4 #fff3da #ffe9bf',edge:'#fff8cf #d9b769 #9c572f'}
}
const defaultSkin='moon'
let skin=defaultSkin
const tint=()=>themes[skin]
// The two portrait side panels give the river more width when Safari
// reduces the viewport. Below that band, align the labels beside the faces.
const miniPanel=()=>skin==='moon'&&tableH>=450&&tableH<570
const sidePanel=()=>tableH>=570||miniPanel()
const showRail=()=>skin!=='moon'&&tableH>=570&&Math.max(padL,padR)<158
const orientRiver=d=>skin==='silk'?[0,-90,180,90][d]:0
// The unmarked top is ivory. The contrasting foot shows the glaze on the
// other side even when a tile is lying flat in a discard pile.
function tiles(){
 const enamel=skin==='moon'?'#8db5df':'#d8c292'
 return range(27,t=>{
  const n=t%9+1,pic=t<9?wan(n):t<18?dotFace(n):bamboo(n)
  return '<g id="z'+t+'">'+rect(.4,5,79.2,106,8,'#141a24')+
   rect(.6,4,78.8,106,8,'url(#toe)')+rect(.7,1.7,78.6,104.2,8,'url(#edgeIvory)')+
   rect(1.1,.6,77.8,99.4,7,'url(#bone)',edge(enamel,1.25))+
   path('M4 70V10Q4 3 10 3H69Q76 3 76 10','none',edge('#fff',2.4))+
   path('M4 94Q6 98 12 98H68Q74 98 76 94','none',edge('#fffcf1',1.4))+
   group('translate(2 1.6) scale(.95 .945)',pic)+'</g>'
 })
}
function faceAt(t,x,y,w=40,h=w*1.3,a=0){
 return use(t==null?'back':'z'+t,'translate('+x+' '+y+') rotate('+a+') scale('+w/80+' '+h/110+') translate(-40 -55)')
}
const artBank=new Map()
function defs(){
 if(!artBank.has(skin))artBank.set(skin,tableDefs())
 return artBank.get(skin)
}
function tableDefs(){
 const c=tint()
 const seal=skin==='silk'?range(4,i=>group('rotate('+i*90+')',path('M0 0Q-7 -6 0 -10Q7 -6 0 0','#fff2af'))):
  path('M-8 7Q-1 0 0 -11Q6 -2 -8 7M-6 10Q-1 1 10 0Q7 7 -6 10','#e2ffec')
 return '<defs>'+grad('bone',c.face,false,true)+grad('edgeIvory',c.edge)+grad('toe',c.toe)+
  grad('gilt',c.gilt,false,true)+grad('metal',c.panel)+grad('glaze',c.back,false,true)+
  grad('ivoryTop','#fff8de #fffbf0 #d4c69c',false,true)+
  '<g id="back">'+rect(.4,4,79,106,8,'url(#edgeIvory)')+rect(1,0,78,102,8,'url(#glaze)',edge('#fff8db',1.2))+
  rect(6,5,68,92,5,'none',edge('#fff6dc',1.3)+' opacity=".54"')+group('translate(40 48) scale(1.95)',seal,'opacity=".84"')+'</g>'+
  '<g id="stood">'+rect(-19,-21,38,51,4,'#00191f','opacity=".48"')+
  rect(-18.4,-26,36.8,51,4.3,'url(#ivoryTop)',edge('#604b33',1))+
  rect(-18.2,-13,36.4,38,4,'url(#glaze)',edge('#062d3880',1.3))+
  rect(-15,-10,30,31,2.5,'none',edge('#fff8d3',.85)+' opacity=".56"')+
  path('M-16 -17H16M-14 -23H13','none',edge('#fff',1.5))+
  group('translate(0 5) scale(.84)',seal,'opacity=".66"')+'</g>'+
  tiles()+'</defs>'
}

// Lay out a landscape playfield at the actual aspect ratio. Only the edges
// that can be covered by a sensor or the home indicator are reserved for input.
let tableH=750, padL=0, padR=0, bleedT=0, bleedB=0
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n))
const gapY=()=>tableH-750
const compact=()=>tableH<740
// Tall landscapes can show a larger tile face while keeping the physical
// height/width ratio. The hand, the hit areas, and the centre scale together.
const extraRoom=()=>clamp((tableH-830)/230,0,1)
function handMetrics(){
 const h=compact()?clamp(Math.round(tableH*.235),102,139):139+Math.round(13*extraRoom())
 const step=Math.min(99+8*extraRoom(),h*.851,(1600-2*Math.max(padL,padR)-40)/14)
 const lift=compact()?Math.round(h*.145):22
 const base=compact()?15.5:31.5
 const y=tableH-base-h*.5
 const top=y-h*.5-lift
 return {h,step,lift,base,y,top}
}
function arena(){
 const top=compact()?58:82
 const bottom=handMetrics().top-12
 const mid=(top+bottom)*.5
 const span=bottom-top
 const hubH=clamp(span*(skin==='moon'?.34:.36),85,185+21*extraRoom())
 const hubW=clamp(2*hubH+42,242,336+40*extraRoom())
 const railPad=Math.max(padL,padR)
 const rackX=showRail()?Math.min(352,303+railPad*.4):railPad+(sidePanel()?158:222)
 return {top,bottom,mid,span,hubH,hubW,rackX}
}
const centerY=()=>arena().mid
const centeredOpponent=()=>skin==='moon'&&tableH>=668
function seatX(d){
 if(d===0)return Math.max(80,padL+51)
 if(d===2)return centeredOpponent()?741:1105
 const inset=d===3?padL:padR
 const near=sidePanel()?Math.max(84,inset+74):Math.max(72,inset+51)
 return d===1?1600-near:near
}
const seatRadius=()=>miniPanel()?clamp(Math.round(36+(tableH-470)*.08),35,44):clamp(Math.floor((tableH-240)/5.4),32,45)
const sideRadius=()=>miniPanel()?clamp(Math.round(33+(tableH-476)*.12),31,43):seatRadius()
function seatY(d){
 const {mid,bottom}=arena(),r=seatRadius()
 if(d===0)return compact()?bottom-r-4:bottom-40.5
 if(d===2)return compact()?r+5:55
 if(miniPanel())return 83+sideRadius()+clamp((tableH-470)*.38,0,39)
 if(sidePanel())return clamp(mid-60,159,bottom-213)
 if(tableH<470)return d===1?(bottom+8)/2:Math.min(mid-10,bottom-3*r-14)
 return Math.min(mid-23,bottom-152)
}

function boardHeight(width,height){
 if(!width||!height)return 750
 return Math.max(280,Math.round(1600*height/width))
}
let geometry=''
function positionSeats(){
 const set=(k,v)=>root.style.setProperty('--'+k,v)
 for(let i=0;i<4;i++){
  set('seat'+i,(seatY(i)*100/tableH)+'%')
  set('sx'+i,seatX(i)/16+'%')
 }
 set('portrait',seatRadius()*1.965/16+'cqw')
 set('side-face',sideRadius()*1.965/16+'cqw')
}
function fitTable(){
 const floor=$('.floor'),box=floor?.getBoundingClientRect?.()
 if(!box?.width||!box?.height)return
 const css=globalThis.getComputedStyle?.(floor)
 const spacing=k=>Math.round((parseFloat(css?.[k])||0)*1600/box.width)
 bleedT=spacing('paddingTop');bleedB=spacing('paddingBottom')
 padL=spacing('paddingLeft');padR=spacing('paddingRight')
 const next=boardHeight(box.width,Math.max(1,box.height-(bleedT+bleedB)*box.width/1600))
 const hash=[next,padL,padR,bleedT,bleedB,Math.round(box.width)].join('/')
 if(hash===geometry)return
 cancelStroke()
 geometry=hash;tableH=next
 root.toggleAttribute('data-roomy',next>750)
 root.toggleAttribute('data-short',next<690)
 root.toggleAttribute('data-tight',next<552)
 root.toggleAttribute('data-inset',padR>32)
 const set=(k,v)=>root.style.setProperty('--'+k,v)
 positionSeats()
 const hand=handMetrics()
 set('step',hand.step/16+'%')
 set('hit-base',Math.max(0,hand.base-15.75)/16+'cqw')
 set('hit-size',(hand.h+21.5)/16+'cqw')
 set('lift',hand.lift/16+'cqw')
 set('action-y',(tableH-hand.top+10)/16+'cqw')
 set('safe-h',(next/16)+'cqw')
 const {mid,hubW,hubH}=arena()
 set('hub-w',hubW/16+'cqw')
 set('hub-h',hubH/16+'cqw')
 set('hub-y',mid/16+'cqw')
 if(state&&!['wait','end'].includes(state.phase))render()
}
function watchTable(){
 const viewport=globalThis.visualViewport
 const sync=()=>{
  if(viewport&&Math.abs(viewport.scale-1)<.02&&viewport.height>0&&
     !document.activeElement?.matches?.('input,textarea')){
   root.style.setProperty('--visible-h',Math.round(viewport.height*100)/100+'px')
  }
  fitTable()
 }
 sync()
 if(globalThis.ResizeObserver)new ResizeObserver(fitTable).observe($('.floor'))
 if(!globalThis.addEventListener)return
 let raf=0
 const refresh=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;sync()})}
 viewport?.addEventListener('resize',refresh)
 globalThis.addEventListener('resize',refresh)
 globalThis.addEventListener('pageshow',refresh)
 document.addEventListener('focusout',refresh)
}
// The cloth continues under the notches. Draw only the physical edge and
// light here. Each room uses its own mat rather than tinting one image.
function felt(){
 const silk=skin==='silk',moon=skin==='moon'
 const arc='M800 325m-310 0a310 235 0 1 0 620 0a310 235 0 1 0 -620 0'
 const corner=moon?'':range(2,k=>group(k?'translate(1600 0) scale(-1 1)':'',
   path('M44 -30L-150 750H-40L98 -30Z',silk?'#31111c':'#37221a')+
   path('M75 -20L-64 750','none',edge('#080c0d',24))+
   path('M75 -20L-64 750','none',edge(silk?'#b45531':'#74432c',18))+
   path('M91 -20L-48 750M103 -20L-36 750','none',edge('url(#gilt)',2))))
 const mark=moon?range(2,k=>group('translate(800 328) scale('+[1,.95][k]+' '+[.82,.78][k]+')',disk(0,0,320,'none',edge('#a5dbff',1.2)),'opacity=".12"')):
   silk?path(arc,'none',edge('#ffcc83',1.5)+' opacity=".16"')+group('translate(800 325) scale(1 .76)',range(16,i=>group('rotate('+i*22.5+')',path('M0 -305 Q65 -259 0 -202 Q-65 -259 0 -305 M0 -294V-225','none',edge('#ffd184',2)))),'opacity=".11"'):''
 return rect(0,0,1600,750,0,moon?'#071339':silk?'#1e0b1a':'#003a37',moon?'opacity=".09"':'opacity=".17"')+mark+corner
}
function seat(p,side,i,active){
 const x=seatX(side),y=seatY(side),r=side%2?sideRadius():seatRadius(),c=tint()
 const mini=side%2&&miniPanel()
 const status=p.won?'已胡':!p.online?'离线':'locked' in p?(p.locked?'已选':'换牌'):p.missing!=null?'缺'+'万筒条'[p.missing]:p.chosen?'已选':'定缺'
 const nm=[...p.name],flip=side===1,s=flip?-1:1,tower=side%2&&sidePanel()
 const name=nm.slice(0,4).join('')+(nm.length>4?'…':'')
 const count=side>0&&!p.won&&p.n>0&&(side===2?skin==='moon':!showRail())
 const width=tower?123:r+117,cap=skin==='moon'?(tower?24:r):skin==='silk'?7:14
 const live=p.won||active
 const height=tower?(mini?r+48:108)+(count?29:0):r*(count?1.96:1.66)
 const lx=tower?-width*.5:flip?-width:0,ly=tower?-1:-height*.5
 const bar=rect(lx,ly+4,width,height,cap,'#020912','opacity=".33"')+
   rect(lx,ly,width,height,cap,c.dim,edge(live?c.trim:'#ffffff45',live?2:1)+' fill-opacity=".87"')
 const cx=tower?0:s*(r+57),cy=tower?(mini?r+19:69):count?-r*.44:-r*.16
 const size=Math.min(22,r*.57)
 const statusY=tower?(mini?r+41:97):count?r*.14:r*.53
 const badge=txt(cx,cy,safe(name),nm.length>4?19:mini?20:22,'#fffdf7','sans-serif',700)+
   txt(cx-26,statusY,status,size,p.won?'#ffe197':p.online?c.light:'#ffc8a7','sans-serif',600)+
   txt(cx+30,statusY,(p.points>0?'+':'')+p.points,Math.abs(p.points)>=10?size*.86:size,p.points<0?'#ffb996':c.trim,'sans-serif',700)
 const badgeRing=disk(0,0,r+1,'url(#gilt)')+(active?disk(0,0,r+3,'none',edge(c.trim,3)):'')
 const footer=count?group('translate('+cx+' '+(tower?(mini?r+60:118):r*.725-6)+') scale('+(tower?1:r/46)+')',
   (tower?path('M-44 -12H44','none',edge('#ffffff42',1)):'')+
   group('translate(-24 -1)',range(3,k=>group('rotate('+((k-1)*19)+' 0 11)',rect(-7,-9,14,19,3,c.light,edge(c.dim,1.8)))))+
   txt(18,8,p.n+' 张',19,c.light,'sans-serif',550),'class="countRow" aria-label="手牌 '+p.n+' 张"'):''
 return group('translate('+x+' '+y+')',bar+badge+badgeRing+footer,'data-seat="'+side+'"')
}
// Project standing tiles on an oblique table. Two endpoints on the long
// edge define each tile, with the enamel facing inward and the ivory cap
// toward the camera. All adjacent tiles share a floor, never a vertical step.
function railTile(a,b){
 const [x,y,h,w,slant]=a,[u,v,k,z,next]=b
 const A=[x-slant,y-h],B=[u-next,v-k],C=[u+z-next,v-k],D=[x+w-slant,y-h]
 const E=[x+w,y],F=[u+z,v]
 const poly=(pts,fill,stroke)=>path('M'+pts.map(p=>p.join(' ')).join('L')+'Z',fill,edge(stroke,1.35))
 const shade=poly([[x-2,y+2],[u-2,v+2],[u+z+5,v+6],[x+w+5,y+5]],'#0411186b','#07152844')
 const face=poly([D,C,F,E],'url(#glaze)','#132b2e')
 const cap=poly([A,B,C,D],'url(#ivoryTop)','#837352')
 const stripe=poly([[D[0]-w*.4,D[1]],[C[0]-z*.4,C[1]],C,D],'url(#glaze)','#eefad644')
 const front=poly([B,C,F,[u,v]],'url(#edgeIvory)','#6c5536')+
  poly([[C[0]-z*.4,C[1]],C,F,[u+z*.6,v]],'url(#toe)','#16202e33')
 const mix=(xx,yy)=>[0,1].map(j=>+((1-xx)*((1-yy)*D[j]+yy*E[j])+xx*((1-yy)*C[j]+yy*F[j])).toFixed(2))
 const line=(pts,color,width)=>path('M'+pts.map(p=>p.join(' ')).join('L'),'none',edge(color,width))
 const fillet=poly([mix(.115,.12),mix(.885,.12),mix(.885,.87),mix(.115,.87)],'none','#ffffd68c')
 const stamp=skin==='silk'?poly([mix(.50,.25),mix(.76,.48),mix(.5,.73),mix(.24,.48)],'#ffd3744d','#fff5bbac'):
  path('M'+mix(.27,.71)+'Q'+mix(.21,.34)+' '+mix(.75,.28)+'Q'+mix(.82,.62)+' '+mix(.27,.71),'#eaffdec9')
 const rim=line([mix(.04,.03),mix(.04,.97),mix(.965,.97)],'#041e3699',2.7)+
  line([mix(.93,.08),mix(.93,.91)],'#f1fff9ba',1.6)
 const seam=line([A,D,E],'#1c2635bb',2.25)
 const light=line([B,C,D],'#fffbece0',1.3)
 return group('',shade+face+fillet+stamp+rim+front+cap+stripe+light+seam,'class="standing"')
}
function sideRail(d,n,sets){
 const {rackX,bottom,mid}=arena()
 const atRest=Math.min(500,bottom-242)
 const height=clamp(atRest*.132,30,55)
 const high=Math.max(119,mid-atRest*.54)+Math.min(86,sets*52)
 const near=Math.min(bottom-122,high+atRest)
 const width=Math.max(0,near-high-height)
 const length=Math.min(1,n/13.2)
 const outer=Math.max(padL,padR)+148
 const edgeAt=i=>{
  const t=(i/n-.5)*length+.5
  const f=t-.18*t*(1-t)
  const sz=.84+.32*t
  const rise=height*sz
  return [rackX-(rackX-outer)*f,high+width*f+rise,rise,rise*.39,rise*.29].map(v=>+v.toFixed(2))
 }
 return group(d===1?'translate(1600 0) scale(-1 1)':'',
  range(n,i=>railTile(edgeAt(i),edgeAt(i+1))),'class="rack side'+d+'"')
}

function meldSet(m,size){
 return range(3,k=>faceAt(m.t,(k-1)*size,0,size-.5,size*1.32))+
   (m.kind==='碰'?'':faceAt(m.t,0,-size*.44,size,size*1.32))
}
function ownSpacing(g){
 const {step,h}=handMetrics()
 const sets=g.players[g.me].meld.length
 const drawGap=ordered(g).at(-1)?.drawn?30:0
 const handWidth=g.hand.length*step+drawGap
 if(!sets)return {handWidth,extra:0}
 const room=1600-2*Math.max(padR,padL)-handWidth-60
 const size=Math.min(70,h*.55,room/(3.28*sets))
 const extra=sets*3.28*size+24
 return {handWidth,extra,size}
}
function racks(p,d,g){
 const {rackX}=arena()
 const n=p.won?0:p.n
 const sets=p.meld.length
 if(!d){
  if(!sets)return ''
  const {y}=handMetrics()
  const {handWidth,extra,size}=ownSpacing(g)
  const left=(1600-handWidth-extra)*.5
  return p.meld.map((m,j)=>group('translate('+(left+(j*3.28+1.55)*size)+' '+(y+7)+')',meldSet(m,size),'class="exposed"')).join('')
 }
 const count=n+3.32*sets
 if(!count)return ''
 if(d===2){
  if(centeredOpponent()){
   const k=compact()?27:31
   return p.meld.map((m,j)=>{
    const x=800+(j<2?-1:1)*(166+(j%2+.5)*3.3*k)
    return group('translate('+x+' 53)',meldSet(m,k),'class="exposed"')
   }).join('')
  }
  const visible=skin==='moon'?0:n,slots=visible+3.32*sets
  if(!slots)return ''
  const step=Math.min(39,504/slots),cy=compact()?28:38,start=800-step*slots/2
  return group('translate('+start+' '+cy+')',
   range(visible,j=>use('stood','translate('+((j+.5)*step)+' 0) scale('+(step/37)+' '+(compact()?.84:1.12)+')'))+
   p.meld.map((m,j)=>group('translate('+((visible+j*3.32+1.65)*step)+' 3)',meldSet(m,Math.min(compact()?25:32,step-1)),'class="exposed"')).join(''),
   'class="farHand"')
 }
 let result=n&&showRail()?sideRail(d,n,sets):''
 if(!sets)return result
 // Represent a public set with its tile and action at phone scale. The
 // river reader lists every meld. A concealed kong never has a face.
 const {band,top}=sideField(sets)
 const limit=Math.max(padL,padR)+154
 const size=showRail()?Math.min(46,(rackX+28-limit)/(sets*1.13)):Math.min(48,(band-16)/1.3,153/sets)
 const far=showRail()?rackX+28:538
 const offset=showRail()?143:top+size*.62
 result+=p.meld.map((m,j)=>{
  const dist=far-size*(j*1.13+.55),x=d===1?1600-dist:dist
  const hide=m.kind==='暗杠'
  const badge=hide?'暗':m.kind==='碰'?'碰':'杠'
  return group('translate('+x+' '+offset+')',faceAt(hide?null:m.t,0,0,size,size*1.25)+
   rect(-size*.52,size*.51,size*1.04,19,4,tint().dim)+
   txt(0,size*.51+15,badge,16,tint().trim),
   'class="exposed" aria-label="'+m.kind+(!hide&&m.t!=null?label(m.t):'')+'"')
 }).join('')
 return result
}

function mostRecent(g){
 const last=g.last
 if(g.rob)return null // A pending supplemental kong is not a discard.
 if(!last||g.players[last.i]?.river.at(-1)!==last.t)return null
 return g.log.at(-1)?.includes(' 打出 ')?last:null
}
function compass(g,d,left,ask=false){
 const {mid,hubH:h,hubW:w}=arena(),last=g.rob?g.last:mostRecent(g),c=tint(),half=w/2
 const moon=skin==='moon',silk=skin==='silk'
 const a=h/2,cut=clamp(h*.15,12,26)
 const outline='M'+(-half+cut)+' '+(-a)+'H'+(half-cut)+'l'+cut+' '+cut+'V'+(a-cut)+'l-'+cut+' '+cut+'H'+(cut-half)+'l-'+cut+' -'+cut+'V'+(cut-a)+'Z'
 const plate=(fill,stroke,width)=>silk?path(outline,fill,edge(stroke,width)):rect(-half,-a,w,h,moon?a:20,fill,edge(stroke,width))
 const responding=ask&&g.actions.length>0
 const turn=ask?(responding?'请你回应':g.responded?'已回应':'等待回应'):d<0?'定缺中':['轮到你','下家出牌','对家出牌','上家出牌'][d]
 const source=last?['我','下家','对家','上家'][(last.i+4-g.me)%4]:''
 const bright=responding||d===0&&!ask
 const radius=clamp(h*.405,32,71+9*extraRoom())
 const tx=last?(moon?h*.46:radius*.92):0
 const z=moon?'#91eaff':silk?'#ffdc87':'#ffdf8b'
 const title=last?(g.rob?'抢杠 ':source+' ')+label(last.t):'血战到底'
 const slot=-half+(moon?a:radius+17)
 let body=group('translate(1 6)',plate('#000e17','#000e17',4),'opacity=".46"')+
   plate('url(#metal)','url(#gilt)',moon?1.65:3.2)
 // The bead track is also useful without sound when the wall is low.
 const rail=last?half*.65:half*1.1
 const tipsColor=left<9?'#ff966e':c.light
 if(moon){
  const x=-half+a
  body+=group('scale(.966 .932)',plate('none','#bcdcff',1),'opacity=".23"')
  if(last)body+=group('translate('+x+' 0)',
   disk(0,0,a*.972,'#051637',edge('#68aee9',2))+
   disk(0,0,a*.865,'url(#metal)',edge('#d8fdff66',1.6))+
   path('M0 '+(-a*.94)+'a'+a*.94+' '+a*.94+' 0 0 0 0 '+a*1.88,'none',edge(c.trim,4))+
   disk(0,-a*.94,4,'#e8ffff'))
 }else{
  body+=group('scale(.961 .907)',plate('none',c.light,1.35),'opacity=".52"')
  body+=range(4,i=>{
   const dx=(i&1?1:-1)*(half-(silk?cut:17)),dy=(i<2?1:-1)*(a-(silk?15:16))
   return group('translate('+dx+' '+dy+')',silk?path('M0 -6L4 0L0 6L-4 0Z',c.trim):disk(0,0,3.5,'url(#gilt)'))
  })
 }
 if(last){
  body+=group('translate('+slot+' 0)',faceAt(last.t,0,0,radius*1.45,radius*2.01),'class="lastFace'+(justDiscarded?' newFace':'')+'"')
 }
 const word=clamp(h*.189,17,31+3*extraRoom())
 const titleSize=moon&&last?Math.min(word,half*.177):word
 body+=txt(tx,-h*.203,title,titleSize,'#fffefa','sans-serif',700)+
   txt(tx,h*.048,turn,word,bright?z:'#e5faff','sans-serif',650)+
   txt(tx,h*.275,'余 '+left+' 张',word*.91,tipsColor,'sans-serif',500)+
   rect(tx-rail*.5,h*.346,rail,4,2,'#00000070')+
   rect(tx-rail*.5,h*.346,rail*clamp(left/55,0,1),4,2,tipsColor)
 if(g.phase==='play'||g.phase==='ask'){
  body+=group('translate('+(half-20)+' 0)',disk(-1,-1,7,'none',edge(c.light,2.25))+path('M4 4L10 10M-4 -1H2M-1 -4V2','none',edge(c.light,2.25)))
 }
 if(d>=0)body+=group('rotate('+[0,-90,180,90][d]+') translate(0 '+(d%2?half:a)+')',
   path('M-24 -4L0 9L24 -4Z',z,edge('#fffee0',1.8)))
 return group('translate(800 '+mid+')',body,'class="turnIndicator"')
}

// Silk follows the orientation of each seat. Jade keeps standing hands
// but turns the discards face-up to the reader, like the spacious moon room.
function sideField(sets=0){
 const z=arena()
 const top=Math.max(z.top+8,seatY(2)+seatRadius()+9)
 const edge=z.bottom-(tableH>=570?112:miniPanel()?2*seatRadius()+21:92)
 const band=sets&&!showRail()?clamp((edge-top)*.36,39,82):0
 return {top,edge,band}
}
function riverGrid(d,n,sets=0){
 const {top,bottom,mid,hubH,rackX}=arena()
 const side=d%2===1
 const inside=538,outer=rackX+(showRail()&&skin==='silk'?47:30)
 const w=side?inside-outer:504
 const field=sideField(sets)
 const oppTop=centeredOpponent()?field.top+3:top+4
 const y1=side?field.top+field.band:d===2?oppTop:mid+hubH/2+15
 const y2=side?field.edge:d===2?mid-hubH/2-15:bottom-4
 const h=Math.max(30,y2-y1)
 const center=side?(d===1?1600-(inside+outer)/2:(inside+outer)/2):800
 // Allocate a complete row from the first discard. A second tile must not
 // move the first one. Phone sides read horizontally in the moon room.
 const spacious=tableH>=960
 const preferred=side?(w>325?5:4)-(spacious?1:0):spacious?6:7
 const max=side?8:14
 let cols=preferred,u=0
 for(let i=preferred;i<=max;i++){
  const unit=Math.min(68+16*extraRoom(),w/i,h/(Math.ceil(n/i)*1.22))
  if(unit>u*1.06){u=unit;cols=i}
 }
 const rows=Math.ceil(n/cols)
 const x0=center-u*cols/2+u*.5
 const reserved=Math.min(h,Math.max(2,rows)*u*1.22)
 const first=side?(y1+y2-reserved)/2+u*.61:d===2?y2-u*.61:y1+u*.61
 return {u,cols,rows,x0,first,y1,y2,inside,w,h}
}
function riverPositions(d,n,sets=0){
 const {u,cols,x0,first,y1,y2,inside,w,h}=riverGrid(d,n,sets)
 const angle=orientRiver(d)
 if(Math.abs(angle)===90){
  // Six across a normal seat, four or five when the Safari bars are open.
  // Add a parallel row on the cloth instead of balancing tiles atop tiles.
  const per=clamp(Math.round(h/53),3,6),rows=Math.ceil(n/per)
  const unit=Math.min(63,w/(1.22*Math.max(rows,2)),h/per)
  const start=(y1+y2-per*unit)*.5+unit*.5
  return Array.from({length:n},(_,j)=>{
   const x=inside-(Math.floor(j/per)+.5)*unit*1.22,y=start+j%per*unit
   return {cx:d===3?x:1600-x,cy:d===3?y:y1+y2-y,u:unit,angle}
  })
 }
 return Array.from({length:n},(_,j)=>{
  const x=x0+(j%cols)*u
  return {cx:angle===180?1600-x:x,cy:first+Math.floor(j/cols)*u*1.22*(d===2?-1:1),u,angle}
 })
}
function river(p,d,last){
 if(!p.river.length)return ''
 const layout=riverPositions(d,p.river.length,p.meld.length)
 return p.river.map((t,j)=>{
  const {cx,cy,u,angle}=layout[j]
  const recent=last&&j===p.river.length-1
  const fx=recent&&justDiscarded?' discarding toss'+d:''
  if(fx&&d!==0){
   const {rackX,mid}=arena()
   const rail=showRail()?rackX-54:(d===3?padL:padR)+110
   const x=d===2?800:d===3?rail:1600-rail
   const y=d===2?48:mid-48
   root.style.setProperty('--from-x',(x-cx).toFixed(1)+'px')
   root.style.setProperty('--from-y',(y-cy).toFixed(1)+'px')
  }
  const w=u*.973,h=u*1.195
  const shade=rect(-w/2,-h/2,w,h,u*.105,'#030c15','opacity=".58"')
  const face=faceAt(t,0,0,w,h)
  const mark=rect(-w/2,-h/2,w,h,u*.1,recent?'#ffba181a':'#ffd43355',edge(recent?'#ff8325':'#ffdd31',Math.min(4,u*.09))+(recent?'':' class="echo" opacity="0"'))
  const flag=recent?path('M'+(w*.06)+' '+(-h*.49)+'h'+(w*.43)+'v'+(w*.43)+'Z','#ec471c'):''
  return group('translate('+cx+' '+cy+')',group('',
   group('translate(.6 '+Math.min(u*.066,4)+') rotate('+angle+')',shade)+
   group('rotate('+angle+')',face+mark+flag),
   'class="discardTile'+fx+'" data-kind="'+t+'"'),'class="riverCard" data-side="'+d+'"')
 }).join('')
}

// The server state and table geometry determine the standing tiles and
// rivers. A tap changes just the hand and the matching discard highlights.
let drawnTable
function board(g){
 const view=JSON.stringify([geometry,skin,g.code,g.round,g.phase,g.direction,g.turn,g.left,g.me,
  g.players,g.log.at(-1),g.last,g.hand,g.offer,g.responded,g.phase==='ask'?g.actions:null,g.phase==='swap'?picks:null,demo&&$('.scenes')?.hidden])
 if(drawnTable?.view===view)return drawnTable.art
 const swapping=g.phase==='swap'||(g.phase==='choose'&&g.direction)
 const active=swapping||g.phase==='choose'?-1:(g.turn+4-g.me)%4
 const last=mostRecent(g)
 let content=''
 for(let i=0;i<4;i++){
  const p=g.players[i],d=(i+4-g.me)%4
  content+=racks(p,d,g)+river(p,d,last?.i===i)+seat(p,d,i,active===d)
 }
 const bx=Math.max(27,padL+20),by=compact()?35:48
 const guide=demo&&$('.scenes')?.hidden
 const badge=demo?group('translate('+bx+' '+by+')',
  rect(-9,-27,247,55,skin==='silk'?5:27,tint().dim,'opacity=".89"')+
  path(guide?'M10 -2H38M10 -9H38M13 7L24 15L35 7':'M10 7H38M10 14H38M13 -4L24 -12L35 -4','none',edge(tint().trim,3))+
  txt(51,9,guide?'展开底栏':'收起底栏',25,'#fffbea','sans-serif',630,'start')+
  txt(196,8,'演示',21,tint().light,'sans-serif',500)):
  group('translate('+bx+' '+by+')',rect(-9,-25,296,50,skin==='silk'?5:25,tint().dim,'opacity=".8"')+
  path('M10 0L26 -13L42 0V15H14V0M23 14V3H32V14','none',edge(tint().trim,3))+
  txt(54,9,g.code,26,'#fffbea','sans-serif',650,'start')+
  path('M216 -13V13','none',edge('#ffffff55',1.4))+
  txt(250,8,(g.round||1)+(g.rules?'/'+g.rules.rounds:'')+' 局',g.rules?18:21,tint().light,'sans-serif',500))
 content+=(swapping?swapBoard(g):compass(g,active,g.left,g.phase==='ask'))+badge
 drawnTable={view,art:content}
 return content
}

function ordered(g){
 let arr=g.hand.map((t,i)=>({t,i}))
 const drawn=g.log.length>0&&!g.log.at(-1)?.startsWith('换三张 · ')&&g.turn===g.me&&g.phase==='play'&&g.hand.length%3===2&&!g.afterPung&&!g.log.at(-1)?.startsWith(g.players[g.me].name+' 碰')
 const newTile=drawn?arr.pop():null
 if(sortOn)arr.sort((a,b)=>a.t-b.t)
 if(newTile)arr.push({...newTile,drawn:true})
 return arr
}
function cardLayout(g){
 const items=ordered(g),{step,y}=handMetrics()
 const {handWidth,extra}=ownSpacing(g)
 return items.map(({t,i,drawn},j)=>({i,t,x:(1600-handWidth+extra)/2+step*(j+.5)+(drawn?30:0),y}))
}
let raised=null
function cards(g,chosen){
 const {step,h,lift}=handMetrics()
 const id=[g.code,g.round,g.me,g.phase,g.hand.join(','),geometry,sortOn].join('|')
 const seen=raised?.id===id?raised.items:null
 raised={id,items:new Set()}
 return cardLayout(g).map(({t,i,x,y},order)=>{
 const on=g.phase==='swap'?picks.includes(i):g.phase==='choose'&&g.direction?i>=g.hand.length-3:i===chosen
 const off=g.phase==='swap'?!on&&!selectable(g,i):g.phase==='play'&&g.turn===g.me&&g.actions.some(a=>a.startsWith('打'))&&!g.actions.includes('打'+t)
 if(on)raised.items.add(i)
 const moving=seen&&!!on!==seen.has(i)?on?'tileLift':'tileSettle':''
 y-=on?lift:0
 const fx=motion==='deal'?'dealing deal'+order:motion==='swap'&&on?'swapping receive'+g.direction:motion==='draw'&&i===g.hand.length-1?'takeNew':moving
 const body=rect(-47,-52,98,134,10,'#000717','opacity=".48"')+rect(-47,-51,99,139,10,'#000717','opacity=".21"')+faceAt(t,0,0,98,139)+
   (on?rect(-47,-68,94,132,10,'#ffd7471c',edge('#ffbd37',5)):off?rect(-48,-69,96,136,10,'#0e244a4a'):'')
 return group('translate('+x+' '+y+') scale('+step/99+' '+h/139+')',group('',group('',body,fx?'class="'+fx+'"':'')+rect(-47,-68,94,132,10,'none','class="pushEdge"'),'class="grip"'),'data-hand="'+i+'"')
 }).join('')
}

const count = (h, t) => h.filter((v) => v === t).length;
function take(h, t, n = 1) {
  while (n--) h.splice(h.indexOf(t), 1);
}
function groups(h) {
  if (!h.length) return true;
  const t = h[0],
    rest = h.slice();
  if (count(h, t) >= 3) {
    take(rest, t, 3);
    if (groups(rest)) return true;
  }
  if (t % 9 > 6 || !h.includes(t + 1) || !h.includes(t + 2)) return false;
  const seq = h.slice(1);
  take(seq, t + 1);
  take(seq, t + 2);
  return groups(seq);
}
const defaultRoom = Object.freeze({
  rounds: 4, cumulative: true, cap: 3, self: "base",
  kong: true, transfer: true, refund: true, rob: true,
  pig: true, ready: true, roots: true, hook: true,
  bloom: true, cannon: true, sea: true
});
function score(p, extra, rules = defaultRoom, event = {}) {
  const h = [...p.hand, ...(extra === undefined ? [] : [extra])].sort(
    (a, b) => a - b,
  );
  if (
    h.length + 3 * p.meld.length !== 14 ||
    h.some((t) => suit(t) === p.missing)
  )
    return;
  const types = [...new Set(h)];
  const seven = h.length === 14 && types.every((t) => count(h, t) % 2 === 0);
  const pung =
    types.every((t) => [2, 3].includes(count(h, t))) &&
    types.filter((t) => count(h, t) === 2).length === 1;
  if (
    !seven &&
    !pung &&
    !types.some((t) => {
      if (count(h, t) < 2) return false;
      const r = h.slice();
      take(r, t, 2);
      return groups(r);
    })
  )
    return;
  const all = h.concat(p.meld.flatMap(m => Array(m.kind === "碰" ? 3 : 4).fill(m.t)));
  if (all.some(t => suit(t) === p.missing)) return;
  const pure = all.every(t => suit(t) === suit(h[0]));
  const roots = rules.roots ? [...new Set(all)].filter(t => count(all,t) === 4).length : 0;
  const name = seven ? (roots ? "龙七对" : "七对") : pung ? "碰碰胡" : "平胡";
  const parts = [name];
  let fan = seven ? 2 : pung ? 1 : 0;
  const plus = (s,n=1) => { parts.push(s); fan += n; };
  if (pure) { parts.unshift("清一色"); fan += 2; }
  if (roots) plus(roots+"根", roots);
  if (rules.hook && p.meld.length === 4) plus("金钩钓");
  if (event.rob) plus("抢杠胡");
  if (event.kong && !event.rob) {
    if (event.self && rules.bloom) plus("杠上花");
    if (!event.self && rules.cannon) plus("杠上炮");
  }
  if (event.last && rules.sea) plus(event.self ? "海底捞月" : "海底炮");
  if (event.self && rules.self === "fan") plus("自摸加番");
  const paidFan = Math.min(rules.cap, fan);
  return {name: parts.join("·"), fan, paidFan, points: 2 ** paidFan};
}

let audioCtx,master,musicBus,pulse,phr=0,motion='',justDiscarded=false,lastView,fxTimeout,broken=false
let sound=false,music=false,volume=65
const stored=key=>{try{return globalThis.localStorage?.getItem(key)}catch{return null}}
const persist=(key,value)=>{try{globalThis.localStorage?.setItem(key,value)}catch{}}
function audioReady(){
 try{
  const Device=globalThis.AudioContext||globalThis.webkitAudioContext
  if(!Device)return false
  if(!audioCtx){
   audioCtx=new Device()
   master=audioCtx.createGain();master.gain.value=.64*volume/100;master.connect(audioCtx.destination)
   musicBus=audioCtx.createGain();musicBus.gain.value=.28;musicBus.connect(master)
  }
  if(audioCtx.state!=='running')audioCtx.resume().catch(()=>{})
  return true
 }catch{return false}
}
function pluck(f,duration,amp,delay=0,bus=master,tone='sine'){
 if(!audioCtx||!bus||document.hidden)return
 const start=audioCtx.currentTime+delay,env=audioCtx.createGain(),osc=audioCtx.createOscillator()
 osc.type=tone;osc.frequency.value=f
 env.gain.setValueAtTime(.0001,start)
 env.gain.exponentialRampToValueAtTime(amp,start+.004)
 env.gain.exponentialRampToValueAtTime(.0001,start+duration)
 osc.connect(env);env.connect(bus);osc.start(start);osc.stop(start+duration+.01)
}
function clickTile(n=1,weight=1){
 if(!sound||!audioCtx||document.hidden)return
 for(let i=0;i<n;i++){
  const jitter=Math.random()*70,delay=i*.079
  pluck(715+jitter,.085,.34*weight,delay,master,'triangle')
  pluck(1830+jitter,.066,.12*weight,delay+.008)
  pluck(325+jitter,.115,.24*weight,delay+.017)
  pluck(1250+jitter,.041,.14*weight,delay+.022)
 }
}
function melody(){
 if(!music||!audioCtx||document.hidden)return
 const notes=[0,7,12,14,16,14,12,7,9,12,7,-1,4,7,9,-1,0,4,7,9,12,16,14,12,9,7,4,2,0,-1,-1,-1,12,9,7,4,2,7,4,-1,2,4,7,12,9,7,4,-1,9,12,14,19,16,12,7,4,7,4,2,-1,0,-1,-1,-1]
 const k=phr++%notes.length
 if(k%8===0){
  const bass=[147,110,123.47,98,110,147,123.47,147][k/8]
  pluck(bass,4.2,.35,0,musicBus);pluck(bass*1.5,3.1,.13,.34,musicBus)
 }
 if(notes[k]<0)return
 const f=293.665*2**(notes[k]/12)
 pluck(f,1.9,.26,0,musicBus);pluck(f*2.003,.81,.079,0,musicBus)
 pluck(f,1.6,.07,.265,musicBus)
}
function toggle(id){
 if(!audioReady())return toast('当前浏览器未提供音频')
 if(id==='sound'){sound=!sound;clickTile(2)}
 else if(id==='music'){
  music=!music;clearInterval(pulse);musicBus.gain.value=music ? .28 : 0
  if(music){melody();pulse=setInterval(melody,560)}
 }else{
  volume=Math.min(100,Math.max(0,volume+(id==='louder'?5:-5)))
  master.gain.value=.64*volume/100
  if(volume>0)pluck(587,.22,.22)
 }
 if(!demo)persist('bamboo-volume',String(volume))
 if(layer)pop(layer)
}
document.addEventListener?.('visibilitychange',()=>{
 if(document.hidden){if(audioCtx)audioCtx.suspend().catch(()=>{})}
 else if(audioCtx&&(sound||music))audioReady()
})
function shout(s){
 const f=$('.fx')
 clearTimeout(fxTimeout)
 f.textContent=s
 fxTimeout=setTimeout(()=>{f.textContent=''},780)
}
function effects(g){
 motion=''
 const prev=lastView
 const tail=g.log.at(-1)||''
 const stamp=[g.round,g.left,g.log.length,tail.split(' ')[1]].join('|')
 const discard=mostRecent(g)?[g.round,g.log.length,g.last.i,g.last.t].join('|'):''
 justDiscarded=!!(prev&&discard&&prev.discard!==discard)
 lastView={phase:g.phase,n:g.hand.length,stamp,round:g.round,discard}
 if(g.phase==='wait')return
 // Never cover a response tile with an earlier call, even during fast play.
 if(g.rob||justDiscarded){
  clearTimeout(fxTimeout)
  $('.fx').textContent=''
 }
 if(g.rob)return
 if(g.phase==='swap'&&prev?.phase!=='swap'){motion='deal';clickTile(5);return}
 if(prev?.phase==='swap'&&g.phase==='choose'){motion='swap';clickTile(3);return}
 if(g.phase==='play'&&prev?.phase==='choose')shout('开局')
 if(g.phase==='play'&&g.turn===g.me&&prev&&g.hand.length>prev.n&&!g.afterPung){motion='draw';clickTile(1,.55)}
 if(justDiscarded&&g.last.i===g.me)pointOfRelease(g)
 if(!prev||prev.stamp===stamp)return
 const event=tail.includes(' 胡了 · ')?(tail.includes(' · 自摸 · ')?'自摸':'胡'):tail.match(/ (暗杠|补杠|碰|杠)/)?.[1]
 if(event){
  shout(event);clickTile(2)
  const notes=event==='碰'?[440,660]:event.includes('杠')?[392,494,784]:[587,740,880,1174]
  if(sound)notes.forEach((f,i)=>pluck(f,.48,.12,i*.086))
 }else if(justDiscarded){
  if(!motion)motion='discard'
  clickTile()
 }
}

const validNick=s=>typeof s==='string'&&/^[\p{L}\p{N}_-]{1,10}$/u.test(s)
const validFace=a=>Number.isInteger(a)&&a>=0&&a<4
let savedNick=stored('bamboo-nick'),savedAvatar=stored('bamboo-avatar')
savedNick=validNick(savedNick)?savedNick:''
savedAvatar=typeof savedAvatar==='string'&&/^[0-3]$/.test(savedAvatar)?+savedAvatar:undefined
let draftFace=0,draftVersion=0,savingProfile=false
// A generated name is not a profile choice. Keep it separate so a
// collision may change its number, never a name the player has chosen.
const validGuest=name=>/^竹友[0-9]{2}$/.test(name)
let guestNick=stored('bamboo-guest')
if(!validGuest(guestNick))guestNick=''
function profileName(){
 if(savedNick)return savedNick
 if(guestNick)return guestNick
 if(demo)return '阿竹'
 guestNick='竹友'+(10+Math.floor(Math.random()*90))
 persist('bamboo-guest',guestNick)
 return guestNick
}
function rememberProfile(name,avatar,automatic){
 if(!validNick(name)||!validFace(avatar))return
 // A restored guest seat may have a different number from another room.
 // Never let it replace a custom nickname saved since that seat was taken.
 if(automatic&&validGuest(name)){
  guestNick=name;persist('bamboo-guest',name)
 }else{
  savedNick=name;persist('bamboo-nick',name)
 }
 savedAvatar=avatar;persist('bamboo-avatar',String(avatar))
}
function badge(){
 return portrait(savedAvatar??0)+'<span><b>我的资料</b><small>'+safe(profileName())+'</small></span>'
}
function drawChoices(){
 const names=['青衣女子','剑客','熊猫','银发姑娘']
 $('#avatarOptions').innerHTML=names.map((n,i)=>'<button class="avatarChoice" data-ui="avatar'+i+'" aria-label="'+n+'" aria-pressed="'+(draftFace===i)+'">'+portrait(i)+'</button>').join('')
}
function profileDialog(panel){
 const p=state?.players[state.me]
 draftFace=p?.avatar??savedAvatar??0
 draftVersion=state?.profileVersion??0
 panel.innerHTML='<div class="menu profileBox" role="dialog" aria-modal="true" aria-label="我的资料"><h3>我的资料</h3>'+
  '<label for="profileName">昵称<input id="profileName" placeholder="输入昵称" maxlength="10" autocomplete="nickname" autocapitalize="off" spellcheck="false" enterkeyhint="done"></label>'+
  '<div id="avatarOptions" role="group" aria-label="选择头像"></div><small id="profileHint" role="status">昵称限 1–10 个字，同桌可选相同头像</small>'+
  '<div class="navrow">'+btn('close','取消')+btn('saveProfile','保存','hot')+'</div></div>'
 $('#profileName').value=p?.name??profileName()
 if(!savedNick&&guestNick&&$('#profileName').value===guestNick){
  $('#profileName').onfocus=e=>{e.target.select?.();e.target.onfocus=null}
 }
 $('#profileName').oninput=()=>{
  const hint=$('#profileHint')
  if(hint.className==='problem'){
   hint.className='';hint.textContent='昵称限 1–10 个字，同桌可选相同头像'
  }
 }
 drawChoices()
}
function profileError(msg){
 if(layer!=='profile')return toast(msg)
 const hint=$('#profileHint')
 hint.setAttribute?.('role','alert')
 hint.textContent=msg;hint.className='problem'
}
function profileBusy(flag){
 savingProfile=flag
 if(layer==='profile'){
  const save=$('[data-ui="saveProfile"]')
  $('#profileName').disabled=flag
  for(const b of $('#overlay').querySelectorAll?.('.avatarChoice,[data-ui="close"]')||[])b.disabled=flag
  save.disabled=flag;save.textContent=flag?'保存中…':'保存'
 }
}
function saveProfile(){
 if(layer!=='profile'||savingProfile)return
 const name=$('#profileName').value.trim(),avatar=draftFace
 if(!validNick(name))return profileError('请填 1–10 个文字、数字、下划线或短横线')
 if(!validFace(avatar))return profileError('请选择头像')
 if(state?.players.some((p,i)=>i!==state.me&&p.name===name))return profileError('同桌昵称已被使用，请换一个')
 if(state&&!demo){
  if(broken)return profileError('正在重连，请稍后保存')
  if(state.profileVersion!==draftVersion)return profileError('资料已更新，请取消后重新打开')
  return api('profile',{name,avatar,profileVersion:draftVersion})
 }
 rememberProfile(name,avatar,!savedNick&&name===guestNick)
 if(state)applyProfile(state,state.players[state.me],name,avatar)
 pop('')
 if(state)render()
 else $('.profileTag').innerHTML=badge()
 toast('资料已保存')
}

const skinIcons={
 jade:'M3 21Q11 14 12 4Q3 5 6 14M8 19Q12 10 22 9Q19 19 8 19',
 moon:'M20 16A9 9 0 0 1 8 3A9.7 9.7 0 1 0 20 16M16 3V9M13 6H19',
 silk:'M12 2C7 6 7 14 12 19C17 14 17 6 12 2M12 20C4 20 2 13 2 8C8 9 9 11 12 20C20 20 22 13 22 8C16 9 15 11 12 20Z'
}
const signs={
 book:'M5 4H18A2 2 0 0 1 20 6V20H6A2 2 0 0 1 4 18V6A2 2 0 0 1 6 4M8 3V7M16 3V7M8 11H16M8 15H13',
 menu:'M3 6H7M11 6H21M3 18H13M17 18H21M7 6a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M13 18a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M3 12H21',
 audio:'M4 9H8L13 4V20L8 15H4V9M16 8Q20 12 16 16M19 5Q25 12 19 19',
 back:'M5 12H20M11 5L4 12L11 19'
}
function symbol(s){
 return '<svg class="tiny" viewBox="0 0 24 24" aria-hidden="true">'+path(s,'none',edge('currentColor',1.9))+'</svg>'
}
function looks(place){
 return '<div class="looks '+place+'" role="group" aria-label="牌桌风格">'+
  Object.entries(themes).map(([id,q])=>'<button type="button" data-ui="look-'+id+'" title="'+q.note+'" aria-pressed="'+(skin===id)+'">'+symbol(skinIcons[id])+'<span>'+q.title+(place==='choices'?'<small class="feature">'+q.note.split(' · ')[1]+'</small>':'')+'</span></button>').join('')+'</div>'
}
function setLook(key,redraw=true){
 if(!Object.hasOwn(themes,key))return
 skin=key
 root.setAttribute?.('data-skin',skin)
 document.querySelector?.('meta[name="theme-color"]')?.setAttribute('content',tint().dim)
 for(const b of root.querySelectorAll?.('[data-ui^="look-"]')||[])b.setAttribute('aria-pressed',String(b.dataset.ui==='look-'+skin))
 if(!redraw)return
 persist('zhuli-look',skin)
 cancelStroke()
 const zone=arena()
 root.style.setProperty('--hub-w',zone.hubW/16+'cqw')
 root.style.setProperty('--hub-h',zone.hubH/16+'cqw')
 positionSeats()
 if(state)render()
}
function loadLook(){
 let old
 try{old=JSON.parse(stored('bamboo-prefs')||'{}')?.night}catch{}
 const key=stored('zhuli-look')
 setLook(Object.hasOwn(themes,key)?key:old?'moon':defaultSkin,false)
}
function wordmark(){
 // Four original brush silhouettes, kept in the page for the same title on
 // iOS, Windows and Android even when none of the Chinese serif fonts match.
 const strokes=[
 'M23 5Q29 3 38 11L28 27L40 24Q48 21 51 30Q43 32 35 33L33 89Q28 97 25 88L24 35L21 36Q13 47 3 51Q19 27 23 5M61 1Q71 3 75 10L67 25Q80 24 90 20Q99 21 99 29L80 32Q84 34 82 42L82 79Q82 94 72 98Q63 87 55 83Q71 85 70 79L71 33L62 34Q55 44 45 48Q59 23 61 1',
 'M14 11Q20 9 26 13L70 8L78 5Q86 6 91 14L83 51Q80 59 74 54L56 55L55 66L74 64Q82 62 86 70L55 74L55 85L88 82Q95 83 98 92Q61 89 13 96Q5 95 3 87L44 85L44 75L22 78Q15 77 13 70L44 67L44 56L29 57Q22 62 20 52ZM27 21L28 32L44 30V19ZM55 18L56 29L74 27L75 16ZM29 39L30 50L44 49V38ZM56 37V48L72 46L73 35Z',
 'M16 11Q24 10 30 17Q31 73 3 91Q21 62 16 11M44 14Q53 13 58 20L55 78Q47 87 45 73ZM75 3Q87 3 90 12L89 90Q81 103 78 86Z',
 'M46 3Q55 -1 63 13L59 17L84 14Q94 12 98 21L25 27Q26 76 3 91Q17 60 13 17L22 20L51 18ZM35 29Q43 28 48 33L47 46L53 44Q60 47 58 52L47 53V56Q61 62 58 71Q53 72 46 63L46 92Q42 100 37 92L37 69Q30 80 18 84Q31 67 34 55L27 56L22 49L37 47ZM65 26Q74 25 78 30L77 43L87 41Q96 41 96 49L79 51Q88 70 103 76L93 84Q85 81 76 60L76 93Q70 101 67 93L68 65Q62 80 50 85Q62 68 65 53L60 53L57 46L68 44Z'
 ]
 return '<svg viewBox="-4 -4 500 113" aria-hidden="true">'+range(4,i=>group('translate('+i*114+' 0) skewX(-4)',path(strokes[i],'currentColor','fill-rule="evenodd"')))+
  group('translate(453 14) rotate(6)',rect(0,0,41,43,6,'#bd3021',edge('#ffe7a3',1.8))+txt(20.5,32,'蜀',28,'#fff3cd',serif,700))+'</svg><span class="announce">竹里川麻</span>'
}
// Only the creator sends rules, once. All seated clients read the server copy.
const roomOptions = [
 ['rounds','局数',[[1,'1 局'],[4,'4 局'],[8,'8 局'],[16,'16 局']]],
 ['cumulative','计分',[[true,'整场累计'],[false,'每局独立']]],
 ['cap','封顶',[[3,'3 番'],[4,'4 番'],[5,'5 番']]],
 ['self','自摸',[['base','加底 · 每家 +1 分'],['fan','加番 · 封顶前 +1 番']]]
]
const roomExtras = [
 [
  ['kong','刮风下雨','直杠 2，暗杠各 2，补杠各 1'],
  ['rob','抢杠胡','可抢补杠，胡牌加 1 番'],
  ['transfer','呼叫转移','杠后点炮，连杠分给胡家'],
  ['refund','退税','流局未听，退回未转移杠分'],
  ['pig','查花猪','缺门未清，付封顶分'],
  ['ready','查大叫','未听赔听牌者最高牌型分']
 ],
 [
  ['roots','根与龙七对','每根加 1 番，龙七对含根'],
  ['hook','金钩钓','碰杠四组后单钓加 1 番'],
  ['bloom','杠上花','杠后补牌自摸加 1 番'],
  ['cannon','杠上炮','杠后首张点炮加 1 番'],
  ['sea','海底','末张自摸或接炮加 1 番']
 ]
]
let draftRoom,roomTab=0
function loadRoom(){
 let prefs
 try{prefs=JSON.parse(stored('zhuli-room-rules'))}catch{}
 const room={...defaultRoom}
 for(const [key,,opts] of roomOptions)if(opts.some(([v])=>prefs?.[key]===v))room[key]=prefs[key]
 for(const [key] of roomExtras.flat())if(typeof prefs?.[key]==='boolean')room[key]=prefs[key]
 return room
}
const blockedRule=(r,key)=>key==='cumulative'?r.rounds===1:!r.kong&&['transfer','refund'].includes(key)
function chosenRules(r){
 const out={...r}
 for(const k of ['cumulative','transfer','refund'])if(blockedRule(r,k))out[k]=false
 return out
}
function roomSummary(r){
 return r.rounds+' 局'+(r.cumulative?'累计':'独立')+' · '+r.cap+' 番封顶 · 自摸'+(r.self==='fan'?'加番':'加底')
}
function roomCard(r){
 const list=roomExtras.flat()
 return '<div class="roomCard"><b>'+roomSummary(r)+'</b><div>换三张 · 定缺 · 一炮多响</div>'+
  [true,false].map(on=>{
    const names=list.filter(([k])=>r[k]===on).map(([,n])=>n)
    return names.length?'<div><em>'+(on?'开启':'关闭')+'</em>'+names.join('、')+'</div>':''
  }).join('')+'</div>'
}
function roomEditor(panel){
 const r=chosenRules(draftRoom)
 const choice=(key,label,on,disabled=false,cls='')=>'<button type="button" class="'+cls+'" data-ui="cfg-'+key+'" aria-pressed="'+on+'"'+(disabled?' disabled':'')+'>'+label+'</button>'
 const nav=['基本设置','杠与流局','番种加成'].map((name,i)=>choice('page-'+i,name,i===roomTab)).join('')
 let body
 if(roomTab===0){
  body=roomOptions.map(([key,label,options])=>'<div class="optionRow"><b>'+label+'</b><div>'+
   options.map(([v,t],i)=>choice(key+'-'+i,t,r[key]===v,blockedRule(r,key))).join('')+'</div></div>').join('')
 }else{
  body=roomExtras[roomTab-1].map(([key,label,note])=>{
   const locked=blockedRule(r,key)
   return choice(key,'<span><b>'+label+'</b><small>'+(locked?'需先开启刮风下雨':note)+'</small></span><i aria-hidden="true"></i>',r[key],locked,'flag')
  }).join('')
  if(roomTab===2)body+='<div class="fixedFans">平胡 0 番 · 碰碰胡 1 番<br>七对 2 番 · 清一色加 2 番</div>'
 }
 panel.innerHTML='<div class="menu setupBox" role="dialog" aria-modal="true" aria-label="创建好友房">'+
  '<div class="setupTop"><div><h3>创建好友房</h3><small>'+roomSummary(r)+'</small></div>'+
  btn('close','取消')+btn('confirmRoom','确认建房','hot')+'</div>'+
  '<div class="setupBody"><div class="categories">'+nav+btn('cfg-default','恢复默认')+'</div>'+
  '<div class="options '+(roomTab?'checks':'')+'">'+body+'</div></div></div>'
}
function setRoomOption(id){
 const [,key,index]=id.split('-')
 if(key==='page')roomTab=+index
 else if(key==='default'){draftRoom={...defaultRoom};roomTab=0}
 else if(!blockedRule(draftRoom,key)){
  const group=roomOptions.find(([k])=>k===key)
  if(group)draftRoom[key]=group[2][+index][0]
  else if(roomExtras.flat().some(([k])=>k===key))draftRoom[key]=!draftRoom[key]
 }
 roomEditor($('#overlay'))
 const el=$('[data-ui="'+id+'"]')
 if(el&&!el.disabled)el.focus?.({preventScroll:true})
}

function lobby(){
 lastView=null;raised=null;launched=null;previousHand=null;drawnTable=null
 const entry=demo?
  btn('wait','入座试一局','hot mainChoice')+
  '<div class="navrow">'+btn('play','直达牌桌')+btn('rules','玩法')+btn('tiles','看牌面')+'</div>':
  `<button class="hot" id="create">创建房间</button><div class="navrow joincode"><input aria-label="房间码" id="code" maxlength="8" placeholder="8 位房间码" autocomplete="off" inputmode="numeric" enterkeyhint="go" pattern="[1-9][0-9]{7}"><button id="join">加入</button></div><div class="navrow">${btn('rules','玩法','smallBtn')}${btn('practice','试一局','smallBtn')}<div id="resume"></div></div>`
 $('#desk').innerHTML=svg(defs())+`<div class="salon"><div class="soundspot">${btn('profile',badge(),'profileTag')}${btn('audio',symbol(signs.audio)+'声音')}${demo&&root.dataset?.live?'<a class="backLive" href="/">回好友房</a>':''}</div>${looks('foyer')}<div class="brand"><h1>${wordmark()}</h1><div class="smallline">四人好友房　·　血战到底</div>${entry}</div></div>`
 if(!demo){
  const input=$('#code')
  input.value=code
  const targetRoom=()=>root.toggleAttribute('data-invited',/^[1-9]\d{7}$/.test(input.value.trim()))
  input.oninput=targetRoom
  input.onpaste=e=>{
   const clip=e.clipboardData?.getData('text')?.trim()
   if(!clip)return
   let part=clip.replace(/[\s-]/g,'')
   if(/^https?:\/\//i.test(clip)){
    try{
     const url=new URL(clip)
     if(url.origin!==location.origin||url.pathname!=='/')return
     part=url.hash.slice(1)
    }catch{return}
   }
   if(!/^[1-9]\d{7}$/.test(part))return
   e.preventDefault();input.value=part;targetRoom()
  }
  targetRoom()
  $('#create').onclick=()=>{
   draftRoom=loadRoom()
   roomTab=0
   pop('setup')
  }
  $('#join').onclick=()=>{
   code=$('#code').value.trim()
   if(!/^[1-9]\d{7}$/.test(code)){input.focus?.();return toast('请输入 8 位房间码')}
   api(token()?'state':'join')
  }
  const recent=stored('recent')
  if(recent&&!code&&stored('bamboo-'+recent)){
   $('#resume').innerHTML='<button class="smallBtn">回桌</button>'
   $('#resume button').onclick=()=>{code=recent;api('state')}
  }
 }
}
const portrait=(i,cls='')=>`<i aria-hidden="true" class="portrait p${i} ${cls}"></i>`
const signed = n=>n>0?'+'+n:String(n)
function netCell(n,label){
 return '<strong class="'+(n<0?'neg':'')+'"><i>'+label+'</i>'+signed(n)+'</strong>'
}
function roster(g,waiting,title,seats){
 const countReady=g.players.filter(q=>waiting?q.ready:q.again).length
 const cumulative=!!g.rules?.cumulative
 const ranked=g.final&&(cumulative||g.rules.rounds===1)
 const order=[0,1,2,3]
 const result=i=>cumulative?g.players[i].total:g.players[i].points
 if(ranked)order.sort((a,b)=>result(b)-result(a))
 const list=order.map(i=>{
  const q=g.players[i]
  if(waiting&&!q&&!demo)return '<div class="guest empty"><button class="openSeat" data-ui="openSeat" aria-label="邀请好友入座，第 '+(i+1)+' 席"><i aria-hidden="true" class="portrait vacant">＋</i><span>第 '+(i+1)+' 席</span><small>邀请入座　›</small></button></div>'
  const status=waiting?(q?(q.online?'':'离线 · ')+(q.ready?'已准备':'未准备'):'等人加入'):(q.again?'等待续局':q.won||q.finish||'未胡')
  const rank=ranked?'<b class="place">'+(1+order.filter(j=>result(j)>result(i)).length)+'</b>':''
  const person=q?(i===g.me?btn('profile',portrait(q.avatar??i)+'<span class="announce">我的资料</span>','guestFace'):portrait(q.avatar??i)):'<i class="portrait vacant" aria-hidden="true">＋</i>'
  const scores=waiting?'':netCell(q.points,'本局')+(cumulative?netCell(q.total,'累计'):'')
  return '<div class="guest">'+rank+person+'<span>'+safe(q?.name||'空位')+(i===g.me?'（我）':'')+'</span><small class="'+(q?.ready&&waiting||!waiting&&q?.again?'good':'')+'">'+safe(status)+'</small>'+scores+'</div>'
 }).join('')
 const me=g.players[g.me]
 const corner=waiting?(demo?btn('home','离桌'):btn('leaveConfirm','离桌')):btn('home','返回大厅')
 const actions=waiting?
  (demo?btn('rules','玩法'):btn('rules','本桌房规')+btn('invite','邀请好友'))+(me.ready?action('取消准备','取消准备'):action('准备','准备','hot')):
  btn('ledger','得分明细')+btn('book','牌局记录')+(g.final?btn('history','各局战绩','hot'):btn(me.again?'noVote':'vote',me.again?'取消续局':'再来一局',me.again?'':'hot'))
 const progress=g.rules?(g.round||1)+' / '+g.rules.rounds+' 局':'第 '+(g.round||1)+' 局'
 const stage=waiting?(g.rules?g.rules.rounds+' 局 · ':'')+countReady+'/4 已准备':(countReady?countReady+'/4 续局':progress)
 const sub=waiting?title:g.final?(ranked?'本场结算 · 排名':'本场结算 · 单局计分'):g.players.filter(q=>q.won).length>=3?'本局结算 · 三家已胡':'本局结算 · 牌墙已空'
 const stamp=[g.code,g.phase,g.me,g.round||1,skin].join('/')
 const venue=btn('theme',symbol(skinIcons[skin])+tint().title+' '+symbol('M19 11a7 7 0 0 0-12-5L4 9m0 0V4m0 5h5m-4 4a7 7 0 0 0 12 5l3-3m0 0v5m0-5h-5'),'venue')
 const same=$('.summary')?.getAttribute?.('data-room')===stamp
 const cap='<h2>'+sub+'</h2><small>'+stage+'</small>'
 if(!same){
  $('#desk').innerHTML=svg(defs())+`<div class="salon summary" data-room="${stamp}">${venue}<div class="soundspot">${corner}${btn('profile','我的资料')}${btn('audio','声音')}</div><div class="bamboo"><div class="cap">${cap}</div><div class="announce" aria-live="polite">${seats}</div><div class="guestList${waiting?'':' scoreList'}">${list}</div><div class="navrow rosterActions">${actions}</div></div></div>`
 }
 // A ready signal updates just the list and counter. Keep the action row mounted
 // when another guest joins so an in-progress tap still lands on the same button.
 for(const [selector,source] of [['.cap',cap],['.announce',seats],['.guestList',list],['.rosterActions',actions]]){
  const node=$('.summary '+selector)
  if(!node||node._drawn===source)continue
  if(same)node.innerHTML=source
  node._drawn=source
 }
}
function bills(g,entries){
 const me=g.me
 const who=k=>safe(g.players[k].name)+(k===me?'（我）':'')
 return entries.map((e,i)=>{
  const delta=e.winner===me?e.payers.length*e.amount:e.payers.includes(me)?-e.amount:0
  const win=!e.kind||e.kind==='胡牌'
  const item=win?(e.self?'自摸':'胡牌')+' · '+safe(e.name):safe(e.kind)+(e.source?' · '+safe(e.source):'')
  const fans=e.fan==null?'':e.fan+' 番'+(e.fan!==e.paidFan?'（封顶 '+e.paidFan+' 番）':'')+' · '
  const math=win?fans+'牌型 '+e.base+' 分'+((e.add??Number(e.self))?' + 自摸 1 分':''):e.transferred?'已转给胡家':''
  return '<div class="bill"><b>'+ (i+1)+'　'+who(e.winner)+' · '+item+'</b><span class="'+(delta<0?'neg':'')+'">我 '+signed(delta)+'</span><small>'+e.payers.map(who).join('、')+(win&&!e.self?' 点炮':e.payers.length>1?' 各':'')+'付 '+e.amount+' 分'+(math?'　'+math:'')+'</small></div>'
 }).join('')||'本局没有分数变动。'
}
function ledgerView(g){
 const q=g.players[g.me]
 return '<div class="read">'+bills(g,g.ledger||[])+'</div>'+line('本局我的得分',signed(q.points)+(q.total!=null?'　累计 '+signed(q.total):''))
}
function historyView(g){
 const rows=[...(g.history||[]),{round:g.round,scores:g.players.map(p=>p.points),ledger:g.ledger}]
 const numbers=(items)=>items.map(v=>'<b class="'+(v<0?'neg':'')+'">'+signed(v)+'</b>').join('')
 const head='<div class="scoreGrid"><b>局次</b>'+g.players.map((p,i)=>'<span>'+safe(p.name)+(i===g.me?'（我）':'')+'</span>').join('')+'</div>'
 const foot=g.rules.cumulative?'<div class="scoreGrid overall"><b>累计</b>'+numbers(g.players.map(p=>p.total))+'</div>':''
 const body=rows.map(row=>'<details><summary class="scoreGrid"><b>第 '+row.round+' 局</b>'+numbers(row.scores)+'</summary>'+bills(g,row.ledger)+'</details>').join('')
 return '<div class="read">'+head+foot+body+'<small>点开任意一局查看逐笔收支</small></div>'
}

function portraits(g){
 return '<div class="boardFaces">'+range(4,i=>{
  const d=(i-g.me+4)%4,p=g.players[i]
  return portrait(p.avatar??i,'at'+d+(i===0?' banker':'')+(i===g.turn&&['play','ask'].includes(g.phase)?' lit':''))
 })+'<button class="selfEdit at0" data-ui="profile" aria-label="我的资料"></button></div>'
}

let picks=[]
const sameSuit=(hand,i,j)=>suit(hand[i])===suit(hand[j])
const swapKey=indices=>'换'+[...indices].sort((a,b)=>a-b).join(',')
const groupSize=(hand,i)=>hand.filter((_,j)=>sameSuit(hand,i,j)).length
function selectable(g,i){
 return !g.offer?.length && (picks.includes(i) || (picks.length<3 &&
  (!picks.length||sameSuit(g.hand,i,picks[0]))&&groupSize(g.hand,i)>=3))
}
function selectOffer(i){
 const g=state
 if(g.offer?.length)return
 if(picks.includes(i))picks=picks.filter(k=>k!==i)
 else if(selectable(g,i))picks.push(i)
 else return toast(picks.length===3?'已选满，点已选牌即可取消':groupSize(g.hand,i)<3?'这门不足三张':'请选择同一花色')
 render()
}
function swapBoard(g){
 const locked=g.offer?.length, waiting=g.phase==='swap'
 const taken=waiting?picks.map(k=>g.hand[k]):g.hand.slice(-3)
 const ready=g.players.filter(q=>q.locked).length
 const target=['','下家','对家','上家'][g.direction]
 const from=['','上家','对家','下家'][g.direction]
 const head=waiting?'换三张':'选定缺门'
 const desc=waiting?(locked?'已确认 · 等待其他人 '+ready+'/4':'选择同花色的三张牌　'+picks.length+'/3'):g.actions.length?'换给'+target+' · 金边来自'+from:'已定缺 · 等待其他玩家'
 const {span,mid}=arena(),c=tint()
 const low=span<333,scale=low?Math.min(1,(span-2)/155):Math.min(1.23,(span-25)/335)
 const cx=low&&!waiting?Math.min(800,857-padR):800
 const slots=range(3,j=>group('translate('+((j-1)*106)+' 0)',
  rect(-47,-62,94,124,11,'#061019','fill-opacity=".47" '+edge(c.trim+'88',2))+
  (taken[j]==null?path('M-13 0H13M0 -13V13','none',edge(c.light+'99',3)):faceAt(taken[j],0,0,88,117))))
 const words=group('translate('+(low?-163:0)+' 0)',txt(0,low?-3:-96,head,low?38:51,c.trim,serif,800)+
  txt(0,low?39:126,desc,low?23:28,'#fff9e9','sans-serif',500))
 const visuals=group(low?'translate(159 0) scale(.84)':'translate(0 3)',slots)
 return group('translate('+cx+' '+mid+') scale('+scale+')',
  words+visuals,'class="swapTray"')
}

const root=document.getElementById('jade')
const $=q=>root.querySelector(q)
const svg=content=>`<svg class="art" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 1600 ${tableH}" role="img" aria-label="四人川麻牌桌，自己在下方，逆时针行牌">${content}</svg>`
const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const btn=(a,text,cls='')=>`<button data-ui="${a}" class="${cls}">${text}</button>`
const action=(a,text,cls='')=>`<button data-a="${a}" class="${cls}">${text}</button>`
const line=(t,v)=>`<div class="line"><span>${t}</span><b>${v}</b></div>`
const caption=a=>a==='胡'&&state?.rob?'抢杠胡':a.startsWith('缺')?'缺'+'万筒条'[a[1]]:a.length>2&&a.includes('杠')?a.slice(0,2)+' '+label(+a.slice(2)):a
let sortOn=true,hints=true,state,selected,toastTimer,layer='',page=0,bookOrigin=''
function toast(s){
 $('.toast').textContent=s
 clearTimeout(toastTimer)
 toastTimer=setTimeout(()=>$('.toast').textContent='',2000)
}
function waits(g,idx){
 const p=g.players[g.me],hand=g.hand.filter((t,i)=>i!==idx)
 if(hand.length%3!==1||hand.some(t=>suit(t)===p.missing))return []
 const known=[...g.hand,...g.players.flatMap(q=>q.river.concat(q.meld.flatMap(m=>m.t==null?[]:Array(m.kind==='碰'?3:4).fill(m.t))))]
 const list=[]
 for(let t=0;t<27;t++)if(score({...p,hand},t)&&count(known,t)<4)list.push(label(t)+'×'+(4-count(known,t)))
 return list
}


// This panel only uses public discards already visible at the table.
let readerSeat=-1
function riverPanel(g,only=-1){
 const last=mostRecent(g)
 const rows=range(4,d=>{
  const i=(g.me+d)%4,q=g.players[i]
  if(!q||(only>=0&&d!==only))return ''
  const tiles=q.river.map((t,j)=>{
   const now=last?.i===i&&j===q.river.length-1
   return '<svg class="'+(now?'newest':'past')+'" viewBox="0 0 80 111" role="img" aria-label="'+label(t)+(now?' 最近打出':'')+'">'+use('z'+t,'')+'</svg>'
  }).join('')
  const who=['自己','下家','对家','上家'][d]
  const melds=q.meld.map(m=>safe(m.kind)+(m.kind==='暗杠'||m.t==null?'':' '+label(m.t))).join('　')
  const count=q.river.length+' 张'
  const detail=only>=0?'<small>'+count+'</small>':btn('river'+d,count+'　放大','zoomSeat')
  return '<section class="publicRow"><div><b>'+who+' · '+safe(q.name)+'</b>'+detail+'</div><div class="publicTiles">'+(tiles||'<small>暂未出牌</small>')+'</div>'+(melds?'<small class="shownSets">'+melds+'</small>':'')+'</section>'
 })
 return '<div class="read riverView'+(only>=0?' oneSeat':'')+'">'+rows+'</div>'
}
const isSelfKong=a=>/^(暗杠|补杠)\d+$/.test(a)
function actionRow(g){
 const more=g.actions.filter(a=>!a.startsWith('打'))
 const kongs=more.filter(isSelfKong)
 const visible=kongs.length>1?more.filter(a=>!isSelfKong(a)):more
 return visible.map(a=>action(a,caption(a),a==='胡'||a==='自摸'?'win':a==='过'?'':'hot')).join('')+
   (kongs.length>1?btn('chooseKong','选杠','hot'):'')
}
function pop(k,keep=false){
 if(k)cancelStroke()
 if(/^river[0-3]$/.test(k)){readerSeat=+k.at(-1);k='river'}
 else if(k==='river'&&!keep)readerSeat=-1
 const prior=layer
 layer=k
 const panel=$('#overlay');panel.hidden=!k
 $('#desk').inert=!!k
 if(demo&&$('.scenes'))$('.scenes').inert=k==='profile'
 if(!k){bookOrigin='';panel.innerHTML='';return}
 if(k==='setup')return roomEditor(panel)
 if(k==='profile'){
  if(!keep||prior!==k)profileDialog(panel)
  return
 }
 const names={device:'手机实测',menu:'牌桌设置',audio:'声音',book:'牌局记录',river:'牌河大图',chooseKong:'选择杠牌',rules:state?.rules?'本桌房规':'血战到底',tiles:'万 · 筒 · 条',waiting:'可听的牌',invite:'邀请好友',ledger:'得分明细',history:'各局战绩',leaveConfirm:'要离开房间吗？'}
 let body=''
 if(k==='menu')body=looks('choices')+line('自动理牌',btn('sort',sortOn?'开':'关'))+line('听牌提示',btn('hint',hints?'开':'关'))+'<div class="navrow">'+btn('profile','我的资料')+btn('audio','声音')+btn('rules',state?.rules?'本桌房规':'玩法')+btn('tiles','看牌面')+'</div>'
 if(k==='audio'){
  body=line('牌桌音效',btn('sound',sound?'开':'关'))+line('背景音乐',btn('music',music?'开':'关'))+'<div class="navrow">'+btn('softer','音量 −')+'<span class="gauge">'+volume+'%</span>'+btn('louder','音量 ＋')+'</div>'
 }
 if(k==='book')body='<div class="read">'+(state.rules?'<b>第 '+state.round+' / '+state.rules.rounds+' 局　'+roomSummary(state.rules)+'</b>':'')+state.players.map(p=>line(safe(p.name)+' · '+(p.online?'在线':'离线'),safe(p.won||'手牌 '+p.n+' 张')+'　'+p.points+' 分'+(p.total!=null?' · 累计 '+signed(p.total):''))).join('')+'<br>'+safe([...state.log].reverse().join('\n')||'本局还没有出牌')+'</div>'
 if(k==='river')body=riverPanel(state,readerSeat)
 if(k==='chooseKong')body='<div class="waitChoices">'+state.actions.filter(isSelfKong).map(a=>{
  const t=Number(a.slice(2))
  return action(a,'<svg viewBox="0 0 80 111" aria-hidden="true">'+use('z'+t,'')+'</svg><b>'+caption(a)+'</b>','waitTile')
 }).join('')+'</div>'
 if(k==='rules')body='<div class="read">'+(state?.rules?roomCard(state.rules):'')+safe(rules)+'</div>'
 if(k==='device'&&demo)body=deviceView()
 if(k==='ledger')body=ledgerView(state)
 const expanded=k==='history'&&keep&&prior===k?
  Array.from(panel.querySelectorAll?.('details')||[],el=>el.open):[]
 if(k==='history')body=historyView(state)
 if(k==='leaveConfirm')body='<div class="read">离开后会释放座位，重新加入需要有空位。</div><div class="navrow">'+btn('leave','确认离开','win')+'</div>'
 if(k==='invite'&&!demo)body=inviteView()
 if(k==='waiting'){
  const choices=waits(state,selected).map(mark=>{
   const [name,n]=mark.split('×')
   const t='万筒条'.indexOf(name[1])*9+Number(name[0])-1
   return '<div class="waitTile"><svg viewBox="0 0 80 111" aria-label="'+name+'">'+use('z'+t,'')+'</svg><b>'+name+' × '+n+'</b></div>'
  })
  body='<div class="read"><div class="waitChoices">'+choices.join('')+'</div><small>未见张数已扣除自己的手牌和公开牌，也可能在其他人手里。</small></div>'
 }
 if(k==='tiles')body='<div class="sample">'+range(27,i=>`<svg viewBox="0 0 80 111" aria-label="${label(i)}">${use('z'+i,'')}</svg>`)+'</div>'
 const scroll=keep&&prior===k?$('.read')?.scrollTop:0
 const more=k==='ledger'&&state.rules?btn('history','各局战绩'):k==='book'?btn('river','牌河大图'):k==='river'&&readerSeat>=0?btn('river','看四家'):''
 const cap='<div class="menuCap"><h3>'+names[k]+'</h3>'+more+btn('close','返回','hot')+'</div>'
 panel.innerHTML=`<div class="menu ${k}Box" role="dialog" aria-label="${names[k]}" aria-modal="true">${cap}${body}</div>`
 if(expanded.length)panel.querySelectorAll('details').forEach((el,i)=>{el.open=expanded[i]})
 if(scroll&&$('.read'))$('.read').scrollTop=scroll
}


// Match the confirmed hand to its previous physical slots. Remove only
// the copy that actually flew out. There can be four copies of one tile.
let previousHand=null
function bridgeHand(g,layout){
 const key=[g.code,g.round,g.me,geometry,skin].join('|')
 const prior=previousHand
 previousHand={key,layout}
 const gone=releasedIndex
 releasedIndex=-1
 if(gone<0||!prior||prior.key!==key||prior.layout.length!==layout.length+1||
    !globalThis.matchMedia?.('(prefers-reduced-motion: no-preference)').matches)return
 const before=prior.layout.filter(v=>v.i!==gone)
 const step=handMetrics().step
 for(const item of layout){
  const j=before.findIndex(v=>v.t===item.t)
  if(j<0)continue
  const [from]=before.splice(j,1)
  const dx=(from.x-item.x)*99/step
  if(Math.abs(dx)<1)continue
  const el=$('[data-hand="'+item.i+'"] .grip')
  const far=Math.abs(dx)>135
  // The last draw sometimes slides past several tiles after auto-sorting.
  // Lift it slightly so the eye can follow it into its new slot.
  const frames=[{transform:'translateX('+dx.toFixed(2)+'px)'}]
  if(far)frames.push({transform:'translate('+(dx*.46).toFixed(2)+'px,-18px)',offset:.48})
  frames.push({transform:'translate(0,0)'})
  el?.animate?.(frames,{duration:far?227:158,easing:'cubic-bezier(.21,.68,.32,1)'})
 }
}

// Retain the tablecloth, vector tile library and stable touch targets between
// actions. Replacing a pressed button between taps can lose the second tap on iOS.
function mountTable(g,art,faces,buttons,ui,announce){
 const key=geometry+skin
 const field=$('.fieldLayer')
 const layers=[['.fieldLayer',art],['.handLayer',faces],['.portraitLayer',portraits(g)],
  ['.keyLayer',buttons],['.moveLayer',ui],['.boardInfo',announce]]
 const same=field?.getAttribute?.('data-table')===key
 if(!same){
  const bg=group('translate(0 '+(-bleedT)+') scale(1 '+((tableH+bleedT+bleedB)/750)+')',felt())
  const scene=defs()+bg+group('',art,'class="fieldLayer" data-table="'+key+'"')+group('',faces,'class="handLayer"')
  const toggle=demo?'<button class="sceneSwitch" data-ui="toggleScenes" aria-label="'+($('.scenes')?.hidden?'展开底栏':'收起底栏')+'"></button>':''
  const controls=toggle+'<div class="controls">'+btn('book',symbol(signs.book)+'记录')+btn('menu',symbol(signs.menu)+'设置')+'</div>'
  $('#desk').innerHTML=svg(scene)+'<div class="portraitLayer">'+layers[2][1]+'</div>'+
   '<div class="boardInfo announce" aria-live="polite">'+announce+'</div>'+controls+
   '<div class="keyLayer">'+buttons+'</div><div class="moveLayer">'+ui+'</div>'
 }
 for(const [selector,source] of layers){
  const node=$(selector)
  const signature=selector==='.keyLayer'?source.replaceAll('aria-pressed="true"','aria-pressed="false"'):source
  if(!node||node._drawn===signature)continue
  if(same)node.innerHTML=source
  node._drawn=signature
 }
 const focus=g.hand[selected]
 for(const tile of root.querySelectorAll?.('.discardTile[data-kind]')||[]){
  tile.classList.toggle('match',Number(tile.dataset.kind)===focus)
 }
 const step=handMetrics().step,layout=cardLayout(g)
 bridgeHand(g,layout)
 for(const {x,i} of layout){
  const key=$('[data-pick="'+i+'"]')
  const left=(x-step/2)/16+'%'
  if(key.style.left!==left)key.style.left=left
  const mark=g.phase==='swap'?picks.includes(i):i===selected
  if(key.getAttribute?.('aria-pressed')!==String(mark))key.setAttribute?.('aria-pressed',String(mark))
 }
}

function render(){
 const g=state,p=g.players[g.me],phase=g.phase

 if(stroke&&!canThrow(stroke.i))cancelStroke()
 if(layer&&layer!=='profile'&&(
    phase!=='wait'&&['invite','leaveConfirm'].includes(layer)||
    phase!=='end'&&['ledger','history'].includes(layer)||
    layer==='chooseKong'&&!g.actions.some(isSelfKong)||
    (phase==='end'&&lastView?.phase!=='end')||
    (phase==='swap'&&lastView?.phase!=='swap')||
    layer==='waiting'&&(!['play','ask'].includes(phase)||p.won||!waits(g,selected).length)
 ))pop('')
 effects(g)
 const w=phase==='wait',end=phase==='end',can=g.actions.some(a=>a.startsWith('打'))
 const swap=phase==='swap',locked=!!g.offer?.length
 if(!swap)picks=[]
 else if(locked)picks=g.offer.slice()
 const title=swap?(locked?'等待其他人换牌':'换三张'):w?'好友房 · '+g.code:end?'本局结算':p.won?'已胡 · 观战':phase==='choose'?g.actions.length?'请选择缺门':'等待定缺':phase==='ask'?g.players[g.turn].name+(g.rob?' 补杠 ':' 打出 ')+label(g.last.t):can?'轮到你出牌':'等待'+g.players[g.turn].name+'出牌'
 const desc=q=>q?[q.name,q.online?'':'离线',swap?q.locked?'已确认':'换牌中':w?q.ready?'已准备':'未准备':q.missing==null?q.chosen?'已选':'定缺中':'缺'+'万筒条'[q.missing],q.won||''].join(' '):'等待加入'
 const seats=range(4,i=>`<div class="seat">${safe(desc(g.players[i]))}</div>`)
 if(w||end){
 roster(g,w,title,seats)
 }else{
 const art=board(g),faces=cards(g,selected)
 // In browsers the selected state is patched without replacing the hit area.
 const pressed=i=>swap?picks.includes(i):i===selected
 const buttons=cardLayout(g).map(({i,t})=>`<button class="handKey" data-pick="${i}" aria-label="${label(t)}" aria-pressed="${pressed(i)}" ${(swap?!locked:g.actions.includes('打'+t))?'':'disabled'}></button>`).join('')
 let moves=swap?locked?'':btn('resetSwap','重选')+(picks.length===3?action(swapKey(picks),'确认换牌','hot'):'<button disabled>确认换牌</button>'):actionRow(g)
 if(demo&&phase==='play'&&g.turn!==g.me&&!g.pendingDemo)moves=btn('step',p.won?'观战 · 下一手':'下一手','hot')
 if(selected!=null&&can)moves=action('打'+g.hand[selected],'打出 '+label(g.hand[selected]),'hot')+btn('undo','重选')
 const absent=g.players.filter(q=>!q.online&&!q.won)
 const shortName=q=>[...q.name].slice(0,4).join('')+([...q.name].length>4?'…':'')
 const who=absent.length?absent.length===1?shortName(absent[0])+' 离线':absent.length+' 人离线':''
 const missing=can&&g.hand.some(t=>suit(t)===p.missing)
 const info=safe(can?(missing?'先出缺门 · '+('万筒条'[p.missing]):'点选或上滑出牌'):p.won?'已胡 · 观战':g.responded?'已回应，等待其他人':who||(phase==='play'?'等待'+shortName(g.players[g.turn])+'出牌':phase==='ask'?'等待回应':title))
 const listen=hints&&!swap&&!p.won&&phase!=='choose'?waits(g,selected):[]
 const hint=listen.length===1?listen[0]:listen.length+' 种牌'
 let tip=listen.length?`<button class="tips" data-ui="waiting">听　${hint} ›</button>`:''
 if(can&&missing&&!listen.length&&moves)tip='<div class="tips">先打完'+('万筒条'[p.missing])+'</div>'
 if(phase==='ask'&&moves&&tableH>530)tip=`<div class="tips">${safe(shortName(g.players[g.turn]))} · ${label(g.last.t)}</div>`
 if(phase==='choose'&&!g.direction&&moves)tip=`<div class="tips">${title}</div>`
 const shortcut=!swap&&phase!=='choose'?'<button class="readRiver" aria-label="放大查看四家出牌" data-ui="river"></button>':''
 const dragHint=can?'<div class="stat dragHint" hidden></div>':''
 const tools=shortcut+tip+dragHint+(moves?'<div class="move'+(phase==='ask'?(g.actions.length===4?' askMoves fourMoves':' askMoves'):'')+'">'+moves+'</div>':'<div class="stat">'+info+'</div>')
 mountTable(g,art,faces,buttons,tools,'<h2>'+safe(title)+'</h2>'+seats)
 }
 if(layer)pop(layer,true)
 else if(demo&&typeof requestAnimationFrame==='function')requestAnimationFrame(()=>{if(!layer)measureDemo()})
}


// Capture the chosen physical copy (including duplicates) for the flight only.
// The card never leaves the hand until the server has confirmed the discard.
let launched=null,releasedIndex=-1
function submitTile(i,up=0,dx=0){
 if(!canThrow(i))return
 const card=cardLayout(state).find(v=>v.i===i)
 if(!card)return
 const {h,lift}=handMetrics()
 const distance=clamp(up,0,h*1.48)
 const y=card.y-(selected===i?lift:0)-distance
 launched={geometry,x:card.x+dx,y,i,seat:state.me,t:card.t,room:state.code,round:state.round}
 if(demo)selected=i
 else{
  const face=$('[data-hand="'+i+'"]')
  face?.setAttribute?.('data-pending','')
  if(up>0){
   const grip=face?.querySelector?.('.grip')
   grip?.setAttribute('transform','translate('+(dx*99/handMetrics().step).toFixed(1)+' '+(-distance*139/h).toFixed(1)+')')
  }
 }
 send('打'+card.t)
}
function clearPending(){
 root.removeAttribute?.('data-drag-edge')
 const tile=$('[data-pending]')
 tile?.querySelector?.('.grip')?.removeAttribute('transform')
 tile?.removeAttribute?.('data-pending')
}
function pointOfRelease(g){
 const q=g.players[g.me],n=q.river.length
 const shot=launched
 launched=null
 const j=n-1
 if(!shot||!n||shot.geometry!==geometry||shot.seat!==g.me||
    shot.t!==q.river[j]||shot.room!==g.code||shot.round!==g.round){
  root.style.setProperty('--throw-x','0px');root.style.setProperty('--throw-y','140px')
  return
 }
 releasedIndex=shot.i
 const target=riverPositions(0,n)[j]
 const dx=shot.x-target.cx
 const dy=shot.y-target.cy
 root.style.setProperty('--throw-x',dx.toFixed(2)+'px')
 root.style.setProperty('--throw-y',dy.toFixed(2)+'px')
}

function pick(i){
 if(state.phase==='swap')return selectOffer(i)
 if(!state.actions.includes('打'+state.hand[i]))return
 if(selected===i)return submitTile(i)
 selected=i;render()
}

// A tap selects a tile. A deliberate upward stroke releases it in one go.
// Validate again at release so a stale pointer cannot act on a new hand.
let stroke=null,swallowed=false
function canThrow(i){
 return state?.phase==='play'&&state.turn===state.me&&state.hand[i]!=null&&
  state.actions.includes('打'+state.hand[i])&&!layer&&!broken&&(demo||!busy&&!queued)
}
function threshold(dx,dy,h){
 return -dy>=Math.max(28,Math.min(h*.53,68))&&-dy>Math.abs(dx)*1.36
}
function cancelStroke(discardClick=true,commit=false){
 if(!stroke)return
 const old=stroke;stroke=null
 old.grip.removeAttribute('transform')
 old.face.removeAttribute('data-push')
 if(old.drag){
  root.removeAttribute('data-dragging')
  if(!commit||demo)root.removeAttribute('data-drag-edge')
  if(old.hint)old.hint.hidden=true
  if(!commit&&old.grip.isConnected&&globalThis.matchMedia?.('(prefers-reduced-motion: no-preference)').matches){
   old.grip.animate?.([{transform:'translate('+old.tx+'px,'+old.ty+'px)'},{transform:'translate(0,0)'}],
     {duration:135,easing:'cubic-bezier(.24,.76,.36,1)'})
  }
 }
 if(discardClick)swallowed=true
}
root.addEventListener('pointerdown',e=>{
 if(stroke||e.isPrimary===false){cancelStroke();return}
 swallowed=false
 const target=e.target.closest?.('.handKey')
 if(!target||target.disabled||e.button!==0)return
 const i=Number(target.dataset.pick)
 if(!canThrow(i))return
 const face=$('[data-hand="'+i+'"]'),grip=face?.querySelector('.grip')
 if(!grip)return
 for(const tween of grip.getAnimations?.()||[])tween.cancel()
 const rect=target.getBoundingClientRect(),board=$('#desk').getBoundingClientRect()
 const width=board.width,position=(rect.x+rect.width/2-board.left)/width
 stroke={i,face,grip,target,id:e.pointerId,x:e.clientX,y:e.clientY,h:rect.height,scale:1600/width,
  round:state.round,v:state.version,hand:state.hand.join(','),drag:false,hint:$('.dragHint'),kind:label(state.hand[i]),
  edge:position<.26?'left':position>.61?'right':'middle'}
 try{target.setPointerCapture(e.pointerId)}catch{}
})
root.addEventListener('pointermove',e=>{
 const s=stroke
 if(!s||e.pointerId!==s.id)return
 const dx=e.clientX-s.x,dy=e.clientY-s.y
 if(!s.drag&&dx*dx+dy*dy<100)return
 if(!s.drag)root.setAttribute('data-drag-edge',s.edge)
 s.drag=true
 if(e.cancelable)e.preventDefault()
 const {step,h}=handMetrics()
 const tx=clamp(dx*s.scale*.22,-24,24)*99/step
 const ty=clamp(dy*s.scale,-h*1.48,6)*139/h
 s.tx=tx.toFixed(1);s.ty=ty.toFixed(1)
 s.grip.setAttribute('transform','translate('+s.tx+' '+s.ty+')')
 const release=threshold(dx,dy,s.h)
 if(s.ready===release)return
 s.ready=release
 const phase=release?'release':'move'
 root.setAttribute('data-dragging',phase)
 s.face.setAttribute('data-push',phase)
 if(s.hint){
  s.hint.textContent=release?'松手打出 '+s.kind+(s.edge==='right'?'\n':' · ')+'滑回取消':'松手取消'
  s.hint.hidden=false
 }
})
root.addEventListener('pointerup',e=>{
 const s=stroke
 if(!s||e.pointerId!==s.id)return
 const dx=e.clientX-s.x,dy=e.clientY-s.y
 const drag=s.drag||dx*dx+dy*dy>=100
 const valid=canThrow(s.i)&&s.target.isConnected&&s.face.isConnected&&
  state.round===s.round&&state.version===s.v&&state.hand.join(',')===s.hand
 const commit=drag&&valid&&threshold(dx,dy,s.h)
 cancelStroke(drag||!valid,commit)
 if(!commit)return
 if(e.cancelable)e.preventDefault()
 clickTile()
 submitTile(s.i,-dy*s.scale,clamp(dx*s.scale*.22,-24,24))
})
for(const k of ['pointercancel','lostpointercapture']){
 root.addEventListener(k,e=>{if(stroke?.id===e.pointerId)cancelStroke()})
}
globalThis.addEventListener?.('blur',()=>cancelStroke())
document.addEventListener?.('visibilitychange',()=>{if(document.hidden)cancelStroke()})

root.addEventListener('click',e=>{
 if(swallowed&&e.detail){swallowed=false;e.preventDefault();return}
 const b=e.target.closest('button')
 if(!b){
  const hit=e.target.closest?.('.riverCard[data-side]')
  if(hit&&state&&!layer)pop('river'+hit.dataset.side)
  return
 }
 if(b.disabled)return
 if(['sound','music','softer','louder'].includes(b.dataset.ui))return toggle(b.dataset.ui)
 if(audioCtx&&audioCtx.state!=='running'&&(sound||music))audioReady()
 if(!demo&&busy&&busy!=='state'&&(b.dataset.pick!=null||b.dataset.a||['vote','noVote','leave'].includes(b.dataset.ui)))return
 if(broken&&(b.dataset.pick!=null||b.dataset.a||['vote','noVote','leave'].includes(b.dataset.ui)))return toast('正在重连，请稍候')
 if(b.dataset.pick!=null)clickTile()
 if(b.dataset.pick!=null){pick(+b.dataset.pick);return}
 if(b.dataset.a){
  if(layer==='chooseKong')pop('')
  if(b.dataset.a.startsWith('打')&&selected!=null)return submitTile(selected)
  send(b.dataset.a);return
 }
 const id=b.dataset.ui
 if(!id)return
 if(layer==='setup'&&!demo){
  if(busy)return
  if(id==='confirmRoom')return api('create',chosenRules(draftRoom))
  if(id.startsWith('cfg-'))return setRoomOption(id)
 }
 if(savingProfile&&layer==='profile')return
 if(layer==='profile'&&/^avatar[0-3]$/.test(id)){
  draftFace=+id.at(-1)
  const options=$('#avatarOptions')
  if(options.children?.length===4)Array.from(options.children).forEach((el,i)=>el.setAttribute('aria-pressed',String(i===draftFace)))
  else drawChoices()
  return
 }
 if(id==='saveProfile')return saveProfile()
 if(id==='resetSwap'){picks=[];return render()}
 if(id==='close'){const back=bookOrigin;bookOrigin='';return pop(back)}
 if(id==='history'&&layer==='ledger')bookOrigin='ledger'
 if(id==='river'&&layer==='book')bookOrigin='book'
 if(layer==='river'&&/^river[0-3]$/.test(id))return pop(id)
 if(layer==='menu'&&['rules','audio','tiles','profile'].includes(id))bookOrigin='menu'
 if(id==='openSeat'&&!demo&&state?.phase==='wait')return pop('invite')
 if(layer==='invite'&&['copy','share','copyCode'].includes(id))return change(id)
 if(['rules','menu','book','river','chooseKong','tiles','waiting','leaveConfirm','audio','ledger','history','invite','device','profile'].includes(id))return pop(id)
 if(demo&&id==='toggleScenes'){
  const bar=$('.scenes')
  bar.hidden=!bar.hidden
  geometry=''
  fitTable()
  return
 }
 if(id==='theme'){
  setLook(({jade:'moon',moon:'silk',silk:'jade'})[skin])
  return toast(tint().title+' · '+tint().note.split(' · ')[1])
 }
 if(id.startsWith('look-'))return setLook(id.slice(5))
 if(id==='sort')sortOn=!sortOn
 else if(id==='hint')hints=!hints
 else if(id==='undo')selected=undefined
 else return change(id)
 if(!demo)persist('bamboo-prefs',JSON.stringify({sortOn,hints}))
 render()
})

root.addEventListener('keydown',e=>{
 if(layer==='profile'&&e.key==='Enter'&&e.target?.id==='profileName'&&!e.isComposing&&e.keyCode!==229){e.preventDefault();return saveProfile()}
 if(e.key==='Escape'&&layer&&!savingProfile){bookOrigin='';return pop('')}
 if(e.key==='Escape'&&!layer&&selected!=null){selected=undefined;return render()}
 if(e.key==='Enter'&&!layer&&!demo&&e.target?.id==='code'&&!e.isComposing&&e.keyCode!==229){
  e.preventDefault();$('#join').click()
 }
})

const rules="竹里川麻 · 血战到底\n四人纯计分。建房前由房主选定房规，开局后不改。以下为本桌约定，选项以「本桌房规」为准。\n\n开局与行牌\n108 张万筒条，首席坐庄 14 张，其余 13 张，按座号轮转。每局先换三张，再定缺。选同花色三张，可选重复牌，确认前可重选。服务器随机统一换给上家、下家或对家。定缺齐选后公开，先打完缺门。可碰杠，不吃，不能碰杠缺门。碰后只能打牌。杠从墙尾补牌，墙空仅可胡。\n全员回应后胡牌优先，可一炮多响。过胡不锁。点炮从打牌者下家、自摸从胡家下家依次跳过已胡者。已胡观战并锁分。离线保留原座，等待同浏览器回桌。\n\n算番与收分\n四组顺子或刻杠加一对，或门清七对，不能有缺门。平胡 0 番，碰碰胡 1 番，七对 2 番，清一色加 2 番。0 至 5 番分别为 1、2、4、8、16、32 分，按房主选的 3、4 或 5 番封顶。\n点炮者分别付每位胡家。自摸由其余未胡者各付。加底在封顶后每家多付 1 分，加番在封顶前加 1 番。\n\n可选番种\n根与龙七对 · 同张四张计一根，加 1 番。杠也算一根，同张不重算。七对的四张相同牌算两对，有根叫龙七对，按七对加根算，不再重复加番。\n金钩钓 · 碰杠四组后单钓，碰碰胡再加 1 番。\n杠上花、杠上炮 · 补牌自摸或杠后首张点炮各加 1 番。连续杠只加一次事件番。\n海底 · 末张自摸或接最后一张弃牌加 1 番，可与杠上花或杠上炮叠加。\n\n杠与转移\n开刮风下雨时，直杠由点杠者付 2 分，暗杠由其他未胡者各付 2 分，补杠各付 1 分。关杠分不影响根和事件番。\n抢杠胡 · 只能抢补杠，可多人胡。按补杠者点炮加 1 番，保留原碰，不补牌、不收本次杠分、不算杠上炮。\n呼叫转移 · 杠后首张点炮，当次连续杠实收分转给胡家。多响平分，余分从点炮者下家起依次给胡家。\n\n流局与退税\n三家胡即结束。牌墙空且处理完最后一次响应，未满三家胡才查流局，已得分保留。只在未胡者间结算。\n退税 · 未听者把未转移的杠分退给仍未胡的原付款人。\n查花猪 · 手牌仍含缺门者向每个非花猪付封顶分，不重复赔大叫。关闭时按未听处理。\n查大叫 · 未听向每个听牌者付其最高可胡牌型分，不加自摸、海底、抢杠、杠上花或杠上炮。按理论听口计算，排除自己已占四张的牌。\n\n赛程\n可选 1、4、8、16 局。到达局数后结束，另开房间开始新场。中途四人同意续局，原座重新发牌。累计模式汇总各局净分，单局模式各局独立。结算时可点开各局战绩。房间闲置 1 小时或创建满 6 小时后关闭，记录不跨房间保留。"
const demo=false
// QR Model 2, version 3-L, byte mode, mask 0. Enough for a LAN address and an eight-digit code.
function qrMatrix(url){
 if(url.length>53 || /[^\x20-\x7e]/.test(url))return null
 const n=29, a=Array.from({length:n},()=>Array(n).fill(null))
 const finder=(x,y)=>{
  for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
   if(x+j<0||x+j>=n||y+i<0||y+i>=n)continue
   const d=Math.max(Math.abs(i),Math.abs(j))
   a[y+i][x+j]=+(d<=1||d===3)
  }
 }
 finder(3,3);finder(n-4,3);finder(3,n-4)
 for(let i=8;i<n-8;i++)a[6][i]=a[i][6]=1-i%2
 for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)a[22+i][22+j]=+(Math.max(Math.abs(i),Math.abs(j))!==1)
 const format=0x77c4
 for(let i=0;i<15;i++){
  const v=format>>i&1
  a[i<6?i:i<8?i+1:n+i-15][8]=v
  a[8][i<8?n-i-1:i===8?7:14-i]=v
 }
 a[n-8][8]=1
 const stream=[]
 const bits=(value,num)=>{for(let i=num-1;i>=0;i--)stream.push(value>>i&1)}
 bits(4,4);bits(url.length,8)
 for(const c of url)bits(c.charCodeAt(0),8)
 bits(0,4)
 let pad=0
 while(stream.length<440)bits(pad++%2?17:236,8)
 function mul(u,v){
  let r=0
  for(let i=0;i<8;i++){
   if(v&1)r^=u
   u=(u<<1)^(u&128?285:0);v>>=1
  }
  return r
 }
 let poly=[1],root=1
 for(let i=0;i<15;i++){
  const old=poly;poly=[...old,0]
  old.forEach((v,j)=>{poly[j+1]^=mul(v,root)})
  root=mul(root,2)
 }
 const parity=Array(15).fill(0)
 for(let i=0;i<440;i+=8){
  const data=stream.slice(i,i+8).reduce((v,bit)=>v*2+bit,0)
  const factor=data^parity.shift();parity.push(0)
  for(let j=0;j<15;j++)parity[j]^=mul(poly[j+1],factor)
 }
 parity.forEach(v=>bits(v,8))
 let idx=0,up=true
 for(let r=n-1;r>0;r-=2){
  if(r===6)r--
  for(let j=0;j<n;j++){
   const y=up?n-j-1:j
   for(let x=r;x>=r-1;x--)if(a[y][x]===null)a[y][x]=(stream[idx++]||0)^+((x+y)%2===0)
  }
  up=!up
 }
 return a
}
function qrImage(url){
 const rows=qrMatrix(url)
 if(!rows)return ''
 const d=rows.map((row,y)=>row.map((b,x)=>b?'M'+x+' '+y+'h1v1h-1z':'').join('')).join('')
 return '<svg role="img" aria-label="扫码进入房间" class="qr" viewBox="-4 -4 37 37" shape-rendering="crispEdges"><path fill="#fff" d="M-4 -4h37v37h-37z"/><path fill="#081d18" d="'+d+'"/></svg>'
}
let queued=null,code=location.hash.slice(1),busy=false,awaiting=false
if(!/^[1-9]\d{7}$/.test(code))code=''
const key=()=> 'bamboo-'+code
const token=()=>stored(key())
function connection(down){
 if(broken===down)return
 broken=down
 const banner=$('.net')
 banner.textContent=down?'网络中断 · 正在重连':''
 if(!down)toast('已重新连接')
}
const link=()=>location.origin+'/#'+state.code
function inviteView(){
 const url=link()
 const local=['127.0.0.1','localhost','[::1]'].includes(location.hostname)
 const hint=local?'当前仅限本机。用局域网入口才能让手机加入。':location.protocol==='https:'?'扫码或打开邀请链接即可入座':'同一 Wi-Fi 下扫码或打开邀请链接'
 return '<div class="invitation">'+(local?'':qrImage(url))+'<div><div>房间码</div>'+'<button data-ui="copyCode" class="codeCopy" aria-label="复制房间码 '+state.code+'" title="复制房间码"><b>'+state.code+'</b>'+symbol('M8 8h12v13H8ZM4 16H3V3h12v1')+'</button>'+'<small>'+hint+'</small><div class="navrow">'+btn('copy','复制链接','hot')+(navigator.share&&!local?btn('share','分享'):'')+'</div></div></div>'
}
function change(id){
 if(id==='home'){location.href='/';return}
 if(id==='practice'){location.href='/practice';return}
 if(id==='copy'||id==='copyCode'){
  const text=id==='copy'?link():state.code
  const what=id==='copy'?'邀请链接':'房间码'
  if(navigator.clipboard)navigator.clipboard.writeText(text).then(()=>toast(what+'已复制'),()=>prompt('长按复制'+what,text))
  else prompt('长按复制'+what,text)
 }else if(id==='share'&&navigator.share)navigator.share({title:'竹里川麻',text:'血战到底 · 房间 '+state.code,url:link()}).catch(()=>{})
 else if(id==='vote'||id==='noVote')api('vote',id==='vote')
 else if(id==='leave')api('leave')
}
function send(action){api('act',action)}
function home(){bookOrigin='';pop('');state=null;picks=[];selected=undefined;lobby()}
function forget(){
 try{
  localStorage.removeItem(key())
  if(stored('recent')===code)localStorage.removeItem('recent')
 }catch{}
 history.replaceState(null,'','/')
 code='';awaiting=false;connection(false);home()
}
let notice, watcher=null, retryTimer, faults=0
function stopWatch(){
 clearTimeout(retryTimer)
 if(watcher){const w=watcher;watcher=null;w.abort?.()}
}
function watchAgain(){
 clearTimeout(retryTimer)
 if((!state&&!awaiting)||document.hidden||busy||watcher)return
 const pause=broken?Math.min(5000,650*2**Math.min(3,faults)):notice?45:850
 retryTimer=setTimeout(()=>api('state',undefined,true),pause)
}
async function api(op,action,watch=false) {
 if(watch&&(busy||watcher||document.hidden))return
 if(!watch)stopWatch()
 if(busy){
  if(state&&['act','vote','leave','profile'].includes(op)&&busy==='state'&&!queued){
    queued={op,action,version:state.version,code:state.code}
    if(op==='profile')profileBusy(true)
  }else if(op==='profile')profileError('正在同步牌局，请稍后保存')
  return
 }
 const fresh=op==='create'||op==='join'
 const edit=op==='profile'
 const autoNick=fresh&&!savedNick
 const name=fresh?profileName():edit?action.name:undefined
 const avatar=fresh?savedAvatar:edit?action.avatar:undefined
 if(fresh){
  try{localStorage.setItem(autoNick?'bamboo-guest':'bamboo-nick',name)}catch{return toast('浏览器不能保存座位，请允许本站存储')}
 }
 if(edit)profileBusy(true)
 const controller=globalThis.AbortController?new AbortController():{}
 if(watch)watcher=controller
 else busy=op
 const timer=controller.abort?setTimeout(()=>controller.abort(),watch?8200:6500):null
 if(op!=='state')root.toggleAttribute('data-sending',true)
 let done=false
 try{
  const r=await fetch('/api',{
   method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({op,rules:op==='create'?action:undefined,waitFor:watch&&state&&!broken?notice:undefined,code:op==='create'?undefined:code,name,avatar,autoNick:autoNick||undefined,profileVersion:edit?action.profileVersion:undefined,token:fresh?undefined:token(),
    action:op==='act'?action:undefined,yes:op==='vote'?action:undefined,version:state?.version}),
   signal:controller.signal||globalThis.AbortSignal?.timeout?.(6500)
  })
  const data=await r.json()
  if(watch&&watcher!==controller)return
  notice=Number(r.headers?.get?.('X-Table-Seq'))||undefined
  connection(false);awaiting=false;faults=0
  if(data.error){
   if(op==='state'&&/过期|不存在|凭据无效/.test(data.error))forget()
   if(edit)profileError(data.error)
   else if(op==='join'&&data.error.startsWith('昵称已占用')){
    pop('profile')
    profileError('同桌已有人用这个昵称，请改名后再点加入')
   }else toast(data.error)
   return
  }
  if(data.leftRoom){forget();toast('已离开房间');return}
  if(data.token){
   if(op==='create')persist('zhuli-room-rules',JSON.stringify(data.rules))
   code=data.code
   localStorage.setItem(key(),data.token);persist('recent',code)
   delete data.token
  }
  if(!state){
   pop('')
   history.replaceState(null,'','/#'+code)
  }
  if(!state||edit||state.profileVersion!==data.profileVersion){
   const me=data.players[data.me]
   rememberProfile(me.name,me.avatar,data.autoNick)
  }
  if(edit){pop('');toast('资料已保存')}
  if(JSON.stringify(state)!==JSON.stringify(data)){
   if(state?.version!==data.version)selected=undefined
   if(data.phase==='swap'&&(state?.code!==data.code||state?.phase!=='swap'))picks=[]
   state=data
   render()
  }
  done=true
 }catch(e){
  if(watch&&watcher!==controller)return
  faults++
  if(state||op==='state'){
   awaiting=true;connection(true)
   if(edit)profileError('网络中断，重连后请检查资料')
  }else toast('未能连接牌桌，请检查网络后重试')
 }finally{
  clearTimeout(timer)
  if(watch){
   if(watcher===controller){watcher=null;watchAgain()}
   return
  }
  busy=false
  if(op==='act'){
   clearPending()
   if(!done)launched=null
  }
  root.toggleAttribute('data-sending',false)
  const n=queued;queued=null
  if(edit)profileBusy(false)
  if(done&&n&&state&&n.code===state.code&&(n.op==='profile'||n.version===state.version))api(n.op,n.action)
  else if(n?.op==='profile'){profileBusy(false);profileError('牌桌连接已变更，请重新确认')}
  else if(n&&state){
   launched=null
   clearPending()
   if(done)toast('牌局已更新，请重新选择')
  }
  watchAgain()
 }
}
try{
 const p=JSON.parse(stored('bamboo-prefs')||'{}')
 hints=p.hints!==false;sortOn=p.sortOn!==false
 const val=Number(stored('bamboo-volume')??65)
 volume=Number.isFinite(val)?Math.max(0,Math.min(val,100)):65
}catch{}
loadLook()
home()
watchTable()
if(code&&token())api('state')
window.onhashchange=()=>location.reload()
const sync=()=>{
 if(document.hidden){stopWatch();return}
 if(state||awaiting)api('state')
}
window.addEventListener?.('pagehide',stopWatch)
document.addEventListener('visibilitychange',sync)
window.addEventListener?.('pageshow',sync)
window.addEventListener?.('online',sync)
window.addEventListener?.('offline',()=>{if(state){stopWatch();connection(true);watchAgain()}})
