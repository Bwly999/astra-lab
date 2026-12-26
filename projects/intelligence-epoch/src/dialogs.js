import { ERAS, FUTURE, SOURCES } from './eras.js';
import {
  MACHINES,
  UNITS,
  EVENTS,
  FUTURES,
  TRACKS,
  stationName,
  DERIVATIVES,
  CONDITIONS,
  SLOT_ERAS,
} from './catalog.js';
import {
  stepName,
  eta,
  progress,
  targets,
  has,
  canLoop,
  reward,
  projected,
  moduleOn,
  maxLevel,
  availableItem,
  slotOpen,
} from './engine.js';
import { circuit } from './circuit.js';
import { TRIAL_SECONDS, TRIAL_BUDGET, trialBudget, trialScores } from './compare.js';
import { TRACE_COLORS, tracePage } from './traces.js';
import { QUESTIONS, stampCount } from './questions.js';
import { DEMO_CHOICES } from './demos.js';
import { WORKS, workImage } from './souvenirs.js';
import { lightCurve } from './observations.js';
import { icon, pix } from './icons.js';
import {
  chipCost,
  bottleneck,
  projectedUpgrade,
  capacity,
  workTitle,
  pipeView,
  researchLine,
  routeText,
  linkSummary,
} from './panels.js';
import {
  esc,
  pad,
  fmt,
  signed,
  percent,
  spanTime,
  clockText,
  dateText,
  btn,
  pill,
  track,
  row,
  stat,
  heading,
  block,
  tile,
  notice,
  paragraph,
  stack,
  toggle,
  picks,
  token,
  portrait,
} from './format.js';

function sourcesHtml(keys) {
  return (
    '<div class="sources">' +
    keys
      .map(k => {
        const [label, url] = SOURCES[k];
        return (
          '<a href="' +
          url +
          '" rel="noopener noreferrer" target="_blank">' +
          esc(label) +
          ' ' +
          icon('link', 12) +
          '</a>'
        );
      })
      .join('') +
    '</div>'
  );
}

function cardPage(s, d) {
  const i = d.i,
    e = ERAS[i],
    dm = d.demo,
    active = s.era === i && !s.won;
  const unlocked = i <= s.meta.furthest;
  const controls = DEMO_CHOICES[i]
    .map((txt, n) =>
      btn('demo:' + n, txt, 'pick ' + (dm.choice === n ? 'on' : ''), 'aria-pressed="' + (dm.choice === n) + '"')
    )
    .join('');
  const history = i < FUTURE;
  const flight = i === 17 && dm.choice === 2;
  const work = WORKS.find(w => w.id === i);
  const intro =
    row(
      '<b>' + (history ? e.when + ' · ' : '') + e.lens + '</b>',
      pill(history ? '真实里程碑' : '虚构未来', history ? '' : 'amber')
    ) +
    paragraph(e.fact) +
    (history
      ? '<details class="mt"><summary>查阅史料 · ' +
        e.refs.length +
        ' 项</summary>' +
        sourcesHtml(e.refs) +
        '<p>点来源才会在新窗口访问外部网页。</p></details>'
      : '');
  const commission =
    row(heading(e.steps[2], 'box'), pill(active ? '本章委托' : unlocked ? '成果回放' : '提前试玩', 'dim')) +
    paragraph(e.job) +
    '<div class="demo-frame mt"><canvas id="demo" width="360" height="182" role="img" aria-label="' +
    e.job +
    '" style="touch-action:' +
    (flight ? 'none' : 'pan-y') +
    '"></canvas></div>' +
    '<div class="picks">' +
    controls +
    '</div>' +
    (flight
      ? '<div class="g2"><button class="softbtn demo-control" data-flight="up">▲ 上升</button><button class="softbtn demo-control" data-flight="down">▼ 下降</button></div><p>在画面上下拖动，或按住方向键。收集黄色星星，避开红色陨石。再次点「进入试飞」重来。最高 ' +
        s.meta.stars +
        ' 颗。</p>'
      : '') +
    (i === 8 ? notice(PROFILE_NOTES[dm.choice]) : '') +
    (work
      ? tile(
          row(
            '<b>作品留念</b>',
            btn('souvenir:' + i, icon('download', 15) + '导出 ' + work.format, 'softbtn slim')
          ) +
            paragraph(work.scope) +
            (i === 16 && dm.choice > 0
              ? stat(
                  '拟合周期 / 留出平均绝对误差',
                  lightCurve().fits[dm.choice].period + ' / ' + lightCurve().fits[dm.choice].error.toFixed(2)
                )
              : '') +
            '<details><summary>现实中的案例</summary>' +
            paragraph(work.desc) +
            sourcesHtml(work.sources) +
            '</details>',
          'mb'
        )
      : '') +
    '<small class="muted">本地互动示意 · 委托、图形和数值均为游戏创作。</small>';
  const [question, answers, correct, explain] = QUESTIONS[i];
  const earned = has(s.meta.stamps, i);
  const quiz =
    row(
      heading('委托印章 ' + stampCount(s) + ' / ' + QUESTIONS.length, 'stars'),
      earned ? pill('已盖章') : token(1)
    ) +
    paragraph(question) +
    (earned
      ? notice('✓ ' + answers[correct] + '。' + explain, 'ok mt')
      : stack(answers.map((a, n) => btn('quiz:' + n, a, 'softbtn wide')).join(''), 'mt') +
        (dm.wrong ? notice('再看看上面的演示和资料。答错不会扣除资源。', 'amber mt') : '') +
        '<p>首次答对获得 1 枚芯片，集齐印章获得 5 回声。挂机不需要答题。</p>');
  const change = row(
    btn('browse:' + (i - 1), icon('left', 15) + '上一篇', 'softbtn slim', i ? '' : 'disabled'),
    '<small class="muted mono">' +
      pad(i + 1) +
      ' / ' +
      ERAS.length +
      '</small>' +
      btn(
        'browse:' + (i + 1),
        '下一篇' + icon('right', 15),
        'softbtn slim',
        i === ERAS.length - 1 ? 'disabled' : ''
      )
  );
  const details = block(
    row(heading('游戏机制', 'flow'), i >= 17 ? btn('future', '未来分支' + icon('right', 14), 'link') : '') +
      paragraph(e.why) +
      '<div class="mt soft micro">' +
      e.steps.join(' → ') +
      '</div>' +
      (i === 18 ? btn('trial', '动手试试 · 6 点改造预算，看十倍速度能留下多少成果', 'softbtn wide mt') : '') +
      (availableItem(s, i)
        ? btn('links', '回用本作品 · ' + availableItem(s, i)[2] + icon('right', 15), 'link mt')
        : '')
  );
  return [
    pad(i + 1) + ' · ' + e.title,
    (d.page === 'order' ? block(commission) + block(intro) : block(intro) + block(commission)) +
      details +
      block(quiz) +
      block(change),
  ];
}
const PROFILE_NOTES = [
  '纪念名牌「轻舟」在游戏中侧重数据采集。',
  '纪念名牌「青石」在游戏中侧重稳定供能。',
  '纪念名牌「明镜」在游戏中侧重复核。',
  '纪念名牌「流光」在游戏中侧重知识积累。',
];

