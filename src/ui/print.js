// Create the file before the native share button is pressed so Safari can
// enter the system picker during that same user activation. No network path.
let reportJob=null
function dismissReport(){
 reportJob=null
}
function printPanel(panel,keep,show=false){
 const card=awardSheet(state,show)
 const stamp=JSON.stringify(card)
 if(keep&&reportJob?.stamp===stamp&&$('.postcardBox'))return
 const task=reportJob={stamp,show}
 panel.innerHTML='<div class="menu postcardBox" role="dialog" aria-modal="true" aria-label="分享战报">'+
  '<div class="printPaper"><img hidden class="reportPrint" alt="竹里川麻结算战报"><span>正在绘制…</span></div>'+
  '<section><div class="menuCap"><h3>分享战报</h3>'+btn('close','返回','hot')+'</div>'+
   '<div class="printIntro">'+safe(card.subtitle)+'</div>'+
   '<button data-ui="showNames" aria-pressed="'+show+'">显示昵称 <b>'+(show?'已开':'已关')+'</b></button>'+
   '<small>'+(show?'战报将包含四位玩家的昵称':'已用座次替代所有昵称')+'，图片不含房间码。</small>'+
   '<div class="printActions"><a hidden download="竹里川麻·第'+card.round+'局.png">保存图片</a>'+
    '<button hidden class="hot" data-ui="sharePrint">系统分享</button></div>'+
   '<small class="printMessage" role="status">也可长按图片保存</small></section></div>'
 const current=()=>reportJob===task&&layer==='postcard'
 const message=$('.printMessage'),paper=$('.printPaper span'),img=$('.reportPrint')
 const failed=()=>{if(current()){paper.textContent='图片生成失败';message.textContent='请返回后重新打开战报'}}
 try{
  const picture=drawPostcard(card)
  picture.toBlob(blob=>{
   if(!current())return
   if(!blob)return failed()
   const reader=new FileReader()
   reader.onload=()=>{
    if(!current())return
    img.onload=()=>{
     if(!current())return
     img.hidden=false;paper.hidden=true
     const link=$('.printActions a')
     link.href=reader.result
     link.hidden=false
     try{
      const file=new File([blob],link.download,{type:'image/png'})
      if(navigator.share&&navigator.canShare?.({files:[file]})){
       task.file=file
       $('[data-ui=sharePrint]').hidden=false
      }
     }catch{}
    }
    img.onerror=failed
    img.src=reader.result
   }
   reader.onerror=failed
   reader.readAsDataURL(blob)
  },'image/png')
 }catch{failed()}
}
async function sharePrint(){
 const task=reportJob
 if(!task?.file||task.sending||layer!=='postcard')return
 task.sending=true
 try{await navigator.share({files:[task.file],title:'竹里川麻 · 牌局战报'})}
 catch(e){
  if(task===reportJob&&e?.name!=='AbortError')$('.printMessage').textContent='无法打开系统分享，请先保存图片'
 }finally{task.sending=false}
}
