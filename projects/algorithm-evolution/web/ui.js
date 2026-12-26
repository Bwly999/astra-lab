const views = {
  evolution: ['Evolution', '进化树', 'branch', evolutionPage],
  results: ['Results', '实验结果', 'chart', resultsPage],
  replay: ['Replay', '调度回放', 'replay', replayPage],
  ledger: ['Ledger', '候选记录', 'ledger', ledgerPage]
};

function header() {
  const nav = Object.entries(views).map(([name, [en, zh, glyph]]) =>
    `<button class="${active(name === current.view)}" data-view="${name}" ${name === current.view ? 'aria-current="page"' : ''}>
      ${icon(glyph, 17)}${tr(en, zh)}</button>`).join('');
  return `<header><div class="wrap">
    <button class="brand" data-view="evolution">${logo}<span>Algorithm Evolution</span></button>
    <nav aria-label="${tr('Main navigation', '主导航')}">${nav}</nav>
    <div class="tools">
      <button class="plain" data-action="protocol" title="${tr('Experiment protocol', '实验方案')}" aria-label="${tr('Protocol', '方案说明')}">${icon('book')}<span>${tr('Protocol', '实验方案')}</span></button>
      <i class="vertical"></i>
      <button class="plain language" data-action="lang">${icon('globe', 16)}${tr('中文', 'English')}</button>
      ${iconButton('import', 'upload', tr('Import and verify a report', '导入并核验报告'))}
      ${iconButton('download', 'download', tr('Download run JSON', '下载本次运行 JSON'))}
    </div></div></header>`;
}

function toolbar() {
  const c = current.report.config;
  return `<div class="page-intro">
    <div><h1>${tr('Weighted tardiness', '加权迟交调度')}</h1>
      <p>${tr('Single machine', '单台机器')} <span class="sep">/</span> 36 ${tr('train', '训练')} · 24 ${tr('validation', '验证')} · 112 ${tr('test queues', '测试队列')}</p></div>
    <div class="run-tools">
      <button class="settings" data-action="configure" aria-label="${tr('Configure experiment', '配置实验')}">
       <span>${tr('Seed', '种子')} <b>${c.seed}</b></span>
       <span>${tr('Rounds', '代数')} <b>${c.generations}</b></span>
       <span>${tr('Population', '种群')} <b>${c.population}</b></span>${icon('settings', 17)}
      </button>
      <button class="primary" data-action="run">${icon('play', 18)}${tr('Run evolution', '运行进化')}</button>
    </div>
  </div>`;
}

function render() {
  hideTip();
  document.documentElement.lang = current.zh ? 'zh-CN' : 'en';
  const c = current.report.config;
  const source = current.source === 'reference' ? tr('Saved reference', '内置参考实验') :
    current.source === 'import' ? tr('Verified import', '已验证的导入') : tr('Local run', '本地运行');
  app.innerHTML = header() + `<main class="wrap">
    ${current.view === 'evolution' ? toolbar() : ''}${views[current.view][3]()}</main>
    <footer class="wrap"><div><span class="pulse"></span>${source}
      ${current.elapsed == null ? '' : ' · ' + fmt(current.elapsed / 1000, 2) + ' s'}
      <span class="sep">/</span> AE-1 <span class="sep">/</span>
      ${tr('Search seed', '搜索种子')} ${c.seed} · ${tr('Data seed', '数据种子')} ${c.dataSeed}</div>
      ${current.source === 'reference' ? '' : `<button class="text-btn" data-action="reference">${tr('Restore reference', '恢复内置实验')}</button>`}
      <button class="text-btn" data-action="download">${icon('download', 14)}${tr('Export run JSON', '导出运行 JSON')}</button></footer>`;
  if (current.view === 'evolution') drawTree();
  if (current.view === 'replay') drawReplay();
}

