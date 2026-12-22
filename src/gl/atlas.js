async function buildTileAtlas(){
 // Decode all 30 transparent engravings together. The shader supplies the resin.
 const canvas=document.createElement('canvas'),w=224,h=288
 canvas.width=8*w
 canvas.height=4*h
 const inks=tileInks()
 // A pierced bamboo crest. Opposing sprays keep a concealed tile reversible.
 const gold='#f2cd83',ivory='#fff4cd'
 const sprig=path('M0 -21Q14 -56 0 -88Q-14 -56 0 -21Z',ivory)+
  range(2,i=>group('scale('+(i?-1:1)+' 1)',
   path('M9 -15Q18 -52 57 -65Q46 -29 9 -15Z M20 -26Q33 -33 45 -52Q28 -40 20 -26Z',ivory,'fill-rule="evenodd"')+
   path('M23 -8Q44 -25 69 -13Q52 1 23 -8Z',gold)+
   path('M18 -118H63Q65 -96 92 -94V-12','none',edge(gold,5))))
 const crest=sprig+group('rotate(180)',sprig)+
  path('M0 -13L14 0L0 13L-14 0Z M0 -126L10 -118L0 -110L-10 -118Z M0 126L10 118L0 110L-10 118Z',gold)
 const cells=range(30,t=>{
  const n=t%9+1,x=(t%8+.5)*w,y=(Math.floor(t/8)+.5)*h
  const ink=t>27?
   rect(-88,-119,176,238,26,'none',edge(ivory,6))+group('scale(5)',travelSeal(t===28?'pals':'coast')):
   t===27?crest:group('scale(2.63) translate(-40 -51)',t<9?wan(n):t<18?dotFace(n):bamboo(n))
  return group('translate('+x+' '+y+')',ink)
 })
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+canvas.width+'" height="'+canvas.height+'"><defs>'+inks+'</defs>'+cells+'</svg>'
 const img=new Image()
 await new Promise((resolve,reject)=>{
  img.onload=resolve
  img.onerror=()=>reject(new Error('牌面纹理解码失败'))
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)
 })
 canvas.getContext('2d').drawImage(img,0,0)
 return canvas
}
