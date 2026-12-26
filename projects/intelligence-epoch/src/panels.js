import { ERAS, FUTURE } from './eras.js';
import {
  MACHINES,
  stationName,
  UNITS,
  EVENTS,
  BADGES,
  PROFILES,
  MODULES,
  TRACKS,
  FUTURES,
  LEGACIES,
  DERIVATIVES,
} from './catalog.js';
import {
  flow,
  targets,
  eta,
  progress,
  stepName,
  levelCost,
  maxLevel,
  has,
  moduleOn,
  canLoop,
  reward,
  legacyCost,
  projected,
  orderEra,
} from './engine.js';
import { icon, pix } from './icons.js';
import {
  byId,
  pad,
  fmt,
  percent,
  signed,
  pctBar,
  spanTime,
  clockText,
  btn,
  pill,
  track,
  row,
  heading,
  block,
  tile,
  paragraph,
  onMark,
  toggle,
  picks,
  token,
  portrait,
  html,
} from './format.js';

export const TABS = [
  ['设施', 'building'],
  ['调度', 'flow'],
  ['自动', 'auto'],
  ['年鉴', 'book'],
  ['回声', 'echo'],
];
export const speedChoices = [1, 2, 4, 8];
const allDone = s => s.levels.every(n => n === maxLevel(s));
const tags = ['采集', '运算', '训练', '复核', '服务', '供电'];
const hints = [
  '样本不足，补充数据流量',
  '算力紧张，提升运算能力',
  '训练台满载，可以扩容',
  '复核较慢，提升评测能力',
  '推理繁忙，增加服务',
  '电力不足，设备正在降频',
];
export const bottleneck = (s, f) => (allDone(s) ? '本章设备已满级' : hints[f.constraint]);
export const navButton = (id, caption, active, dot = false) =>
  btn(
    'tab:' + id,
    icon(TABS[id][1], 18) + '<span>' + caption + '</span>' + (dot ? '<i class="notify"></i>' : ''),
    active ? 'on' : '',
    'aria-pressed="' + active + '"'
  );
export const paidUp = (s, i) => s.cash >= levelCost(s, i) && levelCost(s, i) > 0;
export const workTitle = s => (s.won ? '星海巡航 ' + (s.orbit + 1) : ERAS[s.era].title);
export const futureLabel = i => (i < FUTURE ? '史实' : '虚构');
export const taskReady = s => progress(s) >= 1;
export function chipCost(s, i) {
  const n = levelCost(s, i);
  if (!n) return '<span class="cost maxed">本章满级</span>';
  return btn(
    'buy:' + i,
    icon('up', 16) + pix('cash', 17) + fmt(n, 0),
    'cost' + (n >= 1000 ? ' wide-price' : ''),
    'style="--p:' +
      pctBar(s.cash / n) +
      '" aria-label="升级' +
      stationName(s, i) +
      '，需 ' +
      n +
      ' 经费" ' +
      (s.cash < n ? 'disabled' : '')
  );
}