function configure() {
  const cfg = current.report.config;
  const input = (key, en, zh) => {
    const [min, max] = lab.bounds[key] || [0, 4294967295];
    return `<label>${tr(en, zh)}<input required name="${key}" value="${cfg[key]}" type="number" min="${min}" max="${max}" step="1">
      <small>${num(min)} – ${num(max)}</small></label>`;
  };
  openModal(tr('Configure experiment', '配置实验'), `<form id="settings-form">
    <div class="config-fields">${input('seed', 'Search seed', '搜索种子')}${input('dataSeed', 'Data seed', '数据种子')}
      ${input('generations', 'Rounds', '代数')}${input('population', 'Population', '种群大小')}</div>
    <p>${tr('The data seed fixes all four partitions. Changing only the search seed reuses the same test set.',
      '数据种子固定全部四个分区。只修改搜索种子会重复使用同一个测试集。')}</p>
    <p>${tr('Up to 1,920 proposals. Each accepted policy is scored on 36 training queues, with an equally sized random control.',
      '最多生成 1,920 个候选。每个有效策略都会在 36 个训练队列上评分，另有等量评分的随机对照组。')}</p>
    <div class="modal-actions"><button type="button" class="secondary" data-action="close">${tr('Cancel', '取消')}</button>
      <button type="submit" class="primary">${icon('play')}${tr('Run evolution', '运行进化')}</button></div>
    </form>`);
}

function protocol() {
  openModal(tr('Experiment protocol', '实验方案'), `<div class="manual">
    <h3>${tr('One machine, all jobs ready', '单机，所有任务从零时刻就绪')}</h3>
    <p>${tr('Each queue must run every job exactly once without interruption or idle time. With duration p, due date d, weight w and finish C, minimize the sum below. Finishing late is allowed.',
      '每个队列的任务都要执行且仅执行一次，不允许抢占或空闲。设耗时 p、截止时间 d、权重 w、完成时刻 C。允许超期，目标是最小化以下总罚分。')}</p>
    <pre>Σ w × max(0, C − d)</pre>
    <p>${tr('Mean delay averages 100 × penalty / (Σ p × Σ w) across queues. Differences in pp are percentage points. Every displayed score comes from an independent permutation and cost check.',
      '平均迟交为各队列 100 × 总罚分 / (Σ p × Σ w) 的平均值。pp 表示百分点。独立评分器会验证任务排列并重新计算成本。')}</p>
    <h3>${tr('How the experiment works', '实验流程')}</h3>
    <ol>
      <li>${tr('Start with five reference-inspired rules plus random policies. Score on 36 training queues. Keep the best population across all rounds.',
        '从五种常规规则的近似形式和随机策略开始，在 36 个训练队列上评分。跨代保留最好的候选。')}</li>
      <li>${tr('Use tournaments, crossover, mutation and fresh random roots. Reject duplicates, invalid weights and overlong programs. A branch links each offspring to its actual parent or parents.',
        '通过锦标赛选择、交叉、变异和随机引入产生后代。拒绝重复、越界或过长的程序。每条分支都连接真实父代。')}</li>
      <li>${tr('Validate the six best training policies on 24 fresh queues. Freeze one winner, one random-search control and a conventional comparator before generating 112 test queues.',
        '在 24 个验证队列上比较训练排名前六的策略。先固定冠军、随机对照和常规对照，再生成 112 个测试队列。')}</li>
      <li>${tr('Use subset dynamic programming on 16 separate tiny cases. Larger instances have no optimality guarantee. Synthetic data do not establish real-world performance.',
        '在另 16 个小实例上用子集动态规划求精确解。大规模实例没有最优性保证，合成数据无法证明实际性能。')}</li>
    </ol>
    <h3>${tr('Read a policy', '阅读策略')}</h3>
    <p>${tr('At time t, choose the remaining job with highest priority, breaking ties by input index. Q(x) rounds 1024x. μ is mean remaining duration. ρ is the remaining workload fraction due by halfway through the remaining time.',
      '在时刻 t 选择剩余任务中得分最高者，平局按输入顺序。Q(x) 表示将 1024x 四舍五入。μ 为剩余任务的平均耗时，ρ 为剩余时间过半之前到期的工作量占比。')}</p>
    <pre>s = max(0, d − t − p)
late = max(0, t + p − d)
b = min(1, s / μ)</pre>
    <p>${tr('At most eight priority terms, integer weights between −24 and 24. Up to three sweeps visit jobs in a chosen order and move each to its best strictly improving position. A fixed three-sweep control helps separate refinement from evolutionary selection.',
      '最多八个优先级项，权重为 −24 到 24 的整数。最多按指定顺序扫描三轮，每次移动只接受严格改善的最佳位置。三轮固定扫描对照用于区分局部改进与进化选择的作用。')}</p>
    <h3>${tr('Read the tree', '阅读进化树')}</h3>
    <p>${tr('Columns are generations, starting at 0. Height only separates branches. Survivors were admitted when first scored. The lower plot tracks the best retained training delay on an expanded vertical scale. The validation winner may differ from the final training leader.',
      '每列是一代，从 0 开始。高度仅用于分隔分支。入选表示首次评分后进入保留种群。下方曲线展示放大纵轴上的历史最低训练迟交。验证冠军与最终训练第一名可能不同。')}</p>
    <p>${tr('The entire lab runs offline. Export the report to reproduce it in the command line. Repeated runs with the same data seed do not add new evidence.',
      '实验完全在本地运行。可导出报告并用命令行复现。重复使用相同数据种子不会增加独立证据。')}</p>
    <pre>node cli.js verify report.json</pre>
    </div>`, 'protocol');
}

