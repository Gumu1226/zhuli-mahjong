// One slot per round and viewpoint. Replacing the slot with a timestamp on
// deletion also suppresses late end-of-round polls, without a shared index.
const archivePrefix='zhuli-reel-v1-',archiveLimit=1600000
const archiveMemory=new Map()
const archiveKey=k=>typeof k==='string'&&/^[a-f0-9]{24}-[0-3]$/.test(k)
const archiveMarker=s=>typeof s==='string'&&/^-[0-9]{1,16}$/.test(s)
let archiveFault=false

function archiveStore(){
 try{
  const store=globalThis.localStorage
  return typeof store?.key==='function'&&Number.isInteger(store.length)?store:null
 }catch{return null}
}
function archiveTransient(){
 return !archiveStore()||archiveFault||archiveMemory.size>0
}
function archiveKeys(){
 const keys=new Set(archiveMemory.keys()),store=archiveStore()
 try{
  for(let i=0,n=store?.length;i<n;i++){
   const slot=store.key(i)
   if(slot?.startsWith(archivePrefix)){
    const key=slot.slice(archivePrefix.length)
    if(archiveKey(key))keys.add(key)
   }
  }
 }catch{archiveFault=true}
 return keys
}
function archiveRaw(key){
 if(!archiveKey(key))return null
 const fallback=archiveMemory.get(key)
 if(archiveMarker(fallback))return fallback
 try{return archiveStore()?.getItem(archivePrefix+key)??fallback}
 catch{archiveFault=true;return fallback}
}
function archiveWrite(key,raw){
 const store=archiveStore(),slot=archivePrefix+key
 if(store){
  try{
   store.setItem(slot,raw)
   archiveMemory.delete(key)
   return
  }catch{
   // Even when writes are blocked, try to erase an explicitly deleted game.
   if(archiveMarker(raw))try{store.removeItem(slot)}catch{archiveFault=true}
  }
 }
 archiveMemory.set(key,raw)
}

