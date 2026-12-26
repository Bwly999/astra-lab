/* DOM is built with text nodes. No metadata is interpreted as markup. */
const $ = (id) => document.getElementById(id);
const data = JSON.parse($('metadata').textContent);
const G = AtlasGraph;
const paths = {
  diff: 'M5 3h10l4 4v14H5z M9 9h6 M12 6v6 M9 16h6',
  tree: 'M4 4h6l2 3h8v12H4z M7 11h10 M7 15h7',
  repo: 'M6 3h13v18H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z M4 17h15 M8 3v14',
  branch: 'M6 3v12a3 3 0 1 0 0 6 3 3 0 0 0 0-6 M18 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6 M18 9v1c0 5-12 2-12 7',
  down: 'm6 9 6 6 6-6',
  right: 'm9 6 6 6-6 6',
  left: 'm15 6-6 6 6 6',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  in: 'M19 5 5 19m0-9v9h9',
  out: 'M5 19 19 5M10 5h9v9',
  help: 'M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20 M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3 M12 17h.1',
  info: 'M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20 M12 11v6 M12 7h.1',
  download: 'M12 3v12m-5-5 5 5 5-5 M4 15v5h16v-5',
  folder: 'M3 6a2 2 0 0 1 2-2h5l2.5 3H19a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  collapse: 'M9 3h11v11 M4 8h12v12H4z M8 14h4',
  expand: 'M9 3h11v11 M4 8h12v12H4z M8 14h4 M10 12v4',
  search: 'M10 3a7 7 0 1 0 0 14 7 7 0 1 0 0-14 M15 15l6 6',
  filter: 'M3 6h10m4 0h4 M3 12h4m4 0h10 M3 18h10m4 0h4 M13 4v4 M7 10v4 M17 16v4',
  check: 'M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20 m-5 10 3 3 7-7',
  warn: 'M12 3 2 20h20L12 3z M12 9v4 M12 16h.1',
  map: 'm3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3z M9 3v15 M15 6v15',
  impact:
    'M12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6 M7 7a7 7 0 0 0 0 10 M17 7a7 7 0 0 1 0 10 M4 4a11 11 0 0 0 0 16 M20 4a11 11 0 0 1 0 16',
  paths:
    'M6 4a2 2 0 1 0 0 4 2 2 0 1 0 0-4 M18 16a2 2 0 1 0 0 4 2 2 0 1 0 0-4 M8 6h9a3 3 0 0 1 0 6H7a3 3 0 0 0 0 6h9',
  cycles: 'M20 10a8 8 0 0 0-14-4L3 9 M3 4v5h5 M4 14a8 8 0 0 0 14 4l3-3 M21 20v-5h-5',
  cube: 'm12 2 9 5v10l-9 5-9-5V7z M3 7l9 5 9-5 M12 12v10',
  flat: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  layers: 'm12 3 10 5-10 5L2 8z M2 12l10 5 10-5 M2 16l10 5 10-5',
  file: 'M5 3h9l5 5v13H5z M14 3v6h5 M9 13h6 M9 17h4',
  fit: 'M3 9V3h6 M15 3h6v6 M3 15v6h6 M15 21h6v-6',
  plus: 'M5 12h14 M12 5v14',
  minus: 'M5 12h14',
  close: 'M6 6l12 12M6 18 18 6',
  focus: 'M12 4a8 8 0 1 0 0 16 8 8 0 1 0 0-16 M12 1v6 M1 12h6 M17 12h6 M12 17v6',
  panel: 'M3 4h18v16H3z M14 4v16 M17 8h1 M17 12h1',
  links: 'M10 7l3-3a5 5 0 0 1 7 7l-3 3 M7 10l-3 3a5 5 0 0 0 7 7l3-3 M8 16l8-8',
  swap: 'M3 7h17l-4-4 M21 17H4l4 4',
  clock: 'M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20 M12 6v6l4 2',
  metric: 'M5 19v-7 M12 19V4 M19 19V8',
  back: 'M4 12h16 M10 6l-6 6 6 6',
  code: 'm8 7-5 5 5 5 M16 7l5 5-5 5 M14 4l-4 16',
  dot: 'M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12',
};

function node(tag, cls, ...children) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  for (const item of children.flat()) {
    if (item == null || item === false) continue;
    el.append(item instanceof Node ? item : document.createTextNode(String(item)));
  }
  return el;
}
const div = (cls, ...ch) => node('div', cls, ...ch);
const span = (cls, ...ch) => node('span', cls, ...ch);
const spacer = () => span('spacer');
const fine = (key, cls = '') => node('p', 'fine ' + cls, tr(key));
const tag = (key, cls = '') => span('tag ' + cls, tr(key));
const section = (...items) => node('section', 'section', ...items);
const notice = (key, warn = false) =>
  div('notice' + (warn ? ' warn' : ''), icon(warn ? 'warn' : 'info'), span('', tr(key)));
function icon(name) {
  const ns = 'http://www.w3.org/2000/svg',
    svg = document.createElementNS(ns, 'svg');
  const path = document.createElementNS(ns, 'path');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  path.setAttribute('d', paths[name] || paths.info);
  svg.append(path);
  return svg;
}
function label(el, text) {
  el.title = text;
  el.setAttribute('aria-label', text);
  return el;
}
function button(cls, action, ...items) {
  const b = node('button', cls, ...items);
  b.type = 'button';
  b.addEventListener('click', action);
  return b;
}
const action = (key, glyph, fn, cls = 'icon-button') => label(button(cls, fn, icon(glyph)), tr(key));
function active(b, state) {
  b.classList.toggle('active', state);
  b.setAttribute('aria-pressed', String(state));
  return b;
}
function setButton(id, key, glyph, onClick, show = false) {
  const b = label($(id), tr(key));
  b.replaceChildren(icon(glyph));
  if (show) b.append(tr(key));
  b.onclick = onClick;
  return b;
}
function heading(title, count = null, glyph = null) {
  return node(
    'h3',
    'subheading',
    glyph ? icon(glyph) : null,
    tr(title),
    count !== null ? span('muted', count) : null,
  );
}
const stats = (...pairs) =>
  div(
    'stats',
    pairs.map(([key, val]) => div('stat', node('b', '', val), span('', tr(key)))),
  );
function list(items, row, empty = null, limit = 60) {
  const box = div('list');
  let end = 0;
  if (!items.length && empty) return fine(empty);
  function more() {
    const chunk = items.slice(end, end + limit);
    end += chunk.length;
    box.append(...chunk.map((item, i) => row(item, end - chunk.length + i)));
    if (items.length > end)
      box.append(
        button(
          'secondary',
          (e) => {
            e.currentTarget.remove();
            more();
          },
          tr('more'),
          ' · ',
          items.length - end,
        ),
      );
  }
  more();
  return box;
}
function tile(file, cls = '') {
  const text = { TypeScript: 'TS', JavaScript: 'JS', Python: 'PY' }[file.language] || '?';
  return span('lang ' + file.language + ' ' + cls, text);
}
const full = (s, cls = '') => {
  const el = span('ellipsis ' + cls, s);
  el.title = s;
  return el;
};
const stack = (a, b = '') =>
  span('stack', node('b', 'ellipsis', a), b ? node('small', 'ellipsis', b) : null);
const changes = new Map((data.changes || []).map((c) => [c.path, c.status]));
const allPaths = new Map([...(data.base?.files || []), ...data.head.files].map((f) => [f.path, f]));
const palette = new Map(
  [...new Set([...allPaths.values()].map((f) => f.module))]
    .sort(G.order)
    .map((d, i) => [d, MAP_COLORS[i % MAP_COLORS.length]]),
);
const compact = () => window.matchMedia('(max-width:720px)').matches;
const treeOverlay = () => window.matchMedia('(max-width:960px)').matches;

