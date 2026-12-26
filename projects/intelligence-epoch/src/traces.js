import { TRIAL_SECONDS, TRIAL_SAMPLE } from './compare.js';
import { btn, row, paragraph, fmt, block, notice } from './format.js';

// Charts use samples of the same bounded queues as the actual game.
// A scrub only reads a snapshot. It never adds time to a player's save.
export const TRACE_COLORS = ['#93acd1', '#6fe1ba', '#70c7ff', '#c09eff'];
export const TRACE_FIELDS = [
  ['候选', 'proposals', '服务反馈和训练都会产生候选。十倍只改变候选生成的系数，电力和改良也在影响总量。'],
  ['实测', 'experiments', '先消耗实验能力把候选做成原型。完成实测后，原型进入等待验证的队列。'],
  ['通过', 'verified', '每个方案都要复核。守望线把资源留给评测，可能比更快的分支通过更多原型。'],
  ['改良', 'improvement', '验证通过的方案贡献积分。供电和验证越充足，更多候选就越有利于选优。'],
  ['积压', 'waiting', '两条队列中尚未完成的候选和原型。曲线变平也可能是队列已满，切到「淘汰」核对。'],
  ['淘汰', 'dropped', '两条队列溢出时被舍弃的方案总数。试着用同样的改造点数提升评测或电力。'],
];

function plot(traces, key, label, cursor) {
  const peak = Math.max(1, ...traces.flatMap(v => v.samples.map(p => p[key])));
  const tick = 10 ** Math.floor(Math.log10(peak));
  const top = (Math.ceil((peak / tick) * 4) * tick) / 4;
  const x = t => (41 + (300 * t) / TRIAL_SECONDS).toFixed(2);
  const y = n => (158 - (139 * n) / top).toFixed(2);
  const axis = (px, py, value, align = 'middle') =>
    '<text x="' + px + '" y="' + py + '" text-anchor="' + align + '">' + value + '</text>';
  let grid = '';
  for (let j = 0; j <= 4; j++) {
    const height = (top * j) / 4;
    const yy = y(height);
    grid += '<path d="M41 ' + yy + 'H341"/>' + axis(34, +yy + 3.5, fmt(height, 1), 'end');
  }
  for (let sec = 0; sec <= TRIAL_SECONDS; sec += 60) {
    const xx = x(sec);
    grid += '<path d="M' + xx + ' 19V158"/>' + axis(xx, 178, sec);
  }
  const pointerX = x(cursor * TRIAL_SAMPLE);
  const dashes = ['3 4', '9 3', '1 3', 'none'];
  const lines = traces.map(({ samples }, j) => {
    const coords = samples.map(point => x(point.second) + ',' + y(point[key])).join(' ');
    return (
      '<polyline stroke="' + TRACE_COLORS[j] + '" stroke-dasharray="' + dashes[j] + '" points="' + coords + '"/>'
    );
  });
  const points = traces.map(
    ({ samples }, j) =>
      '<circle cx="' + pointerX + '" cy="' + y(samples[cursor][key]) + '" r="3.5" fill="' + TRACE_COLORS[j] + '"/>'
  );
  return (
    '<svg viewBox="0 0 366 190" class="trial-chart" role="img" aria-label="虚构推演，四条时间线在 360 秒内的' +
    label +
    '变化。当前时刻的读数列在下方。">' +
    '<g class="chart-grid">' +
    grid +
    '</g>' +
    '<g stroke-width="2.2" stroke-linecap="round" fill="none">' +
    lines.join('') +
    '</g>' +
    '<path stroke="#eaffff" stroke-width="1" d="M' +
    pointerX +
    ' 12V164"/>' +
    '<g stroke="#101a2d" stroke-width="1.4">' +
    points.join('') +
    '</g></svg>'
  );
}

export function tracePage(d) {
  const { metric, trace, cursor } = d;
  const [label, key, help] = TRACE_FIELDS[metric];
  const now = cursor * TRIAL_SAMPLE,
    max = trace[0].samples.length - 1;
  const choices = TRACE_FIELDS.map(([title], j) =>
    btn('metric:' + j, title, 'pick ' + (j === metric ? 'on' : ''), 'aria-pressed="' + (j === metric) + '"')
  ).join('');
  const chart = plot(trace, key, label, cursor);
  const markers = trace
    .map(({ samples, name }, j) => {
      const point = samples[cursor];
      return (
        '<div class="chart-value" style="--tint:' +
        TRACE_COLORS[j] +
        '"><span>' +
        name +
        '</span><b class="num">' +
        point[key].toFixed(1) +
        '</b></div>'
      );
    })
    .join('');
  const a = trace[3].samples[cursor];
  const legend =
    '跃迁线在第 ' +
    now +
    ' 秒有 ' +
    fmt(a.proposals) +
    ' 个累计候选。通过 ' +
    fmt(a.verified) +
    '，积压 ' +
    fmt(a.waiting) +
    '，淘汰 ' +
    fmt(a.dropped) +
    '。';
  return [
    '实验曲线 · 虚构推演',
    block(
      '<div class="g3 metric-grid">' +
        choices +
        '</div>' +
        chart +
        row(
          '<b>' + (key === 'waiting' ? '当前' : '累计') + label + '</b>',
          '<b class="num mint" id="sample-time">' + now + ' / ' + TRIAL_SECONDS + ' 秒</b>'
        ) +
        '<input type="range" min="0" max="' +
        max +
        '" step="1" value="' +
        cursor +
        '" id="trace-slider" aria-label="回看实验时刻，每格 6 秒">' +
        '<div class="g2">' +
        markers +
        '</div>'
    ) +
      block(
        notice(legend, 'ok') +
          paragraph(help) +
          paragraph('拖动滑杆回看。每 6 个游戏秒采样一次。配额可拆分，显示有舍入。') +
          btn('back', '返回调整设备', 'softbtn wide mt')
      ),
  ];
}
