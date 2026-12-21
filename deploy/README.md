# 香港轻量服务器部署

此目录只服务 mahjong.acgncards.com。四人房在单个 Node.js 进程的内存中运行，更新和回退会清空当前牌局。不要在有人打牌时重启。没有账号、充值、兑换和永久积分。

1. 确认目标实例、可用内存、Node.js 22 或 24 的受信安装路径、nginx 已启用的站点目录、systemd 和空闲的 127.0.0.1:18795。记录原有网站状态及 nginx 配置检查结果。检查是否已有同名配置或解析，冲突时保留原内容。
2. 在新目录运行 `node --test tests/game.test.mjs tests/http.test.mjs tests/clients.test.mjs`，核对版本。将 server.mjs、game.mjs、demo.js 和 public 以只读方式放入 /srv/zhuli-mahjong/releases/下的版本目录。用同一文件系统内的临时链接原子更新 /srv/zhuli-mahjong/current，保留上一版链接目标。
3. 确认服务文件中 Node 绝对路径与服务器一致。安装独立单元 zhuli-mahjong.service，执行 systemd-analyze verify、daemon-reload 并只启动此服务。检查 `curl -fsS -H 'Host: mahjong.acgncards.com' http://127.0.0.1:18795/healthz` 返回 zhuli-mahjong ready。公网只使用已有 80 和 443 入口。
4. 只为 mahjong 新增指向本机的 A 记录。初次签发证书时仅启用 nginx 模板的第一个 server 块，创建 /srv/zhuli-mahjong/acme/.well-known/acme-challenge，先通过 nginx -t 再平滑加载。核实解析与验证文件后，使用本机已有 ACME 工具按 webroot 签发独立证书，确认自动续期，检查模板中的证书路径。再启用完整虚拟主机，通过 nginx -t 后平滑加载。
5. 由公网核实 HTTPS 证书、首页、/healthz、/practice 和好友房。使用独立浏览器建房、扫码入座、改资料、准备、换牌、切换应用、恢复原座和一局结算。确认卡牌站现有地址仍可用。网站模式要求反向代理覆盖 X-Real-IP，应用只接收指定 Host 和同源 API 请求。

## 回退

有上一版时恢复 current 链接并只重启麻将单元，核对 /healthz。首次上线失败时停用本次新增的麻将虚拟主机，nginx -t 后平滑加载，停用麻将单元。仅撤回本次新加且仍匹配的 mahjong 解析。不要修改其他域名、配置、证书或服务。
