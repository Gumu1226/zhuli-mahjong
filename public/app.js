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
function tiles(){
 return range(27,t=>{
 const n=t%9+1
 const pic=t<9?wan(n):t<18?dotFace(n):bamboo(n)
 return `<g id="z${t}">${rect(0,6,80,105,9,'#03292b')+rect(0,3,80,106,9,'url(#base)')+rect(1,0,78,102,8,'url(#bone)',edge('#d0c39d',1.5))+rect(3,2,74,97,7,'none',edge('#fffdf4',2))+pic}</g>`
 })
}
function faceAt(t,x,y,w=40,h=w*1.3,a=0){
 return use(t==null?'back':'z'+t,`translate(${x} ${y}) rotate(${a}) scale(${w/80} ${h/110}) translate(-40 -55)`)
}
// Shared tile paths and table textures are immutable within a theme.
const artBank=new Map()
function defs(){
 if(!artBank.has(night))artBank.set(night,tableDefs())
 return artBank.get(night)
}
function tableDefs(){
 return '<defs>'+grad('felt',night?'#426087 #2a4367 #182e50 #101831':'#35988a #207970 #105555 #062e37',true)+grad('bone','#ffffff #fffef3 #f7efd7 #f2e5c6',false,true)+grad('base','#faf5dc #edd9ab #bbaa84')+grad('gilt','#ffefb1 #c2833b #ffdd8f #8f5f34',false,true)+grad('backFill',night?'#b1b2f7 #6260bf #423c85':'#86ebca #20bb9c #097b75')+grad('metal','#314246 #162836 #101a29')+grad('glass','#0b1728 #1b3445')+grad('aura','#faf7a8 #7cf0af')+
 '<pattern id="grain" width="6" height="6" patternUnits="userSpaceOnUse">'+path('M0 0L6 6M0 6L6 0','none',edge('#f9ffe6',.6))+'</pattern>'+
 '<clipPath id="portrait">'+disk(0,0,42,'white')+'</clipPath><g id="petal">'+range(5,i=>group('rotate('+72*i+')',path('M0 0 Q-12 -18 -3 -18 L0 -15 L3 -18 Q12 -18 0 0','#ffada5',edge('#ffe2be',1.4))))+disk(0,0,4,gold)+'</g>'+
 '<g id="back">'+rect(0,2,80,108,9,'#0e2933')+rect(1,0,78,103,8,'url(#base)')+rect(2,0,76,82,8,'url(#backFill)',edge('#b4f5d6',2))+rect(9,6,62,67,5,'none',edge('#ebfdd5',1.3))+
 path('M40 14L58 39L40 64L22 39Z','none',edge('#ddffe9',2))+path('M40 22 Q58 38 40 56 Q22 38 40 22','#edffeb','opacity=".72"')+'</g>'+
 '<g id="branch">'+path('M-10 0 Q75 143 268 280 M100 144 Q122 226 113 335 M30 60 Q100 100 215 96','none',edge('#011e29',6))+[[32,57],[95,97],[135,98],[190,97],[227,247],[128,186],[117,226],[113,304]].map(([x,y],i)=>group('translate('+x+' '+y+') rotate('+(i*27%83)+')',range(4,k=>group('rotate('+(k*33-41)+')',path('M0 0 Q48 -24 102 9 Q62 1 0 0','#021928'))))).join('')+'</g>'+
 rackPieces()+tiles()+'</defs>'
}
// Lay out a landscape playfield at the actual aspect ratio. Only the edges
// that can be covered by a sensor or the home indicator are reserved for input.
let tableH=750, padL=0, padR=0, bleedT=0, bleedB=0
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n))
const gapY=()=>tableH-750
const compact=()=>tableH<740
function handMetrics(){
 const h=compact()?clamp(Math.round(tableH*.235),102,139):139
 const step=Math.min(99,h*.851,(1600-2*Math.max(padL,padR)-40)/14)
 const lift=compact()?Math.round(h*.145):22
 const base=compact()?15.5:31.5
 const y=tableH-base-h*.5
 const top=y-h*.5-lift
 return {h,step,lift,base,y,top}
}
function arena(){
 const top=compact()?56:78
 const bottom=handMetrics().top-12
 const mid=(top+bottom)*.5
 const span=bottom-top
 const hubH=clamp(span*.4,84,193)
 const hubW=clamp(2*hubH+32,254,358)
 const rackX=Math.max(282,Math.max(padL,padR)+231)
 return {top,bottom,mid,span,hubH,hubW,rackX}
}
const centerY=()=>arena().mid
const seatX=d=>[Math.max(98,padL+50),Math.min(1407,1444-padR),1100,Math.max(74,padL+50)][d]
const seatRadius=()=>clamp(Math.floor((tableH-240)/5),33,46)
function seatY(d){
 const {mid,bottom}=arena()
 if(tableH<470){
  const r=seatRadius()
  if(d===0)return bottom-r
  if(d===2)return r+3
  return d===1?(bottom+4)/2:Math.min(mid-10,bottom-3*r-10)
 }
 if(d===0)return compact()?bottom-45:tableH-245
 if(d===2)return compact()?49:60
 return compact()?Math.min(mid-12,bottom-144):mid-32
}
function boardHeight(width,height){
 if(!width||!height)return 750
 return Math.max(280,Math.round(1600*height/width))
}
let geometry=''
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
 const set=(k,v)=>root.style.setProperty('--'+k,v)
 for(let i=0;i<4;i++){
  set('seat'+i,(seatY(i)*100/tableH)+'%')
  set('sx'+i,seatX(i)/16+'%')
 }
 const hand=handMetrics()
 set('portrait',seatRadius()*1.965/16+'cqw')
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
function felt(){
 const table='M332 -70 H1268 L1598 748 H2Z'
 return rect(0,0,1600,750,0,night?'#091033':'#04151a','opacity=".62"')+
 path(table,'url(#felt)',edge('#2e1715',51))+path(table,'none',edge('#9a502c',39))+
 path(table,'none',edge('url(#gilt)',26))+path(table,'none',edge('#602e21',21))+
 path(table,'none',edge('#1b2825',7))+path(table,'url(#grain)','opacity=".07"')+
 group('translate(800 310) scale(1 .8)',disk(0,0,356,'none',edge('#eef9c7',2))+disk(0,0,348,'none',edge('#eef9c7',1))+range(48,i=>group('rotate('+i*7.5+')',path('M0 -345 C-38 -300 -15 -266 0 -245 C15 -266 38 -300 0 -345 M0 -327 L0 -263 M-17 -296 L0 -276 L17 -296','none',edge('#dbf9cf',1.7)))),'opacity=".12"')+
 range(2,k=>group(k?'translate(1600 0) scale(-1 1)':'translate(0 0)',
 path('M0 272 L120 364L237 315 L314 381L422 317L570 497L833 545V750H0Z','#a4e6c8','opacity=".07"')+
 path('M0 349L80 311L207 425 L390 367L464 420L538 418L807 607V750H0Z','#052d45','opacity=".28"')+
 range(12,i=>path(`M0 ${473+12*i} C290 ${381+i*5} 327 ${629-i*6} 670 ${465+16*i}`,'none',edge('#ffdb8e',1.5)+' opacity=".22"'))+
 use('branch','scale(1.35 1.2)','opacity=".23"')+use('branch','translate(0 590) scale(.9 -.7)','opacity=".42"')+
 range(16,i=>group(`translate(${(i*173+59)%460} ${(i*179+39)%560}) rotate(${i*19}) scale(${.4+(i%3)*.36})`,i%4===0?use('petal',''):path('M0 0 Q14 -19 27 -4Q14 10 0 0','#ffd2b6'),'opacity=".65"'))))+
 range(59,i=>disk((i*129)%1590,(i*193)%572,i%4+.5,'#ffdfa1','opacity=".41"'))+
 rect(0,0,1600,750,0,'none',edge('#071c2e',19))+rect(10,10,1580,730,14,'none',edge('#caac65',2))
}
function seat(p,side,i,active){
 const x=seatX(side),y=seatY(side),r=seatRadius()
 let status=p.won?'已胡':p.online?('locked' in p?(p.locked?'已选':'换牌'):p.missing!=null?'缺'+'万筒条'[p.missing]:p.chosen?'已选':'定缺'): '离线'
 const nm=[...p.name]
 return group(`translate(${x} ${y})`,rect(-5,7-r,152,r*2-10,12,'#03191d','opacity=".58"')+rect(-5,4-r,152,r*2-11,11,'url(#metal)',edge(active?'#fff19e':'#a18c62',active?4:2))+
 txt(r+4,-r*.24,nm.slice(0,4).join('')+(nm.length>4?'…':''),nm.length>4?19:22,'#fffce8','sans-serif',600,'start')+txt(r+5,r*.50,status,21,p.won?'#fff299':'#89e7d6','sans-serif',500,'start')+
 txt(138,r*.5,(p.points>0?'+':'')+p.points,22,gold,'sans-serif',700,'end')+(active?disk(0,0,r+5,'#ffe989'):'')+disk(0,0,r,'url(#gilt)'),'data-seat="'+side+'"')
}
// The end cap, bevel and lit face are separate planes. Draw the row
// from the far end so the front edge of each tile covers its predecessor.
function rackPieces(){
 const enamel=night?'#575fad':'#0d8279'
 return grad('ridge','#fffbea #f0e1b9 #c4ab84',false,true)+
 grad('jadeFace',night?'#adb5ff #686bc9 #414777':'#66d7b4 #1da98e #08766e',false,true)+
 grad('jadeEdge',night?'#343268 #232d55':'#0c7065 #084845')+
 '<g id="stood">'+
 rect(-19,-24,40,56,4,'#031b20','opacity=".48"')+
 path('M-18 -21Q-18 -25 -14 -25H14Q18 -25 18 -21V20H-18Z','url(#jadeFace)',edge('#144c4f',1.2))+
 rect(-15,-21,30,37,2.8,'none',edge('#daffe5',.87)+' opacity=".66"')+
 path('M-18 17Q-16 19 -12 19H12Q17 19 18 16L18 23Q18 27 14 27H-14Q-18 27 -18 23Z','url(#ridge)')+
 path('M-17 17H17M-15 -23H14','none',edge('#e9fff2',1.4))+
 path('M0 -13Q13 -1 0 11Q-13 -1 0 -13 M0 -6V6','none',edge('#dbfde1',1.1))+
 '</g><g id="flank">'+
 path('M-31 -13L-12 -20H26Q31 -20 31 -15V9L10 20H-26Q-31 20 -31 15Z','#041f24')+
 path('M-30 -12L-12 -19H26L10 -11Z','url(#ridge)')+
 path('M10 -11L29 -18L30 7L10 18Z','url(#jadeEdge)')+
 path('M-30 -11H9V17H-27Q-30 17 -30 13Z','url(#jadeFace)')+
 path('M-29 -11L10 -11L29 -18M-26 -9H6','none',edge('#e5fce2',1.6))+
 path('M-26 -7L5 -7V13H-26Z','none',edge('#d8ffdb',1))+
 path('M-18 3Q-11 -5 -3 3Q-11 11 -18 3Z',enamel,edge('#d7f9dd',1.1))+
 path('M14 -9L27 -14M10 16V-8','none',edge('#a4edd7',1.15)+' opacity=".6"')+
 '</g>'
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
 const {rackX,top,bottom}=arena()
 const n=p.won?0:p.n
 const sets=p.meld.length
 if(!d){
  if(!sets)return ''
  const {y}=handMetrics()
  const {handWidth,extra,size}=ownSpacing(g)
  const left=(1600-handWidth-extra)*.5
  return p.meld.map((m,j)=>group('translate('+(left+(j*3.28+1.55)*size)+' '+(y+7)+')',meldSet(m,size),'class="exposed"')).join('')
 }
 const count=n+3.22*sets
 if(!count)return ''
 if(d===2){
  const step=Math.min(39,504/count)
  const cy=compact()?28:37
  const start=791-step*count/2
  return group('translate('+start+' '+cy+')',
   range(n,j=>use('stood','translate('+((j+.5)*step)+' 0) scale('+(step/37)+' '+(compact()?.87:1.12)+')'))+
   p.meld.map((m,j)=>group('translate('+((n+j*3.22+1.65)*step)+' 3)',meldSet(m,Math.min(29,step-1)))).join(''))
 }
 const x=d===3?rackX:1600-rackX, start=compact()?94:109
 const available=bottom-start-(compact()?85:105)
 const step=Math.max(3.5,Math.min(39,available/14))
 const middle=start+available/2
 const pos=j=>middle+(j-count/2)*step
 const half=clamp(7+step*.78,15,31)
 const silk=rect(x-half,pos(0)-4,2*half,count*step+12,7,'#031f25','opacity=".38"')
 const stack=range(n,j=>use('flank','translate('+x+' '+pos(j+.52)+') scale('+(d===3?-1:1)*half/31+' '+step/34+')'))
 const groups=p.meld.map((m,j)=>{
  const h=3.22*step
  const size=Math.min(36,h*.65)
  const many=m.kind==='碰'?3:4
  const pieces=range(many,k=>faceAt(m.t,(d===1?1:-1)*((many-1)*.5-k)*size*.187,k*size*.04,size,size*1.29))
  return group('translate('+x+' '+pos(n+j*3.22+1.55)+')',pieces,'class="exposed" aria-label="'+m.kind+(m.t!=null?label(m.t):'')+'"')
 }).join('')
 return group('',silk+stack+groups,'class="rack side'+d+'"')
}
function mostRecent(g){
 const last=g.last
 if(!last||g.players[last.i]?.river.at(-1)!==last.t)return null
 return g.log.at(-1)?.includes(' 打出 ')?last:null
}
function compass(g,d,left,ask=false){
 const {mid,hubH:h,hubW:w}=arena(),last=mostRecent(g)
 const half=w/2,base=clamp(h*.246,22,35),sm=clamp(h*.195,19,27)
 const cy=mid,fh=h*.84,fw=fh*.73
 const tx=last?(fw+16)*.5:0
 const text=ask?'等待回应':d<0?'定缺中':['轮到你','下家出牌','对家出牌','上家出牌'][d]
 const title=last?['我','下家','对家','上家'][(last.i+4-g.me)%4]+' · '+label(last.t):'血战到底'
 const bright=d===0&&!ask
 let content=rect(-half,-h/2+6,w,h,20,'#00161f','opacity=".48"')+
  rect(-half,-h/2,w,h,20,'url(#metal)',edge(bright?'#ffe799':'#c6a875',3))+
  rect(-half+7,-h/2+7,w-14,h-14,14,'url(#glass)',edge('#d7b87a',1)+' opacity=".83"')
 if(last){
   content+=group('',faceAt(last.t,-half+16+fw/2,0,fw,fh),'class="lastFace'+(justDiscarded?' newFace':'')+'"')
 }
 content+=txt(tx,-h*.205,title,base,gold,'sans-serif',700)+
   txt(tx,h*.080,'余 '+left+' 张',sm+1,'#f0f6ee','sans-serif',600)+
   txt(tx,h*.345,text,sm,bright?'#ffe789':'#abf2da','sans-serif',600)
 if(g.phase==='play'||g.phase==='ask'){
  content+=group('translate('+(half-23)+' '+(h/2-23)+')',disk(-2,-2,6,'none',edge('#ebd598',2.5))+path('M2 2L8 8M-5 -2H1M-2 -5V1','none',edge('#ebd598',2.5)))
 }
 if(d>=0){
   const a=[0,-90,180,90][d]
   content+=group('rotate('+a+') translate(0 '+(d%2?half:h/2)+')',path('M-30 -2L0 8L30 -2Z','#ffc253',edge('#fff3ac',2)))
 }
 return group('translate(800 '+cy+')',content,'class="turnIndicator"')
}
// All four discard piles face the reader. Short screens add columns before
// reducing the tile size, with a separate full-size view for longer games.
function riverGrid(d,n){
 const {top,bottom,mid,hubH,rackX}=arena()
 const side=d%2===1
 const inside=538,outer=rackX+46
 const horizontal=inside-outer
 const w=side?horizontal:504
 const y1=side?Math.max(top+8,seatY(2)+seatRadius()+9):d===2?top+4:mid+hubH/2+15
 const y2=side?bottom-(compact()?89:108):d===2?mid-hubH/2-15:bottom-4
 const h=Math.max(32,y2-y1)
 const center=side?(d===1?1600-(inside+outer)/2:(inside+outer)/2):800
 let cols=1,u=0
 const max=side?8:14
 for(let i=side?2:7;i<=max;i++){
  const unit=Math.min(side?58:63,w/i,h/(Math.ceil(n/i)*1.22))
  if(unit>u+.01){u=unit;cols=i}
 }
 const rows=Math.ceil(n/cols)
 const x0=center-u*Math.min(cols,n)/2+u*.5
 const first=side?(y1+y2-u*1.22*rows)/2+u*.61:d===2?y2-u*.61:y1+u*.61
 return {u,cols,rows,x0,first}
}
function river(p,d,s,last){
 if(!p.river.length)return ''
 const {u,cols,x0,first}=riverGrid(d,p.river.length)
 return p.river.map((t,j)=>{
  const cx=x0+(j%cols)*u,cy=first+Math.floor(j/cols)*u*1.22*(d===2?-1:1)
  const recent=last&&j===p.river.length-1
  const fx=recent&&justDiscarded?' discarding toss'+d:''
  return group('translate('+cx+' '+cy+')',group('',
    rect(-u*.5,-u*.53,u*.99,u*1.2,5,'#001f26','opacity=".65"')+
    faceAt(t,0,0,u*.982,u*1.208)+
    (recent||s===t?rect(-u*.485,-u*.59,u*.97,u*1.17,5,recent?'#ffbd3533':'#ffd64253',edge(recent?'#ff9033':'#ffe139',3.4)):'')+
    (recent?path('M'+(u*.07)+' '+(-u*.59)+'h'+(u*.4)+'v'+(u*.4)+'Z','#ef471c'):''),
    'class="discardTile'+fx+'" data-kind="'+t+'"'),'class="riverCard"')
 }).join('')
}
function board(g,focus){
 const swapping=g.phase==='swap'||(g.phase==='choose'&&g.direction)
 const active=swapping||g.phase==='choose'?-1:(g.turn+4-g.me)%4
 const last=mostRecent(g)
 let content=''
 for(let i=0;i<4;i++){
  const p=g.players[i],d=(i+4-g.me)%4
  content+=racks(p,d,g)+river(p,d,focus,last?.i===i)+seat(p,d,i,active===d)
 }
 const badge=group('translate('+Math.max(16,padL+11)+' '+(compact()?9:19)+')',
  rect(0,0,286,55,14,'#08232d','opacity=".85"')+txt(15,36,'竹里川麻',28,gold,serif,800,'start')+
  txt(207,36,g.code,24,'#dcf2e8','sans-serif',600))
 content+=(swapping?swapBoard(g):compass(g,active,g.left,g.phase==='ask'))+badge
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
 const body=rect(-49,-59,99,140,11,'#001a21','opacity=".70"')+faceAt(t,0,0,98,139)+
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
function score(p, extra) {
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
  const pure = [...types, ...p.meld.map((m) => m.t)].every(
    (t) => suit(t) === suit(h[0]),
  );
  return {
    name: (pure ? "清一色·" : "") + (seven ? "七对" : pung ? "碰碰胡" : "平胡"),
    points: 2 ** Math.min(3, (pure ? 2 : 0) + (seven ? 2 : pung ? 1 : 0)),
  };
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
 const discard=(g.last&&tail.includes(' 打出 '))?[g.round,g.log.length,g.last.i,g.last.t].join('|'):''
 justDiscarded=!!(prev&&discard&&prev.discard!==discard)
 lastView={phase:g.phase,n:g.hand.length,stamp,round:g.round,discard}
 if(g.phase==='wait')return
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
const profileName=()=>savedNick||(demo?'阿竹':'')
function rememberProfile(name,avatar){
 if(!validNick(name)||!validFace(avatar))return
 savedNick=name;savedAvatar=avatar
 persist('bamboo-nick',name);persist('bamboo-avatar',String(avatar))
}
function badge(){
 return portrait(savedAvatar??0)+'<span><b>我的资料</b><small>'+safe(profileName()||'选头像 · 改昵称')+'</small></span>'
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
 $('#profileName').value=p?.name??(demo?profileName():$('#name').value)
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
 rememberProfile(name,avatar)
 if(state)applyProfile(state,state.players[state.me],name,avatar)
 pop('')
 if(state)render()
 else{
  if(!demo)$('#name').value=name
  $('.profileTag').innerHTML=badge()
 }
 toast('资料已保存')
}

function lobby(){
 lastView=null;raised=null;launched=null
 const entry=demo?
  btn('wait','入座试一局','hot mainChoice')+
  '<div class="navrow">'+btn('play','直达牌桌')+btn('rules','玩法')+btn('tiles','看牌面')+'</div>':
  `<input aria-label="昵称" placeholder="你的昵称" id="name" autocomplete="nickname" maxlength="10" autocapitalize="off" enterkeyhint="go" spellcheck="false"><button class="hot" id="create">创建房间</button><div class="navrow joincode"><input aria-label="房间码" id="code" maxlength="8" placeholder="8 位房间码" autocomplete="off" inputmode="numeric" enterkeyhint="go" pattern="[1-9][0-9]{7}"><button id="join">加入</button></div><div class="navrow">${btn('rules','玩法','smallBtn')}${btn('practice','试一局','smallBtn')}<div id="resume"></div></div>`
 $('#desk').innerHTML=svg(defs())+`<div class="salon"><div class="soundspot">${btn('profile',badge(),'profileTag')}${btn('audio','声音')}${demo&&root.dataset?.live?'<a class="backLive" href="/">回好友房</a>':''}</div><div class="brand"><div class="kicker">蜀中茶馆</div><h1>竹里川麻</h1><div class="smallline">四人好友房　·　血战到底</div>${entry}</div></div>`
 if(!demo){
  $('#name').value=profileName()
  $('#name').oninput=()=>{$('.profileTag small').textContent=$('#name').value.trim()||'选头像 · 改昵称'}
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
  $('#create').onclick=()=>api('create')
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
function roster(g,waiting,title,seats){
 const countReady=g.players.filter(q=>waiting?q.ready:q.again).length
 const list=range(4,i=>{
  const q=g.players[i]
  const status=waiting?(q?(q.online?'':'离线 · ')+(q.ready?'已准备':'未准备'):'等人加入'):(q.again?'等待续局':q.won||'未胡')
  const person=q?(i===g.me?btn('profile',portrait(q.avatar??i)+'<span class="announce">我的资料</span>','guestFace'):portrait(q.avatar??i)):'<i class="portrait vacant" aria-hidden="true">＋</i>'
  return `<div class="guest">${person}<span>${safe(q?.name||'空位')}${i===g.me?'（我）':''}</span><small class="${q?.ready&&waiting||!waiting&&q?.again?'good':''}">${safe(status)}</small>${waiting?'':`<strong class="${q.points<0?'neg':''}">${q.points>0?'+':''}${q.points}</strong>`}</div>`
 })
 const me=g.players[g.me]
 const corner=waiting?(demo?btn('home','离桌'):btn('leaveConfirm','离桌')):btn('home','返回大厅')
 const actions=waiting?
  (demo?btn('rules','玩法'):btn('invite','邀请好友'))+(me.ready?action('取消准备','取消准备'):action('准备','准备','hot')):
  btn('ledger','得分明细')+btn('book','牌局记录')+btn(me.again?'noVote':'vote',me.again?'取消续局': '再来一局',me.again?'':'hot')
 const stage=waiting?countReady+'/4 已准备':(countReady?countReady+'/4 续局':'第 '+(g.round||1)+' 局')
 const sub=waiting?title:g.players.filter(q=>q.won).length>=3?'本局结算 · 三家已胡':'本局结算 · 牌墙已空'
 const stamp=[g.code,g.phase,g.me,g.round||1].join('/')
 const same=$('.summary')?.getAttribute?.('data-room')===stamp
 const cap='<h2>'+sub+'</h2><small>'+stage+'</small>'
 if(!same){
  $('#desk').innerHTML=svg(defs())+`<div class="salon summary" data-room="${stamp}"><div class="soundspot">${corner}${btn('profile','我的资料')}${btn('audio','声音')}</div><div class="bamboo"><div class="cap">${cap}</div><div class="announce" aria-live="polite">${seats}</div><div class="guestList">${list}</div><div class="navrow rosterActions">${actions}</div></div></div>`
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
function ledgerView(g){
 const me=g.me
 const rows=(g.ledger||[]).map((e,i)=>{
 const who=k=>safe(g.players[k].name)+(k===me?'（我）':'')
 const delta=e.winner===me?e.payers.length*e.amount:e.payers.includes(me)?-e.amount:0
 const item=e.self?'自摸':'点炮'
 return '<div class="bill"><b>'+ (i+1)+'　'+who(e.winner)+' · '+safe(e.name)+' · '+item+'</b><span>我 '+(delta>0?'+':'')+delta+'</span><small>'+e.payers.map(who).join('、')+(e.payers.length>1?' 各':'')+'付 '+e.amount+' 分'+(e.self?'（牌型 '+e.base+' + 自摸 1）':'')+'</small></div>'
 }).join('')
 return '<div class="read">'+(rows||'本局无人胡牌，四家分数不变。')+'</div>'+line('本局我的得分',String(g.players[me].points))
}

function portraits(g){
 return '<div class="boardFaces">'+range(4,i=>portrait(g.players[i].avatar??i,'at'+((i-g.me+4)%4)+(i===0?' banker':'')+(i===g.turn&&['play','ask'].includes(g.phase)?' lit':'')))+'<button class="selfEdit at0" data-ui="profile" aria-label="我的资料"></button></div>'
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
 const head=waiting?'换三张':'换给'+target+'　·　来自'+from
 const summary=waiting?(locked?'已确认　等待其他玩家 '+ready+'/4':'选择三张同花色的牌　'+picks.length+'/3'):(g.actions.length?'金边为新牌，请定缺':'已定缺，等待其他玩家')
 const zone=arena()
 if(zone.span<245){
  const h=clamp(zone.span-22,119,180),size=Math.min(84,h*.6)
  const headline=waiting?'换三张':head
  const line2=waiting?(locked?'已确认 · '+ready+'/4':'同花色三张 · '+picks.length+'/3'):summary
  const cx=waiting?800:Math.min(800,880-padR)
  return group('translate('+cx+' '+zone.mid+')',rect(-305,-h/2+5,610,h,20,'#021824','opacity=".66"')+
   rect(-305,-h/2,610,h,20,'url(#metal)',edge('url(#gilt)',3))+
   txt(-148,-10,headline,waiting?39:24,gold,serif)+txt(-148,32,line2,23,'#fff7df')+
   range(3,j=>group('translate('+(37+103*j)+' 0)',
    rect(-size/2,-size*.65,size,size*1.3,9,'#0a1c27',edge('#a78e59',2))+
    (taken[j]==null?txt(0,9,'＋',32,'#82a999'):faceAt(taken[j],0,0,size,size*1.32)))))
 }
 const zoom=Math.min(1+Math.max(0,gapY())*.00054,Math.max(.49,(zone.span-22)/327))
 return group('translate(800 '+zone.mid+') scale('+zoom+')',rect(-304,-159,608,318,32,'#041925','opacity=".6"')+
 rect(-299,-162,598,314,30,'url(#metal)',edge('url(#gilt)',3))+
 txt(0,-98,head,waiting?46:37,gold,serif)+
 range(3,j=>group(`translate(${(j-1)*112} -6)`,
 rect(-48,-63,96,126,12,'#0a1c27',edge('#a78e59',2))+
 (taken[j]==null?txt(0,7,'＋',38,'#6f948c'):faceAt(taken[j],0,0,87,117))))+
 txt(0,118,summary,29,'#f2f2d6'))
}

const root=document.getElementById('jade')
const $=q=>root.querySelector(q)
const svg=content=>`<svg class="art" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 1600 ${tableH}" role="img" aria-label="四人川麻牌桌，自己在下方，逆时针行牌">${content}</svg>`
const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const btn=(a,text,cls='')=>`<button data-ui="${a}" class="${cls}">${text}</button>`
const action=(a,text,cls='')=>`<button data-a="${a}" class="${cls}">${text}</button>`
const line=(t,v)=>`<div class="line"><span>${t}</span><b>${v}</b></div>`
const caption=a=>a.startsWith('缺')?'缺'+'万筒条'[a[1]]:a.length>2&&a.includes('杠')?a.slice(0,2)+' '+label(+a.slice(2)):a
let night=false,sortOn=true,hints=true,state,selected,toastTimer,layer='',page=0,bookOrigin=''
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
function riverPanel(g){
 const last=mostRecent(g)
 const rows=range(4,d=>{
  const i=(g.me+d)%4,q=g.players[i]
  if(!q)return ''
  const tiles=q.river.map((t,j)=>{
   const now=last?.i===i&&j===q.river.length-1
   return '<svg class="'+(now?'newest':'past')+'" viewBox="0 0 80 111" role="img" aria-label="'+label(t)+(now?' 最近打出':'')+'">'+use('z'+t,'')+'</svg>'
  }).join('')
  const who=['自己','下家','对家','上家'][d]
  const melds=q.meld.map(m=>safe(m.kind)+(m.t==null?'':' '+label(m.t))).join('　')
  return '<section class="publicRow"><div><b>'+who+' · '+safe(q.name)+'</b><small>'+q.river.length+' 张</small></div><div class="publicTiles">'+(tiles||'<small>暂未出牌</small>')+'</div>'+(melds?'<small class="shownSets">'+melds+'</small>':'')+'</section>'
 })
 return '<div class="read riverView">'+rows+'</div>'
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
 const prior=layer
 layer=k
 const panel=$('#overlay');panel.hidden=!k
 $('#desk').inert=!!k
 if(demo&&$('.scenes'))$('.scenes').inert=k==='profile'
 if(!k){bookOrigin='';panel.innerHTML='';return}
 if(k==='profile'){
  if(!keep||prior!==k)profileDialog(panel)
  return
 }
 const names={device:'手机实测',menu:'牌桌设置',audio:'声音',book:'牌局记录',river:'牌河大图',chooseKong:'选择杠牌',rules:'试玩规则',tiles:'万 · 筒 · 条',waiting:'可听的牌',invite:'邀请好友',ledger:'得分明细',leaveConfirm:'要离开房间吗？'}
 let body=''
 if(k==='menu')body=line('桌布',btn('theme',night?'月夜蓝':'竹影青'))+line('自动理牌',btn('sort',sortOn?'开':'关'))+line('听牌提示',btn('hint',hints?'开':'关'))+'<div class="navrow">'+btn('profile','我的资料')+btn('audio','声音')+btn('rules','玩法')+btn('tiles','看牌面')+'</div>'
 if(k==='audio'){
  body=line('牌桌音效',btn('sound',sound?'开':'关'))+line('背景音乐',btn('music',music?'开':'关'))+'<div class="navrow">'+btn('softer','音量 −')+'<span class="gauge">'+volume+'%</span>'+btn('louder','音量 ＋')+'</div>'
 }
 if(k==='book')body='<div class="read">'+state.players.map(p=>line(safe(p.name)+' · '+(p.online?'在线':'离线'),safe(p.won||'手牌 '+p.n+' 张')+'　'+p.points+' 分')).join('')+'<br>'+safe([...state.log].reverse().join('\n')||'本局还没有出牌')+'</div>'
 if(k==='river')body=riverPanel(state)
 if(k==='chooseKong')body='<div class="waitChoices">'+state.actions.filter(isSelfKong).map(a=>{
  const t=Number(a.slice(2))
  return action(a,'<svg viewBox="0 0 80 111" aria-hidden="true">'+use('z'+t,'')+'</svg><b>'+caption(a)+'</b>','waitTile')
 }).join('')+'</div>'
 if(k==='rules')body='<div class="read">'+safe(rules)+'</div>'
 if(k==='device'&&demo)body=deviceView()
 if(k==='ledger')body=ledgerView(state)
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
 const more=k==='book'?btn('river','牌河大图'):''
 const cap='<div class="menuCap"><h3>'+names[k]+'</h3>'+more+btn('close','返回','hot')+'</div>'
 panel.innerHTML=`<div class="menu ${k}Box" role="dialog" aria-label="${names[k]}" aria-modal="true">${cap}${body}</div>`
 if(scroll&&$('.read'))$('.read').scrollTop=scroll
}


// Retain the tablecloth, vector tile library and stable touch targets between
// actions. Replacing a pressed button between taps can lose the second tap on iOS.
function mountTable(g,art,faces,buttons,ui,announce){
 const key=geometry+(night?'n':'d')
 const field=$('.fieldLayer')
 const layers=[['.fieldLayer',art],['.handLayer',faces],['.portraitLayer',portraits(g)],
  ['.keyLayer',buttons],['.moveLayer',ui],['.boardInfo',announce]]
 const same=field?.getAttribute?.('data-table')===key
 if(!same){
  const bg=group('translate(0 '+(-bleedT)+') scale(1 '+((tableH+bleedT+bleedB)/750)+')',felt())
  const scene=defs()+bg+group('',art,'class="fieldLayer" data-table="'+key+'"')+group('',faces,'class="handLayer"')
  const controls='<div class="controls">'+btn('book','记录')+btn('menu','设置')+'</div>'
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
 const step=handMetrics().step
 for(const {x,i} of cardLayout(g)){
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
    phase!=='end'&&layer==='ledger'||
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
 const title=swap?(locked?'等待其他人换牌':'换三张'):w?'好友房 · '+g.code:end?'本局结算':p.won?'已胡 · 观战':phase==='choose'?g.actions.length?'请选择缺门':'等待定缺':phase==='ask'?g.players[g.turn].name+' 打出 '+label(g.last.t):can?'轮到你出牌':'等待'+g.players[g.turn].name+'出牌'
 const desc=q=>q?[q.name,q.online?'':'离线',swap?q.locked?'已确认':'换牌中':w?q.ready?'已准备':'未准备':q.missing==null?q.chosen?'已选':'定缺中':'缺'+'万筒条'[q.missing],q.won||''].join(' '):'等待加入'
 const seats=range(4,i=>`<div class="seat">${safe(desc(g.players[i]))}</div>`)
 if(w||end){
 roster(g,w,title,seats)
 }else{
 const art=board(g,g.hand[selected]),faces=cards(g,selected)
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
 const tools=shortcut+tip+(moves?'<div class="move'+(phase==='ask'&&g.actions.length===4?' fourMoves':'')+'">'+moves+'</div>':'<div class="stat">'+info+'</div>')
 mountTable(g,art,faces,buttons,tools,'<h2>'+safe(title)+'</h2>'+seats)
 }
 if(layer)pop(layer,true)
 else if(demo&&typeof requestAnimationFrame==='function')requestAnimationFrame(()=>{if(!layer)measureDemo()})
}


// Capture the chosen physical copy (including duplicates) for the flight only.
// The card never leaves the hand until the server has confirmed the discard.
let launched=null
function submitTile(i,up=0){
 if(!canThrow(i))return
 const card=cardLayout(state).find(v=>v.i===i)
 if(!card)return
 const {h,lift}=handMetrics()
 const y=card.y-(selected===i?lift:0)-clamp(up,0,h*1.1)
 launched={geometry,x:card.x,y,seat:state.me,t:card.t,room:state.code,round:state.round}
 if(demo)selected=i
 else $('[data-hand="'+i+'"]')?.setAttribute?.('data-pending','')
 send('打'+card.t)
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
 const grid=riverGrid(0,n)
 const dx=shot.x-(grid.x0+(j%grid.cols)*grid.u)
 const dy=shot.y-(grid.first+Math.floor(j/grid.cols)*grid.u*1.22)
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
function cancelStroke(discardClick=true){
 if(!stroke)return
 const old=stroke;stroke=null
 old.grip.removeAttribute('transform')
 old.face.removeAttribute('data-push')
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
 const rect=target.getBoundingClientRect(),width=$('#desk').getBoundingClientRect().width
 stroke={i,face,grip,target,id:e.pointerId,x:e.clientX,y:e.clientY,h:rect.height,scale:1600/width,
  round:state.round,v:state.version,hand:state.hand.join(','),drag:false}
 try{target.setPointerCapture(e.pointerId)}catch{}
})
root.addEventListener('pointermove',e=>{
 const s=stroke
 if(!s||e.pointerId!==s.id)return
 const dx=e.clientX-s.x,dy=e.clientY-s.y
 if(!s.drag&&dx*dx+dy*dy<100)return
 s.drag=true
 if(e.cancelable)e.preventDefault()
 const {step,h}=handMetrics()
 const tx=clamp(dx*s.scale*.22,-24,24)*99/step
 const ty=clamp(dy*s.scale,-h*1.48,6)*139/h
 s.grip.setAttribute('transform','translate('+tx.toFixed(1)+' '+ty.toFixed(1)+')')
 s.face.setAttribute('data-push',threshold(dx,dy,s.h)?'release':'move')
})
root.addEventListener('pointerup',e=>{
 const s=stroke
 if(!s||e.pointerId!==s.id)return
 const dx=e.clientX-s.x,dy=e.clientY-s.y
 const drag=s.drag||dx*dx+dy*dy>=100
 const valid=canThrow(s.i)&&s.target.isConnected&&s.face.isConnected&&
  state.round===s.round&&state.version===s.v&&state.hand.join(',')===s.hand
 cancelStroke(drag||!valid)
 if(!drag||!valid||!threshold(dx,dy,s.h))return
 if(e.cancelable)e.preventDefault()
 clickTile()
 submitTile(s.i,-dy*s.scale)
})
for(const k of ['pointercancel','lostpointercapture']){
 root.addEventListener(k,e=>{if(stroke?.id===e.pointerId)cancelStroke()})
}
globalThis.addEventListener?.('blur',()=>cancelStroke())
document.addEventListener?.('visibilitychange',()=>{if(document.hidden)cancelStroke()})

root.addEventListener('click',e=>{
 if(swallowed&&e.detail){swallowed=false;e.preventDefault();return}
 const b=e.target.closest('button')
 if(!b||b.disabled)return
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
 if(id==='river'&&layer==='book')bookOrigin='book'
 if(layer==='menu'&&['rules','audio','tiles','profile'].includes(id))bookOrigin='menu'
 if(layer==='invite'&&['copy','share'].includes(id))return change(id)
 if(['rules','menu','book','river','chooseKong','tiles','waiting','leaveConfirm','audio','ledger','invite','device','profile'].includes(id))return pop(id)
 if(id==='theme')night=!night
 else if(id==='sort')sortOn=!sortOn
 else if(id==='hint')hints=!hints
 else if(id==='undo')selected=undefined
 else return change(id)
 if(!demo)persist('bamboo-prefs',JSON.stringify({night,sortOn,hints}))
 render()
})

root.addEventListener('keydown',e=>{
 if(layer==='profile'&&e.key==='Enter'&&e.target?.id==='profileName'&&!e.isComposing&&e.keyCode!==229){e.preventDefault();return saveProfile()}
 if(e.key==='Escape'&&layer&&!savingProfile){bookOrigin='';return pop('')}
 if(e.key==='Escape'&&!layer&&selected!=null){selected=undefined;return render()}
 if(e.key==='Enter'&&!layer&&!demo&&!e.isComposing&&e.keyCode!==229){
  if(e.target?.id==='code'){e.preventDefault();$('#join').click()}
  else if(e.target?.id==='name'){e.preventDefault();$($('#code').value.trim()?'#join':'#create').click()}
 }
})

const rules="竹里川麻 · 血战到底\n胡牌后可以观战，不再出牌或参与后续输赢。其余人继续，三人胡或摸完最后一张并处理完响应后结算。\n\n以下均为试玩默认\n108 张万筒条，首席坐庄 14 张，其余 13 张，按座号轮转。\n\n换三张 · 定缺前必换\n每人选三张同花色手牌，可选重复牌面。确认前可点牌取消或重选，确认后锁定。四人都确认后，系统随机统一换给下家、对家或上家。换入三张会高亮，再按新手牌定缺。\n\n各自定缺，齐选后公开，先打完缺门。可碰、直杠、暗杠、补杠，不吃，不碰杠缺门。碰后只能打牌。杠从墙尾补牌，暂不计杠分、不抢杠。墙空仅可胡。\n\n响应不限时，全员答复后胡优先，可一炮多响。过胡不锁。点炮后从点炮者下家起找未胡者，自摸后从胡者下家起找。离线保留座位，轮到离线者需等待回来。\n\n四组顺子或刻杠加一对，或门清七对（四张算两对），不能含缺门。平胡 0 番，碰碰胡 1 番，七对 2 番，清一色再加 2 番，最多 3 番。0 至 3 番分别计 1、2、4、8 分。点炮者分付，自摸由其余未胡者各付牌型分加 1。流局保留已得分，暂不查花猪、查大叫。仅记录本局分数。\n\n四人均同意「再来一局」后，原座续局，重新洗牌、换牌、定缺，分数清零。开局前可以离席，开局后刷新或切回原浏览器可回座。房间闲置 1 小时或创建满 6 小时后关闭。\n"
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
 return '<div class="invitation">'+(local?'':qrImage(url))+'<div><div>房间码</div><b>'+state.code+'</b><small>'+hint+'</small><div class="navrow">'+btn('copy','复制链接','hot')+(navigator.share&&!local?btn('share','分享'):'')+'</div></div></div>'
}
function change(id){
 if(id==='home'){location.href='/';return}
 if(id==='practice'){location.href='/practice';return}
 if(id==='copy'){
  const url=link()
  if(navigator.clipboard)navigator.clipboard.writeText(url).then(()=>toast('邀请链接已复制'),()=>prompt('长按复制邀请链接',url))
  else prompt('长按复制邀请链接',url)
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
 const name=fresh?$('#name').value.trim():edit?action.name:undefined
 const avatar=fresh?savedAvatar:edit?action.avatar:undefined
 if(fresh){
  if(!validNick(name)){$('#name').focus?.();return toast('昵称填 1–10 个汉字、字母、数字、下划线或短横线')}
  try{localStorage.setItem('bamboo-nick',stored('bamboo-nick')||'')}catch{return toast('浏览器不能保存座位，请允许本站存储')}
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
   body:JSON.stringify({op,waitFor:watch&&state&&!broken?notice:undefined,code:op==='create'?undefined:code,name,avatar,profileVersion:edit?action.profileVersion:undefined,token:fresh?undefined:token(),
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
   else toast(data.error)
   return
  }
  if(data.leftRoom){forget();toast('已离开房间');return}
  if(data.token){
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
   rememberProfile(me.name,me.avatar)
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
  if(op==='act')$('[data-pending]')?.removeAttribute?.('data-pending')
  root.toggleAttribute('data-sending',false)
  const n=queued;queued=null
  if(edit)profileBusy(false)
  if(done&&n&&state&&n.code===state.code&&(n.op==='profile'||n.version===state.version))api(n.op,n.action)
  else if(n?.op==='profile'){profileBusy(false);profileError('牌桌连接已变更，请重新确认')}
  else if(n&&state&&done)toast('牌局已更新，请重新选择')
  watchAgain()
 }
}
try{
 const p=JSON.parse(stored('bamboo-prefs')||'{}')
 hints=p.hints!==false;sortOn=p.sortOn!==false;night=!!p.night
 const val=Number(stored('bamboo-volume')??65)
 volume=Number.isFinite(val)?Math.max(0,Math.min(val,100)):65
}catch{}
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
