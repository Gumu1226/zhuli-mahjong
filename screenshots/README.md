# 竹里川麻 · 三款横屏牌桌

[下载电脑离线试玩包](https://raw.githubusercontent.com/Gumu1226/zhuli-mahjong/screens-51c1eca/screenshots/zhuli-preview.zip)　·　[三桌对照原图](https://raw.githubusercontent.com/Gumu1226/zhuli-mahjong/screens-51c1eca/screenshots/01-tables.jpg)　·　[三款大厅原图](https://raw.githubusercontent.com/Gumu1226/zhuli-mahjong/screens-51c1eca/screenshots/02-lobbies.jpg)　·　[月下锦鲤高清图](https://raw.githubusercontent.com/Gumu1226/zhuli-mahjong/screens-51c1eca/screenshots/03-moon-3x.jpg)

推荐从 **月下锦鲤** 开始。四家的弃牌都朝向你。左右家的暗牌用头像下方的张数表示，留出更多地方给别人打出来的牌。点一张弃牌就能单独看这一家，再点「看四家」就能比较所有人的出牌。

![三款横屏牌桌在相同手牌和弃牌下的对比](01-tables.jpg)

| 风格 | 适合的场景 | 画面 |
| --- | --- | --- |
| A　竹影茶庭 | 喜欢实体牌桌和暖白牌面的玩家 | 绿绒、竹影、青玉色的立体牌背。弃牌正向横排。 |
| B　月下锦鲤 | 手机上快速认牌，四人好友房默认 | 深蓝湖面、浅蓝釉边，四个方向都能正着读。 |
| C　锦城灯火 | 喜欢围坐打牌的方位感 | 朱红蜀锦、暖金牌背，四家弃牌分别朝向各自座位。 |

在 852 × 371、每家打出 7 张的对照画面里，左右两家的单张弃牌在竹影茶庭中约宽 27 像素，在月下锦鲤中约宽 35 像素。安全区和已经打出的张数会影响实际大小。

## 试一手

1. 在电脑上解压下载的 ZIP，双击里面的 `preview.html`。单文件内含全部美术和固定演示场景，可以断网打开。真正的好友房需要网站服务。
2. 点大厅左下角的风格，再点「直达牌桌」。左上角可收起演示底栏。打牌时在[牌桌设置](07-presets.jpg)里切换，手牌和正在选的牌都会保留。好友房内每个人都能选不同的风格。
3. 轻点一张手牌，观察牌河里相同牌面的提示。再次点它或点「打出」确认。也能直接[上滑出牌](11-swipe.jpg)。等金框亮起再松手，滑回原处则取消。
4. 展开演示底栏，点「换三张」试选同花色的三张牌。点「碰胡」「观战」「结算」可单独看不同阶段。每次切换演示场景都会载入新的示例牌局。

## 横屏适配

![给屏幕缺口和底部手势区留空间](09-safe.jpg)

![模拟 Safari 工具栏展开时的矮横屏](04-short.jpg)

[单家放大](05-read.jpg)　·　[四家牌河](06-four.jpg)　·　[换三张](12-swap.jpg)　·　[碰胡提示](16-moon-ask.jpg)

平板对照　[A 竹影茶庭](17-jade-ipad.jpg)　·　[B 月下锦鲤](10-ipad.jpg)　·　[C 锦城灯火](18-silk-ipad.jpg)

这些是 WebKit 或 Chromium 渲染的游戏画面。对照图的游戏区为 852 × 371，矮横屏为 844 × 283，平板为 1180 × 820。安全区来自浏览器测试设置，未经过苹果真机复核。

## 大厅与好友房

![三款大厅在相同手机横屏下的对照](02-lobbies.jpg)

[锦城等人页](08-friends.jpg)　·　[月下等人页](19-moon-friends.jpg)　·　[等待自己回应](13-response.jpg)　·　[胡后观战](14-watch.jpg)　·　[三家胡牌后的结算](15-result.jpg)

好友房示例来自本地测试服务，房间码已经失效。响应、观战和结算来自四个隔离浏览器在受控发牌下完成的同一局。常规游戏由服务器随机洗牌。

## 构建与验证

- [对应的游戏代码](https://github.com/Gumu1226/zhuli-mahjong/tree/51c1ecacb31f712a12436097b721d1e3b00410ac)　·　[浏览器联测](https://github.com/Gumu1226/zhuli-mahjong/actions/runs/50837381232)　·　[发布检查](https://github.com/Gumu1226/zhuli-mahjong/actions/runs/50838124222)
- 离线包由该版本运行 `node build.mjs` 生成。ZIP 内仅含 `preview.html`。
- ZIP 共 707646 字节，SHA-256 为 `bd513c2571b84731e96b887733e8317b2f64b22ee162df2503bb35bb6d1c475f`。
- HTML 共 1004347 字节，SHA-256 为 `de14bb4f7e7eed8540e2f7b09d3068974898415a96419ebaa347c8377110b69d`。

此页面是特定版本的画面和试玩包存档。线上服务器可能仍在等待可用的更新窗口。
