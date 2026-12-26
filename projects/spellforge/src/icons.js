const paths = {
  spark: 'M11 2Q12.4 10.5 20 12Q12.4 13.5 11 22Q9.6 13.5 2 12Q9.6 10.5 11 2ZM19 2v5m-2.5-2.5h5',
  book: 'M12 6C9 4 5 3 2 4v15c3-1 7 0 10 2 3-2 7-3 10-2V4c-3-1-7 0-10 2v15M5 8l4 1m-4 3 4 1m6-4 4-1m-4 5 4-1',
  map: 'M4 6 14 3l6 8-8 9-7-5 7-4L4 6ZM12 11l2-8m-2 8 8 .1M2 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0M10 11a2 2 0 1 0 4 0 2 2 0 1 0-4 0M10 20a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  infinite: 'M12 12C8 5 2 5 2 12S8 19 12 12 22 5 22 12 16 19 12 12Z',
  sound: 'M3 9h4l5-4v14l-5-4H3V9Zm13 0q3 3 0 6m3-9q6 6 0 12',
  mute: 'M3 9h4l5-4v14l-5-4H3V9Zm13 0 6 6m-6 0 6-6',
  menu: 'M3 6h12m4 0h2M3 12h3m4 0h11M3 18h10m4 0h4M19 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM10 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM17 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
  bulb: 'M8.5 16C8.5 13 5 13 5 9a7 7 0 0 1 14 0c0 4-3.5 4-3.5 7ZM9 19h6m-5 3h4M12 6v6M9 9h6',
  close: 'M5 5l14 14M5 19 19 5',
  next: 'M3 12h17m-7-7 7 7-7 7',
  share: 'M9 7V3H3v18h18v-6M8 15q1-7 8-8V3l6 6-6 6v-4q-4-1-8 4Z',
  undo: 'M3 9h11a6 6 0 0 1 0 12H9M9 3 3 9l6 6',
  reset: 'M4 9a8.5 8.5 0 1 1-.25 5.5M3 3v7h7',
  compass: 'M12 2a10 10 0 1 0 .01 0ZM16 7l-2.5 6.5L7 16l2.5-6.5L16 7Z',
  up: 'M6 15l6-6 6 6',
  flip: 'M7 20V3l-4 4m4-4 4 4m6-3v17l-4-4m4 4 4-4',
  mirror: 'M12 2v20M9 5 2 12l7 7V5Zm6 0 7 7-7 7V5Z',
  time: 'M12 2a10 10 0 1 0 .01 0ZM12 6v6l4 2',
  pair: 'M8 4H3v9a9 9 0 0 0 18 0V4h-5v9a4 4 0 0 1-8 0V4Zm-5 5h5m8 0h5',
  ghost: 'M18 18a9 9 0 1 1 0-12m2 2 .5 1m.5 3v1m-.5 2-.5 1M9 10v1m5-1v1',
  pause: 'M8 5v14m8-14v14',
  play: 'M7 4v16l13-8L7 4Z',
  check: 'M4 13l5 5L20 6',
  plus: 'M12 4v16M4 12h16',
  wind: 'M2 8h12a3 3 0 1 0-3-3M2 12h17a2 2 0 1 1-2 2M3 16h8a2.5 2.5 0 1 1-2.5 2.5',
  shade: 'M13 3a9 9 0 1 0 8 11A7 7 0 0 1 13 3Zm5 1v6m-3-3h6',
  star: 'M12 2l2.6 6.6 7 .5-5.4 4.5 1.8 7.2-6-4.1-6 4.1 1.8-7.2-5.4-4.5 7-.5L12 2Z',
  dice: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm2 4h1m8 0h1m-5 5h.2M7 17h1m8 0h1',
}
export function icon(name) {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg'),
    path = document.createElementNS(ns, 'path')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  path.setAttribute('d', paths[name] || paths.spark)
  svg.append(path)
  return svg
}
export function initIcons() {
  for (const item of document.querySelectorAll('[data-icon]')) item.replaceWith(icon(item.dataset.icon))
}
export function spellIcon(text) {
  if (/镜像/.test(text)) return 'mirror'
  if (/相斥|相吸/.test(text)) return 'pair'
  if (/重力|上浮|下落/.test(text)) return 'flip'
  if (/时间|秒/.test(text)) return 'time'
  if (/影/.test(text)) return 'shade'
  if (/透明/.test(text)) return 'ghost'
  if (/向东|向西|风/.test(text)) return 'wind'
  return 'spark'
}
