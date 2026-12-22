"""Run from the project root with Playwright and WebKit or Chromium."""
from pathlib import Path
import subprocess, os
from playwright.sync_api import sync_playwright, expect
from layout_checks import choose_theme

def click(p,name):
    p.get_by_role("button",name=name,exact=True).first.tap(timeout=6500)

def state(p, **fields):
    return p.evaluate("""async fields => {
       let code=location.hash.slice(1)
       return (await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op:'state',code,token:localStorage.getItem('bamboo-'+code),...fields})})).json()
    }""",fields)


def drag_tile(p,key,dx,dy,return_hand=False):
    box=key.bounding_box()
    assert box
    x=box['x']+box['width']*.5
    y=box['y']+box['height']*.5
    def check_ready():
        expect(p.locator('.dragHint')).to_be_visible()
        expect(p.locator('.dragHint')).to_contain_text('松手打出')
        assert p.locator('.boardFaces .at0.portrait').evaluate("e=>getComputedStyle(e).opacity==='0'")
        local_frame(p,'swipe')
    def check_cancel():
        expect(p.locator('.dragHint')).to_contain_text('松手取消')
    if p.context.browser.browser_type.name=='chromium':
        # Use this engine's native touch pipeline, including pointer capture,
        # touch-action and the synthesized click on release.
        devtools=p.context.new_cdp_session(p)
        try:
            events=[('touchStart',0)]+[('touchMove',i/7) for i in range(1,8)]
            if return_hand:
                events+=[('touchMove',i/7) for i in range(6,-1,-1)]
            events.append(('touchEnd',0))
            for kind,t in events:
                points=[] if kind=='touchEnd' else [dict(x=x+t*dx,y=y+t*dy,id=1)]
                devtools.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=points))
                if return_hand and kind=='touchMove':
                    if t==1:check_ready()
                    if t==0:check_cancel()
        finally:
            devtools.detach()
        return
    p.mouse.move(x,y)
    p.mouse.down()
    p.mouse.move(x+dx,y+dy,steps=7)
    if return_hand:
        check_ready()
        p.mouse.move(x,y,steps=7)
        check_cancel()
    p.mouse.up()

def local_frame(p,name):
    """Only synthetic test seats are used here, on a temporary loopback server."""
    assert p.url.startswith('http://127.0.0.1:')
    dst=Path("screens/controlled")
    dst.mkdir(parents=True,exist_ok=True)
    p.screenshot(path=str(dst/(name+'.jpg')),type='jpeg',quality=93,animations='disabled')

def lost_entry(browser,origin):
    """Drop only the first response, after the real server has seated the player."""
    pages=[]
    try:
        for op in ('create','join'):
            p=browser.new_page(viewport=dict(width=844,height=283),is_mobile=True,has_touch=True)
            pages.append(p)
            p.goto(origin if op=='create' else pages[0].url)
            accepted=[]
            def lose(route):
                assert route.request.post_data_json['op']==op
                response=route.fetch()
                assert response.ok
                data=response.json()
                accepted.append((data['code'],data['me'],data['token']))
                route.abort()
            p.route(origin+'/api',lose,times=1)
            if op=='create':
                click(p,'创建房间')
                p.locator('[data-ui=cfg-rounds-2]').tap()
                click(p,'确认建房')
            else:
                click(p,'加入')
            expect(p.locator('.toast')).to_contain_text('未收到入座确认')
            p.reload()
            if op=='create':
                click(p,'创建房间')
                expect(p.locator('[data-ui=cfg-rounds-2]')).to_have_attribute('aria-pressed','true')
                click(p,'确认建房')
            else:
                click(p,'加入')
            expect(p.locator('.guest:not(.empty)')).to_have_count(len(pages))
            current=state(p)
            code,seat,credential=accepted[0]
            assert current['code']==code and current['me']==seat and current['rules']['rounds']==8
            assert p.url==origin+'/#'+code
            assert p.evaluate("c=>localStorage.getItem('bamboo-'+location.hash.slice(1))===c",credential)
        expect(pages[0].locator('.guest:not(.empty)')).to_have_count(2)
        print('PASS lost create and join responses, retry after refresh, original seats',flush=True)
    finally:
        for p in pages:p.context.close()

