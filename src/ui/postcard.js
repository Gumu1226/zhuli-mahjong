// One opaque, self-contained painting. Seeded brushwork also keeps a preview
// and a later export identical when the player toggles anonymous names.
function drawPostcard(card){
 const canvas=document.createElement('canvas')
 canvas.width=1080
 canvas.height=1440
 const c=canvas.getContext('2d')
 const moon=card.skin==='moon',silk=card.skin==='silk'
 const pals=card.skin==='pals',day=pals||card.skin==='coast'
 const [base,sky,mist,accent,light]=pals?
  ['#fff9ec','#ffdfa2','#fff5cd','#33715d','#713e27']:day?
  ['#f4fbff','#66cafa','#d2f6ff','#206687','#103b58']:moon?
  ['#101c39','#254577','#8bc2d5','#b6deff','#d9f6ff']:silk?
  ['#37121e','#892635','#ef9957','#ffb67f','#ffe4b7']:
  ['#092d2a','#17514a','#95bd94','#9cdac0','#e5f7de']
 const gold=day?'#b43e20':'#f5d18b',paper=day?light:'#fff5dc'
 const rule=day?accent:gold
 const sans='"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif'
 const song=day?sans:'"Songti SC","STSong","Noto Serif CJK SC","SimSun",serif'
 const digits=day?sans:'Georgia,"Times New Roman",serif'
 let seed=213
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 function shade(g,...colors){
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v))
  return g
 }
 const wash=(y,h,...colors)=>shade(c.createLinearGradient(0,y,0,h),...colors)
 function box(x,y,w,h,color){
  c.fillStyle=color
  c.fillRect(x,y,w,h)
 }
 function mark(d,fill,line,w=1.5){
  const p=new Path2D(d)
  if(fill){c.fillStyle=fill;c.fill(p,'evenodd')}
  if(line){c.lineWidth=w;c.strokeStyle=line;c.stroke(p)}
 }
 function oval(x,y,w,h,color){
  c.beginPath()
  c.ellipse(x,y,w,h,0,0,Math.PI*2)
  c.fillStyle=color
  c.fill()
 }
 function glow(x,y,r,color){
  oval(x,y,r,r,shade(c.createRadialGradient(x,y,0,x,y,r),color,color.slice(0,7)+'00'))
 }
 function at(x,y,s,angle,draw){
  c.save()
  c.translate(x,y)
  c.rotate(angle)
  c.scale(s,s)
  draw()
  c.restore()
 }
 function text(str,x,y,size,color,max=900,font=sans,weight=500,align='left'){
  c.font=weight+' '+size+'px '+font
  c.fillStyle=color
  c.textAlign=align
  c.textBaseline='middle'
  c.direction='ltr'
  c.fillText(str,x,y,max)
  return Math.min(max,c.measureText(str).width)
 }
 function seal(x,y,s){
  if(day){
   oval(x,y,24,24,accent)
   return text(s,x,y,28,base,34,sans,700,'center')
  }
  at(x,y,1,.055,()=>{
   box(-21,-21,42,42,'#b13325')
   c.lineWidth=1.5
   c.strokeStyle=gold
   c.strokeRect(-19,-19,38,38)
   text(s,0,1,28,paper,34,song,700,'center')
  })
 }
 function pavilion(x,y,s,levels){
  at(x,y,s,0,()=>{
   for(let i=0;i<levels;i++)at(0,-i*47,1-i*.13,0,()=>{
    box(-58,-48,116,51,base)
    for(let j=-4;j<=4;j++)box(j*12-3,-33,6,20,rand()>.26?gold:'#995438')
    mark('M-96 -57Q-74 -41 -17 -74L0 -89 17 -74Q74 -41 96 -57Q83 -44 61 -40H-61Q-84 -44 -96 -57Z',base,gold,1.6)
    mark('M-64 -36H64M-58 -20H58',null,base,4)
    box(-2,-106,4,22,base)
   })
  })
 }
 function lantern(x,y,s){
  at(x,y,s,0,()=>{
   glow(0,0,202,'#ff9329ad')
   box(-1.5,-400,3,560,gold)
   for(let i=-3;i<=3;i++)box(i*3,128,2,70-Math.abs(i)*4,i%2?'#ee4d22':gold)
   oval(0,111,9,10,gold)
   const red=shade(c.createRadialGradient(0,7,9,0,9,99),'#ffdc73','#fa6020','#a00d15')
   for(const w of [76,59,32]){
    oval(0,0,w,96,red)
    c.lineWidth=2
    c.strokeStyle='#ffe699b5'
    c.stroke()
   }
   for(const dir of [-1,1]){
    box(-35,dir*91-7,70,14,'#752120')
    box(-34,dir*91-4,68,5,gold)
   }
  })
 }
 function bamboo(x,y,s,rot){
  at(x,y,s,rot,()=>{
   mark('M0 0Q75 90 230 108M113 71Q196 66 304 0M159 88Q213 129 252 210',null,base,4)
   for(const [u,v,a] of [[38,36,1.39],[52,49,.84],[87,64,-1.03],[117,72,1.16],[146,84,.56],[172,96,.16],[183,59,-.99],[222,43,-.16],[240,34,-.95],[256,25,.27],[287,10,-.51],[208,139,1.38],[224,164,.52],[251,206,.92]]){
    at(u,v,.5+rand()*.7,a,()=>{
     mark('M0 0Q40 -36 129 -7Q83 -12 0 0',base)
     mark('M3 -2Q29 -16 69 -15',null,'#c5db8c70')
    })
   }
  })
 }
 function koi(x,y,s,a){
  at(x,y,s,a,()=>{
   const coral=wash(-85,78,'#ffbf55','#ec5226','#932031')
   mark('M-63 11Q-87 -11 -117 1Q-103 23 -135 58Q-90 50 -63 11M28 -23Q-1 -67 -29 -60L-2 -20M23 7Q31 31 -13 44Q2 25 -4 10',coral,gold)
   mark('M-140 -53Q-130 -10 -79 -2C-9 7 -26 -57 45 -39C103 -24 100 11 54 12C-3 13 -42 53 -91 11Q-123 -1 -140 -53',paper,gold,2)
   mark('M86 -9Q75 -40 35 -41Q20 -31 48 -22Q40 -2 68 1ZM22 -41Q-2 -41 -19 -24Q-7 -9 -33 2Q0 24 19 -9ZM-43 19Q-75 25 -99 0Q-74 8 -61 -3Z',coral)
   mark('M85 -4Q118 1 126 -22M84 0Q99 16 118 12',null,gold,2)
   oval(67,-22,5,5,base)
   oval(68,-23,1.7,1.7,paper)
  })
 }
 function picnic(){
  c.lineCap='round'
  for(const y of [402,1410]){
   box(0,y,1080,60,'#ffe9bd')
   box(0,y,1080,30,'#ea804358')
   for(let x=0;x<1080;x+=60)box(x,y,30,60,'#ea804358')
  }
  at(818,273,1,-.09,()=>{
   mark('M-152 -38Q-184 -217 -134 -189L-53 -143Q0 -154 53 -143L134 -189Q184 -217 152 -38C242 187 -242 187 -152 -38Z',wash(-150,121,'#ffae4c','#ffda94'),light,8)
   oval(0,52,124,69,base)
   for(const d of [-1,1])at(0,0,1,0,()=>{
    c.scale(d,1)
    mark('M91 -127L136 -163L138 -82','#ff9973')
    mark('M24 -144Q51 -140 54 -99Q34 -101 24 -144','#dd7534')
    oval(66,4,16,21,light)
    oval(61,-3,5,5,base)
    oval(102,39,25,13,'#ffaf82')
    mark('M0 33Q15 55 30 30M131 16l56 -11M134 34l49 11',null,light,6)
   })
   oval(0,-121,11,24,'#dd7534')
   oval(0,30,10,7,light)
  })
  for(const x of [736,929]){
   oval(x,397,45,34,light)
   oval(x,397,39,28,base)
   at(x,421,1,0,()=>mark('M-11 1v-12M11 1v-12',null,light,5))
  }
  for(const [x,y,s] of [[620,149,.8],[992,89,.47],[1023,349,1],[571,390,.5]])at(x,y,s,.24,()=>{
   for(let j=0;j<6;j++)at(0,0,1,j*1.047,()=>oval(0,23,12,22,'white'))
   oval(0,0,15,15,'#ffa736')
  })
 }
 function bay(){
  oval(906,186,110,110,'#ffdf8c')
  mark('M588 133q30 -4 44 17q6 -25 39 -35M669 88q22 -2 31 11q7 -18 25 -18',null,'white',7)
  box(0,390,1080,72,'#148abd')
  mark('M0 406Q175 370 370 414T740 411T1110 402V462H0Z','#16aec5')
  box(820,85,7,325,light)
  mark('M824 84l-77 18l77 17M651 380Q835 398 993 368L952 416H691Z','#ff673e')
  mark('M807 132Q687 254 689 357L807 370ZM837 110V370L972 350Q896 268 837 110M654 382Q810 401 989 370L982 380Q832 410 660 391Z','white')
  mark('M837 370L972 350Q886 325 837 110M807 370L689 357Q765 299 807 132',wash(110,370,'white','#a4d8ff'))
  for(const y of [415,1406])at(0,y,1,0,()=>{
   mark('M-4 0Q150 52 312 15T680 9T1084 0V52H-4Z','#52d9d5','white',4)
   for(let i=0;i<35;i++)oval(rand()*1080,25+rand()*19,rand()*26,2,'#ffffffa8')
  })
 }
 function evening(){
  box(0,0,1080,540,wash(0,490,base,sky,mist,base))
  glow(806,196,398,light+'88')
  if(!silk){
   oval(806,196,134,134,wash(62,330,paper,moon?light:gold))
   oval(806,196,145,145,'#ffffff06')
   c.lineWidth=1.5
   c.strokeStyle=paper+'88'
   c.stroke()
  }
  for(let i=0;i<30;i++)oval(rand()*1120,240+rand()*170,30+rand()*210,rand()*7,light+'15')
  for(let i=0;i<3;i++){
   let ridge='M-5 450'
   for(let x=0;x<=1120;x+=14){
    const y=329+39*i+Math.sin(x*.018-i*4)*15+Math.sin(x*.039)*7+rand()*6
    const peak=Math.max(0,1-Math.abs(x-608+i*30)/170)+Math.max(0,1-Math.abs(x-1046)/135)
    ridge+='L'+x+' '+(y-peak*(125-i*36))
   }
   mark(ridge+'V470H-5Z',wash(260+i*40,460,sky,base+(i===2?'ff':'70')),gold+'55')
  }
  if(silk){
   for(let j=5;j<13;j++)pavilion(j*90,443,.4+rand()*.35,1)
   pavilion(703,444,.9,3)
   lantern(999,98,.47)
   lantern(654,69,.53)
   lantern(839,149,1.08)
  }else if(moon){
   koi(790,243,1.35,-.66)
   koi(952,289,.67,-1.18)
  }else{
   pavilion(815,435,.91,1)
   bamboo(510,-54,.9,.15)
   at(1112,-52,1,0,()=>{
    c.scale(-1,1)
    bamboo(0,0,1.09,.39)
    bamboo(-40,179,.65,.13)
   })
  }
  box(0,437,1080,84,wash(437,521,sky,base))
  for(let i=0;i<140;i++){
   const x=rand()*1080
   box(x,438+rand()*67,rand()*60,rand()*3,Math.abs(x-800)<115?gold+'9a':light+'35')
  }
  box(0,0,760,522,shade(c.createLinearGradient(0,0,760,0),base,base+'d8',base+'00'))
  box(0,416,1080,112,wash(416,520,base+'00',base))
  for(let i=0;i<215;i++){
   const x=rand()*1080,y=rand()*485
   if(x<520&&y>46&&y<365)continue
   at(x,y,.4+rand()*1.6,rand()*6,()=>box(0,0,rand()*5,2,gold+'93'))
  }
  // Reuse only the four brush paths from the local wordmark. No SVG decoding.
  const glyphs=typeof wordmark==='function'?[...wordmark().matchAll(/<path d="([^"]+)"/g)]:[]
  if(glyphs.length===4)glyphs.forEach((g,i)=>at(87+i*54,69,.47,0,()=>{
   c.transform(1,0,-.07,1,0,0)
   mark(g[1],gold)
  }))
  else text('竹里川麻',85,93,49,gold,209,song,700)
  seal(329,93,'蜀')
 }
 box(0,0,1080,1440,base)
 if(day){
  box(0,0,1080,430,wash(0,390,sky,mist))
  if(pals)picnic()
  else bay()
  text('竹里川麻',85,93,49,light,209,sans,700)
 }else evening()
 if(card.demo||card.practice){
  const x=day?328:385
  if(day){
   box(x+26,67,96,52,accent)
   for(const u of [x+26,x+122])oval(u,93,26,26,accent)
  }else box(x,67,148,52,'#ac3125')
  text(card.demo?'演示局':'练习局',x+74,94,31,day?base:paper,122,sans,700,'center')
 }
 text(card.title,80,231,113,day?light:wash(166,300,paper,'#ffeab1',gold),507,song,700)
 text(card.subtitle,87,344,36,paper,508)
 const totals=card.rows.some(r=>r.total!=null)
 const right=(s,x,y,size,color,max,weight=500,font=sans)=>text(s,x,y,size,color,max,font,weight,'right')
 text(card.ranked?'名次':'座次',83,552,29,accent)
 text(card.mode,193,552,29,accent)
 right('本局得分',totals?770:995,552,29,accent,180)
 if(totals)right('累计得分',995,552,29,accent,180)
 box(84,593,912,2,rule+'93')
 card.rows.forEach((row,i)=>{
  const y=670+i*155
  const first=card.ranked&&row.rank===1
  const pos=card.ranked?row.rank:row.seat+1
  text(String(pos).padStart(2,'0'),83,y,55,first?gold:accent,76,digits)
  const self=row.me&&row.name!=='我'
  const w=text(row.name,193,y-22,43,paper,self?340:390,sans,600)
  if(self)seal(230+w,y-22,'我')
  text(row.status||row.won||'',194,y+32,29,accent,390)
  function score(n,x,main){
   const value=n==null?'—':(n>0?'+':'')+n
   right(value,x,y,main?61:49,n>0?gold:n<0?accent:paper,184,main?700:500,digits)
  }
  score(row.points,totals?770:995,!totals||!card.final)
  if(totals)score(row.total,995,card.final)
  box(84,y+78,912,i===3?2:1,rule+(i===3?'93':'43'))
 })
 if(!day)for(let i=-2;i<16;i++){
  for(let r=8;r<=60;r+=10){
   c.beginPath()
   c.arc(i*96,1450,r,Math.PI,2*Math.PI)
   c.strokeStyle=gold+'30'
   c.lineWidth=1.5
   c.stroke()
  }
 }
 text(card.highlight,540,1282,40,paper,910,song,700,'center')
 for(const x of [424,656]){
  at(x,1360,1,Math.PI/4,()=>box(-5,-5,10,10,gold))
  box(x<540?295:672,1359,113,1.5,gold+'90')
 }
 text(card.theme,540,1360,31,gold,178,song,600,'center')
 return canvas
}