// Yield between measured batches so offline file URLs need no worker permissions.
async function startRun(config, imported = null) {
  stopReplay();
  closeModal();
  const token = ++jobToken;
  const before = performance.now();
  const stages = {
    setup: tr('Building training queues', '生成训练队列'), evolution: tr('Evolving policies', '进化策略'),
    control: tr('Matching random search', '等量随机搜索'), test: tr('Scoring frozen policies', '评估固定策略'),
    tiny: tr('Checking exact solutions', '核对精确解')
  };
  openModal(imported ? tr('Verifying report', '核验报告') : tr('Running experiment', '正在运行实验'),
    `<div id="progress"><p aria-live="polite"></p><progress max="1" value="0"></progress>
      <small></small></div><div class="modal-actions"><button data-action="close" class="secondary">${tr('Cancel', '取消')}</button></div>`);
  const iterator = lab.experiment(config);
  try {
    for (;;) {
      await new Promise(resolve => setTimeout(resolve, 5));
      if (token !== jobToken || !dialog.open || !$('#progress')) return;
      const { done, value } = iterator.next();
      if (done) {
        if (imported && !equalRecord(value, imported)) {
          throw new Error(tr('The report differs from the recomputed experiment.', '报告与重新计算的结果不符。'));
        }
        closeModal();
        setReport(value, imported ? 'import' : 'local', performance.now() - before);
        toast(imported ? tr('All recorded results match.', '全部记录核验通过。') :
          tr('Run complete. All schedules passed validation.', '运行完成。所有调度均通过正确性检查。'));
        return;
      }
      const i = Object.keys(stages).indexOf(value.stage);
      $('#progress p').textContent = stages[value.stage] + ' · ' + value.done + ' / ' + value.total;
      $('#progress progress').value = (i + value.done / value.total) / 5;
      $('#progress small').textContent = value.best == null ? tr('Local computation', '本地计算') :
        tr('Best training delay ', '最低训练迟交 ') + pct(value.best, 4) + ' · ' +
        num(value.evaluations) + tr(' schedules checked', ' 个已核验调度');
    }
  } catch (err) {
    closeModal();
    toast(err.message);
  }
}
function equalRecord(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every(k => Object.hasOwn(b, k) && equalRecord(a[k], b[k]));
}

$('#open-report').addEventListener('change', async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    if (file.size > 8 * 1024 * 1024) throw new Error('size');
    const data = JSON.parse(await file.text());
    if (data?.schema !== lab.schema || !data.config) throw new Error('schema');
    startRun(lab.options(data.config), data);
  } catch {
    toast(tr('Expected an AE-1 JSON report, up to 8 MiB.', '请使用最大 8 MiB 的 AE-1 JSON 报告。'));
  }
});

