import { icon, pix } from './icons.js';
import { layer, pen } from './pixel.js';
import { drawScout } from './room.js';
import { clamp } from './engine.js';

export const byId = id => document.getElementById(id);
export const esc = v =>
  String(v)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
export const pad = n => String(n).padStart(2, '0');
const compact = (n, d) => n.toFixed(d).replace(/(\.\d*?[1-9])0+$|\.0+$/, '$1');
export function fmt(n, d = 1) {
  if (!Number.isFinite(n)) return '—';
  if (Math.abs(n) < 1e-6) return '0';
  if (n < 0) return '−' + fmt(-n, d);
  const digits = ['', '万', '亿', '兆', '京'];
  let u = 0;
  while (n >= 9999.5 && u < digits.length - 1) {
    u++;
    n /= 10000;
  }
  if (!u && n > 0 && n < 0.01 && d > 0) return '<0.01';
  const count = u ? (n >= 100 ? 0 : n >= 10 ? 1 : 2) : n >= 100 ? 0 : n < 1 && d ? 2 : d;
  return compact(n, count) + digits[u];
}
export const signed = n => (Math.abs(n) < 1e-6 ? '0' : (n > 0 ? '+' : '') + fmt(n, 1));
export const percent = n => Math.round(n * 100) + '%';
export const pctBar = n => clamp(n * 100, 0, 100).toFixed(3) + '%';
export function spanTime(seconds) {
  if (!Number.isFinite(seconds)) return '—';
  const n = Math.ceil(Math.max(0, seconds));
  if (n >= 86400) return Math.floor(n / 86400) + '天' + Math.floor((n % 86400) / 3600) + '时';
  if (n >= 3600) return Math.floor(n / 3600) + '时' + Math.floor((n % 3600) / 60) + '分';
  if (n >= 60) return Math.floor(n / 60) + '分' + pad(n % 60) + '秒';
  return n + '秒';
}
export function clockText(seconds) {
  const n = Math.max(0, Math.floor(seconds));
  return pad(Math.floor(n / 3600)) + ':' + pad(Math.floor(n / 60) % 60) + ':' + pad(n % 60);
}
export const dateText = ts => new Date(ts).toLocaleString('zh-CN', { hour12: false });
export const btn = (act, label, style = '', extras = '') =>
  '<button type="button" data-do="' + act + '" class="' + style + '" ' + extras + '>' + label + '</button>';
export const pill = (txt, style = '') => '<span class="pill ' + style + '">' + txt + '</span>';
export const track = (ratio, extra = '') =>
  '<div style="--p:' + pctBar(ratio) + '" class="track ' + extra + '"><i></i></div>';
export const row = (a, b, c = '') => '<div class="between ' + c + '">' + a + b + '</div>';
export const stat = (a, b, style = '') =>
  '<div class="stat"><span>' + a + '</span><b class="' + style + '">' + b + '</b></div>';
export const heading = (txt, mark = 'echo') => '<h3 class="headline">' + icon(mark, 18) + txt + '</h3>';
export const block = html => '<div class="block">' + html + '</div>';
export const tile = (html, c = '') => '<div class="tile ' + c + '">' + html + '</div>';
export const notice = (html, c = '') => '<div class="notice ' + c + '"><span>' + html + '</span></div>';
export const paragraph = html => '<p>' + html + '</p>';
export const stack = (html, c = '') => '<div class="stack ' + c + '">' + html + '</div>';
export const onMark = on => '<i class="toggle ' + (on ? 'on' : '') + '"></i>';
export const toggle = (label, desc, act, on) =>
  btn(
    act,
    '<span class="grow"><strong>' + label + '</strong><small>' + desc + '</small></span>' + onMark(on),
    'listrow',
    'role="switch" aria-checked="' + on + '"'
  );
export const picks = (prop, options, value, disabled = false) =>
  '<div class="picks">' +
  options
    .map((v, i) =>
      btn(
        'cfg:' + prop + ':' + i,
        v,
        'pick ' + (value === i ? 'on' : ''),
        'aria-pressed="' + (value === i) + '" ' + (disabled ? 'disabled' : '')
      )
    )
    .join('') +
  '</div>';
export const token = n =>
  '<span class="tagged">' + pix('token', 17) + '<b class="num">' + fmt(n, 0) + '</b></span>';

let face;
export function portrait() {
  if (!face) {
    const cv = layer(64, 64);
    drawScout(pen(cv), 34, 61, 2.1);
    face = cv.toDataURL();
  }
  return '<img class="pixel journal-scout" width="56" height="56" alt="" src="' + face + '">';
}

// Small keyed patcher: preserve focused controls, disclosure state, scroll
// positions and the canvas while simulation numbers are changing.
const htmlCache = new WeakMap();
function patchTree(dest, src) {
  const len = src.childNodes.length;
  for (let j = 0; j < len; j++) {
    const a = dest.childNodes[j],
      b = src.childNodes[j];
    if (!a) {
      dest.append(b.cloneNode(true));
      continue;
    }
    if (
      a.nodeName !== b.nodeName ||
      (a.nodeType === 1 && a.getAttribute('data-do') !== b.getAttribute('data-do'))
    ) {
      a.replaceWith(b.cloneNode(true));
      continue;
    }
    if (a.nodeType === 3) {
      if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue;
      continue;
    }
    if (a.nodeType !== 1 || a.isEqualNode(b)) continue;
    if (
      a.tagName === 'TEXTAREA' ||
      a.tagName === 'CANVAS' ||
      (a === document.activeElement && ['INPUT', 'SELECT'].includes(a.tagName))
    )
      continue;
    for (const attr of [...a.attributes]) {
      if (!b.hasAttribute(attr.name) && !(a.tagName === 'DETAILS' && attr.name === 'open'))
        a.removeAttribute(attr.name);
    }
    for (const attr of b.attributes) {
      if (a.getAttribute(attr.name) !== attr.value) a.setAttribute(attr.name, attr.value);
    }
    patchTree(a, b);
  }
  while (dest.childNodes.length > len) dest.lastChild.remove();
}
export function html(id, markup, replace = false) {
  const el = typeof id === 'string' ? byId(id) : id;
  if (!el || (!replace && htmlCache.get(el) === markup)) return;
  if (replace || !el.firstChild) el.innerHTML = markup;
  else {
    const t = document.createElement('template');
    t.innerHTML = markup;
    patchTree(el, t.content);
  }
  htmlCache.set(el, markup);
}
