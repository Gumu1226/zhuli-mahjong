#!/usr/bin/env python3
"""First installation of the isolated mahjong host on Ubuntu x86_64."""
import argparse
import fcntl
import hashlib
import io
import json
import os
import platform
import re
import secrets
import shutil
import socket
import stat
import subprocess
import sys
import tarfile
import tempfile
import time
import zipfile
from pathlib import Path

DOMAIN = 'mahjong.acgncards.com'
ROOT = 'acgncards.com'
REPO = 'Gumu1226/zhuli-mahjong'
REV = 'bd1a9f1f1274a12fe5fbb818f7e2d3f2b9c5a272'
NODE = 'node-v24.24.0-linux-x64'
NODE_HASH = 'e18f625c59096773a08eabc889e41a9b44a265478ca3ad36441b66f8216dde17'
FILES = {
    "public/index.html": "136ce199ff0a2aed005510c1777e4c42c28deaa0547796fb22cd5476e705d615",
    "public/style.css": "245c49d4262fb5a154d4b68593efedcd544bf674e01df8c778614ca5e7aecaef",
    "public/app.js": "f8e7222850c4237559b8580f63cda1ec8e0aa9914a70c2783cdb60a39182c12f",
    "demo.js": "e5188cb8b2ffc5508c08422f59677d99f59bf8069994c269e7f4bcb68e4aace2",
    "game.mjs": "5383d12d6bd1711520945fc6073d7853a32505eea4305178ae70a4d0b4e3b94a",
    "public/rules.txt": "a7962cb4ae0b33729db2c1694364b297e31f6ff3cb4e07360806c3dedeb7d037",
    "server.mjs": "a3c004ebe7ee85fcced4aa79fc9606542d40d6b00a6713fd2fe97dd2245f6ea7",
    "deploy/zhuli-mahjong.service": "6fcd9bbce88c722eb9c90d9ad02e252fc74602feba82e79e91f80271d31b6b4c",
    "deploy/mahjong.acgncards.com.conf": "763a35680afc174324c48984696212690fd99c98fa0b0c7531f097985367a31e"
}
HOME = Path('/srv/zhuli-mahjong')
ACTIVE = HOME / 'current'
ACME = HOME / 'acme'
BIN = HOME / 'runtime' / 'node'
NAME = 'zhuli-mahjong.service'
UNIT = Path('/etc/systemd/system') / NAME
META = HOME / 'installation.json'
CERT = Path('/etc/letsencrypt/live') / DOMAIN
SITES = (Path('/etc/nginx/sites-enabled'), Path('/etc/nginx/conf.d'))
SITEFILE = 'zz-zhuli-mahjong.conf'
CONF = 'deploy/mahjong.acgncards.com.conf'
SERVICE = 'deploy/zhuli-mahjong.service'

def require(ok, msg):
    if not ok:
        raise RuntimeError(msg)

def sha(data):
    return hashlib.sha256(data).hexdigest()

def run(*args, data=None, soft=False, timeout=75):
    result = subprocess.run(args, input=data, stdout=subprocess.PIPE,
                            stderr=subprocess.PIPE, timeout=timeout)
    if result.returncode and not soft:
        # Do not print nginx -T output, request bodies or account details.
        detail = result.stderr.decode(errors='replace').strip().splitlines()
        raise RuntimeError(str(args[0])+' 执行失败 '+(detail[-1][:220] if detail else str(result.returncode)))
    return result

def call(*args, **options):
    return run(*args, **options).stdout

def exact(path, digest):
    return not path.is_symlink() and path.is_file() and sha(path.read_bytes()) == digest

def trusted_dir(p):
    info = p.lstat()
    require(stat.S_ISDIR(info.st_mode) and info.st_uid == 0 and
            not info.st_mode & 0o022, '目录权限或类型不符合预期 '+str(p))

def mkdir(p):
    p.mkdir(mode=0o755, exist_ok=True)
    trusted_dir(p)

