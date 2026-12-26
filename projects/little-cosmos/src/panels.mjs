import { toolList, styleName, styleChoices, packWorld, loadWorld } from './game.mjs';
import { levels } from './challenges.mjs';
import { scenes } from './scenes.mjs';
import { icon } from './icons.mjs';
import { drawIcon } from './atlas.mjs';

export const el = id => document.getElementById(id);
const ns = 'cosmic-creator.v1.';
const localCopy = new Map();
export function recall(key) {
  if (localCopy.has(key)) return localCopy.get(key);
  try { return localStorage.getItem(ns + key); } catch { return null; }
}
export function storeLocal(key, value) {
  localCopy.set(key, value);
  try {
    localStorage.setItem(ns + key, value);
    return localStorage.getItem(ns + key) === value;
  } catch { return false; }
}
export function loadWins() {
  try {
    const list = JSON.parse(recall('wins'));
    if (Array.isArray(list)) return new Set(list.filter(id => levels.some(s => s.id === id)));
  } catch { /* Hide malformed saves. */ }
  return new Set();
}
export function picture(key) { return '<canvas aria-hidden="true" data-art="' + key + '"></canvas>'; }
export function paintIcons(parent) {
  for (const item of parent.querySelectorAll('canvas[data-art]')) {
    drawIcon(item, item.dataset.art, el('nucleus'));
  }
}
const tag = (n) => String(n).padStart(2, '0');
const badge = '<span class="badge">' + icon('check') + '</span>';

