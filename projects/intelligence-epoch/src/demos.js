import { lightCurve } from './observations.js';
import { kite } from './kite.js';
import { pen, noiseSource } from './pixel.js';
import { ERAS, FUTURE } from './eras.js';
import { FUTURES, PROFILES } from './catalog.js';
import { clamp } from './engine.js';

export const DEMO_CHOICES = [
  ['全关', '只开甲', '甲乙都开'],
  ['初始边界', '调整一次', '再次拟合'],
  ['晴天记录', '雾天记录', '查看解释'],
  ['初始预测', '回传一次', '逐渐收敛'],
  ['原始照片', '特征窗口', '分类结果'],
  ['按词阅读', '标出联系', '查看指代'],
  ['未标注', '少量标签', '重新归档'],
  ['给出开头', '温暖续写', '奇幻续写'],
  ['ada', 'babbage', 'curie', 'davinci'],
  ['对比 A / B', '偏好 A', '偏好 B'],
  ['提出问题', '第一次回答', '再短一些'],
  ['全部', '红色星体', '蓝色星体'],
  ['仅图像', '附加声波', '同步字幕'],
  ['候选一', '候选二', '核对耗能'],
  ['01 封面', '02 图表', '03 小结'],
  ['统一排队', '快慢分路', '查看回执'],
  ['原始观测', '试拟合', '比对残差'],
  ['旋转模型', '俯视结构', '进入试飞'],
  ['守望 1.4×', '合流 3×', '跃迁 10×'],
  ['低潮', '涨潮', '自动随动'],
  ['西侧观测', '东侧观测', '拼合星图'],
  ['甲城', '乙城', '联合广播'],
  ['第一段', '第二段', '全部航线'],
  ['发出信号', '点亮星海', '读信'],
];
export function demoState(i, branch = 2) {
  return {
    id: i,
    choice: [0, 1, 1, 1, 1, 1, 1, 1, 0, 0, 1, 0, 2, 0, 0, 1, 1, 0, branch, 2, 2, 2, 2, 1][i],
    wrong: false,
    time: 0,
    flight: null,
  };
}
const demoInk = '#0b172b',
  demoMint = '#70ebcd',
  demoGold = '#ffcb80',
  demoRose = '#ff8d92',
  demoBlue = '#6abbff',
  demoViolet = '#c4a5ff',
  demoWhite = '#ebf7ff',
  demoDim = '#849ebb';
