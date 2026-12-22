// Only the systemd drop-in sets this path. The updater owns the marker.
// Pre-compress fixed public resources once. Never combine user data or
// per-seat responses with compressed content, and always re-fetch after deploy.
const packed = new Map(["/room.css","/studio.css","/style.css","/app.js","/practice.js"].map(path=>{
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
  if (res.destroyed) return;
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
