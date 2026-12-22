import { writeFileSync } from 'node:fs'
import { pack, source as read, runtime } from './tools/pack.mjs'

const checking=process.argv.includes('--check')
pack(checking)
const {inlineArtwork,practiceCode,voiceTracks}=await import('./server.mjs')
const source=read('public/app.js')
const marker=source.indexOf('const demo=false')
if(marker<0)throw Error('联机界面中缺少演示分界')
const offline='const offlineTracks='+JSON.stringify(voiceTracks)+'\n'+source.slice(0,marker)+'\n'+practiceCode
const html=read('public/index.html').replace('<link rel="stylesheet" href="/studio.css">','').replace('<link rel="stylesheet" href="/room.css">',()=>'<style>'+inlineArtwork(read('public/style.css'))+'\n</style>').replace('<script type="module" src="/app.js"></script>',()=>'<script>\n(()=>{\n'+offline+'\n})()\n</script>')
if(!checking)writeFileSync(new URL('preview.html',import.meta.url),html)
if(process.argv.includes('--sizes')){
 for(const path of runtime)console.log(path,Buffer.byteLength(read(path)))
 console.log('preview.html',Buffer.byteLength(html))
}