def check_deal(page, seat, rnd, dealer):
    counts=[14 if i==dealer else 13 for i in range(4)]
    expect(page.locator('.handKey')).to_have_count(counts[seat])
    expect(page.locator('.boardFaces .portrait.banker')).to_have_count(1)
    expect(page.locator(f'.boardFaces .portrait.banker.at{(dealer-seat)%4}')).to_be_visible()
    s=state(page)
    assert s['me']==seat and s['round']==rnd and s['phase']=='swap'
    assert s['dealer']==s['turn']==dealer
    assert 'watchHands' not in s and all('hand' not in q for q in s['players'])
    assert len(s['hand'])==counts[seat] and [q['n'] for q in s['players']]==counts
    return s


def roll_dice(pages, dealer, reload=False):
    button='[data-a="摇骰子"]'
    opener=pages[dealer]
    expect(opener.locator(button)).to_be_visible()
    if reload:
        opener.reload()
        expect(opener.locator(button)).to_be_visible()
    for i,p in enumerate(pages):
        s=state(p)
        assert s['phase']=='swap' and s['dealer']==dealer and len(s['offer'])==3
        assert 'direction' not in s and 'dice' not in s
        assert s['actions']==(['摇骰子'] if i==dealer else [])
        if i!=dealer:
            expect(p.locator(button)).to_have_count(0)
            assert 'error' in state(p,op='act',version=s['version'],action='摇骰子')
    opener.locator(button).tap()
    expect(opener.locator('.suitChoice').first).to_be_visible()


def first_winner(page, expected):
    s=state(page)
    first=next(row for row in s['ledger'] if row['kind']=='胡牌')
    assert first['winner']==expected==s['nextDealer']
    return first['winner']


