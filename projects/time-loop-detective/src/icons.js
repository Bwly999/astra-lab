// Hand-drawn single-stroke icons. SVGs inherit contrast and sizing from the UI.
const paths={
  lens:'<path d="M3 6h18v14H3z M6 6l2-3h6l2 3"/><circle cx="12" cy="13" r="4"/><path d="M18 9h.2"/>',
  person:'<circle cx="12" cy="8" r="4"/><path d="M5 20v-2c0-5 14-5 14 0v2 M2 7V3h4m12 0h4v4M2 17v4h3m14 0h3v-4"/>',
  book:'<path d="M4 4q4-2 8 1 4-3 8-1v15q-4-2-8 1-4-3-8-1V4Z M12 5v15M7 8h2m-2 4h2m6-4h2m-2 4h2"/>',
  board:'<circle cx="12" cy="5" r="3"/><circle cx="5" cy="18" r="3"/><circle cx="19" cy="18" r="3"/><path d="M10 7l-4 8m8-8 4 8M8 18h8"/>',
  help:'<path d="M9 17c0-3-4-4-4-9a7 7 0 0114 0c0 5-4 6-4 9zM10 21h4M12 17v-5l3-3m-3 3L9 9"/>',
  pause:'<path d="M6 4h4v16H6zM14 4h4v16h-4z" fill="currentColor" stroke="none"/>',
  play:'<path d="M6.5 3.5 20 12 6.5 20.5Z" fill="currentColor" stroke-width="1.4"/>',
  backward:'<path d="M12 5v14l-9-7ZM21 5v14l-9-7Z"/>',
  forward:'<path d="M12 5v14l9-7ZM3 5v14l9-7Z"/>',
  direction:'<path d="m3 11 8 8V3z M16 4v15 M21 4v15" />',
  replay:'<path d="M3 10a9 9 0 1 1 1 7M3 4v6h6 M11 8l6 4-6 4Z"/>',
  back5:'<path d="M3 9a9 9 0 1 1 .6 8 M3 4v6h6"/><text x="12.2" y="16.6" fill="currentColor" stroke="none" font-family="sans-serif" font-size="11" font-weight="bold" text-anchor="middle">5</text>',
  plus5:'<path d="M21 9a9 9 0 1 0-.6 8M21 4v6h-6"/><text x="11.8" y="16.6" fill="currentColor" stroke="none" font-family="sans-serif" font-size="11" font-weight="bold" text-anchor="middle">5</text>',
  pin:'<path d="M5 3h14v18l-7-4-7 4zM9 9h6M12 6v6"/>',
  close:'<path d="M6 6l12 12M6 18 18 6"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 5.5V12l5 2.5"/>',
  restart:'<path d="M3 9a9 9 0 1 1 .6 8M3 4v6h6M12 7v5l3 2"/>',
  next:'<path d="m9 5 7 7-7 7"/>',prev:'<path d="m15 5-7 7 7 7"/>',
  arrow:'<path d="M3 12h18m-7-7 7 7-7 7"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  check:'<path d="M4 12l5 5L20 6"/>',
  target:'<path d="M2 8V3h5m10 0h5v5M2 16v5h5m10 0h5v-5"/><circle cx="12" cy="12" r="5"/><path d="M9.5 12h5m-2.5-2.5v5"/>',
  plus:'<path d="M5 12h14M12 5v14"/>',minus:'<path d="M5 12h14"/>',
  volume:'<path d="M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q6 7 0 14"/>',
  mute:'<path d="M3 9h4l5-4v14l-5-4H3z M16 9l6 6m0-6-6 6"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.5"/>',
  settings:'<path d="M4 6h4m4 0h8M4 12h9m4 0h3M4 18h4m4 0h8"/><circle cx="10" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="10" cy="18" r="2"/>',
  star:'<path d="M12 1q1 10 10 11-9 1-10 11Q11 13 2 12 11 11 12 1Z" fill="currentColor"/>',
  menu:'<path d="M3 6h18M3 12h18M3 18h12"/>',
  film:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 3v18m10-18v18M3 9h4m10 0h4M3 15h4m10 0h4M7 12h10"/>',
  home:'<path d="M2 11 12 3l10 8-3-2v12H5V9m5 12v-7h4v7"/>'
}
export const icon=(id,px=21)=>'<svg width="'+px+'" height="'+px+'" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+paths[id]+'</svg>'
export const seal=`<svg class="seal" aria-hidden="true" viewBox="0 0 116 80" fill="none" stroke="currentColor" stroke-width="1.65">
  <path d="m58 9 3 9-3 11-3-11zM58 31l6 16-6 17-6-17z" fill="currentColor"/>
  <path d="M55 41 29 23 3 18l15 14 16 4 18 11M52 47 33 39 16 36l12 10 12 2 12 4M54 53l-17-2 13 7zM61 41l26-18 26-5-15 14-16 4-18 11m0 0 19-8 17-3-12 10-12 2-12 4m-2 1 17-2-13 7Z"/>
  <path d="M45 29a17 17 0 0 1 26 0m7 23a22 22 0 0 1-40 0M31 26a31 31 0 0 1 54 0M86 52a31 31 0 0 1-56 0" stroke-width="1"/>
</svg>`
