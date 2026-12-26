// UI state is local to this tab. Imported evidence is rerun before it can reach a view.
const lab = window.AELab;
const { policy, audit, corpus } = lab;
const $ = css => document.querySelector(css);
const app = $('#app'), dialog = $('#dialog');
const stored = id => JSON.parse($('#' + id).textContent);
const reference = stored('reference'), timings = stored('timing'), replications = stored('replication');
const frozenStudy = stored('stress');
const current = {
  zh: navigator.language.toLowerCase().startsWith('zh'), view: 'evolution',
  report: reference, selected: lab.champion(reference).id, showAll: false, focus: false,
  sheet: 'policy', compareParent: 0, elapsed: null, source: 'reference',
  cohort: 'test', split: 'test', caseId: 'test-mixed-01', subject: 'winner',
  opponent: reference.baselines.reference, step: null, phase: 'schedule',
  ledger: 'evolution', query: '', filter: 'all', generation: 'all', page: 0, inspected: null
};
const tr = (en, zh) => current.zh ? zh : en;
const getWinner = () => lab.champion(current.report);
const isReference = () => Object.keys(reference.config).every(key => current.report.config[key] === reference.config[key]);
const esc = val => String(val).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const fmt = (n, d = 3) => n.toFixed(d);
const sign = (n, d = 3) => (n > 0 ? '+' : '') + fmt(n, d);
const pct = (n, d = 3) => n == null ? '—' : fmt(n, d) + '%';
const num = n => n.toLocaleString('en-US');
const pid = (n, arm = 'evolution') => (arm === 'evolution' ? 'E' : 'R') + String(n).padStart(4, '0');
const gene = id => current.report.evolution.log[id - 1];
const queueId = i => 'J' + String(i + 1).padStart(2, '0');
const option = (value, selected, label) => `<option value="${esc(value)}"${value === selected ? ' selected' : ''}>${esc(label)}</option>`;
const yes = state => state ? 'true' : 'false';
const active = state => state ? 'active' : '';
const disabled = state => state ? ' disabled' : '';
const badge = (label, cls = '') => `<span class="badge ${cls}">${label}</span>`;
const namesZH = { winner: '进化冠军', random: '随机搜索', tuned: '调参 ATC', insert: 'ATC + 3 次移动',
  sweep: '调参 ATC + 3 轮扫描', raw: '冠军仅排序', exact: '精确动态规划' };
const method = name => current.zh ? namesZH[name] || policy.names[name] : policy.names[name];
const familyNames = { mixed: ['Mixed', '混合'], tight: ['Tight', '紧期限'], loose: ['Loose', '宽期限'],
  cluster: ['Clustered deadlines', '成簇截止时间'], uneven: ['Uneven durations', '长短任务混合'],
  linked: ['Correlated weights', '权重与耗时相关'], long: ['Long queues', '更长队列'] };
const familyName = f => tr(...familyNames[f]);
const splitNames = { train: ['Training', '训练'], validation: ['Validation', '验证'],
  test: ['Test', '测试'], tiny: ['Tiny exact', '小规模精确解'] };
const splitName = key => tr(...splitNames[key]);
const kindNames = { founder: ['Founder', '初始规则'], random: ['Random', '随机引入'],
  mutation: ['Mutation', '变异'], crossover: ['Crossover', '交叉与变异'] };
const kindName = key => tr(...kindNames[key]);
const reasonNames = { duplicate: ['Duplicate', '重复'], bounds: ['Out of bounds', '权重越界'],
  complexity: ['Too many terms', '特征过多'], constant: ['Constant', '常数'], visit: ['Invalid sweep', '无效扫描'] };
