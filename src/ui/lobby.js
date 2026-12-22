const lobbyIcons={
 create:'M9 19H5Q3 19 3 17V5Q3 3 5 3H13Q15 3 15 5V7M11 10H19Q21 10 21 12V19Q21 21 19 21H11Q9 21 9 19V12Q9 10 11 10ZM12 15.5H18M15 12.5V18.5M6.5 6H11',
 practice:'M8 4Q8 2 10 3L21 11Q22 12 21 13L10 21Q8 22 8 20ZM3 6V18',
 code:'M3 9H21M3 15H21M10 4L7 20M17 4L14 20',
 copy:'M8 8H20V21H8ZM4 16H3V3H15V4'
}
function salonLight(){
 return '<div class="courtyard" aria-hidden="true">'+range(5,()=>'<i></i>')+'</div>'
}
function lobby(){
 if(playback)stopPlayback()
 receivedReplay=null
 if(finale){cancelFinale();root.removeAttribute('data-finishing')}
 table3D?.reset()
 lastView=null;raised=null;launched=null;previousHand=null;drawnTable=null
 const entry=demo?
  btn('wait',symbol(lobbyIcons.practice)+'入座试一局','hot mainChoice')+
  '<div class="navrow">'+btn('play','直达牌桌')+btn('rules','玩法')+btn('tiles','看牌面')+btn('archive','战绩')+'</div>':
  `<button class="hot" id="create">${symbol(lobbyIcons.create)}创建房间</button><div class="navrow joincode">${symbol(lobbyIcons.code)}<input aria-label="房间码" id="code" maxlength="8" placeholder="8 位房间码" autocomplete="off" inputmode="numeric" enterkeyhint="go" pattern="[1-9][0-9]{7}"><button id="join">加入</button></div><div class="navrow quickLinks">${btn('rules',symbol(signs.book)+'玩法','smallBtn')}${btn('practice',symbol(lobbyIcons.practice)+'试一局','smallBtn')}${btn('archive',symbol('M4 19V12H8V19M10 19V5H14V19M16 19V9H20V19M2 19H22')+'战绩','smallBtn')}<div id="resume"></div></div>`
 $('#desk').innerHTML=svg(defs())+`<div class="salon entrance">${salonLight()}<div class="soundspot">${btn('profile',badge(),'profileTag')}${btn('audio',symbol(signs.audio)+'声音')}${demo&&root.dataset?.live?'<a class="backLive" href="/">回好友房</a>':''}${demo?'':viewButton()}</div>${looks('foyer')}<div class="brand"><h1>${wordmark()}</h1><div class="smallline">${demo?'牌桌演示':'四人好友房'}　·　血战到底</div>${entry}</div></div>`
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
