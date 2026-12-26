import { World, G, SOFT2, STEP, TAU, barycenter, clamp, dist } from './dynamics.mjs';
import { CAPTURE_V, capturePair, backfill } from './scenes.mjs';

export const ZONES = [[66, 94], [122, 153], [184, 221]];
export const EXIT = { x: 80, y: -157, r: 34 };
export const levels = [
  {
    id: 'orbit', title: '第一圈', tool: 'planet', scale: 214, style: 'ocean',
    goal: '在光带内放一颗行星，让它绕太阳一圈。',
    hint: '轻点光带，让行星自动入轨。想快些看到结果，可以调到 4×。',
    success: '行星绕过了整整 360°，没有离开光带。',
    band: [118, 172], timeout: 28
  },
  {
    id: 'hit', title: '彗星投手', tool: 'comet', scale: 235, style: 'rust',
    goal: '从发射圈拖出彗星，击中运动的红色行星。',
    hint: '瞄准行星即将抵达的位置。拖到箭头的尖端，预览会提示能否命中。',
    success: '一次漂亮的拦截。彗星把质量和动量交给了行星。',
    pad: { x: -190, y: 0, r: 31 }, aim: { x: 112, y: -79 }, timeout: 12
  },
  {
    id: 'binary', title: '双日共舞', tool: 'sun', scale: 241, style: 'blue',
    goal: '在虚线圈内点亮第二颗太阳，让双星互绕一圈。',
    hint: '轻点虚线圈的中央。两颗太阳会朝相反方向起步，绕同一质心转动。',
    success: '两颗恒星围着共同的质心，各自跑完了一圈。',
    zone: { x: 85, y: 0, r: 51 }, timeout: 24
  },
  {
    id: 'dust', title: '星尘画师', tool: 'dust', scale: 225, style: 'jade',
    goal: '沿光带涂抹星尘，让至少 90 粒留在带内 5 秒。',
    hint: '用手指沿光带画出半圈。数量不够时，随时可以补画。',
    success: '小小的尘粒各自飞行，织出了一道星环。',
    band: [113, 174], timeout: 50
  },
  {
    id: 'sling', title: '深渊弹弓', tool: 'comet', scale: 246, style: 'violet',
    goal: '从发射圈拖出彗星，掠过黑洞内圈再穿过金色星门。',
    hint: '别对准星门，先从黑洞侧面经过。让弧线拐进星门，拖近箭头尖端可吸附。',
    success: '借黑洞的引力急转弯，彗星穿过了星门。',
    pad: { x: -185, y: 90, r: 32 }, aim: { x: 165, y: 0 }, timeout: 9
  },
  {
    id: 'trio', title: '行星三重奏', tool: 'planet', scale: 263, style: 'amber',
    goal: '每条光带各放一颗行星，让它们同时留在带内 12 秒。',
    hint: '依次轻点三条光带的中线。第三颗放好后，它们才会一起出发。',
    success: '三种不同的公转周期，也可以和谐共存。',
    timeout: 30
  },
  {
    id: 'feast', title: '一网打尽', tool: 'hole', scale: 260, style: 'violet',
    goal: '放一个黑洞，在 8 秒内吞下三颗飞来的彗星。',
    hint: '观察三条预测线，轻点靠近它们交汇的位置。也可以拖动，让黑洞跑起来。',
    success: '三颗彗星都跨过了黑洞的吞噬边界。',
    spot: { x: 32, y: -19 }, timeout: 8
  },
  {
    id: 'capture', title: '留住流浪者', tool: 'comet', scale: 289, style: 'ice',
    goal: '高速发射彗星，借双星减速，让它被俘获 4 秒。',
    hint: '起初要快到足以逃逸，再让彗星从移动的恒星前方擦过。拖到箭头尖端试试。',
    success: '彗星从正能量变为负能量。暂时被俘获后，它仍可能再次逃逸。',
    pad: { x: -208, y: 0, r: 34 }, aim: CAPTURE_V, timeout: 16
  }
];

function inBand(r, limits) { return limits[0] <= r && r <= limits[1]; }
const origin = { x: 0, y: 0 };

