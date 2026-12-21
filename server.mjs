import { networkInterfaces } from "node:os";
import { createServer } from "node:http";
import { brotliCompressSync, gzipSync, constants as zlib } from "node:zlib";
import { randomBytes, randomInt, createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { act, project, vote } from "./game.mjs";
const files = new Map(
  ["index.html", "app.js", "style.css", "rules.txt"].map((name, i) => [
    i ? "/" + name : "/",
    [
      ["text/html", "text/javascript", "text/css", "text/plain"][i] +
        "; charset=utf-8",
      readFileSync(new URL("./public/" + name, import.meta.url)),
    ],
  ]),
);
// Keep the offline CSS self-contained. Online, serve each original WebP
// separately so opening the lobby costs only the selected scene. Only the
// fixed byte arrays below can be requested. There is no path lookup on disk.
const roomCSS=String(files.get("/style.css")[1]).replace(/url\("data:image\/webp;base64,([a-zA-Z0-9+/=]+)"\)/g,(_,encoded)=>{
  const image=Buffer.from(encoded,"base64");
  const name="/art/"+createHash("sha256").update(image).digest("hex").slice(0,24)+".webp";
  files.set(name,["image/webp",image]);
  return 'url("'+name+'")';
});
files.set("/room.css",["text/css; charset=utf-8",Buffer.from(roomCSS)]);
const script=String(files.get("/app.js")[1]);
const boundary=script.indexOf("const demo=false");
if(boundary<0)throw Error("未找到演示入口");
files.set("/practice",["text/html; charset=utf-8",String(files.get("/")[1]).replace('id="jade"','id="jade" data-live="1"').replace('src="/app.js"', 'src="/practice.js"')]);
files.set("/practice.js",["text/javascript; charset=utf-8",script.slice(0,boundary)+"\n"+readFileSync(new URL("./demo.js",import.meta.url),"utf8")]);
const phonePage=`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>竹里川麻 · 手机实测</title><link rel="stylesheet" href="/phone.css">
<body><main><small>蜀中茶馆　·　血战到底</small><h1>竹里川麻</h1>
<p id="guide">手机和电脑连上同一 Wi-Fi，用相机扫码，在 Safari 中横屏打开。</p>
<section><a href="/practice"><div id="solo"></div><b>一个人先试</b><span>示例牌局 · 换牌到结算</span></a>
<a href="/"><div id="multi"></div><b>四人好友房</b><span>先建房，再用房内二维码邀请</span></a></section>
<p id="address"></p><p>在可信局域网内测试。保留电脑上的启动窗口，结束时按 Ctrl+C 关闭。</p></main>
<script src="/phone.js" defer></script></body></html>`;
const phoneCSS=`*{box-sizing:border-box}
body{margin:0;font:17px/1.5 system-ui,sans-serif;color:#fff3d8;text-align:center;display:grid;place-items:center;min-height:100vh;background:radial-gradient(ellipse at top left,#357f72,#113f3a 55%,#08232a)}
main{width:min(94vw,880px);padding:4vh 1vw}small{color:#ebcf8d;letter-spacing:.26em}h1{font:800 50px/1.35 KaiTi,serif;color:#ffe5a9;margin:8px}
section{display:flex;gap:1.5rem;justify-content:center;flex-wrap:wrap;margin:28px auto}a{display:grid;justify-items:center;width:min(86vw,316px);padding:24px 18px;gap:7px;border:1px solid #bf9f64;background:#0b2c2d;border-radius:22px;text-decoration:none;color:#fce8bc}
a:hover,a:focus-visible{border-color:#ffeda0;background:#103a37}.qr{width:min(70vw,222px);display:block;margin-bottom:10px}b{font-size:23px}span,p{color:#c4ded3}#address{font-weight:700;color:#ffe8ac;font-size:20px}p{margin:10px auto;font-size:16px}`;
const phoneJS=`const url=location.origin
if(['localhost','127.0.0.1','[::1]'].includes(location.hostname)){
 document.getElementById('guide').textContent='当前只在电脑本机运行。测试手机请关闭本次服务，再以 --phone 启动。'
}else{
 document.getElementById('solo').innerHTML=qrImage(url+'/practice')
 document.getElementById('multi').innerHTML=qrImage(url+'/')
}
document.getElementById('address').textContent=url`;
files.set("/phone",["text/html; charset=utf-8",phonePage]);
files.set("/phone.css",["text/css; charset=utf-8",phoneCSS]);
files.set("/phone.js",["text/javascript; charset=utf-8",script.slice(script.indexOf("function qrMatrix"),script.indexOf("let queued="))+"\n"+phoneJS]);
function check(ok, msg) {
  if (!ok) throw Error(msg);
}
function applyProfile(g,p,name,avatar){
 const old=p.name
 if(old!==name){
  for(const q of g.players)if(q.won?.startsWith(old+'点炮 · '))q.won=name+q.won.slice(old.length)
  g.log=g.log.map(line=>{
   if(line.startsWith('换三张 · '))return line
   const event=line.startsWith(old+' ')?name+line.slice(old.length):line
   return event.replace(' 胡了 · '+old+'点炮 · ',' 胡了 · '+name+'点炮 · ')
  })
 }
 p.name=name;p.avatar=avatar
}
// Only the systemd drop-in sets this path. The updater owns the marker.
// Pre-compress fixed public resources once. Never combine user data or
// per-seat responses with compressed content, and always re-fetch after deploy.
const packed = new Map(["/room.css","/style.css","/app.js","/practice.js"].map(path=>{
  const data = files.get(path)[1];
  return [path, {
    br: brotliCompressSync(data,{params:{[zlib.BROTLI_PARAM_QUALITY]:5}}),
    gzip: gzipSync(data,{level:6}),
  }];
}));
function accepted(header) {
  if (!header) return "";
  const weights = new Map();
  for (const field of header.toLowerCase().split(",")) {
    const match=field.trim().match(/^(br|gzip|identity)(?:\s*;\s*q\s*=\s*(0(?:\.\d{0,3})?|1(?:\.0{0,3})?))?$/);
    if (match) weights.set(match[1], Number(match[2] ?? 1));
  }
  const br=weights.get("br")||0, gz=weights.get("gzip")||0;
  if (Math.max(br,gz)===0 || weights.get("identity")>Math.max(br,gz)) return "";
  return br>=gz?"br":"gzip";
}

export function publication(directory, marker) {
  if (!marker) return undefined;
  const sha = directory.split("/").at(-1);
  if (!/^[a-f0-9]{40}$/.test(sha)) throw new Error("无效发布目录");
  return {
    sha,
    paused() {
      try { return !!statSync(marker, {throwIfNoEntry:false}); }
      catch { return true; }
    }
  };
}
// A long poll waits only for a public table change. Build a fresh, seat-specific
// view after waking. Never keep a response body or a seat token in the wait list.
function changed(g) {
  g.sequence = (g.sequence ?? 0) + 1;
  for(const done of g.listeners ?? []) done();
}
function waitForTable(g, p, res, delay) {
  const pending = g.listeners ??= new Set();
  if ((p.watching || 0) >= 3 || res.destroyed) return Promise.resolve();
  p.watching=(p.watching || 0)+1;
  return new Promise(resolve=>{
    const done=()=>{
      if (!pending.delete(done)) return;
      clearTimeout(timer);
      res.off("close",done);
      p.watching--;
      resolve();
    };
    const timer=setTimeout(done,delay);
    pending.add(done);
    res.once("close",done);
  });
}
export function server(deal, direction, clock = Date.now, site = false, release, waitMs=3400) {
  const expired = g => clock() - g.active >= 3600000 || clock() - g.born >= 21600000;
  const rooms = new Map(),
    limits = new Map();
  const cleanup = setInterval(() => {
    limits.clear();
    for (const [code, g] of rooms)
      if (expired(g))
        rooms.delete(code);
  }, 60000).unref();
  return createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    // Sharing apps may append campaign parameters before the room fragment.
    // Only resolve an exact, allow-listed public resource. API routes stay exact.
    const resource = req.method==="GET" ? req.url.split("?",1)[0] : "";
    if(site){
      if(req.headers.host!=="mahjong.acgncards.com" || req.socket.remoteAddress!=="127.0.0.1"){
        res.writeHead(421);return res.end();
      }
      if (release && req.method === "GET" && req.url === "/version") {
        res.setHeader("Content-Type","text/plain; charset=utf-8");
        return res.end(release.sha);
      }
      if(req.url==="/healthz"&&req.method==="GET"){
        // Nginx always sets both headers. Only direct loopback probes see this.
        if (release && !("x-real-ip" in req.headers) && !("x-forwarded-proto" in req.headers)) {
          const busy = [...rooms.values()].some(g => !expired(g));
          res.setHeader("X-Zhuli-State", busy ? "busy" : release.paused() ? "paused" : "open");
          res.setHeader("X-Zhuli-Revision", release.sha);
        }
        res.setHeader("Content-Type","text/plain");return res.end("zhuli-mahjong ready");
      }
      if(resource==="/phone"||resource.startsWith("/phone.")){
        res.writeHead(302,{Location:"/"});return res.end();
      }
    }
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'",
    );
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("Permissions-Policy","camera=(), microphone=(), geolocation=()");
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (files.has(resource)) {
      const [mime, buf] = files.get(resource);
      res.setHeader("Content-Type", mime);
      if(mime==="image/webp")res.setHeader("Cache-Control","public, max-age=31536000, immutable");
      const variants=packed.get(resource);
      if (variants) {
        res.setHeader("Vary","Accept-Encoding");
        const coding=accepted(req.headers["accept-encoding"]);
        if (coding) {
          res.setHeader("Content-Encoding",coding);
          return res.end(variants[coding]);
        }
      }
      return res.end(buf);
    }
    res.setHeader("Content-Type", "application/json");
    try {
      check(
        req.method === "POST" &&
          req.url === "/api" &&
          req.headers["content-type"] === "application/json",
        "请求格式错误",
      );
      if (req.headers.origin)
        check(
          ["http://", "https://"].some(
            (proto) => req.headers.origin === proto + req.headers.host,
          ),
          "来源不符",
        );
      check(!req.headers["sec-fetch-site"] || ["same-origin","none"].includes(req.headers["sec-fetch-site"]), "请求来源不符");
      // In site mode nginx overwrites these on its loopback connection.
      if(site)check(req.headers.origin==="https://mahjong.acgncards.com", "来源不符");
      const ip = site ? req.headers["x-real-ip"] : req.socket.remoteAddress;
      check(typeof ip==="string" && /^[a-fA-F0-9.:]{1,45}$/.test(ip),"请求地址无效");
      check(limits.has(ip)||limits.size<20000,"请求过多，请稍候");
      const used = (limits.get(ip) || 0) + 1;
      limits.set(ip, used);
      check(used <= 1600, "操作过于频繁");
      check(Number(req.headers["content-length"]) <= 1024, "请求过大");
      let data = "";
      req.setEncoding("utf8");
      for await (const chunk of req) data += chunk;
      let body;
      try {
        body = JSON.parse(data);
      } catch {}
      check(body && typeof body === "object", "格式错误");
      let { op, code, token, name, version, action } = body;
      const fresh = op === "create" || op === "join";
      if (fresh || op === "profile") {
        const a = body.avatar;
        check((fresh && a === undefined) || (Number.isInteger(a) && a >= 0 && a < 4), "请从四个头像中选择");
        check(
          typeof name === "string" && /^[\p{L}\p{N}_-]{1,10}$/u.test(name),
          "昵称限 1–10 个文字、数字、下划线或短横线",
        );
        if (op === "create") {
          // Synchronous check after the request body is complete. No await until rooms.set.
          check(!site || !release?.paused(), "牌桌正在更新，请稍后再建房");
          if(site){
            const id="create:"+ip, n=limits.get(id)||0;
            check(n<8,"建房频繁，请稍后再试");limits.set(id,n+1);
          }
          check(rooms.size < 500, "房间已满");
          do {
            code = String(randomInt(10000000, 100000000));
          } while (rooms.has(code));
          rooms.set(code, {
            code,
            players: [],
            version: 0,
            phase: "wait",
            wall: [],
            log: [],
            born: clock(),
          });
        }
      }
      check(typeof code === "string" && /^[1-9]\d{7}$/.test(code), "请输入 8 位房间码");
      if(rooms.has(code) && expired(rooms.get(code)))rooms.delete(code);
      const g = rooms.get(code);
      check(g, "房间不存在或已过期");
      if (fresh) {
        check(g.phase === "wait","本桌已开局，请使用原浏览器回座");
        check(
          !g.players.some((q) => q.name === name),
          "昵称已占用，请在原浏览器恢复",
        );
        check(g.players.length < 4, "房间已满");
        token = randomBytes(32).toString("hex");
        g.players.push({
          name,
          avatar: body.avatar ?? g.players.length,
          profileVersion: 0,
          token,
          i: g.players.length,
          points: 0,
          hand: [],
          river: [],
          meld: [],
        });
        if (op === "create") g.version++;
      }
      check(typeof token === "string" && /^[a-f0-9]{64}$/.test(token), "座位凭据无效");
      const p = g.players.find((q) => q.token === token);
      check(p, "座位凭据无效");
      if (op === "profile") {
        check(!("seat" in body || "me" in body || "i" in body), "只能修改自己的资料");
        check(body.profileVersion === p.profileVersion, "资料已更新，请重新打开");
        check(!g.players.some(q=>q!==p && q.name===name), "同桌昵称已被使用，请换一个");
        if(p.name!==name || p.avatar!==body.avatar){
          applyProfile(g,p,name,body.avatar);
          p.profileVersion++;
        }
      } else if (op === "vote") {
        check(version === g.version, "牌局已更新，请重新确认");
        vote(g,p,body.yes,deal);
        if(g.phase==="swap")g.version++;
      } else if(op === "leave") {
        check(g.phase==="wait" && version===g.version,"开局后保留座位");
        g.players.splice(p.i,1);g.players.forEach((q,i)=>q.i=i);
        if(!g.players.length)rooms.delete(code);
        g.version++;g.active=clock();changed(g);
        res.end(JSON.stringify({leftRoom:true}));return;
      } else if (op === "act") {
        check(version === g.version, "牌局已更新，请重新操作");
        const phase = g.phase;
        act(g, p, action, deal, direction);
        if (phase !== g.phase || phase === "play") g.version++;
      } else check(fresh || op === "state", "未知请求");
      const now=clock();
      const back=now-p.seen >= 10000;
      g.active = p.seen = now;
      if (op !== "state" || back) changed(g);
      if (op === "state" && Number.isSafeInteger(body.waitFor) && body.waitFor === g.sequence) {
        await waitForTable(g,p,res,waitMs);
        if (res.destroyed) return;
        check(rooms.get(code)===g && !expired(g), "房间不存在或已过期");
        check(g.players[p.i] === p && p.token === token, "座位凭据无效");
      }
      res.setHeader("X-Table-Seq",String(g.sequence || 0));
      res.end(
        JSON.stringify({ ...project(g, p, clock()), token: fresh ? token : undefined }),
      );
    } catch (e) {
      res.statusCode = 400;
      res.end(JSON.stringify({ error: e.message }));
    }
  }).on("close", () => clearInterval(cleanup));
}
function isPrivateIPv4(s) {
  const parts=String(s).split('.');
  if(parts.length!==4||parts.some(x=>! /^(0|[1-9]\d{0,2})$/.test(x)||+x>255))return false;
  const [a,b]=parts.map(Number);
  return a===10 || a===172&&b>=16&&b<32 || a===192&&b===168;
}
export function chooseHost(args,cards) {
 const explicit=args.find(a=>a.startsWith("--host="))?.slice(7);
 if(!args.includes("--phone")&&!explicit)return "127.0.0.1";
 const choices=Object.entries(cards).flatMap(([name,rows])=>(rows||[])
  .filter(row=>row.family==="IPv4"&&!row.internal&&isPrivateIPv4(row.address))
  .map(row=>({ip:row.address,priority:/wi.fi|wlan|无线|^en0$|^wl/i.test(name)?0:/virtual|wsl|docker|hyper-v|vmnet|vpn/i.test(name)?2:1})))
  .sort((a,b)=>a.priority-b.priority);
 if(!choices.length)throw Error("没有找到局域网地址，请先连接可信 Wi-Fi。");
 if(explicit&&!choices.some(c=>c.ip===explicit))throw Error("指定地址不是本机局域网地址。");
 return explicit||choices[0].ip;
}
export function start(args=process.argv.slice(2)){
 const site=args.includes("--site");
 if(site&&args.some(a=>a==="--phone"||a.startsWith("--host=")))throw Error("网站模式只能监听本机");
 const host=site?"127.0.0.1":chooseHost(args,networkInterfaces());
 const port=Number(process.env.PORT||(site?18795:8787));
 if(!Number.isInteger(port)||port<1||port>65535)throw Error("请检查端口设置");
 const local=host==="127.0.0.1";
 const release = site ? publication(process.cwd(),process.env.ZHULI_PUBLICATION_MARKER) : undefined;
 const app=server(undefined,undefined,Date.now,site,release);
 app.headersTimeout=10000;app.requestTimeout=15000;
 app.on("error",e=>{
   console.error(e.code==="EADDRINUSE"?"端口已占用，请关闭上一次启动的牌桌再重试。":e.message);
   process.exitCode=1;
 });
 app.listen(port,host,()=>{
   const url="http://"+host+":"+port;
   console.log(url);
   if(site)console.log("麻将服务就绪，等待 HTTPS 反向代理。");
   else if(local)console.log("仅限本机。手机实测请使用 --phone 参数。");
   else console.log("电脑浏览器打开 "+url+"/phone 显示手机扫码入口。\n同一 Wi-Fi 的 iPhone 也可直接输入上方地址。");
   console.log("按 Ctrl+C 停止，房间和本局分数随进程清空。");
 });
 return app;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)start();
