#!/usr/bin/env python3
"""One-time opt-in for the existing Zhuli host. Never execute repository scripts as root."""
import argparse
import fcntl
import hashlib
import http.client
import io
import json
import os
import re
import shutil
import stat
import subprocess
import sys
import tempfile
import time
import zipfile
from pathlib import Path

DOMAIN = 'mahjong.acgncards.com'
REPO = 'Gumu1226/zhuli-mahjong'
REPO_ID, OWNER_ID, WORKFLOW_ID = 1505589822, 207898668, 462477256
WORKFLOW = '.github/workflows/mahjong-check.yml'
WORKFLOW_HASH = '245565f572ac0ee0c9b945d578d1c2765a1d94c6bab39858c8d47a5317764379'
BASE = 'bd1a9f1f1274a12fe5fbb818f7e2d3f2b9c5a272'
BASE_UNIT_HASH = '257962c1b2625b47db75278248b17ef2b7ce9bc4bf963a20e8f8745a69a036b5'
BASE_SITE_HASH = '763a35680afc174324c48984696212690fd99c98fa0b0c7531f097985367a31e'
FILES = ('server.mjs', 'game.mjs', 'demo.js', 'public/app.js', 'public/style.css',
         'public/index.html', 'public/rules.txt')
HOME = Path('/srv/zhuli-mahjong')
UP = HOME / 'updates'
PACKAGES = UP / 'packages'
LIVE = UP / 'live'
PENDING = UP / 'pending.json'
STATUS = UP / 'status.json'
SCRIPT = UP / 'auto.py'
DAEMON = 'zhuli-mahjong.service'
UPDATE = 'zhuli-mahjong-update'
SYSTEM = Path('/etc/systemd/system')
OVERRIDE = SYSTEM / (DAEMON + '.d') / '20-publication.conf'
SERVICE = SYSTEM / (UPDATE + '.service')
TIMER = SYSTEM / (UPDATE + '.timer')
CONFIGS = {
    OVERRIDE: b"""[Service]
WorkingDirectory=/srv/zhuli-mahjong/updates/live
Environment=ZHULI_PUBLICATION_MARKER=/srv/zhuli-mahjong/updates/pending.json
""",
    SERVICE: b"""[Unit]
Description=Verify a Zhuli main push and update an empty table
After=network-online.target

[Service]
Type=oneshot
ExecStart=/usr/bin/python3 -I -B /srv/zhuli-mahjong/updates/auto.py --tick
ExecStopPost=/usr/bin/python3 -I -B /srv/zhuli-mahjong/updates/auto.py --recover
TimeoutStartSec=210
TimeoutStopSec=60
ProtectHome=true
ProtectSystem=strict
ReadWritePaths=/srv/zhuli-mahjong/updates
PrivateTmp=true
PrivateDevices=true
NoNewPrivileges=true
ProtectKernelTunables=true
ProtectKernelModules=true
ProtectControlGroups=true
RestrictSUIDSGID=true
RestrictAddressFamilies=AF_UNIX AF_INET AF_INET6 AF_NETLINK
MemoryMax=192M
TasksMax=24
UMask=0022
""",
    TIMER: b"""[Unit]
Description=Check the tested Zhuli release every three minutes

[Timer]
OnActiveSec=3min
OnUnitInactiveSec=3min
AccuracySec=10s

[Install]
WantedBy=timers.target
"""
}


def check(ok, msg):
    if not ok:
        raise RuntimeError(msg)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def revision(sha):
    check(isinstance(sha, str) and re.fullmatch('[a-f0-9]{40}', sha), '提交版本无效')
    return sha


def trusted(path, directory=False):
    info = path.lstat()
    good = stat.S_ISDIR if directory else stat.S_ISREG
    check(good(info.st_mode) and info.st_uid == 0 and not info.st_mode & 0o022,
          '文件归属、类型或权限异常 ' + str(path))


def fsync_dir(path):
    fd = os.open(path, os.O_DIRECTORY | os.O_RDONLY)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


def put(path, data, mode=0o644, exclusive=False):
    fd, tmp = tempfile.mkstemp(prefix='.new-', dir=path.parent)
    try:
        with os.fdopen(fd, 'wb') as stream:
            stream.write(data)
            stream.flush()
            os.fchmod(fd, mode)
            os.fsync(fd)
        if exclusive:
            os.link(tmp, path)
        else:
            os.replace(tmp, path)
        fsync_dir(path.parent)
    finally:
        Path(tmp).unlink(missing_ok=True)


