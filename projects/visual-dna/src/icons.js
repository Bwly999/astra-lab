(function (V) {
  'use strict';
  const paths = {
    shield: 'M12 2 4 5v6c0 5 3 8 8 11 5-3 8-6 8-11V5z M8.5 11.5l2.5 2.5 5-5',
    help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 5 2.2c-1.6 1.3-2 1.5-2 3 M12 17h.01',
    info: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 11v6 M12 7h.01',
    undo: 'M8 4 3 9l5 5 M4 9h10a6 6 0 0 1 0 12h-2',
    redo: 'M16 4l5 5-5 5 M20 9H10a6 6 0 0 0 0 12h2',
    download: 'M12 3v12m-5-5 5 5 5-5 M3 16v3a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3',
    upload: 'M12 16V3m-5 5 5-5 5 5 M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4',
    down: 'm6 9 6 6 6-6',
    arrow: 'M6 18 18 6M6 6h12v12',
    vector: 'M4 4h4v4H4zM16 4h4v4h-4zM16 16h4v4h-4zM4 16h4v4H4z M8 6h8 M6 8v8 M8 18h8 M18 8v8',
    image: 'M3 4h18v16H3z M3 17l5-6 4 5 3-3 6 6 M16 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
    browser: 'M3 4h18v16H3z M3 9h18 M6 6.5h.1M9 6.5h.1',
    slides: 'M2 4h20M4 4v12h16V4M12 16v5m-3 0h6',
    code: 'M8 6 2 12l6 6M16 6l6 6-6 6M14 3l-4 18',
    braces:
      'M9 3H8a3 3 0 0 0-3 3v3a3 3 0 0 1-3 3 3 3 0 0 1 3 3v3a3 3 0 0 0 3 3h1M15 3h1a3 3 0 0 1 3 3v3a3 3 0 0 0 3 3 3 3 0 0 0-3 3v3a3 3 0 0 1-3 3h-1',
    frame: 'M2 5h20v14H2z',
    grid: 'M4 3v18M20 3v18M3 4h18M3 20h18M3 12h18M12 3v18',
    expand: 'M3 9V3h6M15 3h6v6M3 15v6h6M15 21h6v-6',
    shrink: 'M9 3v6H3m18 0h-6V3M3 15h6v6M15 21v-6h6',
    minus: 'M5 12h14',
    plus: 'M5 12h14M12 5v14',
    text: 'M4 8V4h16v4M12 4v16M8 20h8',
    reset: 'M3 4v6h6M3.6 9A9 9 0 1 1 5 18',
    copy: 'M9 9h12v12H9z M5 15H3V3h12v2',
    library: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    tune: 'M3 7h5m4 0h9M3 17h9m4 0h5M12 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0m4 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    analysis: 'M4 3h16v18H4zM8 16v-3m4 3V8m4 8v-6',
    close: 'M6 6l12 12M18 6 6 18',
    check: 'M4 12l5 5L20 6',
    left: 'M3 5h18M3 10h12M3 15h18M3 20h12',
    center: 'M3 5h18M6 10h12M3 15h18M6 20h12',
    right: 'M3 5h18M9 10h12M3 15h18M9 20h12',
    layers: 'm12 3 10 5-10 5L2 8z M2 12l10 5 10-5M2 16l10 5 10-5',
    palette: 'M12 3C7 3 3 7 3 12s4 9 9 9c4 0 1-4 3-6s6 1 6-3c0-5-4-9-9-9 M7.5 12H8 M10 8h.5 M15 8h.5',
    shape: 'M13 13a6 6 0 1 1-12 0 6 6 0 0 1 12 0M10 3h11v12H11z',
  };
  const layouts = {
    split: 'M2 4h8v16H2zM13 4h9v16h-9z',
    stack: 'M2 4h20v7H2zM2 14h20v6H2z',
    center: 'M7 3h10v10H7zM2 16h20v5H2z',
    columns: 'M2 4h5v16H2zM10 4h5v16h-5zM18 4h4v16h-4z',
    modular: 'M2 4h20v6H2zM2 13h5v7H2zM10 13h5v7h-5zM18 13h4v7h-4z',
    rail: 'M2 4h5v16H2zM10 4h12v16H10z',
  };
  function icon(name) {
    const layout = name.startsWith('layout-');
    const path = layout ? layouts[name.slice(7)] : paths[name];
    return (
      '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="' +
      (layout ? '1.45' : '1.75') +
      '" stroke-linecap="round" stroke-linejoin="round"><path d="' +
      path +
      '"/></svg>'
    );
  }
  document.querySelectorAll('[data-icon]').forEach((node) => (node.outerHTML = icon(node.dataset.icon)));
  Object.assign(V, { icon });
})((globalThis.VisualDNA ||= {}));
