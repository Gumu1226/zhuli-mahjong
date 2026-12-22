function lobby(){
 if(finale){cancelFinale();root.removeAttribute('data-finishing')}
 table3D?.reset()
 lastView=null;raised=null;launched=null;previousHand=null;drawnTable=null
 const entry=demo?
  btn('wait','入座试一局','hot mainChoice')+
  '<div class="navrow">'+btn('play','直达牌桌')+btn('rules','玩法')+btn('tiles','看牌面')+'</div>':
  `<button class="hot" id="create">创建房间</button><div class="navrow joincode"><input aria-label="房间码" id="code" maxlength="8" placeholder="8 位房间码" autocomplete="off" inputmode="numeric" enterkeyhint="go" pattern="[1-9][0-9]{7}"><button id="join">加入</button></div><div class="navrow">${btn('rules','玩法','smallBtn')}${btn('practice','试一局','smallBtn')}<div id="resume"></div></div>`
 $('#desk').innerHTML=svg(defs())+`<div class="salon"><div class="soundspot">${btn('profile',badge(),'profileTag')}${btn('audio',symbol(signs.audio)+'声音')}${demo&&root.dataset?.live?'<a class="backLive" href="/">回好友房</a>':''}${demo?'':viewButton()}</div>${looks('foyer')}<div class="brand"><h1>${wordmark()}</h1><div class="smallline">四人好友房　·　血战到底</div>${entry}</div></div>`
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
