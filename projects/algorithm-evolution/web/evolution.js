function stats() {
  const r = current.report, ref = r.baselines.reference, p = r.test.summary.against[ref];
  const exact = r.tiny.summary.against.exact;
  const rates = [p.wins, p.ties, p.losses].map(x => 100 * x / p.n);
  const n = r.evolution.accepted;
  return `<section class="stats panel" aria-label="${tr('Experiment summary', '实验概要')}">
    <div><span>${tr('Test delay', '测试归一化迟交')}</span>
      <strong>${pct(p.mean)}</strong><small class="${p.delta > 0 ? 'good' : 'bad'}">
      ${p.reduction == null ? '—' : sign(-p.reduction, 2) + '%'} <span class="muted">${tr('vs', '对比')} ${method(ref)}</span></small></div>
    <div><span>${tr('Test wins / ties / losses', '测试胜 / 平 / 负')}</span>
      <strong class="record">${p.wins}<i>/</i>${p.ties}<i>/</i>${p.losses}</strong>
      <div class="rate" title="${esc(method(ref))}">${rates.map(x => `<i style="width:${x}%"></i>`).join('')}</div></div>
    <div><span>${tr('Scored policies', '已评分策略')}</span>
      <strong>${num(n)} <em>/ ${num(r.evolution.log.length)}</em></strong>
      <small>${num(n * 36)} ${tr('training schedules', '个训练调度结果')}</small></div>
    <div><span>${tr('Tiny exact matches', '小规模最优匹配')}</span>
      <strong>${exact.ties} <em>/ 16</em></strong>
      <div class="ticks" aria-hidden="true">${r.tiny.scores.winner.costs.map((x, i) =>
        `<i class="${x === r.tiny.scores.exact.costs[i] ? 'hit' : ''}"></i>`).join('')}</div></div>
    </section>`;
}

function ancestors(id, seen = new Set()) {
  if (seen.has(id)) return seen;
  seen.add(id);
  for (const p of gene(id).parents) ancestors(p, seen);
  return seen;
}

function lineageView() {
  const r = current.report;
  return `<article class="lineage" id="lineage">
    <div class="tree-head"><h2>${icon('branch', 20)}${tr('Evolution tree', '进化树')}</h2>
      <div class="tools">
        <div class="switch dark-switch">
          <button data-action="survivors" aria-pressed="${yes(!current.showAll)}">${tr('Survivors', '入选')}</button>
          <button data-action="all-nodes" aria-pressed="${yes(current.showAll)}">${tr('All scored', '全部评分')}</button>
        </div>
        ${iconButton('focus', 'pin', tr('Isolate selected ancestry', '聚焦所选祖先'), 'aria-pressed="' + yes(current.focus) + '"')}
        ${iconButton('expand', 'expand', tr('Expand chart', '放大图表'))}
      </div></div>
    <div class="legend"><span><i class="key selected"></i>${tr('Selected lineage', '所选谱系')}</span>
      <span><i class="key"></i>${tr('Mutation', '变异')}</span>
      <span><i class="key square"></i>${tr('Crossover', '交叉')}</span>
      <span><i class="key ring"></i>${tr('New root', '新起点')}</span></div>
    <div class="graph-scroll"><div id="tree"></div></div>
    <div class="tree-foot"><span id="tree-caption"></span>
      <button data-action="champion" class="tree-link">${icon('star', 14)} ${tr('Champion', '冠军')} ${pid(getWinner().id)}</button>
    </div></article>`;
}

