import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {calls,packVoices} from '../tools/voices.mjs'
import {server,voiceTracks} from '../server.mjs'
import {listenLoopback} from './loopback.mjs'

test('音轨逐字节回读、切片完整、内容寻址且按需加载',async t=>{
 const {index,first,last}=packVoices()
 assert.deepEqual(JSON.parse(first+last),voiceTracks)
 const app=await listenLoopback(server)
 t.after(()=>{app.closeAllConnections();app.close()})
 const origin='http://127.0.0.1:'+app.address().port
 const client=await (await fetch(origin+'/app.js')).text()
 const practice=await (await fetch(origin+'/practice.js')).text()
 const style=await (await fetch(origin+'/studio.css')).text()
 const home=await (await fetch(origin+'/')).text()
 assert.ok(home.includes('href="/studio.css"')&&style.includes('.audioBox'))
 assert.equal(Object.keys(index).length,2)
 assert.notEqual(index.sichuan.path,index.mandarin.path)
 for(const [name,{clips,path}] of Object.entries(index)){
  assert.equal(Object.keys(clips).length,39)
  assert.deepEqual(Object.keys(clips).sort(),calls.slice().sort())
  assert.match(path,/^\/voice\/[0-9a-f]{24}\.mp3$/)
  const r=await fetch(origin+path)
  assert.equal(r.status,200)
  assert.equal(r.headers.get('content-type'),'audio/mpeg')
  assert.match(r.headers.get('cache-control'),/immutable/)
  const bytes=Buffer.from(await r.arrayBuffer())
  assert.deepEqual(bytes,readFileSync(new URL('../assets/audio/'+name+'.mp3',import.meta.url)))
  assert.ok(bytes.length>28000)
  for(const js of [client,practice]){
   assert.ok(js.includes(path))
   assert.ok(!js.includes(bytes.toString('base64').slice(0,1024)))
  }
 }
 assert.equal((await fetch(origin+'/voice/unknown.mp3')).ok,false)
})
