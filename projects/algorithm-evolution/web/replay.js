function selectedName() {
  if (typeof current.subject === 'number') return pid(current.subject);
  if (current.subject.startsWith('R')) return current.subject;
  return method(current.subject);
}

function openReplay(id, opponent, subject = 'winner') {
  stopReplay();
  closeModal();
  current.caseId = id;
  current.split = id.split('-')[0];
  current.opponent = opponent;
  current.subject = subject;
  current.step = null;
  current.phase = 'schedule';
  current.view = 'replay';
  render();
  window.scrollTo(0, 0);
}
function openExtreme(rule, worst = true, split = 'test') {
  const rows = lab.caseRows(current.report, split);
  const diff = row => row.normalized.winner - row.normalized[rule];
  rows.sort((a, b) => worst ? diff(b) - diff(a) : diff(a) - diff(b));
  openReplay(rows[0].id, rule);
}
function replayPage() {
  const { report: r, split, caseId, subject, opponent } = current;
  const data = corpus.partition(r.config.dataSeed, split);
  const isHeld = split === 'test' || split === 'tiny';
  const subjectTrial = typeof subject === 'number' || String(subject).startsWith('R');
  const original = subjectTrial ?
    (typeof subject === 'number' ? r.evolution.log[subject - 1] : r.control.log[Number(subject.slice(1)) - 1]) : null;
  const splits = original ? ['train', 'validation'].filter(key => original[key]) : ['train', 'validation', 'test', 'tiny'];
  const others = (isHeld ? Object.keys(r[split].scores) : policy.onePass).filter(k => k !== 'winner');
  if (!others.includes(opponent)) current.opponent = r.baselines.reference;
  const opponentNames = others.map(k => option(k, current.opponent, method(k))).join('');
  const selected = data.find(x => x.id === caseId);
  const snapshot = lab.replay(r, caseId, subject);
  const canReduce = split === 'test' && snapshot.cost > r.test.scores[current.opponent].costs[data.indexOf(selected)];
  const hint = subjectTrial ? tr('Only previously scored development instances are available for this candidate.',
    '此候选只能查看已评分的开发实例。') : tr('Replay reconstructs the schedule and checks its recorded cost.', '回放会重新计算调度并核验原始成本。');
  return `<div class="page-intro"><div><h1>${tr('Schedule replay', '调度回放')}</h1><p>${hint}
      ${subjectTrial ? ` <button class="text-btn" data-action="leave-trial">${tr('Return to champion', '切换到冠军')} ${icon('arrow', 14)}</button>` : ''}</p></div>
    <div class="tools">
      ${canReduce ? `<button class="primary" data-action="minimize">${icon('pin')}${tr('Reduce failure', '缩减反例')}</button>` : ''}
      <button class="secondary" data-action="save-replay">${icon('download')}${tr('Export trace', '导出回放')}</button></div></div>
    <section class="panel block replay-form">
      <label>${tr('Partition', '分区')}<select id="split">${splits.map(k => option(k, split, splitName(k))).join('')}</select></label>
      <label class="case-field">${tr('Queue', '队列')}<select id="case-id">
      ${data.map(c => option(c.id, caseId, c.id + ' · ' + c.jobs.length + tr(' jobs', ' 项任务'))).join('')}</select></label>
      <label>${tr('Compare against', '对照')}<select id="opponent">${opponentNames}</select></label>
      ${isHeld ? `<div class="tools"><button class="secondary" data-action="worst">${tr('Worst case', '最差案例')}</button>
      <button class="secondary" data-action="best">${tr('Best case', '最佳案例')}</button></div>` : ''}
    </section>
    <section class="panel block replay-main">
      <div class="block-heading"><div><h2>${familyName(selected.family)} ${badge(selected.jobs.length + tr(' jobs', ' 个任务'))}
        ${badge(icon('check', 12) + tr('Cost verified', '成本已核验'), 'positive')}</h2>
        <p>${tr('Each segment is a job. Width shows duration, orange indicates a late finish.',
          '每段表示一个任务。宽度是处理时间，橙色表示超期。')}</p></div>
        <div class="switch">
          <button data-action="schedule" aria-pressed="${yes(current.phase === 'schedule')}">${tr('Schedule', '执行顺序')}</button>
          <button data-action="moves" aria-pressed="${yes(current.phase === 'moves')}">${tr('Repair', '移动轨迹')} (${snapshot.moves.length})</button>
        </div></div>
      <div id="timeline"></div>
      <div class="player">
        ${iconButton('restart', 'reset', tr('Restart', '重置'))}
        ${iconButton('prev-step', 'left', tr('Previous step', '上一步'))}
        <button class="play-btn" data-action="play" id="play-btn"></button>
        ${iconButton('next-step', 'right', tr('Next step', '下一步'))}
        <input id="cursor" type="range" min="0" max="${current.phase === 'schedule' ? snapshot.order.length : snapshot.moves.length}" aria-label="${tr('Replay position', '回放进度')}">
        <b id="position"></b>
      </div>
    </section>
    <section class="panel block"><div id="step-detail"></div></section>`;
}