def put(p, data, mode=0o644, replace=None):
    # Never overwrite an unrecognized file or follow a destination symlink.
    fd, temp = tempfile.mkstemp(dir=str(p.parent), prefix='.zhuli-')
    try:
        with os.fdopen(fd, 'wb') as out:
            out.write(data)
            out.flush()
            os.fchmod(out.fileno(), mode)
            os.fsync(out.fileno())
        if replace is None:
            os.link(temp, p)
        else:
            require(exact(p, replace), '文件已变化，请核查 '+str(p))
            os.replace(temp, p)
    finally:
        Path(temp).unlink(missing_ok=True)

def download(url, limit):
    body = call('curl','-q','--fail','--silent','--show-error','--location',
                '--proto','=https','--proto-redir','=https','--connect-timeout','12',
                '--max-time','150','--retry','2','--max-filesize',str(limit),url,timeout=485)
    require(0 < len(body) <= limit, '下载大小异常')
    return body

def get_source():
    payload = download('https://codeload.github.com/'+REPO+'/zip/'+REV, 2097152)
    with zipfile.ZipFile(io.BytesIO(payload)) as archive:
        package = {}
        for name, digest in FILES.items():
            member = archive.getinfo('zhuli-mahjong-'+REV+'/'+name)
            require(0 < member.file_size < 500000, '文件大小异常 '+name)
            content = archive.read(member)
            require(sha(content)==digest,'文件摘要不一致 '+name)
            package[name] = content
    return package

def get_runtime():
    archive = download('https://nodejs.org/download/release/v24.24.0/'+NODE+'.tar.xz', 64000000)
    require(sha(archive)==NODE_HASH, 'Node.js 官方发布包校验失败')
    with tarfile.open(fileobj=io.BytesIO(archive), mode='r:xz') as z:
        found = {}
        for path in ('bin/node','LICENSE'):
            member = z.getmember(NODE+'/'+path)
            require(member.isfile() and 0<member.size<210000000,'Node 文件异常')
            found[path] = z.extractfile(member).read()
    return found

def local(host, path='/', body=None, http=False, status=False):
    port = '80' if http else '443'
    url = ('http://' if http else 'https://') + host + path
    args = ['curl','-q','-sS','--noproxy','*','--max-time','10','--resolve',
            host+':'+port+':127.0.0.1']
    if status:
        args += ['-I','-o','/dev/null','-w','%{http_code}|%{redirect_url}']
    else:
        args.append('-f')
    if body is not None:
        args += ['-H','Origin: https://'+DOMAIN,'-H','Content-Type: application/json','--data-binary','@-']
    return call(*args,url,data=json.dumps(body).encode() if body is not None else None)

def card_status():
    result = [local(domain,status=True) for domain in (ROOT, 'www.'+ROOT)]
    require(all(s[:3] in (b'200',b'301',b'302',b'307',b'308') for s in result),
            '现有主站或 www 未通过本机 HTTPS 检查，暂停安装')
    return result

def ipv4(host):
    try:
        return {row[4][0] for row in socket.getaddrinfo(host,80,socket.AF_INET,socket.SOCK_STREAM)}
    except socket.gaierror:
        return set()

def check_dns():
    values = ipv4(DOMAIN)
    require(len(values)==1 and values==ipv4(ROOT),
            '请等 '+DOMAIN+' 的 A 记录生效，须与现有官网解析到同一香港服务器。稍后重跑即可。')

def find_config(text):
    clean = re.sub(r'(?m)#.*$','',text)
    names = re.findall(r'\bserver_name\s+([^;{}]+);',clean)
    require(any(ROOT in v.split() for v in names),'未找到卡牌主站配置，请确认是目标服务器')
    require(not any(DOMAIN in v.split() for v in names),'已存在同名虚拟主机，不覆盖')
    includes = re.findall(r'(?m)^\s*include\s+["\x27]?(/etc/nginx/(?:conf\.d/\*\.conf|sites-enabled/\*(?:\.conf)?))["\x27]?\s*;',clean)
    require(includes,'未识别现有 nginx 站点目录')
    return Path(includes[-1]).parent / SITEFILE

