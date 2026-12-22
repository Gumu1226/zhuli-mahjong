// Optional artwork build step. Run with Node on Linux, g++ and libwebp.so.7.
// Normal development, offline previews and production use the baked copy.
import {execFileSync} from 'node:child_process'
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
const cpp=fileURLToPath(new URL('bake-tiles.cpp',import.meta.url))
const app=new URL('../public/app.js',import.meta.url)
const temp=mkdtempSync(join(tmpdir(),'zhuli-tiles-'))
try {
  const source=readFileSync(app,'utf8')
  const marker=/\/\/ BEGIN TILE MATERIALS[\s\S]*?\/\/ END TILE MATERIALS/g
  if(source.match(marker)?.length!==1)throw Error('缺少唯一的牌身材质区段')
  const binary=join(temp,'bake')
  execFileSync('g++',['-Wall','-std=c++17','-O3',cpp,'-l:libwebp.so.7','-o',binary])
  execFileSync(binary,[],{cwd:temp,stdio:'inherit'})
  const maps=['jade','jade-back','moon','moon-back','silk','silk-back','shadow']
    .map(id=>" '"+id+"':'data:image/webp;base64,"+readFileSync(join(temp,id+'.webp')).toString('base64')+"'")
  const data='// BEGIN TILE MATERIALS\nconst tileMaps={\n'+maps.join(',\n')+'\n}\n// END TILE MATERIALS'
  const result=source.replace(marker,()=>data)
  if(Buffer.byteLength(result)>=500000)throw Error('文件超过发布限制')
  if(result!==source)writeFileSync(app,result)
} finally {
  rmSync(temp,{recursive:true,force:true})
}
