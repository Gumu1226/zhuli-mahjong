import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync, readdirSync} from 'node:fs'
import {compile,source,runtime} from '../tools/pack.mjs'
import {renderArt} from '../tools/art.mjs'
import {practiceCode,server} from '../server.mjs'
import {listenLoopback} from './loopback.mjs'

test('七文件可重复构建，提交的运行文件与源码相符',()=>{
  const build=compile()
  assert.equal(runtime.length,7)
  assert.deepEqual(compile(),build)
  for(const [file,rendered] of Object.entries(build)){
    assert.ok(source(file)===rendered,file+' 已过期，请执行 node build.mjs')
    assert.ok(!rendered.includes('{{art:'))
  }
  const images=readdirSync(new URL('../assets/art',import.meta.url)).filter(f=>f.endsWith('.webp'))
  assert.ok(images.length>=14)
  for(const name of images){
    const bytes=readFileSync(new URL('../assets/art/'+name,import.meta.url))
    const data=renderArt('{{art:base64:'+name.slice(0,-5)+'}}')
    assert.deepEqual(Buffer.from(data,'base64'),bytes)
    assert.ok(Object.values(build).some(body=>body.includes(data)),name)
  }
  assert.throws(()=>renderArt('{{art:url:../other}}'))
})

test('练习脚本分离媒体包，离线和服务器共用练习代码',async t=>{
  const app=await listenLoopback(server)
  t.after(()=>{app.closeAllConnections();app.close()})
  const url='http://127.0.0.1:'+app.address().port
  const res=await fetch(url+'/practice.js')
  assert.equal(res.status,200)
  const js=await res.text()
  assert.ok(js.endsWith(practiceCode))
  assert.ok(!js.includes('const bundledMedia='))
  assert.ok(!js.includes('/api'))
})