let base = G.index(data.base),
  head = G.index(data.head),
  graph = head;
let selected = null,
  level = graph.paths.length > 320 ? 'modules' : 'files',
  dim = 3,
  mode = 'map',
  tab = 'imports';
let query = '',
  scopedDir = null,
  matches = [],
  seeds = [],
  witness = null,
  pathStart = '',
  pathEnd = '',
  pathError = false;
let groupIndex = 0,
  route = null,
  comparison = null,
  cycleFiles = new Set();
let selectionHistory = [],
  expanded = new Set(),
  scene,
  searchTimeout,
  isMenu = false;
const layers = { imports: true, types: true, calls: false, labels: false, nearby: false };
let delta = G.difference(base, head),
  deltaPair = null,
  allSources = false;
let symbolFocus = null;
const symbolMatch = (p, c) =>
  !symbolFocus ||
  (p === selected && c.from === symbolFocus.index) ||
  (c.target === selected && c.to === symbolFocus.index);
const stepCount = (n) => n + ' ' + tr(n === 1 ? 'step' : 'steps');
const selectedDir = () => graph.files.get(selected)?.module;
const visibleKey = () => (level === 'modules' ? selectedDir() : selected);
const currentRev = () => (graph === head ? 'after' : 'before');
const currentImpact = () => (graph === head ? comparison?.after : comparison?.before);