function changeLine(s, f, i) {
  const t = targets(s),
    n = projectedUpgrade(s, i);
  if (!n) return notice('本章已满级。时代跃迁或远航巡礼可提高部分等级上限。', 'ok');
  const estimate = (name, from, to, rate = true) => {
    const suffix = rate ? '/s' : '';
    return stat(name, fmt(from) + suffix + ' → ' + fmt(to) + suffix, to > from ? 'mint' : to < from ? 'warn' : '');
  };
  return (
    tile(
      '<b>按当前库存估算下一瞬间</b>' +
        estimate(MACHINES[i].tag, capacity(f, i), capacity(n, i), i !== 5) +
        estimate('知识', f.k, n.k) +
        estimate('评测通过', f.checked, n.checked) +
        estimate('经费', f.cash, n.cash) +
        stat('用电 / 供电', fmt(n.demand, 0) + ' / ' + fmt(n.supply, 0), n.power < 1 ? 'warn' : 'mint') +
        stat(
          '当前目标剩余 · ' + s.speed + '×',
          spanTime(eta(s, f, t) / s.speed) + ' → ' + spanTime(eta(s, n, t) / s.speed)
        ) +
        paragraph('缓存、采购和负载会影响实际速度。设备越多，耗电也越高。')
    ) + (n.power < f.power ? notice('升级会触发或加重降频，可先扩建电源。', 'amber mt') : '')
  );
}
function unitPage(s, f, i) {
  const u = UNITS[i],
    stock = s[u.id],
    cap = u.cap * f.b;
  const change = stat('每秒净变化', signed(f[u.id]), f[u.id] < 0 ? 'warn' : 'mint');
  const rows = [
    stat('原始采集', fmt(f.input)) +
      stat('服务反馈', fmt(f.samplesBack)) +
      stat('训练投入', '−' + fmt(f.spentData)),
    stat('充能', fmt(f.grossCpu)) +
      stat('推理投入', '−' + fmt(f.served * f.serveCost)) +
      stat('训练投入', '−' + fmt(f.training * f.computeCost)),
    stat('实验批次', fmt(f.training)) +
      stat('工艺研发配比', percent(f.experimentShare)) +
      stat('本项目需求', fmt(targets(s).k)),
    stat('对外服务', fmt(f.external)) +
      stat('单次收益', fmt(f.cash / f.external, 2)) +
      stat('采购模式', s.autoBuild ? '自动' : '手动'),
  ];
  return [
    u.name + '明细',
    block(
      row(
        '<span class="value">' +
          pix(u.id, 32) +
          '<b class="num" style="font-size:24px;margin-left:9px">' +
          fmt(stock) +
          '</b></span>',
        pill(s.paused ? '已暂停' : '游戏秒')
      ) +
        paragraph(u.desc) +
        (u.cap ? track(stock / cap) + paragraph('缓存容量 ' + fmt(cap) + '，不计溢出部分。') : '') +
        tile(rows[i] + change, 'mt') +
        paragraph('本页按设备正常运行时的游戏秒显示，未计入采购扣费、里程碑消耗和前台倍速。')
    ) + block(btn('chain', '查看完整生产链' + icon('right', 16), 'softbtn wide')),
  ];
}

function mechanism(s, f) {
  const x =
    stat('电源供应', fmt(f.supply)) +
    stat('设备需求', fmt(f.demand)) +
    stat('运行效率', percent(f.power), f.power < 1 ? 'warn' : 'mint');
  const y =
    stat('每秒训练', fmt(f.training)) +
    stat('每秒完成复核', fmt(f.reviewed)) +
    stat('可靠性', percent(f.reliability), 'mint');
  return { x, y };
}

function chainPage(s, f) {
  const t = mechanism(s, f);
  return [
    '生产链 · 每个游戏秒',
    block(pipeView(s, f) + notice(bottleneck(s, f) + '。' + ERAS[s.era].why, 'mt')) +
      block(
        heading('能源与算力', 'bolt') +
          t.x +
          stat('算力生成', fmt(f.grossCpu)) +
          stat('服务消耗', fmt(f.served * f.serveCost)) +
          stat('训练消耗', fmt(f.training * f.computeCost)) +
          paragraph(routeText(s, f))
      ) +
      block(
        heading('数据与实验', 'lab') +
          stat('采集 + 反馈', fmt(f.grossData)) +
          stat('训练消耗', fmt(f.spentData)) +
          stat('每批样本 / 算力', fmt(f.sampleCost, 2) + ' / ' + fmt(f.computeCost, 2)) +
          t.y +
          stat('知识 / 验收', fmt(f.k) + ' / ' + fmt(f.checked))
      ) +
      block(
        heading('交付与再投资', 'box') +
          stat('每次服务算力', fmt(f.serveCost, 2)) +
          stat('服务次数', fmt(f.served)) +
          stat('内部回用 / 对外服务', fmt(f.served - f.external) + ' / ' + fmt(f.external)) +
          stat('订单进度 / 经费', fmt(f.shipped) + ' / ' + fmt(f.cash)) +
          paragraph(
            '服务先预留算力。训练受样本、剩余算力和设备上限限制，闲置算力回到推理。可靠性影响回报，交付进度只在第 3 项累计。'
          ) +
          (s.era >= 11 ? researchLine(s, f) : notice('第 12 纪元开放工艺改良。')) +
          linkSummary(s, f)
      ) +
      block(btn('tab:1', '调整调度', 'btn wide')),
  ];
}

