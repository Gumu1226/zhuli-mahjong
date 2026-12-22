const suit = t => Math.floor(t/9)
const label = t => t == null ? '暗牌' : (t%9+1)+'万筒条'[suit(t)]
const range = (n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const rect = (x,y,w,h,r,c,more='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" ${more}/>`
const disk = (x,y,r,c,more='')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" ${more}/>`
const path = (d,c,more='')=>`<path d="${d}" fill="${c}" ${more}/>`
const group = (tf,s,att='')=>`<g transform="${tf}" ${att}>${s}</g>`
const use = (id,tf,att='')=>`<use href="#${id}" xlink:href="#${id}" transform="${tf}" ${att}/>`
const edge = (s,w=2)=>`stroke="${s}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`
const ink='url(#lacquerInk)',green='url(#lacquerGreen)',red='url(#lacquerRed)'
const serif='KaiTi, STKaiti, Kaiti SC, Noto Serif CJK SC, SimSun, serif'
const txt=(x,y,s,size,c='#fffbec',font='sans-serif',w=600,anchor='middle',more='')=>`<text x="${x}" y="${y}" font-size="${size}" font-family="${font}" font-weight="${w}" text-anchor="${anchor}" fill="${c}" ${more}>${s}</text>`
const grad=(id,colors,radial=false,angle=false)=>{
 let tag=radial?'radialGradient':'linearGradient'
 return `<${tag} id="${id}" ${radial?'':angle?'x2="1" y2="1"':'x2="0" y2="1"'}>${colors.split(' ').map((c,i,a)=>`<stop offset="${i/(a.length-1)}" stop-color="${c}"/>`).join('')}</${tag}>`
}
// Open channels show the same ivory as the tile. The GL atlas also uses
// their alpha boundary for the light along the edges of the engraving.
function pip(x,y,r,c){
 return group('translate('+x+' '+y+') scale('+(r/10)+')',
  disk(0,0,8.65,'none',edge(c,2.7))+disk(0,0,4.43,'none',edge(c,1.75))+disk(0,0,1.47,c))
}
function medallion(){
 const petals=range(16,i=>group('rotate('+i*22.5+')',
  path('M0 -16C-1 -18 -4.1 -19 -3.6 -23Q-3.6 -26 0 -26.5Q3.6 -26 3.6 -23C4.1 -19 1 -18 0 -16Z','#fffdf1')))
 const heart=range(6,i=>group('rotate('+i*60+')',
  path('M0 -3Q-6 -8 0 -10Q6 -8 0 -3Z','#fffdf1')))
 return group('translate(40 51)',disk(0,0,32,'none',edge(green,4.2))+
  disk(0,0,21.6,'none',edge(green,12.3))+petals+disk(0,0,12.4,red)+heart+disk(0,0,1.7,'#fffdf1'))
}
function dotFace(n){
 if(n===1)return medallion()
 if(n===2)return pip(40,28,19,green)+pip(40,74,19,ink)
 if(n===3)return pip(21,21,15.6,ink)+pip(40,51,15.6,red)+pip(59,81,15.6,green)
 if(n<6)return range(4,i=>pip(21+38*(i%2),23+56*(i>>1),15.6,i===0||i===3?green:ink))+
  (n===5?pip(40,51,15.6,red):'')
 if(n===6)return range(6,i=>pip(26.35+27.3*(i%2),[19,55.35,82.65][i>>1],14.4,i<2?green:red))
 if(n===7)return range(3,i=>pip(17+23*i,15+9*i,12.6,green))+
  range(4,i=>pip(27.3+25.4*(i%2),58.3+25.4*(i>>1),13.4,red))
 if(n===8)return range(8,i=>pip(28.95+22.1*(i%2),17.95+22.1*(i>>1),11.6,ink))
 return range(9,i=>pip(17+23*(i%3),21+30*Math.floor(i/3),11.7,[green,red,ink][Math.floor(i/3)]))
}
function stem(x,y,c=green,width=1,height=1){
 const cane=path('M0 -20C-8 -20 -10.9 -13 -6.8 -7Q-10.7 0 -6.8 7C-10.9 13 -8 20 0 20C8 20 10.9 13 6.8 7Q10.7 0 6.8 -7C10.9 -13 8 -20 0 -20Z'+
  'M-1.85 -15.5A1.85 1.85 0 0 1 1.85 -15.5V15.5A1.85 1.85 0 0 1 -1.85 15.5Z',c,'fill-rule="evenodd"')
 return group('translate('+x+' '+y+') scale('+width+' '+height+')',cane)
}
// The one of bamboo is a crested bird on a loop-ended perch.
function kingfisher(){
 const outline=(d,w)=>path(d,'none',edge(green,w))
 const plume=path('M12 21Q21 17 28 18C22 6 35 4 42 10Q58 11 72 3Q66 12 50 15L30 24Z',green)+
  path('M31 16C27 9 34 8 40 13Z','#fffdf1')
 const tail=path('M21 51Q22 67 29 89Q27 67 31 53Q35 89 42 98Q40 76 47 52Q48 74 54 89Q52 63 58 50Z',green)+
  path('M34 55L40 60L45 55L40 68ZM36 70L41 74L42 71L40 80Z','#fffdf1')
 const wing=outline('M32 26C13 27 12 35 19 48Q30 53 47 45Q63 36 55 22Q52 18 46 25',4.1)+
  path('M29 25Q27 40 10 61Q22 56 31 34Q30 40 24 48Q33 44 36 29Q36 36 31 44Q39 40 42 28Q42 35 39 39Q47 36 48 25Z',green)
 const head=disk(38,21,11.8,'#fffdf1',edge(green,3.7))+disk(37,21,6.4,red)+disk(37,21,2.4,'#fffdf1')
 const perch=outline('M16 51Q41 50 65 49M14 57Q24 53 26 48',3.9)+
  disk(11,51,5,'none',edge(green,3.6))+disk(69,49,5,'none',edge(green,3.6))
 return tail+wing+plume+head+perch
}
function bamboo(n){
 if(n===1)return kingfisher()
 if(n===2)return stem(40,28,green,1.12,1.07)+stem(40,74,green,1.12,1.07)
 if(n===3)return stem(40,28)+stem(20,74)+stem(60,74)
 if(n===8){
  const bend='M14 13V41L40 18L66 41V13'
  const half=path(bend,'none',edge(green,15.5))+path(bend,'none',edge('#fffdf1',3.4))
  return half+group('translate(0 102) scale(1 -1)',half)
 }
 if(n===7||n===9)return range(9,i=>n===7&&i<3&&i!==1?'':stem(17+23*(i%3),20+31*Math.floor(i/3),
  i===1||n===9&&i%3===1?red:green,.98,.68))
 if(n===6)return range(6,i=>stem(17+23*(i%3),28+46*Math.floor(i/3)))
 return range(4,i=>stem(18+44*(i%2),28+46*(i>>1)))+(n===5?stem(40,51,red):'')
}
// Inked paths use the same 80 × 102 face in the SVG table and the atlas.
// The carved set mixes everyday numerals with 伍 and a running-script 七.
const blackRanks=[
 'M9 18C20 19 37 14 51 12C60 10 66 13 70 21Q72 25 67 24C52 20 41 21 26 24C17 26 12 25 9 20Q8 19 9 18Z',
 'M25 13C32 13 38 8 43 7C48 6 53 10 55 14Q56 16 53 16C46 15 41 16 34 18Q27 20 25 13Z'+
 'M9 28C21 29 38 24 49 22C58 20 66 23 70 32Q72 37 67 36C50 30 38 30 24 34C17 36 12 34 9 30Q8 29 9 28Z',
 'M26 11C33 10 38 5 42 5Q47 5 52 10Q54 12 51 13Q45 13 36 16Q29 18 26 11Z'+
 'M27 21C33 21 40 16 45 17Q50 18 51 22Q51 24 48 24Q42 24 35 26Q29 27 27 21Z'+
 'M9 32C19 33 37 29 49 27C59 26 65 29 69 37Q71 42 65 40C49 35 39 35 25 39C16 41 11 38 9 34Q8 33 9 32Z',
 'M13 16Q18 15 22 16C32 14 45 8 54 9Q64 10 69 19Q70 21 67 21L64 22C61 30 53 37 47 38Q45 38 44 34C38 32 31 33 27 35Q27 39 24 38C19 36 16 28 13 21Q11 17 13 16Z'+
 'M23 21Q24 27 27 31Q32 26 30 19Z'+
 'M36 18Q37 25 33 29L41 28Q39 24 41 16Z'+
 'M49 15C47 19 45 25 48 28Q50 30 53 27C57 21 57 13 49 15Z',
 'M26 5Q30 5 34 11Q36 13 32 17L29 20C28 25 31 34 28 40Q27 42 24 40Q19 37 21 25Q16 29 9 32Q6 33 8 30C17 21 23 13 24 7Q24 5 26 5Z'+
 'M37 12Q43 11 50 6Q54 4 61 10Q64 14 59 14L49 15L47 19L54 17Q58 16 63 21Q65 23 62 24L58 28Q67 27 72 35Q74 39 69 38C58 34 46 33 34 37Q30 38 31 34L36 32L38 25Q34 24 33 20L40 20L41 16Q38 15 37 12Z'+
 'M46 24L44 31L50 29L52 23Z',
 'M33 8Q37 4 39 5Q46 8 48 14L44 17L55 15C63 13 69 18 70 22Q70 25 67 24C51 21 38 21 23 25Q14 28 9 21Q8 19 11 19Q23 19 36 17L32 11Q31 10 33 8Z'+
 'M29 26Q34 26 39 32C34 36 25 40 17 41Q14 41 16 39Q25 33 29 26Z'+
 'M43 26C56 27 61 31 61 38Q60 43 55 40C51 37 48 31 43 26Z',
 'M28 9Q33 4 36 5L44 12Q45 14 41 15Q39 17 39 21C46 16 51 10 58 10C63 10 68 15 67 18Q66 19 62 18C55 17 48 22 39 26C39 31 43 32 49 30C55 28 60 29 61 33C63 38 55 40 47 40C39 40 33 38 31 31Q20 39 12 41Q8 42 11 38L30 25C31 17 28 14 27 11Q26 10 28 9Z',
 'M25 15Q29 14 36 23Q37 25 34 27C28 32 19 37 10 39Q7 40 9 37C18 30 22 23 25 15Z'+
 'M31 11Q37 4 41 7C49 12 53 23 70 27Q75 28 71 32C67 36 58 38 52 35C46 32 44 17 38 14Q35 12 31 13Q29 13 31 11Z',
 'M26 5Q33 4 40 10L39 14L50 8Q54 6 62 14Q64 16 61 18C54 22 49 31 56 30Q62 30 65 19Q66 17 67 20Q67 26 70 30C76 37 66 39 55 39C38 39 40 30 47 18L38 22C34 31 23 39 13 41Q10 41 12 39Q23 30 26 23C20 25 15 23 12 18Q11 16 14 16L28 16Q29 11 25 7Q24 5 26 5Z'
]
// A narrow 艹 and four open counters sit above the long leftward sweep.
const redWan=
 'M36 43C31 45 29 49 30 54Q31 59 36 56L41 54L40 57Q35 59 28 59Q29 63 34 62L51 59Q53 58 50 56Q48 55 46 56L47 53Q55 54 52 51Q50 49 48 49Q47 44 42 43L42 50L35 52Q37 47 36 43Z'+
 'M23 64Q25 63 29 64L47 61Q51 61 56 66Q58 68 55 68Q52 72 49 74L43 74L43 77L57 74Q62 73 71 82Q73 84 67 84C64 90 56 98 49 99Q47 99 47 96Q46 93 42 90Q40 89 43 89L50 92Q56 89 59 80Q54 79 43 81L43 84L47 83L46 81.5Q53 81 53 86Q53 89 49 87L48 86L36 89Q33 89 32 85L37 85L37 82L29 83Q28 89 30 97Q30 100 26 97Q22 95 22 84Q12 87 7 81Q6 79 8 79Q19 80 37 78L37 76L30 77Q26 79 25 74Q24 68 23 65Z'+
 'M30 66.5L31 70L37 69L37 65.5Z M43 65L43 68L49 67L49 64Z'+
 'M31 72L31.5 75L37 74L37 71Z M43 70.5L43 73L47.5 72L49 69Z'
function wan(n){
 const carve=(d,fill)=>path(d,fill,edge('url(#cutRim)',1.6)+' fill-rule="evenodd" paint-order="stroke fill"')
 return carve(blackRanks[n-1],ink)+group('translate(0 1.72) scale(1 .96)',carve(redWan,'url(#lacquerVermilion)'))
}
