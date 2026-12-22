import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import test from 'node:test'
import { listenLoopback } from './loopback.mjs'

// Override only the *reported* port on rejected attempts. All real sockets
// still bind ephemeral ports, never a specific service port.
function listener(t, reportedPort) {
  const app = createServer((req, res) => res.end('ready'))
  t.after(() => {
    if (app.listening) {
      app.closeAllConnections()
      app.close()
    }
  })
  const address = app.address.bind(app)
  if (reportedPort) app.address = () => ({ ...address(), port: reportedPort })
  return app
}

test('测试回环服务跳过不兼容的系统端口，关闭旧实例并保留可用监听', async t => {
  const ports = [993, 1719, 2049, 4190, 5061, 6000, 6566, 6667, 6679, 6697, 10080]
  const attempts = []
  const active = await listenLoopback(() => {
    assert.ok(attempts.every(app => !app.listening))
    const app = listener(t, ports.shift())
    attempts.push(app)
    return app
  })
  assert.equal(ports.length, 0)
  assert.equal(active, attempts.at(-1))
  const { address, port } = active.address()
  assert.equal(address, '127.0.0.1')
  const response = await fetch('http://' + address + ':' + port)
  assert.equal(await response.text(), 'ready')
})

test('连续分配到禁用端口时有界退出，释放所有监听', async t => {
  const attempts = []
  await assert.rejects(listenLoopback(() => {
    const app = listener(t, 6000)
    attempts.push(app)
    return app
  }), /本机测试端口/)
  assert.equal(attempts.length, 16)
  assert.ok(attempts.every(app => !app.listening))
})
