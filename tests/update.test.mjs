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
