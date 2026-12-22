import assert from "node:assert/strict";
import test from "node:test";
import { listenLoopback } from "./loopback.mjs";
import { readFileSync } from 'node:fs';
import { server,chooseHost,inlineArtwork } from "../server.mjs";
import { diceDirection } from "../game.mjs";
import { fixture } from "./fixture.mjs";

async function serve(run,controlled=true,clock=Date.now) {
 const app=await listenLoopback(()=>controlled?server(fixture,()=>[2,4],clock):server());
 try{
  const base="http://127.0.0.1:"+app.address().port;
  const call=async(body,headers={})=>{
   const res=await fetch(base+"/api",{method:"POST",headers:{"Content-Type":"application/json",...headers},body:JSON.stringify(body)});
   assert.equal(res.headers.get("Cache-Control"),"no-store");
   const q=await res.json();
   assert.equal(res.status,q.error?400:200);
   return q;
  };
  await run(base,call);
 }finally{app.closeAllConnections();app.close()}
}
test("默认本机与显式同一 Wi-Fi 模式",()=>{
 const ipv4=address=>({family:'IPv4',address,internal:false});
 const cards={'Wi-Fi':[ipv4('192.168.3.9')],bridge:[ipv4('172.29.4.6')],other:[ipv4('8.8.8.8')]};
 assert.equal(chooseHost([],cards),'127.0.0.1');
 assert.equal(chooseHost(['--phone'],cards),'192.168.3.9');
 assert.equal(chooseHost(['--host=172.29.4.6'],cards),'172.29.4.6');
 for(const ip of ['0.0.0.0','8.8.8.8','172.32.4.8','172.29.4.7','255.1.1.1'])assert.throws(()=>chooseHost(['--host='+ip],cards));
 assert.throws(()=>chooseHost(['--phone'],{}));
})
test("默认昵称并发入座时自动避开重名，手动指定的昵称不能被改写",async()=>{
 await serve(async(_,call)=>{
  const guest={name:'竹友98',autoNick:true}
  for(const autoNick of [null,1,'true',false])assert((await call({op:'create',...guest,autoNick})).error)
  for(const name of ['',null,'竹友1','竹友123','竹友XX','<x>','晚风'])assert((await call({op:'create',...guest,name})).error)
  const a=await call({op:'create',name:guest.name})
  const join={op:'join',code:a.code}
  assert.match((await call({...join,name:guest.name})).error,/昵称已占用/)
  const auth={code:a.code,token:a.token}
  assert((await call({op:'profile',...auth,...guest,avatar:0,profileVersion:0})).error)
  const others=await Promise.all([1,2,3].map(()=>call({...join,...guest})))
  const all=[a,...others]
  assert.equal(new Set(all.map(p=>p.token)).size,4)
  const names=['竹友98','竹友99','竹友00','竹友01']
  for(const seat of all){
   const view=await call({op:'state',code:a.code,token:seat.token})
   assert.equal(view.me,seat.me)
   assert.deepEqual(view.players.map(p=>p.name),names)
   assert(view.players.every(p=>!p.token && !('autoNick' in p)))
   assert.equal(view.autoNick,seat.me===0?undefined:true)
  }
  assert.match((await call({...join,...guest})).error,/房间已满/)
  const b=others[0]
  const profile={op:'profile',code:a.code,token:b.token,name:names[b.me],avatar:0,profileVersion:0}
  const changedFace=await call(profile)
  assert.equal(changedFace.autoNick,true)
  const changedName=await call({...profile,profileVersion:changedFace.profileVersion,name:'竹友55'})
  assert.equal(changedName.players[b.me].name,'竹友55')
  assert.equal(changedName.autoNick,undefined)
 })
})
test("入口、同源与昵称、离席、恢复、房间寿命",async()=>{
 let now=0;
 await serve(async(base,call)=>{
  for(const path of ['/','/app.js','/style.css','/rules.txt','/phone','/phone.js','/phone.css','/practice','/practice.js']){
   const res=await fetch(base+path);
   assert.equal(res.status,200);
   const body=await res.text();
   assert(body.length>100);
   if(path==='/practice.js')assert(!body.includes('fetch('));
   if(path==='/phone.js')assert(body.includes('function qrMatrix('));
  }
  for(const url of ['/game.mjs','/server.mjs','/tests/fixture.mjs','/api'])assert(!(await fetch(base+url)).ok);
  const user={op:'create',name:'四喜'};
  assert((await call(user,{origin:'https://example.invalid'})).error);
  for(const name of ['',null,'#nick','有 空 格','<script>','01234567890'])assert((await call({...user,name})).error);
  const a=await call(user);
  const who={code:a.code,token:a.token};
  assert((await call({op:'join',code:a.code,name:user.name})).error)
  const b=await call({op:'join',code:a.code,name:'二白'});
  assert.equal(b.me,1);
  now+=10001;
  const presence=await call({...who,op:'state'})
  assert.equal(presence.players[1].online,false)
  const resumed=await call({op:'state',code:b.code,token:b.token})
  assert.equal(resumed.me,1);assert.equal(resumed.players[1].online,true)
  assert(!resumed.players[1].token);assert(!resumed.token)
  assert((await call({op:'join',code:a.code,name:'二白'})).error)
  const old=await call({...who,op:'state'})
  assert.equal(old.players[1].online,true)
  assert((await call({...who,op:'leave',version:a.version})).leftRoom);
  assert((await call({...who,op:'state'})).error);
  const state={op:'state',code:b.code,token:b.token};
  assert.equal((await call(state)).me,0)
  now+=3600001;assert((await call(state)).error)
  const again=await call(user);
  for(let i=0;i<13;i++){
    now+=1800000;
    const r=await call({op:'state',code:again.code,token:again.token});
    assert.equal(!!r.error,i>=11)
  }
 },true,()=>now)
})
test("四个隔离客户端同时确认，刷新不重复，观战、续局、计分与身份校验",async()=>{
 let now=1000
 await serve(async(base,call)=>{
  const seats=[];
  for(let i=0;i<4;i++){
   const name='竹'+i;
   const s=await call({op:i?'join':'create',code:seats[0]?.code,name});
   assert.equal(s.me,i);assert.match(s.token,/^[a-f0-9]{64}$/);
   seats.push({code:s.code,token:s.token})
  }
  const one=(i,x={})=>call({...seats[i],op:'state',...x});
  const act=async(i,action)=>one(i,{op:'act',version:(await one(i)).version,action});
  const all=()=>Promise.all(seats.map((_,i)=>one(i)));
  const everyone=async names=>{
   const data=await all();
   const res=await Promise.all(data.map((s,i)=>one(i,{op:'act',version:s.version,action:names[i]})))
   assert(res.every(s=>!s.error))
  }
  assert.equal(new Set(seats.map(s=>s.token)).size,4);
  assert((await one(2,{token:'0'.repeat(64)})).error)
  await everyone(['准备','准备','准备','准备'])
  const start=await all();
  assert(start.every(s=>s.phase==='swap'&&s.left===55));
  assert((await act(0,'摇骰子')).error)
  assert((await act(0,'换0,0,0')).error)
  assert((await one(0,{op:'leave',version:start[0].version})).error);
  await act(2,'换0,1,2');
  assert((await act(2,'换0,1,2')).error);
  assert.deepEqual((await one(2)).offer,[0,1,2]);
  assert.deepEqual((await one(0)).offer,[]);
  for(const i of [0,3])await act(i,'换0,1,2');
  for(const s of await all()){
   assert(!('dice' in s || 'direction' in s))
   assert.deepEqual(s.log,[])
  }
  const locked=await one(1,{op:'act',action:'换0,1,2',version:start[1].version,dice:[1,3],direction:3})
  assert.equal(locked.phase,'swap')
  for(const s of await all()){
   assert.deepEqual(s.actions,s.me===0?['摇骰子']:[])
   assert.deepEqual(s.hand,start[s.me].hand)
   assert.deepEqual(s.offer,[0,1,2])
   assert(s.players.every(p=>p.locked))
   assert(!('dice' in s || 'direction' in s))
  }
  assert((await act(1,'摇骰子')).error)
  const rolled=await one(0,{op:'act',action:'摇骰子',version:locked.version,dice:[1,3],direction:3})
  assert.deepEqual(rolled.dice,[2,4])
  assert((await act(0,'摇骰子')).error)
  const deal=await all();
  for(const [i,s] of deal.entries()){
   assert.equal(s.direction,1)
   assert.deepEqual(s.dice,rolled.dice)
   assert.deepEqual(s.log,['换三张 · 换给下家 · 骰子 2 + 4 = 6'])
   assert.deepEqual(s.hand.slice(-3),start[(i+3)%4].hand.slice(0,3))
   assert(!('wall'in s)&&!('token'in s));
   for(const q of s.players)for(const key of ['hand','offer','wall','seen','token','reply'])assert(!(key in q))
  }
  await everyone(['缺1','缺2','缺2','缺2'])
  const [a,b]=await all()
  assert((await one(1,{me:0,op:'act',version:b.version,action:'打0'})).error)
  assert((await one(0,{op:'act',version:a.version-1,action:'打0'})).error)
  assert.deepEqual((await one(0)).hand,a.hand)
  assert.equal((await act(0,'打0')).phase,'ask')
  const win=await act(1,'胡')
  assert(win.players[1].won);assert.deepEqual(win.actions,[])
  const afterWin=await all()
  assert(afterWin.every(s=>s.players.every(p=>!('hand' in p))))
  assert.deepEqual(win.watchHands,afterWin.map(s=>({hand:s.hand,concealed:[]})))
  for(const i of [0,2,3]){
   const forged=await one(i,{me:1,won:true,watchHands:true})
   assert.equal(forged.me,i)
   assert(!('watchHands' in forged))
  }
  assert((await act(1,'自摸')).error)
  now+=11000
  const second=await act(2,'自摸')
  assert.equal(second.players[1].online,false)
  const restored=await one(1)
  assert(restored.players[1].online&&restored.players[2].won)
  assert.deepEqual(restored.watchHands,second.watchHands)
  assert.deepEqual(restored.watchHands[3].hand,(await one(3)).hand)
  assert.deepEqual(restored.actions,[])
  assert(!('watchHands' in await one(3)))
  await act(3,'自摸')
  const end=await all()
  for(const q of end){
   assert.equal(q.phase,'end');assert.equal(q.ledger.length,3)
   assert(!JSON.stringify(q).includes('"watchHands"'))
   assert.equal(q.nextDealer,1)
   assert.deepEqual(q.players.map(p=>p.hand),end.map(s=>s.hand))
   assert.deepEqual(q.players.map(p=>p.hand.length),[13,13,14,14])
   assert(q.ledger.every(row=>!('rob' in row)))
   assert.deepEqual(q.players.map(p=>p.winTile),[undefined,0,14,15])
   assert.deepEqual(q.players.map(p=>p.points),[-11,1,10,0])
  }
  await Promise.all(seats.map((_,i)=>one(i,{op:'vote',version:end[i].version,yes:true})))
  for(const [i,q]of(await all()).entries()){
   assert.equal(q.round,2);assert.equal(q.phase,'swap');assert.equal(q.me,i);
   assert(!('watchHands' in q))
   assert.equal(q.dealer,1);assert.equal(q.turn,1)
   assert.equal(q.hand.length,i===1?14:13)
   assert(!('dice' in q || 'direction' in q))
   assert.deepEqual(q.log,[])
   assert(q.players.every(p=>p.points===0&&!p.won&&!('winTile' in p)&&!('hand' in p)));assert.equal(q.ledger.length,0)
  }
  assert((await one(0,{op:'vote',version:end[0].version,yes:true})).error)
 },true,()=>now)
})
test("常规服务器随机牌序完整终局，四人逐轮查看各自视图",async()=>{
 await serve(async(base,call)=>{
  const creds=[]
  for(let i=0;i<4;i++){
    const s=await call({op:i?'join':'create',code:creds[0]?.code,name:'牌友'+i})
    creds.push({code:s.code,token:s.token})
  }
  let n=0,dice
  for(;;){
   assert(++n<400)
   const states=await Promise.all(creds.map(s=>call({...s,op:'state'})))
   for(const [i,s] of states.entries()){
    if(s.phase==='choose'){
     dice ??= s.dice
     assert.equal(s.direction,diceDirection(s.dice))
     assert.deepEqual(s.dice,dice)
    }else assert(!('dice' in s || 'direction' in s))
    assert.equal(s.me,i);assert.equal(s.hand.length,s.players[i].n)
    assert(!s.wall&&s.players.every(q=>!q.token&&!q.offer&&!q.reply))
    for(const [j,q] of s.players.entries()){
     if(s.phase==='end'){
      assert.deepEqual(q.hand,states[j].hand)
      assert.deepEqual(q.meld,states[j].players[j].meld)
     }else assert(!('hand' in q))
    }
    assert.equal(s.players.reduce((sum,p)=>sum+p.points,0),0)
   }
   if(states[0].phase==='end')break
   const p=states.find(s=>s.actions.length&&!s.actions.includes('取消准备'))
   const a=p.actions.find(x=>!x.startsWith('打'))||p.actions.at(-1)
   const r=await call({...creds[p.me],op:'act',action:a,version:p.version})
   assert(!r.error)
  }
  assert.ok(dice)
 },false)
})

