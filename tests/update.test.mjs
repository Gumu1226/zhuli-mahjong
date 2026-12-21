import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { request } from 'node:http';
import { publication, server } from '../server.mjs';

const sha='a'.repeat(40);
async function session(fn) {
  let now=100000, pause=false;
  const instance=server(undefined,undefined,()=>now,true,{sha,paused:()=>pause});
  instance.listen(0,"127.0.0.1");
  await once(instance,"listening");
  function http(path="/healthz",body=null,proxied=false,hold=false) {
    const payload=body?Buffer.from(JSON.stringify(body)):null;
    const headers={host:'mahjong.acgncards.com'};
    if(proxied) Object.assign(headers,{'x-real-ip':'192.0.2.2','x-forwarded-proto':'https'});
    if(body) Object.assign(headers,{origin:'https://mahjong.acgncards.com','content-type':'application/json','content-length':payload.length});
    let finish;
    const result=new Promise((ok,fail)=>{
      const q=request({host:'127.0.0.1',port:instance.address().port,path,method:body?'POST':'GET',headers},r=>{
        let s='';r.setEncoding('utf8');r.on('data',c=>s+=c);
        r.on('end',()=>ok({state:r.headers['x-zhuli-state'],sha:r.headers['x-zhuli-revision'],data:body?JSON.parse(s):s,status:r.statusCode}));
      });
      q.on('error',fail);
      if(hold){q.write(payload.subarray(0,2));finish=()=>q.end(payload.subarray(2));}
      else q.end(payload||undefined);
    });
    return hold?{finish,result}:result;
  }
  const api=async payload=>(await http('/api',payload,true)).data;
  try {await fn({http,api,advance:n=>now+=n,lock:v=>pause=v});}
  finally {instance.closeAllConnections();instance.close();}
}
test('只有本机检查可见空桌状态，公开版本号不含房间或身份信息',async()=>{
  assert.equal(publication('/x',undefined),undefined);
  assert.throws(()=>publication('/bad','/marker'));
  assert.equal(publication('/test/'+sha,'/nonexistent/zhuli-marker').sha,sha);
  await session(async({http,lock})=>{
    assert.equal((await http()).state,'open');
    assert.equal((await http('/version',null,true)).data,sha);
    lock(true);
    assert.equal((await http()).state,'paused');
    assert.equal((await http()).sha,sha);
    const pub=await http('/healthz',null,true);
    assert.equal(pub.state,undefined);assert.equal(pub.sha,undefined);
    assert.equal(pub.data,'zhuli-mahjong ready');
  });
});
test('等待、已经开局和暂时离线的座位都保护，最后一个房间过期才能切换',async()=>{
  await session(async({http,api,advance,lock})=>{
    const first=await api({op:'create',name:'春'});
    const auth={code:first.code,token:first.token};
    assert.equal((await http()).state,'busy');
    lock(true);
    assert.match((await api({op:'create',name:'新'})).error,/更新/);
    assert.equal((await api({op:'state',...auth})).me,0);
    const all=[auth];
    for(const name of ['夏','秋','冬']) {
      const j=await api({op:'join',name,code:first.code});
      all.push({code:first.code,token:j.token});
    }
    for(const seat of all) {
      const current=await api({op:'state',...seat});
      const v=await api({op:'act',action:'准备',version:current.version,...seat});
      assert.equal(v.error,undefined);
    }
    const previous=await api({op:'state',...auth});
    assert.equal(previous.phase,'swap');
    advance(30_000);
    assert.equal((await http()).state,'busy');
    assert.deepEqual((await api({op:'state',...auth})).hand,previous.hand);
    advance(3_599_999);assert.equal((await http()).state,'busy');
    advance(1);assert.equal((await http()).state,'paused');
    assert.ok((await api({op:'state',...auth})).error);
    lock(false);assert.equal((await http()).state,'open');
  });
});
test('切换时拦住已经开始发送的建房请求，离席后放行',async()=>{
  await session(async({http,api,lock})=>{
    const op={op:'create',name:'竹'};
    const delayed=http('/api',op,true,true);
    lock(true);assert.equal((await http()).state,'paused');
    delayed.finish();assert.match((await delayed.result).data.error,/更新/);
    lock(false);
    const {code,token,version}=await api(op);
    lock(true);assert.equal((await http()).state,'busy');
    assert.ok((await api({op:'leave',code,token,version})).leftRoom);
    assert.equal((await http()).state,'paused');
  });
});

async function withWatch(fn){
 let time=100
 const app=server(undefined,undefined,()=>time,false,undefined,750)
 app.listen(0,'127.0.0.1');await once(app,'listening')
 const url='http://127.0.0.1:'+app.address().port+'/api'
 const call=async(data,options={})=>{
  const res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),...options})
  const body=await res.json()
  return {body,seq:Number(res.headers.get('x-table-seq'))}
 }
 try {
  const host=await call({op:'create',name:'东'})
  const {code,token}=host.body
  await fn({call,code,token,seq:host.seq,version:host.body.version,advance:n=>time+=n})
 }finally{app.closeAllConnections();app.close()}
}