// Rebuild the same allowlist when loading untrusted browser storage. In
// particular, only seat numbers can reach the ledger's player lookups.
function archiveEntry(key,ts,g,frames){
 const {me,round,final}=g
 const seat=n=>Number.isInteger(n)&&n>=0&&n<4
 const number=n=>Number.isSafeInteger(n)&&Math.abs(n)<=1000000
 const label=s=>typeof s==='string'&&s.length<=128&&!/[<>&"']/.test(s)
 const check=ok=>{if(!ok)throw Error('战绩格式错误')}
 check(archiveKey(key)&&seat(me)&&key.endsWith('-'+me))
 check(Number.isSafeInteger(ts)&&ts>=0&&ts<=8640000000000000)
 check(Number.isInteger(round)&&round>0&&round<=16&&typeof final==='boolean')
 check(Array.isArray(frames)&&frames.length>0&&frames.length<=512&&
  frames.every(frame=>Array.isArray(frame)&&frame.length>0&&frame.length<=256))
 const rules={},options={basePoints:[1,5,10],rounds:[1,4,8,16],cap:[3,4,5],self:['base','fan']}
 for(const k of Object.keys(defaultRoom)){
  const value=k==='basePoints'&&g.rules[k]===undefined?1:g.rules[k]
  check(options[k]?options[k].includes(value):typeof value==='boolean')
  rules[k]=value
 }
 check(Array.isArray(g.players)&&g.players.length===4)
 const players=g.players.map(({name,avatar,points,total,won,winTile,finish})=>{
  check(typeof name==='string'&&/^[\p{L}\p{N}_-]{1,10}$/u.test(name)&&validFace(avatar)&&number(points))
  const p={name,avatar,points}
  if(total!==undefined){check(number(total));p.total=total}
  if(won!==undefined){check(label(won));p.won=won}
  if(winTile!==undefined){check(won&&Number.isInteger(winTile)&&winTile>=0&&winTile<=26);p.winTile=winTile}
  if(finish!==undefined){check(label(finish));p.finish=finish}
  return p
 })
 check(Array.isArray(g.ledger)&&g.ledger.length<=128)
 const ledger=g.ledger.map(row=>{
  const {kind,winner,payers,amount}=row
  check(['胡牌','直杠','补杠','暗杠','呼叫转移','退税','查花猪','查大叫'].includes(kind))
  check(seat(winner)&&number(amount)&&amount>0&&Array.isArray(payers)&&payers.length>0&&payers.length<=3)
  check(payers.every(seat)&&new Set([winner,...payers]).size===payers.length+1)
  const item={kind,winner,payers:[...payers],amount}
  for(const k of ['name','source'])if(row[k]!==undefined){check(label(row[k]));item[k]=row[k]}
  for(const k of ['base','fan','paidFan','add'])if(row[k]!==undefined){check(number(row[k]));item[k]=row[k]}
  for(const k of ['self','transferred','rob'])if(row[k]!==undefined){check(typeof row[k]==='boolean');item[k]=row[k]}
  return item
 })
 const entry={key,ts,me,round,final,solo:!!g.solo,rules,players,ledger,frames}
 if(g.solo&&['easy','normal','hard'].includes(g.level)){
  entry.level=g.level
  if(Array.isArray(g.notes)&&g.notes.length&&g.notes.length<=frames.length){
   const notes=[]
   for(const row of g.notes){
    if(!Array.isArray(row)||row.length!==4||!Number.isInteger(row[0])||
      row[0]<0||row[0]>=frames.length-1||row[0]<=(notes.at(-1)?.[0]??-1)||
      !row.slice(1).every(label))break
    notes.push([...row])
   }
   if(notes.length===g.notes.length)entry.notes=notes
  }
 }
 return entry
}
function archiveParse(key,raw){
 if(!raw||raw.length>archiveLimit||archiveMarker(raw))return null
 try{
  const g=JSON.parse(raw)
  if(g.key===key&&typeof g.solo==='boolean')return archiveEntry(key,g.ts,g,g.frames)
 }catch{}
 return null
}
function archiveGet(key){
 return archiveParse(key,archiveRaw(key))
}
function archiveRows(){
 const rows=[]
 for(const key of archiveKeys()){
  const raw=archiveRaw(key),deleted=archiveMarker(raw)
  const entry=deleted?null:archiveParse(key,raw)
  if(entry||deleted)rows.push({key,raw,entry,ts:deleted?-Number(raw):entry.ts})
 }
 return rows.reverse().sort((a,b)=>b.ts-a.ts)
}
function archiveRecent(rows){
 const recent=[]
 let size=0
 for(const row of rows){
  if(!row.entry)continue
  size+=row.raw.length+archivePrefix.length+row.key.length
  if(recent.length===32||size>archiveLimit)break
  recent.push(row)
 }
 return recent
}
function archiveList(){
 return archiveRecent(archiveRows()).map(r=>r.entry)
}
function archiveTrim(){
 const rows=archiveRows()
 // A quota failure must never evict a durable game to make room in RAM.
 const keep=new Set([
  ...archiveRecent(rows.filter(r=>archiveMemory.has(r.key))),
  ...archiveRecent(rows.filter(r=>!archiveMemory.has(r.key)))
 ])
 let deleted=0
 for(const r of rows){
  if(r.entry?keep.has(r):++deleted<=96)continue
  if(archiveMemory.delete(r.key))continue
  try{
   const store=archiveStore(),slot=archivePrefix+r.key
   if(store?.getItem(slot)===r.raw)store.removeItem(slot)
  }catch{archiveFault=true}
 }
}
function archiveSave(g,tape){
 if(g?.phase!=='end'||typeof tape?.id!=='string'||!/^[a-f0-9]{24}$/.test(tape.id))return null
 try{
  const key=tape.id+'-'+g.me,old=archiveRaw(key)
  if(archiveMarker(old))return null
  const saved=archiveParse(key,old)
  if(saved)return saved
  const entry=archiveEntry(key,Date.now(),g,tape.frames),raw=JSON.stringify(entry)
  if(raw.length+key.length+archivePrefix.length>archiveLimit)return null
  archiveWrite(key,raw)
  archiveTrim()
  return JSON.parse(raw)
 }catch{return null}
}
function archiveDelete(key){
 if(!archiveGet(key))return false
 archiveWrite(key,'-'+Date.now())
 archiveTrim()
 return true
}
function archiveClear(){
 for(const key of archiveKeys())if(!archiveMarker(archiveRaw(key)))archiveWrite(key,'-'+Date.now())
 archiveTrim()
}
