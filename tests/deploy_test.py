"""Offline installer tests. Filesystem, service manager, network and certificates are simulated."""
import sys, json, io, zipfile, tarfile, hashlib, unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
base=Path(__file__).resolve().parents[1]
src=(base/'deploy/install.py').read_text(encoding='utf-8')
files={k:(base/k).read_text(encoding='utf-8') for k in ["public/index.html","public/style.css","public/app.js","demo.js","game.mjs","public/rules.txt","server.mjs","deploy/zhuli-mahjong.service","deploy/mahjong.acgncards.com.conf"]}
m={'__name__':'install_module'}
exec(compile(src,'install.py','exec'),m)
class Suite(unittest.TestCase):
 def setUp(self):
  self.store={}
  self.calls=[]
  self.fail=None
  self.dns=True
  self.status=True
  self.busy=False
  self.active=False
  self.site=Path('/etc/nginx/sites-enabled/zz-zhuli-mahjong.conf')
  self.text="http {\n include /etc/nginx/conf.d/*.conf;\n include /etc/nginx/sites-enabled/*;\n}\n# configuration file /etc/nginx/sites-enabled/cards:\nserver { server_name acgncards.com www.acgncards.com; }"
  self.people=[]
  self.dirs={Path('/srv'),self.site.parent,m['UNIT'].parent}
  self.realRuntime=m['get_runtime']
  def use(obj,field,f):
   q=patch.object(obj,field,f);q.start();self.addCleanup(q.stop)
  def fake_rename(src,dest):
   if dest in self.dirs:raise FileExistsError(str(dest))
   for old in list(self.store):
    if src in old.parents:self.store[dest/old.relative_to(src)]=self.store.pop(old)
   for old in list(self.dirs):
    if src in old.parents or src==old:
     self.dirs.remove(old);self.dirs.add(dest/old.relative_to(src))
  self.cert_paths=[m['CERT']/name for name in ('fullchain.pem','privkey.pem')]
  owner=self
  class FakeTemp:
   def __init__(self,**kw):pass
   def __enter__(self):return '/srv/mock'
   def __exit__(self,*e):pass
  class FakeSocket:
   def __enter__(self):return self
   def __exit__(self,*e):pass
   def bind(self,ip):
    if owner.busy:raise OSError()
  use(Path,'mkdir',lambda p,**kw:self.dirs.add(p))
  use(Path,'is_file',lambda p:p in self.store)
  use(Path,'is_symlink',lambda p:False)
  use(Path,'read_bytes',lambda p:self.store[p])
  use(Path,'unlink',lambda p,**kw:self.store.pop(p,None))
  use(m['os'].path,'lexists',lambda p:p in self.store or p in self.dirs)
  use(m['os'],'geteuid',lambda:0)
  use(m['os'],'rename',fake_rename)
  use(m['shutil'],'which',lambda v:'/usr/bin/'+v)
  use(m['shutil'],'disk_usage',lambda v:SimpleNamespace(free=1024**3))
  use(m['tempfile'],'TemporaryDirectory',FakeTemp)
  use(m['socket'],'socket',FakeSocket)
  def certificate(cmd):
   if self.fail=='certbot':return SimpleNamespace(returncode=1)
   for name in self.cert_paths:self.store[name]=b'cert'
   return SimpleNamespace(returncode=0)
  use(m['subprocess'],'run',certificate)
  def put(p,b,mode=0o644,replace=None):
   if replace:self.assertEqual(m['sha'](self.store[p]),replace)
   else:self.assertNotIn(p,self.store)
   self.store[p]=b
  def run(*cmd,**kw):
   self.calls.append(cmd)
   out=b''
   if cmd[:2]==('nginx','-T'):out=self.text.encode()
   if cmd[:2]==('systemctl','show'):out=b'not-found'
   if cmd[:2]==('systemctl','enable'):self.active=True
   if cmd[:2]==('systemctl','disable'):self.active=False
   if str(cmd[0]).endswith('/runtime/node') and cmd[1]=='-v':out=b'v24.24.0'
   if cmd[:2]==('nginx','-t') and self.fail=='vhost' and self.site in self.store and b'443 ssl' in self.store[self.site]:raise RuntimeError('nginx test fail')
   return SimpleNamespace(returncode=0,stdout=out,stderr=b'')
  def local(domain,path='/',body=None,http=False,status=False):
   if status:
    if self.fail=='cards' and self.active:return b'301|new-location'
    return b'200|'
   if http:return self.store[m['ACME']/path.lstrip('/')]
   if path=='/healthz':return b'zhuli-mahjong ready'
   if path=='/api':
    op=body['op']
    if op in ('create','join'):
     self.people.append(dict(name=body['name'],avatar=body['avatar']))
     return json.dumps(dict(code='12345678',token=str(len(self.people)-1),me=len(self.people)-1)).encode()
    i=int(body['token'])
    if op=='profile':
     self.people[i].update(name=body['name'],avatar=body['avatar'])
    if op=='leave':self.people.pop(i)
    return json.dumps(dict(players=self.people,me=i,version=len(self.people))).encode()
   if self.fail=='style' and path=='/style.css':return b'wrong'
   return files['public/'+('index.html' if path=='/' else path[1:])].encode()
  payload=io.BytesIO()
  with zipfile.ZipFile(payload,'w') as z:
   for filename,body in files.items():z.writestr('zhuli-mahjong-'+m['REV']+'/'+filename,body)
  def get(url,size):
   self.assertIn(m['REV'],url)
   return payload.getvalue()
  def trusted(p):
   if p not in self.dirs:raise RuntimeError('untrusted '+str(p))
  # install.py is permanently pinned to the first release. Feed the original
  # verifier matching fixtures even after later updates change the game.
  fixture_hashes={k:m['sha'](v.encode()) for k,v in files.items()}
  q=patch.dict(m,FILES=fixture_hashes,run=run,put=put,download=get,trusted_dir=trusted,local=local,get_runtime=lambda:{'bin/node':b'test','LICENSE':b'LICENSE'},ready=lambda:self.active,ipv4=lambda host:{'192.0.2.1'} if self.dns else set())
  q.start();self.addCleanup(q.stop)
 def checkNone(self):
  self.assertNotIn(self.site,self.store)
  self.assertNotIn(m['UNIT'],self.store)
  self.assertFalse(self.active)
 def test_install_and_repeat_and_rollback(self):
  m['execute']('check')
  self.assertFalse(self.store)
  m['execute']('install')
  self.assertTrue(self.active);self.assertFalse(self.people)
  self.assertIn(b'443 ssl',self.store[self.site])
  self.assertIn(str(m['BIN']).encode(),self.store[m['UNIT']])
  self.assertNotIn(b'/usr/bin/node ',self.store[m['UNIT']])
  prev=list(self.calls)
  m['execute']('install')
  self.assertNotIn(('systemctl','reload','nginx'),self.calls[len(prev):])
  m['execute']('rollback')
  self.checkNone()
  self.assertIn(m['BIN'],self.store)
  self.assertTrue(all(f in self.store for f in self.cert_paths))
  m['execute']('install')
  self.assertTrue(self.active)
 def test_missing_dns(self):
  self.dns=False
  with self.assertRaisesRegex(RuntimeError,'解析|记录生效'):m['execute']('install')
  self.assertFalse(self.store)
 def test_busy(self):
  self.busy=True
  with self.assertRaisesRegex(RuntimeError,'端口'):m['execute']('install')
  self.assertFalse(self.store)
 def test_existing_config(self):
  self.store[self.site]=b'existing'
  with self.assertRaisesRegex(RuntimeError,'同名'):m['execute']('install')
  self.assertEqual(self.store[self.site],b'existing')
 def test_duplicate_site(self):
  self.text+=' server { server_name mahjong.acgncards.com; }'
  with self.assertRaisesRegex(RuntimeError,'同名'):m['execute']('install')
  self.assertFalse(self.store)
 def test_manual_change(self):
  m['execute']('install');self.store[self.site]=b'manual'
  with self.assertRaisesRegex(RuntimeError,'已被修改'):m['execute']('rollback')
  self.assertEqual(self.store[self.site],b'manual');self.assertTrue(self.active)
 def test_reject_corrupt_app(self):
  with patch.dict(m['FILES'],{'public/style.css':'0'*64}):
   with self.assertRaisesRegex(RuntimeError,'摘要'):m['execute']('install')
  self.checkNone()
 def test_runtime(self):
  data=io.BytesIO()
  with tarfile.open(fileobj=data,mode='w:xz') as t:
   for path,b in [('bin/node',b'node'),('LICENSE',b'license')]:
    item=tarfile.TarInfo(m['NODE']+'/'+path);item.size=len(b);t.addfile(item,io.BytesIO(b))
  with patch.dict(m,download=lambda url,limit:data.getvalue()):
   with self.assertRaisesRegex(RuntimeError,'校验失败'):self.realRuntime()
   with patch.dict(m,NODE_HASH=m['sha'](data.getvalue())):
    self.assertEqual(self.realRuntime()['bin/node'],b'node')
 def test_rollback_cert_failure(self):
  self.fail='certbot'
  with self.assertRaisesRegex(RuntimeError,'证书'):m['execute']('install')
  self.checkNone()
 def test_rollback_nginx_reject(self):
  self.fail='vhost'
  with self.assertRaisesRegex(RuntimeError,'nginx test fail'):m['execute']('install')
  self.checkNone()
 def test_rollback_website_changed(self):
  self.fail='cards'
  with self.assertRaisesRegex(RuntimeError,'主站检查结果变化'):m['execute']('install')
  self.checkNone()
 def test_rollback_mismatch(self):
  self.fail='style'
  with self.assertRaisesRegex(RuntimeError,'站点文件不匹配'):m['execute']('install')
  self.checkNone()

if __name__=='__main__':
 unittest.main(verbosity=2)