test('资料只可凭本人席位修改，重名、旧版本、篡位和非法头像均不生效',async()=>{
 await serve(async(_,call)=>{
  const badFaces=[false,null,-1,12,0.5,'2','11',[],{}]
  for(const avatar of badFaces)assert((await call({op:'create',name:'青',avatar})).error)
  const a=await call({op:'create',name:'竹',avatar:11}),code=a.code
  for(const avatar of badFaces)assert((await call({op:'join',name:'青',code,avatar})).error)
  const b=await call({op:'join',name:'竹子',code,avatar:11})
  assert.deepEqual(b.players.map(p=>p.avatar),[11,11])
  const read=token=>call({op:'state',code,token})
  const body={op:'profile',token:b.token,code,name:'春风',avatar:4,profileVersion:0}
  for(const v of [{token:null},{token:'0'.repeat(64)},{seat:0},{me:0},{i:0},{profileVersion:'0'},{profileVersion:null},{name:'竹'},...['','a b','<img>','01234567890',null].map(name=>({name})),...badFaces.map(avatar=>({avatar}))])assert((await call({...body,...v})).error)
  const before=await read(b.token)
  assert.equal(before.profileVersion,0)
  assert.equal(before.players[1].name,'竹子')
  const update=await call(body)
  assert.equal(update.me,1);assert.equal(update.version,before.version);assert.equal(update.profileVersion,1)
  assert.deepEqual(update.players.map(p=>p.name),['竹','春风'])
  assert.deepEqual(update.players.map(p=>p.avatar),[11,4])
  assert((await call({...body,name:'过期资料'})).error)
  const other=await read(a.token)
  assert.equal(other.profileVersion,0);assert.deepEqual(other.players,update.players)
  assert(!other.players.some(p=>'profileVersion'in p||'token'in p||'hand'in p))
  const both=await Promise.all([call({...body,token:a.token,name:'小雪'}),call({...body,profileVersion:1,name:'小雪'})])
  assert.equal(both.filter(v=>v.error).length,1)
  assert((await call({op:'leave',token:a.token,code,version:a.version})).leftRoom)
  assert((await call({...body,token:a.token})).error)
  const back=await read(b.token)
  assert.equal(back.me,0);assert.equal(back.players[0].avatar,4)
 })
})
test('胡后改名，点炮、胡牌记录跟随座位，已胡者仍然只能观战',async()=>{
 await serve(async(_,call)=>{
  const seats=[]
  for(const name of ['换三张','换三张甲','雪','雪乙']){
   const {code,token}=await call({op:seats.length?'join':'create',name,code:seats[0]?.code})
   seats.push({code,token})
  }
  const one=(i,x={})=>call({...seats[i],op:'state',...x})
  const move=async(i,action)=>one(i,{op:'act',action,version:(await one(i)).version})
  for(const act of ['准备','换0,1,2'])for(let i=0;i<4;i++)await move(i,act)
  await move(0,'摇骰子')
  for(let i=0;i<4;i++)await move(i,i?'缺2':'缺1')
  await move(0,'打0')
  const win=await move(1,'胡')
  const set=(i,name)=>one(i,{op:'profile',name,avatar:0,profileVersion:0})
  await set(0,'东风');const updated=await set(1,'春雨')
  assert.equal(updated.version,win.version)
  assert.deepEqual(updated.hand,win.hand);assert.deepEqual(updated.ledger,win.ledger)
  assert.deepEqual(updated.actions,[]);assert.deepEqual(updated.players.map(p=>p.points),win.players.map(p=>p.points))
  assert.equal(updated.log[0],'换三张 · 换给下家 · 骰子 2 + 4 = 6')
  assert.equal(updated.log[1],'东风 打出 1万')
  assert(updated.players[1].won.startsWith('东风点炮 · '))
  assert(updated.log[2].startsWith('春雨 胡了 · 东风点炮 · '))
  assert((await move(1,'自摸')).error)
  await move(2,'自摸');const end=await move(3,'自摸')
  assert.equal(end.phase,'end');assert.equal(end.players[1].name,'春雨')
  assert.deepEqual(end.players.map(p=>p.points),[-11,1,10,0])
 })
})