function studyPage(s, f) {
  const t = targets(s),
    p = progress(s, t);
  const auto = s.part === 2 ? s.autoShift : s.autoStudy;
  const steps = ERAS[s.era].steps
    .map(
      (txt, i) =>
        '<div class="stat"><span>' +
        icon(i < s.part || s.won ? 'check' : i === s.part ? 'play' : 'lock', 14) +
        txt +
        '</span><b class="' +
        (s.part === i ? 'mint' : 'muted') +
        '">' +
        (i < s.part || s.won ? '已完成' : i === s.part ? '进行中' : '等待') +
        '</b></div>'
    )
    .join('');
  const lines = [
    ['k', '知识'],
    ['checked', '评测通过'],
    ['shipped', '交付进度'],
  ]
    .map(([id, name]) => {
      if (!t[id]) return '';
      const v = Math.min(s[id], t[id]);
      return stat(name, fmt(v) + ' / ' + fmt(t[id]), v >= t[id] ? 'mint' : '') + track(v / t[id]);
    })
    .join('');
  return [
    '当前项目 · ' + workTitle(s),
    block(
      heading(stepName(s), s.part === 2 ? 'box' : 'lab') +
        paragraph(ERAS[s.era].why) +
        tile(lines + stat('预计剩余', p === 1 ? '已达标' : spanTime(eta(s, f) / s.speed)), 'mt') +
        paragraph(
          '这些指标同时推进，主进度取其中最慢的一条。研究完成后，剩余知识有限结转。每次换代会给落后设备补发基础套件。'
        ) +
        (p === 1
          ? btn('complete', '完成' + (s.part === 2 ? '交付' : '研究'), 'btn wide mt')
          : notice(auto ? '达标后将自动完成。' : '手动模式下，达标后请点击完成。', auto ? 'ok' : 'amber'))
    ) +
      block(s.won ? paragraph('巡航会循环接收旧委托。每完成 5 单可获得 1 回声，每轮最多奖励 8 次。') : steps) +
      block(row(btn('era:' + s.era, '时代背景', 'softbtn grow'), btn('order', '查看委托', 'softbtn grow'))),
  ];
}

function futurePage(s) {
  const locked = s.era >= FUTURE;
  const cards = FUTURES.map((f, i) => {
    const on = i === s.branch;
    return btn(
      'branch:' + i,
      row(
        '<b>' + f.name + ' · ' + f.adjective + '</b>',
        '<span class="num ' + (on ? 'mint' : 'soft') + '">' + (on ? '✓ ' : '') + f.gen + '×</span>'
      ) + paragraph(f.text),
      'tile branch ' + (on ? 'active' : ''),
      'aria-pressed="' + on + '" ' + (locked ? 'disabled' : '')
    );
  }).join('');
  return [
    '假如明年快了十倍',
    block(
      notice('2027 年及以后所有年份、故事与倍率都是创作设定。三条时间线不代表预测。', 'amber') +
        paragraph(
          '以工坊的 2026 年为基准，倍率只改变候选方案的生成速度。要变成可用改良，仍然需要设备实测、独立验证和足够的电力。'
        ) +
        btn('trial', icon('lab', 18) + '分配 6 点预算 · 试跑四条时间线', 'btn wide mt')
    ) +
      block(
        stack(cards) +
          paragraph(
            locked
              ? '本轮分支已经确定。开启下一轮可改选其他时间线。'
              : '可在第 18 纪元交付前自由更改。无人值守时沿已选时间线进入未来。'
          )
      ) +
      block(row(btn('era:17', 'GPT-Ada 史料', 'softbtn grow'), btn('era:18', '试玩未来委托', 'softbtn grow'))),
  ];
}