document.addEventListener('submit', e => {
  if (e.target.id !== 'settings-form') return;
  e.preventDefault();
  const cfg = Object.fromEntries([...new FormData(e.target)].map(([k, v]) => [k, Number(v)]));
  startRun(lab.options(cfg));
});

function go(view) {
  stopReplay();
  closeModal();
  current.view = view;
  render();
  window.scrollTo(0, 0);
}

function handleAction(el) {
  const { action, arm, rule } = el.dataset;
  const id = Number(el.dataset.id);
  const r = current.report;
  switch (action) {
    case 'lang': stopReplay(); current.zh = !current.zh; render(); break;
    case 'close': jobToken++; closeModal(); break;
    case 'protocol': stopReplay(); drawReplay(); protocol(); break;
    case 'configure': configure(); break;
    case 'workshop': editPolicy(id, arm); break;
    case 'mutate-draft': mutateDraft(); break;
    case 'reset-draft': writeDraft(draft.parent.genes); break;
    case 'save-draft': downloadJSON(readDraft(), 'policy-' + pid(draft.parent.id, draft.arm) + '.json'); break;
    case 'run': startRun(r.config); break;
    case 'reference': stopReplay(); setReport(reference, 'reference', null); break;
    case 'download': downloadJSON(r, 'ae-' + r.config.seed + '-' + r.config.dataSeed + '.json'); break;
    case 'import': $('#open-report').click(); break;
    case 'copy-policy': {
      const c = r[arm].log[id - 1];
      const fallback = () => downloadJSON(c.genes, pid(c.id, arm) + '.json');
      if (!navigator.clipboard?.writeText) fallback();
      else navigator.clipboard.writeText(JSON.stringify(c.genes))
        .then(() => toast(tr('Copied gene array.', '已复制基因数组。'))).catch(fallback);
      break;
    }
    case 'survivors': current.showAll = false; render(); break;
    case 'all-nodes': current.showAll = true; render(); break;
    case 'focus': current.focus = !current.focus; el.setAttribute('aria-pressed', yes(current.focus)); drawTree(); break;
    case 'expand': $('#lineage').classList.toggle('wide'); drawTree(); break;
    case 'champion': chooseNode(getWinner().id); break;
    case 'parent': closeModal(); chooseNode(id); break;
    case 'case-export': downloadJSON(corpus.partition(r.config.dataSeed, 'test'), 'test-cases.json'); break;
    case 'compare': openExtreme(rule); break;
    case 'case': openReplay(el.dataset.case, rule); break;
    case 'worst': case 'best': openExtreme(current.opponent, action === 'worst', current.split); break;
    case 'leave-trial': openReplay('test-mixed-01', r.baselines.reference); break;
    case 'minimize': reduceFailure(); break;
    case 'save-reduced-trace': downloadJSON(reducedCase, current.caseId + '-reduced.json'); break;
    case 'save-reduced-jobs': downloadJSON(reducedCase.reduced.jobs, current.caseId + '-jobs.json'); break;
    case 'save-replay': downloadJSON({
      selected: lab.replay(r, current.caseId, current.subject),
      comparator: lab.replay(r, current.caseId, current.opponent)
    }, current.caseId + '-trace.json'); break;
    case 'schedule': case 'moves': stopReplay(); current.phase = action; current.step = null; render(); break;
    case 'restart': setStep(0); break;
    case 'prev-step': setStep(current.step - 1); break;
    case 'play': play(); break;
    case 'next-step': setStep(current.step + 1); break;
    case 'move-to': setStep(Number(el.dataset.step)); break;
    case 'select-job': {
      const snap = lab.replay(r, current.caseId, current.subject);
      const job = Number(el.dataset.index);
      if (current.phase === 'schedule') setStep(snap.order.indexOf(job) + 1);
      else {
        const position = snap.moves.findIndex(m => m.index === job);
        if (position !== -1) setStep(position + 1);
        else toast(tr('This job was never moved directly.', '此任务从未被直接移动。'));
      }
      break;
    }
    case 'evo-log': case 'random-log':
      current.ledger = action === 'evo-log' ? 'evolution' : 'control';
      current.filter = 'all'; current.generation = 'all'; current.query = ''; current.page = 0; render(); break;
    case 'prev-page': current.page--; render(); break;
    case 'next-page': current.page++; render(); break;
    case 'inspect': {
      const c = r[current.ledger].log[id - 1];
      current.inspected = id; current.compareParent = 0;
      openModal(tr('Proposal details', '候选详情'), inspector(c, current.ledger) +
        (c.train && current.ledger === 'evolution' ? `<button class="text-btn" data-action="parent" data-id="${id}">${icon('branch')}${tr('Find in tree', '在树中定位')}</button>` : ''), 'inspect-modal');
      break;
    }
    case 'replay-policy': {
      const key = arm === 'evolution' ? id : pid(id, 'control');
      if (id === r[arm].finalists[0] && arm === 'evolution') openReplay('test-mixed-01', r.baselines.reference);
      else openReplay('train-mixed-01', r.baselines.reference, key);
      break;
    }
  }
}

