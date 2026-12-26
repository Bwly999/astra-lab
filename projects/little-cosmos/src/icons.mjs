/** Small original line icons. All markup here is constant, never from saves. */
const glyphs = {
  flag: '<path d="M5 21V4m0 1c4-5 10 4 15-1v11c-5 5-11-4-15 1"/><path d="m10 9 1.2 1.3 2.5-2.7"/>',
  silent: '<path d="M3 10h4l5-4v12l-5-4H3zm13-1 5 6m0-6-5 6"/>',
  sound: '<path d="M3 10h4l5-4v12l-5-4H3zm13-1c1.5 1 1.5 5 0 6m3-9c3 3.5 3 8.5 0 12"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 0 1 6 .1c0 2.1-3 2.2-3 4.6M12 17h.01"/>',
  pause: '<rect x="5.5" y="4.5" width="4.5" height="15" rx="1.3" fill="currentColor" stroke="none"/><rect x="14" y="4.5" width="4.5" height="15" rx="1.3" fill="currentColor" stroke="none"/>',
  play: '<path fill="currentColor" stroke="none" d="M6 4.6c0-1.2 1.2-1.9 2.3-1.3l12 7.4a1.5 1.5 0 0 1 0 2.6l-12 7.4A1.5 1.5 0 0 1 6 19.4Z"/>',
  up: '<path d="m6 15 6-6 6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  right: '<path d="m9 6 6 6-6 6"/>',
  undo: '<path d="M8.5 4.8 3.4 10l5.1 5.2M4 10h10.5a6.1 6.1 0 0 1 6.1 6.1V19"/>',
  refresh: '<path d="M20.5 12a8.5 8.5 0 1 1-2.2-5.7l1.3 1.2M19.8 3v5.1h-5"/>',
  orbit: '<ellipse cx="12" cy="12" rx="11.2" ry="4.8" transform="rotate(-38 12 12)"/><circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/><circle cx="16.8" cy="5" r="1.95" fill="currentColor" stroke="none"/>',
  fit: '<path d="M3.5 9V5a1.5 1.5 0 0 1 1.5-1.5h4M15 3.5h4A1.5 1.5 0 0 1 20.5 5v4m0 6v4a1.5 1.5 0 0 1-1.5 1.5h-4m-6 0H5A1.5 1.5 0 0 1 3.5 19v-4"/><circle cx="12" cy="12" r="2.5"/>',
  minus: '<path d="M5.5 12h13"/>', plus: '<path d="M5 12h14m-7-7v14"/>',
  target: '<circle cx="12" cy="12" r="7.1"/><path d="M12 2v4m10 6h-4M12 22v-4M2 12h4"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  view: '<path d="M2.5 12s3.2-7 9.5-7 9.5 7 9.5 7-3.2 7-9.5 7-9.5-7-9.5-7Z"/><circle cx="12" cy="12" r="3.5"/><path d="m19 2 .8 1.7 1.7.8-1.7.8L19 7l-.8-1.7-1.7-.8 1.7-.8Z" fill="currentColor" stroke="none"/>',
  touch: '<path d="M8 10V5a2 2 0 1 1 4 0v6-2c0-2 3.5-2 3.5.4v1C16 9 19 9.3 19 11.5v1c1-1 3-.1 2.5 2.2l-1 4.1c-.4 1.5-1.8 2.7-3.2 2.7H12c-1.4 0-2.1-.4-3.2-1.4l-5.1-5.6C2 12.7 4 10.7 5.9 12L8 13.4Z"/><path d="M4.5 7a5.5 5.5 0 0 1 .6-4m10 .5a5.6 5.6 0 0 1 .5 2"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  velocity: '<path d="m4 20 16-16m-10 0h10v10"/><circle cx="5" cy="19" r="2"/>',
  trash: '<path d="M4 6h16M9 6V3h6v3m3 1-1 13H7L6 7m4 3v6m4-6v6"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>',
  idea: '<path d="M9 17c0-3-4-3-4-8a7 7 0 1 1 14 0c0 5-4 5-4 8Zm1 4h4m-2-4v-5m-2-2 2 2 2-2"/>',
  spark: '<path d="M12 2c1.3 7.5 2.5 8.7 10 10-7.5 1.3-8.7 2.5-10 10-1.3-7.5-2.5-8.7-10-10C9.5 10.7 10.7 9.5 12 2Z"/>',
  trophy: '<path d="M7 3h10v6c0 3-2 6-5 6s-5-3-5-6zm0 2H3c0 4 1 6 5 7m9-7h4c0 4-1 6-5 7m-4 3v4m-5 2h10"/>',
  save: '<path d="M6 3H18v18l-6-4-6 4zM9 8h6m-3-3v6"/>',
  back: '<path d="M20 12H4m6-6-6 6 6 6"/>',
  sliders: '<path d="M3 7h3m4 0h11M3 17h11m4 0h3"/><circle cx="8" cy="7" r="2"/><circle cx="16" cy="17" r="2"/>'
};
export function icon(name) {
  return '<svg aria-hidden="true" focusable="false" class="glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' + (glyphs[name] || '') + '</svg>';
}
