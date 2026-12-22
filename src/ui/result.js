// The image only receives a score sheet. A public win description may include
// the discarder by name, so reconstruct it from the ledger even in a replay.
function awardSheet(g,showNames=false){
 const cumulative=!!g.rules?.cumulative,round=g.round||1,rounds=g.rules?.rounds||round
 const final=!!g.final,ranked=final&&(cumulative||rounds===1)
 const outcomes=(g.ledger||[]).filter(row=>row.kind==='胡牌'||!row.kind)
 const rows=g.players.map((p,seat)=>{
  const entry=outcomes.find(x=>x.winner===seat)
  const who=['我','下家','对家','上家'][(seat-g.me+4)%4]
  const won=entry?(entry.self?'自摸':'胡牌')+' · '+entry.name:p.won?'已胡':''
  const status=won||p.finish||'未胡'
  const points=p.points||0,total=cumulative?p.total??points:null
  return {seat,name:showNames?p.name:who,me:seat===g.me,rank:1,points,total,won,status}
 })
 const net=row=>cumulative&&final?row.total:row.points
 for(const row of rows)row.rank+=rows.filter(q=>net(q)>net(row)).length
 if(ranked)rows.sort((a,b)=>a.rank-b.rank)
 const title=final?'本场结算':'本局结算'
 const mode=cumulative?'整场累计':rounds===1?'单局计分':'每局独立'
 const subtitle='血战到底 · 第 '+round+' 局'+(rounds>1?' / 共 '+rounds+' 局':'')
 const list=final&&cumulative?[...(g.history||[]).flatMap(q=>q.ledger||[]),...(g.ledger||[])]:g.ledger||[]
 const best=list.filter(x=>!x.kind||x.kind==='胡牌').reduce((result,x)=>
  !result||x.amount*x.payers.length>result.amount*result.payers.length?x:result,null)
 const highlight=best?'最高单次胡分 · '+(best.self?'自摸':'胡牌')+' '+best.name+' +'+best.amount*best.payers.length:
   list.length?'共 '+list.length+' 笔收支':'本局无分数变动'
 return {skin,theme:tint().title,title,subtitle,mode,round,rounds,final,cumulative,ranked,highlight,rows,
  demo:demo&&!g.solo,practice:!!g.solo}
}
function myResult(g,card){
 const me=card.rows.find(r=>r.me)
 const value=card.cumulative&&card.final?me.total:me.points
 const scope=card.cumulative&&card.final?'我的总分':'我的本局得分'
 const peers=card.rows.filter(r=>r.rank===me.rank).length
 const lead=card.ranked?(peers>1?'并列':'')+'第 '+me.rank+' 名':me.status
 const badge=card.demo?'演示':card.practice?(trainingLabels[g.level]||'')+'陪练':''
 return '<section class="myAward" aria-label="我的结算"><div class="awardLabel">'+
  (badge?'<span>'+badge+'</span>':'')+scope+'</div><div class="awardPoints'+(value<0?' debt':'')+'">'+signed(value)+'<small> 分</small></div>'+
  '<div class="awardCaption">'+safe(lead)+'</div><div class="awardTools">'+
   (receivedReplay?.key?btn('currentReplay','复盘'):'')+
   btn('postcard',symbol('M6 10H4Q3 10 3 12V20H21V12Q21 10 20 10H18M12 15V2M7 7L12 2L17 7')+'分享战报','printAction')+'</div></section>'
}
function profitBreakdown(g){
 const me=g.me,by=[0,0,0],totals=['胡牌','杠分','其他']
 for(const item of g.ledger||[]){
  const index=!item.kind||item.kind==='胡牌'?0:['直杠','暗杠','补杠'].includes(item.kind)?1:2
  by[index]+=item.winner===me?item.amount*item.payers.length:item.payers.includes(me)?-item.amount:0
 }
 return '<div class="receipt">'+by.map((n,i)=>'<span>'+totals[i]+'<b class="'+(n<0?'neg':'')+'">'+signed(n)+'</b></span>').join('')+'</div>'
}