def reload_proxy():
    result = run('nginx','-t')
    require(b'conflicting server name "mahjong.acgncards.com"' not in result.stderr,
            '麻将子域名已在使用')
    call('systemctl','reload','nginx')

def retry(fn, timeout=14):
    end = time.monotonic()+timeout
    while True:
        try:
            if fn():
                return
        except (RuntimeError, OSError):
            pass
        if time.monotonic() >= end:
            raise RuntimeError('服务未就绪，请检查 nginx 和 zhuli-mahjong 的状态')
        time.sleep(.45)

def ready():
    return call('curl','-q','--noproxy','*','-fsS','--max-time','3','-H',
                'Host: '+DOMAIN,'http://127.0.0.1:18795/healthz') == b'zhuli-mahjong ready'

def smoke():
    require(local(DOMAIN,'/healthz')==b'zhuli-mahjong ready','HTTPS 健康检查未通过')
    for name in ('index.html','app.js','style.css','rules.txt'):
        body=local(DOMAIN,'/' if name=='index.html' else '/'+name)
        require(sha(body)==FILES['public/'+name],'站点文件不匹配 '+name)
    seats=[]
    def api(**payload):
        return json.loads(local(DOMAIN,'/api',payload))
    try:
        for i in range(4):
            result=api(op='join' if i else 'create', code=seats[0]['code'] if i else None,
                       name='check'+str(i), avatar=i)
            seats.append(dict(code=result['code'],token=result['token']))
            require(result['me']==i,'入座验证失败')
        api(op='profile',**seats[0],profileVersion=0,name='sample',avatar=2)
        for i,seat in enumerate(seats):
            q=api(op='state',**seat)
            require(q['me']==i and len(q['players'])==4 and q['players'][0]['name']=='sample'
                    and q['players'][0]['avatar']==2 and 'wall' not in q and
                    all('hand' not in p and 'token' not in p for p in q['players']),'好友房验证失败')
    finally:
        for seat in reversed(seats):
            try:
                result=api(op='state',**seat)
                api(op='leave',version=result['version'],**seat)
            except Exception:
                print('验收用空房未全部清理，闲置后会自动过期。')


def load_state():
    if not os.path.lexists(HOME):
        return None
    trusted_dir(HOME)
    require(not META.is_symlink() and META.is_file(),'已有同名项目目录，未覆盖')
    meta = json.loads(META.read_bytes())
    require(meta.get('project')==DOMAIN and meta.get('revision')==REV and
            Path(meta['site']) in [d / SITEFILE for d in SITES],'安装标记不匹配')
    trusted_dir(Path(meta['site']).parent)
    return meta

def prepare(site):
    with tempfile.TemporaryDirectory(dir='/srv',prefix='.zhuli-stage-') as tmp:
        staged=Path(tmp)/'site'
        staged.mkdir(mode=0o755)
        for folder in ('current','current/public','runtime','acme','acme/.well-known',
                       'acme/.well-known/acme-challenge','templates'):
            (staged/folder).mkdir(mode=0o755)
        print('下载并校验 9 个指定文件，版本 '+REV[:10],flush=True)
        package=get_source()
        for name,content in package.items():
            target = staged/'templates'/Path(name).name if name.startswith('deploy/') else staged/'current'/name
            put(target,content)
        print('下载 Node.js 24.24.0 官方 Linux x64 运行时，仅放入麻将目录。',flush=True)
        binary=get_runtime()
        put(staged/'runtime/node',binary['bin/node'],0o755)
        put(staged/'runtime/LICENSE',binary['LICENSE'])
        require(call(str(staged/'runtime/node'),'-v').strip()==b'v24.24.0','Node.js 版本未通过校验')
        for js in ('server.mjs','game.mjs','demo.js','public/app.js'):
            call(str(staged/'runtime/node'),'--check',str(staged/'current'/js))
        meta=dict(project=DOMAIN,revision=REV,site=str(site),node=sha(binary['bin/node']))
        put(staged/META.name,json.dumps(meta).encode(),0o600)
        require(not os.path.lexists(HOME),'发现同名目录，已停止')
        os.rename(staged,HOME)
        return meta

