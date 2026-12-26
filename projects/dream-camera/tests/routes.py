"""Run all ordered world pairs through the movement integrator."""
from playwright.sync_api import sync_playwright
from browser import browser_type,page_setup,ROOT
import json
with sync_playwright() as q:
    b=browser_type(q);p=page_setup(b,384,216,debug=True)
    p.evaluate('testLab.startPlaying()')
    r=p.evaluate((ROOT/'tests/routes.js').read_text())
    print(json.dumps(r,ensure_ascii=False,indent=2))
    b.close()
    assert not r['issues'] and r['orderedPairs']==30 and r['distinctDirections']==20