export function paintResources(s, f) {
  const cells = UNITS.map((u, i) => {
    const rate = f[u.id],
      amount = s[u.id];
    const capped =
      (u.cap && amount >= u.cap * f.b - 1e-6 && rate >= -1e-6) ||
      (i === 2 && amount >= targets(s).k * 1.8 + 1 - 1e-6) ||
      (i === 3 && amount >= 1e14);
    const stopped = s.paused;
    const full = capped || stopped;
    const rateLabel = stopped ? '已暂停' : capped ? (i === 2 ? '待投入' : '仓已满') : signed(rate) + '/s';
    return btn(
      'unit:' + i,
      pix(u.id, 37) +
        '<div class="res-body"><div class="res-name">' +
        pix(u.id, 17) +
        u.name +
        '</div><div class="res-bottom"><b class="res-num">' +
        fmt(amount, 1) +
        '</b><span class="res-rate ' +
        (full ? 'full' : rate < -0.001 ? 'fall' : '') +
        '">' +
        rateLabel +
        '</span></div></div>',
      'resource',
      'style="--tint:' + u.color + '" title="' + u.desc + '"'
    );
  });
  html('resources', cells.join(''));
}
export function paintResearch(s, f) {
  const t = targets(s),
    pct = progress(s, t);
  const ready = pct >= 1;
  const auto = s.part === 2 ? s.autoShift : s.autoStudy;
  const over = s.part === 2;
  const num = s.part + 1 + '/3';
  const stepMode = s.won ? '巡航' : over ? '交付' : '研究';
  const label = ready ? '点击完成' : (auto ? '自动' : '手动') + stepMode + ' ' + num;
  const duration = eta(s, f, t);
  const ratioTxt = ready ? '已就绪' : s.paused ? '已暂停' : '约 ' + spanTime(duration / s.speed);
  const goal =
    over && t.shipped > 0 && s.shipped / t.shipped <= pct + 1e-6
      ? ['交付', s.shipped, t.shipped]
      : s.checked / t.checked <= pct + 1e-6 && (s.checked > 0 || s.k > 0)
        ? ['评测', s.checked, t.checked]
        : ['知识', s.k, t.k];
  const m = goal[0] + ' <span class="mono">' + fmt(Math.min(goal[1], goal[2])) + ' / ' + fmt(goal[2]) + '</span>';
  html(
    'task',
    row(
      '<span class="task-title">' +
        icon(over ? 'box' : 'lab', 20) +
        '<strong>' +
        stepName(s) +
        '</strong>' +
        pill(label, auto ? '' : 'amber') +
        '</span>',
      '<span class="pct">' + Math.floor(pct * 100) + '%</span>',
      'progress-label'
    ) +
      track(pct, 'segment') +
      '<div class="task-meta"><span>' +
      m +
      '</span><span class="timer-text">' +
      (ready ? icon('check', 14) : icon('clock', 13)) +
      ratioTxt +
      icon('right', 12) +
      '</span></div>'
  );
  byId('task').setAttribute('aria-label', label + ' · ' + stepName(s) + '，查看目标与进度');
  const focusButton = byId('focus'),
    a = s.focus > 0,
    b = s.focusCd > 0;
  focusButton.className = 'focus' + (b || s.paused ? ' waiting' : '') + (a ? ' entry' : '');
  focusButton.disabled = b || s.paused;
  const progressStr = pctBar(a ? s.focus / 15 : 1 - s.focusCd / 65);
  if (focusButton.style.getPropertyValue('--p') !== progressStr) focusButton.style.setProperty('--p', progressStr);
  html(
    'focus',
    '<strong>' +
      icon('spark', 19) +
      (a ? '专注中' : b ? '冷却中' : '专注加速') +
      '</strong><small>' +
      (a ? '还剩 ' + Math.ceil(s.focus) + ' 秒' : b ? Math.ceil(s.focusCd) + ' 秒后就绪' : '15 秒 +75%') +
      '</small>'
  );
}

