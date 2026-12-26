"""An offline route using displayed labels, without opening hints or reading game state.

The reader knows the fictional vocabulary and independently solves the number,
adjacency, period, join and pipe constraints. It uses the visible translated
claims and evidence names at the end. This is a regression test, not a human
comprehension study.
"""
from browser import launch,Player
from itertools import permutations
import re

def marks(text,bundle):
    if text=='空圈':return 0
    m=re.fullmatch(r'(?:(\d+)横)?(?:(\d+)钉)?',text)
    assert m and any(m.groups()),text
    return int(m[1] or 0)*bundle+int(m[2] or 0)

def manifold(labels):
    """Build closed internal seams, in reading order, using only pipe openings."""
    directions='上右下左'
    pieces=[]
    for text in labels:
        openings=text.split(' · ')[1]
        pieces.append({directions.index(c) for c in openings})
    def place(chosen,turns):
        idx=len(chosen)
        if idx==len(pieces):
            yield turns
            return
        row,col=divmod(idx,3)
        for n in range(4):
            ports={(d+n)%4 for d in pieces[idx]}
            up=col==1 if row==0 else 2 in chosen[idx-3]
            left=row!=1 if col==0 else 1 in chosen[-1]
            if (0 in ports)!=up or (3 in ports)!=left:continue
            if col==2 and 1 in ports or row==2 and 2 in ports:continue
            yield from place(chosen+[ports],turns+[n])
    return next(place([],[]))

def investigate(p):
    pg=p.page
    do=p.actions
    def act(node):
        assert node.count()==1
        p.act(node.get_attribute('data-action'))
    def observe(i):
        p.assert_view('map')
        p.act(f'place-{i}')
        p.act(f'enter-{i}')
        do('next-spot','next-spot','next-spot','work')
        p.assert_view('work')
    def confirm():
        p.act('submit')
        p.assert_view('brief')
        p.act('next-site')
        p.check()
    do('start','land')
    observe(0)
    example=pg.locator('.mini-ref .etch').get_attribute('aria-label')
    # Third labelled sample is the bundle.
    bundle=int(re.findall(r'\d+',example)[2])
    strip=pg.locator('.plate-code').get_attribute('aria-label')
    symbols=strip.split('为')[1].split('，')[0].split('、')
    if '双缺在右' in strip:symbols.reverse()
    route=[marks(group,bundle) for group in symbols]
    print('Strand scale',bundle,'route',route,flush=True)
    for i,number in enumerate(route):
        for _ in range(number):p.act(f'dial-{i}-up')
    confirm()
    observe(1)
    for depth in route:
        candidates=[]
        for node in pg.locator('.channel.near').all():
            name=node.get_attribute('aria-label').split()
            if len(name)==2 and marks(name[1],bundle)==depth:
                candidates.append(node)
        assert len(candidates)==1
        act(candidates[0])
    exit_node=pg.locator('.channel.near').filter(has_text=re.compile('坞|池'))
    port=exit_node.get_attribute('aria-label')
    act(exit_node)
    confirm()
    observe(2)
    total=pg.locator('button.night').count()
    passes=[]
    for item in pg.locator('.sky-ref .etch').all():
        label=item.get_attribute('aria-label')
        first,period=re.match('首夜(.*)，间隔(.*)',label).groups()
        passes.append(set(range(marks(first,bundle),total+1,marks(period,bundle))))
    nights=set.intersection(*passes)
    assert len(nights)==1
    print('Exit',port,'night',nights,flush=True)
    act(pg.locator('.zenith button').filter(has_text=port[0]+'标'))
    act(pg.locator('.night').filter(has_text=re.compile('^'+str(next(iter(nights)))+'$')))
    confirm()
    observe(3)
    seams=[]
    for part in pg.locator('.frieze').all():
        seams.append(tuple(map(int,re.findall(r'\d+',part.get_attribute('aria-label')))))
    routes=[q for q in permutations(seams) if all(a[1]==b[0] for a,b in zip(q,q[1:]))]
    border=[int(x) for x in re.findall(r'\d+',pg.locator('.ceramic').get_attribute('aria-label'))]
    assert len(routes)==1 and border==[routes[0][0][0],routes[0][-1][1]]
    print('Seams',routes[0],flush=True)
    for i,k in enumerate(routes[0]):
        j=seams.index(k)
        if j!=i:
            do(f'tile-{i}',f'tile-{j}')
            seams[i],seams[j]=seams[j],seams[i]
    act(pg.get_by_role('button',name='屋在舟上',exact=True))
    confirm()
    observe(4)
    turns=manifold([node.get_attribute('aria-label') for node in pg.locator('.valve').all()])
    print('Pipe quarter turns',turns,flush=True)
    for i,amount in enumerate(turns):
        for _ in range(amount):p.act(f'pipe-{i}')
    assert '两池接通，无泄漏' in pg.locator('.flow-state').inner_text()
    p.act('submit')
    confirm()
    observe(5)
    for headline,evidence in [
        ('饮用水即将耗尽',('井壁盐芯','东池封签')),
        ('等双月大潮，让两池同升',('闸机复演','双月与水尺')),
        ('本港已无系泊的浮街',('在泊末页','连桥底画'))
    ]:
        act(pg.locator('.choices button').filter(has_text=headline))
        for title in evidence:act(pg.locator('.evidence-card').filter(has_text=title))
        p.act('submit')
    p.assert_view('brief')
    p.act('seal')
    # Both wings and the outside rim become upright when the ship half is upright.
    for _ in range(4):
        if pg.locator('.counter').get_attribute('transform').startswith('rotate(0 '):break
        p.act('turn')
    do('match','ending','name-0')
    p.assert_view('report')
    p.close()
    print('PASS no-hint route, visible inscriptions and readings only',flush=True)

if __name__=='__main__':
    with launch() as b:
        investigate(Player(b,375,812,True,tag='evidence',dpr=2))