test("网站模式限定反向代理、来源、健康检查和独立访客的建房上限",async()=>{
 const svc=await listenLoopback(()=>server(undefined,undefined,Date.now,true))
 try{
  const {request}=await import('node:http')
  const post=(path,payload,custom={})=>new Promise((ok,no)=>{
   const headers={host:'mahjong.acgncards.com',origin:'https://mahjong.acgncards.com','x-real-ip':'192.0.2.3','content-type':'application/json',...custom}
   const r=request({host:'127.0.0.1',port:svc.address().port,path,method:payload?'POST':'GET',headers},res=>{
    let data='';res.setEncoding('utf8');res.on('data',s=>data+=s)
    res.on('end',()=>ok({status:res.statusCode,data}))
   })
   r.on('error',no);r.end(payload?JSON.stringify(payload):undefined)
  })
  assert.equal((await post('/healthz')).data,'zhuli-mahjong ready')
  assert.equal((await post('/phone')).status,302)
  assert.equal((await post('/')).status,200)
  assert.equal((await post('/',null,{host:'other.invalid'})).status,421)
  const body={op:'create',name:'秋叶',avatar:1}
  for(const origin of ['https://other.invalid','http://mahjong.acgncards.com','null'])assert.equal((await post('/api',body,{origin})).status,400)
  for(let i=0;i<8;i++)assert.equal((await post('/api',body)).status,200)
  assert.equal((await post('/api',body)).status,400)
  assert.equal((await post('/api',body,{'x-real-ip':'2001:db8::23'})).status,200)
 }finally{svc.closeAllConnections();svc.close()}
})