export function initialTrial(spec) {
  const w = new World(678453);
  switch (spec.id) {
    case 'hit':
      w.add({ type: 'sun', x: 0, y: 0, name: '曦和' });
      w.launch({ type: 'planet', x: -105, y: 0, m: .35, style: 'rust', name: '赤砾' });
      backfill(w, 8);
      break;
    case 'binary':
      w.add({ type: 'sun', x: -85, y: 0, name: '曦和' });
      break;
    case 'sling':
      w.add({ type: 'hole', x: 0, y: 0, name: '无昼' });
      break;
    case 'feast':
      for (const [x, y, vx, vy, name] of [
        [-202, -68, 136, 26, '雪一'], [185, -95, -121, 66, '雪二'], [-80, 186, 60, -133, '雪三']
      ]) w.add({ type: 'comet', x, y, vx, vy, name });
      backfill(w, 1.5);
      break;
    case 'capture':
      capturePair(w);
      backfill(w, 4);
      break;
    default:
      w.add({ type: 'sun', x: 0, y: 0, name: '曦和' });
  }
  return w;
}

// Specific mechanical energy of the visitor, measured in the pair's frame.
// A time-varying potential makes this a useful temporary-capture test only.
export function visitorEnergy(w, b, stars = w.bodies.filter(item => item.type === 'sun')) {
  const c = barycenter(stars);
  let energy = .5 * ((b.vx - c.vx) ** 2 + (b.vy - c.vy) ** 2);
  for (const star of stars) energy -= G * star.m / Math.sqrt(dist(star, b) ** 2 + SOFT2);
  return energy;
}

