function resultsPage() {
  const r = current.report, summary = r.test.summary;
  const ref = r.baselines.reference, primary = summary.against[ref];
  const timing = isReference();
  const byScore = Object.entries(r.test.scores).sort((a, b) => a[1].mean - b[1].mean);
  const slowest = Math.max(...byScore.map(([, p]) => p.mean));
  const tags = {
    winner: tr('Selected policy', '所选策略'), random: tr('Equal evaluations', '评分次数相同'),
    sweep: tr('Same sweep cap', '扫描上限相同'), raw: tr('Ablation', '消融'),
    insert: tr('3 steepest moves', '3 次最优移动')
  };
  tags[ref] = tr('Validation pick', '验证集选中');
  const rows = byScore.map(([name, score]) => {
    const pair = summary.against[name];
    return `<tr class="${name === 'winner' ? 'highlight' : ''}">
      <td><b>${method(name)}</b>${tags[name] ? badge(tags[name]) : ''}</td>
      <td class="bar-cell"><span class="bar"><i style="width:${slowest ? 100 * score.mean / slowest : 0}%"></i></span>
        <b>${pct(score.mean, 4)}</b></td>
      <td class="${pair.delta > 0 ? 'good' : pair.delta < 0 ? 'bad' : ''}">${name === 'winner' ? '—' : sign(pair.delta, 4)}</td>
      <td>${name === 'winner' ? '—' : [pair.wins, pair.ties, pair.losses].join(' / ')}</td>
      ${timing ? `<td>${timings.timing[name].median.toFixed(2)} µs</td>` : ''}
      <td>${name === 'winner' ? '' : `<button class="text-btn" data-action="compare" data-rule="${name}">${tr('Explore', '比较')} ${icon('arrowUp', 14)}</button>`}</td></tr>`;
  }).join('');
  const familyRows = Object.entries(summary.families).map(([key, pair]) =>
    `<tr><td><b>${familyName(key)}</b>${corpus.shifted.includes(key) ? badge(tr('Unseen', '新结构'), 'positive') : ''}</td>
    <td>${pct(pair.mean, 4)}</td><td>${pct(pair.otherMean, 4)}</td>
    <td class="${pair.delta >= 0 ? 'good' : 'bad'}">${sign(pair.delta, 4)}</td>
    <td>${pair.wins} / ${pair.ties} / ${pair.losses}</td></tr>`).join('');
  const losses = lab.caseRows(r).filter(row => row.raw.winner > row.raw[ref])
    .sort((a, b) => (b.normalized.winner - b.normalized[ref]) - (a.normalized.winner - a.normalized[ref]));
  const tiny = lab.caseRows(r, 'tiny').filter(c => c.raw.winner !== c.raw.exact);
  const examples = (rows, opponent) => rows.length ? rows.map(row =>
    `<button class="loss-example" data-action="case" data-case="${row.id}" data-rule="${opponent}">
      <span>${row.id}</span><b>${num(row.raw.winner)} <small>vs</small> ${num(row.raw[opponent])}</b>${icon('arrowUp', 15)}</button>`).join('') :
    `<p>${tr('No losses observed in this group.', '此组未观察到失败。')}</p>`;
  const repRows = replications.rows.map(row => `<tr class="${row.seed === r.config.seed ? 'highlight' : ''}">
    <td>${row.seed}</td><td>${pid(row.id)}</td><td>${pct(row.test, 4)}</td>
    ${[row.againstReference, row.againstSweeps, row.againstRandom].map(p =>
    `<td class="${p.delta < 0 ? 'bad' : 'good'}">${sign(p.delta, 4)}</td>`).join('')}</tr>`).join('');
  return `<div class="page-intro"><div><h1>${tr('Held-out results', '保留集结果')}</h1>
    <p>${tr('112 test queues across seven families. Every method sees the same jobs.', '七类共 112 个测试队列。所有方法使用完全相同的任务。')}</p></div>
    <button class="secondary" data-action="case-export">${icon('download')}${tr('Export cases', '导出队列')}</button></div>
    <section class="outcomes panel">
      <div><span>${method(ref)} − ${method('winner')}</span><strong>${sign(primary.delta, 4)} <em>pp</em></strong>
      <small>${tr('Paired 95% CI', '配对 95% 区间')} [${summary.ci.map(x => fmt(x, 4)).join(', ')}]</small></div>
      <div><span>${tr('Familiar structures', '熟悉结构')}</span><strong>${sign(summary.known.delta, 4)} <em>pp</em></strong>
      <small>48 ${tr('new queues · 3 families', '个新队列 · 3 类')}</small></div>
      <div><span>${tr('Unseen structures', '未见结构')}</span><strong>${sign(summary.unseen.delta, 4)} <em>pp</em></strong>
      <small>64 ${tr('new queues · 4 families', '个新队列 · 4 类')}</small></div>
    </section>
    <section class="panel block">
      <div class="block-heading"><div><h2>${tr('Method comparison', '算法比较')}</h2>
        <p>${tr('Mean delay is normalized per queue. Positive differences favor the evolved policy.', '每个队列分别归一化后取平均。差值为正表示进化策略表现更好。')}</p></div>
      ${badge('ATC k = ' + r.baselines.k, 'positive')}</div>
      <div class="overflow"><table><thead><tr><th>${tr('Method', '方法')}</th><th>${tr('Mean delay ↓', '平均迟交 ↓')}</th>
      <th>${tr('Minus evolved (pp)', '减去冠军 (百分点)')}</th><th>${tr('Evolved W / T / L', '冠军 胜 / 平 / 负')}</th>
      ${timing ? `<th>${tr('Time / queue', '单队列用时')}</th>` : ''}<th></th></tr></thead>
      <tbody>${rows}</tbody></table></div>
      <p class="footnote">${timing ? tr('Recorded in Node, median of 15 batch averages including schedule checks. Timing varies by device.',
        'Node 环境实测，15 批次平均用时的中位数，包含正确性检查。不同设备结果会有差异。') :
        tr('For timing on this configuration, export JSON and run node cli.js bench --file report.json.',
          '要测量此配置，请导出 JSON 后运行 node cli.js bench --file report.json。')}
        ${tr('Random search scores exactly as many policies as evolution. Sweep counts are capped, not equal wall times.',
          '随机搜索与进化评分次数相同。扫描次数有相同的上限，实际耗时不同。')}</p>
    </section>
    <div class="result-grid">
      <section class="panel block"><div class="block-heading"><div>
        <h2>${tr('By queue structure', '按队列结构分类')}</h2><p>${tr('16 cases each. Reference chosen on validation.', '每类 16 个实例。对照算法由验证集选出。')}</p>
      </div></div>
      <div class="overflow"><table><thead><tr><th>${tr('Family', '类型')}</th><th>${method('winner')}</th><th>${method(ref)}</th><th>Δ pp</th>
        <th>${tr('W / T / L', '胜 / 平 / 负')}</th></tr></thead><tbody>${familyRows}</tbody></table></div>
      <p class="footnote">${tr('2,000 paired bootstrap draws, resampled within each family. This interval omits search-seed and real-world uncertainty.',
        '按类型分层做 2,000 次配对自助重采样。区间不包括搜索种子或现实数据分布的不确定性。')}</p></section>
      <section class="panel block examples"><div class="block-heading"><div><h2>${tr('Failure cases', '失败实例')}</h2>
        <p>${tr('Raw penalty vs', '原始罚分对比')} ${method(ref)} · ${losses.length} ${tr('losses', '次失败')}</p></div></div>
        <div class="example-list">${examples(losses, ref)}</div>
        <h3>${tr('Missed exact optima', '未达到精确最优')}</h3>
        <div class="example-list">${examples(tiny, 'exact')}</div>
        <p class="footnote">${tr('Only the 16 tiny queues have exact certificates.', '只有 16 个小规模实例有精确最优解。')}</p>
      </section>
    </div>
    ${timing ? `<section class="panel block"><div class="block-heading"><div><h2>${tr('Search-seed sensitivity', '不同搜索种子的敏感性')}</h2>
      <p>${tr('Five preselected seeds on the same dataset. Seed 73 remains the primary run.', '在同一数据集上使用五个预选种子。主实验固定种子为 73。')}</p></div></div>
      <div class="overflow"><table><thead><tr><th>${tr('Seed', '种子')}</th><th>${tr('Policy', '策略')}</th><th>${tr('Test delay', '测试迟交')}</th>
        <th>Δ ${method(ref)} (pp)</th><th>Δ ${tr('fixed sweeps', '固定扫描')} (pp)</th><th>Δ ${tr('random', '随机搜索')} (pp)</th></tr></thead>
      <tbody>${repRows}</tbody></table></div>
      <p class="footnote">${tr('All differences are comparator minus evolved. These are repeated searches, not five independent test sets.',
        '所有差值均为对照减去冠军。这是五次重复搜索，共用同一个测试集。')}</p></section>${stressView()}` : ''}`;
}