def record(path, data):
    put(path, (json.dumps(data, sort_keys=True)+'\n').encode(), 0o600)


def command(*args, timeout=40):
    p = subprocess.run(args, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                       stdin=subprocess.DEVNULL, timeout=timeout)
    detail = p.stderr.decode(errors='replace').strip().splitlines()
    check(p.returncode == 0, args[0]+' 失败 '+(detail[-1][:180] if detail else str(p.returncode)))
    return p.stdout


def unit(*args):
    if args[:3] == ('show', '--property=LoadState', '--value'):
        p = subprocess.run(['systemctl', *args], stdout=subprocess.PIPE,
                           stderr=subprocess.PIPE, timeout=12)
        return p.stdout.decode().strip()
    return command('systemctl', *args).decode().strip()


def get(url, size=2_000_000):
    # Only hardcoded HTTPS hosts. Never follow a repository move or other redirect.
    body = command('curl', '-q', '-fsS', '--noproxy', '*', '--proto', '=https',
                   '--max-filesize', str(size), '--connect-timeout', '7', '--max-time', '20',
                   '--user-agent', 'Zhuli-update/1', '-w', '%{http_code}', url, timeout=24)
    check(body[-3:] == b'200' and 3 < len(body) <= size+3, '下载状态或大小异常')
    return body[:-3]


def api(suffix):
    return json.loads(get('https://api.github.com/repos/'+REPO+'/'+suffix))


def latest():
    result = api(f'actions/workflows/{WORKFLOW_ID}/runs?branch=main&event=push&per_page=1')
    runs = result['workflow_runs']
    if not runs:
        return None
    run = runs[0]
    check(run['workflow_id'] == WORKFLOW_ID and run['path'] in (WORKFLOW, WORKFLOW+'@main', WORKFLOW+'@refs/heads/main')
          and run['event'] == 'push' and run['head_branch'] == 'main', '工作流或分支不匹配')
    for key in ('repository', 'head_repository'):
        repo = run[key]
        check(repo['id'] == REPO_ID and repo['full_name'] == REPO
              and repo['owner']['id'] == OWNER_ID and not repo['private'], '来源仓库不匹配')
    if run['status'] != 'completed' or run['conclusion'] != 'success':
        return None
    number = (run['run_number'], run['run_attempt'])
    check(all(type(n) is int and n > 0 for n in number), '工作流序号无效')
    return revision(run['head_sha']), number


def head(sha):
    obj = api('commits/main')
    check(obj['sha'] == sha, 'main 已变化或最新检查还未完成，暂不切换')
    return revision(obj['commit']['tree']['sha'])


def sources(sha):
    tree = api('git/trees/'+head(sha)+'?recursive=1')
    check(not tree['truncated'], '无法完整核对版本目录')
    names = (*FILES, WORKFLOW)
    blobs = {v['path']: revision(v['sha']) for v in tree['tree']
             if v['path'] in names and v['type'] == 'blob' and v['mode'] in ('100644', '100755')}
    check(set(blobs) == set(names), '缺少运行文件或包含链接')
    data = get('https://codeload.github.com/'+REPO+'/zip/'+sha, 12_000_000)
    prefix = 'zhuli-mahjong-'+sha+'/'
    package = {}
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        for name in names:
            info = archive.getinfo(prefix+name)
            check(0 < info.file_size <= 2_000_000, '文件大小异常 '+name)
            content = archive.read(info)
            # Match the blob IDs reported by the Git tree for this exact commit.
            git = b'blob '+str(len(content)).encode()+b'\0'+content
            check(hashlib.sha1(git, usedforsecurity=False).hexdigest() == blobs[name],
                  'Git 文件不一致 '+name)
            package[name] = content
    check(digest(package.pop(WORKFLOW)) == WORKFLOW_HASH, '自动测试定义有变动，请先人工核对')
    return package


def hashes(files):
    return {k: digest(v) for k, v in files.items()}


def manifest(sha):
    root = PACKAGES / revision(sha)
    trusted(root, True)
    trusted(root/'public', True)
    trusted(root/'hashes.json')
    ids = json.loads((root/'hashes.json').read_bytes())
    check(set(ids) == set(FILES), '运行文件列表不符')
    for name in FILES:
        trusted(root/name)
        check(digest((root/name).read_bytes()) == ids[name], '本机文件被改动 '+name)
    return ids


