"""Use a disposable release tree. Never touch nginx, systemd, GitHub or a live table."""
import hashlib
import http.client
import io
import json
import os
from pathlib import Path
import runpy
import socket
import subprocess
import tempfile
import time
import unittest
from unittest.mock import patch
import zipfile

BASE = Path(__file__).resolve().parents[1]
SRC = BASE/'deploy/auto.py'
m = runpy.run_path(str(SRC))['enable'].__globals__
A, B, C = 'a'*40, 'b'*40, 'c'*40
FILES = {name:(BASE/name).read_bytes() for name in m['FILES']}
WORK = (BASE/m['WORKFLOW']).read_bytes()


class Origin(unittest.TestCase):
    def setUp(self):
        repo = dict(id=m['REPO_ID'], full_name=m['REPO'], owner=dict(id=m['OWNER_ID']), private=False)
        self.runinfo = dict(workflow_id=m['WORKFLOW_ID'], path=m['WORKFLOW'], event='push',
                            head_branch='main', status='completed', conclusion='success',
                            repository=repo, head_repository=repo.copy(), head_sha=A,
                            run_number=4, run_attempt=2)

    def test_authority(self):
        with patch.dict(m,api=lambda suffix:dict(workflow_runs=[self.runinfo])):
            for suffix in ('','@main','@refs/heads/main'):
                self.runinfo['path']=m['WORKFLOW']+suffix
                self.assertEqual(m['latest'](),(A,(4,2)))
            for changes in (dict(head_branch='test'),dict(event='pull_request'),dict(head_sha='../x'),
                            dict(workflow_id=0),dict(path='unrelated.yml'),
                            dict(head_repository=dict(self.runinfo['head_repository'], id=5))):
                with patch.dict(self.runinfo,changes),self.assertRaises(RuntimeError):
                    m['latest']()
            for outcome in ('cancelled','failure',None):
                with patch.dict(self.runinfo,conclusion=outcome):
                    self.assertIsNone(m['latest']())

    def package(self, bad=False, code=WORK, sym=False):
        blobs=[]
        payload=io.BytesIO()
        with zipfile.ZipFile(payload,'w') as archive:
            for name,data in {**FILES,m['WORKFLOW']:code,'deploy/auto.py':b'never copy'}.items():
                archive.writestr('zhuli-mahjong-'+A+'/'+name, data)
                oid=hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data,usedforsecurity=False).hexdigest()
                mode='120000' if sym and name=='server.mjs' else '100644'
                blobs.append(dict(type='blob',mode=mode,path=name,sha=B if bad else oid))
        def api(route):
            if route=='commits/main':
                return {'sha':A,'commit':{'tree':{'sha':B}}}
            self.assertEqual(route,'git/trees/'+B+'?recursive=1')
            return dict(tree=blobs, truncated=False)
        with patch.dict(m,api=api,get=lambda url,size:payload.getvalue()):
            return m['sources'](A)

    def test_manifest_and_workflow(self):
        self.assertEqual(self.package(),FILES)
        for data in [dict(bad=True),dict(code=b'changed'),dict(sym=True)]:
            with self.assertRaises(RuntimeError):
                self.package(**data)
        with patch.dict(m,api=lambda route:dict(sha=B)),self.assertRaises(RuntimeError):
            m['head'](A)

    def test_no_unsafe_host_change(self):
        self.assertEqual(set(m['CONFIGS']),{m['SERVICE'],m['TIMER'],m['OVERRIDE']})
        self.assertNotIn(b'ExecStart',m['CONFIGS'][m['OVERRIDE']])
        self.assertIn(b'ProtectSystem=strict',m['CONFIGS'][m['SERVICE']])
        self.assertIn(b'OnUnitInactiveSec=3min',m['CONFIGS'][m['TIMER']])
        self.assertIn(b'ExecStopPost',m['CONFIGS'][m['SERVICE']])