// The vertical coordinate is only for routing edges. Rank is in the synchronized
// loss graph below. Parents can belong to any earlier generation, including elites.
function drawTree() {
  const host = $('#tree');
  if (!host) return;
  const r = current.report, evo = r.evolution;
  const a = ancestors(current.selected);
  const groups = evo.rounds.map(() => []);
  const visible = new Set(evo.rounds.flatMap(g => g.survivors));
  for (const c of evo.log) {
    if (!c.train) continue;
    if (current.showAll || visible.has(c.id) || a.has(c.id)) groups[c.generation].push(c);
  }
  const n = groups.length;
  const compact = host.parentElement.clientWidth < 615 && !$('#lineage').classList.contains('wide');
  const margin = compact ? 20 : 38;
  const width = Math.max(host.parentElement.clientWidth, 307, (n - 1) * (compact ? 15 : 27) + 2 * margin);
  const height = $('#lineage').classList.contains('wide') ? Math.max(380, innerHeight - 215) : 344;
  const top = 26, floor = height - 116;
  const lossTop = height - 76, lossBottom = height - 31;
  const x = i => n === 1 ? width / 2 : margin + (width - 2 * margin) * i / (n - 1);
  const position = new Map();
  const noise = id => ((id * 0.618033989) % 1);
  for (let i = 0; i < n; i++) {
    const batch = groups[i];
    const slots = batch.map(c => {
      const avg = c.parents.length ? lab.metrics.mean(c.parents.map(id => position.get(id).u)) : noise(c.id);
      const anchor = a.has(c.id) ? 0.24 + 0.35 * avg + 0.2 * noise(c.id) :
        0.75 * avg + 0.25 * noise(13 * c.id);
      return { c, anchor };
    }).sort((u, v) => u.anchor - v.anchor);
    let j = 0;
    for (const { c, anchor } of slots) {
      const u = 0.87 * (j++ + 0.5) / slots.length + 0.13 * anchor;
      position.set(c.id, { u, x: x(i), y: top + u * (floor - top) });
    }
  }
  let grid = '', dim = '', highlight = '', points = '', selected = '', focus = '';
  for (let i = 0; i < n; i++) {
    const show = width >= 23 * n || i === 0 || i === n - 1 || (i % 2 === 0 && i !== n - 2);
    grid += `<path d="M${x(i)} 9V${lossBottom}" class="tree-grid"/>
      ${show ? `<text x="${x(i)}" y="${height - 8}" text-anchor="middle">${i === 0 ? 'G0' : i}</text>` : ''}`;
  }
  for (const [id, p] of position) {
    const entry = gene(id);
    for (const parent of entry.parents) {
      const from = position.get(parent);
      const dx = (p.x - from.x) * 0.45;
      const path = `<path d="M${from.x},${from.y} C${from.x + dx},${from.y} ${p.x - dx},${p.y} ${p.x},${p.y}"/>`;
      if (a.has(id)) highlight += path;
      else dim += path;
    }
    const chosen = current.selected === id;
    const dense = groups[entry.generation].length > 18;
    const radius = chosen ? 5 : a.has(id) ? 4.1 : current.showAll || dense ? 2.45 : 3.45;
    const shape = entry.kind === 'crossover' ?
      `<rect x="-${radius}" y="-${radius}" width="${radius * 2}" height="${radius * 2}" rx="0.9" transform="rotate(45)"/>` :
      `<circle r="${radius}"/>`;
    const desc = pid(id) + ' · G' + entry.generation + ' · ' + kindName(entry.kind) +
      ' · ' + tr('Train', '训练') + ' ' + pct(entry.train.mean, 4);
    const node = `<g role="button" class="node ${a.has(id) ? 'ancestor' : ''} ${entry.parents.length ? '' : 'root-node'}"
      tabindex="${chosen ? 0 : -1}" data-node="${id}" data-hint="${desc}" aria-label="${desc}" transform="translate(${p.x},${p.y})">
      ${chosen ? '<circle class="halo" r="10"/>' : ''}${shape}<circle class="target" r="${Math.min(8, radius + 3)}"/></g>`;
    if (chosen) {
      const tx = Math.min(width - 68, Math.max(8, p.x - 30));
      const ty = p.y < 32 ? p.y + 15 : p.y - 36;
      selected = node;
      focus = `<g class="tree-tag" transform="translate(${tx},${ty})">
        <rect width="60" height="20" rx="5"/><text x="30" y="14" text-anchor="middle">${pid(id)}</text></g>`;
    }
    if (!chosen) points += node;
  }

  const rounds = evo.rounds;
  const max = rounds[0].best, min = rounds[n - 1].best;
  const bestY = value => min === max ? (lossTop + lossBottom) / 2 :
    lossTop + (max - value) * (lossBottom - lossTop) / (max - min);
  const path = rounds.map((g, i) => `${i === 0 ? 'M' : 'L'}${x(i)} ${bestY(g.best)}`).join(' ');
  const area = path + ` V${lossBottom + 1} H${x(0)}Z`;
  const g = gene(current.selected).generation;
  const trend = `<path d="M20 ${lossTop - 28}H${width - 20}" class="divider"/>
    <text x="28" y="${lossTop - 10}" class="chart-label">${tr('Best training delay', '最优训练迟交')} ↓</text>
    <text x="${width - 28}" y="${lossTop - 10}" class="chart-value" text-anchor="end">${pct(max, 4)} → ${pct(min, 4)}</text>
    <path d="${area}" fill="url(#loss-fill)"/><path d="${path}" class="loss-line"/>
    ${rounds.map((r, i) => `<g class="loss-point" role="button" data-node="${r.leader}" data-hint="G${i} · ${pid(r.leader)} · ${pct(r.best, 5)}">
       <circle cx="${x(i)}" cy="${bestY(r.best)}" r="${i === g ? 4.5 : 2.7}" fill="${i === g ? '#d4fc83' : '#76c8bd'}"/>
       <circle class="target" cx="${x(i)}" cy="${bestY(r.best)}" r="9"/></g>`).join('')}`;
  host.innerHTML = `<svg width="${width}" height="${height}" class="tree-svg ${current.focus ? 'isolate' : ''}"
    aria-label="${tr('Ancestry by generation. Use arrow keys on a node to navigate.', '按代展示祖先关系，可选中节点后用方向键浏览。')}">
    <defs><linearGradient id="loss-fill" x1="0" x2="0" y1="0" y2="1">
      <stop offset="0%" stop-color="#7fdacb" stop-opacity=".28"/><stop offset="100%" stop-color="#7fdacb" stop-opacity="0"/>
    </linearGradient></defs>
    <rect x="${x(g) - 12}" y="3" width="24" height="${floor + 4}" rx="8" class="band"/>
    ${grid}<g class="edges">${dim}</g><g class="edges selected-edges">${highlight}</g>${points}${selected}${focus}${trend}</svg>`;
  const scroller = host.parentElement;
  if (x(g) < scroller.scrollLeft || x(g) > scroller.scrollLeft + scroller.clientWidth - 14) {
    scroller.scrollLeft = x(g) - scroller.clientWidth / 2;
  }
  $('#tree-caption').textContent = (current.zh ? '第 0–' + (n - 1) + ' 代' : 'G0–' + (n - 1)) + '   ·   ' +
    num(position.size) + tr(' nodes', ' 个节点') + '   ·   ' + tr('Select a node', '点击节点查看');
}