test('桌上变化唤醒等待者，按当前身份投影，未得授权不能订阅',async()=>{
 await withWatch(async({call,code,token,seq})=>{
  const bad=await call({op:'state',code,token:'0'.repeat(64),waitFor:seq})
  assert.match(bad.body.error,/凭据/)
  const watch=call({op:'state',code,token,waitFor:seq})
  const visitor=await call({op:'join',code,name:'南'})
  const next=await watch
  assert.equal(next.seq,visitor.seq)
  assert.equal(next.body.players.length,2);assert.equal(next.body.me,0)
  assert.ok(!('token' in next.body))
  assert.ok(!('wall' in next.body))
  assert.ok(!JSON.stringify(next).includes(visitor.body.token))
  const second=call({op:'state',code,token,waitFor:next.seq})
  await call({op:'profile',code,token:visitor.body.token,name:'西',avatar:0,profileVersion:0})
  assert.equal((await second).body.players[1].name,'西')
 })
})

test('等待时退出、房间到期、请求被终止都不会把座位交给其他人',async()=>{
 await withWatch(async({call,code,token,seq,advance})=>{
  const newcomer=await call({op:'join',code,name:'临时'})
  const guest={code,token:newcomer.body.token}
  const waiting=call({op:'state',...guest,waitFor:newcomer.seq})
  const out=await call({op:'leave',...guest,version:newcomer.body.version})
  assert.ok(out.body.leftRoom)
  const stale=await waiting
  assert.match(stale.body.error,/凭据/)
  const latest=await call({op:'state',code,token})
  const controller=new AbortController()
  const aborted=call({op:'state',code,token,waitFor:latest.seq},{signal:controller.signal})
  controller.abort()
  await assert.rejects(aborted)
  const final=call({op:'state',code,token,waitFor:latest.seq})
  advance(21600001)
  assert.match((await final).body.error,/过期/)
 })
})

import {brotliDecompressSync,gunzipSync} from 'node:zlib'
test('首屏资源按浏览器能力压缩，解压逐字节相同，私有牌局不参与',async()=>{
 const app=server()
 app.listen(0,'127.0.0.1')
 await once(app,'listening')
 const send=(path,encoding,body)=>new Promise((resolve,reject)=>{
  const headers={'Accept-Encoding':encoding,'Content-Type':'application/json'}
  if(body)headers['Content-Length']=Buffer.byteLength(body)
  const req=request({host:'127.0.0.1',port:app.address().port,path,headers,method:body?'POST':'GET'},res=>{
   const chunks=[]
   res.on('data',b=>chunks.push(b))
   res.on('end',()=>resolve({raw:Buffer.concat(chunks),type:res.headers['content-encoding'],vary:res.headers.vary,status:res.statusCode}))
  })
  req.on('error',reject)
  req.end(body)
 })
 try{
  for(const path of ['/app.js','/style.css','/practice.js']){
   const full=await send(path,'identity')
   const br=await send(path,'deflate, gzip, br')
   const gz=await send(path,'br;q=0, gzip;q=0.8')
   const plain=await send(path,'br;q=0.0,gzip;q=0')
   assert.equal(full.status,200);assert.equal(full.type,undefined)
   assert.equal(br.type,'br');assert.equal(br.vary,'Accept-Encoding')
   assert.equal(gz.type,'gzip');assert.equal(plain.type,undefined)
   assert.deepEqual(brotliDecompressSync(br.raw),full.raw)
   assert.deepEqual(gunzipSync(gz.raw),full.raw)
   assert.deepEqual(plain.raw,full.raw)
   assert(br.raw.length<full.raw.length&&gz.raw.length<full.raw.length)
  }
  const r=await send('/api','gzip, br',JSON.stringify({op:'create',name:'茶客'}))
  assert.equal(r.status,200);assert.equal(r.type,undefined)
  assert.equal(JSON.parse(r.raw).players.length,1)
 }finally{app.closeAllConnections();app.close()}
})

test('分享应用追加查询参数后仍能打开好友链接，网站不返回局域网入口',async()=>{
 await session(async({http})=>{
  const home=await http('/')
  const incoming=await http('/?from=groupmessage&isappinstalled=0')
  assert.equal(incoming.status,200)
  assert.equal(home.data,incoming.data)
  assert.equal((await http('/phone?from=groupmessage')).status,302)
  assert.equal((await http('/phone.js?share=1')).status,302)
  assert.equal((await http('/practice?preview=1')).status,200)
  assert.equal((await http('/api?from=share',{op:'create',name:'未分配'},true)).status,400)
  assert.equal((await http('/healthz')).state,'open')
 })
})