document.addEventListener('click', e => {
  hideTip();
  const el = e.target.closest('[data-view], [data-action], [data-node]');
  if (!el) return;
  if (el.dataset.node) chooseNode(Number(el.dataset.node));
  else if (el.dataset.view) go(el.dataset.view);
  else handleAction(el);
});

document.addEventListener('change', e => {
  const { id, value } = e.target;
  switch (id) {
    case 'compare-parent': {
      current.compareParent = Number(value);
      const c = dialog.open ? current.report[current.ledger].log[current.inspected - 1] : gene(current.selected);
      $('#inspector').outerHTML = inspector(c, dialog.open ? current.ledger : 'evolution');
      break;
    }
    case 'split':
      current.split = value;
      current.caseId = corpus.partition(current.report.config.dataSeed, value)[0].id;
      current.opponent = value === 'tiny' ? 'exact' : current.report.baselines.reference;
      stopReplay(); current.step = null; render(); break;
    case 'case-id': current.caseId = value; stopReplay(); current.step = null; render(); break;
    case 'opponent': current.opponent = value; stopReplay(); render(); break;
    case 'gen-filter': current.generation = value; current.page = 0; render(); break;
    case 'filter': current.filter = value; current.page = 0; render(); break;
  }
});

document.addEventListener('input', e => {
  if (e.target.closest('#gene-fields')) scoreDraft();
  if (e.target.id === 'cursor') setStep(Number(e.target.value));
  if (e.target.id === 'query') {
    current.query = e.target.value;
    const at = e.target.selectionStart;
    current.page = 0;
    render();
    $('#query').focus({ preventScroll: true });
    $('#query').setSelectionRange(at, at);
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('.lineage.wide')) {
    $('#lineage').classList.remove('wide'); drawTree();
  }
  const node = e.target.closest('.node');
  if (!node || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
  e.preventDefault();
  const list = [...document.querySelectorAll('.node')];
  const here = node.getBoundingClientRect();
  const dx = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
  const dy = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
  let target, best = Infinity;
  for (const other of list) {
    const box = other.getBoundingClientRect();
    const x = box.x + box.width / 2 - here.x - here.width / 2;
    const y = box.y + box.height / 2 - here.y - here.height / 2;
    if (x * dx + y * dy <= 1) continue;
    const dist = dx ? Math.abs(x) * 4 + Math.abs(y) : Math.abs(y) + Math.abs(x) * 20;
    if (dist < best) { best = dist; target = other; }
  }
  if (target) chooseNode(Number(target.dataset.node), true);
});
document.addEventListener('pointermove', e => {
  const hint = e.target.closest('[data-hint]');
  if (hint && e.pointerType !== 'touch') showTip(e, hint.dataset.hint);
  else hideTip();
});
window.addEventListener('scroll', hideTip, true);
window.addEventListener('resize', drawTree);
dialog.addEventListener('cancel', () => jobToken++);
render();
