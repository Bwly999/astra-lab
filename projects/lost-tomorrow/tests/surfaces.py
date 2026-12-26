"""Layout, keyboard and blocked-storage smoke tests on the exact offline edition."""
from browser import Player,launch
import json,sys

def surface(browser,w,h,touch=True,shots=True):
    tag=f'frame-{w}x{h}'
    p=Player(browser,w,h,touch,tag=tag,dpr=1)
    print(tag,flush=True)
    def inspect(name,action):
        p.check()
        if shots:p.shot(name,False)
        select=p.page.locator('#app [data-action="'+action+'"]:visible').first
        inside=select.evaluate("""button=>{
            const b=button.getBoundingClientRect()
            return b.width>18&&b.height>18&&b.left>=-1&&b.right<=innerWidth+1
        }""")
        assert inside,(action,tag)
    def hittable(selector,count):
        boxes=p.page.locator(selector).evaluate_all("""nodes=>nodes.map(node=>{
            const b=node.getBoundingClientRect()
            const x=b.x+b.width/2,y=b.y+b.height/2
            return [node.dataset.action,x,y,document.elementFromPoint(x,y)?.closest('button')===node]
        })""")
        assert len(boxes)==count and all(hit for _,x,y,hit in boxes),(tag,boxes)
    inspect('title','start')
    hittable('[data-action="start"]',1)
    p.act('start')
    inspect('arrival','land')
    p.act('land')
    inspect('map','enter-0')
    hittable('button.map-site',6)
    hittable('[data-action="enter-0"]',1)
    p.act('enter-0')
    inspect('inspect','next-spot')
    assert p.page.locator('.object').get_attribute('data-engine')=='CPU'
    p.actions('next-spot','next-spot','next-spot')
    inspect('back','work')
    p.act('work')
    inspect('work','submit')
    p.act('submit')
    assert p.page.locator('.feedback').inner_text().strip()
    p.act('hints')
    p.act('more-hint')
    p.page.keyboard.press('Escape')
    p.assert_view('work')
    p.page.keyboard.press('Escape')
    p.assert_view('inspect')
    p.close()
def private(browser):
    # Emulate a file viewer which does not expose persistent origin storage.
    p=Player(browser,375,700,True,tag='private')
    pg=p.page
    pg.add_init_script("""Object.defineProperty(window,'localStorage',{
        configurable:true, get(){throw new DOMException('Local records blocked','SecurityError')}
    })""")
    pg.reload()
    p.act('settings')
    assert '未允许本地保存' in pg.locator('dialog').inner_text()
    p.actions('close','start','land','enter-0','next-spot','note')
    content='纸上的字 <i>仍是字</i> ○'
    pg.locator('#notes').fill(content)
    p.actions('close','settings','export')
    saved=pg.locator('#save-content').input_value()
    assert json.loads(saved)['note']==content
    pg.reload()
    p.actions('settings','import')
    pg.locator('#save-content').fill(saved)
    p.actions('parse-save','accept-save','start')
    p.assert_view('inspect')
    assert '还差 2 处' in pg.locator('.field-actions').inner_text()
    p.act('note')
    assert pg.locator('#notes').input_value()==content
    p.act('close')
    p.act('settings');p.act('motion-toggle');p.act('motion-toggle');p.act('close')
    pg.locator('.object').focus()
    pg.keyboard.press('f')
    pg.wait_for_timeout(150)
    assert pg.locator('.object').get_attribute('data-yaw') not in ('-19','0')
    pg.keyboard.press('+')
    pg.wait_for_timeout(100)
    assert float(pg.locator('.object').get_attribute('data-zoom'))>1
    pg.keyboard.press('Escape')
    p.assert_view('map')
    p.close()
    print('PASS transient storage, paste recovery, Esc and model keys',flush=True)
if __name__=='__main__':
    with launch(software=True) as b:
        private(b)
        for w,h in [(320,568),(412,915),(768,1024),(568,320),(844,390),(915,412),(1024,768),(1366,768),(1920,850)]:
            surface(b,w,h,w<=1024,'--no-shots' not in sys.argv)
    print('PASS all layouts without horizontal overflow',flush=True)
