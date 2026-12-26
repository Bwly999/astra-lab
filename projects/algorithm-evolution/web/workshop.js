// Manual edits use training cases only. They do not modify an experiment record.
let draft = null;
function editPolicy(id, arm) {
  const parent = current.report[arm].log[id - 1];
  if (!parent?.train) return;
  draft = { parent, arm, rng: corpus.stream(current.report.config.seed, 'edit/' + pid(id, arm)) };
  const fields = policy.terms.map((term, i) =>
    `<label><span>${term}</span><input type="number" min="-24" max="24" step="1" required value="${parent.genes[i]}"
      aria-label="${term}" data-gene="${i}"></label>`).join('');
  const passes = parent.genes.slice(policy.terms.length).map((id, i) =>
    `<label>${tr('Sweep', '扫描')} ${i + 1}<select data-gene="${policy.terms.length + i}">
      ${policy.visits.map((_, code) => option(code, id, sweepName(code))).join('')}</select></label>`).join('');
  openModal(tr('Edit policy', '编辑策略') + ' · ' + pid(id, arm), `<div class="editor">
    <p>${tr('Score a draft on the same 36 training queues. Your edits stay separate from the search, validation and test results.',
      '草稿仅在同样的 36 个训练队列上评分，不影响搜索、验证和测试结果。')}</p>
    <div id="edit-score" aria-live="polite"></div>
    <div id="gene-fields">
      <h3>${tr('Priority weights', '优先级权重')} <small>${tr('Up to 8 nonzero · −24 to 24', '最多 8 个非零项 · −24 到 24')}</small></h3>
      <div class="weights">${fields}</div>
      <div class="sweep-fields">${passes}</div>
    </div>
    <div class="modal-actions">
      <button class="text-btn" data-action="reset-draft">${icon('reset', 15)}${tr('Reset', '重置')}</button>
      <button class="secondary" data-action="mutate-draft">${icon('branch')}${tr('Mutate', '变异')}</button>
      <button class="primary" data-action="save-draft">${icon('download', 15)}${tr('Save genes', '保存基因')}</button>
    </div>
  </div>`, 'edit-modal');
  scoreDraft();
}
function readDraft() {
  return [...dialog.querySelectorAll('[data-gene]')].map(input => input.value === '' ? NaN : Number(input.value));
}
function writeDraft(genes) {
  for (const field of dialog.querySelectorAll('[data-gene]')) field.value = genes[Number(field.dataset.gene)];
  scoreDraft();
}
function mutateDraft() {
  const before = readDraft();
  if (policy.reject(before)) return;
  // Unlike experiment proposals, the manual button promises a visible, valid edit.
  for (let i = 0; i < 24; i++) {
    const next = policy.breed(before, null, draft.rng);
    if (!policy.reject(next) && policy.canonical(next) !== policy.canonical(before)) {
      writeDraft(next);
      return;
    }
  }
  const next = before.slice();
  next[10] = (next[10] + 1) % policy.visits.length;
  writeDraft(next);
}
function scoreDraft() {
  const genes = readDraft();
  const rejected = policy.reject(genes);
  for (const field of dialog.querySelectorAll('[data-gene]')) {
    field.classList.toggle('edited', genes[Number(field.dataset.gene)] !== draft.parent.genes[Number(field.dataset.gene)]);
  }
  for (const key of ['save-draft', 'mutate-draft']) dialog.querySelector('[data-action="' + key + '"]').disabled = !!rejected;
  const feedback = $('#edit-score');
  if (rejected) {
    feedback.innerHTML = `<p class="bad">${tr('Rejected before scoring', '评分前已拒绝')} · ${reason(rejected)}.
      ${tr('Edit a field or reset to the original policy.', '请编辑数值或恢复初始策略。')}</p>`;
    return;
  }
  const result = lab.workshop(current.report.config.dataSeed, genes, draft.parent.genes);
  const p = result.paired;
  feedback.innerHTML = `<div><small>${tr('Draft delay', '草稿迟交')}</small><b>${pct(p.mean, 4)}</b></div>
    <div><small>${tr('Parent − draft', '原策略 − 草稿')}</small><b class="${p.delta < 0 ? 'bad' : 'good'}">${sign(p.delta, 4)} pp</b></div>
    <div><small>${tr('Wins / ties / losses', '胜 / 平 / 负')}</small><b>${p.wins} / ${p.ties} / ${p.losses}</b></div>`;
}