export const starsList = [
  ['YR-07', '橙红', '59.7', 'A'],
  ['YN-42', '蓝白', '28.3', 'B'],
  ['YD-26', '橙红', '92.0', 'A'],
  ['YZ-18', '蓝白', '33.4', 'B'],
];
function demoLabel(p, txt, x, y, color = demoWhite, size = 12, align = 'left', bold = false) {
  const c = p.ctx;
  c.fillStyle = color;
  c.font = (bold ? 'bold ' : '') + size + 'px "Noto Sans CJK SC","Microsoft YaHei","PingFang SC",sans-serif';
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillText(txt, x, y);
}
function textPanel(p, x, y, w, h, c = '#1d3550') {
  p.rounded(x, y, w, h, 4, c);
  p.rounded(x + 1, y + 1, w - 2, h - 2, 3, '#122138');
}
function pulseTrail(p, points, t, color = demoMint) {
  p.path(points, '#355573', 2);
  const n = points.length / 2 - 1;
  const a = (t % 1) * n,
    j = Math.floor(a) * 2,
    q = a % 1;
  const x = points[j] + (points[j + 2] - points[j]) * q,
    y = points[j + 1] + (points[j + 3] - points[j + 1]) * q;
  p.rect(x - 1, y - 1, 4, 4, color);
  p.glow(x, y, 7, color, 0.45);
}
function demoBase(p, tag, index) {
  const { rect, grad, glow } = p;
  grad(0, 0, 360, 182, ['#101c34', '#091526']);
  glow(174, 50, 150, '#3b64c1', 0.065);
  for (let x = 8; x < 360; x += 12) for (let y = 6; y < 182; y += 12) rect(x, y, 1, 1, '#33446275');
  demoLabel(p, 'LAB / ' + String(index + 1).padStart(2, '0'), 13, 15, demoMint, 10);
  demoLabel(p, tag, 347, 15, demoDim, 10, 'right');
  rect(13, 28, 334, 1, '#2d405b');
}
function drawLogic(p, t, c) {
  const { rect, rounded, circle, glow, path } = p;
  for (let k = 0; k < 2; k++) {
    const on = c > k,
      co = on ? demoMint : demoDim,
      y = 72 + k * 55;
    textPanel(p, 18, y - 17, 78, 34);
    demoLabel(p, (k ? '乙' : '甲') + '   ' + (on ? 'ON' : 'OFF'), 57, y, co, 12, 'center', true);
    const pts = [96, y, 118, y, 118, 91 + 15 * k, 143, 91 + 15 * k];
    if (on) pulseTrail(p, pts, t * 0.85, co);
    else path(pts, '#3c5370', 2);
  }
  rounded(143, 73, 55, 51, 8, '#435977');
  rounded(145, 75, 51, 47, 6, '#172844');
  demoLabel(p, 'AND', 171, 98, demoWhite, 14, 'center', true);
  const on = c === 2;
  if (on) pulseTrail(p, [198, 98, 237, 98, 237, 130, 281, 130], t, demoGold);
  else path([198, 98, 237, 98, 237, 130, 281, 130], '#3c5370', 2);
  rect(273, 119, 30, 14, '#5d7294');
  rect(275, 136, 26, 3, '#395777');
  circle(288, 90, 31, '#5d7393');
  circle(288, 90, 29, on ? '#ffdc91' : '#16283a');
  path([279, 118, 279, 89, 287, 96, 296, 89, 296, 118], on ? '#fff9b9' : '#68819c', 2);
  if (on) glow(288, 90, 65, '#ffb03f', 0.59);
  demoLabel(p, on ? '回路接通' : '等待两个输入', 288, 156, on ? demoGold : demoDim, 11, 'center');
}
function drawDots(p, t, c) {
  const { rect, line } = p,
    rand = noiseSource(621);
  const slope = [0, 0.24, 0.46][c],
    offset = [22, 8, 0][c];
  line(28, 148, 238, 148, demoDim);
  line(28, 41, 28, 148, demoDim);
  let hit = 0;
  for (let j = 0; j < 40; j++) {
    const x = rand(39, 222),
      y = rand(46, 140);
    const above = y < 94 - 0.46 * (x - 128);
    const correct = above === y < 94 - slope * (x - 128) + offset;
    if (correct) hit++;
    if (above) p.poly([x - 4, y + 3, x, y - 4, x + 4, y + 3], demoMint);
    else rect(x - 3, y - 3, 6, 6, demoGold);
    if (!correct) p.ring(x, y, 5, 5, demoRose);
  }
  line(30, 94 + 98 * slope + offset, 226, 94 - 98 * slope + offset, demoWhite, 1);
  demoLabel(p, '分类正确', 282, 65, demoDim, 11, 'center');
  demoLabel(p, hit + ' / 40', 282, 90, demoWhite, 18, 'center', true);
  demoLabel(p, '红圈表示错分', 282, 119, demoRose, 10, 'center');
  demoLabel(p, 'x₁', 235, 159, demoDim, 10);
  demoLabel(p, 'x₂', 11, 44, demoDim, 10);
}
function drawTree(p, t, c) {
  const { path } = p;
  const cases = [
    ['雾天？', 20, 85, 73],
    ['检查灯泡', 134, 48, 86],
    ['检查密封', 134, 121, 86],
    ['灯泡完好', 250, 48, 90],
    ['发现水迹', 250, 121, 90],
  ];
  for (let j = 0; j < 2; j++) {
    const y = 65 + j * 73,
      a = [91, 102, 111, 102, 111, y, 134, y],
      b = [219, y, 250, y];
    if ((!c && !j) || (c && j)) {
      pulseTrail(p, a, t % 1);
      pulseTrail(p, b, t % 1, demoGold);
    } else {
      path(a, '#364963', 2);
      path(b, '#364963', 2);
    }
  }
  for (const [label, x, y, w] of cases) {
    const lit = x === 20 || (!c && y === 48) || (c && y === 121);
    textPanel(p, x, y, w, 34, lit ? demoMint : '#263957');
    demoLabel(p, label, x + w / 2, y + 17, lit ? demoWhite : demoDim, 12, 'center');
  }
  demoLabel(
    p,
    c === 2 ? '下雨后反复出现，优先检查密封。' : '规则图 · 已标亮命中的路径',
    180,
    168,
    c === 2 ? demoGold : demoDim,
    11,
    'center'
  );
}