class Release(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path=p=Path(tmp.name)
        host=p/'host'
        host.mkdir()
        system=p/'system'
        system.mkdir()
        up=host/'updates'
        svc=system/m['SERVICE'].name
        timer=system/m['TIMER'].name
        override=system/'service.d'/'site.conf'
        self.running=None
        self.busy=False
        self.candidate=(A,(1,1))
        self.newfiles=dict(FILES, **{'public/rules.txt':FILES['public/rules.txt']+b'\n'})
        self.calls=[]
        self.broken=False
        configs={key:m['CONFIGS'][m[name]] for key,name in [(override,'OVERRIDE'),(timer,'TIMER'),(svc,'SERVICE')]}
        def unit(*args):
            self.calls.append(args)
            if args[:2]==('show','--property=LoadState'):return 'not-found'
            if args[:2]==('show','--property=Result'):return 'success'
            if args[0]=='restart':
                self.assertEqual(args[1],'zhuli-mahjong.service')
                self.running=m['active']() if override.exists() else None
            return ''
        def probe():
            if not self.running:return None,None
            return self.running,'busy' if self.busy else ('paused' if m['PENDING'].exists() else 'open')
        def local(url):
            if url=='/healthz':return b'zhuli-mahjong ready'
            if url=='/version':return self.running.encode()
            if url=='/practice':return b'/practice.js'
            if url=='/practice.js':return b'practice'
            if self.broken and url=='/style.css':return b'bad'
            return (m['LIVE']/'public'/('index.html' if url=='/' else url[1:])).read_bytes()
        def trusted(path,directory=False):
            self.assertFalse(path.is_symlink())
            self.assertTrue(path.is_dir() if directory else path.is_file())
            self.assertFalse(path.stat().st_mode & 0o022)
        q=patch.dict(m,UP=up,PACKAGES=up/'packages',LIVE=up/'live',STATUS=up/'status.json',
                     SCRIPT=up/'auto.py',OVERRIDE=override,PENDING=up/'pending.json',HOME=host,
                     TIMER=timer,SERVICE=svc,CONFIGS=configs,unit=unit,command=lambda *args:b'',
                     trusted=trusted,probe=probe,local=local,check_base=lambda:None,
                     latest=lambda:self.candidate,head=lambda rev:C,
                     sources=lambda rev:FILES if rev==A else self.newfiles)
        q.start()
        self.addCleanup(q.stop)
        m['enable']()
        m['verify_timer']()
        self.candidate=(B,(2,1))
        self.calls.clear()

    def restarts(self):
        return [c for c in self.calls if c[0]=='restart']

    def assertHealthy(self,sha):
        self.assertEqual(m['active'](),sha)
        self.assertEqual(self.running,sha)
        self.assertFalse(m['PENDING'].exists())
        self.assertEqual(m['probe']()[1],'open')

    def test_repeat_no_restarts(self):
        m['enable']()
        self.busy=True
        with patch.dict(m,latest=lambda:self.fail('should not poll while busy')):
            m['tick']()
        self.busy=False
        self.newfiles=FILES
        m['tick']()
        self.assertHealthy(A)
        self.assertFalse(self.restarts())

    def test_update(self):
        m['tick']()
        m['tick']()
        self.assertHealthy(B)
        self.assertEqual(len(self.restarts()),1)
        self.assertTrue((m['PACKAGES']/A).is_dir())
        self.candidate=(C,(3,1))
        self.newfiles={**FILES,'public/app.js':FILES['public/app.js']+b'\n'}
        m['tick']()
        self.assertHealthy(C)
        self.assertTrue((m['PACKAGES']/B).is_dir())
        self.assertFalse((m['PACKAGES']/A).exists())

    def test_race(self):
        def head(rev):
            self.busy=True
            return C
        with patch.dict(m,head=head):
            m['tick']()
        self.assertFalse(m['PENDING'].exists())
        self.assertFalse(self.restarts())
        self.busy=False
        m['tick']()
        self.assertHealthy(B)

    def test_bad_https_recovers_once(self):
        self.broken=True
        with self.assertRaisesRegex(RuntimeError,'HTTPS'):
            m['tick']()
        m['tick']()
        self.assertHealthy(A)
        self.assertEqual(len(self.restarts()),2)
        self.broken=False
        self.candidate=(B,(2,2))
        m['tick']()
        self.assertHealthy(B)

    def test_interrupted_after_switch(self):
        m['stage'](B,self.newfiles)
        m['record'](m['PENDING'],dict(old=A,new=B,sequence=[2,1]))
        m['select'](B)
        self.running=B
        m['recover']()
        self.assertHealthy(A)
        m['tick']()
        self.assertEqual(len(self.restarts()),1)

    def test_skip_stale_and_corrupt(self):
        self.candidate=(B,(1,1))
        m['tick']()
        self.assertFalse(self.restarts())
        self.assertHealthy(A)
        (m['LIVE']/'public'/'index.html').write_text('manual change')
        self.candidate=(B,(2,1))
        with self.assertRaisesRegex(RuntimeError,'文件被改动'):
            m['tick']()
        self.assertFalse(self.restarts())

    def test_systemd_working_directory(self):
        with socket.socket() as port:
            port.bind(('127.0.0.1',0))
            number=port.getsockname()[1]
        env=dict(os.environ,PORT=str(number),ZHULI_PUBLICATION_MARKER=str(m['PENDING']))
        def get(path,proxy=False):
            headers={'Host':m['DOMAIN']}
            if proxy:headers['X-Real-IP']='192.0.2.1'
            conn=http.client.HTTPConnection('127.0.0.1',number,timeout=3)
            conn.request('GET',path,headers=headers)
            resp=conn.getresponse()
            out=(resp.read(),resp.getheader('X-Zhuli-State'))
            conn.close()
            return out
        with subprocess.Popen(['node','server.mjs','--site'],cwd=m['LIVE'],env=env,stdout=subprocess.PIPE) as proc:
            try:
                for i in range(60):
                    if proc.poll() is not None:self.fail('node exited')
                    try:
                        ready=get('/healthz')
                        break
                    except OSError:time.sleep(.05)
                else:self.fail('not ready')
                self.assertEqual(ready,(b'zhuli-mahjong ready','open'))
                self.assertEqual(get('/version',True),(A.encode(),None))
                self.assertEqual(get('/app.js')[0],FILES['public/app.js'])
                m['PENDING'].touch()
                self.assertEqual(get('/healthz')[1],'paused')
                self.assertIsNone(get('/healthz',True)[1])
                m['PENDING'].unlink()
                self.assertEqual(get('/healthz')[1],'open')
            finally:proc.terminate()

if __name__=='__main__':
    unittest.main()