def material(meta):
    for d in (ACTIVE,ACTIVE/'public',BIN.parent,HOME/'templates',ACME,
              ACME/'.well-known',ACME/'.well-known/acme-challenge'):
        trusted_dir(d)
    require(exact(BIN,meta['node']),'Node.js 文件与安装记录不符')
    for name,digest in FILES.items():
        target=HOME/'templates'/Path(name).name if name.startswith('deploy/') else ACTIVE/name
        require(exact(target,digest),'本地文件已变化，保留原样 '+name)
    unit=(HOME/'templates'/NAME).read_bytes().replace(b'/usr/bin/node',str(BIN).encode())
    conf=(HOME/'templates'/Path(CONF).name).read_bytes()
    first,sep,_=conf.partition(b'\nserver {\n    listen 443 ssl;')
    require(sep and b'listen 80;' in first and b'proxy_pass' not in first,'站点模板不完整')
    return unit,first,conf

def rollback(meta):
    site=Path(meta['site'])
    unit,first,conf=material(meta)
    has_site,has_unit=os.path.lexists(site),os.path.lexists(UNIT)
    require(not has_site or exact(site,sha(first)) or exact(site,sha(conf)),
            '站点文件已被修改，回退暂停')
    require(not has_unit or exact(UNIT,sha(unit)),'服务文件已被修改，回退暂停')
    if has_site:
        old=site.read_bytes()
        site.unlink()
        try:
            reload_proxy()
        except BaseException:
            put(site,old)
            raise
    if has_unit:
        call('systemctl','disable','--now',NAME)
        UNIT.unlink()
        call('systemctl','daemon-reload')
    print('麻将站点和服务已撤下。保留麻将目录、证书和 DNS。')

def issue_certificate():
    name='zhuli-'+secrets.token_hex(12)
    target=ACME/'.well-known/acme-challenge'/name
    put(target,name.encode())
    try:
        retry(lambda: local(DOMAIN,'/.well-known/acme-challenge/'+name,http=True)==name.encode())
    finally:
        target.unlink(missing_ok=True)
    print('通过 Certbot webroot 申请或复用独立证书，按终端提示操作。',flush=True)
    cmd=['/usr/bin/certbot','certonly','--webroot','-w',str(ACME),'-d',DOMAIN,
         '--cert-name',DOMAIN,'--keep-until-expiring','--deploy-hook',
         '/usr/sbin/nginx -t && /usr/bin/systemctl reload nginx']
    require(subprocess.run(cmd).returncode==0,'证书签发失败，请核对域名和 80 端口')
    require(all((CERT/f).is_file() for f in ('fullchain.pem','privkey.pem')),'未找到完整证书')

def activate(meta,before):
    site=Path(meta['site'])
    unit,first,conf=material(meta)
    require(not os.path.lexists(site) and not os.path.lexists(UNIT),'发现已有配置，未覆盖')
    put(UNIT,unit)
    try:
        call('systemd-analyze','verify','--man=no',str(UNIT))
        call('systemctl','daemon-reload')
        call('systemctl','enable','--now',NAME)
        retry(ready)
        print('本机服务检查通过，配置独立子域名。',flush=True)
        put(site,first)
        reload_proxy()
        issue_certificate()
        put(site,conf,replace=sha(first))
        reload_proxy()
        retry(lambda:local(DOMAIN,'/healthz')==b'zhuli-mahjong ready')
        smoke()
        require(card_status()==before,'主站检查结果变化')
    except BaseException:
        print('启用未完成，正在回退本次专属配置。',flush=True)
        rollback(meta)
        raise

