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
 if(state?.solo){
  training.rename(name,avatar)
  rememberProfile(name,avatar,!savedNick&&name===guestNick)
  pop('');reflectTraining()
  return toast('资料已保存')
 }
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
