import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'

const root=new URL('../assets/audio/',import.meta.url)
export const calls=['start','swap','choose','peng','gang','hidden','added','hu','self','two','three','draw',
  ...Array.from({length:27},(_,i)=>'tile'+i)]

// Two local, reviewed speech tracks. Do not contact any voice or model service
// at runtime. Only the cue index goes into the first interactive download.
export function packVoices(){
 const cues=JSON.parse(readFileSync(new URL('cues.json',root),'utf8'))
 const index={},tracks={}
 for(const key of ['sichuan','mandarin']){
  const data=readFileSync(new URL(key+'.mp3',root))
  const path='/voice/'+createHash('sha256').update(data).digest('hex').slice(0,24)+'.mp3'
  const clips=cues[key]
  let end=0
  for(const id of calls){
   const sample=clips?.[id]
   if(!Array.isArray(sample)||sample.length!==2||!sample.every(Number.isFinite)||
      sample[0]<0||sample[1]<.09||sample[1]>4)throw Error('无效的语音切片 '+key+'/'+id)
   end=Math.max(end,sample[0]+sample[1])
  }
  const spans=Object.values(clips).sort((a,b)=>a[0]-b[0])
  if(spans.length!==calls.length||spans.some((s,i)=>i&&s[0]+.002<spans[i-1][0]+spans[i-1][1]))throw Error('语音切片重叠')
  index[key]={path,clips,end}
  tracks[path]=data.toString('base64')
 }
 // Split only at build time. The installed service still reads the original
 // seven deployable files, and serves only explicitly registered audio paths.
 const encoded=JSON.stringify(tracks)
 return {index,first:encoded.slice(0,221000),last:encoded.slice(221000)}
}
