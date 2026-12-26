import { layer, pen } from './pixel.js';

// Interface marks use a 24-unit stroke grid. The inventory uses bespoke
// 48-pixel sprites, baked to data URIs once to avoid repainting small canvases.
const marks = {
  play: 'M7 4L20 12L7 20Z',
  pause: 'M8 5V19M16 5V19',
  next: 'M4 5L12 12L4 19ZM13 5L21 12L13 19Z',
  speaker: 'M3 9H7L12 5V19L7 15H3ZM16 9Q19 12 16 15M19 6Q25 12 19 18',
  mute: 'M3 9H7L12 5V19L7 15H3ZM16 9L22 15M22 9L16 15',
  gear: 'M9 3L10 1.8H14L15 5L17 6L20 5L22 9L20 11V13L22 15L20 19L17 18L15 19L14 22H10L9 19L7 18L4 19L2 15L4 13V11L2 9L4 5L7 6L9 5ZM16 12A4 4 0 1 1 8 12A4 4 0 1 1 16 12Z',
  building: 'M3 20V5H12V9L21 5V20ZM7 10H8M7 14H8M7 17H8M12 13H13M16 13H17M12 17H13M16 17H17',
  flow: 'M3 3H10V10H3ZM14 14H21V21H14ZM13 6H18V10M11 18H6V14M15 8L18 11L21 8M3 16L6 13L9 16',
  auto: 'M12 3V6M10 2H14M3 9L6 6H18L21 9V17L18 20H6L3 17ZM8 11V14M16 11V14M1 11V15M23 11V15M10 17H14',
  book: 'M12 6Q7 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20M6 9L9 10M15 10L18 9',
  echo: 'M12 2L14.7 9.3L22 12L14.7 14.7L12 22L9.3 14.7L2 12L9.3 9.3ZM19 2V6M17 4H21',
  refresh: 'M3 10A9 9 0 1 1 5 18M3 4V10H9',
  expand: 'M3 9V3H9M15 3H21V9M21 15V21H15M3 15V21H9',
  shrink: 'M4 9H9V4M15 4V9H20M4 15H9V20M15 20V15H20',
  spark: 'M13 2L5 14H11L10 22L20 9H13Z',
  check: 'M4 13L10 19L20 5',
  cross: 'M5 5L19 19M19 5L5 19',
  shield: 'M12 2L21 6V12Q20 19 12 22Q4 19 3 12V6ZM8 12L11 15L16 9',
  up: 'M5 12L12 5L19 12M12 5V20',
  right: 'M9 5L16 12L9 19',
  left: 'M15 5L8 12L15 19',
  plus: 'M4 12H20M12 4V20',
  minus: 'M4 12H20',
  down: 'M6 9L12 15L18 9',
  clock: 'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M12 7V12L16 14',
  help: 'M21.5 12A9.5 9.5 0 1 1 2.5 12A9.5 9.5 0 1 1 21.5 12M9 9A3 3 0 1 1 13 11.8L12 13V14M12 17H12.1',
  chip: 'M5 5H19V19H5ZM9 9H15V15H9ZM8 2V5M12 2V5M16 2V5M8 19V22M12 19V22M16 19V22M2 8H5M2 12H5M2 16H5M19 8H22M19 12H22M19 16H22',
  log: 'M6 3H18V21H6ZM9 8H15M9 12H15M9 16H12M4 7H6M4 12H6M4 17H6',
  link: 'M14 4H20V10M20 4L10 14M11 5H4V20H19V13',
  stars: 'M12 2L15 9L22 10L17 15L18 22L12 18L6 22L7 15L2 10L9 9Z',
  photo: 'M2 4H22V20H2ZM3 17L9 11L14 15L17 12L22 16M18 8A1.5 1.5 0 1 1 15 8A1.5 1.5 0 1 1 18 8',
  circuit: 'M2 8H7L11 12H17M2 16H7L11 12M17 5V19M17 5H21M17 19H21',
  lab: 'M8 3H16M10 3V10L4 19L5 21H19L20 19L14 10V3M8 13H16M11 17H12',
  save: 'M4 3H17L21 7V21H4ZM8 3V10H16V3M8 21V14H17V21',
  lock: 'M5 10H19V21H5ZM8 10V7A4 4 0 1 1 16 7V10M12 14V17',
  download: 'M12 3V16M6 10L12 16L18 10M4 17V21H20V17',
  upload: 'M12 17V3M6 9L12 3L18 9M4 17V21H20V17',
  copy: 'M9 8H20V21H9ZM5 16H3V3H14V5',
  flag: 'M4 21V4L11 3L14 5L21 4V15L14 16L11 14L4 15',
  bolt: 'M14 2L5 14H11L10 22L20 9H13Z',
  box: 'M2 7L12 2L22 7V17L12 22L2 17ZM2 7L12 12L22 7M12 12V22M7 4.5L17 9.5',
  helpCircle: 'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M12 11V17M12 7H12.1',
};
export function icon(k, n = 18) {
  return (
    '<svg class="mark" aria-hidden="true" width="' +
    n +
    '" height="' +
    n +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    (marks[k] || marks.help) +
    '"/></svg>'
  );
}
const sprites = new Map();
export function asset(kind) {
  if (sprites.has(kind)) return sprites.get(kind);
  const big = ['tape', 'chip', 'train', 'check', 'serve', 'power'].includes(kind);
  const c = layer(big ? 48 : 24, big ? 48 : 24);
  const p = pen(c),
    { rect: r, line: l, circle: dot, ellipse: o, poly: q, path, rounded: box, sprite } = p;
  const ink = '#0c1631',
    shadow = '#1d2c4d',
    grey = '#516088',
    white = '#fff1cf',
    gold = '#ffb955',
    rose = '#ec7e62';
  const mint = '#6dffd1',
    aqua = '#79e1ff',
    purple = '#bba1ff';
  const paint = (rows, map) => sprite(0, 0, rows, map);
  if (big) o(24, 42, 19, 3, '#070e2199');
  switch (kind) {
    case 'brand':
      paint(
        [
          '.........aaaaaa.........',
          '.......aaabbbbaaa.......',
          '.....aaabbbccbbbaaa.....',
          '....aabbccc..cccbbaa....',
          '..aabbcc...aa...ccbbaa..',
          '..abbc....abba....cbba..',
          '.aabc.....abba.....cbaa.',
          '.abc.....abbbba.....cba.',
          '.abc.....abbbba.....cba.',
          'abc....aabbbbbbaa....cba',
          'abc..aabbbccccbbbaa..cba',
          'bbcaabbbbcc..ccbbbbaacbb',
          'bbcaabbbbcc..ccbbbbaacbb',
          'abc..aabbbccccbbbaa..cba',
          'abc....aabbbbbbaa....cba',
          '.abc.....abbbba.....cba.',
          '.abc.....abbbba.....cba.',
          '.aabc.....abba.....cbaa.',
          '..abbc....abba....cbba..',
          '..aabbcc...aa...ccbbaa..',
          '....aabbccc..cccbbaa....',
          '.....aaabbbccbbbaaa.....',
          '.......aaabbbbaaa.......',
          '.........aaaaaa.........',
        ],
        { a: '#47c7b2', b: '#86ffdb', c: '#e7fff3' }
      );
      break;
    case 'data':
      for (let j = 0; j < 3; j++) {
        const y = 14 - j * 5;
        q([2, y, 11, y - 5, 21, y, 21, y + 3, 11, y + 8, 2, y + 3], '#227aba');
        q([2, y, 11, y + 5, 11, y + 8, 2, y + 3], '#3aaef6');
        q([2, y, 11, y - 5, 21, y, 11, y + 5], j === 2 ? '#8ce8ff' : '#59cfff');
        if (j === 2) path([4, y, 11, y - 4, 16, y - 2], '#e3feff', 1);
      }
      break;
    case 'cpu':
      for (let j = 0; j < 4; j++) {
        r(5 + 4 * j, 1, 2, 22, '#a98cff');
        r(1, 5 + 4 * j, 22, 2, '#a98cff');
      }
      box(3, 3, 18, 18, 2, '#674bba');
      box(4, 4, 16, 15, 2, '#c3aaff');
      r(6, 6, 12, 12, '#6749b5');
      r(7, 7, 10, 9, '#9881ec');
      r(8, 8, 6, 2, '#dcd0ff');
      r(8, 10, 2, 3, '#ad9bec');
      break;
    case 'k':
      q([12, 0, 21, 9, 17, 18, 12, 23, 3, 13, 4, 8], '#23a58b');
      q([12, 0, 20, 9, 13, 12, 5, 8], '#97ffde');
      q([4, 8, 12, 1, 8, 10, 12, 22, 3, 13], '#4be6bc');
      q([12, 1, 14, 9, 8, 10], '#e0fff6');
      q([8, 10, 14, 9, 12, 22], '#73fbd7');
      q([14, 9, 19, 10, 12, 22], '#26cea6');
      break;
    case 'cash':
      box(1, 3, 21, 19, 6, '#9f5e2b');
      box(1, 2, 21, 18, 5, '#f9b842');
      box(4, 4, 15, 14, 4, '#bd662e');
      box(5, 5, 14, 13, 4, '#ffce62');
      r(8, 2, 7, 2, '#fff3a4');
      r(4, 6, 2, 4, '#ffeab2');
      r(9, 7, 5, 9, '#d9862a');
      r(10, 7, 3, 7, '#fff2a6');
      break;
    case 'token':
      r(2, 2, 19, 19, '#4880a5');
      r(3, 3, 17, 16, '#76d6ed');
      r(5, 5, 13, 12, shadow);
      for (let x = 3; x < 21; x += 4) {
        r(x, 1, 2, 4, gold);
        r(x, 19, 2, 4, gold);
      }
      r(7, 10, 9, 2, mint);
      r(10, 7, 3, 8, mint);
      break;
    case 'energy':
      q([13, 0, 21, 0, 15, 9, 21, 9, 7, 24, 10, 14, 4, 14], gold);
      q([13, 0, 16, 0, 10, 11, 14, 11, 7, 23, 10, 14, 4, 14], '#fff1a1');
      break;
    case 'tape':
      q([5, 10, 11, 5, 42, 5, 45, 9, 45, 37, 39, 42, 6, 42], '#34446a');
      q([7, 10, 13, 5, 41, 5, 36, 10], '#b4e9fd');
      box(4, 9, 36, 33, 2, '#527ca3');
      box(5, 9, 33, 31, 2, '#8bc3d9');
      r(7, 12, 30, 18, '#1e3456');
      r(9, 13, 26, 16, '#325a7c');
      path([9, 21, 13, 27, 29, 27, 34, 21], '#f0c47c');
      for (const x of [15, 29]) {
        dot(x, 20, 7, ink);
        dot(x, 20, 6, '#d3f0ec');
        dot(x, 20, 5, '#6ea6c8');
        for (let i = 0; i < 3; i++) dot(x + 3 * Math.cos(i * 2.1), 20 + 3 * Math.sin(i * 2.1), 2, shadow);
        dot(x, 20, 1, white);
      }
      r(8, 32, 16, 5, '#44688d');
      r(10, 33, 2, 2, mint);
      r(14, 33, 2, 2, gold);
      r(18, 33, 4, 2, shadow);
      r(27, 32, 9, 5, ink);
      r(28, 33, 6, 2, aqua);
      break;
    case 'chip':
      q([3, 18, 23, 7, 44, 16, 44, 29, 24, 41, 3, 31], '#483675');
      for (let k = 0; k < 4; k++) {
        const a = k * 3;
        q([3, 20 + a, 22, 10 + a, 44, 19 + a, 24, 30 + a], k === 0 ? '#8d78d7' : '#6d55ac');
        path([3, 20 + a, 24, 30 + a, 44, 19 + a], k === 3 ? purple : '#b495ef');
        for (let j = 0; j < 4; j++) r(7 + j * 4, 23 + a + j * 2, 2, 2, k % 2 ? gold : purple);
      }
      q([8, 15, 23, 6, 39, 14, 39, 20, 24, 28, 8, 21], shadow);
      q([8, 15, 23, 6, 39, 14, 24, 23], '#d4b8ff');
      q([12, 15, 23, 9, 35, 14, 24, 20], '#6356b8');
      path([14, 14, 23, 10, 27, 11], '#fff4ff', 2);
      for (let k = 0; k < 4; k++) l(27 + k * 3, 22 - k * 1.5, 27 + k * 3, 25 - k * 1.5, gold, 1);
      break;
    case 'train':
      q([5, 10, 12, 5, 40, 5, 43, 8, 43, 30, 36, 35, 5, 35], '#446064');
      q([5, 10, 12, 5, 38, 5, 34, 10], '#fcdfab');
      box(4, 9, 33, 26, 3, '#bd906a');
      box(4, 9, 31, 23, 3, '#f1d5a7');
      box(6, 11, 24, 18, 3, '#645160');
      box(7, 12, 22, 16, 2, '#193843');
      path([10, 22, 15, 17, 19, 21, 24, 15], mint);
      for (const [x, y] of [
        [10, 22],
        [15, 17],
        [19, 21],
        [24, 15],
      ])
        dot(x, y, 1, mint);
      r(11, 25, 9, 1, '#3b926a');
      r(31, 13, 2, 5, '#7f615e');
      r(31, 21, 2, 2, rose);
      q([8, 35, 34, 35, 38, 41, 3, 41], '#af8a71');
      q([9, 35, 33, 35, 36, 39, 5, 39], '#ffe3b4');
      for (let i = 0; i < 6; i++) {
        r(9 + i * 4, 36, 3, 1, grey);
        r(8 + i * 4, 38, 3, 1, grey);
      }
      break;
    case 'check':
      box(7, 6, 27, 36, 3, '#956674');
      box(7, 6, 26, 33, 2, '#fd9c76');
      r(10, 9, 20, 27, '#ffe8bc');
      box(14, 4, 13, 6, 1, grey);
      r(17, 3, 7, 4, '#b4c5cb');
      for (let j = 0; j < 4; j++) {
        r(12, 13 + j * 6, 3, 3, '#d5755d');
        r(17, 14 + j * 6, 11, 1, '#ae867a');
      }
      l(34, 30, 41, 37, ink, 5);
      l(34, 29, 41, 36, '#c69373', 3);
      dot(31, 24, 11, ink);
      dot(31, 24, 10, '#eca17b');
      dot(31, 24, 8, '#385673');
      path([26, 24, 30, 28, 36, 20], mint, 2);
      break;
    case 'serve':
      q([7, 9, 16, 4, 41, 4, 43, 35, 34, 42, 6, 42], '#374668');
      q([7, 9, 16, 4, 41, 4, 34, 9], '#7695b0');
      for (let j = 0; j < 3; j++) {
        const y = 9 + j * 11;
        box(5, y, 31, 11, 2, '#846b54');
        box(5, y, 29, 9, 1, '#f2bb70');
        r(7, y + 2, 25, 5, '#263353');
        for (let k = 0; k < 4; k++) r(8 + k * 3, y + 3, 2, 3, grey);
        r(23, y + 3, 4, 2, j === 1 ? mint : gold);
        r(29, y + 3, 2, 2, mint);
        l(36, y + 1, 41, y - 2, '#be8a59');
        l(35, y + 8, 41, y + 4, '#0b1e3b');
      }
      break;
    case 'power':
      q([6, 14, 13, 9, 41, 9, 43, 35, 36, 41, 5, 41], '#5b4656');
      box(5, 13, 32, 27, 3, '#b5603d');
      box(6, 13, 29, 24, 2, '#fca650');
      r(9, 16, 23, 18, '#713d42');
      r(11, 17, 20, 15, '#352d46');
      for (const x of [11, 27]) {
        r(x, 6, 7, 7, grey);
        r(x + 1, 5, 5, 5, '#d0c9b7');
        r(x, 9, 7, 3, rose);
      }
      q([21, 15, 28, 15, 23, 23, 28, 23, 16, 35, 19, 26, 14, 26], '#ffdf6c');
      r(8, 14, 24, 1, '#ffd991');
      r(26, 34, 6, 1, sunColor());
      break;
  }
  const url = c.toDataURL('image/png');
  sprites.set(kind, url);
  return url;
}
function sunColor() {
  return '#ffeb8f';
}
export const pix = (kind, size = 22) =>
  '<img class="pixel" src="' +
  asset(kind) +
  '" width="' +
  size +
  '" height="' +
  size +
  '" alt="" draggable="false">';