function gantt(result, label, time, highlight) {
  const segments = result.steps.map((s, i) => {
    const fraction = (s.finish - s.start) / result.duration;
    const text = queueId(s.index) + '  ·  ' + s.start + '–' + s.finish +
      '  ·  ' + tr('Due ', '截止 ') + s.due + '  ·  ' + tr('Penalty ', '罚分 ') + s.penalty;
    return `<button class="job ${s.tardiness ? 'late' : ''} ${time < s.finish ? 'future' : ''} ${highlight === s.index ? 'marked' : ''}"
      data-action="select-job" data-index="${s.index}" style="width:${100 * fraction}%" aria-label="${text}" data-hint="${text}">
      ${fraction > 0.042 ? queueId(s.index) : ''}</button>`;
  }).join('');
  const spent = result.steps.filter(s => s.finish <= time).at(-1)?.cumulative || 0;
  return `<div class="gantt-row"><div class="gantt-heading"><b>${label}</b>
    <span>${tr('Penalty', '罚分')} <b>${num(spent)}</b> / ${num(result.cost)}
    <span class="sep">·</span> ${pct(result.delay)} ${tr('delay', '迟交')}</span></div>
    <div class="gantt">${segments}<i class="playhead" style="left:${100 * time / result.duration}%"></i></div></div>`;
}

function interim(result, count) {
  const order = result.decisions.map(d => d.ranked[0].index);
  for (const move of result.moves.slice(0, count)) {
    if (order[move.from] !== move.index) throw new Error('Invalid repair trace');
    order.splice(move.to, 0, order.splice(move.from, 1)[0]);
  }
  const state = audit.assess(result.jobs, order, true);
  if (count === result.moves.length && state.cost !== result.cost) throw new Error('Repair trace disagreement');
  return { ...result, ...state, order };
}