function curveDemo(p, t, c, science) {
  const { rect, path, circle } = p;
  const measured = science ? lightCurve() : null;
  const fit = science
    ? measured.fits[c]?.predict || (() => 0)
    : u =>
        100 +
        Math.sin(u * [0.034, 0.05, 0.057][c] + [0.55, 0.18, 0][c]) * [13, 21, 24][c] +
        Math.cos(u * 0.112) * [1, 6, 10][c];
  for (let m = 0; m < 5; m++) rect(28, 51 + 22 * m, 302, 1, '#253951');
  rect(27, 40, 1, 103, demoDim);
  let err = 0;
  const count = 39;
  for (let n = 0; n < count; n++) {
    const x = 31 + 7.65 * n;
    const actual = science ? measured.points[n].y : 100 + Math.sin(x * 0.057) * 24 + Math.cos(x * 0.112) * 10;
    const d = fit(x) - actual;
    err += Math.abs(d);
    if (science && c === 2) {
      const length = Math.min(9, Math.abs(d) * 2);
      rect(x, d > 0 ? 139 - length : 139, 3, length, d > 0 ? demoRose : demoViolet);
    }
    circle(x, actual, 1.5, science && measured.points[n].hold ? demoGold : demoMint);
  }
  if (!science || c > 0) {
    const coords = [];
    for (let x = 27; x < 332; x += 2) coords.push(x, fit(x));
    path(coords, science ? demoBlue : demoGold, 1);
    const x = 28 + ((t * 52) % 300);
    circle(x, fit(x), 3, demoWhite);
  }
  demoLabel(p, science ? '模拟光变 · 黄点留出' : '目标样本与预测波形', 28, 162, demoDim, 11);
  const label = science
    ? c
      ? '留出误差 ' + measured.fits[c].error.toFixed(2)
      : '尚未拟合'
    : '平均误差 ' + (err / count).toFixed(2);
  demoLabel(p, label, 332, 162, demoGold, 11, 'right');
}

