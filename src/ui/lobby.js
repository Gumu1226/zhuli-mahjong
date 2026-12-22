const lobbyIcons={
 book:'M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21M5 9L9 9.5M15 9.5L19 9M5 13L9 13.5M15 13.5L19 13',
 record:'M4 20H19Q21 20 21 18V16H7V18A2 2 0 0 1 3 18V6A2 2 0 0 1 5 4H19V13M8 9H15M8 12H13',
 code:'M5 4H19A2 2 0 0 1 21 6V18A2 2 0 0 1 19 20H5A2 2 0 0 1 3 18V6A2 2 0 0 1 5 4ZM7 9H7.2M12 9H12.2M17 9H17.2M7 13H7.2M12 13H12.2M17 13H17.2M10 16.5H14',
 copy:'M8 8H20V21H8ZM4 16H3V3H15V4'
}
// The pavilion and the two ivory tiles share a 32-unit grid. Keep the
// ornamental engraving separate from the text and out of the hit targets.
function entryMark(room){
 const ink='currentColor'
 const art=room?
  path('M16 1L18 5Q22 10 31 9L28 12Q16 15 4 12L1 9Q10 10 14 5ZM5 14Q16 16 27 14L26 16H6ZM7 17H10V25H7ZM22 17H25V25H22ZM13 17H15V25H13ZM17 17H19V25H17ZM5 26H27V28H5ZM3 29H29V30H3Z',ink)+
   path('M11 10L16 6L21 10Q16 11 11 10', 'var(--entry-glint)'):
  rect(4,6,16,23,3,'none',edge(ink,1.8))+
  group('rotate(15 21 15)',path('M17 3H25Q28 3 28 6V23Q28 26 25 26','none',edge(ink,1.8)))+
  disk(12,17,4.5,'none',edge(ink,1.5))+disk(12,17,2.1,ink)
 const home=path('M3 14L14 4Q16 2 18 4L29 14M6 12V26Q6 28 9 28H23Q26 28 26 26V12M16 12V22M11 17H21','none',edge(ink,2.2))
 return '<svg class="entryMark" viewBox="0 0 32 32" aria-hidden="true">'+
  (room?group('',art,'class="pavilion"')+group('',home,'class="holidayHome"'):art)+'</svg>'
}
// Round ends and a cream keyline keep the picnic lettering legible across devices.
function picnicMark(){
 const letters=[
  'M24 11Q19 31 7 42M19 27H43M30 29L29 86M70 10Q64 29 54 40M64 26H96M82 28L81 79Q81 93 65 87',
  'M16 16Q50 13 84 16V47Q85 52 79 52H21Q16 52 16 47ZM18 33H83M50 17V87M14 70H86M7 88Q49 86 93 88',
  'M23 14C24 45 24 68 10 86M52 17Q51 56 52 76M85 10Q83 54 85 89',
  'M51 7L55 16M95 19Q57 18 18 20Q21 63 7 85M30 43H54M42 32V91M42 46Q35 63 24 74M42 53L53 63M65 42H95M78 31V90M77 45Q70 63 57 77M80 49Q87 67 98 75'
 ]
 const ink=(color,extra)=>range(4,i=>group('translate('+(i*114)+' '+[6,0,5,2][i]+') rotate('+[-5,2,-3,4][i]+' 50 50)',
   path(letters[i],'none',edge(color,[14,12.5,15,11.5][i]+extra))))
 const pad=group('translate(448 1) rotate(16 17 16)',
  path('M4 27Q13 7 23 20Q37 36 19 32Q16 31 12 33Q1 35 4 27Z','#ed9653')+
  range(4,i=>disk([3,10,21,30][i],[15,6,5,13][i],4.1,'#ed9653')))
 return '<svg class="picnicMark" viewBox="-14 -11 505 126" aria-hidden="true">'+
  ink('#fffcf0',13)+ink('#6e3925',0)+pad+'</svg>'
}
function entryEtching(){
 // Two overlapping mountain ridges and a sprig of bamboo, like a woodcut.
 const peaks='M0 68Q8 65 19 58L24 59L34 54L41 55Q54 64 73 66L90 70L132 69Q155 65 162 59L172 61L179 54L184 55L192 47L196 49L200 42L211 37L217 43L223 41L238 54V80H0Z'
 const reed='M190 1Q215 10 223 28Q213 13 190 1M209 7Q198 22 181 26Q190 17 209 7M202 4Q177 12 160 7Q184 3 202 4M218 6Q228 21 225 44Q217 26 218 6M213 8Q215 27 206 36Q206 19 213 8M238 3Q225 9 207 8Q233 2 238 3M2 43Q10 56 14 80H9Q10 68 2 43M8 59Q19 50 38 48Q22 56 8 59M12 69Q23 59 46 61Q30 68 12 69'
 return '<svg class="entryEtching" viewBox="0 0 230 80" preserveAspectRatio="none" aria-hidden="true">'+
  group('translate(230 24) scale(-1 .82)',path(peaks,'currentColor'))+
  group('translate(1 0)',path(peaks,'currentColor','opacity=".52"'))+
  path(reed,'currentColor')+path('M231 0Q217 8 197 8M188 15L212 7M4 58L15 81','none',edge('currentColor',1.5))+'</svg>'
}
function lobbyActions(online){
 const seal=entryEtching()
 const room=online?'<button class="hot" id="create">'+seal+entryMark(true)+'创建房间</button>':
  btn('wait',seal+'入座试一局','hot mainChoice')
 return '<div class="entryPair">'+room+btn('ai',seal+entryMark(false)+'AI 陪练','aiEntry')+'</div>'
}
function salonLight(){
 return '<div class="courtyard" aria-hidden="true">'+range(5,()=>'<i></i>')+'</div>'
}
function lobby(){
 stopDiceRoll()
 clearWatch()
 if(playback)stopPlayback()
 receivedReplay=null
 if(finale){cancelFinale();root.removeAttribute('data-finishing')}
 table3D?.reset()
 lastView=null;raised=null;launched=null;previousHand=null;drawnTable=null
 const entry=demo?
  lobbyActions(false)+
  '<div class="navrow">'+btn('play','直达牌桌')+btn('rules','玩法')+btn('tiles','看牌面')+btn('archive','战绩')+'</div>':
  lobbyActions(true)+`<div class="navrow joincode">${symbol(lobbyIcons.code)}<input aria-label="房间码" id="code" maxlength="8" placeholder="8 位房间码" autocomplete="off" inputmode="numeric" enterkeyhint="go" pattern="[1-9][0-9]{7}"><button id="join">加入${symbol('M9 5L16 12L9 19')}</button></div><div class="navrow quickLinks">${btn('rules',symbol(lobbyIcons.book)+'玩法','smallBtn')}${btn('archive',symbol(lobbyIcons.record)+'战绩','smallBtn')}<div id="resume"></div></div>`
 $('#desk').innerHTML=svg(defs())+`<div class="salon entrance">${salonLight()}<div class="soundspot">${btn('profile',badge(),'profileTag')}${btn('audio',symbol(signs.audio)+'声音')}${demo&&root.dataset?.live?'<a class="backLive" href="/">回好友房</a>':''}${demo?'':viewButton()}</div>${themeEntry('foyer')}<div class="brand"><h1>${wordmark()}${picnicMark()}<strong aria-hidden="true">竹里川麻</strong></h1><div class="smallline">${demo?'牌桌演示':'四人好友房'}<i aria-hidden="true"></i>血战到底</div>${entry}</div></div>`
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
   if(busy||state)return
   draftRoom=loadRoom()
   roomTab=0
   pop('setup')
  }
  const enter=room=>{
   if(busy||state)return
   if(!/^[1-9]\d{7}$/.test(room)){input.focus?.();return toast('请输入 8 位房间码')}
   api(token(room)?'state':'join',undefined,false,room)
  }
  $('#join').onclick=()=>enter(input.value.trim())
  const recent=stored('recent')
  if(recent&&!code&&stored('bamboo-'+recent)){
   $('#resume').innerHTML='<button class="smallBtn">回桌</button>'
   $('#resume button').onclick=()=>enter(recent)
  }
 }
}