function drawReplay() {
  if (!$('#timeline')) return;
  const { report: r, caseId, subject, opponent } = current;
  const snapshot = lab.replay(r, caseId, subject);
  const other = lab.replay(r, caseId, opponent);
  const repair = current.phase === 'moves';
  const count = repair ? snapshot.moves.length : snapshot.order.length;
  current.step = Math.max(0, Math.min(count, current.step ?? (repair ? 0 : count)));
  const k = current.step;
  const data = repair ? interim(snapshot, k) : snapshot;
  const highlight = repair ? snapshot.moves[k - 1]?.index : data.order[k - 1];
  const time = repair ? data.duration : (data.steps[k - 1]?.finish ?? 0);
  const axis = Array.from({ length: 6 }, (_, i) => `<span>${Math.round(data.duration * i / 5)}</span>`).join('');
  const title = selectedName() + (repair ? (k ? tr(' · Move ', ' · 移动 ') + k : tr(' · Initial order', ' · 初始顺序')) : '');
  const gain = other.cost - data.cost;
  $('#timeline').innerHTML = `${gantt(data, title, time, highlight)}
    ${gantt(other, method(opponent), time, highlight)}
    <div class="time-axis">${axis}</div>
    <div class="time-note"><span>${tr('Elapsed time', '已用时间')} <b>${time} / ${data.duration}</b></span>
      <span>${tr('Full penalty difference', '全程罚分差')} <b class="${gain > 0 ? 'good' : gain < 0 ? 'bad' : ''}">${sign(gain, 0)}</b>
      ${tr('(comparison − selected)', '（对照 − 所选）')}</span></div>`;
  $('#cursor').value = k;
  $('#cursor').disabled = !count;
  $('#position').textContent = k + ' / ' + count;
  $('#play-btn').innerHTML = icon(replayTimer ? 'pause' : 'play', 20);
  $('#play-btn').setAttribute('aria-label', replayTimer ? tr('Pause', '暂停') : tr('Play', '播放'));
  $('#play-btn').disabled = !count;
  $('[data-action="prev-step"]').disabled = !k;
  $('[data-action="next-step"]').disabled = k === count;
  $('[data-action="restart"]').disabled = !k;
  const rows = data.steps.map((s, i) => {
    const otherJob = other.steps.find(step => step.index === s.index);
    const idx = i + 1;
    const gain = otherJob.penalty - s.penalty;
    return `<tr class="${highlight === s.index ? 'highlight' : ''}">
      <td><button class="id-link" data-action="select-job" data-index="${s.index}">${queueId(s.index)}</button></td>
      <td>${idx}</td><td>${s.finish - s.start}</td><td>${s.weight}</td><td>${s.due}</td><td>${s.finish}</td>
      <td class="${s.tardiness ? 'bad' : ''}">${s.tardiness}</td><td><b>${s.penalty}</b></td>
      <td>${otherJob.penalty}</td><td class="${gain > 0 ? 'good' : gain < 0 ? 'bad' : ''}">${sign(gain, 0)}</td></tr>`;
  }).join('');
  const moveRows = snapshot.moves.map((m, i) => `<tr class="${i + 1 === k ? 'highlight' : ''}">
    <td><button class="id-link" data-action="move-to" data-step="${i + 1}">#${i + 1}</button></td>
    <td>${m.pass + 1}</td><td>${sweepName(policy.visits.indexOf(m.visit))}</td>
    <td>${queueId(m.index)}</td><td>${m.from + 1} → ${m.to + 1}</td><td class="good">−${m.saved}</td></tr>`).join('');
  $('#step-detail').innerHTML = repair ? `<div class="block-heading"><div><h2>${tr('Accepted moves', '已接受的移动')}</h2>
    <p>${snapshot.moves.length ? tr('Each step relocates a job and strictly reduces total penalty. Only the final schedule is scored.',
      '每一步重新插入一个任务，且严格降低总罚分。仅对最终顺序评分。') :
      tr('No improving move was accepted for this queue.', '该队列未发生有效移动。')}</p></div></div>
    <div class="overflow"><table><thead><tr>${[['Step', '步骤'], ['Pass', '轮次'], ['Visit order', '访问顺序'], ['Job', '任务'],
      ['Position', '位置'], ['Cost change', '成本变化']].map(x => `<th>${tr(...x)}</th>`).join('')}</tr></thead>
      <tbody>${moveRows}</tbody></table></div>` :
    `<div class="block-heading"><div><h2>${tr('Job ledger', '逐任务记录')}</h2>
      <p>${tr('Select a job to jump to completion. Both rows use the same time scale.',
        '点击任务可跳转到完成时刻。两行使用同一时间尺度。')}</p></div>
      <span>${data.late} / ${data.jobs.length} ${tr('late jobs', '个超期任务')}</span></div>
    <div class="overflow"><table><thead><tr>${[['Job', '任务'], ['Order', '顺序'], ['Duration', '耗时'], ['Weight', '权重'],
      ['Due', '截止'], ['Finish', '完成'], ['Late', '超期'], ['Penalty', '罚分'], ['Other penalty', '对照罚分'], ['Δ', '差值']].map(x =>
      `<th>${tr(...x)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`;
}

function setStep(step) {
  stopReplay();
  current.step = step;
  drawReplay();
}
function play() {
  if (replayTimer) return setStep(current.step);
  const max = Number($('#cursor').max);
  if (!max) return;
  if (current.step >= max) current.step = 0;
  replayTimer = setInterval(() => {
    current.step++;
    if (current.step >= max) stopReplay();
    drawReplay();
  }, 530);
  drawReplay();
}

let reducedCase = null;
function reduceFailure() {
  stopReplay();
  drawReplay();
  reducedCase = lab.minimize(current.report, current.caseId, current.opponent);
  const { reduced, kept, originalSize, attempts, margins } = reducedCase;
  const { jobs, winner, opponent, exact, neighborhood } = reduced;
  const rows = jobs.map((j, i) => `<tr>
    <td><b>${queueId(kept[i])}</b></td><td>${j.p}</td><td>${j.d}</td><td>${j.w}</td>
    <td>${winner.order.indexOf(i) + 1}</td><td>${opponent.order.indexOf(i) + 1}</td>
    <td>${sign(margins[i].gap, 0)}</td></tr>`).join('');
  openModal(tr('Reduced counterexample', '缩减后的反例'), `<div class="manual">
    <h3>${current.caseId} · ${originalSize} → ${kept.length} ${tr('jobs', '个任务')}</h3>
    <p>${tr('Removed one job at a time while preserving a strict loss. Deadlines stayed fixed. No single remaining job can be removed while keeping the loss.',
      '逐个删除任务并保留严格失败，截止时间不变。现在再删除任何一个任务，都无法保留该失败。')}</p>
    <div class="mini-metrics reduced-metrics">
      <div><span>${method('winner')}</span><b>${num(winner.cost)}</b></div>
      <div><span>${method(current.opponent)}</span><b>${num(opponent.cost)}</b></div>
      <div><span>${method('exact')}</span><b>${exact ? num(exact.cost) : tr('Over 16 jobs', '超过 16 项')}</b></div>
    </div>
    <p>${tr('Best penalty after any single reinsertion', '单次重插能达到的最低罚分')} <b>${num(neighborhood.best)}</b>.
      ${neighborhood.improving === 0 ?
        tr('An improving-only sweep cannot escape this local minimum.', '只接受改善的扫描无法跳出该局部最小值。') :
        tr('Improving moves remain after the policy stops.', '策略停止后仍然存在可改善的移动。')}</p>
    <div class="overflow"><table><thead><tr>
      ${[['Original', '原任务'], ['p', '耗时'], ['d', '截止'], ['w', '权重'], ['Rank', '位置'], ['Other rank', '对照位置'],
      ['Gap if removed', '去除后差值']].map(x => `<th>${tr(...x)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>
    <p>${attempts} ${tr('deletion probes. Gap = evolved penalty − comparator penalty. This diagnostic is excluded from the benchmark and may not be the smallest possible counterexample.',
      '次删除尝试。差值 = 冠军罚分 − 对照罚分。此诊断不计入基准结果，也不保证是全局最小反例。')}</p>
    <div class="modal-actions">
      <button class="secondary" data-action="save-reduced-trace">${icon('download', 15)}${tr('Full trace', '完整记录')}</button>
      <button class="primary" data-action="save-reduced-jobs">${icon('download', 15)}${tr('Save queue', '保存队列')}</button>
    </div></div>`, 'protocol reducer');
}