def game(browser,fixture):
    errors=[]
    with subprocess.Popen(['node','tests/fixture.mjs' if fixture else 'server.mjs'],env=dict(os.environ,HOST='127.0.0.1',PORT='18788'),stdout=subprocess.PIPE,text=True) as proc:
        try:
            url=proc.stdout.readline().strip()
            if fixture: url='http://127.0.0.1:'+url
            if not fixture:lost_entry(browser,url)
            pages=[browser.new_page(viewport={'width':w,'height':h},has_touch=True,is_mobile=True) for w,h in [(568,320),(852,274),(844,390),(1180,820)]]
            a,b,c,d=pages
            if fixture:
                solo=browser.new_page(viewport={'width':844,'height':390},has_touch=True,is_mobile=True)
                solo.on("pageerror",lambda e: errors.append(str(e)))
                solo.goto(url+"/practice")
                expect(solo.locator('.brand')).to_be_visible()
                click(solo,'入座试一局')
                click(solo,'准备')
                for k in [11,12,13]:
                    solo.locator('[data-pick="'+str(k)+'"]').tap()
                click(solo,'确认换牌')
                solo.locator('[data-a="摇骰子"]').tap()
                click(solo,'缺条')
                solo.locator('[data-pick="10"]').tap()
                click(solo,'打出 8筒')
                click(solo,'胡')
                click(solo,'观战 · 下一手')
                click(solo,'观战 · 下一手')
                click(solo,'得分明细')
                expect(solo.locator('.bill')).to_have_count(3)
                click(solo,'返回')
                click(solo,'再来一局')
                expect(solo.locator('.handKey')).to_have_count(14)
                for w,h in [(1024,768),(1133,744),(1180,820),(1194,834),(1366,1024),(1376,1032)]:
                    solo.set_viewport_size({'width':w,'height':h})
                    solo.wait_for_function("""() => {
                      const rect=document.querySelector('.floor').getBoundingClientRect()
                      const vb=document.querySelector('.art').viewBox.baseVal
                      return vb.height>750 && Math.abs(rect.height-vb.height*rect.width/1600)<1
                    }""")
                    assert solo.evaluate("""() => {
                      const floor=document.querySelector('.floor').getBoundingClientRect()
                      const keys=Array.from(document.querySelectorAll('.handKey'),n=>n.getBoundingClientRect())
                      const moves=Array.from(document.querySelectorAll('.move button'),n=>n.getBoundingClientRect())
                      return floor.height>=innerHeight*.82 && floor.bottom<=innerHeight &&
                       moves.every(r=>r.height>=44&&r.bottom<=keys[0].top) &&
                       keys.every(r=>r.width>=44 && r.bottom<floor.bottom && document.elementFromPoint(r.x+r.width/2,r.y+r.height/2).classList.contains('handKey'))
                    }""")
                solo.set_viewport_size({'width':390,'height':844})
                expect(solo.locator('.rotate')).to_be_visible()
                solo.context.close()
            skins=['jade','moon','silk','moon']
            avatars=[2,10,0,3 if fixture else 1]
            for i,p in enumerate(pages):
                p.on('pageerror',lambda e: errors.append(str(e)))
                invitation=a.url.replace('/#','/?from=groupmessage#') if i==1 else a.url
                p.goto(url if i in (0,2) else invitation)
                choose_theme(p, skins[i], '.foyer button[data-ui=theme]')
                expect(p.locator('#jade')).to_have_attribute('data-skin',skins[i])
                p.locator('.profileTag').tap()
                expect(p.locator('button.avatarChoice')).to_have_count(12)
                p.locator('#profileName').fill('竹'+str(i))
                faces=[*range(12),avatars[i]] if i==0 else [avatars[i]]
                for face in faces:
                    choice=p.locator(f'button.avatarChoice[data-ui=avatar{face}]')
                    expect(choice.locator(f'.portrait.p{face}')).to_be_visible()
                    choice.tap()
                    expect(p.locator('.avatarChoice[aria-pressed=true]')).to_have_attribute('data-ui',f'avatar{face}')
                assert p.evaluate("""() => {
                  const box=document.querySelector('.floor').getBoundingClientRect()
                  const dialog=document.querySelector('.profileBox')
                  const faces=[...dialog.querySelectorAll('.avatarChoice')].map(el=>el.getBoundingClientRect())
                  const save=dialog.querySelector('[data-ui=saveProfile]').getBoundingClientRect()
                  return dialog.scrollWidth<=dialog.clientWidth+1 && dialog.scrollHeight<=dialog.clientHeight+1 &&
                    save.bottom<box.bottom && faces.every((r,i)=>r.width>=44 && r.height>=44 &&
                      r.left>=box.left && r.right<=box.right && r.top>=box.top && r.bottom<=box.bottom &&
                      faces.slice(0,i).every(q=>r.left>=q.right || r.right<=q.left || r.top>=q.bottom || r.bottom<=q.top))
                }""")
                click(p,'保存')
                expect(p.locator('.profileTag small')).to_have_text('竹'+str(i))
                expect(p.locator(f'.profileTag .portrait.p{avatars[i]}')).to_be_visible()
                assert p.evaluate("localStorage.getItem('bamboo-avatar')")==str(avatars[i])
                if i==1:
                    p.reload()
                    expect(p.locator('.profileTag .portrait.p10')).to_be_visible()
                expect(p.locator('#name')).to_have_count(0)
                if i==2:p.locator('#code').fill(a.url.split('#')[1])
                if i:
                    expect(p.locator('#jade[data-invited]')).to_have_count(1)
                    expect(p.locator('#code')).to_have_value(a.url.split('#')[1])
                click(p,'加入' if i else '创建房间')
                if not i:
                    expect(p.locator('.setupBox')).to_be_visible()
                    if not fixture:
                        p.locator('[data-ui=cfg-rounds-2]').tap()
                        p.locator('[data-ui=cfg-cap-2]').tap()
                        p.locator('[data-ui=cfg-self-1]').tap()
                        p.locator('[data-ui=cfg-page-1]').tap()
                        p.locator('[data-ui=cfg-rob]').tap()
                    click(p,'确认建房')
                expect(p.locator('h2')).to_be_visible()
                assert state(p)['me']==i
                rule=state(p)['rules']
                assert rule['rounds']==(4 if fixture else 8)
                assert rule['rob']==fixture and rule['cap']==(3 if fixture else 5)
                if not fixture:
                    click(p,'本桌房规')
                    expect(p.locator('.roomCard')).to_contain_text('8 局累计 · 5 番封顶 · 自摸加番')
                    expect(p.locator('.roomCard')).to_contain_text('关闭抢杠胡')
                    click(p,'返回')
                assert state(p)['players'][i]['avatar']==avatars[i]
                if i==0:
                    click(p,'邀请好友')
                    expect(p.locator('.invitation')).to_contain_text(a.url.split('#')[1])
                    click(p,'返回')
                    click(p,'准备')
                    click(p,'取消准备')
                    expect(p.locator('.seat').first).to_contain_text('未准备')
                click(p,'准备')
                expect(p.locator('.seat').nth(i)).to_contain_text('已准备' if i<3 else '换牌中')
            for i,p in enumerate(pages):
                s=check_deal(p,i,1,0)
                assert p.evaluate("""() => {
                  const f=document.querySelector('.floor').getBoundingClientRect()
                  const keys=[...document.querySelectorAll('.handKey')].map(v=>v.getBoundingClientRect()).sort((a,b)=>a.left-b.left)
                  return f.left>=-1 && f.right<=innerWidth+1 && f.bottom<=innerHeight+1 && keys.every((v,i)=>v.width>=28 && v.height>=40 && v.bottom<=f.bottom+1 && (!i || v.left>=keys[i-1].right-0.2))
                }""")
                assert s['offer']==[]
                assert 'dice' not in s and 'direction' not in s
                if i==0:
                    p.locator('.selfEdit').tap()
                    p.locator('#profileName').fill('白露')
                    p.locator('button.avatarChoice[data-ui=avatar11]').tap()
                    click(p,'保存')
                    expect(p.locator('.profileBox')).to_have_count(0)
                    expect(b.locator('.seat').first).to_contain_text('白露')
                    expect(b.locator('.portrait.banker.p11')).to_have_count(1)
                    avatars[0]=11
                    assert state(p)['hand']==s['hand']
                assert all('offer' not in q and 'hand' not in q for q in s['players'])
                assert 'error' in state(p,op='act',version=s['version'],action='换0,0,1')
                ids=[0,1,2] if fixture else list(map(int,s['actions'][0][1:].split(',')))
                for k in ids:p.locator('[data-pick="'+str(k)+'"]').click()
                click(p,'确认换牌')
                if i<3:
                    expect(p.locator('.seat').nth(i)).to_contain_text('已确认')
                    p.reload()
                    expect(p.locator('.seat').nth(i)).to_contain_text('已确认')
                    expect(p.locator(f'.boardFaces .at0.portrait.p{avatars[i]}')).to_be_visible()
                    assert state(p)['offer']==ids and state(p)['actions']==[]
                    assert state(d)['offer']==[]
            roll_dice(pages,0,reload=True)
            for i,p in enumerate(pages):
                expect(p.locator('.seat').nth(i)).to_contain_text('定缺中')
                expect(p.locator('#jade')).to_have_attribute('data-skin',skins[i])
                expect(p.locator('.handKey')).to_have_count(13+(i==0))
                s=state(p)
                assert [q['avatar'] for q in s['players']]==avatars
                assert set(s)==set('code phase version profileVersion dealer turn left log me hand actions players direction dice ledger round rules'.split())
                if i==0:
                    dice=s['dice']
                    assert len(dice)==2 and all(type(n) is int and 1<=n<=6 for n in dice)
                    if fixture: assert dice==[2,4]
                    p.reload()
                    expect(p.locator('.seat').nth(i)).to_contain_text('定缺中')
                    s=state(p)
                assert s['dice']==dice and s['direction']==(2 if sum(dice)%2 else 3 if sum(dice)%4==0 else 1)
                assert all(set(q)<=set('name avatar ready online points total won river n chosen missing meld'.split()) for q in s['players'])
                assert 'error' in state(p,token='0'*64)
                assert 'error' in state(p,op='join',name='竹0')
                assert 'error' in state(p,op='join',name='新客')
                click(p,'缺筒' if not i else '缺条')
                expect(p.locator('.seat').nth(i)).to_contain_text('缺筒' if not i else '缺条')
            s=state(b)
            assert 'dice' not in s and 'direction' not in s
            # Local presentation preferences may change while a live hand is in progress.
            click(b,'设置')
            choose_theme(b, 'silk')
            click(b,'返回')
            expect(b.locator('#jade')).to_have_attribute('data-skin','silk')
            expect(a.locator('#jade')).to_have_attribute('data-skin','jade')
            assert state(b)==s
            print('PASS independent styles on four real seats')
            assert 'error' in state(b,op='act',action='打0',version=s['version'],me=0)
            assert state(b)==s
            s_before=state(a)
            if fixture:
                a.context.set_offline(True)
                expect(b.locator('.seat').first).to_contain_text('离线',timeout=14000)
                expect(a.locator('.net')).to_contain_text('正在重连')
                a.context.set_offline(False)
                expect(b.locator('.seat').first).not_to_contain_text('离线',timeout=9000)
                expect(a.locator('.net')).to_have_text('')
                assert state(a)['hand']==s_before['hand']
                print('PASS automatic reconnect without reload')
            a.reload()
            expect(a.locator('.handKey')).to_have_count(14)
            current=state(a)
            assert current["hand"]==s_before["hand"]
            assert "error" in state(a,op="act",version=current["version"]-1,action=current["actions"][0])
            assert current['me']==0
            if fixture:
                assert 'error' in state(a,op='act',action='打9',version=current['version'])
            first=a.locator('.handKey:enabled').first
            if fixture:
                change_count=[]
                a.on("request",lambda req:change_count.append(1) if req.method=="POST" and req.post_data_json.get("op")=="act" else None)
                drag_tile(a,first,26,-17)
                expect(a.locator('.handKey[aria-pressed=true]')).to_have_count(0)
                assert state(a)['hand']==current['hand'] and len(change_count)==0
                drag_tile(a,first,3,-65,return_hand=True)
                expect(a.locator('.dragHint')).to_be_hidden()
                expect(a.locator('.handKey[aria-pressed=true]')).to_have_count(0)
                assert state(a)['hand']==current['hand'] and len(change_count)==0
                drag_tile(a,first,3,-65)
                expect(b.locator('[data-a="胡"]')).to_be_visible()
                expect(a.locator('.handKey')).to_have_count(13)
                expect(a.locator('#jade[data-drag-edge]')).to_have_count(0)
                expect(a.locator('.boardFaces .at0.portrait')).to_have_css('opacity','1')
                assert len(state(a)['players'][0]['river'])==1
                assert a.locator('#jade').evaluate("el=>el.style.getPropertyValue('--throw-x').endsWith('px')")
                assert b.locator('#jade').evaluate("el=>el.style.getPropertyValue('--from-x').endsWith('px')")
                expect(b.locator('.turnIndicator')).to_contain_text('请你回应')
                expect(a.locator('.turnIndicator')).to_contain_text('等待回应')
                local_frame(b,'response')
                print('PASS one swipe, one discard and one response prompt')
                assert len(change_count)==1,change_count
                b.locator('.readRiver').tap()
                expect(b.locator('.publicTiles .newest')).to_have_count(1)
                click(b,'返回')
            else:
                first.tap()
                a.locator('[data-a^="打"]').tap()
            expect(a.locator('.handKey')).to_have_count(13)
            if fixture:
                click(b,'胡')
                expect(b.locator('h2')).to_contain_text('观战')
                assert state(b)['actions']==[]
                local_frame(b,'watch')
                assert 'error' in state(b,op='act',action='自摸',version=state(b)['version'])
                click(c,'自摸')
                expect(b.locator('.seat').nth(2)).to_contain_text('自摸')
                click(d,'自摸')
                for p in pages:
                    expect(p.locator('h2')).to_contain_text('本局结算')
                    assert [q['points'] for q in state(p)['players']]==[-11,1,10,0]
                local_frame(d,'result')
                dealer=first_winner(d,1)
                for p in pages:
                    click(p,'得分明细')
                    expect(p.locator('.bill')).to_have_count(3)
                    if p==d:
                        local_frame(p,'ledger')
                        click(p,'各局战绩')
                        p.locator('summary.scoreGrid').first.tap()
                        expect(p.locator('details[open] .bill')).to_have_count(3)
                        local_frame(p,'standings')
                        click(p,'返回')
                    click(p,'返回')
                    click(p,'再来一局')
                # The fixture is dealt in dealer order. Scores stay with each seat.
                totals=[-11,1,10,0]
                for rnd in (2,3,4):
                    opener,second,third,fourth=pages[dealer:]+pages[:dealer]
                    for i,p in enumerate(pages):
                        s=check_deal(p,i,rnd,dealer)
                        assert [q['total'] for q in s['players']]==totals
                        for k in (0,1,2):p.locator('[data-pick="'+str(k)+'"]').tap()
                        click(p,'确认换牌')
                    roll_dice(pages,dealer)
                    for p in pages:click(p,'缺筒' if p==opener else '缺条')
                    expect(opener.locator('.handKey:enabled').first).to_be_visible()
                    for i,p in enumerate(pages):
                        s=state(p)
                        assert s['phase']=='play' and s['turn']==s['dealer']==dealer
                        assert ('打0' in s['actions'] if i==dealer else s['actions']==[])
                    opener.locator('.handKey:enabled').first.tap()
                    opener.locator('[data-a="打0"]').tap()
                    expect(second.locator('[data-a="胡"]')).to_be_visible()
                    assert state(second)['last']=={'i':dealer,'t':0}
                    click(second,'胡')
                    click(third,'自摸')
                    click(fourth,'自摸')
                    for offset,points in enumerate((-11,1,10,0)):
                        totals[(dealer+offset)%4]+=points
                    expect(fourth.locator('[data-ui=ledger]')).to_be_visible()
                    if rnd<4:dealer=first_winner(fourth,pages.index(second))
                    for p in pages:
                        expect(p.locator('[data-ui=ledger]')).to_be_visible()
                        assert [q['total'] for q in state(p)['players']]==totals
                        if rnd<4:click(p,'再来一局')
                b.reload()
                expect(b.locator('.cap h2')).to_contain_text('本场结算')
                expect(b.locator('[data-ui=vote]')).to_have_count(0)
                expect(b.locator('.scoreList .guest .place')).to_have_text(['1']*4)
                local_frame(b,'final')
                click(b,'各局战绩')
                expect(b.locator('details')).to_have_count(4)
                expect(b.locator('.overall b')).to_have_text(['累计','0','0','0','0'])
                local_frame(b,'finalScore')
                b.locator('summary.scoreGrid').first.tap()
                expect(b.locator('details[open] .bill')).to_have_count(3)
                expect(b.locator('details[open] .bill').first).to_contain_text('白露 点炮付 1 分')
                a.locator('.scoreList .guestFace[data-ui=profile]').tap()
                a.locator('#profileName').fill('青露')
                click(a,'保存')
                expect(b.locator('details[open] .bill').first).to_contain_text('青露 点炮付 1 分')
                expect(b.locator('.overall b')).to_have_text(['累计','0','0','0','0'])
                assert 'error' in state(b,op='vote',yes=True,version=state(b)['version'])
                print('PASS match of four hands, reconnect, ranking, ledger and hard stop',flush=True)
            for p in pages:
                assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
                p.context.close()
            assert not errors, errors
            print('PASS', 'controlled' if fixture else 'random')
        finally:
            proc.terminate()