export class Trial {
  constructor(spec) {
    this.spec = spec;
    this.phase = 'setup';
    this.ids = [];
    this.lanes = [];
    this.t0 = 0;
    this.angle = 0;
    this.sweep = 0;
    this.timer = 0;
    this.pass = false;
    this.score = 0;
    this.progress = 0;
    this.reason = '';
    this.hints = false;
    this.status = spec.id === 'trio' ? '0 / 3' : '待开始';
  }
  clone() {
    return Object.assign(new Trial(this.spec), this, { ids: [...this.ids], lanes: [...this.lanes] });
  }
  get finished() { return this.phase === 'won' || this.phase === 'lost'; }
  allow(p) {
    const s = this.spec;
    if (this.finished || (this.phase === 'active' && s.id !== 'dust')) return '这次发射已开始，可以撤销后重试';
    if (s.pad && dist(s.pad, p) > s.pad.r + 2) return '请从标记的发射圈内起手';
    if (s.zone && dist(s.zone, p) > s.zone.r) return '请在第二颗太阳的虚线圈内起手';
    if (s.id === 'orbit' && !inBand(dist(p, origin), s.band)) return '请在光带内放置行星';
    if (s.id === 'trio') {
      const lane = ZONES.findIndex(z => inBand(dist(p, origin), z));
      if (lane < 0) return '请选择一条发光的轨道带';
      if (this.lanes.includes(lane)) return '这条光带已经有行星了';
    }
    return '';
  }
  placed(w, b) {
    const s = this.spec;
    if (b) this.ids.push(b.id);
    if (s.id === 'trio') {
      this.lanes.push(ZONES.findIndex(z => inBand(dist(b, origin), z)));
      this.status = this.ids.length + ' / 3';
      this.progress = this.ids.length * .1;
      if (this.ids.length < 3) return;
    }
    if (this.phase === 'active') return;
    this.phase = 'active';
    this.t0 = w.tick;
    if (s.id === 'orbit' || s.id === 'binary') {
      const a = w.bodies[0];
      this.angle = Math.atan2(b.y - a.y, b.x - a.x);
    }
    if (s.id === 'capture' && visitorEnergy(w, b) <= 0) {
      return this.lose('出发时已经被束缚了。再拉长一点箭头，让它有足够的逃逸速度。');
    }
    this.status = '已出发';
  }
  win() {
    this.progress = 1; this.status = '完成'; this.phase = 'won'; this.reason = this.spec.success;
  }
  lose(message) { this.phase = 'lost'; this.reason = message; this.status = '再试一次'; }
  update(w, events) {
    if (this.phase !== 'active') return;
    const s = this.spec, time = (w.tick - this.t0) * STEP;
    const b = w.get(this.ids[0]), a = w.bodies[0];
    if (time > s.timeout) return this.lose('超过了 ' + s.timeout + ' 秒。试试调整起点或初速度。');
    if (events.length) {
      for (const e of events) {
        if (s.id === 'hit' && e.keep === 2 && e.lost === this.ids[0]) return this.win();
        if (s.id === 'feast' && e.keep === this.ids[0]) { ++this.score; continue; }
        return this.lose(s.id === 'hit' ? '彗星偏离了目标。瞄准红色行星的前方。'
          : s.id === 'feast' ? '两颗彗星先撞上了彼此。试试换个位置。' : '天体相撞了。试试从更远的位置掠过。');
      }
    }
    switch (s.id) {
      case 'binary':
      case 'orbit': {
        const r = dist(a, b);
        if (!inBand(r, s.band ? [s.band[0] - 1, s.band[1] + 1] : [93, 253]))
          return this.lose(s.band ? '行星飞出了光带。轻点带内即可自动入轨。' : '两颗太阳靠得太近或离得太远了。');
        const angle = Math.atan2(b.y - a.y, b.x - a.x);
        this.sweep += Math.atan2(Math.sin(angle - this.angle), Math.cos(angle - this.angle));
        this.angle = angle;
        this.progress = Math.abs(this.sweep) / TAU;
        this.status = Math.floor(this.progress * 360) + '° / 360°';
        break;
      }
      case 'dust': {
        if (w.tick % 4 === 0) {
          this.score = 0;
          for (const p of w.dust) if (p.source === 'paint' && inBand(dist(p, a), s.band)) ++this.score;
        }
        this.timer = this.score >= 90 ? this.timer + 1 : 0;
        this.progress = this.timer * STEP / 5;
        this.status = this.score + ' 粒 · ' + (this.timer * STEP).toFixed(1) + ' s';
        break;
      }
      case 'trio': {
        for (let i = 0; i < 3; ++i) {
          const lane = ZONES[this.lanes[i]], r = dist(a, w.get(this.ids[i]));
          if (r < lane[0] - 1 || r > lane[1] + 1) return this.lose('有行星偏离了光带。请在每条带的中线附近起步。');
        }
        this.progress = .3 + .7 * (time / 12);
        this.status = time.toFixed(1) + ' / 12 s';
        break;
      }
      case 'feast':
        this.progress = this.score / 3;
        this.status = this.score + ' / 3 · ' + (s.timeout - time).toFixed(1) + ' s';
        break;
      case 'hit':
        this.progress = clamp(1 - dist(b, w.get(2)) / 170, 0, .96);
        this.status = '相距 ' + Math.round(dist(b, w.get(2)));
        if (dist(b, a) > 490) return this.lose('彗星飞远了，试试缩短速度箭头。');
        break;
      case 'sling':
        if (dist(a, b) < 74) this.pass = true;
        if (this.pass && dist(b, EXIT) <= EXIT.r) return this.win();
        if (dist(a, b) > 400) return this.lose('彗星错过了星门。调整拖动方向或距离。');
        this.progress = this.pass ? .5 + .48 * clamp(1 - dist(b, EXIT) / 220, 0, 1) : 0;
        this.status = this.pass ? '已掠过' : '靠近内圈';
        break;
      case 'capture': {
        const r = dist(b, origin), energy = visitorEnergy(w, b);
        if (r > 315) return this.lose('彗星逃逸了。让它更贴近运动中的恒星试试。');
        if (dist(b, a) < 125 || dist(b, w.get(2)) < 125) this.pass = true;
        this.timer = this.pass && energy < 0 ? this.timer + 1 : 0;
        this.progress = this.timer * STEP / 4;
        this.status = this.timer ? '俘获 ' + (this.timer * STEP).toFixed(1) + ' s' : '尚未俘获';
        break;
      }
    }
    if (this.progress >= 1) this.win();
  }
}