function comparisonPage(s, d) {
  const { trace, show, levels } = d,
    base = trace[0],
    chosen = trace[show],
    budget = trialBudget(levels);
  const maximum = Math.max(...trace.map(r => r.improvement));
  const [score, output] = trialScores(trace);
  const improved = score > s.meta.trial || output > s.meta.peak;
  const mission =
    s.meta.trial < 400
      ? '试着让跃迁线达到 2026 基线的 4 倍。'
      : s.meta.peak < 650
        ? '倍率挑战完成！再试试让跃迁线达到 650 分。'
        : '两项挑战都已完成。可回看两套最佳配置。';
  const bars = trace
    .map((r, j) =>
      btn(
        'trace:' + j,
        '<span>' +
          r.name +
          '</span>' +
          track(r.improvement / maximum) +
          '<b class="num">' +
          (Math.round((r.improvement / base.improvement) * 100) / 100).toFixed(2) +
          '×</b>',
        'trace ' + (show === j ? 'selected' : ''),
        'aria-pressed="' + (show === j) + '" style="--tint:' + TRACE_COLORS[j] + '"'
      )
    )
    .join('');
  const controls = levels
    .map((v, j) => {
      const item = MACHINES[j];
      const op = n =>
        btn(
          'adjust:' + j + ':' + n,
          n > 0 ? '+' : '−',
          'adjust',
          'aria-label="' +
            item.label +
            (n > 0 ? '增加' : '减少') +
            '一级" ' +
            ((n > 0 ? budget === 0 || v >= 3 : v <= 0) ? 'disabled' : '')
        );
      return (
        '<div class="test-equipment"><span class="row">' +
        pix(item.id, 21) +
        item.label +
        '</span><span class="test-select">' +
        op(-1) +
        '<b class="num">+' +
        v +
        '</b>' +
        op(1) +
        '</span></div>'
      );
    })
    .join('');
  const metric = (title, value) => '<span>' + title + '<b class="num">' + fmt(value, 0) + '</b></span>';
  return [
    '十倍之后 · 对照实验',
    block(
      notice(
        '虚构试验。给四条线相同的设备与任务，比较 ' + TRIAL_SECONDS + ' 个游戏秒后的改良积分。' + mission,
        'amber'
      ) +
        '<div class="traces">' +
        bars +
        '</div>' +
        tile(
          row('<b>' + chosen.name + '</b>', pill('候选生成 ' + chosen.gen + '× · 电力 ' + percent(chosen.power))) +
            '<div class="test-metrics">' +
            metric('候选', chosen.proposals) +
            metric('实测', chosen.experiments) +
            metric('通过', chosen.verified) +
            metric('改良积分', chosen.improvement) +
            '</div>' +
            paragraph(
              '待处理 ' +
                fmt(chosen.waiting, 0) +
                ' · 淘汰候选 ' +
                fmt(chosen.droppedIdeas, 0) +
                ' · 淘汰原型 ' +
                fmt(chosen.droppedPrototypes, 0)
            ) +
            row(
              '<small class="muted">改良等级　' + chosen.ranks.join(' / ') + '</small>',
              btn('traceChart', '实验曲线' + icon('right', 14), 'link')
            )
        )
    ) +
      block(
        row(
          '<b>改造点数　<span class="mint num">' + budget + ' / ' + TRIAL_BUDGET + '</span></b>',
          btn('trialReset', '重新分配', 'link')
        ) +
          '<div class="g3 trial-grid mt">' +
          controls +
          '</div>' +
          paragraph(
            s.meta.trial >= 400
              ? '倍率和总积分分别记录。再看看哪几台设备已经够用，把多余点数让给短缺的原料。'
              : '候选多、通过少时，试试给评测台和电源加点。上方横条可点选。'
          ) +
          btn(
            'recordTrial',
            (improved ? '记录跃迁线' : '跃迁线') + ' · ' + (score / 100).toFixed(2) + '× · ' + output + ' 分',
            'btn wide',
            !improved ? 'disabled' : ''
          ) +
          (s.meta.trial
            ? '<div class="g2 mt">' +
              btn('recall:0', '重现 ' + (s.meta.trial / 100).toFixed(2) + '×', 'softbtn') +
              btn('recall:1', '重现 ' + s.meta.peak + ' 分', 'softbtn') +
              '</div>'
            : '')
      ) +
      block(
        '<details><summary>怎样模拟这场比赛</summary>' +
          paragraph(
            '统一使用第 19 纪元的任务，六台设备从 37 级起步，空缓存，36% 产能用于改良，三条工艺轮换。用同一生产公式逐步计算，关闭自动采购、事件与换代。2026 基线移除未来加成，其他时间线各自保留电力、样本与验证等取舍。'
          ) +
          paragraph(
            '候选倍率作用于每一步的当时产能。电力、反馈和累计改良会改变下一步，候选总数的比例也会变化。只记录个人最佳成绩，测试不占用主工坊资源，不代表真实 AI 性能。'
          ) +
          '</details>'
      ),
  ];
}

function rdPage(s, f) {
  const auto = moduleOn(s, 6);
  const lines =
    stat('基线 × 方案生成倍率', fmt(f.baseIdeas, 2) + ' × ' + (s.era >= FUTURE ? projected(s).gen : 1)) +
    stat('候选方案', fmt(f.proposals, 2) + '/s') +
    stat('等待实测', fmt(s.ideas) + ' / ' + fmt(f.queueCap)) +
    stat('方案实测', fmt(f.experiments, 2) + '/s') +
    stat('等待复核', fmt(s.prototypes) + ' / ' + fmt(f.queueCap)) +
    stat('独立通过', fmt(f.verified, 2) + '/s') +
    stat('选优系数', '×' + fmt(f.diversity, 2)) +
    (has(f.active, 18) ? stat('实验沙漏', '×1.4') : '') +
    stat('改良积分', fmt(f.improvement, 2) + '/s', 'mint');
  return [
    '工艺实验室',
    block(
      notice('本地虚构模拟。拨一部分实验给研发，交付反馈产生候选方案，实测和复核通过后改进工艺。') +
        '<div class="mt">' +
        lines +
        '</div>' +
        track(s.rd / f.rdTarget) +
        paragraph(
          '改良积分 ' +
            fmt(s.rd) +
            ' / ' +
            fmt(f.rdTarget) +
            '。队列满时舍弃多余方案。未来分支会带来选优增益，缺电或验证不充分时会打折。'
        )
    ) +
      block(
        heading('实验配比', 'lab') +
          picks('allocation', ['10% · 交付', '22% · 平衡', '36% · 研发'], s.allocation) +
          paragraph('研发占用主线的知识和验收产能，提升长期增速。')
      ) +
      block(
        heading('改良方向', 'flow') +
          picks(
            'direction',
            [...TRACKS.map(([txt], i) => txt + '<small>Lv.' + s.ranks[i] + '</small>'), '轮换'],
            s.direction,
            auto
          ) +
          (auto
            ? btn('module:6', '长程调度正在选择方向 · 改为手动', 'link')
            : paragraph(s.direction === 3 ? '每次改良优先提升最低级路径，均衡发展。' : TRACKS[s.direction][1])) +
          stat('每批算力开销', '÷ ' + fmt(f.algEff, 2)) +
          stat('评测 / 知识增益', percent(0.09 * s.ranks[1]) + ' / ' + percent(0.044 * s.ranks[1])) +
          stat('产品回报增益', percent(0.085 * s.ranks[2])) +
          paragraph('每条路径上限为 40 级，满级后自动转到最低路径。改良保留至本轮结束。')
      ) +
      block(
        btn(
          'future',
          s.era >= FUTURE ? projected(s).name + ' · ' + projected(s).gen + '×' : '选择 2027 年分支',
          'softbtn wide'
        )
      ),
  ];
}

