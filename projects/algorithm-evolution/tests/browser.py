#!/usr/bin/env python3
"""Optional offline UI tests. Requires Python Playwright with Chromium."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def check_browser(browser, preview):
    context = browser.new_context(offline=True, locale='en-US', viewport={'width': 1440, 'height': 970})
    page = context.new_page()
    page.set_default_timeout(15000)
    errors, external = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.on('request', lambda r: external.append(r.url) if r.url.startswith(('http:', 'https:')) else None)

    def action(name):
        page.locator(f'[data-action="{name}"]').first.click()

    def view(name):
        page.locator(f'nav [data-view="{name}"]').click()

    def text(css):
        return page.locator(css).first.inner_text()

    def import_data(payload):
        page.locator('#open-report').set_input_files({
            'name': 'report.json', 'mimeType': 'application/json',
            'buffer': json.dumps(payload).encode('utf-8')})

    def wait_toast(phrase):
        expect(page.locator('#toast')).to_contain_text(phrase, timeout=15000)

    def download(name):
        with page.expect_download() as result:
            action(name)
        return json.loads(result.value.path().read_text(encoding='utf-8'))

    page.goto((ROOT / 'index.html').as_uri())
    assert 'E0349' in text('.inspector-title')
    assert page.locator('.node').count() == 165
    if preview:
        page.screenshot(path=str(preview), full_page=True)
    action('all-nodes')
    assert page.locator('.node').count() == 454
    action('survivors')
    action('focus')
    assert page.locator('.tree-svg.isolate').count() == 1
    action('focus')
    action('expand')
    assert page.locator('.lineage.wide').count() == 1
    page.keyboard.press('Escape')
    assert page.locator('.lineage.wide').count() == 0
    page.locator('.node[data-node="85"]').click()
    assert 'E0085' in text('.inspector-title')
    page.select_option('#compare-parent', '1')
    assert page.locator('#compare-parent').input_value() == '1'
    page.locator('.node[tabindex="0"]').focus()
    page.keyboard.press('ArrowRight')
    assert 'E0085' not in text('.inspector-title')
    action('champion')
    action('parent')
    assert 'E0298' in text('.inspector-title')
    action('champion')
    action('workshop')
    assert '0 / 36 / 0' in text('#edit-score')
    action('mutate-draft')
    assert page.locator('#gene-fields .edited').count() > 0
    action('reset-draft')
    page.locator('[data-gene="0"]').fill('25')
    assert 'Rejected' in text('#edit-score')
    assert page.locator('[data-action="save-draft"]').is_disabled()
    action('reset-draft')
    assert download('save-draft') == json.loads((ROOT / 'examples/policy.json').read_text())
    action('close')
    view('results')
    assert '3.0851%' in text('table')
    assert len(download('case-export')) == 112
    page.locator('.loss-example').first.click()
    assert page.locator('#case-id').input_value() == 'test-mixed-02'
    assert '2,231' in text('#timeline') and '2,142' in text('#timeline')
    action('minimize')
    assert '18 → 7 jobs' in text('dialog')
    assert '602' in text('dialog')
    assert len(download('save-reduced-jobs')) == 7
    assert download('save-reduced-trace')['reduced']['winner']['cost'] == 596
    action('close')
    action('moves')
    assert '0 / 4' == text('#position')
    assert '2,336' in text('#timeline')
    action('next-step')
    assert '2,242' in text('#timeline')
    action('play')
    expect(page.locator('#position')).to_have_text('4 / 4')
    assert '2,231' in text('#timeline')
    action('schedule')
    action('restart')
    assert '0 / 18' in text('#position')
    action('next-step')
    assert '1 / 18' in text('#position')
    action('best')
    assert page.locator('#case-id').input_value() == 'test-uneven-09'
    page.select_option('#split', 'tiny')
    assert page.locator('#opponent').input_value() == 'exact'
    trace = download('save-replay')
    assert trace['selected']['cost'] >= trace['comparator']['cost']
    view('ledger')
    page.select_option('#gen-filter', '14')
    assert 'E0349' in text('.round-summary')
    page.select_option('#gen-filter', 'all')
    page.select_option('#filter', 'repeat')
    assert '99 proposals' in text('.pager')
    page.select_option('#filter', 'rejected')
    assert '26 proposals' in text('.pager')
    page.locator('.id-link').first.click()
    assert 'Rejected before scoring' in text('dialog')
    action('close')
    action('random-log')
    page.locator('#query').fill('R0006')
    page.locator('.id-link').first.click()
    action('replay-policy')
    assert 'R0006' in text('#timeline')
    assert 'Test' not in text('#split')
    action('leave-trial')
    view('evolution')
    action('protocol')
    assert 'subset' in text('dialog')
    action('close')
    action('run')
    action('close')
    assert 'Saved reference' in text('footer')
    action('configure')
    page.fill('[name="seed"]', '301')
    page.fill('[name="dataSeed"]', '302')
    page.fill('[name="generations"]', '3')
    page.fill('[name="population"]', '8')
    page.locator('form [type="submit"]').click()
    wait_toast('Run complete')
    assert 'Local run' in text('footer')
    report = download('download')
    assert report['config'] == {'seed': 301, 'dataSeed': 302, 'generations': 3, 'population': 8}
    assert len(report['evolution']['log']) == 24
    view('results')
    assert 'Time / queue' not in text('table')
    action('reference')
    import_data(report)
    wait_toast('All recorded results match')
    assert 'Verified import' in text('footer')
    report['test']['scores']['winner']['costs'][0] += 1
    import_data(report)
    wait_toast('differs')
    assert download('download') != report
    import_data(json.loads((ROOT / 'demo/reference.json').read_text()))
    wait_toast('All recorded results match')
    assert 'E0349' in text('.inspector-title')
    assert download('download') == json.loads((ROOT / 'demo/reference.json').read_text())
    for locale in ('en', 'zh-CN'):
        if locale == 'zh-CN':
            action('lang')
        assert page.locator('html').get_attribute('lang') == locale
        for width in (320, 390, 760, 1024, 1440):
            page.set_viewport_size({'width': width, 'height': 862})
            for section in ('results', 'replay', 'ledger', 'evolution'):
                view(section)
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (locale, width, section)
            node = page.locator('.node[tabindex="0"]').bounding_box()
            assert 0 < node['x'] < width, (locale, width, node)
            assert ('Weighted tardiness' if locale == 'en' else '加权迟交调度') in text('h1')
    assert not errors, errors
    assert not external, external
    context.close()
    print('Offline browser checks passed: lineage, edits, replay, ledger, local search, '
          'import/export, tamper rejection and 40 layout checks. No network requests.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--browser', type=Path, help='Optional Chromium executable')
    parser.add_argument('--preview', type=Path, help='Optional path to write a clean app screenshot')
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True, executable_path=str(args.browser.resolve()) if args.browser else None)
        try:
            check_browser(browser, args.preview)
        finally:
            browser.close()


if __name__ == '__main__':
    main()