function principal() {
  let best = null,
    bestScore = -1;
  for (const p of graph.paths) {
    const score = graph.forward.get(p).length * 1.2 + graph.reverse.get(p).length;
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}
function useGraph(g, reset = false) {
  graph = g;
  cycleFiles = new Set(graph.cycles.flat());
  if (reset || !graph.files.has(selected)) selected = principal();
  if (graph.modules.size <= 30 && graph.paths.length <= 320) expanded = new Set(graph.modules.keys());
  if (selected) expanded.add(selectedDir());
  if (!graph.files.has(pathStart)) pathStart = '';
  if (!graph.files.has(pathEnd)) pathEnd = '';
  groupIndex = 0;
  pathError = false;
}
function revision(g) {
  if (!g || g === graph) return;
  useGraph(g);
  selectionHistory = [];
  deltaPair = null;
  if (mode === 'impact' && !witness && !allSources && graph.files.has(seeds[0])) selected = seeds[0];
  refresh(true);
}
function setLayer(key, value) {
  layers[key] = value;
  if (key === 'types') {
    const before = graph === base;
    base = G.index(data.base, value);
    head = G.index(data.head, value);
    useGraph(before ? base : head);
    delta = G.difference(base, head);
    deltaPair = null;
  }
  refresh(false);
}
function clearQuery() {
  clearTimeout(searchTimeout);
  query = '';
  scopedDir = null;
  $('filter').value = '';
}
function drawer(which = null) {
  document.body.classList.toggle('show-details', which === 'details' && compact());
  document.body.classList.toggle('show-tree', which === 'tree' && treeOverlay());
  $('scrim').hidden =
    !document.body.classList.contains('show-details') && !document.body.classList.contains('show-tree');
}
function reveal() {
  requestAnimationFrame(() => $('tree').querySelector('.active')?.scrollIntoView({ block: 'nearest' }));
}
function selectFile(p, opts = {}) {
  if (!graph.files.has(p)) {
    if (base?.files.has(p)) useGraph(base);
    else if (head.files.has(p)) useGraph(head);
    else return;
  }
  if (opts.remember !== false && selected && selected !== p && graph.files.has(selected)) {
    selectionHistory.push(selected);
    if (selectionHistory.length > 40) selectionHistory.shift();
  }
  selected = p;
  expanded.add(selectedDir());
  symbolFocus = opts.symbol == null ? null : { path: p, index: opts.symbol, revision: currentRev() };
  if (opts.preserve !== true) {
    mode = 'map';
    level = 'files';
    tab = opts.tab || 'imports';
    witness = null;
  }
  if (query && !matches.includes(p)) clearQuery();
  refresh(false);
  if (opts.focus) scene.focus(visibleKey(), 0.92);
  reveal();
  drawer(opts.panel === false ? null : 'details');
  $('announce').textContent = p;
}
function showModule(dir, open = false) {
  selected = graph.modules.get(dir)?.[0];
  mode = 'map';
  level = open ? 'files' : 'modules';
  if (open) {
    expanded.add(dir);
    clearQuery();
    scopedDir = dir;
    query = 'dir:' + dir;
    $('filter').value = query;
  }
  refresh(true);
  drawer(open ? null : 'details');
}
function chooseLevel(next) {
  level = next;
  if (next === 'modules') mode = 'map';
  refresh(true);
}
function chooseMode(next) {
  mode = next;
  tab = 'imports';
  witness = null;
  if (next !== 'map') {
    level = 'files';
    clearQuery();
    layers.imports = true;
  }
  if (next === 'impact') {
    allSources = !!base;
    seeds = allSources ? [...changes.keys()] : selected ? [selected] : [];
  }
  if (next === 'diff') {
    deltaPair = null;
    if (!changes.has(selected)) selected = [...changes.keys()].find((p) => graph.files.has(p)) || selected;
  }
  if (next === 'paths') {
    pathStart = selected || '';
    pathEnd = '';
    pathError = false;
  }
  if (next === 'cycles') {
    groupIndex = Math.max(
      0,
      graph.cycles.findIndex((c) => c.includes(selected)),
    );
    selected = graph.cycles[groupIndex]?.[0] || selected;
  }
  refresh(true);
  drawer(next === 'map' ? null : 'details');
}
function trace(p) {
  if (!p) return;
  clearQuery();
  allSources = false;
  seeds = [p];
  witness = null;
  mode = 'impact';
  level = 'files';
  layers.imports = true;
  if (!graph.files.has(p)) useGraph(base?.files.has(p) ? base : head);
  selected = p;
  expanded.add(selectedDir());
  refresh(true);
  reveal();
  drawer('details');
}
function showConsumer(p) {
  if (!currentImpact().parent.has(p)) useGraph(graph === head ? base : head);
  witness = p;
  selected = p;
  expanded.add(selectedDir());
  refresh(false);
  reveal();
  drawer('details');
}
function pick(hit) {
  if (hit.type === 'group' || level === 'modules') {
    showModule(hit.id);
    return;
  }
  const p = hit.id;
  if (mode === 'paths') {
    if (!pathStart || pathEnd) {
      pathStart = p;
      pathEnd = '';
    } else pathEnd = p;
    selected = p;
    pathError = false;
    refresh(false);
    if (pathEnd) drawer('details');
    return;
  }
  if (mode === 'diff' && changes.has(p)) {
    selectFile(p);
    return;
  }
  if (mode === 'impact') {
    if (currentImpact().distance.get(p) > 0) showConsumer(p);
    else trace(p);
    return;
  }
  if (mode === 'cycles' && cycleFiles.has(p)) {
    groupIndex = graph.cycles.findIndex((c) => c.includes(p));
    selected = p;
    refresh(false);
    drawer('details');
    return;
  }
  selectFile(p);
}
function applyQuery(value) {
  query = value.trim();
  scopedDir = null;
  $('filter').value = value;
  if (query) {
    mode = 'map';
    level = 'files';
    layers.nearby = false;
    const candidate = graph.paths.find((p) => G.match(graph.files.get(p), query, changes, cycleFiles));
    if (candidate && (!selected || !G.match(graph.files.get(selected), query, changes, cycleFiles))) {
      selected = candidate;
      expanded.add(selectedDir());
      tab = 'imports';
    }
  }
  refresh(true);
}
function quickFilter(text) {
  clearTimeout(searchTimeout);
  applyQuery(query === text ? '' : text);
  $('filter').focus();
}
function compute() {
  route = null;
  comparison = null;
  if (
    mode !== 'map' ||
    level !== 'files' ||
    tab !== 'symbols' ||
    symbolFocus?.path !== selected ||
    symbolFocus?.revision !== currentRev()
  )
    symbolFocus = null;
  if (mode === 'diff' && deltaPair && graph.edges.has(G.key(deltaPair.from, deltaPair.to)))
    route = [deltaPair.from, deltaPair.to];
  if (mode === 'impact') {
    comparison = G.compare(base, head, seeds);
    if (witness) route = currentImpact().witness(witness);
  }
  if (mode === 'paths' && pathStart && pathEnd) route = G.path(graph, pathStart, pathEnd);
  if (mode === 'cycles') {
    const group = graph.cycles[groupIndex];
    if (group) route = G.cycle(graph, group, group.includes(selected) ? selected : group[0]);
  }
  matches = graph.paths.filter((p) =>
    scopedDir === null
      ? G.match(graph.files.get(p), query, changes, cycleFiles)
      : graph.files.get(p).module === scopedDir,
  );
  if (query && matches.length && !matches.includes(selected)) {
    selected = matches[0];
    symbolFocus = null;
    expanded.add(selectedDir());
  }
}
function sceneModel() {
  const modules = level === 'modules',
    proof = new Set(),
    marked = new Set(route || []);
  if (route) for (let i = 1; i < route.length; i++) proof.add(G.key(route[i - 1], route[i]));
  if (mode === 'diff' && !route) {
    for (const path of changes.keys()) if (graph.files.has(path)) marked.add(path);
    for (const e of graph === head ? delta.added : delta.deleted) {
      marked.add(e.from);
      marked.add(e.to);
      proof.add(G.key(e.from, e.to));
    }
    for (const item of delta.modified) {
      const e = item[currentRev()];
      marked.add(e.from);
      marked.add(e.to);
      proof.add(G.key(e.from, e.to));
    }
  } else if (mode === 'impact') {
    for (const [p, via] of currentImpact().parent) {
      marked.add(p);
      if (via && !route) proof.add(G.key(p, via));
    }
  } else if (mode === 'cycles') {
    for (const p of graph.cycles[groupIndex] || []) marked.add(p);
  } else if (mode === 'map' && selected && !modules) {
    for (const p of [...graph.forward.get(selected), ...graph.reverse.get(selected)]) marked.add(p);
  }
  if (symbolFocus) {
    marked.clear();
    marked.add(selected);
    for (const call of graph.files.get(selected).calls)
      if (symbolMatch(selected, call)) marked.add(call.target);
    for (const link of graph.incomingCalls.get(selected))
      if (symbolMatch(link.from, link.call)) marked.add(link.from);
  }
  const allowed = new Set(matches),
    visible = new Set(),
    dirs = new Set();
  const local = !modules && (layers.nearby || matches.length > 320);
  const relevant = [...marked];
  let priorities = [selected, ...relevant, ...matches].filter(Boolean);
  if (local) {
    if (mode === 'map' || (mode === 'paths' && !route)) {
      const nearby = G.neighborhood(graph, selected, layers.nearby ? 1 : 2, 320, allowed);
      priorities = [selected, ...nearby, ...relevant];
    } else {
      priorities = [selected, ...relevant];
    }
  }
  if (modules && selected) {
    const dir = selectedDir();
    const adjacent = new Set();
    for (const p of graph.modules.get(dir)) {
      for (const q of [...graph.forward.get(p), ...graph.reverse.get(p)]) {
        if (graph.files.get(q).module !== dir) {
          adjacent.add(q);
          marked.add(graph.files.get(q).module);
        }
      }
    }
    priorities = [selected, ...adjacent, ...priorities];
  }
  if (modules) {
    for (const p of priorities) {
      if (!allowed.has(p)) continue;
      const dir = graph.files.get(p).module;
      if (dirs.size < 180 || dirs.has(dir)) {
        dirs.add(dir);
        visible.add(p);
      }
    }
  } else {
    for (const p of priorities) {
      if (allowed.has(p)) visible.add(p);
      if (visible.size === 320) break;
    }
  }
  const sorted = new Set([...visible].sort(G.order));
  const callEdges = new Map();
  if (layers.calls || symbolFocus)
    for (const p of sorted) {
      for (const call of graph.files.get(p).calls) {
        if (!sorted.has(call.target) || !symbolMatch(p, call)) continue;
        const from = modules ? graph.files.get(p).module : p;
        const to = modules ? graph.files.get(call.target).module : call.target;
        if (modules && from === to) continue;
        const id = G.key(from, to);
        if (callEdges.size < 800 || from === visibleKey() || to === visibleKey())
          callEdges.set(id, { from, to });
      }
    }
  const key = [currentRev(), dim, level, layers.types, [...sorted].join('\0')].join('\x01');
  return {
    graph,
    modules,
    dim,
    visible: sorted,
    key,
    colors: palette,
    selected: visibleKey(),
    marked,
    proof,
    changes,
    local,
    routeNodes: new Set(route || []),
    removed: mode === 'diff' && graph === base,
    dimOthers: (mode !== 'map' || !!symbolFocus) && marked.size > 0,
    imports: layers.imports && !symbolFocus,
    calls: layers.calls || !!symbolFocus,
    labels: layers.labels,
    callEdges: [...callEdges.values()],
  };
}

function header() {
  document.documentElement.lang = locale ? 'zh-CN' : 'en';
  setButton('open-tree', 'explorer', 'tree', () => drawer('tree'));
  setButton('help', 'help', 'help', helpDialog);
  setButton('download', 'save', 'download', download);
  $('locale').textContent = tr('switchLang');
  $('locale').onclick = () => {
    locale = 1 - locale;
    refresh(false);
  };
  const repo = label($('repo'), data.name + ' · ' + tr('coverage'));
  repo.replaceChildren(icon('repo'), full(data.name), icon('down'));
  repo.onclick = coverageDialog;
  const revisionButton = (g, key) =>
    active(
      label(
        button('', () => revision(g), icon('branch'), g.snapshot.commit.slice(0, 7)),
        tr(key) + ' · ' + g.snapshot.commit,
      ),
      graph === g,
    );
  if (base)
    $('revision').replaceChildren(
      revisionButton(base, 'before'),
      icon('arrow'),
      revisionButton(head, 'after'),
    );
  else $('revision').replaceChildren(icon('branch'), span('ellipsis', tr('working')));
  const entries = base
    ? ['map', 'impact', 'paths', 'cycles', 'diff']
    : ['map', 'impact', 'paths', 'cycles'];
  const modeButtons = entries.map((k) => {
    const count = k === 'diff' ? changes.size : k === 'cycles' ? graph.cycles.length : 0;
    const b = button('', () => chooseMode(k), icon(k), tr(k), count ? span('count', count) : null);
    return active(label(b, tr(k)), mode === k);
  });
  $('modes').replaceChildren(...modeButtons);
  $('dimensions').replaceChildren(
    ...[3, 2].map((d) =>
      active(
        button(
          '',
          () => {
            dim = d;
            refresh(true);
          },
          icon(d === 3 ? 'cube' : 'flat'),
          d + 'D',
        ),
        dim === d,
      ),
    ),
  );
  $('levels').replaceChildren(
    ...['files', 'modules'].map((k) =>
      active(
        button('', () => chooseLevel(k), icon(k === 'files' ? 'file' : 'folder'), tr(k)),
        k === level,
      ),
    ),
  );
  label($('scene'), tr('map') + ' · ' + tr('moveFocus'));
  const status = (glyph, n, key) => span('', icon(glyph), node('b', '', n), tr(key));
  $('status').replaceChildren(
    span('offline', span('status-light'), tr('offline')),
    status('file', query ? matches.length + '/' + graph.paths.length : graph.paths.length, 'files'),
    status('folder', graph.modules.size, 'modules'),
    status('links', graph.edges.size, 'links'),
    spacer(),
    span('gesture', tr(dim === 3 ? 'orbit' : 'pan')),
    span('gesture', tr('scroll')),
    span('gesture', dim === 3 ? tr('shiftPan') : ''),
  );
}

function tree() {
  const all = [...graph.modules.keys()].every((p) => expanded.has(p));
  $('tree-head').replaceChildren(
    icon('tree'),
    node('h2', '', tr('explorer')),
    spacer(),
    action(all ? 'collapse' : 'expand', all ? 'collapse' : 'expand', () => {
      expanded = all ? new Set() : new Set(graph.modules.keys());
      tree();
    }),
    action('closePanel', 'close', () => drawer(), 'icon-button mobile-only tree-close'),
  );
  $('search-icon').replaceChildren(icon('search'));
  $('filter').placeholder = tr('search');
  $('filter').setAttribute('aria-label', tr('search'));
  const filter = (text, word) =>
    active(
      button('chip', () => quickFilter(word), text),
      query === word,
    );
  $('filters').replaceChildren(
    button('chip', filterDialog, icon('filter'), tr('filter')),
    base ? filter(tr('changed'), 'is:changed') : filter('TS', 'lang:ts'),
    graph.cycles.length ? filter(tr('cycles'), 'is:cycle') : filter('PY', 'lang:py'),
  );
  const box = $('tree'),
    y = box.scrollTop;
  const groups = new Map();
  for (const p of matches) {
    const d = graph.files.get(p).module;
    if (!groups.has(d)) groups.set(d, []);
    groups.get(d).push(p);
  }
  const groupRows = [...groups];
  // Keep the active row reachable when a paginated tree has thousands of entries.
  const front = (rows, index) => {
    if (index >= 100) rows.unshift(rows.splice(index, 1)[0]);
  };
  front(
    groupRows,
    groupRows.findIndex(([dir]) => dir === selectedDir()),
  );
  const folders = list(
    groupRows,
    ([dir, files]) => {
      const open = expanded.has(dir) || !!query;
      const folder = button(
        'folder',
        () => {
          if (level === 'modules') {
            showModule(dir);
            return;
          }
          if (query) {
            showModule(dir);
            clearQuery();
            refresh(true);
            return;
          }
          if (expanded.has(dir)) expanded.delete(dir);
          else expanded.add(dir);
          tree();
        },
        icon(open ? 'down' : 'right'),
        icon('folder'),
        full(dir),
        spacer(),
        span('muted', files.length),
      );
      folder.style.setProperty('--folder', palette.get(dir));
      folder.setAttribute('aria-expanded', String(open));
      if (level === 'modules') active(folder, selectedDir() === dir);
      const group = div('tree-group', folder);
      if (open) {
        front(files, files.indexOf(selected));
        const filesBox = list(
          files,
          (p) => {
            const f = graph.files.get(p),
              change = changes.get(p);
            const b = button(
              'file',
              () => {
                if (mode === 'map') selectFile(p, { focus: graph.paths.length > 80 });
                else {
                  drawer();
                  pick({ type: 'node', id: p });
                }
              },
              tile(f),
              full(shortName(p)),
              spacer(),
              f.status !== 'ok' ? span('warning', '!') : null,
              change ? span('change ' + change, change[0].toUpperCase()) : null,
            );
            label(b, p + (change ? ' · ' + tr(change) : ''));
            return active(b, level === 'files' && selected === p);
          },
          null,
          100,
        );
        filesBox.className = 'tree-files';
        group.append(filesBox);
      }
      return group;
    },
    'empty',
    100,
  );
  folders.className = 'tree-groups';
  box.replaceChildren(folders);
  box.scrollTop = y;
  const ok = graph.paths.length - graph.unavailable.length;
  $('coverage').replaceChildren(
    span(
      graph.unavailable.length || graph.missing.length ? 'warning' : 'accent',
      icon(graph.unavailable.length || graph.missing.length ? 'warn' : 'check'),
    ),
    tr('coverage'),
    spacer(),
    node('b', '', ok + '/' + graph.paths.length),
    icon('right'),
  );
  $('coverage').onclick = coverageDialog;
}

function mapControls(model) {
  const layerButton = setButton(
    'layers',
    'layers',
    'layers',
    () => {
      isMenu = !isMenu;
      mapControls(model);
    },
    true,
  );
  layerButton.setAttribute('aria-expanded', String(isMenu));
  layerButton.classList.toggle('active', isMenu || layers.calls || !layers.types);
  $('layer-menu').hidden = !isMenu;
  const toggles = ['imports', 'types', 'calls', 'labels', 'nearby'].map((key, i) => {
    const input = node('input', '');
    input.type = 'checkbox';
    input.checked = layers[key];
    if (key === 'nearby') input.disabled = level === 'modules';
    if (symbolFocus && (key === 'imports' || key === 'calls')) {
      input.disabled = true;
      input.checked = key === 'calls';
    }
    input.addEventListener('change', () => setLayer(key, input.checked));
    return node(
      'label',
      'toggle',
      tr(['showImports', 'showTypes', 'showCalls', 'showLabels', 'nearby'][i]),
      spacer(),
      input,
    );
  });
  $('layer-menu').replaceChildren(...toggles, fine('layerHint'));
  const value = span('', Math.round(scene.z * 100) + '%');
  value.id = 'zoom-value';
  $('zoom').replaceChildren(
    action('zoomIn', 'plus', () => scene.zoom(1.22)),
    value,
    action('zoomOut', 'minus', () => scene.zoom(1 / 1.22)),
    action('fit', 'fit', () => scene.fit(true)),
  );
  const legend = (key, cls) => span('legend-item', node('i', cls), tr(key));
  const items = [];
  if (model.imports)
    items.push(
      mode === 'diff'
        ? legend(graph === head ? 'addedLinks' : 'deletedLinks', graph === head ? 'import' : 'deleted')
        : legend('imports', 'import'),
    );
  if (model.imports && layers.types && [...graph.edges.values()].some((e) => e.typeOnly))
    items.push(legend('type', 'type'));
  if (model.calls) items.push(legend('inferred', 'inferred'));
  if (dim === 3) items.push(span('legend-item metric', icon('metric'), tr('height')));
  $('legend').replaceChildren(...items);
  $('active-filter').hidden = !query;
  $('active-filter').replaceChildren(
    full(query + ' · ' + matches.length),
    action('clear', 'close', () => applyQuery('')),
  );
  $('empty').hidden = matches.length > 0;
  $('empty').textContent = tr(graph.paths.length ? 'empty' : 'emptyData');
  const limited =
    model.visible.size < matches.length || scene.edges.length > 1000 || model.callEdges.length >= 800;
  $('map-note').hidden = !limited;
  $('map-note').textContent =
    model.local && model.visible.size < matches.length
      ? model.visible.size +
        ' / ' +
        matches.length +
        ' · ' +
        tr(mode === 'map' ? 'focusedMap' : 'focusedResult')
      : tr('large');
  $('map-note').title = tr('narrowed');
  const open = $('open-inspector');
  open.replaceChildren(
    icon(mode === 'map' ? 'panel' : mode),
    full(mode === 'map' ? shortName(visibleKey()) || tr('inspect') : tr(mode)),
    icon('right'),
  );
  open.onclick = () => drawer('details');
}
function tooltip(hit, p) {
  const tip = $('tooltip');
  if (!hit) {
    tip.hidden = true;
    return;
  }
  const group = hit.type === 'group' || level === 'modules';
  const title = hit.id,
    file = graph.files.get(title);
  const detail = group
    ? graph.modules.get(title).length + ' ' + tr('files')
    : file.status === 'ok'
      ? [
          file.lines + ' ' + tr('lines'),
          file.symbols.length + ' ' + tr('symbols'),
          graph.reverse.get(title).length + ' ' + tr('importedBy'),
        ].join(' · ')
      : tr(file.status);
  tip.replaceChildren(node('b', '', title), node('small', '', detail));
  tip.hidden = false;
  tip.style.left = fitRange(p.x + 13, 7, scene.w - tip.offsetWidth - 8) + 'px';
  tip.style.top = (p.y + tip.offsetHeight + 14 < scene.h ? p.y + 14 : p.y - tip.offsetHeight - 12) + 'px';
}

function fileRow(p, click, description = '', suffix = null) {
  const file = allPaths.get(p);
  const row = button(
    'row',
    click,
    tile(file, 'tile small'),
    stack(shortName(p), description || file.module),
    suffix,
    icon('right'),
  );
  row.title = p + (description ? ' · ' + description : '');
  return row;
}
const lineNo = (n) => span('line', 'L' + n);
function dependencyDescription(dep) {
  const names = dep.bindings.map((b) => (b.name === b.local ? b.name : b.name + ' → ' + b.local));
  return dep.kind + ' ' + (names.length ? names.join(', ') : dep.specifier || '?');
}
function dependencyList(p, inbound = false) {
  const dest = (inbound ? graph.reverse : graph.forward).get(p);
  const records = dest.flatMap((target) =>
    graph.edges.get(inbound ? G.key(target, p) : G.key(p, target)).evidence.map((dep) => ({ target, dep })),
  );
  return section(
    heading(inbound ? 'importedBy' : 'resolved', records.length, inbound ? 'in' : 'out'),
    list(
      records,
      ({ target, dep }) => {
        const info = dependencyDescription(dep);
        const b = fileRow(target, () => selectFile(target), info, dep.typeOnly ? tag('type') : null);
        b.title =
          (inbound ? target : p) +
          ':' +
          dep.line +
          ' · ' +
          info +
          ' · ' +
          (dep.specifier || '?') +
          ' → ' +
          (inbound ? p : target);
        const from = inbound ? target : p,
          to = inbound ? p : target;
        const evidence = label(
          button('line-button', () => inspectImport(from, to, dep), 'L' + dep.line),
          tr('quote') + ' · ' + from + ':' + dep.line,
        );
        return div('row-group', b, evidence);
      },
      inbound ? 'noIncoming' : 'noImports',
    ),
  );
}
function inspectImport(from, to, dep) {
  const info = section(
    heading('quote', 'L' + dep.line, 'links'),
    div('subpath', from),
    div('notice', icon('arrow'), node('code', '', dep.kind + ' ' + dep.specifier)),
    div('subpath', to),
    keyRow('type', dep.typeOnly ? '✓' : '—'),
  );
  const names = section(
    heading('bindings', dep.bindings.length, 'code'),
    list(
      dep.bindings,
      (x) =>
        div(
          'row',
          icon('code'),
          span('mono wrap', x.name),
          icon('arrow'),
          span('mono wrap', x.local),
          spacer(),
          x.typeOnly ? tag('type') : null,
        ),
      'none',
    ),
  );
  const open = (p) => {
    $('dialog').close();
    selectFile(p);
  };
  dialog(
    'quote',
    info,
    names,
    section(
      div(
        'actions',
        button('secondary', () => open(from), tr('viewConsumer')),
        button('primary', () => open(to), tr('viewDependency')),
      ),
    ),
  );
}
function dependencyExtras(file) {
  const unresolved = file.imports.filter((i) => !i.target && (!i.typeOnly || layers.types));
  return ['external', 'unresolved'].flatMap((k) => {
    const records = unresolved.filter((i) => (i.resolution === 'external') === (k === 'external'));
    if (!records.length) return [];
    return [
      section(
        heading(k, records.length, k === 'external' ? 'out' : 'warn'),
        list(records, (d) =>
          div(
            'row',
            icon('links'),
            stack(d.specifier || tr(d.resolution), dependencyDescription(d)),
            lineNo(d.line),
          ),
        ),
      ),
    ];
  });
}
function symbolSection(file) {
  return section(
    heading('definitions', file.symbols.length, 'code'),
    list(
      file.symbols,
      (s, index) => {
        const parent = s.parent !== null ? file.symbols[s.parent].name + '.' : '';
        const exported = s.exports.length ? ' · export ' + s.exports.join(', ') : '';
        const row = button(
          'row symbol',
          () => openSymbol(file.path, index),
          icon('code'),
          stack(parent + s.name, s.kind + exported),
          span('line', 'L' + s.line + (s.end > s.line ? '–' + s.end : '')),
          icon('right'),
        );
        row.title = parent + s.name + ' · ' + s.kind + exported;
        return row;
      },
      'noSymbols',
    ),
  );
}
function openSymbol(path, index) {
  clearQuery();
  selectFile(path, index == null ? { tab: 'calls' } : { tab: 'symbols', symbol: index });
}
function focusedSymbol(file) {
  const idx = symbolFocus.index,
    symbol = file.symbols[idx];
  const headingCard = section(
    button(
      'chip',
      () => {
        symbolFocus = null;
        refresh(false);
      },
      icon('back'),
      tr('definitions'),
    ),
    div('symbol-title', icon('code'), node('b', 'mono wrap', symbol.name)),
    div('subpath', symbol.kind + ' · L' + symbol.line + '–' + symbol.end),
    notice('callWarning', true),
  );
  const parts = [headingCard];
  const outgoing = file.calls.filter((c) => c.from === idx).map((call) => ({ call, from: file.path }));
  const incoming = graph.incomingCalls.get(file.path).filter((r) => r.call.to === idx);
  for (const [key, items, inbound] of [
    ['callsOut', outgoing, false],
    ['callsIn', incoming, true],
  ]) {
    parts.push(
      section(
        heading(key, items.length, inbound ? 'in' : 'out'),
        list(
          items,
          ({ from, call }) => {
            const owner = graph.files.get(from),
              dest = graph.files.get(call.target);
            const path = inbound ? from : call.target;
            const other = inbound ? owner.symbols[call.from] : dest.symbols[call.to];
            const targetIndex = inbound ? call.from : call.to;
            const s = other?.name || tr('fileScope');
            const via = call.via == null ? '' : ' · ' + tr('via') + ' L' + owner.imports[call.via].line;
            const b = button(
              'row',
              () => openSymbol(path, targetIndex),
              tile(allPaths.get(path), 'tile small'),
              stack(
                s + ' · ' + shortName(path) + (other ? ':' + other.line : ''),
                shortName(from) + ':' + call.line + via,
              ),
              icon('right'),
            );
            b.title =
              from +
              ':' +
              call.line +
              ' · ' +
              call.name +
              '() → ' +
              call.target +
              ':' +
              dest.symbols[call.to].line;
            return b;
          },
          'noCalls',
        ),
      ),
    );
  }
  return parts;
}
function callDetails(file) {
  const result = [
    section(
      notice('callWarning', true),
      button(
        'secondary',
        () => setLayer('calls', !layers.calls),
        icon('layers'),
        tr('showCalls'),
        layers.calls ? ' ✓' : '',
      ),
    ),
  ];
  const incoming = graph.incomingCalls.get(file.path);
  for (const inbound of [false, true]) {
    const candidates = inbound ? incoming : file.calls.map((call) => ({ call, from: file.path }));
    result.push(
      section(
        heading(inbound ? 'callsTo' : 'callsFrom', candidates.length, inbound ? 'in' : 'out'),
        list(
          candidates,
          ({ from, call }) => {
            const caller = graph.files.get(from),
              callee = graph.files.get(call.target);
            const owner = caller.symbols[call.from]?.name || tr('fileScope');
            const target = callee.symbols[call.to];
            const key = inbound ? from : call.target;
            const row = fileRow(
              key,
              () => openSymbol(key, inbound ? call.from : call.to),
              owner + ' → ' + target.name + '()',
              lineNo(call.line),
            );
            row.title =
              from + ':' + call.line + ' · ' + call.name + '() → ' + call.target + ':' + target.line;
            return row;
          },
          'noCalls',
        ),
      ),
    );
  }
  if (file.status === 'ok') result.push(section(heading('unlinked', file.unlinkedCalls)));
  return result;
}
function fileDetails(file) {
  const p = file.path,
    change = changes.get(p);
  const info = section(
    div(
      'file-heading',
      tile(file, 'tile'),
      node('h2', '', shortName(p)),
      spacer(),
      change ? tag(change, change) : null,
    ),
    div('subpath', p),
    stats(
      ['lines', file.lines ?? '—'],
      ['symbols', file.status === 'ok' ? file.symbols.length : '—'],
      ['importedBy', graph.reverse.get(p).length],
    ),
    div(
      'actions',
      button('primary', () => trace(p), icon('impact'), tr('trace')),
      label(
        button('secondary', () => chooseMode('paths'), icon('paths'), tr('paths')),
        tr('find'),
      ),
    ),
  );
  if (file.status !== 'ok') info.append(notice(file.status, true), fine('noFacts'));
  const counts = {
    imports: file.imports.filter((i) => !i.typeOnly || layers.types).length,
    symbols: file.symbols.length,
    calls: file.calls.length,
  };
  const tabs = div(
    'tabs',
    Object.keys(counts).map((key) => {
      const n = file.status === 'ok' ? counts[key] : '—';
      return active(
        button(
          '',
          () => {
            tab = key;
            symbolFocus = null;
            refresh(false);
          },
          tr(key),
          span('muted', n),
        ),
        tab === key,
      );
    }),
  );
  const panels =
    tab === 'imports'
      ? [
          ...(file.status === 'ok' ? [dependencyList(p)] : []),
          dependencyList(p, true),
          ...dependencyExtras(file),
        ]
      : tab === 'symbols'
        ? symbolFocus
          ? focusedSymbol(file)
          : [file.status === 'ok' ? symbolSection(file) : section(fine('noFacts'))]
        : callDetails(file);
  return [info, tabs, ...panels];
}
function folderMark(dir) {
  const marker = span('folder-mark');
  marker.style.backgroundColor = palette.get(dir);
  return marker;
}
function moduleDetails(dir) {
  const members = graph.modules.get(dir);
  const { connections } = G.moduleGraph(graph, new Set(graph.paths));
  const out = [...connections.values()].filter((e) => e.from === dir);
  const incoming = [...connections.values()].filter((e) => e.to === dir);
  const rows = (edges, inbound) =>
    section(
      heading(inbound ? 'inbound' : 'outbound', edges.length),
      list(
        edges,
        (e) => {
          const target = inbound ? e.from : e.to;
          const first = e.edges[0];
          return button(
            'row',
            () => showModule(target),
            folderMark(target),
            stack(target, shortName(first.from) + ' → ' + shortName(first.to)),
            tag(String(e.edges.length)),
            icon('right'),
          );
        },
        'none',
      ),
    );
  return [
    section(
      div('file-heading', folderMark(dir), node('h2', '', dir)),
      stats(['files', members.length], ['outbound', out.length], ['inbound', incoming.length]),
      button('primary', () => showModule(dir, true), icon('folder'), tr('openModule')),
    ),
    section(
      heading('members', members.length),
      list(members, (p) => fileRow(p, () => selectFile(p))),
    ),
    rows(out, false),
    rows(incoming, true),
  ];
}

function routeView(chain, title = 'route') {
  const panel = section(heading(title, stepCount(chain.length - 1), 'paths'));
  if (chain.length === 1) {
    panel.append(fine('sameFile'));
    return panel;
  }
  const steps = div('route');
  let index = 0;
  function chunk() {
    const end = Math.min(index + 55, chain.length);
    for (; index < end; index++) {
      const p = chain[index];
      const row = fileRow(p, () => selectFile(p), p);
      row.setAttribute('aria-label', tr('openFile') + ' · ' + p);
      steps.append(row);
      if (index + 1 >= chain.length) continue;
      const edge = graph.edges.get(G.key(p, chain[index + 1]));
      const d = edge.evidence.find((dep) => !dep.typeOnly) || edge.evidence[0];
      const text = div(
        'step',
        node('b', '', 'L' + d.line + ' '),
        d.kind,
        ' ',
        d.specifier || '?',
        d.typeOnly ? tag('type') : null,
      );
      if (d.bindings.length) text.append(node('small', '', d.bindings.map((b) => b.local).join(', ')));
      if (edge.evidence.length > 1)
        text.append(node('small', '', '+' + (edge.evidence.length - 1) + ' ' + tr('imports')));
      steps.append(text);
    }
    if (index < chain.length)
      steps.append(
        button(
          'secondary',
          (e) => {
            e.currentTarget.remove();
            chunk();
          },
          tr('more'),
        ),
      );
  }
  chunk();
  panel.append(steps);
  return panel;
}
function pathDetails() {
  const options = node('datalist', '');
  options.id = 'path-list';
  for (const path of graph.paths) {
    const option = node('option', '');
    option.value = path;
    options.append(option);
  }
  const field = (key, value, placeholder) => {
    const input = node('input', '');
    input.setAttribute('list', 'path-list');
    input.name = key;
    input.placeholder = tr(placeholder);
    input.value = value;
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.addEventListener('input', () => {
      if (key === 'from') pathStart = input.value;
      else pathEnd = input.value;
    });
    return node('label', 'field', tr(key), input);
  };
  const form = node(
    'form',
    'section',
    heading('route', null, 'paths'),
    field('from', pathStart, 'selectFrom'),
    field('to', pathEnd, 'selectTo'),
    options,
  );
  const submit = node('button', 'primary', icon('search'), tr('find'));
  submit.type = 'submit';
  const swap = action(
    'swap',
    'swap',
    () => {
      [pathStart, pathEnd] = [pathEnd, pathStart];
      search();
    },
    'secondary',
  );
  const search = () => {
    pathError = !graph.files.has(pathStart) || !graph.files.has(pathEnd);
    if (!pathError) {
      selected = pathStart;
      clearQuery();
      expanded.add(selectedDir());
    }
    refresh(false);
  };
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    search();
  });
  form.append(div('actions', submit, swap));
  const result = pathError
    ? section(notice('pathInvalid', true))
    : !pathStart || !pathEnd
      ? section(fine('pathHint'))
      : route
        ? routeView(route)
        : section(notice('noPath', true));
  return [form, result, section(fine('pathScope'), fine('impactScope'))];
}
function changeControls() {
  const one = !allSources && seeds.length === 1,
    root = seeds[0];
  const selector = node('select', '');
  selector.setAttribute('aria-label', tr('pickSource'));
  for (const p of [...allPaths.keys()].sort(G.order)) {
    const option = node('option', '', p);
    option.value = p;
    option.selected = p === root;
    selector.append(option);
  }
  selector.addEventListener('change', () => trace(selector.value));
  const top = section();
  if (base) {
    const switcher = div(
      'switch',
      active(
        button(
          '',
          () => {
            allSources = true;
            seeds = [...changes.keys()];
            witness = null;
            refresh(false);
          },
          tr('allChanges'),
        ),
        !one,
      ),
      active(
        button('', () => trace(selected || graph.paths[0] || root), tr('selectedFile')),
        one,
      ),
    );
    top.append(switcher);
  }
  if (one) top.append(node('label', 'field', tr('selectedImpact'), selector));
  else top.append(heading('changedRoots', seeds.length, 'branch'));
  const current = currentImpact();
  const counts = current.queue.reduce(
    (a, p) => {
      const d = current.distance.get(p);
      if (d === 1) a[0]++;
      else if (d > 1) a[1]++;
      return a;
    },
    [0, 0],
  );
  top.append(stats(['consumers', counts[0] + counts[1]], ['direct', counts[0]], ['indirect', counts[1]]));
  if (base) {
    const counts = (run) => run.queue.filter((p) => run.distance.get(p) > 0).length;
    top.append(
      div(
        'switch',
        ...[base, head].map((g, i) =>
          active(
            button(
              '',
              () => revision(g),
              tr(i ? 'after' : 'before') + ' · ' + counts(i ? comparison.after : comparison.before),
            ),
            graph === g,
          ),
        ),
      ),
    );
  }
  if (one && !graph.files.has(root)) top.append(notice('absent', true));
  if (!seeds.length && base) top.append(notice('noChanges'));
  return top;
}
function impactDetails() {
  const current = currentImpact();
  const panels = [changeControls()];
  const roots = new Set(seeds);
  if (witness) {
    if (route) panels.push(routeView(route, 'witness'));
    else
      panels.push(
        section(
          notice('baseMissing', true),
          button(
            'secondary',
            () => revision(graph === head ? base : head),
            tr(graph === head ? 'showBefore' : 'showAfter'),
          ),
        ),
      );
  }
  const affected = [...comparison.delta.keys()].filter((p) => !roots.has(p));
  affected.sort(
    (a, b) =>
      (current.distance.get(a) ?? Infinity) - (current.distance.get(b) ?? Infinity) || G.order(a, b),
  );
  const box = section(heading(base ? 'allDependents' : 'consumers', affected.length, 'impact'));
  if (affected.length) box.append(fine('impactHint'));
  box.append(
    list(
      affected,
      (p) => {
        const status = comparison.delta.get(p);
        const d = current.distance.get(p);
        const row = fileRow(
          p,
          () => showConsumer(p),
          p + (d ? ' · ' + stepCount(d) : ''),
          base ? tag(status, status) : null,
        );
        return active(row, p === witness);
      },
      'noneAffected',
    ),
  );
  panels.push(box);
  if (allSources && seeds.length)
    panels.push(
      section(
        heading('changedFiles', seeds.length, 'branch'),
        list(seeds, (p) => fileRow(p, () => trace(p), p, tag(changes.get(p), changes.get(p)))),
      ),
    );
  panels.push(section(fine('impactScope'), base ? null : fine('diffHint')));
  return panels;
}
function showPair(edge, g) {
  if (graph !== g) useGraph(g);
  selected = edge.from;
  deltaPair = edge;
  expanded.add(selectedDir());
  refresh(false);
  reveal();
  drawer('details');
}
function diffDetails() {
  const counts = { added: 0, modified: 0, deleted: 0 };
  for (const status of changes.values()) counts[status]++;
  const summary = section(
    heading('changedFiles', changes.size, 'diff'),
    stats(['added', counts.added], ['modified', counts.modified], ['deleted', counts.deleted]),
    fine('diffNote'),
  );
  if (base.unavailable.length || head.unavailable.length) summary.append(notice('diffUnavailable', true));
  if (data.otherChanges) summary.append(keyRow('changedOutside', data.otherChanges));
  const panels = [summary];
  if (route) panels.push(routeView(route, 'selectedImport'));
  const rows = (title, edges, g) => {
    const s = section(
      heading(title, edges.length, g === head ? 'plus' : 'minus'),
      list(edges, (edge) => {
        const line = edge.evidence[0].line;
        const row = button(
          'row',
          () => showPair(edge, g),
          tile(g.files.get(edge.from), 'tile small'),
          stack(
            shortName(edge.from) + ' → ' + shortName(edge.to),
            tr(g === head ? 'after' : 'before') + ' · L' + line + ' · ' + edge.evidence[0].specifier,
          ),
          edge.typeOnly ? tag('type') : null,
          icon('right'),
        );
        row.title = edge.from + ' → ' + edge.to;
        return active(row, deltaPair === edge);
      }),
    );
    if (edges.length) panels.push(s);
  };
  rows('addedLinks', delta.added, head);
  rows('deletedLinks', delta.deleted, base);
  rows(
    'modifiedLinks',
    delta.modified.map((item) => item[currentRev()]),
    graph,
  );
  if (!delta.added.length && !delta.deleted.length && !delta.modified.length)
    panels.push(section(fine('unchanged')));
  if (changes.size) {
    panels.push(
      section(
        heading('changedFiles', changes.size, 'branch'),
        list([...changes], ([p, status]) => {
          const count = (g) => g.files.get(p)?.lines ?? '—';
          return fileRow(
            p,
            () => selectFile(p),
            allPaths.get(p).module + ' · ' + count(base) + ' → ' + count(head) + ' ' + tr('lines'),
            tag(status, status),
          );
        }),
        button('primary', () => chooseMode('impact'), icon('impact'), tr('trace')),
      ),
    );
  } else panels.push(section(fine('noChanges')));
  return panels;
}
function cycleDetails() {
  if (!graph.cycles.length) return [section(notice('noCycles'), fine('cycleScope'))];
  const activeGroup = graph.cycles[groupIndex];
  const summary = section(
    heading('cycles', graph.cycles.length, 'cycles'),
    fine('cycleScope'),
    list(graph.cycles, (group, i) =>
      active(
        button(
          'row',
          () => {
            groupIndex = i;
            selected = group[0];
            refresh(false);
          },
          icon('cycles'),
          stack(
            tr('cycle') + ' ' + (i + 1) + ' · ' + group.length + ' ' + tr('files'),
            group.slice(0, 3).map(shortName).join(' · '),
          ),
          icon('right'),
        ),
        i === groupIndex,
      ),
    ),
  );
  const members = section(
    heading('members', activeGroup.length),
    list(activeGroup, (p) =>
      active(
        fileRow(
          p,
          () => {
            selected = p;
            refresh(false);
          },
          p,
        ),
        p === selected,
      ),
    ),
  );
  return [summary, ...(route ? [routeView(route)] : []), members];
}

