"""Browser audio bench. Render real Web Audio offline without using the speakers."""
import argparse
import base64
from pathlib import Path
import wave
from playwright.sync_api import sync_playwright

RENDER = """async ({theme,mode,seconds})=>{
 const sr=24000
 const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext
 const ctx=new Offline(2,sr*seconds,sr)
 const bus=amplitude=>{
   const b=ctx.createGain();b.gain.value=amplitude;b.connect(ctx.destination);return b
 }
 if(mode==='music'||mode==='table'){
   const score=createSalonScore(ctx,bus(mode==='music'?.85:.23))
   score.render(theme,seconds)
 }
 if(mode==='air'||mode==='table'){
  const src=ctx.createBufferSource()
  src.buffer=roomAir(ctx,theme);src.loop=true;src.connect(bus(mode==='air'?1:.78));src.start()
 }
 if(mode==='effects'||mode==='table'){
   const f=makeFoley(ctx,bus(1))
   for(const [kind,level,t,pan] of [
    ['brush',.84,.3,-.19],['stack',.8,.46,.18],['stack',.69,.516,-.38],
    ['stack',.77,.69,.18],['stack',.5,.78,-.46],
    ['draw',.92,1.9,0],['stack',.23,1.944,0],['pick',1,2.6,0],
    ['cast',1,3.21,0],['stack',.32,3.254,0],['cast',1,4.21,.55],
    ['stack',1,5.02,0],['stack',.87,5.09,0],['push',1,6.52,0],
    ['stack',.7,6.6,.14],['stack',.66,6.68,-.21]
   ])f.hit(kind,level,t,pan)
 }
 const data=await ctx.startRendering()
 const a=data.getChannelData(0),b=data.getChannelData(1)
 const wave=new Int16Array(a.length)
 let peak=0,power=0,bytes=''
 for(let i=0;i<a.length;i++){
   peak=Math.max(peak,Math.abs(a[i]),Math.abs(b[i]))
   power+=a[i]**2+b[i]**2
   wave[i]=Math.round(Math.min(1,Math.max(-1,(a[i]+b[i])*.5))*32765)
 }
 const bin=new Uint8Array(wave.buffer)
 for(let i=0;i<bin.length;i+=8192)bytes+=String.fromCharCode(...bin.subarray(i,i+8192))
 return {peak,rms:Math.sqrt(power/(2*a.length)),bytes:btoa(bytes)}
}"""


def main():
    arg = argparse.ArgumentParser(description=__doc__)
    arg.add_argument('--engine', default='chromium', choices=['chromium','webkit'])
    arg.add_argument('--output', type=Path, default=Path('screens/studio/audio'))
    args = arg.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    src = '\n'.join((Path('src/audio')/p).read_text(encoding='utf8')
                    for p in ('acoustics.js','score.js'))
    with sync_playwright() as pw:
        browser = getattr(pw,args.engine).launch(**({'channel':'chromium'} if args.engine=='chromium' else {}))
        try:
            page = browser.new_page()
            caps=page.evaluate("""() => Object.fromEntries(['AudioContext','webkitAudioContext',
              'OfflineAudioContext','webkitOfflineAudioContext'].map(k=>[k,typeof window[k]==='function']))""")
            if not any(caps[k] for k in ('OfflineAudioContext','webkitOfflineAudioContext')):
                print('SKIP 浏览器构建未提供离线音频渲染',args.engine,caps)
                return
            page.add_script_tag(content=src)
            for theme in ('jade','moon','silk'):
                for mode in ('music','air','table','effects'):
                    if mode=='effects' and theme!='jade':
                        continue
                    result = page.evaluate(RENDER, dict(theme=theme,mode=mode,seconds=9))
                    assert .0001 < result['rms'] < .33 and .001 < result['peak'] < 1,result['peak']
                    print(args.engine,theme,mode,'peak',round(result['peak'],4),'rms',round(result['rms'],5))
                    with wave.open(str(args.output/(theme+'-'+mode+'.wav')),'wb') as w:
                        w.setparams((1,2,24000,0,'NONE','not compressed'))
                        w.writeframes(base64.b64decode(result['bytes']))
        finally:
            browser.close()


if __name__=='__main__':
    main()