test("在线样式按需请求带版本的十张原图和一张预览图集，离线包保留原图",async()=>{
 await serve(async base=>{
  const html=await (await fetch(base+'/')).text()
  assert(html.includes('href="/room.css"'))
  const style=await (await fetch(base+'/room.css')).text()
  const original=await (await fetch(base+'/style.css')).text()
  const embedded=inlineArtwork(original)
  assert(!embedded.includes('url("/art/'))
  assert(!style.includes('data:image/webp'))
  assert(style.length<80000)
  const names=[...style.matchAll(/url\("(\/art\/[a-f0-9]{24}\.webp)"\)/g)].map(x=>x[1])
  assert.equal(new Set(names).size,11)
  const shelf=style.match(/--shelf-art:url\("([^"]+)"\)/)[1]
  assert.ok(names.includes(shelf))
  const thumb=await (await fetch(base+shelf)).arrayBuffer()
  assert.ok(thumb.byteLength<100000)
  const studio=await (await fetch(base+'/studio.css')).text()
  const mini=[...studio.matchAll(/--mini:url\(data:image\/webp;base64,([A-Za-z0-9+/=]+)\)/g)]
  assert.equal(mini.length,5)
  assert.ok(mini.every(m=>Buffer.from(m[1],'base64').length<2100))
  for(const path of names){
   const response=await fetch(base+path)
   assert.equal(response.status,200)
   assert.equal(response.headers.get('content-type'),'image/webp')
   assert.match(response.headers.get('cache-control'),/immutable/)
   const image=Buffer.from(await response.arrayBuffer())
   assert.equal(image.toString('ascii',8,12),'WEBP')
   assert(image.length>1000 && image.length<240000)
   assert(original.includes(path)||original.includes(image.toString('base64')))
   assert(embedded.includes(image.toString('base64')))
  }
  const bad=await fetch(base+'/art/missing.webp')
  assert(!bad.ok)
  assert.equal(bad.headers.get('cache-control'),'no-store')
 })
})

