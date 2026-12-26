/* Visual DNA • portable data contracts and sRGB utilities. */
(function (V) {
  'use strict';

  const structures = {
    split: 'Split',
    stack: 'Stack',
    center: 'Centered',
    columns: 'Columns',
    modular: 'Modular',
    rail: 'Side rail',
  };
  const motifs = {
    coil: 'Coil',
    fans: 'Folding fan',
    petals: 'Petals',
    terrain: 'Contours',
    blocks: 'Building blocks',
    rays: 'Sunburst',
    ribbon: 'Ribbon',
    weave: 'Weave',
    lenses: 'Lenses',
    steps: 'Staircase',
    tide: 'Tides',
    orbits: 'Orbit',
  };
  const fonts = {
    sans: 'Arial, Helvetica, sans-serif',
    serif: 'Georgia, "Times New Roman", serif',
    mono: '"Courier New", Courier, monospace',
    humanist: 'Verdana, "Trebuchet MS", sans-serif',
  };
  const formats = {
    landscape: [1200, 750],
    widescreen: [1280, 720],
    square: [960, 960],
    portrait: [900, 1200],
    story: [720, 1280],
    mobile: [390, 844],
  };
  const defaults = {
    version: 1,
    palette: { paper: '#F5F2E9', ink: '#171714', accent: '#FE4D1D', secondary: '#F49958' },
    layout: { structure: 'split', margin: 6, gap: 3, align: 'left' },
    type: { family: 'sans', weight: 700, scale: 1, leading: 0.94 },
    art: { motif: 'coil', density: 54, scale: 1, rotation: 0 },
  };
  const bounds = {
    'layout.margin': [3, 12],
    'layout.gap': [1, 7],
    'type.scale': [0.6, 1.4],
    'type.leading': [0.88, 1.3],
    'art.density': [8, 90, true],
    'art.scale': [0.5, 1.4],
    'art.rotation': [-180, 180],
  };
  const choices = {
    'layout.structure': Object.keys(structures),
    'layout.align': ['left', 'center', 'right'],
    'type.family': Object.keys(fonts),
    'type.weight': [400, 700],
    'art.motif': Object.keys(motifs),
  };
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const round = (v, places = 2) => Number(v.toFixed(places));
  const colorPattern = /^#[0-9a-f]{6}$/i;
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const hex = (values) =>
    '#' +
    values
      .map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
  const mix = (a, b, f) => hex(rgb(a).map((n, i) => n * (1 - f) + rgb(b)[i] * f));
  function luminance(color) {
    const linear = rgb(color)
      .map((n) => n / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
  }
  function contrast(a, b) {
    const x = luminance(a),
      y = luminance(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  }
  function readable(ink, paper, minimum = 4.5) {
    if (contrast(ink, paper) >= minimum) return ink;
    const end = contrast('#000000', paper) > contrast('#FFFFFF', paper) ? '#000000' : '#FFFFFF';
    for (let i = 1; i <= 100; i++) {
      const color = mix(ink, end, i / 100);
      if (contrast(color, paper) >= minimum) return color;
    }
    return end;
  }

  function object(value, name) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error(name + ' must be an object.');
  }
  function keys(value, template, name) {
    object(value, name);
    for (const key of Object.keys(value)) {
      if (!Object.hasOwn(template, key)) throw Error('Unknown property ' + name + '.' + key + '.');
    }
    for (const key of Object.keys(template)) {
      if (!Object.hasOwn(value, key)) throw Error('Missing ' + name + '.' + key + '.');
    }
  }
  // Always rebuild through the allow-list. A pasted schema never contributes arbitrary CSS or markup.
  function validateDNA(value) {
    keys(value, defaults, 'DNA');
    if (value.version !== 1) throw Error('Only DNA version 1 is supported.');
    const dna = { version: 1 };
    for (const group of ['palette', 'layout', 'type', 'art']) {
      const parts = value[group];
      keys(parts, defaults[group], group);
      dna[group] = {};
      for (const key of Object.keys(defaults[group])) {
        const path = group + '.' + key;
        const n = parts[key];
        if (group === 'palette') {
          if (typeof n !== 'string' || !colorPattern.test(n)) throw Error(path + ' needs a six-digit hex color.');
        } else if (choices[path]) {
          if (!choices[path].includes(n)) throw Error(path + ' must be one of ' + choices[path].join(', ') + '.');
        } else {
          const [min, max, integer] = bounds[path];
          if (!Number.isFinite(n) || (integer && !Number.isInteger(n)) || n < min || n > max) {
            throw Error(path + ' must be ' + (integer ? 'an integer ' : '') + 'between ' + min + ' and ' + max + '.');
          }
        }
        dna[group][key] = group === 'palette' ? n.toUpperCase() : n;
      }
    }
    return dna;
  }
  const limits = { kicker: 80, edition: 80, title: 200, summary: 640, label: 48, value: 120 };
  function validateContent(value) {
    keys(value, { kicker: '', edition: '', title: '', summary: '', facts: [] }, 'Content');
    function field(text, key) {
      if (typeof text !== 'string' || text.length > limits[key])
        throw Error(key + ' must be text of at most ' + limits[key] + ' characters.');
      if (/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]|[\ud800-\udfff]/u.test(text))
        throw Error('Invalid character in ' + key + '.');
      const s = text.replace(/\r\n?/g, '\n').replace(/\t/g, ' ').trim();
      if (!s && key === 'title') throw Error('Add a title to compose a layout.');
      return s;
    }
    if (!Array.isArray(value.facts) || value.facts.length !== 3)
      throw Error('Content needs exactly three fact slots. They may be empty.');
    return {
      kicker: field(value.kicker, 'kicker'),
      edition: field(value.edition, 'edition'),
      title: field(value.title, 'title'),
      summary: field(value.summary, 'summary'),
      facts: value.facts.map((f) => {
        keys(f, { label: '', value: '' }, 'Fact');
        return { label: field(f.label, 'label'), value: field(f.value, 'value') };
      }),
    };
  }
  function fields(content) {
    const { kicker, edition, title, summary, facts } = content;
    const entries = { kicker, edition, title, summary };
    facts.forEach(({ label, value }, i) => {
      entries['facts.' + i + '.label'] = label;
      entries['facts.' + i + '.value'] = value;
    });
    return entries;
  }
  function xml(value) {
    return String(value).replace(
      /[<>&'"]/g,
      (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]
    );
  }
  Object.assign(V, {
    defaults,
    structures,
    motifs,
    fonts,
    formats,
    bounds,
    choices,
    limits,
    clamp,
    round,
    hex,
    rgb,
    mix,
    luminance,
    contrast,
    readable,
    validateDNA,
    validateContent,
    fields,
    xml,
  });
})((globalThis.VisualDNA ||= {}));
