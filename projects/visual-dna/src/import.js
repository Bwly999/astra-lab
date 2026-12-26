/* Browser-only input adapters. Sources are reduced to measurements and local previews. */
(function (V) {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const mb = 1024 * 1024;
  const refused = (message) => {
    throw Error(message);
  };
  function parseXML(source) {
    if (/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(source)) refused('Document types and entities are unsupported.');
    const doc = new DOMParser().parseFromString(source, 'application/xml');
    if (!doc.documentElement || doc.getElementsByTagName('parsererror').length)
      refused('Could not parse this XML file.');
    return doc;
  }
  function lengthPx(value, base) {
    const m = String(value || '')
      .trim()
      .match(/^(\d*\.?\d+)(px|pt|pc|in|cm|mm|em|%)?$/);
    if (!m) return null;
    const unit = { px: 1, pt: 4 / 3, pc: 16, in: 96, cm: 96 / 2.54, mm: 96 / 25.4, em: base, '%': base / 100 }[
      m[2] || 'px'
    ];
    return Number(m[1]) * unit || null;
  }
  const elements = new Set([
    'svg',
    'g',
    'rect',
    'path',
    'polygon',
    'polyline',
    'line',
    'circle',
    'ellipse',
    'text',
    'tspan',
    'defs',
    'linearGradient',
    'radialGradient',
    'stop',
  ]);
  const paintKeys = new Set(['fill', 'stroke', 'stop-color', 'color']);
  const numericKeys = new Set([
    'x',
    'y',
    'dx',
    'dy',
    'x1',
    'x2',
    'y1',
    'y2',
    'cx',
    'cy',
    'fx',
    'fy',
    'r',
    'rx',
    'ry',
    'width',
    'height',
    'stroke-width',
    'fill-opacity',
    'stroke-opacity',
    'opacity',
    'letter-spacing',
    'font-size',
    'textLength',
    'offset',
    'stop-opacity',
    'stroke-dasharray',
    'stroke-dashoffset',
  ]);
  const enums = {
    'font-style': ['normal', 'italic', 'oblique'],
    'text-anchor': ['start', 'middle', 'end'],
    lengthAdjust: ['spacing', 'spacingAndGlyphs'],
    'fill-rule': ['nonzero', 'evenodd'],
    'stroke-linecap': ['round', 'butt', 'square'],
    'stroke-linejoin': ['round', 'miter', 'bevel'],
    gradientUnits: ['userSpaceOnUse', 'objectBoundingBox'],
    overflow: ['visible', 'hidden'],
    'dominant-baseline': ['middle', 'central', 'hanging', 'alphabetic', 'auto'],
  };
  function allowed(key, value) {
    if (!value || value.length > 180000) return false;
    if (paintKeys.has(key))
      return /^(?:#[\da-f]{3,8}|[a-z]{1,24}|(?:rgba?|hsla?)\([\d,.%/ +\-]*\)|url\(#[a-z_][\w.-]*\))$/i.test(value);
    if (numericKeys.has(key)) return value.length <= 300 && /^[-+\d.,eE%\s]*(?:px|pt|pc|cm|mm|in|em)?$/.test(value);
    if (Object.hasOwn(enums, key)) return enums[key].includes(value);
    switch (key) {
      case 'preserveAspectRatio':
        return /^(?:none|x(?:Min|Mid|Max)Y(?:Min|Mid|Max)(?: (?:meet|slice))?)$/.test(value);
      case 'id':
        return /^[a-z_][\w.-]{0,100}$/i.test(value);
      case 'points':
      case 'viewBox':
        return /^[-+\d,.eE\s]+$/.test(value);
      case 'd':
        return /^[mMlLhHvVzZcCsSqQtTaAeE\d,\-+.\s]+$/.test(value);
      case 'font-family':
        return value.length <= 140 && /^[\p{L}\p{N}\s,'"_\-.]+$/u.test(value);
      case 'font-weight':
        return /^(?:[1-9]00|normal|bold)$/.test(value);
      case 'transform':
      case 'gradientTransform':
        return (
          value.length < 1000 &&
          /^(?:(?:translate|scale|matrix|rotate|skew[XY])\s*\([+\-\d.,eE\s]+\)[\s,]*)+$/.test(value)
        );
      default:
        return false;
    }
  }
  const numbers = (s) => (String(s || '').match(/[-+]?(?:\d*\.)?\d+(?:e[-+]?\d+)?/gi) || []).map(Number);
  function transform(value, parent) {
    let m = parent;
    for (const [, name, params] of (value || '').matchAll(/([a-zA-Z]+)\s*\(([^)]+)\)/g)) {
      const a = numbers(params);
      if (!a.length || !a.every((n) => Math.abs(n) < 1e7)) continue;
      switch (name) {
        case 'matrix':
          if (a.length === 6) m = m.multiply(new DOMMatrix(a));
          break;
        case 'translate':
          m = m.translate(a[0], a[1] || 0);
          break;
        case 'scale':
          m = m.scale(a[0], a[1] ?? a[0]);
          break;
        case 'rotate':
          m = m
            .translate(a[1] || 0, a[2] || 0)
            .rotate(a[0])
            .translate(-(a[1] || 0), -(a[2] || 0));
          break;
        case 'skewX':
          m = m.skewX(a[0]);
          break;
        case 'skewY':
          m = m.skewY(a[0]);
          break;
      }
    }
    return m;
  }
  function sanitizeSVG(source) {
    if (source.length > 2 * mb) refused('SVG must be at most 2 MB.');
    const root = parseXML(source).documentElement;
    if (root.localName !== 'svg') refused('Expected an SVG document.');
    const view = numbers(root.getAttribute('viewBox'));
    const valid = view.length === 4 && view.every(Number.isFinite) && view[2] > 0 && view[3] > 0;
    const w = lengthPx(root.getAttribute('width')) || (valid && view[2]);
    const h = lengthPx(root.getAttribute('height')) || (valid && view[3]);
    if (!(w >= 1 && h >= 1 && w < 1e6 && h < 1e6 && w / h < 60 && h / w < 60))
      refused('SVG needs usable dimensions or a viewBox.');
    const textRuns = [],
      notes = [];
    let count = 0,
      omitted = 0;
    const initial = valid
      ? new DOMMatrix().scale(w / view[2], h / view[3]).translate(-view[0], -view[1])
      : new DOMMatrix();
    function copy(node, inherited, parentMatrix, depth = 0, defs = false) {
      if (++count > 5000 || depth > 32) refused('This SVG is too complex. Try a PNG export.');
      const tag = node.localName;
      if (!elements.has(tag)) {
        if (!['title', 'desc', 'metadata'].includes(tag)) omitted++;
        return null;
      }
      const clean = document.createElementNS(NS, tag);
      const props = Object.create(null);
      for (const attr of node.attributes) {
        const key = attr.name;
        if (key === 'xmlns' || key === 'style') continue;
        if (allowed(key, attr.value.trim())) props[key] = attr.value.trim();
        else if (/^on|href|clip|mask|filter|class|display|visibility/.test(key)) omitted++;
      }
      for (const declaration of (node.getAttribute('style') || '').split(';')) {
        const idx = declaration.indexOf(':');
        if (idx < 1) continue;
        const key = declaration.slice(0, idx).trim(),
          value = declaration.slice(idx + 1).trim();
        if (allowed(key, value)) props[key] = value;
        else omitted++;
      }
      for (const [key, value] of Object.entries(props)) clean.setAttribute(key, value);
      const matrix = transform(props.transform, parentMatrix);
      const font = {
        family: props['font-family'] || inherited.family || null,
        size: lengthPx(props['font-size'], inherited.size) || inherited.size || null,
        weight: props['font-weight']
          ? { normal: 400, bold: 700 }[props['font-weight']] || Number(props['font-weight'])
          : inherited.weight || null,
        color: props.fill || inherited.color || null,
        anchor: props['text-anchor'] || inherited.anchor || null,
        x: numbers(props.x)[0] ?? inherited.x ?? null,
        y: numbers(props.y)[0] ?? inherited.y ?? null,
      };
      if (tag === 'text' || tag === 'tspan') {
        clean.setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:space', 'preserve');
        if (!defs && [...node.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) {
          const size = font.size ? font.size * Math.hypot(matrix.c, matrix.d) : null;
          const x =
            font.x === null ? null : V.round((100 * matrix.transformPoint({ x: font.x, y: font.y || 0 }).x) / w);
          const y = font.y === null ? null : V.round(matrix.transformPoint({ x: font.x || 0, y: font.y }).y);
          textRuns.push({ ...font, size, x, y });
        }
      }
      for (const child of node.childNodes) {
        if (child.nodeType === 1) {
          const c = copy(child, font, matrix, depth + 1, defs || tag === 'defs');
          if (c) clean.appendChild(c);
        } else if (child.nodeType === 3 && (tag === 'text' || tag === 'tspan')) {
          clean.appendChild(document.createTextNode(child.nodeValue));
        }
      }
      return clean;
    }
    const clean = copy(root, {}, initial);
    const fit = Math.min(1, 1440 / Math.max(w, h));
    clean.setAttribute('width', Math.max(1, Math.round(w * fit)));
    clean.setAttribute('height', Math.max(1, Math.round(h * fit)));
    clean.setAttribute('viewBox', valid ? view.join(' ') : '0 0 ' + w + ' ' + h);
    if (omitted)
      notes.push('Unsupported elements or styles were omitted. Measurements refer to the simplified preview.');
    return {
      svg: new XMLSerializer().serializeToString(clean),
      width: V.round(w),
      height: V.round(h),
      textRuns,
      notes,
    };
  }

  function rasterSize(bytes) {
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const ascii = (i, n) => String.fromCharCode(...bytes.slice(i, i + n));
    if (bytes.length < 24) refused('Unrecognized image data.');
    if (v.getUint32(0) === 0x89504e47 && v.getUint32(4) === 0x0d0a1a0a && ascii(12, 4) === 'IHDR') {
      return [v.getUint32(16), v.getUint32(20), 'image/png'];
    }
    if (v.getUint16(0) === 0xffd8) {
      let i = 2;
      while (i + 9 < bytes.length && bytes[i] === 255) {
        const marker = bytes[i + 1];
        if (marker === 255) {
          i++;
          continue;
        }
        if (marker === 0xda || marker === 0xd9) break;
        if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
          return [v.getUint16(i + 7), v.getUint16(i + 5), 'image/jpeg'];
        }
        const len = v.getUint16(i + 2);
        if (len < 2) break;
        i += len + 2;
      }
    }
    if (ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP' && bytes.length >= 30) {
      const code = ascii(12, 4);
      if (code === 'VP8 ') return [v.getUint16(26, true) & 16383, v.getUint16(28, true) & 16383, 'image/webp'];
      if (code === 'VP8L') {
        const dims = v.getUint32(21, true);
        return [(dims & 16383) + 1, ((dims >>> 14) & 16383) + 1, 'image/webp'];
      }
      if (code === 'VP8X' && !(bytes[20] & 2)) {
        const le24 = (i) => bytes[i] + bytes[i + 1] * 256 + bytes[i + 2] * 65536;
        return [le24(24) + 1, le24(27) + 1, 'image/webp'];
      }
    }
    refused('Use a still PNG, JPEG, WebP, SVG or PPTX file.');
  }
  async function withImage(blob, fn) {
    const url = URL.createObjectURL(blob);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      return await fn(image);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  function canvasFor(img, w, h, background) {
    if (w * h > 24000000 || Math.max(w, h) > 16000) refused('Raster export is too large. Choose SVG or HTML.');
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (background) {
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, w, h);
    return canvas;
  }
  const svgBlob = (svg) => new Blob([svg], { type: 'image/svg+xml' });
  async function rasterExport(model, scale = 1, withText = true) {
    const w = Math.round(model.width * scale),
      h = Math.round(model.height * scale);
    if (w * h > 24000000 || Math.max(w, h) > 16000) refused('Raster export is too large. Choose SVG or HTML.');
    return withImage(
      svgBlob(V.toSVG(model, withText)),
      (image) =>
        new Promise((resolve, reject) =>
          canvasFor(image, w, h).toBlob(
            (blob) => (blob ? resolve(blob) : reject(Error('Could not render this PNG.'))),
            'image/png'
          )
        )
    );
  }
  async function measureBlob(blob, kind, meta = {}) {
    return withImage(blob, (image) => {
      const sourceWidth = meta.width || image.naturalWidth,
        sourceHeight = meta.height || image.naturalHeight;
      const dims = (limit) => {
        const scale = Math.min(1, limit / Math.max(sourceWidth, sourceHeight));
        return [sourceWidth, sourceHeight].map((n) => Math.max(1, Math.round(n * scale)));
      };
      const [width, height] = dims(400);
      const ctx = canvasFor(image, width, height, '#FFFFFF').getContext('2d');
      const { data } = ctx.getImageData(0, 0, width, height);
      const report = V.analyzePixels({
        data,
        width,
        height,
        sourceWidth,
        sourceHeight,
        kind,
        textRuns: meta.textRuns,
        notes: meta.notes,
      });
      const preview = canvasFor(image, ...dims(1200), '#FFFFFF').toDataURL('image/png');
      return { report, preview };
    });
  }
  async function readSVG(source) {
    const meta = sanitizeSVG(source);
    return measureBlob(svgBlob(meta.svg), 'SVG', meta);
  }

  // Decode approved slide raster parts, then re-encode through canvas. The
  // general SVG adapter never accepts hrefs, data URLs or image elements.
  async function picturePreview(bytes, budget) {
    const [width, height, type] = rasterSize(bytes);
    if (!(width && height) || width * height > budget.remaining || Math.max(width, height) > 16000) {
      throw Error('The embedded picture is too large.');
    }
    budget.remaining -= width * height;
    return withImage(new Blob([bytes], { type }), (image) => {
      const scale = Math.min(1, 1200 / Math.max(image.naturalWidth, image.naturalHeight));
      return canvasFor(
        image,
        Math.max(1, Math.round(image.naturalWidth * scale)),
        Math.max(1, Math.round(image.naturalHeight * scale))
      ).toDataURL('image/png');
    });
  }
  function insertPictures(clean, pictures) {
    if (!pictures.length) return;
    const doc = parseXML(clean.svg);
    for (const { id, x, y, width, height, png } of pictures) {
      const slot = doc.getElementById(id);
      if (!slot || !png.startsWith('data:image/png;base64,')) continue;
      const node = doc.createElementNS(NS, 'image');
      for (const [key, value] of Object.entries({ x, y, width, height, preserveAspectRatio: 'none', href: png })) {
        node.setAttribute(key, value);
      }
      slot.replaceWith(node);
    }
    clean.svg = new XMLSerializer().serializeToString(doc);
  }
  async function readReferences(files) {
    if (!files.length || files.length > 6) refused('Choose one to six references.');
    const results = [];
    for (const file of files) {
      if (!file.size || file.size > 16 * mb) refused('Each file must contain data and be at most 16 MB.');
      const ext = file.name.split('.').at(-1).toLowerCase();
      if (ext === 'svg' || file.type === 'image/svg+xml') {
        if (file.size > 2 * mb) refused('SVG must be at most 2 MB.');
        results.push(await readSVG(await file.text()));
      } else if (ext === 'pptx') {
        const slides = await V.readSlides(await file.arrayBuffer(), 6 - results.length);
        for (const slide of slides) {
          const clean = sanitizeSVG(slide.svg);
          insertPictures(clean, slide.pictures);
          results.push(
            await measureBlob(svgBlob(clean.svg), 'PPTX', { ...clean, notes: slide.notes, textRuns: slide.textRuns })
          );
        }
      } else {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const [w, h, mime] = rasterSize(bytes);
        if (!(w && h) || w * h > 24000000 || Math.max(w, h) > 16000)
          refused('Choose an image under 24 megapixels and at most 16,000 px per edge.');
        results.push(await measureBlob(new Blob([bytes], { type: mime }), mime.slice(6).toUpperCase()));
      }
      if (results.length > 6) refused('Select at most six images or slide pages at once.');
    }
    return results;
  }

  // Refine only motif scale. Compare equal-size previews of the user's own
  // words and geometry to the mask coverage target. No source pixels are used.
  async function fitCoverage(dna, content, format, target) {
    if (!Number.isFinite(target) || target < 0 || target > 100) throw Error('Expected whitespace in percent.');
    const start = V.validateDNA(dna);
    const scales = [...new Set([start.art.scale, 0.6, 0.76, 0.9, 1.04, 1.16])];
    const samples = [];
    for (const scale of scales) {
      const candidate = V.validateDNA({ ...start, art: { ...start.art, scale } });
      const model = V.compose(candidate, content, format);
      if (!model.report.ok) throw Error('Resolve layout issues before matching coverage.');
      const whitespace = await withImage(svgBlob(V.toSVG(model)), (image) => {
        const ratio = 400 / Math.max(model.width, model.height);
        const w = Math.max(1, Math.round(model.width * ratio)),
          h = Math.max(1, Math.round(model.height * ratio));
        const ctx = canvasFor(image, w, h, candidate.palette.paper).getContext('2d');
        const pixels = ctx.getImageData(0, 0, w, h).data;
        const paper = V.rgb(candidate.palette.paper);
        let empty = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          const sq = (pixels[i] - paper[0]) ** 2 + (pixels[i + 1] - paper[1]) ** 2 + (pixels[i + 2] - paper[2]) ** 2;
          if (sq <= 900) empty++;
        }
        return V.round((empty * 100) / (w * h));
      });
      samples.push({ scale, whitespace, error: V.round(Math.abs(whitespace - target)) });
    }
    const before = samples[0];
    const best = [...samples].sort(
      (a, b) => a.error - b.error || Math.abs(a.scale - before.scale) - Math.abs(b.scale - before.scale)
    )[0];
    const result = V.validateDNA({ ...start, art: { ...start.art, scale: best.scale } });
    return { dna: result, target, before, best, samples };
  }
  Object.assign(V, {
    fitCoverage,
    picturePreview,
    parseXML,
    sanitizeSVG,
    readReferences,
    readSVG,
    rasterExport,
    rasterSize,
  });
})((globalThis.VisualDNA ||= {}));
