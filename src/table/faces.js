const suit = t => Math.floor(t/9)
const label = t => t == null ? '暗牌' : (t%9+1)+'万筒条'[suit(t)]
const range = (n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const rect = (x,y,w,h,r,c,more='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" ${more}/>`
const disk = (x,y,r,c,more='')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" ${more}/>`
const path = (d,c,more='')=>`<path d="${d}" fill="${c}" ${more}/>`
const group = (tf,s,att='')=>`<g transform="${tf}" ${att}>${s}</g>`
const use = (id,tf,att='')=>`<use href="#${id}" xlink:href="#${id}" transform="${tf}" ${att}/>`
const edge = (s,w=2)=>`stroke="${s}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`
const blue='url(#lacquerBlue)',green='url(#lacquerGreen)',red='url(#lacquerRed)'
const serif='KaiTi, STKaiti, Kaiti SC, Noto Serif CJK SC, SimSun, serif'
const txt=(x,y,s,size,c='#fffbec',font='sans-serif',w=600,anchor='middle',more='')=>`<text x="${x}" y="${y}" font-size="${size}" font-family="${font}" font-weight="${w}" text-anchor="${anchor}" fill="${c}" ${more}>${s}</text>`
const grad=(id,colors,radial=false,angle=false)=>{
 let tag=radial?'radialGradient':'linearGradient'
 return `<${tag} id="${id}" ${radial?'':angle?'x2="1" y2="1"':'x2="0" y2="1"'}>${colors.split(' ').map((c,i,a)=>`<stop offset="${i/(a.length-1)}" stop-color="${c}"/>`).join('')}</${tag}>`
}
function pip(x,y,r,c){
 let d=disk(0,0,11,c,edge('url(#cutRim)',.78))+
  disk(0,0,8.05,'none',edge('#fffbe7',1.15))+
  disk(0,0,4.1,'none',edge('#fff8dc',1.45))+disk(0,0,1.3,'#fff8df')
 if(r>15)d+=range(12,i=>group('rotate('+i*30+')',disk(0,6.1,.68,'#fff5cb')))
 return group('translate('+x+' '+y+') scale('+(r/11)+')',d)
}
function medallion(){
 const petals=range(12,i=>group('rotate('+i*30+')',
  path('M0 -28.4 C5 -24.9 5.4 -20.4 0 -16.3 C-5.4 -20.4 -5 -24.9 0 -28.4','#fff0c4')+
  path('M0 -26 C3 -23.8 3 -21.7 0 -19.1 C-3 -21.7 -3 -23.8 0 -26',blue)))
 return group('translate(40 51)',disk(0,0,34,blue,edge('url(#cutRim)',1.2))+
  disk(0,0,30.7,'#fff6d8')+disk(0,0,29.4,green)+petals+
  disk(0,0,16.6,'#fff6d8')+pip(0,0,14.9,red))
}
function dotFace(n){
 if(n===1)return medallion()
 if(n===2)return pip(40,29,20,green)+pip(40,74,20,blue)
 if(n===3)return pip(21,21,15,blue)+pip(40,51,15,red)+pip(59,81,15,green)
 if(n<6)return [[21,23],[59,23],[21,79],[59,79]].map(([x,y],i)=>pip(x,y,15.6,i===0||i===3?green:blue)).join('')+(n===5?pip(40,51,15,red):'')
 if(n===7)return pip(16,15,10,green)+pip(40,25,10,green)+pip(64,35,10,green)+range(4,i=>pip(24+32*(i%2),57+27*(i>>1),12.5,red))
 const cols=n===6?2:n===8?2:3
 return range(n,i=>pip(cols===3?16+24*(i%3):24+32*(i%2),n===8?15+24*(i>>1):20+31*Math.floor(i/cols),n===6?14:11,n===8?blue:n===6?(i<2?green:red):[blue,red,green][Math.floor(i/3)]))
}
function stem(x,y,z,c,angle=0){
 const cane=path('M-4 -18H4L3 -2L4 18H-4L-3 1Z',c,edge('url(#cutRim)',.82))+
   [-17,0,17].map(v=>rect(-6,v-2,12,4,1.9,c,edge('url(#cutRim)',.65))).join('')+
   path('M-1 -13.5V-4 M-1 3.5V13.5','none',edge('#fffcea',1.32))
 return group('translate('+x+' '+y+') rotate('+angle+') scale('+z+')',cane)
}
// One bamboo, a small kingfisher with a long jade and cobalt tail.
function kingfisher(){
 const jade=green,lapis=blue,scarlet=red
 const tail=path('M32 51Q11 77 4 95Q16 91 27 78L17 98Q37 86 47 61Z',lapis)+
  path('M35 58Q26 76 13 86M39 66L25 87','none',edge('#93d7bb',1.9))
 const claws=path('M32 67L44 84H53M42 68L55 82H66M41 84L36 87M57 82L51 85','none',edge(scarlet,3.1))
 const crown=path('M21 20Q13 13 6 5Q21 5 31 16Q27 9 25 4Q37 6 41 20Z',scarlet)
 const breast=path('M20 34C8 29 14 17 28 15Q42 12 49 26L70 31L48 37Q42 41 53 53Q63 68 45 73Q25 78 15 61Q10 51 20 34',jade)+
  path('M19 24C25 17 39 17 44 29Q33 32 33 41Q34 52 53 61Q53 73 34 68L25 45Q34 36 26 31Z','#fff6d8')+
  path('M40 28L76 33L40 37Q45 32 40 28',scarlet)+disk(32,25.5,4.4,'#101b30')+disk(33,24.5,1.35,'white')
 const wing=path('M24 37Q12 45 4 75Q17 71 21 66L15 79C36 73 47 55 24 37Z',jade,edge('#ffefc2',1.35))+
  path('M28 44Q19 53 13 65M32 50Q30 59 24 66M36 56L33 63','none',edge('#a6efbf',2.3))
 return tail+claws+crown+breast+wing
}
function bamboo(n){
 if(n===1)return kingfisher()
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
 const carve=(d,fill)=>path(d,fill,edge('url(#cutRim)',1.65)+' fill-rule="evenodd" paint-order="stroke fill"')
 return carve(blackRanks[n-1],'url(#lacquerInk)')+
   group('translate(9 47) scale(.93 .84)',carve(redWan,'url(#lacquerVermilion)'))
}