function diffLines(c, parent) {
  const n = policy.terms.length;
  let lines = '';
  const changed = (old, now) => old !== undefined && old !== now;
  function codeRow(before, value, label, nowText, oldText) {
    if (!value && !before && label !== 'sweep') return '';
    const delta = changed(before, value);
    return `<div class="code-line ${delta ? 'change' : ''}">
      <span class="diff-mark">${delta ? '↳' : ''}</span>
      ${delta ? `<del>${oldText}</del><span>→</span>` : ''}
      <b>${nowText}</b><span>${label}</span></div>`;
  }
  for (let i = 0; i < n; i++) {
    const coeff = c.genes[i], before = parent?.genes[i];
    const show = x => x > 0 ? '+' + x : String(x);
    lines += codeRow(before, coeff, '× Q(' + policy.terms[i] + ')', show(coeff), show(before));
  }
  const passes = c.genes.slice(n).map((code, i) => {
    const old = parent?.genes[n + i];
    return `<span class="${changed(old, code) ? 'change' : ''}">${changed(old, code) ?
      `<del>${sweepName(old)}</del> ` : ''}${sweepName(code)}</span>`;
  }).join('<span class="muted">›</span>');
  return `<div class="program"><div class="comment">// ${tr('pick argmax', '优先级最大者')}</div>
    ${lines}<div class="comment">// ${tr('reinsertion order', '重插顺序')}</div>
    <div class="pass-row">${passes}</div></div>`;
}