function drawCat(p, t, c) {
  const { rect, sprite } = p;
  p.grad(13, 37, 200, 134, ['#30406d', '#875980', '#ef9675']);
  p.circle(167, 70, 20, '#ffdb98');
  for (let x = 13; x < 213; x += 20) {
    const y = 128 + Math.cos(x * 0.7) * 14;
    rect(x, y, 19, 171 - y, '#23254c');
    for (let j = 0; j < 4; j++) rect(x + 3 + j * 4, y + 3, 2, 3, demoGold);
  }
  rect(13, 151, 200, 19, '#121c3a');
  rect(13, 150, 200, 3, '#5f4b74');
  sprite(
    62,
    66,
    [
      '.1......1..........',
      '.11....11..........',
      '.121..121..........',
      '.12211221..........',
      '.11111111..........',
      '1111111111.........',
      '1133113311.........',
      '.11144111..........',
      '..11111111.........',
      '...1111111111..11..',
      '...11111111111..11.',
      '...111111111111.11.',
      '...111111111111.11.',
      '...11111111111111..',
      '..111..111111111...',
    ],
    { 1: '#171931', 2: '#de8a87', 3: demoGold, 4: demoRose },
    5
  );
  if (c > 0) {
    const y = 61 + (Math.floor(t * 2) % 4) * 17;
    rect(60, y, 99, 21, '#77f8ff26');
    rect(60, y, 99, 1, demoMint);
    p.path([58, 58, 159, 58, 159, 143, 58, 143, 58, 58], demoMint);
  }
  for (let j = 0; j < 3; j++) {
    const cat = ['原图', '耳朵', '尾巴'][j];
    demoLabel(p, cat, 233, 55 + j * 29, demoDim, 11);
    rect(270, 52 + j * 29, 66, 7, '#253d5d');
    rect(270, 52 + j * 29, (c ? 1 : 0) * [52, 57, 42][j], 7, demoMint);
  }
  demoLabel(p, c === 2 ? '识别为猫' : '等待分类', 285, 144, c === 2 ? demoGold : demoDim, 14, 'center', true);
}
function drawWords(p, t, c) {
  const tokens = ['邮差', '把', '信', '放到', '桌上', '它', '被', '风', '吹走'];
  const pos = [26, 68, 100, 135, 180, 215, 246, 278, 320];
  if (c > 0) {
    p.curve(215, 98, 157, 4, 100, 98, demoMint, 2);
    p.curve(215, 98, 198, 44, 180, 98, '#544e7d');
    p.curve(215, 98, 266, 21, 320, 98, demoGold);
    const z = (t * 0.5) % 1;
    p.circle(215 - z * 115, 98 - 188 * z * (1 - z), 3, demoWhite);
  }
  for (let j = 0; j < tokens.length; j++) {
    const active = c ? j === 2 || j === 5 : j === Math.floor(t * 3) % 9;
    const w = tokens[j].length * 14 + 9;
    p.rounded(pos[j] - w / 2, 92, w, 27, 3, active ? '#24665b' : '#22344d');
    demoLabel(p, tokens[j], pos[j], 105, active ? demoMint : demoWhite, 12, 'center');
  }
  demoLabel(
    p,
    ['按顺序读词元', '部分词对之间建立联系', '示意解读 · 风吹走了信'][c],
    180,
    149,
    demoDim,
    12,
    'center'
  );
}
function drawBookDemo(p, t, c) {
  const books = ['恒星图鉴', '观测手册', '月面传说', '星港旅行'];
  const labels = ['自然', '技术', '故事', '旅行'];
  for (let j = 0; j < 4; j++) {
    const y = 42 + j * 32,
      active = c === 2 || (c === 1 && j < 2);
    p.rounded(19, y, 109, 25, 2, '#213654');
    p.rect(19, y, 5, 25, [demoViolet, demoMint, demoGold, demoRose][j]);
    demoLabel(p, books[j], 33, y + 12, demoWhite, 12);
    pulseTrail(
      p,
      [130, y + 12, 168, y + 12, 180, 100, 212, y + 12, 243, y + 12],
      (t * 0.6 + j * 0.21) % 1,
      active ? demoMint : demoDim
    );
    textPanel(p, 243, y, 96, 25);
    demoLabel(p, active ? labels[j] : '待归档', 291, y + 12, active ? demoMint : demoDim, 11, 'center');
  }
  p.circle(181, 100, 16, '#243659');
  demoLabel(p, 'GPT', 181, 100, demoWhite, 11, 'center', true);
}
function textDemo(p, i, t, c) {
  const who = i === 7 ? '虚构故事' : i === 9 ? '偏好标注' : '模拟对话';
  demoLabel(p, who, 17, 49, demoGold, 11);
  if (i === 7) {
    const line = ['', '司机把一颗小星星装进了我的行李箱。', '末班车长出了白色的翅膀。'][c];
    p.rounded(17, 64, 326, 89, 4, '#182b46');
    demoLabel(p, '夜车驶向一座从未见过的车站。', 32, 87, demoWhite, 13);
    const n = Math.min(line.length, Math.floor((t % 7) * 8));
    demoLabel(p, line.slice(0, n) + (Math.floor(t * 2) % 2 ? '▍' : ''), 32, 120, demoMint, 13);
  } else if (i === 9) {
    demoLabel(p, '请用一句话告诉我怎么去观测台。', 93, 49, demoWhite, 12);
    for (let j = 0; j < 2; j++) {
      const y = 71 + j * 48,
        active = c === j + 1;
      textPanel(p, 17, y, 326, 39, active ? demoMint : '#34405c');
      demoLabel(
        p,
        ['A   往北走过小桥，台阶尽头就是观测台。', 'B   故事开始于七年前，那时的天很蓝……'][j],
        28,
        y + 20,
        active ? demoMint : demoDim,
        12
      );
    }
  } else {
    const chat = ['今晚有什么活动？', '今晚八点，屋顶花园有一场观星会。', '再短一点。', '八点，屋顶观星。'];
    for (let j = 0; j < [1, 2, 4][c]; j++) {
      const y = 36 + j * 35,
        x = j % 2 ? 18 : 195;
      p.rounded(x, y, j % 2 ? 252 : 145, 29, 5, j % 2 ? '#174039' : '#273853');
      demoLabel(p, chat[j], x + 12, y + 14, j % 2 ? demoMint : demoWhite, 12);
    }
  }
}