function linksPage(s, f, d) {
  const selected = d.slot,
    current = s.links[selected];
  const lanes = s.links
    .map((i, j) => {
      const item = availableItem(s, i);
      const on = i >= 0 && has(f.active, i);
      const label = !slotOpen(s, j) ? '纪元 ' + pad(SLOT_ERAS[j] + 1) : i < 0 ? '待接入' : item[2];
      const detail = i < 0 ? '通道 ' + (j + 1) : on ? '运行 · 8%' : '等待触发';
      return btn(
        'slot:' + j,
        pix(item ? item[3] : 'token', 26) +
          '<strong>' +
          label +
          '</strong><small class="' +
          (on ? 'mint' : '') +
          '">' +
          detail +
          '</small>',
        'pick lane ' + (j === selected ? 'on' : ''),
        'aria-pressed="' + (j === selected) + '" ' + (!slotOpen(s, j) ? 'disabled' : '')
      );
    })
    .join('');
  const trigger = CONDITIONS.map((v, i) =>
    btn(
      'trigger:' + i,
      v,
      'pick ' + (s.triggers[selected] === i ? 'on' : ''),
      'aria-pressed="' + (s.triggers[selected] === i) + '"'
    )
  ).join('');
  const instances = DERIVATIVES.map(([i, fee, title, mark, effect]) => {
    const owned = has(s.patents, i),
      assigned = s.links.indexOf(i),
      ready = !!availableItem(s, i);
    const act =
      assigned === selected
        ? '已接入'
        : assigned >= 0
          ? '通道 ' + (assigned + 1)
          : !ready
            ? icon('lock', 13) + '纪元 ' + pad(i + 1)
            : owned
              ? '接入'
              : token(fee) + '接入';
    const text =
      '<span class="grow"><strong>' +
      title +
      '</strong><small>' +
      effect +
      '</small><small>' +
      btn('era:' + i, '来自「' + ERAS[i].steps[2] + '」' + icon('right', 12), 'link') +
      '</small></span>';
    return (
      '<div class="listrow product-row ' +
      (assigned === selected ? 'active' : '') +
      '">' +
      pix(mark, 31) +
      text +
      btn(
        'connect:' + i,
        act,
        'softbtn slim',
        assigned >= 0 || !ready || (!owned && s.chips < fee) ? 'disabled' : ''
      ) +
      '</div>'
    );
  }).join('');
  const item = availableItem(s, current);
  const summary = item
    ? notice(item[4] + (has(f.active, current) ? ' 正在运行。' : ' 当前条件未满足。'), 'ok mt')
    : paragraph('在下方选一件作品。触发条件属于通道，替换作品后仍然保留。');
  const indicator = stat('内部推理占比 / 对外服务', percent(1 - f.publicShare) + ' / ' + fmt(f.external) + '/s');
  return [
    '成果回用',
    block(
      row(heading('自动通道', 'flow'), token(s.chips)) +
        '<div class="picks lanes">' +
        lanes +
        '</div>' +
        indicator +
        paragraph('每件运行中的作品占用 8% 推理服务。内部调用不产生经费、订单或反馈。多件作品的增益相乘。')
    ) +
      block(
        row(
          '<b>通道 ' + (selected + 1) + ' · 运行条件</b>',
          btn('connect:-1', '断开连接', 'link', current < 0 ? 'disabled' : '')
        ) +
          '<div class="triggers">' +
          trigger +
          '</div>' +
          summary +
          (s.triggers[selected] === 5 ? paragraph('用设定的能源模式估算原始负荷，先于节能保护和成果生效。') : '') +
          (s.triggers[selected] === 3 || s.triggers[selected] === 4
            ? paragraph('每半个游戏秒读取一次库存。临界值附近会短时交替启停。')
            : '')
      ) +
      block(
        heading('可回用的委托', 'box') +
          paragraph('交付后解锁图纸。首次接入消耗芯片，本轮可免费更换。接入会替换当前通道的作品。') +
          instances
      ),
  ];
}

function circuitPage(s) {
  const b = circuit(s);
  const grid = b.tiles
    .map((mask, j) => {
      const dirs = ['M25 25V0', 'M25 25H50', 'M25 25V50', 'M25 25H0'];
      const items = dirs.filter((x, k) => has(mask, k)).join('');
      const state = b.lit.has(j);
      const center =
        j === b.source
          ? '<rect fill="currentColor" x="16" y="16" width="18" height="18" rx="4"/><path d="M26 18L20 27H24V32L30 23H26Z" fill="#1c3147"/>'
          : '<circle fill="currentColor" cx="25" cy="25" r="5"/>';
      return btn(
        'turn:' + j,
        '<svg aria-hidden="true" viewBox="0 0 50 50"><path stroke="currentColor" stroke-width="4" d="' +
          items +
          '"/>' +
          center +
          '</svg>',
        (state ? 'on ' : '') + (j === b.source ? 'origin' : ''),
        'aria-label="第 ' +
          (Math.floor(j / b.n) + 1) +
          ' 行，第 ' +
          ((j % b.n) + 1) +
          ' 列，' +
          (state ? '已亮' : '未接通') +
          '，端口' +
          ['上', '右', '下', '左'].filter((x, k) => has(mask, k)).join('') +
          '" ' +
          (s.usedBoard ? 'disabled' : '')
      );
    })
    .join('');
  return [
    '电路调试',
    block(
      row(
        '<span class="soft">点按方块顺时针旋转</span>',
        '<b class="num mint">' + b.lit.size + ' / ' + b.tiles.length + '</b>'
      ) + paragraph('让左侧的金色电源接通所有方块，电源本身也可以旋转。工坊会继续运行。')
    ) +
      '<div class="board" style="--n:' +
      b.n +
      '">' +
      grid +
      '</div>' +
      block(
        s.usedBoard
          ? notice('全线接通！获得 2 枚芯片和一笔调试经费。下次换代或巡航交付后会补充新板。', 'ok mt') +
              btn('tab:2', '安装自动模块', 'btn wide mt')
          : row(btn('turn:-1', '提示 · 帮转一格', 'softbtn grow'), btn('resetBoard', '重新布线', 'softbtn grow')) +
              paragraph('奖励 2 芯片 + 调试经费。未解完的电路会随存档保留。')
      ),
  ];
}