function inspector(c, arm = 'evolution') {
  const pool = current.report[arm];
  const winner = pool.finalists[0] === c.id;
  const before = c.parents[current.compareParent] || c.parents[0];
  const parent = before ? pool.log[before - 1] : null;
  const title = pid(c.id, arm);
  const controls = c.parents.map((p, i) =>
    `<button data-action="parent" data-id="${p}" class="parent">${pid(p)} ${icon('arrowUp', 12)}</button>`).join('');
  return `<aside class="panel inspector" id="inspector">
    <div class="inspector-title"><div><span class="eyebrow">${tr('Policy inspector', '策略检查器')}</span>
      <h2>${title} ${winner ? badge(icon('star', 12) + tr('Champion', '冠军'), 'positive') :
        c.rejected ? badge(reason(c.rejected), 'negative') : c.validation ? badge(tr('Finalist', '入围')) : ''}</h2></div>
      ${iconButton('copy-policy', 'copy', tr('Copy policy JSON', '复制策略 JSON'), `data-id="${c.id}" data-arm="${arm}"`)}</div>
    <div class="origin">${arm === 'evolution' ? 'G' + c.generation + ' · ' : ''}${kindName(c.kind)} ${controls ? icon('left', 12) + controls : ''}</div>
    <div class="mini-metrics">
      <div><span>${tr('Train', '训练')}</span><b>${pct(c.train?.mean, 4)}</b></div>
      <div><span>${tr('Validation', '验证')}</span><b>${pct(c.validation?.mean, 4)}</b></div>
      <div><span>${tr('Test', '测试')}</span><b>${winner ? pct(current.report.test.scores[arm === 'evolution' ? 'winner' : 'random'].mean, 4) : '—'}</b></div>
    </div>
    <div class="program-head"><strong>${tr('Policy', '策略代码')}</strong>
    ${c.parents.length === 2 ? `<label>${tr('Diff vs', '对比')} <select id="compare-parent" aria-label="${tr('Diff parent', '对比父代')}">
      ${c.parents.map((p, i) => option(i, current.compareParent, pid(p))).join('')}</select></label>` :
      parent ? `<span>${tr('Diff vs', '对比')} ${pid(parent.id)}</span>` : `<span>${c.active} ${tr('active genes', '个有效基因')}</span>`}
    </div>
    ${diffLines(c, parent)}
    <div class="inspector-footer">
      ${c.rejected ? `<span class="bad">${tr('Rejected before scoring', '评分前已拒绝')}</span>` :
        `<button class="secondary" data-action="workshop" data-id="${c.id}" data-arm="${arm}">${icon('settings', 15)}${tr('Edit policy', '编辑策略')}</button>
        <button class="secondary" data-action="replay-policy" data-id="${c.id}" data-arm="${arm}">
        ${icon('replay')}${tr('Replay', '回放')}</button>`}
    </div></aside>`;
}

function evolutionPage() {
  const r = current.report;
  const pair = r.test.summary.against.random;
  const rival = r.test.summary.against.sweep;
  return `${stats()}<section class="explore">${lineageView()}${inspector(gene(current.selected))}</section>
    <section class="compare-note">
      ${icon('info', 19)}<div><strong>${tr('Matched controls', '匹配预算的对照实验')}</strong>
      ${tr('Evolved delay vs random search', '冠军迟交对比随机搜索')} <b>${sign(-pair.delta, 4)} pp</b>
      <span class="sep">·</span> ${tr('vs fixed sweeps', '对比固定扫描')} <b>${sign(-rival.delta, 4)} pp</b>.
      ${tr('Lower is better.', '越低越好。')}</div>
      <button class="text-btn" data-view="results">${tr('All results', '全部结果')} ${icon('arrow', 15)}</button>
    </section>`;
}
function chooseNode(id, viaKey = false) {
  if (!gene(id)?.train) return;
  current.selected = id;
  current.compareParent = 0;
  current.view = 'evolution';
  hideTip();
  if (!$('#tree')) render();
  else {
    $('#inspector').outerHTML = inspector(gene(id));
    drawTree();
  }
  const point = $('.node[tabindex="0"]');
  if (viaKey) point.focus({ preventScroll: true });
  const frame = $('.graph-scroll');
  const x = point.getBoundingClientRect().left - frame.getBoundingClientRect().left;
  if (x < 12 || x > frame.clientWidth - 24) frame.scrollLeft += x - frame.clientWidth / 2;
}