def rob_match(browser):
    env=dict(os.environ,HOST='127.0.0.1',PORT='18789')
    with subprocess.Popen(['node','tests/fixture.mjs','rob'],env=env,stdout=subprocess.PIPE,text=True) as proc:
        pages=[]
        errors=[]
        try:
            origin='http://127.0.0.1:'+proc.stdout.readline().strip()
            for i in range(4):
                p=browser.new_page(viewport=dict(width=852,height=303),is_mobile=True,has_touch=True,reduced_motion='reduce')
                pages.append(p)
                p.on('pageerror',lambda e:errors.append(str(e)))
                p.set_default_timeout(7500)
                p.goto(pages[0].url if i else origin)
                if not i:
                    click(p,'创建房间')
                    p.locator('[data-ui=cfg-rounds-0]').tap()
                    click(p,'确认建房')
                else:click(p,'加入')
                click(p,'准备')
            a,b,c,d=pages
            for p in pages:
                for i in range(3):p.locator('[data-pick="'+str(i)+'"]').tap()
                click(p,'确认换牌')
            roll_dice(pages,0)
            for p in pages:click(p,'缺筒' if p==a else '缺条')
            def play(p,face):
                p.locator('.handKey:enabled[aria-label="'+face+'"]').first.tap()
                click(p,'打出 '+face)
            play(a,'1万')
            click(b,'碰')
            click(c,'过')
            click(d,'过')
            play(b,'6筒')
            play(c,'9条')
            play(d,'8条')
            play(a,'7筒')
            click(b,'补杠 1万')
            expect(c.locator('[data-a="胡"]')).to_have_text('抢杠胡')
            expect(c.locator('.turnIndicator')).to_contain_text('抢杠')
            assert state(c)['actions']==['胡','过'] and state(c)['rob']
            assert not c.locator('.fx').text_content()
            assert c.locator('.discardTile').count()==4
            assert c.locator('.discardTile .echo').count()==4
            local_frame(c,'rob')
            click(c,'抢杠胡')
            expect(c.locator('.stat')).to_contain_text('已回应')
            pending=state(c)
            assert 'watchHands' not in pending
            c.locator('[data-ui=waiting]').tap()
            expect(c.locator('.waitingBox .waitTile')).to_have_count(2)
            expect(c.locator('.waitingBox [aria-label="1万"]')).to_have_count(0)
            click(c,'返回')
            d.reload()
            click(d,'抢杠胡')
            expect(b.locator('.seat').nth(2)).to_contain_text('抢杠胡')
            expect(c.locator('h2')).to_contain_text('观战')
            q=state(c)
            assert [p['points'] for p in q['players']]==[0,-4,2,2]
            assert q['players'][1]['meld']==[dict(kind='碰',t=0)]
            assert q['turn']==1 and q['actions']==[] and not q['rules']['cumulative']
            assert q['left']==pending['left']-1
            views=[state(p) for p in pages]
            assert views[1]['actions']==['打18'] and views[1]['hand'][-1]==18
            assert views[0]['actions']==[]
            for i,p in enumerate(pages):
                expect(p.locator('.winTile[data-kind="0"]')).to_have_count(2)
                s=views[i]
                assert all('hand' not in player for player in s['players'])
                if i in (2,3):
                    assert [w['hand'] for w in s['watchHands']]==[v['hand'] for v in views]
                else:
                    assert 'watchHands' not in s
            play(b,'1条')
            click(a,'胡')
            for p in pages:
                expect(p.locator('.scoreList .huFace')).to_have_count(3)
                expect(p.locator('.scoreList .openedTiles')).to_have_count(4)
                expect(p.locator('.scoreList [data-seat-index="1"] .openTile[data-tile="0"]')).to_have_count(3)
                for i in (2,3):
                    row=p.locator(f'.scoreList [data-seat-index="{i}"]')
                    expect(row.locator('.huFace[data-tile="0"]')).to_be_visible()
                    expect(row.locator('.winExplain')).to_contain_text('抢杠胡')
            ends=[state(p) for p in pages]
            for s in ends:
                assert s['phase']=='end' and s['left']==q['left'] and 'watchHands' not in s
                assert [player['hand'] for player in s['players']]==[v['hand'] for v in ends]
                assert s['players'][1]['meld']==[dict(kind='碰',t=0)]
                assert [player.get('winTile') for player in s['players']]==[18,None,0,0]
            assert not errors,errors
            print('PASS 双人抢杠后补杠者摸打，胡家观战，第三家胡后四家亮牌',flush=True)
        finally:
            for p in pages:p.context.close()
            proc.terminate()

with sync_playwright() as pw:
    engine=os.getenv('BROWSER','chromium')
    browser=getattr(pw,engine).launch(executable_path=os.getenv('CHROMIUM') if engine=='chromium' else None)
    game(browser,True)
    game(browser,False)
    rob_match(browser)
