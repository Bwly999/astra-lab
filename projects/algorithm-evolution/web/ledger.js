const pageLength = 14;
function ledgerStatus(c, arm) {
  const result = current.report[arm];
  if (c.rejected) return badge(reason(c.rejected), 'negative');
  if (c.id === result.finalists[0]) return badge(tr('Champion', '冠军'), 'positive');
  if (c.validation) return badge(tr('Finalist', '入围'), 'positive');
  if (arm === 'evolution' && result.rounds[c.generation].survivors.includes(c.id)) {
    return badge(tr('Survived round', '本代入选'));
  }
  return badge(tr('Eliminated', '已淘汰'), 'neutral');
}
function ledgerPage() {
  const r = current.report, arm = current.ledger, pool = r[arm];
  const ref = r.baselines.records[r.baselines.reference].train.mean;
  const profiles = new Map(), repeated = new Map();
  for (const c of pool.log) {
    if (!c.train) continue;
    const key = c.train.costs.join(',');
    if (profiles.has(key)) repeated.set(c.id, profiles.get(key));
    else profiles.set(key, c.id);
  }
  const g = current.generation === 'all' ? null : pool.rounds[Number(current.generation)];
  const options = [
    ['all', tr('All proposals', '全部提议')], ['rejected', tr('Rejected', '已拒绝')],
    ['finalists', tr('Finalists', '入围')], ['worse', tr('Worse than comparator', '弱于对照')],
    ['repeat', tr('Repeated cost vector', '重复成本向量')],
    ['crossover', tr('Crossover', '交叉')], ['mutation', tr('Mutation', '变异')]
  ];
  const query = current.query.toUpperCase().trim();
  const list = pool.log.filter(c => {
    if (query && !pid(c.id, arm).includes(query)) return false;
    if (g && c.generation !== g.generation) return false;
    switch (current.filter) {
      case 'all': return true;
      case 'rejected': return !!c.rejected;
      case 'repeat': return repeated.has(c.id);
      case 'finalists': return !!c.validation;
      case 'worse': return c.train && c.train.mean > ref;
      default: return c.kind === current.filter;
    }
  });
  const total = Math.max(1, Math.ceil(list.length / pageLength));
  current.page = Math.min(total - 1, Math.max(0, current.page));
  const rows = list.slice(current.page * pageLength, (current.page + 1) * pageLength).map(c =>
    `<tr><td><button class="id-link" data-action="inspect" data-id="${c.id}">${pid(c.id, arm)} ${icon('arrowUp', 13)}</button></td>
    ${arm === 'evolution' ? `<td>G${c.generation}</td>` : ''}
    <td>${kindName(c.kind)}</td>
    <td>${c.parents.length ? c.parents.map(p => pid(p)).join(' + ') : '—'}</td>
    <td>${pct(c.train?.mean, 4)}</td><td>${pct(c.validation?.mean, 4)}</td>
    <td>${ledgerStatus(c, arm)}${current.filter === 'repeat' ?
       `<small> = ${pid(repeated.get(c.id), arm)}</small>` : ''}${c.duplicateOf ? `<small> = ${pid(c.duplicateOf, arm)}</small>` : ''}</td></tr>`).join('');
  const rejected = pool.log.length - pool.accepted;
  return `<div class="page-intro"><div><h1>${tr('Proposal ledger', '候选记录')}</h1>
    <p>${tr('Every attempt in creation order. An em dash means no evaluation was run.', '按生成次序列出所有提议。破折号表示未进行对应评估。')}</p></div>
    <div class="switch"><button data-action="evo-log" aria-pressed="${yes(arm === 'evolution')}">${tr('Evolution', '进化')}</button>
      <button data-action="random-log" aria-pressed="${yes(arm === 'control')}">${tr('Random control', '随机对照')}</button></div></div>
    <section class="panel block ledger">
      <div class="block-heading"><div class="ledger-counts">
      <span><b>${num(pool.log.length)}</b> ${tr('proposed', '提议')}</span>
      <span><b>${num(pool.accepted)}</b> ${tr('scored', '已评估')}</span>
      <span><b>${num(rejected)}</b> ${tr('rejected', '拒绝')}</span>
      <span title="${tr('Different vectors of 36 raw training costs', '36 个训练成本组成的不同向量')}"><b>${num(profiles.size)}</b> ${tr('cost profiles', '种成本向量')}</span></div>
      <div class="tools">
        <label class="search">${icon('search', 15)}<input id="query" type="search" maxlength="10" value="${esc(current.query)}" placeholder="${tr('Policy ID', '策略 ID')}" aria-label="${tr('Policy ID', '策略 ID')}"></label>
        ${arm === 'evolution' ? `<select aria-label="${tr('Generation', '世代')}" id="gen-filter">
          ${option('all', current.generation, tr('All rounds', '全部世代'))}
          ${pool.rounds.map(x => option(String(x.generation), current.generation, 'G' + x.generation)).join('')}</select>` : ''}
        <select aria-label="${tr('Filter proposals', '筛选提议')}" id="filter">${options.filter(([v]) => arm === 'evolution' || !['crossover', 'mutation'].includes(v)).map(([v, label]) => option(v, current.filter, label)).join('')}</select>
      </div></div>
      ${g ? `<div class="round-summary"><b>G${g.generation}</b>
        <span>${tr('Scored', '已评分')} ${g.accepted} / ${r.config.population}</span>
        <span>${tr('New entrants', '本代入选')} ${g.survivors.filter(i => gene(i).generation === g.generation).length}</span>
        <span>${tr('Batch median', '本代中位数')} ${pct(g.median, 4)}</span>
        <span>${tr('Leader', '历史最优')} <button class="id-link" data-action="inspect" data-id="${g.leader}">${pid(g.leader)} ${pct(g.best, 4)}</button></span>
      </div>` : ''}
      ${current.filter === 'repeat' ? `<p class="footnote">${tr('These policies reproduce all 36 costs of an earlier policy. Equal costs do not imply identical schedules.',
        '这些策略重现了先前某一策略的全部 36 个训练成本。成本相同不一定意味着顺序相同。')}</p>` : ''}
      <div class="overflow"><table><thead><tr><th>${tr('Policy', '策略')}</th>${arm === 'evolution' ? `<th>${tr('Round', '世代')}</th>` : ''}
        <th>${tr('Origin', '来源')}</th><th>${tr('Parents', '父代')}</th><th>${tr('Train ↓', '训练 ↓')}</th>
        <th>${tr('Validation ↓', '验证 ↓')}</th><th>${tr('Outcome', '结果')}</th></tr></thead>
      <tbody>${rows}</tbody></table>
      ${list.length ? '' : `<div class="empty">${tr('No matching proposals.', '没有匹配的提议。')}</div>`}</div>
      <div class="pager"><span>${num(list.length)} ${tr('proposals', '个提议')}</span><div class="tools">
        ${iconButton('prev-page', 'left', tr('Previous page', '上一页'), disabled(current.page === 0))}
        <span>${current.page + 1} / ${total}</span>
        ${iconButton('next-page', 'right', tr('Next page', '下一页'), disabled(current.page >= total - 1))}</div></div>
    </section>`;
}
