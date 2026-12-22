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