function apiDemo(p, t, c) {
  for (let j = 0; j < 4; j++) {
    const y = 40 + j * 33;
    const active = j === c;
    textPanel(p, 17, y, 95, 26, active ? demoMint : '#273c5a');
    demoLabel(p, PROFILES[j][0], 64, y + 13, active ? demoMint : demoDim, 12, 'center', active);
    pulseTrail(
      p,
      [111, y + 12, 130, y + 12, 145, 101, 166, 101],
      (t * 0.5 + 0.1 * j) % 1,
      active ? demoGold : demoDim
    );
  }
  textPanel(p, 166, 44, 179, 114);
  demoLabel(p, '北站 昴星   →   北 / 昴星', 179, 64, demoDim, 12);
  demoLabel(p, '东站 月亮   →   东 / 月亮', 179, 85, demoDim, 12);
  demoLabel(p, '西站 火星   →   西 / 火星', 179, 107, demoWhite, 12);
  demoLabel(p, PROFILES[c][1] + ' · 模拟路由', 179, 139, demoGold, 12);
}
function drawApp(p, c) {
  p.rounded(16, 37, 328, 132, 5, '#213655');
  p.rounded(17, 38, 326, 130, 4, '#11243a');
  for (let j = 0; j < 3; j++) p.circle(28 + j * 8, 46, 2, [demoRose, demoGold, demoMint][j]);
  demoLabel(p, '本地星表   /   ' + DEMO_CHOICES[11][c], 329, 47, demoBlue, 10, 'right');
  p.rect(20, 55, 320, 1, '#2a4764');
  const rows = starsList.filter(x => !c || x[3] === (c === 1 ? 'A' : 'B'));
  for (const [idx, r] of rows.entries()) {
    const y = 72 + idx * 25;
    const col = r[3] === 'A' ? demoRose : demoBlue;
    p.spark(35, y, col, 3);
    p.glow(35, y, 7, col, 0.5);
    demoLabel(p, r[0], 53, y, demoWhite, 11);
    demoLabel(p, r[1], 154, y, col, 11);
    demoLabel(p, r[2] + ' 光年', 327, y, demoDim, 11, 'right');
  }
}
function sceneAudio(p, t, c) {
  const { circle, rect, glow, ring } = p;
  const phase = (t * 0.26) % 1;
  const x = 180 + 56 * Math.cos(t * 1.4),
    y = 77 + 16 * Math.sin(t * 1.4);
  circle(180, 77, 17, '#ffc46f');
  glow(180, 77, 39, '#f59b39', 0.4);
  ring(180, 77, 56, 16, '#849abb');
  circle(x, y, 6, demoBlue);
  if (c > 0) {
    for (let j = 0; j < 100; j++) {
      const a = j / 100,
        h = (0.5 + 0.5 * Math.cos(24 * a + t)) * (5 + 11 * Math.abs(Math.sin(67 * a + t * 4)));
      rect(31 + j * 3, 129 - h, 2, h * 2, a < phase ? demoMint : '#385377');
    }
    rect(31 + 298 * phase, 111, 1, 35, demoGold);
  }
  if (c === 2)
    demoLabel(
      p,
      '[00:0' +
        Math.floor(phase * 4) +
        ']   ' +
        ['看那颗蓝色星球', '它绕过了太阳', '留下一圈光', '又回到原来的地方'][Math.floor(phase * 4)],
      180,
      162,
      demoWhite,
      12,
      'center'
    );
}
function demoRoute(p, t, c) {
  const sites = [
    [37, 124],
    [106, 52],
    [110, 137],
    [193, 90],
    [259, 56],
    [319, 113],
  ];
  const routes = [
    [0, 1, 3, 4, 5],
    [0, 2, 3, 5],
  ];
  for (let k = 0; k < 2; k++) {
    const pts = routes[k].flatMap(i => sites[i]);
    if (c === k || c === 2) pulseTrail(p, pts, t * 0.3, k === 1 ? demoMint : demoGold);
    else p.path(pts, '#2d3f5a');
  }
  sites.forEach(([x, y], j) => {
    p.circle(x, y, 9, demoInk);
    p.ring(x, y, 9, 9, demoBlue);
    demoLabel(p, String.fromCharCode(65 + j), x, y, demoWhite, 10, 'center');
  });
  demoLabel(
    p,
    ['方案一 · 4 段', '方案二 · 3 段', '示例能耗  方案一 48 / 方案二 32'][c],
    180,
    163,
    c === 2 ? demoMint : demoWhite,
    12,
    'center'
  );
}
function slidesDemo(p, t, c) {
  const { rect, circle, ring, rounded, spark } = p;
  rounded(38, 36, 284, 134, 5, '#f8eed8');
  rect(38, 39, 5, 128, '#e88869');
  if (c === 0) {
    demoLabel(p, '星港夜游', 59, 74, '#1b365a', 22, 'left', true);
    demoLabel(p, '客流回顾与展望', 60, 103, '#466581', 13);
    demoLabel(p, 'A  —  C     /     示例简报', 60, 135, '#8d5b4e', 10);
    circle(253, 99, 44, '#203c69');
    circle(253, 99, 24, '#f3a470');
    ring(253, 99, 56, 12, '#5986a4', -0.4, 0, Math.PI * 2, 2);
    spark(230, 75, '#f7f0b2');
  } else if (c === 1) {
    demoLabel(p, '夜间客流  /  人次', 53, 52, '#243f60', 11, 'left', true);
    [45, 68, 92].forEach((n, j) => {
      const x = 87 + j * 77,
        h = n * 0.74;
      rect(x, 140 - h, 29, h, ['#769aa8', '#3f667e', '#d67453'][j]);
      demoLabel(p, '' + n, x + 14, 131 - h, '#234164', 11, 'center', true);
      demoLabel(p, String.fromCharCode(65 + j) + ' 年', x + 14, 151, '#294468', 10, 'center');
    });
    rect(63, 140, 230, 1, '#8ca1ae');
  } else {
    demoLabel(p, 'C 年客流最高', 60, 66, '#20456a', 16, 'left', true);
    demoLabel(p, '92', 60, 109, '#cc5b42', 40, 'left', true);
    demoLabel(p, '人次', 114, 119, '#cc5b42', 12);
    demoLabel(p, '比 A 年多 47 人次。', 162, 95, '#27466c', 12);
    demoLabel(p, '保留夜间讲解场。', 162, 114, '#27466c', 12);
    demoLabel(p, '复核记录   A 45   /   B 68   /   C 92', 60, 151, '#637485', 10);
  }
  demoLabel(p, '0' + (c + 1), 311, 158, '#b66b58', 10, 'right');
}
function routerDemo(p, t, c) {
  const { rect } = p;
  for (let lane = 0; lane < 2; lane++) {
    const y = 64 + lane * 59;
    demoLabel(p, lane ? '长任务' : '短任务', 18, y, demoDim, 12);
    rect(69, y, 232, 2, '#2a4861');
    for (let j = 0; j < 6; j++) {
      if (!c && lane === 1) continue;
      const x = 72 + ((37 * j + t * (c && !lane ? 59 : 32)) % 224);
      const isLong = c ? lane : j % 2;
      rect(x, y - 6, isLong ? 22 : 10, 14, isLong ? demoViolet : demoMint);
      rect(x + 3, y - 4, 4, 2, demoWhite);
    }
    demoLabel(p, c ? (lane ? '核对' : '查找') : '等待', 334, y, c ? demoWhite : demoDim, 11, 'right');
  }
  demoLabel(
    p,
    c === 2 ? '查找与核对均有回执' : '同一组任务，两种分配方式',
    180,
    160,
    c === 2 ? demoMint : demoDim,
    12,
    'center'
  );
}

