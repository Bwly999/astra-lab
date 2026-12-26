"""Test all directed portals, route graph, transformations, and puzzles.
The test HTML is instrumented in memory. It retains the real 3D renderer.
"""
from playwright.sync_api import sync_playwright
from browser import browser_type,page_setup,ROOT
import json
with sync_playwright() as q:
    b=browser_type(q)
    p=page_setup(b,560,315,debug=True)
    p.evaluate('testLab.startPlaying()')
    result=p.evaluate((ROOT/'tests/mechanics.js').read_text())
    print(json.dumps(result,ensure_ascii=False,indent=2),flush=True)
    b.close()
    assert not result['issues'],result['issues']
