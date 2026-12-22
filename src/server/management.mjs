// Waiting-room authority follows a player when another seat leaves. No seat
// credential is part of the management view or of a confirmation request.
const present = (p,now)=>!!p&&Number.isFinite(p.seen)&&now-p.seen<10000;
function removeSeat(g,p,now,retire){
  const host=g.players[g.host];
  retire(p);
  g.players.splice(p.i,1);
  g.players.forEach((q,i)=>q.i=i);
  g.host=host!==p?host.i:Math.max(0,g.players.findIndex(q=>present(q,now)));
  g.version++;
}
function manageSeat(g,p,order,now,retire){
  check(g.phase==="wait","开局后保留座位");
  check(g.host===p.i,"仅房主可以管理座位");
  check(order&&Number.isInteger(order.target)&&["transfer","remove"].includes(order.kind),"请选择座位操作");
  const target=g.players[order.target];
  check(target&&target!==p&&target.name===order.name,"座位已变化，请重新选择");
  if(order.kind==="transfer"){
    check(present(target,now),"请转交给在线玩家");
    g.host=target.i;
    g.version++;
    return;
  }
  check(!target.ready||!present(target,now),"已准备的在线玩家受保护");
  target.removed=true;
  removeSeat(g,target,now,retire);
}
function closeBallot(g,text){
  delete g.ballot;
  g.version++;
  g.roomNotice={version:g.version,text};
}
// Check before refreshing p.seen. A stale vote cannot be revived by that
// same player's reconnect request. Long-polls also cross expiry boundaries.
function inspectRoom(g,now){
  if(g.phase==="end")for(const q of g.players)
    if(q.again&&!present(q,now))invalidateInput(g,q);
  let notify=expireConsents(g,now);
  const b=g.ballot;
  if(b&&(now>=b.expiresAt||b.votes.some((ok,i)=>ok&&!present(g.players[i],now)))){
    closeBallot(g,now>=b.expiresAt?"投票超时，保留原桌":"同意者已离线，保留原桌");
    notify=true;
  }
  if(g.phase==="wait"&&now-g.players[g.host]?.seen>=60000){
    const next=g.players.find(q=>present(q,now));
    if(next){
      g.host=next.i;
      g.version++;
      notify=true;
    }
  }
  if(notify)changed(g);
}
function propose(g,p,order,now){
  check(g.phase!=="wait"&&g.players.length===4&&!g.ballot,"当前不能发起投票");
  const kind=order?.kind;
  check(kind==="dissolve"||kind==="restart","投票类型错误");
  check(kind!=="restart"||(g.phase==="end"&&g.round>=g.rules.rounds),"整场结束后才可重开");
  check(!p.proposeAfter||now>=p.proposeAfter,"请间隔一分钟再发起投票");
  p.proposeAfter=now+60000;
  delete g.roomNotice;
  g.ballot={id:randomBytes(12).toString("hex"),kind,caller:p.i,
    votes:g.players.map(q=>q===p),expiresAt:now+60000};
  g.version++;
}
function decide(g,p,order){
  const b=g.ballot;
  check(b&&b.id===order?.id&&typeof order.yes==="boolean","该投票已结束，请刷新");
  if(order.yes===false){
    closeBallot(g,"投票未通过，保留原桌");
    return;
  }
  b.votes[p.i]=true;
  if(b.votes.every(Boolean))return b.kind;
}
// Reuse the normal four-ready transition. Preserve room rules, accounts and
// expiry, but start with fresh hands, bank, ledger and replay identities.
function restartTable(g,deal,reelId){
  const wall=deal();
  check(Array.isArray(wall)&&wall.length===108,"无法重新发牌");
  reels.delete(g);
  for(const k of ["history","chain","kongRows","rob","direction","dice","last","ballot","roomNotice"])delete g[k];
  Object.assign(g,{round:1,phase:"wait",log:[],ledger:[],afterPung:false,dealer:0,turn:0});
  for(const q of g.players){
    stopTrust(q);
    for(const key of ["finish","missing","reply","again","won","winTile","offer"])delete q[key];
    Object.assign(q,{bank:0,points:0,ready:false,river:[],meld:[],hand:[]});
  }
  for(const q of g.players)act(g,q,"准备",()=>wall);
  g.version++;
  g.matchStart=g.version;
  recordTurn(g,reelId);
}