function inspect() {
  const header = $('inspect-head');
  const back = action('back', 'back', () => {
    if (symbolFocus) {
      symbolFocus = null;
      refresh(false);
    } else if (mode !== 'map' || level === 'modules') {
      mode = 'map';
      level = 'files';
      refresh(false);
    } else if (selectionHistory.length) selectFile(selectionHistory.pop(), { remember: false });
  });
  const content = [
    symbolFocus || mode !== 'map' || selectionHistory.length || level === 'modules' ? back : icon('panel'),
    node('h2', '', tr(mode === 'map' ? 'inspect' : mode)),
    spacer(),
    action('focus', 'focus', () => {
      drawer();
      scene.focus(visibleKey(), 1.15);
    }),
    action('closePanel', 'close', () => drawer(), 'icon-button mobile-only inspector-close'),
  ];
  header.replaceChildren(...content);
  let items;
  if (mode === 'paths') items = pathDetails();
  else if (mode === 'impact') items = impactDetails();
  else if (mode === 'diff') items = diffDetails();
  else if (mode === 'cycles') items = cycleDetails();
  else if (!selected || !matches.length)
    items = [section(fine(graph.paths.length ? 'empty' : 'emptyData'))];
  else if (level === 'modules') items = moduleDetails(selectedDir());
  else items = fileDetails(graph.files.get(selected));
  $('details').replaceChildren(...items);
  $('details').scrollTop = 0;
}

