const demo=false
// QR Model 2, version 3-L, byte mode, mask 0. Enough for a LAN address and an eight-digit code.
function qrMatrix(url){
 if(url.length>53 || /[^\x20-\x7e]/.test(url))return null
 const n=29, a=Array.from({length:n},()=>Array(n).fill(null))
 const finder=(x,y)=>{
  for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
   if(x+j<0||x+j>=n||y+i<0||y+i>=n)continue
   const d=Math.max(Math.abs(i),Math.abs(j))
   a[y+i][x+j]=+(d<=1||d===3)
  }
 }
 finder(3,3);finder(n-4,3);finder(3,n-4)
 for(let i=8;i<n-8;i++)a[6][i]=a[i][6]=1-i%2
 for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)a[22+i][22+j]=+(Math.max(Math.abs(i),Math.abs(j))!==1)
 const format=0x77c4
 for(let i=0;i<15;i++){
  const v=format>>i&1
  a[i<6?i:i<8?i+1:n+i-15][8]=v
  a[8][i<8?n-i-1:i===8?7:14-i]=v
 }
 a[n-8][8]=1
 const stream=[]
 const bits=(value,num)=>{for(let i=num-1;i>=0;i--)stream.push(value>>i&1)}
 bits(4,4);bits(url.length,8)
 for(const c of url)bits(c.charCodeAt(0),8)
 bits(0,4)
 let pad=0
 while(stream.length<440)bits(pad++%2?17:236,8)
 function mul(u,v){
  let r=0
  for(let i=0;i<8;i++){
   if(v&1)r^=u
   u=(u<<1)^(u&128?285:0);v>>=1
  }
  return r
 }
 let poly=[1],root=1
 for(let i=0;i<15;i++){
  const old=poly;poly=[...old,0]
  old.forEach((v,j)=>{poly[j+1]^=mul(v,root)})
  root=mul(root,2)
 }
 const parity=Array(15).fill(0)
 for(let i=0;i<440;i+=8){
  const data=stream.slice(i,i+8).reduce((v,bit)=>v*2+bit,0)
  const factor=data^parity.shift();parity.push(0)
  for(let j=0;j<15;j++)parity[j]^=mul(poly[j+1],factor)
 }
 parity.forEach(v=>bits(v,8))
 let idx=0,up=true
 for(let r=n-1;r>0;r-=2){
  if(r===6)r--
  for(let j=0;j<n;j++){
   const y=up?n-j-1:j
   for(let x=r;x>=r-1;x--)if(a[y][x]===null)a[y][x]=(stream[idx++]||0)^+((x+y)%2===0)
  }
  up=!up
 }
 return a
}
function qrImage(url){
 const rows=qrMatrix(url)
 if(!rows)return ''
 const d=rows.map((row,y)=>row.map((b,x)=>b?'M'+x+' '+y+'h1v1h-1z':'').join('')).join('')
 return '<svg role="img" aria-label="扫码进入房间" class="qr" viewBox="-4 -4 37 37" shape-rendering="crispEdges"><path fill="#fff" d="M-4 -4h37v37h-37z"/><path fill="#081d18" d="'+d+'"/></svg>'
}
