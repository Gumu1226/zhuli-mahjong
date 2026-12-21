import {readFileSync,writeFileSync} from 'node:fs'
const read=f=>readFileSync(new URL(f,import.meta.url),'utf8').replace(/^\uFEFF/,'')
const source=read('public/app.js')
const marker=source.indexOf('const demo=false')
if(marker<0)throw Error('联机界面中缺少演示分界')
const offline=source.slice(0,marker)+'\n'+read('demo.js')
const html=read('public/index.html').replace('<link rel="stylesheet" href="/style.css">',()=>'<style>'+read('public/style.css')+'\n#jade{max-width:min(100%,calc(var(--area)*1.87))}</style>').replace('<script type="module" src="/app.js"></script>',()=>'<script>\n(()=>{\n'+offline+'\n})()\n</script>')
writeFileSync(new URL('preview.html',import.meta.url),html)