function dialog(title, ...items) {
  const box = $('dialog');
  const h = node('h2', '', tr(title));
  h.id = 'dialog-title';
  $('dialog-header').replaceChildren(
    icon(title === 'coverage' ? 'repo' : 'help'),
    h,
    spacer(),
    action('close', 'close', () => box.close()),
  );
  box.setAttribute('aria-labelledby', 'dialog-title');
  $('dialog-content').replaceChildren(...items);
  box.showModal();
  box.scrollTop = 0;
}
function keyRow(key, value) {
  return div('key-row', span('', tr(key)), node('code', '', value));
}
function filterDialog() {
  const queries = ['lang:ts', 'lang:js', 'lang:py', 'is:cycle', 'is:unavailable'];
  if (base) queries.push('is:changed');
  const file = graph.files.get(selected);
  if (file?.module && !file.module.includes(' ')) queries.push('dir:' + file.module);
  if (file?.symbols.length) queries.push('sym:' + file.symbols[0].name);
  dialog(
    'filter',
    section(
      fine('nameFilter'),
      div(
        'chips',
        queries.map((q) =>
          button(
            'chip mono',
            () => {
              $('dialog').close();
              quickFilter(q);
            },
            q,
          ),
        ),
      ),
    ),
    section(heading('example'), node('code', 'accent', 'lang:ts -dir:tests')),
  );
}
function helpDialog() {
  dialog(
    'help',
    section(heading('note'), fine('reading'), fine('readingDelta'), fine('readingCalls')),
    section(
      heading('filter'),
      fine('nameFilter'),
      div(
        'chips',
        ['lang:py', 'sym:name', 'dir:src', '-tests', 'is:changed', 'is:cycle'].map((q) =>
          node('code', 'chip', q),
        ),
      ),
    ),
    section(
      heading('keyboard'),
      keyRow('search', '/'),
      keyRow('zoom', '+ / −'),
      keyRow('fit', 'F'),
      keyRow('close', 'Esc'),
      keyRow('help', '?'),
      fine('dragKeys'),
    ),
    section(fine('metadata'), button('primary', download, icon('download'), tr('save'))),
  );
}
function coverageDialog() {
  const g = graph;
  const current = section(
    div('file-heading', icon('repo'), node('h2', '', data.name)),
    div('subpath', g.snapshot.commit || tr('working')),
    stats(
      ['parsed', g.paths.length - g.unavailable.length],
      ['unavailable', g.unavailable.length],
      ['unresolved', g.missing.length],
    ),
    keyRow('external', g.external.length),
    keyRow(
      'inferred',
      g.snapshot.files.reduce((n, f) => n + f.calls.length, 0),
    ),
    keyRow(
      'unlinked',
      g.snapshot.files.reduce((n, f) => n + (f.unlinkedCalls || 0), 0),
    ),
  );
  if (base) current.append(keyRow('changedOutside', data.otherChanges));
  const open = (p) => {
    $('dialog').close();
    selectFile(p);
  };
  const sections = [current];
  if (g.unavailable.length)
    sections.push(
      section(
        heading('unavailable', g.unavailable.length),
        list(g.unavailable, (p) => fileRow(p, () => open(p), tr(g.files.get(p).status))),
      ),
    );
  if (g.missing.length)
    sections.push(
      section(
        heading('unresolved', g.missing.length),
        list(g.missing, ({ from, dep }) =>
          fileRow(
            from,
            () => open(from),
            (dep.specifier || '?') + ' · ' + tr(dep.resolution),
            lineNo(dep.line),
          ),
        ),
      ),
    );
  if (g.external.length)
    sections.push(
      section(
        heading('external', g.external.length),
        list(g.external, ({ from, dep }) =>
          fileRow(from, () => open(from), dep.specifier, lineNo(dep.line)),
        ),
      ),
    );
  sections.push(
    section(
      heading('skipped'),
      ...Object.entries(g.snapshot.omitted).map(([k, n]) => keyRow(k, n)),
      fine('scopeNote'),
    ),
    section(fine('metadata'), button('primary', download, icon('download'), tr('save'))),
  );
  dialog('coverage', ...sections);
}
function download() {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data) + '\n'], { type: 'application/json' }));
  const a = node('a', '');
  a.href = url;
  a.download = 'codebase-atlas.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