def finish():
    print('本机 HTTPS、文件、四人入座、昵称和头像同步检查通过。')
    print('请从外部网络打开 https://'+DOMAIN+'/')
    if run('systemctl','is-active','--quiet','certbot.timer',soft=True).returncode:
        print('提示：未检测到运行中的 certbot.timer，请核实证书是否由其他任务自动续期。')

def execute(mode):
    require(platform.machine()=='x86_64' and sys.platform=='linux','仅用于 Ubuntu Linux x86_64')
    require(os.geteuid()==0,'请用 sudo 执行')
    for tool in ('curl','nginx','systemctl','systemd-analyze','certbot'):
        require(shutil.which(tool),'缺少命令 '+tool)
    for d in (Path('/srv'), UNIT.parent):
        trusted_dir(d)
    call('systemctl','is-active','--quiet','nginx')
    meta=load_state()
    if mode=='rollback':
        require(meta,'没有此安装器的记录')
        return rollback(meta)
    check_dns()
    before=card_status()
    call('nginx','-t')
    if meta:
        site=Path(meta['site'])
        unit,first,conf=material(meta)
        if exact(UNIT,sha(unit)) and exact(site,sha(conf)):
            require(ready(),'已有安装未就绪，未重启')
            if mode!='check':
                smoke()
            else:
                print('已安装，本机麻将服务正常。')
                return
            return finish()
        require(not os.path.lexists(UNIT) and not os.path.lexists(site),
                '检测到中断的安装或手工更改，请先核对，必要时运行 --rollback')
    dump=call('nginx','-T').decode(errors='replace')
    site=find_config(dump)
    trusted_dir(site.parent)
    require(not os.path.lexists(site) and not os.path.lexists(UNIT),'同名配置已存在，未覆盖')
    require(not meta or Path(meta['site'])==site,'Nginx 站点目录已变化')
    require(not os.path.lexists(CERT) or meta,'已有独立证书，需确认现有续签设置')
    require(run('systemctl','show','--property=LoadState','--value',NAME,soft=True).stdout.strip()==b'not-found',
            '已有同名 systemd 单元')
    with socket.socket() as sock:
        try:
            sock.bind(('127.0.0.1',18795))
        except OSError:
            raise RuntimeError('本机 18795 端口被占用，未更改')
    require(meta or shutil.disk_usage('/srv').free>400*1024**2,'/srv 可用空间不足 400 MiB')
    print('域名、卡牌主站、Nginx 和端口检查通过。',flush=True)
    if mode=='check':
        return
    if not meta:
        meta=prepare(site)
    activate(meta,before)
    finish()

def main():
    parser=argparse.ArgumentParser(description='竹里川麻独立网站首次安装')
    modes=parser.add_mutually_exclusive_group(required=True)
    for mode in ('check','install','rollback'):
        modes.add_argument('--'+mode,action='store_const',dest='mode',const=mode)
    opt=parser.parse_args()
    os.environ.clear()
    os.environ.update(PATH='/usr/sbin:/usr/bin:/sbin:/bin',HOME='/root',LANG='C.UTF-8')
    os.umask(0o022)
    os.chdir('/')
    if opt.mode=='check':
        execute(opt.mode)
        return
    lock=os.open('/run/zhuli-mahjong-install.lock',os.O_RDWR|os.O_CREAT|os.O_NOFOLLOW,0o600)
    try:
        fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        execute(opt.mode)
    finally:
        os.close(lock)

if __name__=='__main__':
    try:
        main()
    except (RuntimeError,ValueError,KeyError,OSError,subprocess.SubprocessError,zipfile.BadZipFile,tarfile.TarError) as error:
        print('未完成：',str(error),file=sys.stderr)
        sys.exit(1)
