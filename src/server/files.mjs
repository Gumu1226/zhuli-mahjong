import { networkInterfaces } from "node:os";
import { createServer } from "node:http";
import { brotliCompressSync, gzipSync, constants as zlib } from "node:zlib";
import { randomBytes, randomInt, createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { matArtwork, act, actions, project, vote, roomRules, expireConsents, deck } from "./game.mjs";
const demoFile=readFileSync(new URL("./demo.js",import.meta.url),"utf8");
const mediaMarker="\nconst bundledMedia=";
const offset=demoFile.lastIndexOf(mediaMarker);
if(offset<0)throw Error("缺少演示资源清单");
const media=JSON.parse(demoFile.slice(offset+mediaMarker.length));
export const voiceTracks=JSON.parse(media.voices+'{{audio:tail}}');
export const practiceCode=demoFile.slice(0,offset);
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
// Both delivery modes use exactly the same illustrations. The online sheet
// references individual content-addressed files, the offline build embeds them.
// Only fixed buffers from this package can be requested, never a disk path.
function addArtwork(encoded) {
  const image=Buffer.from(encoded,"base64");
  const name="/art/"+createHash("sha256").update(image).digest("hex").slice(0,24)+".webp";
  files.set(name,["image/webp",image]);
  return name;
}
const roomCSS=String(files.get("/style.css")[1]).replace(/url\("data:image\/webp;base64,([a-zA-Z0-9+/=]+)"\)/g,
  (_,encoded)=>'url("'+addArtwork(encoded)+'")');
for(const [path,encoded] of Object.entries(scenery())) {
  if(addArtwork(encoded)!==path||!roomCSS.includes(path))throw Error("画面资源与样式不一致 "+path);
}
export function inlineArtwork(css) {
  return css.replace(/url\("(\/art\/[0-9a-f]{24}\.webp)"\)/g,(_,path)=>{
    const asset=files.get(path);
    if(asset?.[0]!=="image/webp")throw Error("找不到画面资源 "+path);
    return 'url("data:image/webp;base64,'+asset[1].toString("base64")+'")';
  });
}
const [mainStyle,studioStyle]=roomCSS.split('/* studio styles */');
files.set("/room.css",["text/css; charset=utf-8",Buffer.from(mainStyle)]);
files.set("/studio.css",["text/css; charset=utf-8",Buffer.from(studioStyle||'')]);
for(const [path,encoded] of Object.entries(voiceTracks)){
 const data=Buffer.from(encoded,'base64')
 if(path!=='/voice/'+createHash('sha256').update(data).digest('hex').slice(0,24)+'.mp3')throw Error('语音文件不匹配')
 files.set(path,["audio/mpeg",data])
}
const script=String(files.get("/app.js")[1]);
const boundary=script.indexOf("const demo=false");
if(boundary<0)throw Error("未找到演示入口");
files.set("/practice",["text/html; charset=utf-8",String(files.get("/")[1]).replace('id="jade"','id="jade" data-live="1"').replace('src="/app.js"', 'src="/practice.js"')]);
files.set("/practice.js",["text/javascript; charset=utf-8",script.slice(0,boundary)+"\n"+practiceCode]);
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
