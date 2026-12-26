import { KITE_POINTS, KITE_FACES } from './kite.js';
import { starsList, demoState, paintDemo } from './demos.js';
import { lightCurve } from './observations.js';
import { visitorDeck } from './presentation.js';
import { layer } from './pixel.js';

// These short notes distinguish documented examples from the original
// workshop exercises. Nothing in the gallery calls a model or a web service.
export const WORKS = [
  {
    id: 11,
    choice: 0,
    name: '软件与工具',
    action: '星图检索',
    format: 'CSV',
    file: 'toy-star-table.csv',
    sources: ['tool', 'voyager'],
    desc: '2023 年，函数调用让应用可以接收结构化参数。2026 年的 Voyager 公告还介绍了一个工程师指定设计与测试、GPT-Ada 助手协作构建专用 JavaScript 引擎的案例。',
    scope: '只筛选 4 条虚构观测，导出完整星表。',
  },
  {
    id: 14,
    choice: 0,
    name: '演示与设计',
    action: '星港简报',
    format: 'PPTX',
    file: 'star-port-briefing.pptx',
    sources: ['agent', 'slides'],
    desc: 'ChatGPT agent 的发布示例包括把网页资料或截图整理成演示文稿。ChatGPT 的幻灯片功能可创建和编辑演示稿。发布前仍需核对来源、数字和排版。',
    scope: '三页可编辑简报，含原生图表与数据表。封面会带上你此刻的工坊画面。',
  },
  {
    id: 16,
    choice: 2,
    name: '科学问题',
    action: '光变拟合',
    format: 'CSV',
    file: 'simulated-light-curve.csv',
    sources: ['astra', 'astraCard'],
    desc: 'GPT-6.3 Astra 的资料涵盖了科学推理测评、数据分析和工程仿真。解题表现和独立复现实验是不同的证据，真实研究还要核对假设与误差。',
    scope: '用 29 个模拟点搜索周期，另留 10 个点检验。可下载观测值、两次拟合及残差。',
  },
  {
    id: 17,
    choice: 0,
    name: '三维与游戏',
    action: '星舟试飞',
    format: 'OBJ',
    file: 'kite-01.obj',
    sources: ['voyager', 'adaCard'],
    desc: 'Voyager 介绍了 GPT-Ada 整合笔记本电脑部件的三维设计，还展示了候选模型制作动画和游戏原型的案例。各案例的模型和条件有区别，预览只面向部分受邀企业。',
    scope: '旋转查看原创星舟，点「进入试飞」采星。下载的是同一架飞船的无贴图三维网格。',
  },
];
const workImages = new Map();
export function workImage(work) {
  if (!workImages.has(work.id)) {
    const canvas = layer(360, 182),
      view = demoState(work.id);
    view.choice = work.choice;
    paintDemo(canvas, view, 2.15);
    workImages.set(work.id, canvas.toDataURL());
  }
  return workImages.get(work.id);
}
const csvText = rows => '\ufeff' + rows.map(cells => cells.join(',')).join('\r\n') + '\r\n';
export function souvenir(id, cover) {
  const work = WORKS.find(w => w.id === id);
  if (!work) return null;
  let content,
    type = 'text/csv;charset=utf-8';
  if (id === 11) {
    content = csvText([['虚构星号', '色组', '模拟距离（光年）', '检索分组'], ...starsList]);
  } else if (id === 14) {
    content = visitorDeck(cover);
    type = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
  } else if (id === 16) {
    const { points, fits } = lightCurve();
    content = csvText([
      ['模拟时标', '模拟光变', '用途', '单频拟合', '双频拟合', '观测减去双频拟合'],
      ...points.map(({ x, y, hold }) => [
        x.toFixed(2),
        y.toFixed(5),
        hold ? '留出' : '训练',
        fits[1].predict(x).toFixed(5),
        fits[2].predict(x).toFixed(5),
        (y - fits[2].predict(x)).toFixed(5),
      ]),
    ]);
  } else {
    type = 'text/plain;charset=utf-8';
    content = [
      '# Intelligence Epoch | original low-poly display model | MIT',
      'o Kite_01',
      ...KITE_POINTS.map(pt => 'v ' + pt.join(' ')),
      ...KITE_FACES.map(([indices]) => 'f ' + indices.map(x => x + 1).join(' ')),
      '',
    ].join('\n');
  }
  return { filename: work.file, content, type };
}