def stage(sha, files):
    dest = PACKAGES / revision(sha)
    if not os.path.lexists(dest):
        check(shutil.disk_usage(PACKAGES).free > 80 * 1024**2, '磁盘空间不足')
        with tempfile.TemporaryDirectory(dir=PACKAGES) as tmp:
            path = Path(tmp) / 'ready'
            path.mkdir(mode=0o755)
            (path/'public').mkdir(mode=0o755)
            for name in FILES:
                put(path/name, files[name])
            record(path/'hashes.json', hashes(files))
            os.rename(path, dest)
            fsync_dir(PACKAGES)
    check(manifest(sha) == hashes(files), '缓存与 GitHub 的文件不符')


def active():
    path = Path(os.readlink(LIVE))
    check(path.parent == PACKAGES, '当前版本链接异常')
    return revision(path.name)


def select(sha):
    manifest(sha)
    tmp = UP / 'next'
    if tmp.is_symlink():
        tmp.unlink()
    tmp.symlink_to(PACKAGES/sha)
    os.replace(tmp, LIVE)
    fsync_dir(UP)


def probe():
    conn = http.client.HTTPConnection('127.0.0.1', 18795, timeout=3)
    try:
        conn.request('GET', '/healthz', headers={'Host': DOMAIN})
        r = conn.getresponse()
        check(r.status == 200 and r.read(100) == b'zhuli-mahjong ready', '本机服务异常')
        return r.getheader('X-Zhuli-Revision'), r.getheader('X-Zhuli-State')
    finally:
        conn.close()


def local(path):
    return command('curl', '-q', '-fsS', '--noproxy', '*', '--max-time', '4',
                   '--max-filesize', '3000000', '--resolve', DOMAIN+':443:127.0.0.1',
                   'https://'+DOMAIN+path, timeout=6)


def wait_app(sha, state, seconds=15):
    end = time.monotonic() + seconds
    while True:
        try:
            if probe() == (sha, state):
                return
        except (RuntimeError, OSError, http.client.HTTPException):
            pass
        check(time.monotonic() < end, '服务版本或空桌状态不符合预期')
        time.sleep(0.35)


def validate(sha):
    wait_app(sha, 'paused')
    check(local('/healthz') == b'zhuli-mahjong ready', 'HTTPS 健康检查失败')
    check(local('/version') == sha.encode(), 'HTTPS 版本错误')
    ids = manifest(sha)
    for name in FILES:
        if name.startswith('public/'):
            path = '/' if name == 'public/index.html' else name[6:]
            check(digest(local(path)) == ids[name], 'HTTPS 文件不符 '+name)
    check(b'/practice.js' in local('/practice') and local('/practice.js'), '演示入口异常')
    check(probe() == (sha, 'paused'), '服务没有保持空桌状态')


def note(sha, number, result, previous=None):
    record(STATUS, dict(sha=sha, sequence=number, result=result, previous=previous,
                        time=int(time.time())))


def unfreeze():
    PENDING.unlink(missing_ok=True)
    fsync_dir(UP)


def recover():
    if not PENDING.exists():
        return
    trusted(PENDING)
    journal = json.loads(PENDING.read_bytes())
    old, new = journal['old'], revision(journal['new'])
    if not old:
        # No SSH keys, proxy settings, TLS files or distribution units are replaced.
        if os.path.lexists(OVERRIDE):
            check(OVERRIDE.read_bytes() == CONFIGS[OVERRIDE], '人工修改过服务配置，停止回退')
            OVERRIDE.unlink()
        unit('daemon-reload')
        try:
            original = probe() == (None, None)
        except (RuntimeError, OSError, http.client.HTTPException):
            original = False
        if not original:
            unit('restart', DAEMON)
        wait_app(None, None)
        check(local('/healthz') == b'zhuli-mahjong ready', '原服务尚未恢复')
    else:
        revision(old)
        live = active()
        check(live in (new, old), '当前版本与安装记录不匹配')
        if live == new:
            select(old)
        try:
            running = probe()[0]
        except (RuntimeError, OSError, http.client.HTTPException):
            running = None
        if running != old:
            unit('restart', DAEMON)
            wait_app(old, 'paused')
        check(probe()[0] == old, '旧版尚未恢复')
    note(new, journal['sequence'], 'rolled-back', old)
    unfreeze()
    print('已保留或恢复旧版，未采用 '+new[:12], flush=True)