export class Panels {
  constructor(app) {
    this.app = app;
    this.shell = app.sheet;
    this.body = el('sheetBody');
    el('closeSheet').onclick = () => this.close();
    this.shell.addEventListener('click', e => {
      if (e.target !== this.shell) return;
      const rect = this.shell.getBoundingClientRect();
      if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) this.close();
    });
    this.shell.addEventListener('close', () => { app.clock = 0; app.sync(); });
  }
  open(kind, label, title, content) {
    this.app.input.cancel(true);
    this.app.dismissRate();
    this.shell.dataset.kind = kind;
    el('sheetTag').textContent = label;
    el('sheetTitle').textContent = title;
    this.body.innerHTML = content;
    paintIcons(this.body);
    if (!this.shell.open) this.shell.showModal();
    this.body.scrollTop = 0;
  }
  close() {
    this.shell.close();
    this.app.clock = 0;
  }
  worlds() {
    const game = this.app.game, saved = recall('universe');
    const items = scenes.map(s => {
      const chosen = game.scene.id === s.id;
      return '<button class="item' + (chosen ? ' chosen' : '') + '" data-scene="' + s.id + '">' +
        picture(s.id === 'blank' ? s.art : 'scene/' + s.id) + '<span><strong>' + s.name + '</strong><small>' + s.note + '</small></span>' +
        (chosen ? badge : '') + '</button>';
    }).join('');
    this.open('worlds', '自由沙盒', '选择星系', '<div class="grid">' + items + '</div>' +
      '<div class="sectionTitle">我的星空</div><div class="row"><button id="saveWorld">' + icon('save') +
      '保存当前星空</button><button id="restoreWorld"' + (saved ? '' : ' disabled') + '>读取存档</button></div>' +
      '<p id="saveStatus" class="notes">' + (saved ? '已有一个存档，读取后从暂停状态开始。' : '可在当前浏览器保存一个星系。') +
      '</p><p class="notes">切换星系后可撤销。存档保留天体、星尘与镜头，轨迹会从读取时重新绘制。</p>');
    let confirm = false;
    for (const button of this.body.querySelectorAll('[data-scene]')) {
      button.onclick = () => {
        game.chooseScene(button.dataset.scene); this.close(); this.app.changed();
      };
    }
    el('saveWorld').onclick = () => {
      if (recall('universe') && !confirm) {
        el('saveWorld').textContent = '再次点击覆盖';
        el('saveStatus').textContent = '继续保存将替换之前的星空。';
        confirm = true; return;
      }
      const ok = storeLocal('universe', packWorld(game));
      el('saveWorld').textContent = '已保存'; el('saveWorld').disabled = true;
      el('restoreWorld').disabled = false;
      el('saveStatus').textContent = ok ? '星空已保存在当前浏览器。' : '浏览器限制存储，存档仅在本次打开期间有效。';
    };
    el('restoreWorld').onclick = () => {
      if (!loadWorld(game, recall('universe'))) {
        el('saveStatus').textContent = '存档已损坏或版本不兼容，当前星空仍保留。'; return;
      }
      this.close(); this.app.changed(); this.app.say('已读取，点击播放继续');
    };
  }
  map() {
    const won = this.app.wins;
    const items = levels.map((s, i) => {
      const chosen = this.app.game.trial?.spec.id === s.id;
      return '<button class="item level' + (chosen ? ' chosen' : '') + '" data-level="' + s.id + '">' +
        picture('scene/' + s.id) + '<span><strong><span class="number">' + tag(i + 1) +
        '</span>' + s.title + '</strong><small>' + s.goal + '</small></span>' + (won.has(s.id) ? badge : '') + '</button>';
    }).join('');
    const back = this.app.game.trial ? '<button id="leaveTrial" class="wide">' + icon('back') + '回到自由沙盒</button>' : '';
    this.open('map', '已完成 ' + won.size + ' / ' + levels.length, '星图挑战',
      '<div class="grid">' + items + '</div>' + back +
      '<p class="notes">任选一关。进入挑战时，自由沙盒会停在原处等你回来。</p>');
    for (const button of this.body.querySelectorAll('[data-level]')) {
      button.onclick = () => { this.close(); this.app.level(button.dataset.level); };
    }
    if (back) el('leaveTrial').onclick = () => { this.close(); this.app.leave(); };
  }
  options() {
    const game = this.app.game;
    if (game.trial || game.tool === 'view') return;
    const type = game.tool, conf = { ...game.config[type] };
    const options = styleChoices[type];
    let content = '';
    const block = (name, key, data, style = false) => {
      content += '<strong class="sectionTitle">' + name + '</strong><div class="choice' + (style ? ' style' : '') + '">';
      for (const [v, label] of data) {
        content += '<button data-field="' + key + '" data-value="' + v + '" aria-pressed="' + (conf[key] === v) + '">' +
          (style ? picture(v) : '') + label + '</button>';
      }
      content += '</div>';
    };
    if (options.length > 1) block(type === 'dust' ? '色彩' : '外观', 'style', options.map(v => [v, styleName[v]]), true);
    block(type === 'dust' ? '笔刷大小' : '相对质量', 'mass', [[.4, '小 · 0.4×'], [1, '标准'], [3, '大 · 3×']]);
    block(type === 'dust' ? '星尘方向' : '轻点时的初速度', 'auto', [[1, '顺时针'], [-1, '逆时针'], [0, '静止']]);
    content += '<p class="notes">' + (type === 'dust'
      ? '移动手指留下星尘。星尘受引力影响，飞进天体后消失，最多同时保留 640 粒。'
      : '有其他天体时，轻点可以自动估算环绕速度。拖动时，以你画出的箭头为准。') + '</p>' +
      '<button class="primary wide" id="applyOptions">完成</button>';
    this.open('options', '创作工具', toolList.find(o => o.id === type).name + '设置', content);
    const buttons = this.body.querySelectorAll('[data-field]');
    for (const button of buttons) button.onclick = () => {
      const { field, value } = button.dataset;
      conf[field] = field === 'style' ? value : Number(value);
      for (const b of buttons) if (b.dataset.field === field) b.setAttribute('aria-pressed', String(b === button));
    };
    el('applyOptions').onclick = () => {
      game.config[type] = conf;
      this.app.updateTools(); this.close(); this.app.hint();
    };
  }
  guide() {
    const game = this.app.game;
    const setting = (key, title, desc, current) =>
      '<div class="entry"><div>' + title + '<small>' + desc + '</small></div><button class="switch" aria-label="' +
      title + '" data-setting="' + key + '" aria-pressed="' + current + '"></button></div>';
    const help = [
      ['如何创造星系', '<b>轻点空处</b>添加天体。有主星时，行星会尝试自动入轨。<b>按住并拖动</b>画出速度箭头，虚线预演未来轨迹，松手发射。拖到底部可取消。' +
        '</p><p>再点一次已选工具可调整外观、质量和入轨方向。选择星尘，沿着轨道画一笔。打开左上角星系菜单，选择空白宇宙就能从零开始。'],
      ['追踪、改速与双星', '轻点天体查看详情。追踪会把它保持在画面中央。选择改速后，从画面任意位置拖出新速度，轻点可让它瞬间停下。移除和改速都能撤销。' +
        '</p><p>在空白宇宙先放太阳，再在远处轻点添加第二颗太阳。自动入轨会平衡反冲，让它们围绕共同的质心旋转。'],
      ['镜头与时间', '用双指平移、缩放，或切换到观察工具单指平移。桌面可用滚轮缩放、右键拖动画面。点取景框可回到全景。再点已选中的观察工具可清屏观星，轻点星空即可返回。' +
        '</p><p>点击倍率切换 0.25× 到 8×。暂停时仍能摆放天体。挑战会等到布置完毕才开始。关闭网页前可在星系菜单里保存当前沙盒。'],
      ['模拟使用什么规则', '这是二维牛顿引力沙盒，使用自定单位。每个天体都会吸引其他天体，星尘只受力。接触时非弹性合并并保留质量和线动量，撞击喷出的尘埃只作视觉表现。' +
        '</p><p>黑洞是虚构的高质量吞噬体，光环是美术效果。轨迹线记录历史，预测虚线在模拟副本上计算。多体干扰、后续操作和预测步长都会改变实际结果。'],
      ['桌面快捷键', '<kbd>1</kbd> 到 <kbd>6</kbd> 依次选择工具，<kbd>空格</kbd> 暂停，<kbd>R</kbd> 重开，<kbd>F</kbd> 全景，<kbd>T</kbd> 轨迹，<kbd>H</kbd> 清屏观星。' +
        '</p><p><kbd>Ctrl / ⌘ Z</kbd> 撤销，增加 <kbd>Shift</kbd> 重做。<kbd>Esc</kbd> 取消当前操作。']
    ];
    this.open('help', '宇宙造物主', '玩法与设置',
      help.map(([title, text], i) => '<details' + (!i ? ' open' : '') + '><summary>' + title + '</summary><p>' + text + '</p></details>').join('') +
      '<strong class="sectionTitle">画面偏好</strong>' +
      setting('labels', '天体名称', '密集时只显示选中的名称', game.labels) +
      setting('flat', '正俯视', '取消倾斜投影，显示真实平面比例', game.camera.flat) +
      setting('reduced', '减少光效动画', '弱化碰撞闪光，停止星光闪动', this.app.sky.reduced) +
      '<p class="notes">Cosmic Creator 1.0 · 原创离线游戏 · MIT 许可</p>');
    for (const button of this.body.querySelectorAll('[data-setting]')) button.onclick = () => {
      const key = button.dataset.setting, active = button.getAttribute('aria-pressed') !== 'true';
      button.setAttribute('aria-pressed', String(active));
      if (key === 'flat') { game.camera.flat = active; this.app.resize(); }
      if (key === 'reduced') this.app.sky.reduced = active;
      if (key === 'labels') game.labels = active;
      this.app.savePreferences();
    };
  }
}
