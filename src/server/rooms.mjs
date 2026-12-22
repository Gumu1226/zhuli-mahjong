export function server(deal, direction, clock = Date.now, site = false, release, waitMs=3400) {
  const expired = g => clock() - g.active >= 3600000 || clock() - g.born >= 21600000;
  const rooms = new Map(),
    limits = new Map();
  const reelId=()=>randomBytes(12).toString("hex");
  // Request IDs authorize seat recovery. Keep only digests, and retain a bounded
  // record of retired IDs so a delayed retry cannot create a replacement seat.
  const entries = new Map(), retired = new Map();
  function retire(p) {
    if (!p.entryKey) return;
    entries.delete(p.entryKey);
    retired.set(p.entryKey, clock());
    if (retired.size > 8192) retired.delete(retired.keys().next().value);
  }
  function dropRoom(g) {
    for (const p of g.players) retire(p);
    rooms.delete(g.code);
  }
  const cleanup = setInterval(() => {
    limits.clear();
    for (const g of rooms.values()) if (expired(g)) dropRoom(g);
    for (const [key, time] of retired)
      if (clock() - time >= 3600000) retired.delete(key);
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
      if(mime==="image/webp"||mime==="audio/mpeg")res.setHeader("Cache-Control","public, max-age=31536000, immutable");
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
      let entryKey, entrySpec, replay;
      if ("requestId" in body) {
        check(fresh && typeof body.requestId === "string" && /^[a-f0-9]{64}$/.test(body.requestId), "入座请求凭据无效");
        entryKey = createHash("sha256").update(body.requestId).digest("hex");
        check(!retired.has(entryKey), "入座请求已过期，请重新入座");
        replay = entries.get(entryKey);
      }
      check(op === "create" || !("rules" in body), "房规只能在建房时设置");
      if (fresh || op === "profile") {
        const a = body.avatar;
        check((fresh && a === undefined) || (Number.isInteger(a) && a >= 0 && a < 4), "请从四个头像中选择");
        check(
          typeof name === "string" && /^[\p{L}\p{N}_-]{1,10}$/u.test(name),
          "昵称限 1–10 个文字、数字、下划线或短横线",
        );
        if (body.autoNick !== undefined) {
          check(fresh && body.autoNick === true && /^竹友[0-9]{2}$/.test(name), "默认昵称无效");
        }
        const rules = op === "create" ? roomRules(body.rules) : undefined;
        if (entryKey) {
          // Bind the original inputs before resolving generated names or avatars.
          entrySpec = JSON.stringify([op, name, a, body.autoNick, rules]);
        }
        if (replay) {
          check(replay.spec === entrySpec && (op === "create" || code === replay.code), "入座请求不匹配");
          code = replay.code;
          token = replay.token;
        } else if (op === "create") {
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
            code, rules,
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
      if(rooms.has(code) && expired(rooms.get(code)))dropRoom(rooms.get(code));
      const g = rooms.get(code);
      check(g, "房间不存在或已过期");
      if (fresh && !replay) {
        check(g.phase === "wait","本桌已开局，请使用原浏览器回座");
        // Resolve generated names only. This and seat creation are synchronous,
        // so even concurrent joins cannot claim the same display name.
        if (body.autoNick === true) {
          const start = Number(name.slice(2));
          for (let n = 1; n <= g.players.length && g.players.some(q => q.name === name); n++) {
            name = "竹友" + String((start + n) % 100).padStart(2, "0");
          }
        }
        check(
          !g.players.some((q) => q.name === name),
          "昵称已占用，请在原浏览器恢复",
        );
        check(g.players.length < 4, "房间已满");
        token = randomBytes(32).toString("hex");
        g.players.push({
          name,
          autoNick: body.autoNick,
          avatar: body.avatar ?? g.players.length,
          profileVersion: 0,
          token,
          entryKey,
          i: g.players.length,
          points: 0,
          hand: [],
          river: [],
          meld: [],
        });
        if (entryKey) entries.set(entryKey, {code, token, spec:entrySpec});
        if (op === "create") g.version++;
      }
      check(typeof token === "string" && /^[a-f0-9]{64}$/.test(token), "座位凭据无效");
      const p = g.players.find((q) => q.token === token);
      check(p, "座位凭据无效");
      if (expireConsents(g,clock())) changed(g);
      if (op === "profile") {
        check(!("seat" in body || "me" in body || "i" in body), "只能修改自己的资料");
        check(body.profileVersion === p.profileVersion, "资料已更新，请重新打开");
        check(!g.players.some(q=>q!==p && q.name===name), "同桌昵称已被使用，请换一个");
        if(p.name!==name || p.avatar!==body.avatar){
          if(p.name!==name)delete p.autoNick;
          applyProfile(g,p,name,body.avatar);
          p.profileVersion++;
        }
      } else if (op === "vote") {
        check(version === g.version, "牌局已更新，请重新确认");
        vote(g,p,body.yes,deal);
        if(g.phase==="swap"){g.version++;recordTurn(g,reelId)}
      } else if(op === "leave") {
        check(g.phase==="wait" && version===g.version,"开局后保留座位");
        retire(p);
        g.players.splice(p.i,1);g.players.forEach((q,i)=>q.i=i);
        if(!g.players.length)rooms.delete(code);
        g.version++;g.active=clock();changed(g);
        res.end(JSON.stringify({leftRoom:true}));return;
      } else if (op === "act") {
        check(version === g.version, "牌局已更新，请重新操作");
        const phase = g.phase;
        act(g, p, action, deal, direction);
        recordTurn(g,reelId,p.i,action);
        if (phase !== g.phase || phase === "play") g.version++;
      } else check(fresh || op === "state", "未知请求");
      const now=clock();
      const back=now-p.seen >= 10000;
      g.active = p.seen = now;
      if ((op !== "state" && !replay) || back) changed(g);
      // Without a sequence header extra tabs use the client's slower polling path.
      const saturated = op === "state" && p.watching >= 3;
      if (!saturated && op === "state" && Number.isSafeInteger(body.waitFor) && body.waitFor === g.sequence) {
        await waitForTable(g,p,res,waitMs);
        if (res.destroyed) return;
        check(rooms.get(code)===g && !expired(g), "房间不存在或已过期");
        check(g.players[p.i] === p && p.token === token, "座位凭据无效");
      }
      if (!saturated) res.setHeader("X-Table-Seq",String(g.sequence || 0));
      res.end(
        // Only this seat needs to know whether its nickname was generated.
        JSON.stringify({ ...project(g, p, clock()), replay:seatReel(g,p.i,body.seenReplay),
          autoNick: p.autoNick, token: fresh ? token : undefined }),
      );
    } catch (e) {
      res.statusCode = 400;
      res.end(JSON.stringify({ error: e.message }));
    }
  }).on("close", () => clearInterval(cleanup));
}
