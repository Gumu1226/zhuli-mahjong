// Optional artwork build step. Run with Node on Linux, g++ and libwebp.so.7.
// Normal development, offline previews and production use the baked copy.
import {execFileSync} from 'node:child_process'
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
const cpp=fileURLToPath(new URL('bake-tiles.cpp',import.meta.url))
const art=new URL('../assets/art/',import.meta.url)
const temp=mkdtempSync(join(tmpdir(),'zhuli-tiles-'))
try {
  const binary=join(temp,'bake')
  execFileSync('g++',['-Wall','-std=c++17','-O3',cpp,'-l:libwebp.so.7','-o',binary])
  execFileSync(binary,[],{cwd:temp,stdio:'inherit'})
  const maps=['jade','jade-back','moon','moon-back','silk','silk-back','shadow']
    .map(id=>[new URL('tile-'+id+'.webp',art), readFileSync(join(temp,id+'.webp'))])
  mkdirSync(art,{recursive:true})
  for(const [target,bytes] of maps){
    if(!existsSync(target)||!readFileSync(target).equals(bytes))writeFileSync(target,bytes)
  }
} finally {
  rmSync(temp,{recursive:true,force:true})
}