function starsField(p, t) {
  const rand = noiseSource(6894);
  for (let j = 0; j < 93; j++) {
    const k = rand(0, 1);
    const x = (rand(0, 360) + 18000 - ((t * (3 + k * 23)) % 360)) % 360;
    const y = rand(0, 182);
    if (k > 0.943) p.spark(x, y, '#9fc6ee', 1);
    else p.point(x, y, k > 0.5 ? '#547a9f' : '#253960');
  }
}
function shipModel(p, t, top) {
  p.ellipse(180, 146, 76, 10, '#0b122b');
  for (let j = 0; j < 3; j++) p.ring(180, 146, 89 - j * 12, 15 - j * 2, ['#475d8c', '#234064', '#35688e'][j]);
  kite(p, t, top);
  demoLabel(p, 'KITE 01', 17, 51, demoWhite, 13, 'left', true);
  demoLabel(p, top ? '俯视图' : '机库预览', 17, 70, demoDim, 10);
  demoLabel(p, '3D', 334, 154, demoMint, 12, 'right', true);
}

export function newFlight() {
  return {
    y: 93,
    goal: 93,
    time: 0,
    score: 0,
    spawn: 0,
    objects: [],
    ended: false,
    down: false,
    up: false,
    invincible: 0,
  };
}
export function advanceFlight(g, dt) {
  if (!g || g.ended) return;
  const d = clamp(dt, 0, 0.06);
  g.time += d;
  g.invincible = Math.max(0, g.invincible - d);
  if (g.up !== g.down) g.goal = clamp(g.goal + (g.up ? -1 : 1) * d * 145, 39, 164);
  g.y += clamp(g.goal - g.y, -162 * d, 162 * d);
  g.spawn -= d;
  if (g.spawn <= 0) {
    const k = Math.floor(g.time / 1.05 + 0.1),
      y = 99 + Math.sin(k * 1.63) * 48;
    g.objects.push({ x: 365, y, kind: 0 }, { x: 377, y: y < 95 ? y + 61 : y - 60, kind: 1 });
    g.spawn += 1.05;
  }
  for (const a of g.objects) {
    a.x -= (95 + g.time * 1.45) * d;
    if (!a.hit && Math.abs(a.x - 53) < 14 && Math.abs(a.y - g.y) < 13) {
      a.hit = true;
      if (!a.kind) g.score++;
      else if (!g.invincible) {
        g.score = Math.max(0, g.score - 1);
        g.invincible = 0.55;
      }
    }
  }
  g.objects = g.objects.filter(x => x.x > -20 && !x.hit);
  if (g.time >= 30) g.ended = true;
}
function drawFlight(p, g, t) {
  p.grad(0, 0, 360, 182, ['#0b1331', '#1b244e', '#553662']);
  starsField(p, g.time * 4);
  p.rect(0, 0, 360, 26, '#091429');
  demoLabel(p, '试飞  /  采星 ' + g.score, 12, 13, demoGold, 12);
  demoLabel(p, '剩余 ' + Math.ceil(Math.max(0, 30 - g.time)) + ' 秒', 345, 13, demoWhite, 12, 'right');
  for (const a of g.objects) {
    if (!a.kind) {
      p.spark(a.x, a.y, demoGold, 7);
      p.circle(a.x, a.y, 3, demoGold);
      p.circle(a.x, a.y, 1, demoWhite);
      p.glow(a.x, a.y, 13, demoGold, 0.42);
    } else {
      p.circle(a.x, a.y, 9, '#b7656e');
      p.circle(a.x - 2, a.y - 2, 7, '#ea987d');
      p.circle(a.x - 3, a.y - 5, 2, '#af576b');
      p.circle(a.x + 4, a.y + 1, 3, '#7f5366');
    }
  }
  const y = g.y;
  p.poly([23, y, 41, y - 4, 41, y + 4], demoMint);
  p.poly([31 + Math.sin(t * 27) * 4, y, 41, y - 3, 41, y + 3], demoWhite);
  p.poly([37, y - 11, 68, y, 37, y + 11, 44, y], g.invincible ? demoRose : demoWhite);
  p.poly([37, y + 11, 68, y, 44, y], '#6b99ce');
  p.rect(46, y - 3, 9, 4, demoBlue);
  if (g.ended) {
    textPanel(p, 81, 59, 198, 74, demoMint);
    demoLabel(p, '采集 ' + g.score + ' 颗星', 180, 83, demoWhite, 16, 'center', true);
    demoLabel(p, g.score >= 8 ? '已达成飞行勋章' : '目标 · 8 颗星', 180, 108, demoGold, 12, 'center');
  }
}

