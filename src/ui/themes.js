const skinIcons={
 pals:'M5 16Q4 21 10 19Q12 18 14 19Q20 21 19 16Q12 5 5 16ZM4 7a1.6 2.3 0 1 0 .1 0M9 3a1.6 2.3 0 1 0 .1 0M15 3a1.6 2.3 0 1 0 .1 0M20 7a1.6 2.3 0 1 0 .1 0',
 coast:'M12 2V15H3ZM15 7L21 15H15ZM2 18Q5 21 8 19T14 19T22 18',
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
function paletteMark(){
 const swatches=['#f08b62','#f7c457','#70ccb3','#669be1']
 return '<svg aria-hidden="true" viewBox="0 0 32 32">'+
  path('M28 19C25 23 18 19 20 24Q23 30 15 29A13 13 0 1 1 29 15Q29 17 28 19Z','#fff5dc',edge('#ffebbe',1.5))+
  range(4,i=>disk([8,12,19,24][i],[17,10,9,14][i],2.7,swatches[i]))+
  disk(12,23,2.1,'#754c32')+'</svg>'
}
function themeEntry(place){
 const home=place==='foyer'
 return '<div class="'+place+'"><button type="button" data-ui="theme" aria-haspopup="dialog" aria-label="切换主题，当前'+
  tint().title+'" title="切换主题">'+paletteMark()+(home?'':'<span>牌桌主题</span><b>'+tint().title+'</b>'+symbol('M9 5L16 12L9 19'))+'</button></div>'
}
function themePicker(panel){
 const cards=Object.entries(themes).map(([id,q])=>{
  const current=skin===id
  return '<button type="button" data-ui="look-'+id+'" aria-pressed="'+current+'">'+
    '<i class="sceneWindow" aria-hidden="true">'+(current?symbol('M5 12L10 17L20 6'):'')+'</i>'+
    '<b>'+symbol(skinIcons[id])+q.title+'</b><small>'+q.note.split(' · ')[0]+'</small></button>'
 }).join('')
 panel.innerHTML='<div class="menu themePicker" role="dialog" aria-modal="true" aria-label="选择主题">'+
  '<div class="menuCap"><h3>选择主题</h3>'+btn('close','返回')+'</div>'+
  '<div class="themeShelf">'+cards+'</div></div>'
 panel.querySelector?.('.themeShelf [aria-pressed=true]')?.focus?.({preventScroll:true})
}
function closeThemes(key){
 const back=bookOrigin
 bookOrigin=''
 if(key)setLook(key)
 pop(back)
 const button=back==='menu'?'.menuBox [data-ui=theme]':'#desk [data-ui=theme],.scenes [data-ui=theme]'
 root.querySelector?.(button)?.focus?.({preventScroll:true})
}
function moveThemeFocus(e){
 const options=[...root.querySelectorAll('.themeShelf button')]
 if(!options.length)return
 const i=options.indexOf(e.target)
 e.preventDefault()
 options[i<0?0:(i+(e.key==='ArrowLeft'?-1:1)+options.length)%options.length].focus({preventScroll:true})
}
function setLook(key,redraw=true){
 if(!Object.hasOwn(themes,key))return
 skin=key
 if(audioCtx)audioScene()
 root.setAttribute?.('data-skin',skin)
 document.querySelector?.('meta[name="theme-color"]')?.setAttribute?.('content',tint().dim)
 root.querySelector?.('.foyer button')?.setAttribute?.('aria-label','切换主题，当前'+tint().title)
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
 return '<svg viewBox="-4 -4 500 113" aria-hidden="true"><defs><linearGradient id="titleFoil" x2="18%" y2="100%">'+
  '<stop stop-color="#fffdf2"/><stop offset=".6" stop-color="var(--light)"/><stop offset="1" stop-color="var(--foil)"/></linearGradient></defs>'+
  range(4,i=>group('translate('+i*114+' 0) skewX(-4)',path(strokes[i],'url(#titleFoil)','fill-rule="evenodd"')))+
  group('translate(453 12) rotate(4)',rect(0,0,41,44,5,'#b43620',edge('#ffde9c',1.4))+
   rect(3.3,3.3,34.4,37.4,3,'none',edge('#ffe1a9',1.15))+txt(20.5,32,'蜀',28,'#fff2cf',serif,700))+'</svg><span class="announce">竹里川麻</span>'
}
