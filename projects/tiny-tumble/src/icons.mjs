// Small hand-drawn interface glyphs. CurrentColor is set by the button.
const GLYPHS = {
  pause:
    '<path fill="currentColor" stroke="none" d="M4 5Q4 3 6 3H8Q10 3 10 5V19Q10 21 8 21H6Q4 21 4 19ZM14 5Q14 3 16 3H18Q20 3 20 5V19Q20 21 18 21H16Q14 21 14 19Z"/>',
  play: '<path d="M6 4Q6 2 8 3L21 11Q22 12 21 13L8 21Q6 22 6 20Z" fill="currentColor"/>',
  next: '<path d="M5 12H19M13 5L20 12L13 19"/>',
  sound: '<path d="M3 9H7L13 4V20L7 15H3Z" fill="currentColor"/><path d="M16 8Q20 12 16 16M19 4Q26 12 19 20"/>',
  mute: '<path d="M3 9H7L13 4V20L7 15H3Z" fill="currentColor"/><path d="M17 9L22 15M22 9L17 15"/>',
  help: '<path d="M7 8C7 2 18 1 18 8Q18 11 14 12Q12 13 12 15"/><circle cx="12" cy="20" r=".8" fill="currentColor"/>',
  star: '<path fill="currentColor" d="M12 2L15.3 8.4L22.5 9.5L17.3 14.6L18.6 22L12 18.5L5.4 22L6.7 14.6L1.5 9.5L8.7 8.4Z"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  down: '<path d="M5 9L12 16L19 9"/>',
  back: '<path d="M20 12H4M11 5L4 12L11 19"/>',
  close: '<path d="M5 5L19 19M5 19L19 5"/>',
  reset: '<path d="M4 9A8.7 8.7 0 1 1 4 16M3.5 3.5V10H10"/>',
  undo: '<path d="M20 18Q20 9 12 9H4M9 4L4 9L9 14"/>',
  redo: '<path d="M4 18Q4 9 12 9H20M15 4L20 9L15 14"/>',
  replay:
    '<path d="M3 10A9.25 9.25 0 1 1 4 17M2 4V10H8"/><path d="M10 9L15 12L10 15Z" fill="currentColor" stroke-width="1.7"/>',
  fit: '<path d="M3 9V4H8M16 4H21V9M21 15V20H16M8 20H3V15"/><circle cx="12" cy="12" r="3.4"/>',
  plus: '<path d="M5 12H19M12 5V19"/>',
  minus: '<path d="M5 12H19"/>',
  build: '<path fill="#ffbf24" d="M2 11H22V20H2Z"/><path d="M6 11V7H10V11M14 11V7H18V11M6 16H8M16 16H18"/>',
  blocks:
    '<path fill="#ffe072" d="M2 12H12V21H2Z"/><path fill="#52ded0" d="M12 12H22V21H12Z"/><path fill="#ff8060" d="M7 3H17V12H7Z"/><path d="M11 7H13M6 16H8M16 16H18"/>',
  rotate: '<path d="M19 7A8.5 8.5 0 1 0 20 16M20 3V8H15"/><path d="M9 9H14V15H9Z"/>',
  erase: '<path d="M3 14L14 3L22 11L12 21H10ZM8 9L16 17M12 21H22"/>',
  trash: '<path d="M3 6H21M6 7L7 21H17L18 7M9 6V3H15V6M10 10V17M14 10V17"/>',
  hand: '<path d="M8 13V5C8 2 12 2 12 5V11V9Q15 8 16 10Q19 9 20 12C21 16 20 18 18 21H9L3 14C2 12 5 10 8 13Z"/><path d="M4 8L2 7M5 4L4 2M16 5L18 3"/>',
  target:
    '<circle cx="11" cy="13" r="9"/><circle cx="11" cy="13" r="4"/><path d="M11 13L21 3M21 3V7M21 3H17"/>',
  photo: '<path d="M3 7H7L9 4H15L17 7H21V20H3Z"/><circle cx="12" cy="13" r="4"/>',
  check: '<path d="M4 12L10 18L21 5"/>',
  plans: '<path d="M3 5H10L13 8H21V20H3ZM4 9H20M9 13H15"/>',
  trophy: '<path d="M6 4H18Q18 15 12 15Q6 15 6 4ZM6 6H2Q2 11 7 11M18 6H22Q22 11 17 11M12 16V20M7 21H17"/>',
};
export function icon(name) {
  return (
    '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">' +
    GLYPHS[name] +
    '</svg>'
  );
}
export function stars(n) {
  return [1, 2, 3].map(i => '<i class="' + (i <= n ? 'gold' : 'empty') + '">' + icon('star') + '</i>').join('');
}
