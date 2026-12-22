const root=document.getElementById('jade')
const $=q=>root.querySelector(q)
const svg=content=>`<svg class="art" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 1600 ${tableH}" role="img" aria-label="四人川麻牌桌，自己在下方，逆时针行牌">${content}</svg>`
const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const btn=(a,text,cls='')=>`<button data-ui="${a}" class="${cls}">${text}</button>`
const action=(a,text,cls='')=>`<button data-a="${a}" class="${cls}">${text}</button>`
const line=(t,v)=>`<div class="line"><span>${t}</span><b>${v}</b></div>`
const caption=a=>a==='胡'&&state?.rob?'抢杠胡':a.startsWith('缺')?'缺'+'万筒条'[a[1]]:a.length>2&&a.includes('杠')?a.slice(0,2)+' '+label(+a.slice(2)):a
let sortOn=true,hints=true,state,selected,toastTimer,layer='',page=0,bookOrigin=''
function toast(s){
 $('.toast').textContent=s
 clearTimeout(toastTimer)
 toastTimer=setTimeout(()=>$('.toast').textContent='',2000)
}