test("七份运行文件均符合首次安装与自动更新的尺寸要求",()=>{
 const paths=['server.mjs','game.mjs','demo.js','public/style.css','public/index.html','public/rules.txt','public/app.js']
 for(const file of paths){
   const size=readFileSync(new URL('../'+file,import.meta.url)).byteLength
   assert(size>0&&size<500000,file+' '+size+' bytes')
 }
})

test('房主建房锁定规则。拒绝非法设置、客人改规则和旧票，跨局重连可查累计',async()=>{
 await serve(async(_,call)=>{
  for(const rules of [4,[],null,{cap:1},{rounds:3},{self:'win'},{ready:'true'},{rate:999},{rob:0}]){
   assert((await call({op:'create',name:'主',rules})).error)
  }
  const rules={rounds:4,cap:5,self:'fan',rob:false,kong:false}
  const a=await call({op:'create',name:'主',rules})
  const {code}=a
  assert.equal(a.rules.rounds,4);assert.equal(a.rules.cap,5)
  assert(!a.rules.kong&&!a.rules.refund&&!a.rules.transfer&&!a.rules.rob)
  assert((await call({op:'join',name:'客人',code,rules})).error)
  const seats=[a]
  for(let i=1;i<4;i++)seats.push(await call({op:'join',name:'客'+i,code}))
  const read=(i,x={})=>call({op:'state',code,token:seats[i].token,...x})
  const play=async(i,action)=>{
   const view=await read(i)
   const next=await read(i,{op:'act',version:view.version,action})
   assert(!next.error,next.error);return next
  }
  for(let i=0;i<4;i++){
   assert.deepEqual((await read(i)).rules,a.rules)
   assert((await read(i,{op:'act',rules:{cap:4},version:a.version,action:'准备'})).error)
   await play(i,'准备')
  }
  const totals=[0,0,0,0],scores=[]
  for(let round=1;round<=4;round++){
   const dealer=round-1
   const order=seats.map((_,i)=>(dealer+i)%4)
   for(let i=0;i<4;i++)await play(i,'换0,1,2')
   await play(dealer,'摇骰子')
   for(let i=0;i<4;i++)await play(i,i===dealer?'缺1':'缺2')
   for(const i of order){
    const view=await read(i)
    assert.equal(view.me,i)
    assert.equal(view.dealer,dealer)
    assert.equal(view.turn,dealer)
    assert.equal(view.hand.length,i===dealer?14:13)
    assert.equal(view.actions.length>0,i===dealer)
   }
   await play(dealer,'打0');await play(order[1],'胡');await play(order[2],'自摸');await play(order[3],'自摸')
   const end=await read(2)
   assert.equal(end.dealer,dealer)
   assert(end.ledger.every(row=>!('rob' in row)))
   if(round===4)assert(!('nextDealer' in end))
   else assert.equal(end.nextDealer,order[1])
   assert.equal(end.final,round===4)
   assert.equal(end.history.length,round-1)
   const points=seats.map((_,i)=>[-17,1,16,0][order.indexOf(i)])
   scores.push(points)
   points.forEach((n,i)=>totals[i]+=n)
   assert.deepEqual(end.players.map(p=>p.points),points)
   assert.deepEqual(end.players.map(p=>p.total),totals)
   for(const prev of end.history){
    assert.deepEqual(Object.keys(prev).sort(),['ledger','round','scores'])
    assert.deepEqual(prev.scores,scores[prev.round-1])
    assert(!/"(hand|token|wall|meld|offer|river|reply|last|t)"\s*:/.test(JSON.stringify(prev)))
   }
   const next=()=>Promise.all(seats.map((_,i)=>read(i,{op:'vote',version:end.version,yes:true})))
   if(round===4){assert((await next()).every(q=>q.error));assert.deepEqual((await read(2)),end)}
   else{assert((await next()).every(q=>!q.error));assert((await next()).every(q=>q.error))}
  }
  const ballot=await read(0,{op:'proposal',order:{kind:'restart'},version:(await read(0)).version})
  for(const i of [1,2,3])await read(i,{op:'decision',order:{id:ballot.ballot.id,yes:true},version:ballot.version})
  for(let i=0;i<4;i++){
   const fresh=await read(i)
   assert.equal(fresh.phase,'swap')
   assert.equal(fresh.round,1)
   assert(!('watchHands' in fresh))
   assert(fresh.players.every(p=>!('hand' in p)))
   assert.equal(fresh.dealer,0)
   assert.equal(fresh.turn,0)
   assert(!('dice' in fresh || 'direction' in fresh))
   assert.deepEqual(fresh.log,[])
  }
 })
})