export function paintHud(s, f, tab, zoom) {
  const e = ERAS[s.era],
    isFiction = s.era >= FUTURE;
  const run = byId('run');
  run.classList.toggle('stop', s.paused);
  run.setAttribute('aria-label', s.paused ? '继续运行' : '暂停运行');
  html(
    run,
    (s.paused ? icon('play', 14) : '<span class="eq"><i></i><i></i><i></i><i></i></span>') +
      '<span>' +
      (s.paused ? '已暂停' : s.autoStudy && s.autoShift ? '自动运行' : '运行中') +
      '</span>' +
      (s.paused ? '' : icon('pause', 14))
  );
  html('speed', icon('next', 15) + s.speed + '×');
  byId('speed').setAttribute('aria-label', '前台速度 ' + s.speed + ' 倍，点击切换');
  html('sound', icon(s.sound ? 'speaker' : 'mute', 19));
  byId('sound').setAttribute('aria-label', s.sound ? '关闭音效' : '开启音效');
  html('expand', icon(zoom ? 'shrink' : 'expand', 18));
  byId('expand').setAttribute('aria-label', zoom ? '退出放大' : '放大工坊');
  html(
    'chapter',
    '<span class="ch-label"><i></i>EPOCH ' +
      pad(s.era + 1) +
      '<span class="' +
      (isFiction ? 'future' : '') +
      '">/ ' +
      e.when +
      '</span></span>' +
      '<span class="ch-title">' +
      e.title +
      icon('right', 22) +
      '</span><span class="ch-sub">' +
      (isFiction ? '<b>未来推演 · ' + projected(s).name + '</b>' : e.lens + ' · 史实年鉴') +
      '</span>'
  );
  byId('room').setAttribute('aria-label', e.title + '的像素工坊。' + e.quote);
  html(
    'order',
    icon('box', 16) +
      '<span class="trim">' +
      (s.won ? '巡航' : '委托') +
      ' · ' +
      ERAS[orderEra(s)].steps[2] +
      '</span>' +
      icon('right', 13)
  );
  html(
    'circuit',
    icon(s.usedBoard ? 'check' : 'circuit', 18) +
      (s.usedBoard ? '电路已通' : '电路调试') +
      (s.usedBoard ? '' : '<span class="plus">+2</span>' + pix('token', 15))
  );
  paintResources(s, f);
  paintResearch(s, f);
  const action = s.event >= 0 && s.stories;
  const first = s.era === 0 && s.inEra < 18;
  const rollout = DERIVATIVES.find(([idx]) => s.era === idx + 1 && !has(s.patents, idx));
  const fresh = !s.won && s.inEra < 32 && rollout && s.era !== FUTURE;
  const rAndD =
    s.era >= 11 && !s.won && ((s.era === 11 && s.inEra < 40) || (s.era >= FUTURE && s.inEra % 65 < 22));
  const choose = s.era === FUTURE - 1;
  const milestone = choose || fresh || rAndD;
  const tip = first
    ? '点「专注加速」试试。离线时我来值班。'
    : s.won
      ? '寄回的信到了。打开回声，看看这条时间线的结局。'
      : choose
        ? '本章交付后进入虚构未来。当前是' + projected(s).name + '，候选速度 ' + projected(s).gen + '×。'
        : fresh
          ? '刚交付的「' + ERAS[rollout[0]].steps[2] + '」能改成' + rollout[2] + '，让旧作品帮忙做新实验。'
          : rAndD
            ? '每秒生成 ' +
              fmt(f.proposals, 2) +
              ' 个候选，实测 ' +
              fmt(f.experiments, 2) +
              ' 个，验证 ' +
              fmt(f.verified, 2) +
              ' 个。点此分配改良方向。'
            : s.buffLeft
              ? ['采集 +65%', '算力 +55%', '知识 +40%', '评测 +55%', '服务与收益 +35%', '供电 +55%'][s.buff] +
                '，剩余 ' +
                Math.ceil(s.buffLeft) +
                ' 秒。'
              : s.inEra < 19
                ? e.quote
                : e.why;
  const body = action
    ? '<b class="gold">' +
      EVENTS[s.event][0] +
      ' <small>· ' +
      Math.ceil(s.eventLeft) +
      ' 秒后自动选择</small></b><p>' +
      EVENTS[s.event][1] +
      '</p>'
    : '<b>' +
      (s.won
        ? '来自未来的信'
        : first
          ? '小曜 · 值班助手'
          : choose
            ? '选一条时间线'
            : fresh
              ? '成果可以接回工坊了'
              : rAndD
                ? '工艺实验室'
                : s.buffLeft
                  ? '夜班手记'
                  : s.inEra < 19
                    ? '小曜的手记'
                    : '工坊提示') +
      (milestone ? icon('right', 14) : s.won ? '' : s.buffLeft ? pill('增益生效') : '') +
      '</b><p>' +
      tip +
      '</p>';
  byId('journal').classList.toggle('alert', action);
  html(
    'journal',
    portrait() +
      btn(
        action ? 'event' : s.won ? 'ending' : choose ? 'future' : fresh ? 'links' : rAndD ? 'rd' : 'chapter',
        body,
        'chatter'
      ) +
      (action
        ? btn('event', '做选择' + icon('right', 14), 'softbtn slim')
        : btn('log', icon('log', 16) + '<span>日志</span>', 'mini', 'aria-label="运行日志"'))
  );
  const newModule = MODULES.some((m, j) => m.era <= s.era && s.chips >= m.fee && !has(s.owned, j));
  html(
    'nav',
    TABS.map(([label], j) => navButton(j, label, j === tab, (j === 2 && newModule) || (j === 4 && s.won))).join('')
  );
  html(
    'clock',
    icon('clock', 13) + '<span class="mono">' + clockText(s.time) + '</span> · 第 ' + (s.meta.runs + 1) + ' 轮'
  );
}
function condition(name, mark, tip, value, ratio, tint, act) {
  return btn(
    act,
    row('<span class="row">' + icon(mark, 16) + name + '</span>', '<b>' + value + '</b>') + track(ratio),
    'condition',
    'style="--tint:' + tint + '" title="' + tip + '"'
  );
}
export function capacity(f, i) {
  return [f.input, f.grossCpu, f.trainCap, f.checkCap, f.serveCap, f.supply][i];
}
export function projectedUpgrade(s, i) {
  if (!levelCost(s, i)) return null;
  s.levels[i]++;
  const f = flow(s);
  s.levels[i]--;
  return f;
}
function buildPanel(s, f) {
  const meter =
    condition(
      '电力',
      'bolt',
      '设备所需 / 电源容量',
      fmt(f.demand, 0) + ' / ' + fmt(f.supply, 0),
      f.demand / f.supply,
      f.power < 1 ? '#fa8d74' : '#ffc363',
      'energy'
    ) +
    condition(
      '可靠性',
      'shield',
      '完成复核的实验占比',
      percent(f.reliability),
      f.reliability,
      f.reliability < 0.7 ? '#ff9d79' : '#64edc1',
      'reliable'
    );
  const cards = MACHINES.map((m, j) => {
    const after = projectedUpgrade(s, j);
    const v = capacity(f, j),
      u = after ? capacity(after, j) : 0;
    const values =
      '<span class="unittext">' +
      m.tag +
      '</span><span class="num">' +
      fmt(v) +
      (after ? ' → ' + fmt(u) : '') +
      '</span>';
    const text =
      '<div class="item-h"><b>' +
      stationName(s, j) +
      '</b><span class="lvl">Lv.' +
      s.levels[j] +
      '</span></div><div class="device-line">' +
      values +
      '</div>';
    return (
      '<div class="device" style="--tint:' +
      m.color +
      '">' +
      btn(
        'machine:' + j,
        pix(m.id, 48) + '<div class="device-text">' + text + '</div>',
        'inspect',
        'title="查看' + m.label + '明细"'
      ) +
      chipCost(s, j) +
      '</div>'
    );
  });
  return (
    '<div class="conditions">' +
    meter +
    '</div><div class="builds">' +
    cards.join('') +
    '</div><div class="footnote">' +
    btn('machine:' + f.constraint, icon('helpCircle', 15) + '<span>' + bottleneck(s, f) + '</span>', 'note') +
    btn(
      'tab:2',
      (s.autoBuild ? '自动采购 · ' + Math.ceil(s.buyIn) + 's' : '手动采购') + icon('right', 13),
      'mini'
    ) +
    '</div>'
  );
}

