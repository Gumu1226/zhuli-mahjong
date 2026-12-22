// Older clients send a table version with each move and vote. A take-back
// or withdrawal invalidates only that seat's outstanding requests. A normal
// table change increments version past this window and expires all four.
function invalidateInput(g,p){
  if(g.ballot)return; // opening and closing the ballot already invalidate moves
  if(g.inputs?.through!==g.version)g.inputs={first:g.players.map(()=>g.version)};
  g.inputs.first[p.i]=g.inputs.through=++g.version;
}
function inputVersion(g,p){
  return g.inputs?.through===g.version?g.inputs.first[p.i]:g.version;
}
function currentInput(g,p,version){
  return Number.isSafeInteger(version)&&version>=inputVersion(g,p)&&version<=g.version;
}

// Only a seat holder can delegate. The revision belongs to that seat, so
// another player's discard does not invalidate a pending take-back.
function stopTrust(p){
  delete p.trust;
  p.trustRevision=(p.trustRevision||0)+1;
}
function changeTrust(g,p,body){
  const {mode,round,revision}=body.order||{};
  check(!["seat","target","me","i"].some(k=>k in body||k in Object(body.order)),"只能操作自己的托管");
  check(mode==="round"||mode==="off","请选择托管范围");
  check(Number.isSafeInteger(body.version)&&body.version>=(g.matchStart||0)&&body.version<=g.version&&
    round===g.round&&revision===(p.trustRevision||0),"托管状态已变化，请重新确认");
  if(mode==="off"){
    check(p.trust,"当前未托管");
    stopTrust(p);
    // A seat with no legal move cannot have a pending move to invalidate.
    // Leave another player's in-progress discard gesture undisturbed.
    if(actions(g,p).length)invalidateInput(g,p);
    return;
  }
  check(!p.trust&&!g.ballot,"请先接管或完成投票");
  check(["swap","choose","play","ask"].includes(g.phase)&&!p.won,"只能在本局胡牌前开启托管");
  p.trust=mode;
  p.trustRevision=revision+1;
}
function seatView(g,p,now){
  const view=project(g,p,now);
  if(g.matchStart)view.matchStart=g.matchStart;
  if(inputVersion(g,p)!==g.version)view.inputVersion=inputVersion(g,p);
  if(p.trustRevision)view.trustRevision=p.trustRevision;
  if(p.trust)view.actions=[];
  g.players.forEach((q,i)=>{if(q.trust)view.players[i].trust=q.trust});
  return view;
}

// At most one pending wakeup per room, even when every browser is closed.
// Never store tokens, wall tiles, hand snapshots or a pre-selected move in a timer.
function trustService({rooms,clock,expired,dropRoom,deal,roll,reelId,delay}){
  const jobs=new Map();
  function cancel(g){
    const job=jobs.get(g);
    if(job)clearTimeout(job.timer);
    jobs.delete(g);
  }
  function play(g,p,action){
    const phase=g.phase;
    act(g,p,action,deal,roll);
    recordTurn(g,reelId,p.i,action);
    if(phase!==g.phase||phase==="play")g.version++;
    if(g.phase==="end")for(const q of g.players)if(q.trust)stopTrust(q);
  }
  function pending(g,p){
    return !!p.trust&&!p.won&&actions(g,p).length>0;
  }
  function schedule(g){
    if(!g.players.some(p=>p.trust))return cancel(g);
    const current=jobs.get(g);
    if(current&&current.phase===g.phase&&(g.ballot?current.ballot===g.ballot:
       current.actor&&currentInput(g,current.actor,current.version)&&pending(g,current.actor)))return;
    cancel(g);
    const actor=g.ballot?null:g.players.find(p=>pending(g,p));
    if(!actor&&!g.ballot)return;
    const job={actor,phase:g.phase,version:g.version,ballot:g.ballot};
    // Even without polls, a disconnected yes voter ends the pause at 10s.
    const ms=g.ballot?Math.max(1,Math.min(g.ballot.expiresAt,
      ...g.players.filter(q=>g.ballot.votes[q.i]).map(q=>q.seen+10000))-clock()):delay;
    jobs.set(g,job);
    job.timer=setTimeout(()=>{
      if(jobs.get(g)!==job)return;
      jobs.delete(g);
      if(rooms.get(g.code)!==g||g.closed)return;
      if(expired(g)){dropRoom(g);return}
      const now=clock();
      inspectRoom(g,now);
      if(g.ballot||!actor||!currentInput(g,actor,job.version)||!pending(g,actor))return schedule(g);
      try{
        // Only the current seat's view. No wall, other hand or pending reply.
        const view=project(g,actor,now);
        const choice=trustAdvice(view,"normal");
        play(g,actor,choice.action);
        g.active=now;
      }catch{
        // A failed delegate must not loop or kill the server.
        stopTrust(actor);
        g.roomNotice={version:++g.version,text:"托管已暂停，请本人接管"};
      }
      changed(g);
      schedule(g);
    },ms);
    job.timer.unref?.();
  }
  return {play,schedule,cancel,close(){for(const g of jobs.keys())cancel(g)}};
}