const reason = key => tr(...reasonNames[key]);
const sweepName = code => current.zh ? ['跳过', '正序', '逆序', '高罚分', '长任务', '低权重密度', '早截止'][code] : policy.visits[code];
const icons = {
  play: '<path d="m7 4 13 8-13 8z" fill="currentColor" stroke="none"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  right: '<path d="m9 6 6 6-6 6"/>', left: '<path d="m15 6-6 6 6 6"/>',
  arrowUp: '<path d="M6 18 18 6M7 6h11v11"/>',
  down: '<path d="M12 4v16m-6-6 6 6 6-6"/>',
  book: '<path d="M12 6C9 4 4 4 2 5v14c2-1 7-1 10 1 3-2 8-2 10-1V5c-2-1-7-1-10 1Zm0 0v14"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/>',
  upload: '<path d="M12 15V3m-5 5 5-5 5 5M4 15v5h16v-5"/>',
  branch: '<circle cx="5" cy="12" r="2.5"/><circle cx="18" cy="5" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M7.5 12h2c4 0 1-7 6-7m-8 7h2c4 0 1 7 6 7"/>',
  chart: '<path d="M4 4v16h16M8 15l4-5 3 2 5-7"/>',
  replay: '<path d="M4 11a8 8 0 1 1 2 7M4 5v6h6"/><path d="m11 9 4 3-4 3z" fill="currentColor"/>',
  ledger: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 14h18M9 4v16"/>',
  close: '<path d="M5 5l14 14M19 5 5 19"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.5"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M15 5v-1H5a1 1 0 0 0-1 1v10h1"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.8-5.4 2.8 1-6.1-4.4-4.3 6.1-.9z"/>',
  check: '<path d="m4 13 5 5L20 6"/>',
  settings: '<path d="M3 7h4m4 0h10M3 17h10m4 0h4"/><circle cx="9" cy="7" r="2.2"/><circle cx="15" cy="17" r="2.2"/>',
  globe: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
  expand: '<path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6"/>',
  pin: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
  pause: '<path d="M8 6v12m8-12v12" stroke-width="4"/>',
  reset: '<path d="M4 11a8 8 0 1 1 2 7M4 5v6h6"/>',
  search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',
  code: '<path d="m8 7-5 5 5 5m8-10 5 5-5 5M14 4l-4 16"/>',
  warn: '<path d="M12 3 2 20h20L12 3zm0 6v5m0 2v.5"/>'
};
const icon = (name, size = 17) => `<svg class="icon" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
function iconButton(action, glyph, title, extra = '') {
  return `<button type="button" class="icon-btn" data-action="${action}" title="${esc(title)}" aria-label="${esc(title)}" ${extra}>${icon(glyph)}</button>`;
}
const logo = `<svg class="logo" viewBox="0 0 40 40" aria-hidden="true">
  <rect width="40" height="40" rx="11" fill="#0e5149"/>
  <g fill="none" stroke="#d3f890" stroke-width="2.4" stroke-linecap="round">
  <path d="M9 28V17L19 7M9 18H21L30 10M9 23H19L27 31"/></g>
  <g fill="#d3f890"><circle cx="9" cy="29" r="3.1"/><circle cx="19" cy="8" r="3"/>
  <circle cx="30" cy="10" r="3"/><circle cx="27" cy="31" r="3"/></g></svg>`;

let toastTimer, replayTimer, jobToken = 0;
function toast(message) {
  const node = $('#toast');
  node.textContent = message;
  node.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove('visible'), 3300);
}
function openModal(title, html, cls = '') {
  if (dialog.open) dialog.close();
  dialog.className = cls;
  dialog.innerHTML = `<div class="modal-top"><h2 id="dialog-title">${title}</h2>
    ${iconButton('close', 'close', tr('Close', '关闭'))}</div><div class="modal-body">${html}</div>`;
  dialog.setAttribute('aria-labelledby', 'dialog-title');
  dialog.showModal();
}
function closeModal() {
  if (dialog.open) dialog.close();
}
function downloadJSON(object, file) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(object) + '\n'], { type: 'application/json' }));
  link.download = file;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
function showTip(event, text) {
  const node = $('#tip');
  node.textContent = text;
  node.hidden = false;
  const { width, height } = node.getBoundingClientRect();
  node.style.left = Math.max(6, Math.min(innerWidth - width - 8, event.clientX + 13)) + 'px';
  node.style.top = (event.clientY > height + 24 ? event.clientY - height - 12 : event.clientY + 18) + 'px';
}
function hideTip() { $('#tip').hidden = true; }
function stopReplay() {
  clearInterval(replayTimer);
  replayTimer = null;
}
function resetCase() {
  current.split = 'test';
  current.subject = 'winner';
  current.opponent = current.report.baselines.reference;
  current.caseId = 'test-mixed-01';
  current.step = null;
  current.phase = 'schedule';
}
function setReport(report, source, elapsed) {
  current.report = report;
  current.selected = getWinner().id;
  current.view = 'evolution';
  current.compareParent = 0;
  current.source = source;
  current.elapsed = elapsed;
  current.showAll = false;
  current.focus = false;
  current.filter = 'all';
  current.generation = 'all';
  current.query = '';
  current.page = 0;
  current.ledger = 'evolution';
  resetCase();
  render();
}