export function routeText(s, f) {
  return (
    (f.autoMix ? '弹性分流已接管。' : '') +
    '推理预留 ' +
    percent(f.mix) +
    ' 算力，其余优先用于训练，双方均可借用空闲份额。' +
    (f.feedback ? '本章训练还受反馈配对限制。' : '')
  );
}
export function researchLine(s, f) {
  const ranks = s.ranks.map((n, i) => TRACKS[i][0] + ' ' + n).join(' · ');
  return tile(
    row('<b>工艺改良</b>', btn('rd', '实验室' + icon('right', 14), 'link')) +
      '<div class="mini-row muted micro">' +
      ranks +
      '</div>' +
      track(s.rd / f.rdTarget) +
      '<p>每秒 ' +
      fmt(f.proposals, 2) +
      ' 个方案 → ' +
      fmt(f.experiments, 2) +
      ' 次实测 → ' +
      fmt(f.verified, 2) +
      ' 次通过</p>'
  );
}
export function pipeView(s, f) {
  const node = (slot, action, mark, title, value, tint, wait = false) => {
    const x = [65, 180, 295][slot % 3] / 3.6,
      y = [54, 137, 217][Math.floor(slot / 3)] / 2.5;
    const logo = mark === 'shield' ? icon('shield', 20) : pix(mark, 21);
    return btn(
      action,
      '<span>' + logo + title + '</span><b class="num">' + value + '</b>',
      'process' + (wait ? ' pressure' : ''),
      'style="left:' + x + '%;top:' + y + '%;--tint:' + tint + '"'
    );
  };
  const machine = (slot, i, value, title = tags[i]) =>
    node(slot, 'machine:' + i, MACHINES[i].id, title, value, MACHINES[i].color, f.constraint === i);
  const path = (line, tint, duration = 1.6) =>
    '<g fill="none" stroke="' +
    tint +
    '" stroke-width="2"><path opacity=".28" d="' +
    line +
    '"/><path class="packets" d="' +
    line +
    '" style="animation-duration:' +
    duration +
    's"/></g>';
  const rail =
    '<svg viewBox="0 0 360 250" preserveAspectRatio="none" aria-hidden="true">' +
    path('M340 137H351V11H65V29', '#67e8bf', 2.6) +
    path('M65 80V111', '#6ccfff') +
    path('M180 80V94H93V111 M180 94H295V111', '#c8a7ff') +
    path('M110 137H135 M65 163V191', '#70ebbe') +
    path('M180 163V191 M225 217H250', '#ff9981') +
    path('M295 163V191', '#ffd177') +
    '<path fill="#8db6c9" d="M61 23h8l-4 6z M61 105h8l-4 6z M89 105h8l-4 6z M291 105h8l-4 6z M129 133v8l6-4z M61 185h8l-4 6z M176 185h8l-4 6z M291 185h8l-4 6z M244 213v8l6-4z"/></svg>';
  const nodes = [
    machine(0, 0, fmt(f.grossData), '数据'),
    machine(1, 1, fmt(f.grossCpu), '算力'),
    machine(2, 5, percent(f.power), '电力'),
    machine(3, 2, fmt(f.training)),
    machine(4, 3, fmt(f.reviewed)),
    machine(5, 4, fmt(f.served), '推理'),
    node(6, 'unit:2', 'k', '知识', fmt(f.k), '#79eabf'),
    node(7, 'reliable', 'shield', '可靠性', percent(f.reliability), '#82cdeb'),
    node(8, 'unit:3', 'cash', '经费', fmt(f.cash), '#ffd482'),
  ];
  return (
    '<div class="process-map mt">' +
    rail +
    '<span class="return-line">推理反馈 +' +
    fmt(f.samplesBack) +
    '/s</span>' +
    nodes.join('') +
    '</div>' +
    '<div class="between legend"><span>点节点看明细 · 每游戏秒</span><span class="gold">瓶颈 · ' +
    MACHINES[f.constraint].label +
    '</span></div>'
  );
}
export function linkSummary(s, f) {
  if (!s.era) return paragraph('完成第一件委托后，可把已交付的作品接入工坊。');
  const lanes = s.links.map(v => (v < 0 ? pix('token', 20) : pix(DERIVATIVES.find(([i]) => i === v)[3], 22)));
  return btn(
    'links',
    '<span class="link-icons">' +
      lanes.join('') +
      '</span><span class="grow"><strong>成果回用 · ' +
      f.connected +
      ' 件运行</strong><small>设置接入条件，调度已交付的作品</small></span>' +
      icon('right', 15),
    'listrow links'
  );
}
function routePanel(s, f) {
  const info =
    row(heading('生产链', 'flow'), btn('chain', '每秒明细' + icon('right', 13), 'link')) +
    pipeView(s, f) +
    btn('study', icon('helpCircle', 16) + '<span>' + ERAS[s.era].why + '</span>', 'note mt wide');
  const price = percent(f.mix);
  const options =
    row('<h3 class="subhead">推理算力份额</h3>', '<b class="num mint" id="mix-num">' + price + '</b>') +
    '<input type="range" min="15" max="65" step="5" value="' +
    s.mix +
    '" id="mix" aria-label="推理算力份额" ' +
    (f.autoMix ? 'disabled' : '') +
    '>' +
    paragraph(routeText(s, f)) +
    (f.autoMix ? btn('module:1', '关闭弹性分流，改回手动', 'link') : '') +
    '<h3 class="subhead mt">能源模式</h3>' +
    picks('voltage', ['节能', '标准', '超频'], s.voltage) +
    paragraph(
      (s.voltage !== f.voltage ? '低耗保护生效。' : '') +
        '运行效率 ' +
        percent(f.power) +
        '，' +
        ['额定速度 86%，用电 68%。', '按额定速度和功率运行。', '额定速度 126%，用电 158%。'][f.voltage]
    ) +
    '<h3 class="subhead mt">评测策略</h3>' +
    picks('policy', ['流水复核', '全量复核', '双重签核'], s.policy) +
    paragraph(
      [
        '允许部分实验等待复核。未覆盖的部分会拉低服务收入。',
        '训练以评测能力为限，服务回报 +12%。',
        '评测能力 +13%，验收 +23%，服务回报 +17%，知识 −16%。',
      ][s.policy]
    );
  const extras =
    (s.era >= 5
      ? '<h3 class="subhead">语境长度</h3>' +
        picks('context', ['短语境', '长语境'], s.context) +
        paragraph('长语境每批知识 +27%，消耗算力 +36%。')
      : '') +
    (s.era >= 8
      ? '<h3 class="subhead mt">GPT-3 名牌 · 虚构配置</h3>' +
        picks(
          'profile',
          PROFILES.map(([n, l]) => n + '<small>' + l + '</small>'),
          s.profile
        ) +
        paragraph(PROFILES[s.profile][2] + '。取舍是游戏设定，与真实模型性能无关。')
      : '') +
    (s.era >= 13
      ? '<h3 class="subhead mt">推理预算</h3>' +
        picks('depth', ['快速', '深入'], s.depth) +
        paragraph('深入推理使评测能力 +54%，单次服务算力 +42%。')
      : '');
  return (
    '<div class="scrollpane manage">' +
    block(info + linkSummary(s, f)) +
    (s.era >= 11 ? block(researchLine(s, f)) : '') +
    block(options) +
    (extras ? block(extras) : block(paragraph('随演进开放语境长度、模型名牌、工艺改良与推理预算。'))) +
    block(btn('future', '未来分支 · ' + projected(s).name + icon('right', 14), 'softbtn wide')) +
    '</div>'
  );
}