function eventPage(s) {
  if (s.event < 0)
    return [
      '夜班手记',
      notice('值班助手已经处理了这条来信。详情见运行日志。', 'ok') + btn('log', '查看日志', 'softbtn wide mt'),
    ];
  const event = EVENTS[s.event];
  return [
    event[0],
    block(row(portrait(), '<span class="quote">' + event[1] + '</span>')) +
      '<div class="g2">' +
      [0, 1]
        .map(j =>
          btn(
            'eventPick:' + j,
            '<strong>' + event[2 + j * 2] + '</strong><small>' + event[3 + j * 2] + '</small>',
            'pick'
          )
        )
        .join('') +
      '</div>' +
      paragraph('效果持续 64 个游戏秒。剩余 ' + Math.ceil(s.eventLeft) + ' 秒，超时由小曜代选。'),
  ];
}

function endingPage(s, i) {
  const e = FUTURES[i];
  if (!has(s.meta.endings, i)) return ['文明回信', notice('抵达最后一个纪元后，这封信就会打开。')];
  return [
    e.end,
    block(
      '<div class="blueprint"><canvas id="end-art" width="480" height="266" aria-label="星际工坊"></canvas></div>'
    ) +
      block(row(heading('文明回信', 'book'), pill(e.name, 'amber')) + '<p class="quote mt">' + e.letter + '</p>') +
      block(
        stat('历轮最快', clockText(s.meta.best)) +
          stat('历轮交付', fmt(s.meta.jobs, 0)) +
          paragraph('结局后工坊继续接单。你也可以保留收藏，用回声开启另一条时间线。') +
          row(btn('tab:4', '收藏与回声', 'softbtn grow'), btn('close', '继续运行', 'btn grow'), 'mt')
      ),
  ];
}
function albumPage(s, i) {
  const e = ERAS[i],
    latest = s.meta.furthest;
  const list = ERAS.map((era, k) =>
    btn(
      'photo:' + k,
      k > latest ? icon('lock', 13) : pad(k + 1),
      'album-frame' + (k === i ? ' selected' : ''),
      'aria-label="纪元 ' +
        (k + 1) +
        ' ' +
        era.title +
        '" aria-pressed="' +
        (k === i) +
        '" ' +
        (k > latest ? 'disabled' : '')
    )
  ).join('');
  return [
    '小曜的相册',
    block(
      row(
        '<strong>' + pad(i + 1) + ' · ' + e.title + '</strong>',
        pill(e.when + (i < FUTURE ? ' · 历史主题' : ' · 虚构未来'), i < FUTURE ? '' : 'amber')
      ) +
        '<div class="blueprint mt"><canvas class="pixel" id="album-art" width="480" height="266" role="img" aria-label="' +
        e.title +
        '工坊插画"></canvas></div>' +
        '<p class="quote mt">' +
        e.quote +
        '</p>' +
        row(
          btn('photo:' + (i - 1), icon('left', 16) + '上一张', 'softbtn slim', i ? '' : 'disabled') +
            btn('postcard', icon('download', 17) + '存明信片', 'btn grow'),
          btn('photo:' + (i + 1), '下一张' + icon('right', 16), 'softbtn slim', i < latest ? '' : 'disabled'),
          'mt'
        )
    ) +
      block(
        row(
          heading('已到达 ' + (latest + 1) + ' / ' + ERAS.length, 'photo'),
          btn('era:' + i, '查看委托' + icon('right', 15), 'link')
        ) +
          '<div class="album-index">' +
          list +
          '</div>' +
          paragraph(
            '每抵达一章，我就为你留下一幅会动的画。挑好一帧，存成带手记的 PNG 明信片。相册在下一轮也会保留。'
          )
      ),
  ];
}

function guide() {
  return [
    '怎么玩',
    block(
      row(
        portrait(),
        '<div class="grow"><b>我是小曜，这座工坊的值班助手。</b><p>你来做选择，我来跑日常生产。放下手机也能推进。</p></div>'
      ) + btn('gallery', '今日展厅 · 直接试玩现代 AI 委托' + icon('right', 14), 'softbtn wide mt')
    ) +
      block(
        heading('从第一盏灯到星海', 'flag') +
          '<ol><li>点进度条看目标。每个纪元有两项研究和一份委托，知识、评测或交付要同时达标。</li><li>数据和算力供给实验，训练产生知识，复核提升可靠性。推理带回经费和数据。按设备旁的金币箭头升级。</li><li>电力不足会降频。打开「调度」平衡用电和算力。专注可短时提速，顶部可切换前台倍速。</li><li>点委托查看成果，答题盖章。玩电路能赚芯片，在「自动」安装模块。全部支线可跳过。</li><li>第 12 纪元起可投入工艺改良。第 18 纪元交付前，在「回声」选择虚构路线。终点有三封不同的信。</li></ol>'
      ) +
      block(
        heading('记录与时间', 'clock') +
          paragraph(
            '每 10 秒和重要操作后写入本机。隐藏、离线或休眠返回时按 1× 补算，单次上限 8 小时。暂停期间不累计。不同浏览器与文件位置可能不共享存档，换设备前请导出。'
          ) +
          paragraph('键盘可用空格触发专注、P 暂停、1–5 切换面板、Esc 关闭窗口。试飞支持方向键。')
      ) +
      block(row(btn('credits', '历史与虚构', 'softbtn grow'), btn('settings', '设置与存档', 'softbtn grow'))),
  ];
}
function creditsPage() {
  return [
    '智能纪元 · 关于',
    block(
      row(heading('Intelligence Epoch', 'echo'), pill('v1.0')) +
        paragraph(
          '一款从纸带走向星海的单机游戏。小曜、工坊、委托、美术和未来故事均为原创。模拟器没有连接真实模型，也不执行外部工具。'
        ) +
        paragraph('制作 · Astra Lab　　代码与原创美术 · MIT')
    ) +
      block(
        heading('怎样阅读这条时间线', 'book') +
          paragraph(
            '前 18 章选取真实事件，年份表示代表性论文、公开介绍或相应研究时期。为游戏节奏，多个并存方向按顺序排列。模型名和产品名仅用于标明史实。'
          ) +
          paragraph(
            '所有倍率、参数取舍、虚拟订单、可靠性比例和节奏均为平衡设定。早期“训练”也包含非学习型搜索。现代工艺回路把研发、实测和复核简化为三个队列，不代表现实中的自主升级。'
          ) +
          notice('2027 年起为虚构。十倍增速和 GPT-Ada 成为最弱模型是可选情景，不是事实或预测。', 'amber mt')
      ) +
      block(
        heading('资料索引', 'link') +
          paragraph('截至 2026 年 12 月 21 日的选材。史料内置，点击出处才会访问外部站点。') +
          '<details><summary>从符号 AI 到 Transformer</summary>' +
          sourcesHtml(['dart', 'stanford', 'rosen', 'back', 'alex', 'attn']) +
          '</details>' +
          '<details><summary>GPT、对话、推理与工具</summary>' +
          sourcesHtml([
            'pre',
            'two',
            'three',
            'ada',
            'instructPost',
            'instruction',
            'chat',
            'four',
            'tool',
            'omni',
            'reason',
            'agent',
            'five',
          ]) +
          '</details>' +
          '<details><summary>现代协作与 Voyager</summary>' +
          sourcesHtml(['slides', 'astra', 'astraCard', 'voyager', 'adaCard']) +
          '</details>' +
          '<details><summary>计算预算与评测的设计参考</summary>' +
          sourcesHtml(['budget', 'verify']) +
          '</details>'
      ) +
      block(btn('tab:3', '浏览 24 张时代委托', 'btn wide')),
  ];
}