function demoFuture(p, i, t, c) {
  const { rect, circle, ring, glow, grad, poly, line, path, point, spark } = p;
  const rand = noiseSource(628 + i);
  if (i === 18) {
    const f = FUTURES[c];
    const data = [f.gen, f.try, f.check],
      colors = [demoBlue, demoGold, demoMint];
    for (let n = 0; n < 3; n++) {
      const y = 60 + n * 39;
      demoLabel(p, ['提案', '实测', '评测'][n], 15, y, demoWhite, 12);
      rect(53, y - 9, 229, 19, '#1b2c43');
      const count = Math.ceil(data[n] * 2);
      for (let k = 0; k < count; k++) {
        const x = 55 + ((t * 24 + n * 67 + (k * 228) / count) % 218);
        rect(x, y - 6, 5, 12, colors[n]);
      }
      demoLabel(p, '× ' + data[n], 339, y, colors[n], 12, 'right', true);
    }
    demoLabel(p, '同一基础条件下的倍率示意 · 未来虚构', 180, 164, demoDim, 10, 'center');
  } else if (i === 19) {
    const a = c === 0 ? 0 : c === 1 ? 1 : 0.5 + 0.5 * Math.cos(t * 0.88),
      y = 139 - 28 * a;
    grad(0, 29, 360, 153, ['#223361', '#e19377', '#ffdd99']);
    circle(284, 78, 29, '#ffe59e');
    glow(284, 78, 57, '#ff8b52', 0.4);
    grad(0, y, 360, 181 - y, ['#43919d', '#27567b', '#162642']);
    for (let j = 0; j < 90; j++) {
      const xx = (rand(0, 346) + t * 9) % 347;
      rect(xx, rand(y + 2, 181), rand(1, 17), 1, xx > 245 && xx < 314 ? demoGold : '#5a8da9');
    }
    const height = y + Math.sin(t * 1.6) * 2;
    rect(75, height - 8, 152, 9, '#193252');
    rect(84, height - 40, 134, 32, '#3c5677');
    for (let j = 0; j < 6; j++) rect(92 + j * 21, height - 34, 13, 19, demoGold);
    poly([68, height - 40, 150, height - 62 - a * 19, 226, height - 40], '#203454');
    path([69, height - 39, 150, height - 62 - a * 19, 226, height - 39], demoMint, 2);
    demoLabel(p, '浮动藏书楼', 151, height - 48, demoWhite, 11, 'center');
  } else if (i === 20) {
    const pts = Array.from({ length: 54 }, () => [rand(33, 328), rand(52, 157)]);
    const visible = x => c === 2 || (c === 0 ? x < 181 : x >= 181);
    for (let n = 0; n < pts.length; n++) {
      const [x, y] = pts[n];
      if (visible(x)) {
        if (n % 3 === 0) spark(x, y, demoMint, 2);
        else point(x, y, demoWhite);
        if (n > 0 && n < 16 && visible(pts[n - 1][0])) line(x, y, ...pts[n - 1], '#445c84');
      }
    }
    const x = 24 + ((t * 58) % 310);
    rect(x, 44, 1, 117, demoBlue);
    rect(180, 43, 1, 116, '#455679');
    demoLabel(p, 'W', 90, 164, demoDim, 10, 'center');
    demoLabel(p, 'E', 268, 164, demoDim, 10, 'center');
  } else if (i === 21) {
    const xs = [105, 255];
    for (const j of [0, 1]) {
      const x = xs[j],
        on = c === 2 || c === j;
      for (let k = 0; k < 4; k++)
        ring(
          x,
          101,
          16 + k * 11,
          16 + k * 11,
          on ? (Math.floor(t * 3) % 4 === k ? demoMint : '#355c74') : '#213345'
        );
      circle(x, 101, 17, j ? demoViolet : demoGold);
      glow(x, 101, 27, j ? demoViolet : demoGold, on ? 0.6 : 0.2);
      demoLabel(p, j ? '乙城' : '甲城', x, 164, on ? demoWhite : demoDim, 11, 'center');
    }
    if (c === 2)
      for (let k = 0; k < 24; k++) {
        const h = 4 + Math.sin(k * 0.86 + t * 4) * 6;
        line(145 + k * 3.1, 100 - h, 145 + k * 3.1, 100 + h, demoMint);
      }
  } else if (i === 22) {
    const pts = [
      [45, 131],
      [119, 55],
      [208, 119],
      [307, 61],
    ];
    for (let n = 0; n < 4; n++) {
      const [x, y] = pts[n];
      circle(x, y, 6, demoGold);
      glow(x, y, 30, demoGold, 0.5);
      ring(x, y, 21, 8, demoViolet, -0.47);
      if (n < 3 && n <= c) {
        const b = pts[n + 1],
          q = (t * 0.39 + n / 3) % 1;
        line(x, y, ...b, '#53779d');
        const a = x + (b[0] - x) * q,
          z = y + (b[1] - y) * q;
        poly([a - 6, z + 6, a, z - 10, a + 5, z + 5], demoMint);
      }
    }
  } else {
    const pts = [];
    for (let j = 0; j < 76; j++) {
      const theta = (j / 76) * Math.PI * 2;
      pts.push([180 + 42 * Math.cos(theta), 84 + 40 * Math.sin(theta)]);
    }
    for (let j = 0; j < 20; j++) pts.push([164 + j * 1.63, 130], [164 + j * 1.63, 137], [173 + j * 0.75, 143]);
    for (let j = 0; j < pts.length; j++) {
      const u = c === 0 ? (t * 0.29) % 1 : 1;
      const [x, y] = pts[j];
      const a = rand(0, 360),
        b = rand(29, 180);
      point(a + u * (x - a), b + u * (y - b), j % 3 === 0 ? demoMint : demoGold);
    }
    if (c !== 0) glow(180, 88, 46, demoGold, 0.21 + 0.12 * Math.cos(t * 2));
    if (c === 2) demoLabel(p, '第一盏灯，一直亮着。', 180, 161, demoWhite, 12, 'center');
  }
}

