# 竹里川麻 · 香港服务器

## 自动更新

已经完成首装的香港服务器只需启用一次。旧版无法报告房间是否为空，首次启用会重启麻将进程并清空旧房间，等所有人都结束后再执行。核对 [启用程序](https://github.com/Gumu1226/zhuli-mahjong/blob/ccd8ae9bdf8877a139d7d7ee55983874cf562784/deploy/auto.py)，在原来的阿里云终端整段粘贴以下命令。不需要在 GitHub 保存密码、私钥或服务器凭据。

```bash
(
set -e
d=$(mktemp -d)
cd "$d"
curl -q -fsSL --proto '=https' --proto-redir '=https' --retry 2 --max-time 60 https://raw.githubusercontent.com/Gumu1226/zhuli-mahjong/ccd8ae9bdf8877a139d7d7ee55983874cf562784/deploy/auto.py -o auto.py
echo '356e4de9035b580179ff984f44ccd981f37ada1376c61584bb0a09475fa869ff  auto.py' | sha256sum -c -
sudo /usr/bin/python3 -I -B auto.py --enable-when-empty
)
```

看到「自动更新已启用」和当前版本才算完成。浏览器打开 [运行版本](https://mahjong.acgncards.com/version) 可以看到 40 位提交号，和通过检查的最近一次游戏改动核对。只改说明或测试不会重启游戏，因此运行版本可能早于 main。若命令中断，先确认未在对局并查看上方报错。同版程序可再次执行，已启用的服务会保留房间。

### 以后发布

1. 在独立的麻将仓库测试改动，确认后合入 main。有权把代码写进 main 的人有权发布游戏。请限制仓库写权限。分享公开仓库或创建拉取请求不会触发正式发布。
2. 服务器的 `zhuli-mahjong-update.timer` 约每 3 分钟检查一次。它会核对仓库、所有者、分支、对应提交及 `Mahjong release checks` 的 push 结果。检查未通过、网络失败或有有效房间时保留当前版本。等待、暂时离线、结算后仍在考虑续局的房间都受保护。离开全部等待席位或房间过期后才会切换。房间闲置 1 小时或建立满 6 小时关闭。
3. 自动更新只接收 `server.mjs`、`game.mjs`、`demo.js` 和 public 下的 `index.html`、`app.js`、`style.css`、`rules.txt`。工作流、安装器、服务配置和新增文件不会随游戏发布。若需修改发布工作流、替换更新程序、引入外部依赖或增加网站文件，先单独评审服务器配置。
4. 下载的文件会逐一比对 Git 对象。切换前再检查空桌并暂停新建房间。切换后检查本机 HTTPS、版本、静态文件和演示入口。失败时尝试恢复上一版本，保留日志。需要撤回已经成功的游戏改动时，在仓库回退对应提交并再次合入 main，走同一套测试和空桌检查。

### 维护

- 查看最近发布记录可用 `sudo journalctl -u zhuli-mahjong-update.service -n 40 --no-pager`，查看定时器可用 `systemctl status zhuli-mahjong-update.timer --no-pager`。
- 暂停后续自动发布可用 `sudo systemctl disable --now zhuli-mahjong-update.timer`，恢复可用 `sudo systemctl enable --now zhuli-mahjong-update.timer`。暂停不会停止麻将服务或取消已开始的检查。
- 启用后由 systemd 附加配置指向 `/srv/zhuli-mahjong/updates/live`。不要用首装程序的 `--rollback` 来切换游戏版本，也不要手动删除 pending.json 或修改正在运行的目录。

## 首次安装

适用于现有卡牌官网所在的 Ubuntu x86_64 服务器，需有 Nginx、systemd、Certbot、curl、Python 3 和管理员权限。只新增 `mahjong.acgncards.com` 子域名。不要在个人电脑、其他实例或卡牌仓库目录执行。

1. 在 [云解析 DNS](https://help.aliyun.com/zh/dns/pubz-add-parsing-record/) 为 `acgncards.com` 新增主机记录 `mahjong`，类型 A，记录值为同一台香港服务器的公网 IPv4。保留现有主域名和 www 记录。
2. 用 [Workbench](https://help.aliyun.com/zh/simple-application-server/user-guide/connect-to-linux-server-remotely) 登录这台服务器。核对下方命令指向[已固定的脚本](https://github.com/Gumu1226/zhuli-mahjong/blob/36f91fda5c9b26a51711c7445b0057cad6851ab9/deploy/install.py)。整段复制，也可以把最后的 `--install` 单独改为 `--check` 先做检查。
3. 仅当下载文件通过 SHA-256 核对，命令才会以管理员身份运行。Certbot 如果询问证书账户信息或协议，请在确认后自行操作，不用在聊天里发送凭据。

```bash
(
set -e
d=$(mktemp -d)
cd "$d"
curl -q -fsSL --proto '=https' --proto-redir '=https' --retry 2 --max-time 60 https://raw.githubusercontent.com/Gumu1226/zhuli-mahjong/36f91fda5c9b26a51711c7445b0057cad6851ab9/deploy/install.py -o install.py
echo 'cc411037b5e5c1eae182714aafd8eaeb9e61a7a0ea0b428d6d0f064bea0789cc  install.py' | sha256sum -c -
sudo /usr/bin/python3 -I install.py --install
)
```

安装器固定部署 [bd1a9f1](https://github.com/Gumu1226/zhuli-mahjong/commit/bd1a9f1f1274a12fe5fbb818f7e2d3f2b9c5a272) 的 7 个运行文件和 2 个模板。它核对每个文件的摘要，只在 `/srv/zhuli-mahjong` 内放置经过[官方校验值](https://nodejs.org/download/release/v24.24.0/SHASUMS256.txt)核验的 Node.js 24.24.0 和许可证。原有系统 Node.js 不会被替换。此版本在自己的 current 目录运行，服务仅监听 127.0.0.1:18795。脚本会添加独立的 systemd 单元与 Nginx 站点，使用 [Certbot webroot](https://eff-certbot.readthedocs.io/en/stable/using.html#webroot) 申请证书，通过配置检查后平滑加载。请保留部署终端直到结束。

## 首装检查和回退（尚未启用自动更新时）

- 如果 DNS 尚未生效，等解析更新后原样再运行。遇到同名站点、配置被修改或目标实例不符，请先核实，勿删除原有文件。
- 新站启用后，脚本通过本机 HTTPS 对比网站资源、测试四个临时座位和资料同步，再释放座位。它还会对照主域名和 www 的状态与跳转。成功后用手机蜂窝网络访问 https://mahjong.acgncards.com/ ，再检查扫码、出牌、观战、切换应用和 iPad 横屏。
- 需要撤下本次安装时，先确认当前没有朋友在打牌。将上面最后一条命令的 `--install` 换为 `--rollback`，重新执行整个代码块。回退会关闭麻将服务，内存中的牌局将结束。它只撤下本安装器能够验证的麻将站点和单元文件，保留安装目录、DNS 与证书。长期停用还需自行核实并处理麻将子域名的解析和证书。
- 在项目根目录运行 `python3 -B tests/deploy_test.py`，可以离线模拟首装、重复运行、文件校验、端口冲突、证书失败及回退。测试不会操作真实服务器。

## 独立手工部署参考（不与自动更新混用）

此目录只服务 mahjong.acgncards.com。四人房在单个 Node.js 进程的内存中运行，更新和回退会清空当前牌局。不要在有人打牌时重启。没有账号、充值、兑换和永久积分。

1. 确认目标实例、可用内存、Node.js 22 或 24 的受信安装路径、nginx 已启用的站点目录、systemd 和空闲的 127.0.0.1:18795。记录原有网站状态及 nginx 配置检查结果。检查是否已有同名配置或解析，冲突时保留原内容。
2. 在新目录运行 `node --test tests/game.test.mjs tests/http.test.mjs tests/clients.test.mjs`，核对版本。将 server.mjs、game.mjs、demo.js 和 public 以只读方式放入 /srv/zhuli-mahjong/releases/下的版本目录。用同一文件系统内的临时链接原子更新 /srv/zhuli-mahjong/current，保留上一版链接目标。
3. 确认服务文件中 Node 绝对路径与服务器一致。安装独立单元 zhuli-mahjong.service，执行 systemd-analyze verify、daemon-reload 并只启动此服务。检查 `curl -fsS -H 'Host: mahjong.acgncards.com' http://127.0.0.1:18795/healthz` 返回 zhuli-mahjong ready。公网只使用已有 80 和 443 入口。
4. 只为 mahjong 新增指向本机的 A 记录。初次签发证书时仅启用 nginx 模板的第一个 server 块，创建 /srv/zhuli-mahjong/acme/.well-known/acme-challenge，先通过 nginx -t 再平滑加载。核实解析与验证文件后，使用本机已有 ACME 工具按 webroot 签发独立证书，确认自动续期，检查模板中的证书路径。再启用完整虚拟主机，通过 nginx -t 后平滑加载。
5. 由公网核实 HTTPS 证书、首页、/healthz、/practice 和好友房。使用独立浏览器建房、扫码入座、改资料、准备、换牌、切换应用、恢复原座和一局结算。确认卡牌站现有地址仍可用。网站模式要求反向代理覆盖 X-Real-IP，应用只接收指定 Host 和同源 API 请求。

### 手工回退

有上一版时恢复 current 链接并只重启麻将单元，核对 /healthz。首次上线失败时停用本次新增的麻将虚拟主机，nginx -t 后平滑加载，停用麻将单元。仅撤回本次新加且仍匹配的 mahjong 解析。不要修改其他域名、配置、证书或服务。
