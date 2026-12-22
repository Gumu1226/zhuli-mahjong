import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'

const source=['table/faces','table/material','table/layout','table/racks','table/river','client/events','ui/roster','ui/components']
 .map(file=>readFileSync(new URL('../src/'+file+'.js',import.meta.url),'utf8')).join('\n')
function desk(gl=false){
 const field={},portrait={}
 const table=vm.runInNewContext(source+`
  ;({board,eventSnapshot,tableTransition,finishMotion,
    cue:event=>{tableEvent=event},
    place:(p,d,h,theme,inset)=>{
      tableH=h;skin=theme;padL=padR=inset
      return {svg:seat(p,d,d,false),x:seatX(d),y:seatY(d),
       radius:d%2?sideRadius():seatRadius(),hand:handMetrics().top,
       river:riverPositions(d,21)}
    }})`,{
  use3D:gl,picks:[],demo:false,justDiscarded:false,
  document:{getElementById:()=>({hasAttribute:()=>gl,setAttribute(){},
   querySelector:s=>({'.fieldLayer':field,'.portraitLayer':portrait})[s]})},
  table3D:{hasMotion:()=>gl,update:()=>true},
  cardLayout:()=>[],portraits:()=>'settled',setTimeout:()=>1
 })
 return {...table,field,portrait}
}
function game(){
 return {me:2,code:'123456',phase:'play',turn:2,left:20,round:1,version:3,hand:[],log:[],
  players:Array.from({length:4},(_,i)=>({
   name:'牌友'+i,online:true,n:13,points:0,river:[],meld:[]
  }))}
}

test('只为已胡且有合法明牌的座位显示一张，兼容缺少牌值的旧局',()=>{
 const {board}=desk(),g=game(),p=g.players[1]
 p.winTile=0
 assert.doesNotMatch(board(g),/winTile/)
 p.won='自摸'
 for(const t of [null,undefined,-1,1.5,27,'0']){
  p.winTile=t
  assert.doesNotMatch(board(g),/winTile/)
 }
 for(const t of [0,26]){
  p.winTile=t
  const svg=board(g)
  assert.equal(svg.match(/class="winTile"/g).length,1)
  assert.ok(svg.includes('href="#z'+t+'"'))
  assert.ok(svg.includes('aria-label="牌友1 胡牌 '+(t?'9条':'1万')+'"'))
 }
})

for(const gl of [false,true])test((gl?'3D':'2D')+' 一炮双响按相对座位翻明，旧赢家、重连和复盘保持静止',()=>{
 const {board,cue,eventSnapshot,tableTransition}=desk(gl),g=game()
 Object.assign(g.players[1],{won:'自摸',winTile:26})
 const prior=eventSnapshot(g)
 for(const i of [0,2])Object.assign(g.players[i],{won:'点炮',winTile:0})
 g.version++
 const win=tableTransition(g,prior)
 cue(win)
 const svg=board(g)
 assert.equal(svg.match(/class="winTile winFlip"/g).length,2)
 for(const d of [0,2,3]){
  const seat=svg.split('data-seat="'+d+'"')[1].split('data-seat=')[0]
  assert.ok(seat.includes(d===3?'class="winTile" data-kind="26"':'class="winTile winFlip" data-kind="0"'))
  assert.ok(!seat.split('class="winTile')[0].includes('class="tileLayer"'))
 }
 assert.doesNotMatch(board({...g,review:true}),/winFlip/)
 for(const event of [tableTransition(g,prior,false,true),tableTransition(g,eventSnapshot(g))]){
  cue(event)
  assert.doesNotMatch(board(g),/winFlip/)
  assert.equal(board(g).match(/class="winTile"/g).length,3)
 }
})

test('末次 3D 推牌在进入结算前同步亮出新胡牌',()=>{
 const {cue,field,portrait,finishMotion}=desk(true),g=game()
 g.phase='end'
 Object.assign(g.players[3],{won:'自摸',winTile:0})
 cue({type:'win',winners:[{i:3,d:1,self:true}]})
 assert.equal(finishMotion(g),true)
 assert.match(field.innerHTML,/class="winTile winFlip" data-kind="0"/)
 assert.equal(portrait.innerHTML,'settled')
})

test('本局分与累计分跟随四家座位，包括零分、长分值和已胡者，单局不显示累计',()=>{
 const {board}=desk(),g=game()
 Object.assign(g.players[2],{won:'自摸',winTile:0,name:'<特别长的昵称>'})
 const prior=board(g)
 assert.equal(prior.match(/data-score="round"/g).length,4)
 assert.doesNotMatch(prior,/data-score="total"|<特别/)
 g.players.forEach((p,i)=>Object.assign(p,{points:[20,-10,0,-10][i],total:[0,-1234,1230,4][i]}))
 for(const [d,round,total] of [[0,'0','+1230'],[1,'-10','+4'],[2,'+20','0'],[3,'-10','-1234']]){
  const seat=board(g).split('data-seat="'+d+'"')[1].split('data-seat=')[0]
  assert.ok(seat.includes('data-score="round" aria-label="本局 '+round+'"'))
  assert.ok(seat.includes('data-score="total" aria-label="累计 '+total+'"'))
  assert.ok(seat.includes('>'+round+'</text>')&&seat.includes('>'+total+'</text>'))
 }
 g.players[2].total=0
 assert.equal(board(g).match(/data-score="total" aria-label="累计 0"/g).length,2)
})

test('横屏、小屏和安全区下的亮牌避开头像、手牌与牌河',()=>{
 const p={...game().players[0],won:'自摸',winTile:8,points:128,total:-1234}
 for(const gl of [false,true]){
  const {place}=desk(gl)
  for(const theme of ['jade','moon','silk'])for(const h of [400,450,540,570,635,738,1200])
   for(const inset of [0,100])for(const d of [0,1,2,3]){
    const {svg,x,y,radius,hand,river}=place(p,d,h,theme,inset)
    const [,dx,dy]=svg.match(/translate\(([-.\d]+) ([-.\d]+)\)" class="winTile"/).map(Number)
    const [,sx,sy]=svg.match(/href="#z8" transform="[^"]*scale\(([.\d]+) ([.\d]+)\)/).map(Number)
    const w=40*sx+2,v=55*sy+2
    const info=[gl,theme,h,inset,d].join('/')
    assert.ok(Math.hypot(Math.max(0,Math.abs(dx)-w),Math.max(0,Math.abs(dy)-v))>radius,info)
    assert.ok(x+dx-w>=inset&&x+dx+w<=1600-inset&&y+dy-v>=0&&y+dy+v<hand,info)
    for(const {cx,cy,u} of river)
     assert.ok(Math.abs(x+dx-cx)>w+.61*u||Math.abs(y+dy-cy)>v+.61*u,info)
   }
 }
})

test('定缺后的托管和掉线保留缺门信息，托管标注随接管清除',()=>{
 const {board}=desk(),g=game(),p=g.players[1]
 Object.assign(p,{trust:'round',missing:0,online:false})
 assert.match(board(g),/aria-label="牌友1 托管 缺万"/)
 for(const trust of ['round',undefined]){
  p.trust=trust
  for(const suit of [0,1,2]){
   p.missing=suit
   const view=board(g)
   assert.ok(view.includes('>缺'+'万筒条'[suit]+'</text>'))
   assert.equal(view.includes('牌友1 托管'),!!trust)
  }
 }
})