export function paintDemo(canvas, state, t) {
  const p = pen(canvas),
    i = state.id,
    c = state.choice;
  demoBase(p, i < FUTURE ? '委托模拟   /   ' + ERAS[i].lens : '虚构推演   /   ' + ERAS[i].lens, i);
  switch (i) {
    case 0:
      drawLogic(p, t, c);
      break;
    case 1:
      drawDots(p, t, c);
      break;
    case 2:
      drawTree(p, t, c);
      break;
    case 3:
      curveDemo(p, t, c, false);
      break;
    case 4:
      drawCat(p, t, c);
      break;
    case 5:
      drawWords(p, t, c);
      break;
    case 6:
      drawBookDemo(p, t, c);
      break;
    case 7:
    case 9:
    case 10:
      textDemo(p, i, t, c);
      break;
    case 8:
      apiDemo(p, t, c);
      break;
    case 11:
      drawApp(p, c);
      break;
    case 12:
      sceneAudio(p, t, c);
      break;
    case 13:
      demoRoute(p, t, c);
      break;
    case 14:
      slidesDemo(p, t, c);
      break;
    case 15:
      routerDemo(p, t, c);
      break;
    case 16:
      curveDemo(p, t, c, true);
      break;
    case 17:
      if (c === 2 && state.flight) drawFlight(p, state.flight, t);
      else shipModel(p, t, c === 1);
      break;
    default:
      demoFuture(p, i, t, c);
  }
}