function autoPanel(s, f) {
  const select =
    '<select id="priority" aria-label="优先采购"><option value="0">按瓶颈</option>' +
    MACHINES.map(
      (m, i) =>
        '<option value="' +
        (i + 1) +
        '" ' +
        (s.priority === i + 1 ? 'selected' : '') +
        '>' +
        m.label +
        '优先</option>'
    ).join('') +
    '</select>';
  const base =
    toggle(
      '自动采购',
      s.autoBuild ? '约 ' + Math.ceil(s.buyIn) + ' 秒后巡检，按产出与成本选购。' : '关闭后仅接收换代基础设备。',
      'switch:autoBuild',
      s.autoBuild
    ) +
    row('<span class="soft">采购倾向</span>', select, 'mb') +
    toggle('自动研究', '课题的知识和评测达标时自动完成。', 'switch:autoStudy', s.autoStudy) +
    toggle('自动跃迁', '交付订单后进入下一纪元，结局后继续巡航。', 'switch:autoShift', s.autoShift) +
    toggle(
      '自动安装模块',
      '巡检时依次花费芯片安装新模块，保留已手动关闭的设置。',
      'switch:autoInstall',
      s.autoInstall
    );
  const moduleList = MODULES.map((m, i) => {
    const owned = has(s.owned, i),
      active = moduleOn(s, i),
      lock = s.era < m.era;
    const text = '<span class="grow"><strong>' + m.title + '</strong><small>' + m.desc + '</small></span>';
    if (owned)
      return btn('module:' + i, text + onMark(active), 'listrow', 'role="switch" aria-checked="' + active + '"');
    return (
      '<div class="listrow">' +
      text +
      btn(
        'module:' + i,
        lock ? icon('lock', 14) + '纪元 ' + pad(m.era + 1) : token(m.fee) + ' 安装',
        'softbtn slim',
        lock || s.chips < m.fee ? 'disabled' : ''
      ) +
      '</div>'
    );
  }).join('');
  return (
    '<div class="scrollpane manage">' +
    block(heading('运行规则', 'auto') + base + linkSummary(s, f)) +
    block(
      row(heading('自动化模块', 'chip'), token(s.chips)) +
        paragraph('研究和电路调试可获得芯片。安装后可自由开关。') +
        moduleList
    ) +
    '</div>'
  );
}