function stressView() {
  const ref = frozenStudy.reference;
  const rows = [...frozenStudy.bySeed, { seed: tr('Combined', '汇总'), scores: null }].map(item => {
    const mean = name => item.scores ? item.scores[name].mean : frozenStudy.overall[name].otherMean;
    return `<tr class="${item.scores ? '' : 'highlight'}"><td>${item.seed}</td>
      ${['winner', ref, 'sweep', 'random'].map(key => `<td>${pct(mean(key), 4)}</td>`).join('')}</tr>`;
  }).join('');
  return `<section class="panel block"><div class="block-heading"><div><h2>${tr('Frozen policy replication', '冻结策略复测')}</h2>
    <p>${tr('896 additional queues, sampled after the main experiment. No further tuning. Mean normalized delay, lower is better.',
      '主实验完成后新增 896 个队列，不再调参。表中为平均归一化迟交，越低越好。')}</p></div></div>
    <div class="overflow"><table><thead><tr><th>${tr('Data seed', '数据种子')}</th>
      ${['winner', ref, 'sweep', 'random'].map(name => `<th>${method(name)}</th>`).join('')}</tr></thead>
      <tbody>${rows}</tbody></table></div>
    <p class="footnote">${tr('The evolved rule beat the tuned single pass but had higher delay than both matched controls. All datasets use the same seven generators.',
      '进化策略优于调参后的单轮调度，但迟交高于两种匹配预算的对照。全部数据沿用相同的七种生成器。')}</p></section>`;
}