def switch(sha, number, old):
    # There is no unauthenticated maintenance endpoint. The file is root-owned.
    record(PENDING, dict(old=old, new=sha, sequence=number))
    try:
        if old:
            version, state = probe()
            check(version == old, '切换前版本变化')
            if state == 'busy':
                unfreeze()
                print('有人刚入座，保留这一局。')
                return False
            check(state == 'paused', '未能暂停建房')
        select(sha)
        if not old:
            put(OVERRIDE, CONFIGS[OVERRIDE], exclusive=True)
            unit('daemon-reload')
        unit('restart', DAEMON)
        validate(sha)
        note(sha, number, 'deployed', old)
        unfreeze()
    except BaseException:
        recover()
        raise
    print('已切换 '+sha[:12]+'，HTTPS、版本及游戏文件检查通过。', flush=True)
    return True


def prune(current, previous):
    # Only complete obsolete release directories created by this manager.
    for root in PACKAGES.iterdir():
        if root.name in (current, previous) or not re.fullmatch('[a-f0-9]{40}', root.name):
            continue
        manifest(root.name)
        expected = set(FILES) | {'public', 'hashes.json'}
        check({p.relative_to(root).as_posix() for p in root.rglob('*')} == expected,
              '存在未知文件，保留旧版目录')
        for name in (*FILES, 'hashes.json'):
            (root/name).unlink()
        (root/'public').rmdir()
        root.rmdir()


def tick():
    recover()
    current = active()
    check(OVERRIDE.read_bytes() == CONFIGS[OVERRIDE], '服务配置已被修改')
    version, state = probe()
    check(version == current and state in ('busy', 'open'), '当前运行版本或状态异常')
    if state == 'busy':
        print('房间仍有效，暂缓更新。')
        return
    status = json.loads(STATUS.read_bytes())
    candidate = latest()
    if not candidate:
        print('等待 main 的检查全部通过。')
        return
    sha, number = candidate
    if number <= tuple(status['sequence']):
        print('无待更新版本，当前为 '+current[:12]+'。')
        return
    ids = manifest(current)
    if sha == current or hashes(files := sources(sha)) == ids:
        note(sha, number, 'unchanged', status.get('previous'))
        print('运行文件无变化，保持当前进程。')
        return
    stage(sha, files)
    head(sha)
    if switch(sha, number, current):
        prune(sha, current)


ORIGINAL_HASHES = {
    "public/index.html": "136ce199ff0a2aed005510c1777e4c42c28deaa0547796fb22cd5476e705d615",
    "public/style.css": "245c49d4262fb5a154d4b68593efedcd544bf674e01df8c778614ca5e7aecaef",
    "public/app.js": "f8e7222850c4237559b8580f63cda1ec8e0aa9914a70c2783cdb60a39182c12f",
    "demo.js": "e5188cb8b2ffc5508c08422f59677d99f59bf8069994c269e7f4bcb68e4aace2",
    "game.mjs": "5383d12d6bd1711520945fc6073d7853a32505eea4305178ae70a4d0b4e3b94a",
    "public/rules.txt": "a7962cb4ae0b33729db2c1694364b297e31f6ff3cb4e07360806c3dedeb7d037",
    "server.mjs": "a3c004ebe7ee85fcced4aa79fc9606542d40d6b00a6713fd2fe97dd2245f6ea7"
}


def check_base():
    for p in (Path('/srv'), HOME, HOME/'runtime', HOME/'current', HOME/'current/public', SYSTEM):
        trusted(p, True)
    meta = HOME/'installation.json'
    trusted(meta)
    meta = json.loads(meta.read_bytes())
    check(meta.get('project') == DOMAIN and meta.get('revision') == BASE, '需要本项目原始安装')
    site = Path(meta['site'])
    check(site in [Path('/etc/nginx')/folder/'zz-zhuli-mahjong.conf'
                   for folder in ('conf.d', 'sites-enabled')], '站点路径不符')
    for p, h in [(SYSTEM/DAEMON, BASE_UNIT_HASH), (site, BASE_SITE_HASH),
                 (HOME/'runtime/node', meta['node']),
                 *((HOME/'current'/k, v) for k, v in ORIGINAL_HASHES.items())]:
        trusted(p)
        check(digest(p.read_bytes()) == h, '原有文件变动，未覆盖 '+str(p))
    unit('is-active', '--quiet', DAEMON)
    check(local('/healthz') == b'zhuli-mahjong ready', '现有 HTTPS 不可用')


