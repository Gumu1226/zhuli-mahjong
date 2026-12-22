function bills(g,entries){
 const me=g.me
 const who=k=>safe(g.players[k].name)+(k===me?'（我）':'')
 return entries.map((e,i)=>{
  const delta=e.winner===me?e.payers.length*e.amount:e.payers.includes(me)?-e.amount:0
  const win=!e.kind||e.kind==='胡牌'
  const item=win?(e.self?'自摸':'胡牌')+' · '+safe(e.name):safe(e.kind)+(e.source?' · '+safe(e.source):'')
  const fans=e.fan==null?'':e.fan+' 番'+(e.fan!==e.paidFan?'（封顶 '+e.paidFan+' 番）':'')+' · '
  const add=e.add??Number(e.self)
  const math=win?fans+'牌型 '+e.base+' 分'+(add?' + 自摸 '+add+' 分':''):e.transferred?'已转给胡家':''
  return '<div class="bill"><b>'+ (i+1)+'　'+who(e.winner)+' · '+item+'</b><span class="'+(delta<0?'neg':'')+'">我 '+signed(delta)+'</span><small>'+e.payers.map(who).join('、')+(win&&!e.self?' 点炮':e.payers.length>1?' 各':'')+'付 '+e.amount+' 分'+(math?'　'+math:'')+'</small></div>'
 }).join('')||'本局没有分数变动。'
}
function ledgerView(g){
 const q=g.players[g.me]
 return '<div class="read">'+profitBreakdown(g)+bills(g,g.ledger||[])+'</div>'+line('本局我的得分',signed(q.points)+(q.total!=null?'　累计 '+signed(q.total):''))
}
function historyView(g){
 const rows=[...(g.history||[]),{round:g.round,scores:g.players.map(p=>p.points),ledger:g.ledger}]
 const numbers=(items)=>items.map(v=>'<b class="'+(v<0?'neg':'')+'">'+signed(v)+'</b>').join('')
 const head='<div class="scoreGrid"><b>局次</b>'+g.players.map((p,i)=>'<span>'+safe(p.name)+(i===g.me?'（我）':'')+'</span>').join('')+'</div>'
 const foot=g.rules.cumulative?'<div class="scoreGrid overall"><b>累计</b>'+numbers(g.players.map(p=>p.total))+'</div>':''
 const body=rows.map(row=>'<details><summary class="scoreGrid"><b>第 '+row.round+' 局</b>'+numbers(row.scores)+'</summary>'+bills(g,row.ledger)+'</details>').join('')
 return '<div class="read">'+head+foot+body+'<small>点开任意一局查看逐笔收支</small></div>'
}
