(function (V) {
  'use strict';
  const $ = (selector) => document.querySelector(selector);
  const all = (selector) => [...document.querySelectorAll(selector)];
  const { icon, xml, samples, briefs, round, t, localize } = V;
  const clone = (state) => JSON.parse(JSON.stringify(state));
  const labels = { kicker: 'Header', edition: 'Edition', title: 'Title', summary: 'Summary' };
  const families = { sans: 'Sans serif', serif: 'Serif', mono: 'Monospace', humanist: 'Humanist' };
  const swatches = { paper: 'Paper', ink: 'Ink', accent: 'Accent', secondary: 'Detail' };
  const mobile = matchMedia('(max-width:960px)');
  let state = {
    index: 0,
    dna: clone(samples[0].dna),
    content: clone(briefs.exhibition),
    brief: 'exhibition',
    format: 'landscape',
    baseline: clone(samples[0].dna),
    source: 'Curated',
  };
  let view = 'design',
    tab = 'adjust',
    model,
    error = '',
    showGrid = false,
    multiplier = 1;
  let uploads = [],
    activeRef = 0,
    data = null,
    generation = 0;
  const references = new Map();
  const past = [],
    future = [];
  let lastEdit = '',
    editTimer,
    toastTimer,
    importing = false,
    draftJSON = null;

  function toast(message, duration = 3000) {
    const box = $('#toast');
    box.textContent = t(message);
    box.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      box.hidden = true;
    }, duration);
  }
  function selected(selector, value, key) {
    for (const b of all(selector)) b.setAttribute('aria-pressed', String(b.dataset[key] === String(value)));
  }
  function historyButtons() {
    $('#undo').disabled = !past.length;
    $('#redo').disabled = !future.length;
  }
  function remember(key = '') {
    if (!key || key !== lastEdit) {
      past.push(clone(state));
      if (past.length > 50) past.shift();
    }
    clearTimeout(editTimer);
    lastEdit = key;
    editTimer = setTimeout(() => {
      lastEdit = '';
    }, 650);
    future.length = 0;
    historyButtons();
  }
  function clearHistory() {
    lastEdit = '';
    past.length = future.length = 0;
    historyButtons();
  }
  function travel(from, to) {
    if (!from.length) return;
    to.push(clone(state));
    state = from.pop();
    lastEdit = '';
    historyButtons();
    refresh();
    updateReference();
  }
  function controls() {
    const section = (label, extra, content) =>
      '<section class="controls"><div class="section-head"><h3>' +
      label +
      '</h3>' +
      extra +
      '</div>' +
      content +
      '</section>';
    const range = (key, name, step, display) => {
      const [lo, hi] = V.bounds[key];
      return (
        '<label class="slider"><span>' +
        name +
        '</span><output></output><input aria-label="' +
        name +
        '" type="range" data-bind="' +
        key +
        '" min="' +
        lo +
        '" max="' +
        hi +
        '" step="' +
        step +
        '" data-show="' +
        display +
        '"></label>'
      );
    };
    const select = (key, name, options) =>
      '<label class="selectbox"><select data-bind="' +
      key +
      '" aria-label="' +
      name +
      '">' +
      Object.entries(options)
        .map(([id, name]) => '<option value="' + id + '">' + name + '</option>')
        .join('') +
      '</select>' +
      icon('down') +
      '</label>';
    const buttons = (key, options, itemIcon) =>
      Object.entries(options)
        .map(
          ([id, name]) =>
            '<button data-control="' +
            key +
            '" data-choice="' +
            id +
            '" title="' +
            name +
            '" aria-label="' +
            name +
            '">' +
            icon(itemIcon + id) +
            '</button>'
        )
        .join('');
    $('#adjust').innerHTML =
      section(
        'Color palette',
        '<span id="grade" class="grade"></span>',
        '<div class="swatches">' +
          Object.entries(swatches)
            .map(
              ([id, label]) =>
                '<label><input type="color" aria-label="' +
                label +
                ' color" data-bind="palette.' +
                id +
                '">' +
                label +
                '</label>'
            )
            .join('') +
          '</div>'
      ) +
      section(
        'Layout',
        '<span id="structure" class="subvalue"></span>',
        '<div class="layout-picker">' +
          buttons('layout.structure', V.structures, 'layout-') +
          '</div>' +
          range('layout.margin', 'Outer margin', 0.1, 'percent') +
          range('layout.gap', 'Gap', 0.1, 'percent') +
          '<div class="inline-row"><span class="mini-label">Alignment</span><div class="group">' +
          buttons('layout.align', { left: 'Align left', center: 'Align center', right: 'Align right' }, '') +
          '</div></div>'
      ) +
      section(
        'Typography',
        '',
        '<div class="select-pair">' +
          select('type.family', 'Typeface', families) +
          select('type.weight', 'Weight', { 400: 'Regular', 700: 'Bold' }) +
          '</div>' +
          range('type.scale', 'Title scale', 0.01, 'scale') +
          range('type.leading', 'Line height', 0.01, 'ratio')
      ) +
      section(
        'Artwork',
        '',
        select('art.motif', 'Geometric motif', V.motifs) +
          range('art.density', 'Density', 1, 'count') +
          range('art.scale', 'Scale', 0.01, 'scale') +
          range('art.rotation', 'Rotation', 1, 'degree')
      );
    for (const input of all('[data-bind]')) {
      input.addEventListener('input', () => {
        const [group, key] = input.dataset.bind.split('.');
        remember(input.dataset.bind);
        state.dna[group][key] = typeof state.dna[group][key] === 'number' ? Number(input.value) : input.value;
        syncControls();
        showEdits();
      });
    }
    for (const button of all('[data-control]')) {
      button.addEventListener('click', () => {
        const [group, key] = button.dataset.control.split('.');
        if (state.dna[group][key] === button.dataset.choice) return;
        remember();
        state.dna[group][key] = button.dataset.choice;
        syncControls();
        showEdits();
      });
    }
  }
  function syncControls() {
    const dna = state.dna;
    for (const el of all('[data-bind]')) {
      const [group, key] = el.dataset.bind.split('.');
      const value = dna[group][key];
      if (el.type === 'color') {
        el.title = value;
        if (el.value.toUpperCase() !== value) el.value = value;
      } else el.value = value;
      if (el.type === 'range') {
        const text = {
          percent: value + '%',
          scale: round(value * 100) + '%',
          ratio: value.toFixed(2),
          count: value,
          degree: value + '°',
        }[el.dataset.show];
        el.previousElementSibling.textContent = text;
        el.setAttribute('aria-valuetext', text);
        el.style.setProperty('--fill', (100 * (value - el.min)) / (el.max - el.min) + '%');
      }
    }
    for (const b of all('[data-control]')) {
      const [group, key] = b.dataset.control.split('.');
      b.setAttribute('aria-pressed', String(dna[group][key] === b.dataset.choice));
    }
    $('#structure').textContent = V.structures[dna.layout.structure];
    localize($('#structure'));
    const { ink, paper } = dna.palette;
    const effective = V.readable(ink, paper),
      grade = $('#grade');
    grade.classList.toggle('corrected', ink !== effective);
    grade.innerHTML = icon('check') + V.contrast(effective, paper).toFixed(1) + ':1';
    grade.title =
      'Text to paper. ' +
      (ink === effective ? 'Passes 4.5:1.' : 'Text adjusted from ' + ink + ' to ' + effective + '.');
  }

  function buildLibrary() {
    $('#count').textContent = samples.length;
    $('#presets').innerHTML = samples
      .map((s, i) => {
        const content = { ...briefs.exhibition, title: s.title, summary: 'Studies in color, form and rhythm.' };
        const preview = V.toSVG(V.compose(s.dna, content));
        return (
          '<button class="preset" aria-label="' +
          s.name +
          '" data-index="' +
          i +
          '"><span class="thumbnail" aria-hidden="true">' +
          '<img alt="" src="data:image/svg+xml;charset=utf-8,' +
          encodeURIComponent(preview) +
          '"></span><span>' +
          s.name +
          '</span><span class="badge">' +
          icon('check') +
          '</span></button>'
        );
      })
      .join('');
    all('.preset').forEach((b) =>
      b.addEventListener('click', () => {
        remember();
        state.index = Number(b.dataset.index);
        setStyle(samples[state.index].dna, 'Curated');
        updateReference();
        showEdits();
      })
    );
  }
  function setStyle(dna, source) {
    state.dna = V.validateDNA(dna);
    state.baseline = clone(state.dna);
    state.source = source;
    syncControls();
    selected('.preset', state.index, 'index');
    renderImports();
  }
  function showEdits() {
    if (view === 'reference') {
      view = 'design';
      multiplier = 1;
    }
    render();
  }
  function renderImports() {
    $('#imports').hidden = !uploads.length;
    if (!uploads.length) {
      $('#imports').replaceChildren();
      return;
    }
    $('#imports').innerHTML =
      '<div class="section-head"><span>Local set · ' +
      uploads.length +
      '</span>' +
      '<button class="ghost compact" id="clear-imports" aria-label="Remove imported references" title="Remove imported references">' +
      icon('close') +
      '</button></div><div class="ref-list">' +
      uploads
        .map(
          ({ preview }, i) =>
            '<button aria-label="Inspect reference ' +
            (i + 1) +
            '" data-ref="' +
            i +
            '"><img src="' +
            preview +
            '" alt=""></button>'
        )
        .join('') +
      '</div><button class="outline" id="use-mix">' +
      (uploads.length > 1 ? 'Apply combined DNA' : 'Apply imported DNA') +
      '</button>';
    localize($('#imports'));
    selected('[data-ref]', state.index === -1 ? activeRef : -1, 'ref');
    all('[data-ref]').forEach(
      (b) =>
        (b.onclick = () => {
          activeRef = Number(b.dataset.ref);
          if (state.index !== -1) {
            remember();
            state.index = -1;
          }
          selected('.preset', -1, 'index');
          selected('[data-ref]', activeRef, 'ref');
          updateReference();
          switchTab('evidence');
          setView('reference');
        })
    );
    $('#use-mix').onclick = () => {
      remember();
      state.index = -1;
      setStyle(V.combine(uploads.map((x) => x.report)).dna, 'Imported');
      updateReference();
      showEdits();
    };
    $('#clear-imports').onclick = () => {
      uploads = [];
      activeRef = 0;
      clearHistory();
      if (state.index < 0) {
        state.index = 0;
        setStyle(samples[0].dna, 'Curated');
      }
      renderImports();
      updateReference();
      render();
      toast('Local references removed.');
    };
  }
  async function updateReference() {
    const serial = ++generation;
    const index = state.index;
    data = null;
    $('#source').replaceChildren();
    $('#evidence').replaceChildren();
    if (tab === 'evidence') renderEvidence();
    try {
      if (index >= 0 && !references.has(index)) references.set(index, V.readSVG(V.referenceSVG(index)));
      const item = index >= 0 ? await references.get(index) : uploads[activeRef];
      if (generation !== serial) return;
      data = item;
      renderSource();
      layoutCanvas();
      if (tab === 'evidence') renderEvidence();
    } catch (err) {
      references.delete(index);
      if (generation === serial) {
        $('#evidence').textContent = 'Could not measure the reference.';
        toast(err.message, 5000);
      }
    }
  }
  async function importFiles(files) {
    if (!files.length || importing) return;
    importing = true;
    const btn = $('#dropzone'),
      text = btn.querySelector('span');
    text.textContent = t('Measuring…');
    btn.disabled = true;
    try {
      const next = await V.readReferences(files);
      if (!next.length) throw Error('No usable references.');
      const combo = V.combine(next.map((x) => x.report));
      uploads = next;
      activeRef = 0;
      clearHistory();
      state.index = -1;
      setStyle(combo.dna, 'Imported');
      await updateReference();
      switchTab('evidence');
      setView('design');
      toast('Measured ' + next.length + (next.length === 1 ? ' reference.' : ' references. Combined DNA applied.'));
    } catch (err) {
      toast(err.message || 'Could not read that file.', 6000);
    } finally {
      importing = false;
      btn.disabled = false;
      text.textContent = t('Add references');
      $('#input-files').value = '';
    }
  }

  // Draw guides in a separate layer so exports never capture the inspection UI.
  function guides(isSource) {
    if (!showGrid || (isSource && !data) || (!isSource && !model)) return '';
    const { width: w, height: h } = isSource ? data.report.measured : model;
    const shapes = [];
    const rect = (x, y, width, height) =>
      shapes.push(
        '<rect x="' +
          x +
          '" y="' +
          y +
          '" width="' +
          Math.max(0, width) +
          '" height="' +
          Math.max(0, height) +
          '" vector-effect="non-scaling-stroke"/>'
      );
    if (isSource) {
      const { margins: m, blocks, balance } = data.report.measured;
      rect(
        (w * m.left) / 100,
        (h * m.top) / 100,
        (w * (100 - m.left - m.right)) / 100,
        (h * (100 - m.top - m.bottom)) / 100
      );
      for (const b of blocks.regions)
        rect((w * b.x) / 100, (h * b.y) / 100, (w * b.width) / 100, (h * b.height) / 100);
      if (balance)
        shapes.push(
          '<circle fill="#2868ff" cx="' +
            (w * balance.x) / 100 +
            '" cy="' +
            (h * balance.y) / 100 +
            '" r="' +
            Math.min(w, h) / 80 +
            '"/>'
        );
    } else {
      const m = model.report.margin;
      rect(m, m, w - 2 * m, h - 2 * m);
      for (const a of [...model.zones, ...model.artwork]) rect(a.x, a.y, a.width, a.height);
    }
    return (
      '<svg class="overlay" aria-hidden="true" viewBox="0 0 ' +
      w +
      ' ' +
      h +
      '" stroke="#2265ed" fill="#337aff" fill-opacity=".055" stroke-width="1" stroke-dasharray="4 3">' +
      shapes.join('') +
      '</svg>'
    );
  }
  function renderSource() {
    if (!data) return;
    const img = new Image();
    img.src = data.preview;
    img.alt = state.index < 0 ? 'Local reference ' + (activeRef + 1) : samples[state.index].name + ' reference plate';
    $('#source').replaceChildren(img);
    $('#source').insertAdjacentHTML('beforeend', guides(true));
  }
  function layoutCanvas() {
    const area = $('#viewport'),
      sheets = $('#sheets');
    const compare = view === 'compare',
      original = view === 'reference';
    const source = data?.report.measured || { width: 1200, height: 750 };
    const output = model || { width: 1200, height: 750 };
    $('#source-sheet').hidden = view === 'design';
    $('#output-sheet').hidden = original;
    const stack = compare && area.clientWidth / Math.max(1, area.clientHeight) < 1.6 && output.width >= output.height;
    sheets.classList.toggle('stacked', stack);
    sheets.classList.toggle('comparing', compare);
    const css = getComputedStyle(sheets);
    const spaceX = area.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
    const spaceY = area.clientHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom);
    const width = Math.max(1, compare && !stack ? (spaceX - 18) / 2 : spaceX);
    const height = Math.max(1, (stack ? (spaceY - 18) / 2 : spaceY) - (compare ? 26 : 0));
    const size = (box, el) => {
      const fit = Math.min(width / box.width, height / box.height) * multiplier;
      el.style.width = round(box.width * fit) + 'px';
      el.style.height = round(box.height * fit) + 'px';
      return fit;
    };
    const a = size(source, $('#source')),
      b = size(output, $('#output'));
    $('#dimensions').textContent =
      (original ? source.width + ' × ' + source.height : output.width + ' × ' + output.height) + ' px';
    $('#fit').textContent = multiplier === 1 ? t('Fit') : Math.round(100 * (original ? a : b)) + '%';
    $('#minus').disabled = multiplier <= 0.5;
    $('#plus').disabled = multiplier >= 4;
    if (multiplier === 1) {
      area.scrollLeft = 0;
      area.scrollTop = 0;
    }
  }
  function zoom(value) {
    multiplier = V.clamp(round(value, 2), 0.5, 4);
    layoutCanvas();
    const area = $('#viewport');
    area.scrollLeft = (area.scrollWidth - area.clientWidth) / 2;
    area.scrollTop = (area.scrollHeight - area.clientHeight) / 2;
  }
  function setView(next) {
    view = next;
    multiplier = 1;
    render();
    renderSource();
  }
  function render() {
    selected('[data-view]', view, 'view');
    error = '';
    try {
      model = V.compose(state.dna, state.content, state.format);
      if (!model.report.ok) throw Error('Layout checks failed. Adjust your content or style.');
      $('#output').innerHTML = V.toSVG(model) + guides(false);
      $('#png-size').textContent = model.width * 2 + ' × ' + model.height * 2 + ' px';
    } catch (err) {
      model = null;
      error = err.message;
      $('#output').replaceChildren();
    }
    const issues = [error];
    if (model?.report.inkAdjusted) issues.push('Text adjusted to ' + model.report.ink + ' for contrast.');
    if (model?.report.reflowed) issues.push('Reflowed to keep all text.');
    $('#issue').textContent = issues.filter(Boolean).map(t).join(' ');
    $('#issue').hidden = !$('#issue').textContent;
    $('#export').disabled = !!error;
    layoutCanvas();
    if (tab === 'code') renderCode();
  }
  function refresh() {
    syncControls();
    selected('.preset', state.index, 'index');
    $('#title').value = state.content.title;
    $('#summary').value = state.content.summary;
    $('#brief').value = state.brief;
    $('#format').value = state.format;
    renderImports();
    render();
  }

  function renderEvidence() {
    const el = $('#evidence');
    if (!data) {
      el.innerHTML = '<p>Measuring reference…</p>';
      return;
    }
    const { measured: m, inferred: t, dna: suggestion, notes } = data.report;
    const type = m.typography,
      head = type.levels[0];
    const section = (label, body, kind = 'Measured') =>
      '<section class="controls"><div class="section-head"><h3>' +
      label +
      '</h3><span class="tag ' +
      (kind === 'Inferred' ? 'inferred' : '') +
      '">' +
      kind +
      '</span></div>' +
      body +
      '</section>';
    const stats = (items) =>
      '<div class="metrics">' +
      items
        .map(([key, value]) => '<div class="metric"><span>' + xml(key) + '</span><b>' + xml(value) + '</b></div>')
        .join('') +
      '</div>';
    const color = (c) => '<span class="color-reading"><i style="background:' + c + '"></i>' + c + '</span>';
    const paragraphs = (items) => items.map((note) => '<p class="caution">' + xml(note) + '</p>').join('');
    const source = state.index >= 0 ? samples[state.index].name + ' plate' : 'Local reference ' + (activeRef + 1);
    let group = '';
    if (state.index < 0 && uploads.length > 1) {
      const mix = V.combine(uploads.map((x) => x.report));
      group =
        '<p>Combined recipe uses the palette of reference ' +
        (mix.paletteIndex + 1) +
        '. ' +
        mix.agreement +
        ' of ' +
        mix.count +
        ' suggest ' +
        V.structures[mix.dna.layout.structure] +
        '. Median whitespace is ' +
        mix.whitespace +
        '%.</p>';
    }
    const patterns = m.blocks.periods.map(
      (p) => 'Recurring edges at ' + p.pitch + '% pitch, ' + round(p.similarity * 100) + '% similarity.'
    );
    const captions = m.blocks.repeats.map(
      (r) =>
        r.count +
        ' similar boxes, ' +
        r.width +
        '% × ' +
        r.height +
        '%, median ' +
        r.axis +
        ' pitch ' +
        r.pitch +
        '%.'
    );
    const relationships = (m.blocks.anchors || []).map(
      (a) => a.count + ' leading edges near ' + a.axis + ' = ' + a.at + '%.'
    );
    const gaps = m.columnGaps.map((g) => g.width + '% clear at x = ' + g.start + '%.');
    const { left, right, top, bottom } = m.margins;
    const hierarchy = m.blocks.hierarchy.map((r, i) => [
      'Region ' + (i + 1) + ' · ' + r.share + '%',
      'x ' + r.x + '%  y ' + r.y + '%',
    ]);
    const step = head?.baselineStep ? [['Display baseline step', head.baselineStep + ' px']] : [];
    el.innerHTML =
      '<section class="controls"><div class="source-stock"><img alt="" src="' +
      data.preview +
      '"><div><strong>' +
      source +
      '</strong><small>' +
      xml(m.kind) +
      ' · ' +
      m.width +
      ' × ' +
      m.height +
      '</small></div></div>' +
      group +
      '<p>The values below describe this reference. The active style can be edited independently.</p>' +
      paragraphs(notes) +
      '</section>' +
      section(
        'Style suggestion',
        stats([
          ['Structure', V.structures[t.structure]],
          ['Columns', t.columns],
          ['Alignment', t.alignment],
          ['Title family', families[suggestion.type.family]],
          ['Motif', V.motifs[suggestion.art.motif]],
        ]) +
          '<p>' +
          xml(t.reason) +
          '. Geometry is newly generated.</p>' +
          paragraphs(t.caution) +
          '<button class="primary" id="use-suggestion">Apply this suggestion</button>',
        'Inferred'
      ) +
      section(
        'Space & balance',
        stats([
          ['Whitespace', m.whitespace + '%'],
          ['Left / right', left + '% / ' + right + '%'],
          ['Top / bottom', top + '% / ' + bottom + '%'],
          ['Center of mass', m.balance ? m.balance.x + '%, ' + m.balance.y + '%' : 'Unknown'],
          ['Regions', m.blocks.count],
          ['Edge density', m.edgeDensity + '%'],
        ]) +
          '<p>Measured on ' +
          m.sample.join(' × ') +
          ' pixels. Whitespace is the share within 30 RGB units of ' +
          m.mask.color +
          ', the estimated background.</p><button id="fit-coverage" class="outline">Match whitespace</button><p id="fit-result" role="status">Try several artwork scales with your current words and style.</p><details><summary>Spacing & repeated patterns</summary>' +
          '<p>' +
          xml(
            [...patterns, ...captions, ...relationships, ...gaps].join(' ') ||
              'No repeated anchors or central gutters above threshold.'
          ) +
          '</p></details><button class="outline" id="view-guides">' +
          icon('grid') +
          'Inspect reference guides</button>'
      ) +
      (m.balance
        ? section(
            'Visual weight',
            stats(hierarchy) +
              '<p>Largest shares of contrast weight, with top-left positions. This estimates visual balance. It does not measure attention.</p>' +
              '<div class="quadrants">' +
              m.balance.quadrants
                .map((q) => '<span style="background:rgba(250,80,28,' + (q / 200 + 0.04) + ')">' + q + '%</span>')
                .join('') +
              '</div><small>Weight in each quadrant</small>'
          )
        : '') +
      section(
        'Type hierarchy',
        head
          ? stats([
              ['Text runs', type.runs],
              ...step,
              ['Largest / smallest', type.ratio ? type.ratio + '×' : 'One size'],
            ]) +
              '<div class="metrics">' +
              type.levels
                .map(
                  (l) =>
                    '<div class="metric"><span>' +
                    l.px +
                    ' px · ' +
                    (l.weight || '–') +
                    '</span><b>' +
                    xml(l.family || 'Unspecified') +
                    '</b></div>'
                )
                .join('') +
              '</div><p>Declared sizes and font stacks. Local substitutions can change rendering.</p>'
          : type.declaredFamilies.length
            ? '<p>Declared families: ' + xml(type.declaredFamilies.join(' · ')) + '. No usable sizes.</p>'
            : '<p>No declared text sizes or family data available. Font recognition is off. The output uses a suggested typeface.</p>',
        head || type.declaredFamilies.length ? 'Declared' : 'Unknown'
      ) +
      section(
        'Sampled colors',
        '<div class="scale-line">' +
          m.colors.map((c) => '<i style="background:' + c.hex + ';flex:' + c.coverage + '"></i>').join('') +
          '</div><div class="metrics">' +
          m.colors
            .slice(0, 6)
            .map((c) => '<div class="metric">' + color(c.hex) + '<b>' + c.coverage + '%</b></div>')
            .join('') +
          '</div>'
      ) +
      section(
        'Color roles',
        Object.entries(suggestion.palette)
          .map(
            ([k, value]) =>
              '<div class="metric">' +
              color(value) +
              '<b>' +
              swatches[k] +
              '</b></div><small>' +
              xml(t.roleSource[k]) +
              '</small>'
          )
          .join('') +
          '<p>Estimated ink to paper contrast is ' +
          t.contrast +
          ':1 before export corrections.</p>',
        'Inferred'
      ) +
      '<button id="save-report" class="outline">' +
      icon('download') +
      'Save analysis JSON</button>';
    localize(el);
    $('#use-suggestion').onclick = () => {
      remember();
      state.dna = clone(suggestion);
      state.source = 'Inferred';
      syncControls();
      showEdits();
      switchTab('adjust');
      toast('Suggestion applied. Reset restores the original style.');
    };
    $('#fit-coverage').onclick = async (e) => {
      const button = e.currentTarget,
        live = $('#fit-result');
      const original = clone(state),
        token = generation;
      button.disabled = true;
      live.textContent = 'Comparing local renders…';
      try {
        const result = await V.fitCoverage(original.dna, original.content, original.format, m.whitespace);
        if (token !== generation || !live.isConnected || JSON.stringify(state) !== JSON.stringify(original)) {
          live.textContent = 'The style changed. Run the comparison again.';
          return;
        }
        if (result.before.scale !== result.best.scale) {
          remember();
          state.dna = result.dna;
          syncControls();
          showEdits();
        }
        live.textContent =
          'Target ' +
          result.target +
          '%. Preview ' +
          result.before.whitespace +
          '% → ' +
          result.best.whitespace +
          '% at ' +
          round(result.best.scale * 100) +
          '% artwork scale.';
        localize(live);
      } catch (err) {
        live.textContent = err.message;
      } finally {
        button.disabled = false;
      }
    };
    $('#view-guides').onclick = () => {
      showGrid = true;
      $('#grid').setAttribute('aria-pressed', 'true');
      setView('reference');
    };
    $('#save-report').onclick = () =>
      saveBlob(new Blob([JSON.stringify(data.report, null, 2)], { type: 'application/json' }), 'analysis.json');
  }

  function codeStatus(message, invalid = false) {
    $('#code-status').textContent = t(message);
    $('#code-status').classList.toggle('error', invalid);
  }
  function renderCode() {
    const lang = $('#language').value;
    const edit = lang === 'json';
    const editor = $('#editor');
    editor.readOnly = !edit;
    $('.edit-actions').hidden = !edit;
    $('#discard').hidden = !edit || draftJSON === null;
    editor.value = edit
      ? (draftJSON ?? JSON.stringify(state.dna, null, 2))
      : !model
        ? ''
        : lang === 'jsx'
          ? V.toJSX(model)
          : V.toSVG(model);
    codeStatus(
      edit
        ? draftJSON === null
          ? 'Edit the recipe and apply it to your content.'
          : 'Unapplied JSON. Apply these edits or discard them to see the current style.'
        : !model
          ? error
          : 'Generated from the current composition. Copy or download via Export.',
      !model && !edit
    );
    $('#copy').disabled = !editor.value;
  }
  async function copyCode() {
    const editor = $('#editor');
    try {
      await navigator.clipboard.writeText(editor.value);
      toast('Copied to clipboard.');
    } catch {
      editor.focus();
      editor.select();
      try {
        if (document.execCommand('copy')) {
          toast('Copied to clipboard.');
          return;
        }
      } catch {
        /* Leave the source selected for manual copy. */
      }
      codeStatus('Source selected. Use your system copy command.');
    }
  }
  function applyCode() {
    let dna;
    try {
      const text = $('#editor').value;
      if (text.length > 16384) throw Error('The recipe exceeds 16 KB.');
      dna = V.validateDNA(JSON.parse(text));
    } catch (e) {
      codeStatus(e.message, true);
      return;
    }
    draftJSON = null;
    remember();
    state.dna = dna;
    state.source = 'Edited';
    syncControls();
    showEdits();
    codeStatus('Applied. Future exports use this recipe.');
    toast('DNA applied.');
  }
  function maximizeCode(force) {
    const expanded = $('#code').classList.toggle('maximized', force);
    $('#big-code').innerHTML = icon(expanded ? 'shrink' : 'expand');
    $('#big-code').setAttribute('aria-label', expanded ? 'Collapse code' : 'Expand code');
    $('#big-code').title = expanded ? 'Collapse code' : 'Expand code';
  }
  function switchTab(next) {
    const same = next === tab;
    tab = next;
    if (next !== 'code') maximizeCode(false);
    selected('[data-tab]', next, 'tab');
    for (const pane of all('.tabpage')) pane.hidden = pane.id !== next;
    if (!same) $('#inspector').scrollTop = 0;
    if (next === 'evidence') renderEvidence();
    if (next === 'code' && !same) renderCode();
    if (mobile.matches) mobilePanel(next);
  }
  function mobilePanel(next) {
    if (next === 'content') {
      editContent();
      return;
    }
    if (document.body.classList.contains('focus-mode')) focusMode(false);
    if (next === 'canvas') delete document.body.dataset.mobile;
    else document.body.dataset.mobile = next === 'library' ? next : 'inspector';
    selected('[data-panel]', next, 'panel');
    multiplier = 1;
    layoutCanvas();
  }
  function focusMode(force) {
    const focused = document.body.classList.toggle('focus-mode', force);
    $('#focus').setAttribute('aria-pressed', String(focused));
    $('#focus').innerHTML = icon(focused ? 'shrink' : 'expand');
    if (focused && mobile.matches) {
      delete document.body.dataset.mobile;
      selected('[data-panel]', 'canvas', 'panel');
    }
    multiplier = 1;
    layoutCanvas();
  }
  function editContent() {
    const fields = Object.entries(V.fields(state.content));
    $('#all-fields').innerHTML = fields
      .map(([key, value]) => {
        const type = key.split('.').at(-1),
          multiline = type === 'title' || type === 'summary';
        const label = labels[type] || 'Fact ' + (Number(key.split('.')[1]) + 1) + ' · ' + type;
        const attrs = ' name="' + key + '" maxlength="' + V.limits[type] + '"';
        return (
          '<label' +
          (multiline ? ' class="wide"' : '') +
          '>' +
          label +
          (multiline
            ? '<textarea rows="2"' + attrs + '>' + xml(value) + '</textarea>'
            : '<input type="text"' + attrs + ' value="' + xml(value) + '">') +
          '</label>'
        );
      })
      .join('');
    localize($('#all-fields'));
    $('#content-error').textContent = '';
    $('#content-dialog').showModal();
  }
  function submitContent(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const next = {};
    Object.keys(labels).forEach((k) => {
      next[k] = form.get(k);
    });
    next.facts = [0, 1, 2].map((i) => ({
      label: form.get('facts.' + i + '.label'),
      value: form.get('facts.' + i + '.value'),
    }));
    try {
      V.validateContent(next);
    } catch (err) {
      $('#content-error').textContent = t(err.message);
      return;
    }
    remember();
    state.content = next;
    state.brief = 'custom';
    $('#content-dialog').close();
    if (mobile.matches) mobilePanel('canvas');
    if (view === 'reference') view = 'design';
    refresh();
  }
  function saveBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  function menu(open) {
    $('#exports').hidden = !open;
    $('#export').setAttribute('aria-expanded', String(open));
  }
  async function download(ext) {
    menu(false);
    if (!model || !model.report.ok) {
      toast('Review the current layout before exporting.');
      return;
    }
    const frozen = model;
    let blob;
    try {
      if (ext === 'png') blob = await V.rasterExport(frozen, 2);
      else if (ext === 'pptx') blob = await V.toPPTX(frozen);
      else {
        const [type, source] = {
          svg: ['image/svg+xml', () => V.toSVG(frozen)],
          jsx: ['text/plain', () => V.toJSX(frozen)],
          html: ['text/html', () => V.toHTML(frozen)],
          json: ['application/json', () => JSON.stringify(frozen.dna, null, 2)],
        }[ext];
        blob = new Blob([source()], { type: type + ';charset=utf-8' });
      }
      saveBlob(blob, 'visual-dna.' + ext);
      toast(ext.toUpperCase() + ' export prepared.');
    } catch (err) {
      toast(err.message, 5000);
    }
  }
  function events() {
    $('#toggle-ui').onclick = () => {
      V.setLanguage(true);
      syncControls();
      layoutCanvas();
      if (tab === 'evidence') renderEvidence();
      if (tab === 'code' && $('#language').value !== 'json') renderCode();
    };
    $('#help').onclick = $('#file-help').onclick = () => $('#guide').showModal();
    all('[data-close]').forEach((b) => (b.onclick = () => b.closest('dialog').close()));
    all('dialog').forEach(
      (d) =>
        (d.onclick = (e) => {
          const r = d.getBoundingClientRect();
          if (
            e.target === d &&
            (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
          )
            d.close();
        })
    );
    $('#undo').onclick = () => travel(past, future);
    $('#redo').onclick = () => travel(future, past);
    $('#reset').onclick = () => {
      remember();
      state.dna = clone(state.baseline);
      syncControls();
      showEdits();
      toast('Style reset. Content preserved.');
    };
    all('[data-view]').forEach((b) => (b.onclick = () => setView(b.dataset.view)));
    all('[data-tab]').forEach((b) => (b.onclick = () => switchTab(b.dataset.tab)));
    all('[data-panel]').forEach(
      (b) =>
        (b.onclick = () => {
          const key = b.dataset.panel;
          if (['library', 'canvas', 'content'].includes(key)) mobilePanel(key);
          else switchTab(key);
        })
    );
    $('#format').onchange = (e) => {
      remember();
      state.format = e.target.value;
      multiplier = 1;
      showEdits();
    };
    $('#grid').onclick = () => {
      showGrid = !showGrid;
      $('#grid').setAttribute('aria-pressed', String(showGrid));
      renderSource();
      render();
    };
    $('#focus').onclick = () => focusMode();
    $('#plus').onclick = () => zoom(multiplier + 0.25);
    $('#minus').onclick = () => zoom(multiplier - 0.25);
    $('#fit').onclick = () => zoom(1);
    $('#brief').onchange = (e) => {
      remember();
      state.brief = e.target.value;
      state.content = clone(briefs[state.brief]);
      if (view === 'reference') view = 'design';
      refresh();
    };
    for (const key of ['title', 'summary']) {
      $('#' + key).oninput = (e) => {
        remember(key);
        state.content[key] = e.target.value;
        state.brief = 'custom';
        $('#brief').value = state.brief;
        showEdits();
      };
    }
    $('#edit-content').onclick = editContent;
    $('#content-form').onsubmit = submitContent;
    $('#dropzone').onclick = () => $('#input-files').click();
    $('#input-files').onchange = (e) => importFiles([...e.target.files]);
    document.addEventListener('dragover', (e) => {
      if (e.dataTransfer?.types.includes('Files')) {
        e.preventDefault();
        $('#dropzone').classList.add('drag');
      }
    });
    document.addEventListener('dragleave', (e) => {
      if (!e.relatedTarget) $('#dropzone').classList.remove('drag');
    });
    document.addEventListener('drop', (e) => {
      if (!e.dataTransfer?.files.length) return;
      e.preventDefault();
      $('#dropzone').classList.remove('drag');
      importFiles([...e.dataTransfer.files]);
    });
    $('#language').onchange = renderCode;
    $('#editor').oninput = (e) => {
      if ($('#language').value !== 'json') return;
      draftJSON = e.target.value;
      $('#discard').hidden = false;
      codeStatus('Unapplied JSON. Apply these edits or discard them to see the current style.');
    };
    $('#discard').onclick = () => {
      draftJSON = null;
      renderCode();
    };
    $('#copy').onclick = copyCode;
    $('#apply').onclick = applyCode;
    $('#big-code').onclick = () => maximizeCode();
    $('#load').onclick = () => $('#load-file').click();
    $('#load-file').onchange = async (e) => {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      if (file.size > 16384) {
        codeStatus('Recipes must be under 16 KB.', true);
        return;
      }
      try {
        const next = await file.text();
        $('#language').value = 'json';
        draftJSON = next;
        renderCode();
        applyCode();
      } catch (err) {
        codeStatus(err.message, true);
      }
    };
    $('#export').onclick = () => menu($('#exports').hidden);
    all('[data-file]').forEach((b) => (b.onclick = () => download(b.dataset.file)));
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.export-wrap')) menu(false);
    });
    document.addEventListener('keydown', (e) => {
      if ($('dialog[open]')) return;
      if (e.key === 'Escape') {
        if (!$('#exports').hidden) {
          menu(false);
          $('#export').focus();
        } else if ($('#code').classList.contains('maximized')) maximizeCode(false);
        else if (document.body.classList.contains('focus-mode')) focusMode(false);
        else if (mobile.matches) mobilePanel('canvas');
        return;
      }
      if (e.target.matches('input,textarea,select,[contenteditable]')) return;
      if (e.ctrlKey || e.metaKey) {
        if (e.key.toLowerCase() === 'z') {
          e.preventDefault();
          $(e.shiftKey ? '#redo' : '#undo').click();
        }
        return;
      }
      if (e.altKey) return;
      if (e.key.toLowerCase() === 'g') $('#grid').click();
      if (e.key.toLowerCase() === 'f') $('#focus').click();
    });
    mobile.addEventListener('change', () => {
      delete document.body.dataset.mobile;
      selected('[data-panel]', 'canvas', 'panel');
      layoutCanvas();
    });
    new ResizeObserver(layoutCanvas).observe($('#viewport'));
  }
  controls();
  buildLibrary();
  events();
  refresh();
  V.setLanguage();
  updateReference();
})(globalThis.VisualDNA);