def ensure(path, data, mode=0o644):
    if os.path.lexists(path):
        trusted(path)
        check(path.read_bytes() == data, '保留不同的已有文件 '+str(path))
    else:
        put(path, data, mode, exclusive=True)


def enable():
    check_base()
    manager = Path(__file__).read_bytes()
    if os.path.lexists(UP):
        trusted(UP, True)
        trusted(SCRIPT)
        check(SCRIPT.read_bytes() == manager, '已有其他版本的管理程序，未覆盖')
        recover()
    else:
        for p in (OVERRIDE.parent, SERVICE, TIMER):
            check(not os.path.lexists(p), '已有同名配置，未覆盖 '+str(p))
        for name in (TIMER.name, SERVICE.name):
            check(unit('show', '--property=LoadState', '--value', name) == 'not-found',
                  '已有同名系统单元 '+name)
        check(not unit('show','--property=DropInPaths','--value',DAEMON), '已有附加配置')
    installed = os.path.lexists(OVERRIDE)
    if installed:
        check(OVERRIDE.read_bytes() == CONFIGS[OVERRIDE] and probe()[0] == active(),
              '原有自动服务需要核对')
        print('该版本自动更新已安装，保留所有房间。')
    else:
        check(probe() == (None, None), '当前服务不是首装状态')
        print('核对 GitHub 仓库、main 和自动测试结果。', flush=True)
        candidate = latest()
        check(candidate, '最新 main 尚未通过检查，未切换版本')
        sha, number = candidate
        package = sources(sha)
    if not UP.exists():
        UP.mkdir(mode=0o755)
        put(SCRIPT, manager, 0o600, exclusive=True)
    for p in (PACKAGES, OVERRIDE.parent):
        p.mkdir(mode=0o755, exist_ok=True)
        trusted(p, True)
    check(all(p == OVERRIDE for p in OVERRIDE.parent.iterdir()), '发现其他附加配置')
    for path in (SERVICE, TIMER):
        ensure(path, CONFIGS[path])
    command('systemd-analyze','verify','--man=no',str(SERVICE),str(TIMER))
    if not installed:
        stage(sha, package)
        head(sha)
        print('仅重启麻将服务一次，启用空桌保护。', flush=True)
        switch(sha, number, None)
    unit('daemon-reload')
    unit('enable', '--now', TIMER.name)
    unit('is-active', '--quiet', TIMER.name)


def verify_timer():
    # Exercise the real sandbox, API access, and clock without restarting a matching version.
    unit('start', SERVICE.name)
    check(unit('show', '--property=Result', '--value', SERVICE.name) == 'success',
          '第一次自动检查未通过')
    unit('is-active', '--quiet', TIMER.name)
    unit('is-enabled', '--quiet', TIMER.name)
    current = active()
    check(probe()[0] == current and local('/version') == current.encode(), '最终版本不一致')
    print('自动更新已启用。首次检查已完成，当前版本 '+current[:12]+'。')
    print('每 3 分钟检查一次。有效房间全部结束或过期后，才会切换到已通过检查的游戏版本。')


def main():
    parser = argparse.ArgumentParser(description='竹里川麻自动发布')
    group = parser.add_mutually_exclusive_group(required=True)
    for name in ('enable-when-empty', 'tick', 'recover'):
        group.add_argument('--'+name, action='store_const', dest='mode', const=name)
    mode = parser.parse_args().mode
    check(os.geteuid() == 0, '请用 sudo 执行')
    os.environ.clear()
    os.environ.update(PATH='/usr/sbin:/usr/bin:/sbin:/bin', HOME='/root', LANG='C.UTF-8')
    os.umask(0o022)
    trusted(HOME, True)
    if mode != 'enable-when-empty':
        for root in (UP, PACKAGES):
            trusted(root, True)
        trusted(SCRIPT)
    # Lock a stable directory inode across bootstrap, manual checks and the timer.
    fd = os.open(HOME, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        if mode == 'recover':
            recover()
        elif mode == 'tick':
            tick()
        else:
            enable()
    finally:
        os.close(fd)
    if mode == 'enable-when-empty':
        verify_timer()


if __name__ == '__main__':
    try:
        main()
    except Exception as e:
        print('未完成：'+str(e), file=sys.stderr)
        sys.exit(1)
