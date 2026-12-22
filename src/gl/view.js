// Direct links override the local preference without changing it for future visits.
const viewParam=typeof URLSearchParams!=='undefined'?new URLSearchParams(globalThis.location?.search).get('view'):null
let use3D=(viewParam??stored('zhuli-view'))==='3d'
let table3D
function viewButton(){
 return '<button type="button" data-ui="view3d" aria-pressed="'+use3D+'">3D 牌桌</button>'
}
function setView(enabled,manual=true){
 cancelStroke()
 use3D=enabled
 if(manual){
  persist('zhuli-view',enabled?'3d':'2d')
  if(location.protocol!=='file:'){
   const url=new URL(location.href)
   if(enabled)url.searchParams.set('view','3d')
   else url.searchParams.delete('view')
   history.replaceState(history.state,'',url)
  }
 }
 if(!enabled){
  root.removeAttribute('data-gl')
  table3D?.dispose()
  table3D=null
 }
 // Recompute the rack and hit areas without reloading or clearing the room code.
 for(const el of root.querySelectorAll('[data-ui="view3d"]'))el.setAttribute('aria-pressed',String(enabled))
 fitTable()
 if(!state)toast(enabled?'已开启 3D 牌桌':'已切换为普通牌桌')
}