function settingsPage(s, d) {
  const snapshot = d.snap;
  return [
    '设置与存档',
    block(
      row(heading('本轮进度', 'save'), btn('help', '游戏指南', 'link')) +
        stat('当前纪元', pad(s.era + 1) + ' · ' + ERAS[s.era].title) +
        stat('游戏时长', clockText(s.time)) +
        notice(d.status, d.error ? 'amber mt' : 'ok mt') +
        (d.skew ? btn('calibrate', '按本机时间校准', 'softbtn wide mt') : '') +
        paragraph(
          '每 10 秒自动保存。离开后以 1× 补算，最多 8 小时，暂停不补算。手动恢复和导入从记录时刻继续，不追加离线收益。'
        ) +
        '<div class="g2 mt">' +
        btn('snapshot', snapshot ? '更新手动快照' : '建立手动快照', 'softbtn') +
        btn('restore:2', '恢复快照', 'softbtn', snapshot ? '' : 'disabled') +
        btn('restore:1', '恢复自动备份', 'softbtn', d.backup ? '' : 'disabled') +
        btn('export', icon('download', 16) + '导出存档', 'softbtn') +
        btn('import', icon('upload', 16) + '导入存档', 'softbtn') +
        btn('saveNow', '立即保存', 'softbtn') +
        '</div>' +
        (snapshot ? paragraph('快照 · ' + dateText(snapshot.at) + ' · ' + ERAS[snapshot.game.era].title) : '') +
        (d.problem
          ? '<div class="buttons">' +
            btn('takeover', '使用本页进度接管', 'danger') +
            btn('reload', '读取已存进度', 'softbtn') +
            '</div>'
          : '')
    ) +
      block(
        heading('游戏偏好', 'gear') +
          toggle('操作音效', '合成按键和提示音，不含音乐。', 'sound', s.sound) +
          toggle('场景动画', '关闭后仅播放需要操作的试飞。', 'switch:motion', s.motion) +
          toggle('手记事件', '关闭后助手会直接代选，不打断生产。', 'switch:stories', s.stories)
      ) +
      block(row(btn('credits', '关于与史料', 'link'), btn('reset', '清空全部进度', 'danger'))),
  ];
}
function restorePage(d) {
  const x = d.pending,
    game = x.game;
  return [
    d.page === 'restore' ? '确认恢复' : '确认导入',
    tile(
      stat('记录时间', dateText(x.at)) +
        stat('将回到', pad(game.era + 1) + ' · ' + ERAS[game.era].title) +
        stat('项目', stepName(game)) +
        stat('时长', clockText(game.time)) +
        stat('已收集印章', stampCount(game) + '/24')
    ) +
      notice('将替换本页和本机自动进度，包括永久收藏。可先导出现有进度。恢复不会额外结算离线时间。', 'amber mt') +
      row(btn('back', '返回', 'softbtn grow'), btn('apply', '确认替换', 'btn grow'), 'mt'),
  ];
}
function offlinePage(s, d) {
  const r = d.report,
    b = r.before;
  const notes = r.back
    ? '检测到系统时间回退，本次未补算。'
    : r.anomaly
      ? '间隔过长，最多补算 8 小时。'
      : '按正常 1× 速度模拟了离线生产和自动规则。';
  return [
    '欢迎回来',
    block(row(portrait(), '<div class="grow"><b>小曜的值班报告</b><p>' + notes + '</p></div>')) +
      block(
        tile(
          stat('计入时长', spanTime(r.spent)) +
            stat('时代变化', ERAS[b.era].title + ' → ' + ERAS[s.era].title) +
            stat('完成项目', s.completed - b.completed) +
            stat('交付委托', s.meta.jobs - b.jobs) +
            stat('自动采购', s.meta.autos - b.autos) +
            stat('经费净变化', signed(s.cash - b.cash), s.cash >= b.cash ? 'mint' : 'warn')
        ) +
          paragraph('经费净变化已扣除自动采购。运行日志会保留最近 42 条记录。') +
          (b.era < s.era ? btn('album:' + b.era, icon('photo', 17) + '回看离线期间的工坊', 'softbtn wide mt') : '')
      ) +
      row(btn('log', '运行日志', 'softbtn grow'), btn('close', '回到工坊', 'btn grow')),
  ];
}

