// Browser-only test harness. The game never imports this module.
const { chromium, firefox, webkit } = require('playwright');
const path = require('node:path');
const fs = require('node:fs');
const root = path.join(__dirname, '..');
const payload = fs.readFileSync(path.join(root, 'index.html'));
const reports = path.resolve(process.env.REPORTS_DIR || path.join(root, 'reports'));
fs.mkdirSync(reports, { recursive: true });
const name = process.env.BROWSER || 'chromium';
const browserType = { chromium, firefox, webkit }[name];
const options = { headless: true, timeout: 20000 };
if (process.env.BROWSER_EXECUTABLE) options.executablePath = process.env.BROWSER_EXECUTABLE;
else if (name === 'chromium' && fs.existsSync('/usr/bin/chromium')) options.executablePath = '/usr/bin/chromium';
const ORIGIN = 'https://intelligence-epoch.test/';
const KEY = 'intelligence-epoch.v1';
const errors = [],
  requests = [];
async function context(browser, size = [1366, 820], touch = false, deviceScaleFactor = 1) {
  const settings = {
    viewport: { width: size[0], height: size[1] },
    hasTouch: touch,
    locale: 'zh-CN',
    acceptDownloads: true,
    deviceScaleFactor,
  };
  if (name !== 'firefox') settings.isMobile = touch;
  const c = await browser.newContext(settings);
  c.on('page', p => {
    p.on('pageerror', e => {
      errors.push(e.message);
      console.error('JS error', e.stack);
    });
    p.on('console', m => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 250));
    });
  });
  await c.route('**/*', r => {
    if (r.request().url() === ORIGIN) return r.fulfill({ contentType: 'text/html; charset=utf-8', body: payload });
    requests.push(r.request().url());
    return r.abort();
  });
  return c;
}

async function launch() {
  const browser = await browserType.launch(options);
  console.log('RUN', name, browser.version());
  return browser;
}
module.exports = { launch, context, reports, ORIGIN, KEY, errors, requests, payload, name };
