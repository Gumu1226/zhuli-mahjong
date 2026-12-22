// Optional asset preparation. Rebuild only when a lobby illustration changes.
// Each cell is a 288 × 324 portrait crop with the same focal point as its
// thumbnail. Ship this single sheet on demand, leaving the lobby files intact.
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const cwd=fileURLToPath(new URL('../assets/art/',import.meta.url))
const images=[['jade',.12],['moon',.12],['silk',.12],['pals',.06],['coast',.03]]
function encode(args,quality,out){
 execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-nostdin','-y',...args,
  '-frames:v','1','-c:v','libwebp','-compression_level','6','-quality',String(quality),out],{cwd})
 console.log(out,readFileSync(new URL('../assets/art/'+out,import.meta.url)).length)
}
const inputs=[],crops=[],cells=[]
for(const [i,[skin,focus]] of images.entries()){
 const input=skin+'-lobby.webp'
 encode(['-i',input,'-vf','scale=184:-2:flags=lanczos'],45,skin+'-mini.webp')
 inputs.push('-i',input)
 crops.push('['+i+':v]crop=ih*8/9:ih:(iw-ow)*'+focus+':0,scale=288:324:flags=lanczos,setsar=1[cell'+i+']')
 cells.push('[cell'+i+']')
}
encode([...inputs,'-filter_complex',crops.join(';')+';'+cells.join('')+'hstack=inputs='+cells.length],68,'theme-shelf.webp')