function refresh(reset = false) {
  compute();
  header();
  tree();
  const model = sceneModel();
  scene.update(model, reset);
  mapControls(model);
  inspect();
}

$('filter').addEventListener('input', (e) => {
  clearTimeout(searchTimeout);
  const value = e.target.value;
  searchTimeout = setTimeout(() => applyQuery(value), 80);
});
$('filter').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  clearTimeout(searchTimeout);
  applyQuery(e.target.value);
  if (matches.length) selectFile(matches[0], { focus: true });
});
$('scrim').onclick = () => drawer();
$('dialog').addEventListener('click', (e) => {
  if (e.target === $('dialog')) {
    const r = e.target.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      e.target.close();
  }
});
document.addEventListener('pointerdown', (e) => {
  if (isMenu && !$('layer-menu').contains(e.target) && !$('layers').contains(e.target)) {
    isMenu = false;
    $('layer-menu').hidden = true;
    $('layers').setAttribute('aria-expanded', 'false');
    $('layers').classList.toggle('active', layers.calls || !layers.types);
  }
});
document.addEventListener('keydown', (e) => {
  if ($('dialog').open || e.altKey || e.ctrlKey || e.metaKey) return;
  const input = ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName);
  if (e.key === 'Escape') {
    if (isMenu) {
      isMenu = false;
      mapControls(scene.model);
    } else if (e.target === $('filter') && query) {
      e.preventDefault();
      applyQuery('');
    } else if (!$('scrim').hidden) drawer();
    else if (mode !== 'map') chooseMode('map');
    else if (query) applyQuery('');
    return;
  }
  if (input) return;
  switch (e.key.toLowerCase()) {
    case '/':
      drawer('tree');
      $('filter').focus();
      break;
    case '?':
      helpDialog();
      break;
    case 'f':
      scene.fit(true);
      break;
    case '+':
    case '=':
      scene.zoom(1.22);
      break;
    case '-':
      scene.zoom(1 / 1.22);
      break;
    default:
      return;
  }
  e.preventDefault();
});
for (const width of [720, 960])
  window.matchMedia('(max-width:' + width + 'px)').addEventListener('change', () => drawer());
scene = new AtlasScene($('scene'), {
  select: pick,
  hover: tooltip,
  zoom: (n) => {
    if ($('zoom-value')) $('zoom-value').textContent = n + '%';
  },
});
useGraph(head, true);
refresh(true);
