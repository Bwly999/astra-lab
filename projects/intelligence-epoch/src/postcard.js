import { ERAS, FUTURE } from './eras.js';
import { drawScout } from './room.js';
import { layer, pen } from './pixel.js';
import { pad } from './format.js';

// Reprint the exact animation frame the player picked. No data from the
// user's device, game clock or save gets embedded in the exported image.
export function printPostcard(image, index) {
  const photo = layer(1536, 1200);
  const p = pen(photo),
    c = p.ctx;
  const e = ERAS[index];
  const paper = '#fff6df',
    ink = '#172646',
    grey = '#445878';
  const accent = index < FUTURE ? '#087470' : '#7a51a1';
  const sans = '"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
  const mono = '"SFMono-Regular",Consolas,"Liberation Mono",monospace';
  function write(str, x, y, size, bold = 500, color = ink, face = sans, align = 'left') {
    c.textAlign = align;
    c.fillStyle = color;
    c.font = bold + ' ' + size + 'px ' + face;
    c.fillText(str, x, y);
  }
  p.rect(0, 0, 1536, 1200, paper);
  p.rect(48, 37, 36, 36, accent);
  p.spark(65, 54, paper, 12);
  p.rect(62, 51, 7, 7, paper);
  write('智能纪元', 102, 70, 37, 800);
  write('INTELLIGENCE EPOCH', 285, 68, 26, 700, grey, mono);
  write('小曜的工坊手记', 1488, 68, 27, 700, accent, sans, 'right');
  for (let j = 0; j < 24; j++) {
    p.rect(649 + 20 * j, 49, 15, 12, j === index ? accent : '#dbd7c9');
  }
  c.drawImage(image, 48, 106, 1440, 798);
  const tag = index < FUTURE ? '历史主题 · 游戏插画' : '未来推演 · 纯属虚构';
  write('EPOCH  ' + pad(index + 1) + ' / 24', 48, 965, 28, 700, accent, mono);
  write(tag, 365, 965, 27, 700, grey);
  for (let j = 0; j < 31; j++) p.rect(656 + j * 18, 952, 10, 2, '#d0cbbd');
  write(e.title, 47, 1056, 60, 800, ink);
  const sub = 60 * Array.from(e.title).length + 84;
  write(e.when + '    /    ' + e.lens, sub, 1052, 32, 600, accent);
  c.font = '500 32px ' + sans;
  const size = Math.min(32, Math.floor((1182 / c.measureText(e.quote).width) * 32));
  write(e.quote, 48, 1140, size, 500, grey);
  // Perforations and three wavy cancellation lines form the postage stamp.
  p.rect(1276, 937, 211, 223, '#e6e4cf');
  const scallop = (x, y) => p.circle(x, y, 6, paper);
  for (let j = 0; j < 12; j++) {
    scallop(1285 + j * 17, 937);
    scallop(1285 + j * 17, 1159);
  }
  for (let j = 0; j < 12; j++) {
    scallop(1276, 946 + j * 18);
    scallop(1486, 946 + j * 18);
  }
  p.grad(1290, 951, 183, 195, ['#29325c', '#192941']);
  p.spark(1316, 1020, '#b1eeeb', 4);
  p.spark(1435, 980, '#f1ce6b', 3);
  p.spark(1443, 1014, '#e4f0ff', 6);
  drawScout(p, 1382, 1100, 1.25, true, 2, index);
  write('ASTRA  LAB', 1382, 1131, 20, 700, '#fdf1c8', mono, 'center');
  for (let j = 0; j < 3; j++) {
    for (let x = 0; x < 155; x++) {
      p.rect(1225 + x, 1098 + 12 * j + Math.cos(x * 0.074) * 6, 1, 3, '#778fa895');
    }
  }
  return photo;
}
