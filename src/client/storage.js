let audioCtx,master,musicBus,pulse,phr=0,motion='',justDiscarded=false,lastView,fxTimeout,broken=false
let sound=false,music=false,volume=65
const stored=key=>{try{return globalThis.localStorage?.getItem(key)}catch{return null}}
const persist=(key,value)=>{try{globalThis.localStorage?.setItem(key,value)}catch{}}