export function timeline(s) {
  return (
    '<div class="timeline">' +
    ERAS.map((e, i) => {
      const past = s.won || i < s.era,
        active = !s.won && i === s.era;
      const pin = active ? ' · 进行中' : past ? ' · 已交付' : '';
      return (
        (i === FUTURE ? '<div class="era-divider">从这里开始是虚构推演</div>' : '') +
        btn(
          'era:' + i,
          '<span class="n">' +
            (past ? icon('check', 17) : pad(i + 1)) +
            '</span>' +
            '<span class="grow"><strong>' +
            e.title +
            '</strong><small>' +
            e.lens +
            pin +
            '</small></span><span class="era-year">' +
            e.when +
            '</span>' +
            icon('right', 15),
          'timeline-row ' + (active ? 'active' : past ? 'past' : ''),
          'id="era-' + i + '"'
        )
      );
    }).join('') +
    '</div>'
  );
}
function historyPanel(s) {
  return (
    block(
      row(heading('纪元年鉴', 'book'), btn('credits', '史料与说明' + icon('right', 14), 'link')) +
        paragraph('可提前试玩所有委托。历史章的订单、动画和数值均为游戏模拟。') +
        btn('gallery', icon('box', 18) + '今日展厅 · 试玩与下载作品' + icon('right', 16), 'btn wide') +
        btn(
          'album',
          icon('photo', 17) + '小曜的相册 · ' + (s.meta.furthest + 1) + ' / ' + ERAS.length + icon('right', 16),
          'softbtn wide mt'
        ) +
        '<div class="picks">' +
        btn('era:8', '旧版 ada', 'pick') +
        btn('era:17', 'GPT-Ada', 'pick') +
        btn('future', '未来分支', 'pick') +
        '</div>'
    ) +
    '<div class="scrollpane">' +
    timeline(s) +
    '</div>'
  );
}
export function echoPanel(s) {
  const m = s.meta;
  const cards = LEGACIES.map(([title, desc], i) => {
    const cost = legacyCost(s, i),
      max = m.legacy[i] >= 5;
    return (
      '<div class="listrow"><span class="grow"><strong>' +
      title +
      ' · ' +
      m.legacy[i] +
      '/5</strong><small>' +
      desc +
      '</small></span>' +
      btn(
        'legacy:' + i,
        max ? '已满级' : icon('echo', 15) + ' ' + cost,
        'softbtn slim',
        max || cost > m.echo ? 'disabled' : ''
      ) +
      '</div>'
    );
  }).join('');
  const endings = FUTURES.map((e, i) =>
    btn(
      has(m.endings, i) ? 'end:' + i : 'future',
      icon(has(m.endings, i) ? 'stars' : 'lock', 18) +
        '<span class="grow">' +
        e.name +
        ' · ' +
        (has(m.endings, i) ? e.end : '尚未收信') +
        '</span>' +
        icon('right', 14),
      'star'
    )
  ).join('');
  const medals = BADGES.map(([name, desc], i) => {
    const got = has(m.badges, i);
    return tile(
      '<strong class="' +
        (got ? 'gold' : 'muted') +
        '">' +
        (got ? '✦ ' : '◇ ') +
        name +
        '</strong>' +
        paragraph(desc)
    );
  }).join('');
  return (
    '<div class="scrollpane manage">' +
    block(
      row(heading('星海回声'), '<b class="num violet">✦ ' + m.echo + '</b>') +
        paragraph('完成第 8 纪元后，随时可以带着回声重启。永久保留升级、勋章、历史记录与结局。') +
        cards +
        btn(
          'rewind',
          canLoop(s) ? '开启下一轮 · 获得 ' + reward(s) + ' 回声' : '进入纪元 09 后可重启',
          'btn wide mt',
          canLoop(s) ? '' : 'disabled'
        )
    ) +
    block(
      row(heading('文明回信', 'book'), btn('future', projected(s).name + icon('right', 14), 'link')) +
        '<div class="stars mt">' +
        endings +
        '</div>'
    ) +
    block(heading('收藏勋章', 'stars') + '<div class="badgegrid">' + medals + '</div>') +
    '</div>'
  );
}
let paintedTab = -1;
export function paintPanel(s, f, tab) {
  const content = [buildPanel, routePanel, autoPanel, historyPanel, echoPanel][tab](s, f);
  html('panel', content, paintedTab !== tab);
  if (tab === 2 && document.activeElement !== byId('priority')) byId('priority').value = s.priority;
  if (tab === 1 && document.activeElement !== byId('mix'))
    byId('mix').value = f.autoMix ? Math.round(f.mix * 100) : s.mix;
  paintedTab = tab;
}
