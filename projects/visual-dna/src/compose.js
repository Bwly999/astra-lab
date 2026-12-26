/* The constraint solver is pure JS. No canvas, network, random numbers or source imagery. */
(function (V) {
  'use strict';
  const { round, el, rect, xml } = V;
  const box = (x, y, width, height) => ({ x, y, width, height });
  const segmenter =
    typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('en', { granularity: 'grapheme' }) : null;
  const graphemes = (s) => (segmenter ? Array.from(segmenter.segment(s), (x) => x.segment) : Array.from(s));
  class FitError extends Error {}

  // Platform-neutral advances in em. SVG textLength pins each run to its reserved width.
  function advance(c, family, bold) {
    if (/[^\u0000-\u02ff]/u.test(c)) {
      if (/[\u2000-\u206f]/u.test(c)) return 0.54;
      if (/[\u0300-\u1fff]/u.test(c)) return 0.68;
      return 1;
    }
    if (family === 'mono') return 0.61;
    const width = /[ ilIjtfr!:;'|.,]/.test(c)
      ? /[trf]/.test(c)
        ? 0.35
        : 0.27
      : /[mwMW@%&]/.test(c)
        ? /[MW]/.test(c)
          ? 0.89
          : 0.8
        : /[A-Z]/.test(c)
          ? /[JL]/.test(c)
            ? 0.54
            : 0.693
          : /[-+(){}\u005b\u005d\\/]/.test(c)
            ? 0.35
            : /[0-9]/.test(c)
              ? 0.56
              : 0.537;
    return width * (family === 'serif' ? 0.954 : family === 'humanist' ? 1.074 : 1) * (bold ? 1.045 : 1);
  }
  function makeRuns(text, style) {
    return text.split('\n').map((line) =>
      line
        .split(/(\s+)/u)
        .filter(Boolean)
        .map((word) => {
          const chars = graphemes(word).map((c) => ({
            text: c,
            em: advance(c, style.family, style.weight >= 600) + style.spacing,
          }));
          return { text: word, em: chars.reduce((a, b) => a + b.em, 0), chars, blank: /^\s+$/u.test(word) };
        })
    );
  }
  function wrap(runs, maxEm) {
    const rows = [];
    for (const words of runs) {
      let row = { text: '', em: 0 },
        blank;
      const end = () => {
        rows.push(row);
        row = { text: '', em: 0 };
      };
      const push = (part) => {
        row.text += part.text;
        row.em += part.em;
      };
      for (const word of words) {
        if (word.blank) {
          blank = word;
          continue;
        }
        if (row.em && row.em + (blank?.em || 0) + word.em > maxEm) end();
        if (row.em && blank) push(blank);
        blank = null;
        if (word.em <= maxEm) push(word);
        else {
          // Long URLs and languages without spaces are broken only at grapheme boundaries.
          for (const ch of word.chars) {
            if (row.em && row.em + ch.em > maxEm) end();
            push(ch);
          }
        }
      }
      end();
    }
    return rows;
  }
  function measure(style, size, area) {
    const rows = wrap(style.runs, area.width / size);
    const height = size * (1.18 + style.leading * (rows.length - 1));
    const width = Math.max(0, ...rows.map((row) => row.em * size));
    return { size, rows, width, height };
  }
  function fit(text, area, style) {
    if (!text) return { rows: [], height: 0, size: 0, width: 0 };
    let lo = style.min,
      hi = Math.max(style.max, lo);
    style.runs = makeRuns(text, style);
    const fits = (m) => m.height <= area.height + 0.001 && m.width <= area.width + 0.001;
    let best = measure(style, lo, area);
    if (!fits(best)) throw new FitError('Text needs a larger area.');
    const wanted = measure(style, hi, area);
    if (fits(wanted)) return wanted;
    for (let i = 0; i < 14; i++) {
      const mid = (lo + hi) / 2;
      const candidate = measure(style, mid, area);
      if (fits(candidate)) {
        best = candidate;
        lo = mid;
      } else hi = mid;
    }
    return best;
  }

  function solve(dna, content, width, height, flow = false) {
    const { layout, type, palette } = dna;
    const { align, structure } = layout;
    const { paper, accent } = palette;
    const ink = V.readable(palette.ink, paper);
    const short = Math.min(width, height),
      unit = Math.max(short, 540);
    const margin = (short * layout.margin) / 100,
      gap = (short * layout.gap) / 100;
    const w = width - 2 * margin,
      tall = height > width * 1.14,
      small = width <= 480;
    const lines = [],
      artwork = [],
      decor = [],
      zones = [],
      guides = [];
    const input = V.fields(content);
    const min = small ? 11 : Math.max(11, short * 0.016);
    const styles = {
      kicker: { family: 'sans', weight: 700, spacing: 0.083, leading: 1.12, max: 0.025 * unit, min },
      edition: { family: 'mono', weight: 400, spacing: 0.035, leading: 1.12, max: 0.023 * unit, min },
      title: {
        family: type.family,
        weight: type.weight,
        spacing: type.family === 'mono' ? -0.04 : type.family === 'serif' ? -0.033 : -0.048,
        leading: type.leading,
        max: 0.207 * unit * type.scale,
        min: min * 2.28,
      },
      summary: { family: 'sans', weight: 400, spacing: -0.008, leading: 1.27, max: 0.0354 * unit, min: min * 1.22 },
      label: { family: 'mono', weight: 400, spacing: 0.071, leading: 1.16, max: 0.02 * unit, min },
      value: { family: 'sans', weight: 700, spacing: -0.018, leading: 1.16, max: 0.032 * unit, min: min * 1.12 },
    };
    function put(field, area, horizontal = 'left', vertical = 'center', cap = Infinity) {
      const text = input[field];
      if (!text) return 0;
      const style = { ...styles[field.split('.').at(-1)] };
      style.max = Math.min(style.max, cap);
      const r = fit(text, area, style);
      const y = area.y + (area.height - r.height) * (vertical === 'center' ? 0.5 : vertical === 'bottom' ? 1 : 0);
      const { family, weight, spacing } = style;
      zones.push({ field, x: area.x, y, width: area.width, height: r.height });
      r.rows.forEach((row, i) => {
        if (!row.text) return;
        const width = row.em * r.size;
        const x = area.x + (area.width - width) * (horizontal === 'center' ? 0.5 : horizontal === 'right' ? 1 : 0);
        const top = y + i * r.size * style.leading;
        lines.push({
          field,
          text: row.text,
          x: round(x),
          y: round(top + 0.9 * r.size),
          top: round(top),
          height: round(1.18 * r.size),
          width: round(width),
          size: round(r.size),
          family,
          weight,
          spacing,
          color: ink,
        });
      });
      return r.height;
    }
    function draw(area, rotation = 0) {
      if (area.width <= 0 || area.height <= 0) throw new FitError('Missing artwork area.');
      artwork.push({ ...area, rotation });
    }
    function rule(x, y, length, thickness = 1.7) {
      decor.push(rect(x, y, length, thickness, ink));
      guides.push({ x, y, width: length, height: thickness });
    }
    function textPair(area, horizontal = align) {
      if (!content.summary) {
        put('title', area, horizontal);
        return;
      }
      const summaryW = Math.min(area.width, unit * 0.61);
      const sBox = box(0, 0, summaryW, area.height * 0.37);
      const summaryH = fit(content.summary, sBox, { ...styles.summary }).height;
      const titleSpace = area.height - summaryH - gap;
      const titleH = fit(content.title, box(0, 0, area.width, titleSpace), { ...styles.title }).height;
      const start = area.y + (titleSpace - titleH) / 2;
      put('title', box(area.x, start, area.width, titleH + 0.0001), horizontal, 'top');
      const x = area.x + (area.width - summaryW) * (horizontal === 'center' ? 0.5 : horizontal === 'right' ? 1 : 0);
      put('summary', box(x, start + titleH + gap, summaryW, summaryH + 0.0001), horizontal, 'top');
    }
    if (flow) {
      // If a fixed frame cannot hold the words at readable sizes, reflow vertically.
      let y = margin;
      const add = (field, horizontal, cap = Infinity) => {
        if (!input[field]) return;
        const h = put(field, box(margin, y, w, 1e6), horizontal, 'top', cap);
        y += h + gap;
      };
      add('kicker', 'left');
      add('edition', 'left');
      add('title', align, short * 0.11 * type.scale);
      add('summary', align);
      draw(box(margin, y, w, Math.min(w, 0.48 * height)));
      y += Math.min(w, 0.48 * height) + gap;
      rule(margin, y, w);
      y += gap;
      for (let i = 0; i < 3; i++) {
        add('facts.' + i + '.label', 'left');
        add('facts.' + i + '.value', 'left');
      }
      height = Math.ceil(Math.max(height, y - gap + margin));
    } else {
      const head = 0.052 * unit;
      const foot = small ? 0.217 * unit : 0.111 * unit;
      const footerY = height - margin - foot;
      const symbol = 0.046 * unit;
      decor.push(V.spark(margin + symbol / 2, margin + head / 2, symbol, accent));
      const start = margin + symbol + Math.min(gap, 0.019 * unit);
      const headSpace = width - margin - start - gap;
      put('kicker', box(start, margin, headSpace * 0.56, head), 'left');
      put('edition', box(start + headSpace * 0.56 + gap, margin, headSpace * 0.44, head), 'right');
      const y = margin + head + gap;
      const h = footerY - gap - y;
      const x = margin;
      const center = structure === 'center';
      if (tall) {
        const artH = (h - gap) * (structure === 'rail' ? 0.34 : center ? 0.53 : 0.46);
        const textH = h - gap - artH;
        const artFirst = center || structure === 'rail';
        const artY = artFirst ? y : y + textH + gap;
        const textY = artFirst ? y + artH + gap : y;
        textPair(box(x, textY, w, textH), align);
        if (structure === 'modular') {
          for (let i = 0; i < 2; i++) draw(box(x + (i * (w + gap)) / 2, artY, (w - gap) / 2, artH), i * 90);
        } else draw(box(x, artY, w, artH));
      } else if (structure === 'split' || structure === 'rail') {
        const rail = structure === 'rail';
        const artLeft = rail !== (align === 'right');
        const aw = (w - gap) * (rail ? 0.385 : 0.526),
          tw = w - gap - aw;
        draw(box(artLeft ? x : x + tw + gap, y, aw, h));
        textPair(box(artLeft ? x + aw + gap : x, y, tw, h));
      } else if (structure === 'columns') {
        const tw = (w - 2 * gap) * 0.372,
          aw = (w - 2 * gap) * 0.362;
        const sx = x + tw + aw + gap * 2;
        put('title', box(x, y, tw, h), align);
        draw(box(x + tw + gap, y, aw, h));
        put('summary', box(sx, y, w - tw - aw - gap * 2, h), align);
      } else if (center) {
        const ah = (h - gap) * 0.46;
        const aw = Math.min(ah * 1.87, w);
        draw(box(x + (w - aw) / 2, y, aw, ah));
        textPair(box(x, y + ah + gap, w, h - gap - ah), align);
      } else {
        const modular = structure === 'modular';
        const th = (h - gap) * (modular ? 0.51 : 0.42),
          ah = h - gap - th;
        const textY = modular ? y : y + ah + gap;
        const artY = modular ? y + th + gap : y;
        const count = modular ? 4 : 1,
          aw = (w - gap * (count - 1)) / count;
        for (let i = 0; i < count; i++) draw(box(x + i * (aw + gap), artY, aw, ah), 90 * i);
        const tw = content.summary ? 0.61 * (w - gap) : w;
        put('title', box(x, textY, tw, th), align);
        put('summary', box(x + tw + gap, textY, w - tw - gap, th), align);
      }
      rule(x, footerY, w, structure === 'rail' ? short * 0.01 : Math.max(1, short / 500));
      for (let i = 0; i < 3; i++) {
        const prefix = 'facts.' + i;
        if (small) {
          const fy = footerY + foot * 0.09 + i * foot * 0.302;
          put(prefix + '.label', box(x, fy, (w - gap) * 0.36, foot * 0.29));
          put(prefix + '.value', box(x + (w - gap) * 0.36 + gap, fy, (w - gap) * 0.64, foot * 0.29), 'right');
        } else {
          const fw = (w - gap * 2) / 3;
          const fx = x + i * (fw + gap);
          const fa = i === 2 ? 'right' : i === 1 ? 'center' : 'left';
          put(prefix + '.label', box(fx, footerY + foot * 0.18, fw, foot * 0.32), fa);
          put(prefix + '.value', box(fx, footerY + foot * 0.55, fw, foot * 0.45), fa);
        }
      }
    }
    const report = audit({ lines, artwork, zones, input, width, height, paper, ink });
    report.reflowed = flow;
    report.inkAdjusted = ink !== palette.ink;
    report.ink = ink;
    report.margin = round(margin);
    report.gap = round(gap);
    return { width, height, dna, content, lines, artwork, zones, decor, guides, report };
  }

  function intersect(a, b) {
    return (
      Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 0.08 &&
      Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 0.08
    );
  }
  function audit({ lines, artwork, zones, input, width, height, paper, ink }) {
    const outside = (a) =>
      a.x < -0.05 || a.y < -0.05 || a.x + a.width > width + 0.05 || a.y + a.height > height + 0.05;
    const geometry = [...zones, ...artwork];
    const overflow = lines.filter((line) => outside({ ...line, y: line.top })).map((line) => line.field);
    const collisions = [];
    geometry.forEach((a, i) => {
      if (outside(a)) overflow.push(a.field || 'art');
      for (const b of geometry.slice(i + 1)) {
        if (intersect(a, b)) collisions.push([a.field || 'art', b.field || 'art']);
      }
    });
    const compact = (s) => s.replace(/\s/gu, '');
    const missing = Object.keys(input).filter(
      (field) =>
        compact(input[field]) !==
        compact(
          lines
            .filter((l) => l.field === field)
            .map((l) => l.text)
            .join('')
        )
    );
    const contrast = V.contrast(ink, paper);
    return {
      overflow,
      collisions,
      missing,
      contrast: round(contrast, 3),
      textRuns: lines.length,
      ok: !overflow.length && !collisions.length && !missing.length && contrast >= 4.5,
    };
  }
  function compose(dna, content, format = 'landscape') {
    const d = V.validateDNA(dna),
      c = V.validateContent(content);
    if (typeof format !== 'string' || !Object.hasOwn(V.formats, format)) throw Error('Unknown canvas format.');
    const [width, height] = V.formats[format];
    try {
      return solve(d, c, width, height);
    } catch (error) {
      if (!(error instanceof FitError)) throw error;
      return solve(d, c, width, height, true);
    }
  }
  const describe = (c) => Object.values(V.fields(c)).filter(Boolean).join(' · ');
  function tree(model, withText = true) {
    const { width, height, dna, content, lines, artwork, decor } = model;
    const parts = [
      el('title', {}, [content.title]),
      el('desc', {}, [describe(content)]),
      rect(0, 0, width, height, dna.palette.paper),
      ...decor,
    ];
    for (const box of artwork) {
      parts.push(V.artwork({ ...dna, art: { ...dna.art, rotation: dna.art.rotation + box.rotation } }, box));
    }
    if (withText) {
      for (const l of lines) {
        parts.push(
          el(
            'text',
            {
              'data-field': l.field,
              x: l.x,
              y: l.y,
              fill: l.color,
              'font-family': V.fonts[l.family],
              'font-size': l.size,
              'font-weight': l.weight,
              'letter-spacing': round(l.spacing * l.size, 3),
              textLength: l.width,
              lengthAdjust: 'spacingAndGlyphs',
              'xml:space': 'preserve',
            },
            [l.text]
          )
        );
      }
    }
    return el(
      'svg',
      {
        xmlns: 'http://www.w3.org/2000/svg',
        width,
        height,
        viewBox: '0 0 ' + width + ' ' + height,
        role: 'img',
        'aria-label': content.title,
      },
      parts
    );
  }
  function literal(s) {
    return JSON.stringify(s).replace(/</g, '\\u003C').replace(/>/g, '\\u003E').replace(/&/g, '\\u0026');
  }
  function serialize(node, jsx = false) {
    if (typeof node === 'string') return jsx ? '{' + literal(node) + '}' : xml(node);
    let result = '<' + node.tag;
    for (const [name, val] of Object.entries(node.attrs)) {
      const value = typeof val === 'number' ? round(val, 4) : val;
      if (jsx) {
        const key = /^(aria|data)-/.test(name) ? name : name.replace(/[-:]([a-z])/g, (_, c) => c.toUpperCase());
        result += ' ' + key + '={' + literal(value) + '}';
      } else result += ' ' + name + '="' + xml(value) + '"';
    }
    if (!node.children.length) return result + '/>';
    return result + '>' + node.children.map((child) => serialize(child, jsx)).join('') + '</' + node.tag + '>';
  }
  function toSVG(model, withText = true) {
    return serialize(tree(model, withText));
  }
  function toJSX(model) {
    const root = tree(model);
    const kids = root.children;
    root.children = ['INSERT'];
    const source = serialize(root, true).replace(
      '>{"INSERT"}</svg>',
      () => '>\n' + kids.map((n) => '      ' + serialize(n, true)).join('\n') + '\n    </svg>'
    );
    return (
      'import React from "react";\n\nexport default function Composition() {\n  return (\n    ' +
      source +
      '\n  );\n}\n'
    );
  }
  function toHTML(model) {
    const c = model.content;
    return (
      '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
      '<title>' +
      xml(c.title) +
      '</title><style>*{box-sizing:border-box}body{margin:0;background:#eee;display:grid;place-items:center;min-height:100vh}' +
      'main{max-width:' +
      model.width +
      'px;width:100%}svg{display:block}main>div>svg{width:100%;height:auto}article{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}' +
      '@media print{body{background:white;display:block}main{max-width:none}@page{margin:0}}</style></head><body><main>' +
      '<article><header><p>' +
      xml(c.kicker) +
      ' ' +
      xml(c.edition) +
      '</p><h1>' +
      xml(c.title) +
      '</h1></header><p>' +
      xml(c.summary) +
      '</p><dl>' +
      c.facts.map((f) => '<dt>' + xml(f.label) + '</dt><dd>' + xml(f.value) + '</dd>').join('') +
      '</dl></article><div aria-hidden="true">' +
      toSVG(model) +
      '</div></main></body></html>\n'
    );
  }
  Object.assign(V, { compose, toSVG, toHTML, toJSX, serialize, tree, audit });
})((globalThis.VisualDNA ||= {}));