export function modalPage(s, f, d) {
  const i = d.i;
  switch (d.page) {
    case 'era':
    case 'order':
      return cardPage(s, d);
    case 'unit':
      return unitPage(s, f, i);
    case 'chain':
      return chainPage(s, f);
    case 'links':
      return linksPage(s, f, d);
    case 'energy':
      return [
        '电力与降频',
        block(
          mechanism(s, f).x +
            paragraph('用电超过供给时，各台设备按供电比例一起降频。升级电源、改用节能模式或启用低耗保护都能缓解。')
        ) + row(btn('machine:5', '查看电源', 'softbtn grow'), btn('tab:1', '调整模式', 'btn grow')),
      ];
    case 'reliable':
      return [
        '模型评测与可靠性',
        block(
          mechanism(s, f).y +
            stat('复核能力', fmt(f.checkCap)) +
            stat('每批复核成本', fmt(f.reviewCost, 2)) +
            paragraph(
              '可靠性是本轮完成独立复核的实验占比。它影响推理收入和委托进度，游戏里的 100% 只表示本批已检查，不代表现实模型没有错误。'
            )
        ) + row(btn('machine:3', '查看评测台', 'softbtn grow'), btn('tab:1', '调整策略', 'btn grow')),
      ];
    case 'machine':
      return [
        stationName(s, i),
        block(
          row(
            pix(MACHINES[i].id, 56),
            '<div class="grow"><b>Lv.' +
              s.levels[i] +
              ' / ' +
              maxLevel(s) +
              '</b><p>' +
              MACHINES[i].help +
              '</p></div>'
          )
        ) +
          block(changeLine(s, f, i)) +
          row('<span class="tagged">' + pix('cash', 20) + '经费 ' + fmt(s.cash, 0) + '</span>', chipCost(s, i)),
      ];
    case 'study':
      return studyPage(s, f);
    case 'future':
      return futurePage(s);
    case 'album':
      return albumPage(s, i);
    case 'trial':
      return comparisonPage(s, d);
    case 'traceChart':
      return tracePage(d);
    case 'gallery':
      return [
        '今日展厅',
        block(
          notice('这里的应用、简报、曲线和星舟都是原创模拟作品。点进委托可以试玩、下载并对照真实公开案例。', 'ok')
        ) +
          '<div class="work-grid">' +
          WORKS.map(w =>
            btn(
              'work:' + w.id,
              '<img alt="" src="' +
                workImage(w) +
                '"><span>' +
                w.name +
                ' · ' +
                w.format +
                '</span><strong>' +
                w.action +
                icon('right', 14) +
                '</strong>',
              'work-card'
            )
          ).join('') +
          '</div>' +
          block(
            paragraph(
              '史料选至 2026 年 12 月 21 日。四份委托均可提前体验。游戏不会联机生成内容，也不需要真实模型权限。'
            ) + btn('trial', icon('lab', 16) + '接下来会怎样？试跑虚构的 2027', 'softbtn wide mt')
          ),
      ];
    case 'rd':
      return rdPage(s, f);
    case 'circuit':
      return circuitPage(s);
    case 'event':
      return eventPage(s);
    case 'ending':
      return endingPage(s, i);
    case 'help':
      return guide();
    case 'credits':
      return creditsPage();
    case 'settings':
      return settingsPage(s, d);
    case 'log':
      return [
        '运行日志',
        paragraph('最新在前，保留本轮最近 42 条。') +
          '<div class="ledger">' +
          s.log
            .map(
              l =>
                '<div class="entryline ' +
                l.kind +
                '"><time>' +
                clockText(l.time) +
                '</time><span>' +
                esc(l.text) +
                '</span></div>'
            )
            .join('') +
          '</div>',
      ];
    case 'offline':
      return offlinePage(s, d);
    case 'restore':
    case 'pending':
      return restorePage(d);
    case 'import':
      return [
        '导入存档',
        stack(
          paragraph('选择本游戏导出的 JSON，或粘贴整段存档。检查通过后还需确认。') +
            '<input type="file" id="file" accept=".json,application/json" hidden>' +
            btn('pickFile', icon('upload') + '选择本地文件', 'softbtn') +
            '<textarea id="loadText" spellcheck="false" maxlength="80000" aria-label="存档文本" placeholder="在此粘贴完整存档"></textarea>' +
            btn('importText', '检查存档', 'btn')
        ),
      ];
    case 'export':
      return [
        '导出存档',
        stack(
          paragraph('存档包含当前进度、设置和永久收藏。可以下载 JSON，或复制完整文本，换设备时再导入。') +
            '<textarea id="outText" aria-label="导出内容" readonly spellcheck="false">' +
            esc(d.raw) +
            '</textarea>' +
            row(
              btn('copySave', icon('copy', 16) + '复制文本', 'softbtn grow'),
              btn('download', icon('download', 16) + '下载 JSON', 'btn grow')
            )
        ),
      ];
    case 'rewind':
      return [
        '让时光倒流',
        stack(
          notice('本轮将结束。重回 1956 年后，设备、临时资源、工艺改良和已装模块会重新开始。', 'amber') +
            paragraph(
              '本次可获得 ' +
                reward(s) +
                ' 回声。永久升级、勋章、印章、试飞纪录与结局都会留下。重启后可重新选择未来分支。'
            ) +
            row(
              btn('back', '再想想', 'softbtn grow'),
              btn('rewindNow', '开启下一轮', 'btn grow', canLoop(s) ? '' : 'disabled')
            )
        ),
      ];
    case 'reset':
      return [
        '清空全部进度',
        stack(
          notice('这会删除本游戏在本机的自动存档、备份、手动快照和全部收藏。操作无法撤销。', 'amber') +
            paragraph('如需保留，请先导出。输入“重置”两字后才能继续。') +
            '<input id="resetWord" type="text" autocomplete="off" aria-label="输入重置" placeholder="重置">' +
            row(btn('back', '取消', 'softbtn grow'), btn('erase', '清空并重新开始', 'danger grow'))
        ),
      ];
    case 'takeover':
      return [
        '使用本页进度',
        stack(
          notice('确认后将用本页的进度覆盖本机自动存档。其他打开的游戏页会停止自动保存。', 'amber') +
            row(btn('back', '取消', 'softbtn grow'), btn('force', '确认接管', 'danger grow'))
        ),
      ];
    case 'calibrate':
      return [
        '校准存档时间',
        stack(
          notice(
            '如果本机日期和时区已正确，确认后将以当前时刻开始累计新的离线收益。此前的时间差不再补算，工坊进度不变。',
            'amber'
          ) + row(btn('back', '取消', 'softbtn grow'), btn('setTime', '确认校准', 'btn grow'))
        ),
      ];
    default:
      return ['智能纪元', paragraph('工坊运行中。')];
  }
}
