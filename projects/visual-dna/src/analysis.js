/* Evidence from an RGBA sample, and separately, a bounded set of style suggestions. */
(function (V) {
  'use strict';
  const { clamp, round, hex, rgb, contrast, mix } = V;
  const pct = (x, total) => round((100 * x) / Math.max(1, total));
  const distance = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  const chroma = (c) => Math.max(...rgb(c)) - Math.min(...rgb(c));
  const median = (arr) => {
    const a = [...arr].sort((x, y) => x - y);
    if (!a.length) return 0;
    const i = Math.floor(a.length / 2);
    return a.length % 2 ? a[i] : (a[i - 1] + a[i]) / 2;
  };
  function mode(arr) {
    const counts = new Map();
    for (const x of arr) counts.set(x, 1 + (counts.get(x) || 0));
    return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
  }

  function sampleColors(data, w, h) {
    const pixels = new Uint8Array(w * h * 3);
    const histogram = new Map();
    let borderCount = 0;
    const border = Math.max(1, Math.round(0.02 * Math.min(w, h)));
    for (let i = 0; i < w * h; i++) {
      const x = i % w,
        y = Math.floor(i / w),
        alpha = data[i * 4 + 3] / 255;
      const edge = x < border || y < border || x >= w - border || y >= h - border;
      if (edge) borderCount++;
      const p = i * 3;
      for (let k = 0; k < 3; k++) pixels[p + k] = Math.round(data[4 * i + k] * alpha + 255 * (1 - alpha));
      const key = (pixels[p] >> 3) * 1024 + (pixels[p + 1] >> 3) * 32 + (pixels[p + 2] >> 3);
      let bin = histogram.get(key);
      if (!bin) {
        bin = { sum: [0, 0, 0], count: 0, edge: 0 };
        histogram.set(key, bin);
      }
      bin.count++;
      if (edge) bin.edge++;
      for (let k = 0; k < 3; k++) bin.sum[k] += pixels[p + k];
    }
    // Preserve saturated minorities even when the image also contains antialiasing.
    const bins = [...histogram.values()].sort((a, b) => b.count - a.count);
    const clusters = [];
    for (const bin of bins.slice(0, 192)) {
      const center = bin.sum.map((n) => Math.round(n / bin.count));
      const prior = clusters.find((x) => distance(x.center, center) < 25);
      if (prior) {
        prior.count += bin.count;
        prior.edge += bin.edge;
      } else clusters.push({ center, color: hex(center), count: bin.count, edge: bin.edge });
    }
    const score = (x) => (0.7 * x.edge) / borderCount + (0.3 * x.count) / (w * h);
    const background = [...clusters].sort((a, b) => score(b) - score(a))[0];
    const colors = clusters
      .sort((a, b) => b.count - a.count)
      .slice(0, 12)
      .map((x) => ({ hex: x.color, coverage: pct(x.count, w * h), border: pct(x.edge, borderCount) }));
    return { pixels, colors, background: background.color, edgeSupport: pct(background.edge, borderCount) };
  }
  function projections(mask, width, height) {
    const x = Array(width).fill(0),
      y = Array(height).fill(0),
      centerX = Array(width).fill(0);
    const t = Math.floor(height * 0.16),
      b = Math.ceil(height * 0.79);
    let count = 0,
      edges = 0;
    for (let i = 0; i < mask.length; i++) {
      const col = i % width,
        row = Math.floor(i / width);
      if (col && mask[i - 1] !== mask[i]) edges++;
      if (row && mask[i - width] !== mask[i]) edges++;
      if (!mask[i]) continue;
      x[col]++;
      y[row]++;
      count++;
      if (row >= t && row < b) centerX[col]++;
    }
    const bounds = (arr, min) => {
      const l = arr.findIndex((v) => v >= min),
        r = arr.findLastIndex((v) => v >= min);
      return l < 0 ? [0, 0] : [l, arr.length - r - 1];
    };
    const [left, right] = bounds(x, Math.max(1, Math.ceil(height * 0.005)));
    const [top, bottom] = bounds(y, Math.max(1, Math.ceil(width * 0.005)));
    const margins = {
      left: pct(left, width),
      right: pct(right, width),
      top: pct(top, height),
      bottom: pct(bottom, height),
    };
    const short = Math.min(width, height);
    const inset = round((100 * median([left, right, top, bottom])) / short);
    function gaps(profile, threshold, minWidth) {
      let start = 0;
      const out = [];
      for (let i = 0; i < profile.length; i++) {
        if (profile[i] > threshold) {
          if (start && i - start >= minWidth)
            out.push({ start: pct(start, profile.length), width: pct(i - start, profile.length) });
          start = i + 1;
        }
      }
      return out.sort((a, b) => b.width - a.width).slice(0, 8);
    }
    const columnGaps = gaps(centerX, Math.floor((b - t) * 0.012), Math.ceil(width * 0.026));
    const rowGaps = gaps(y, Math.floor(width * 0.003), Math.ceil(height * 0.022));
    return {
      margins,
      inset,
      columnGaps,
      rowGaps,
      whitespace: pct(width * height - count, width * height),
      edgeDensity: pct(edges, width * (height - 1) + height * (width - 1)),
    };
  }

  // Look for repeated vertical edge patterns over wide bands. A repeated glyph
  // inside one word should not on its own count as a multi-column grid.
  function periods(pixels, w, h) {
    if (w < 64 || h < 32) return [];
    const sw = Math.min(w, 420),
      bandRows = 22;
    const results = [];
    for (const start of [0.13, 0.33, 0.52]) {
      const lines = [],
        positions = [];
      for (let row = 0; row < bandRows; row++) {
        const y = Math.floor(h * (start + (row / bandRows) * 0.26));
        const edges = new Uint8Array(sw),
          xs = [];
        let prev = 3 * y * w;
        for (let x = 1; x < sw; x++) {
          const j = 3 * (y * w + Math.floor((x / sw) * w));
          const delta =
            Math.abs(pixels[j] - pixels[prev]) +
            Math.abs(pixels[j + 1] - pixels[prev + 1]) +
            Math.abs(pixels[j + 2] - pixels[prev + 2]);
          if (delta > 110) {
            edges[x] = 1;
            xs.push(x);
          }
          prev = j;
        }
        lines.push(edges);
        positions.push(xs);
      }
      let best = null;
      const lo = Math.ceil(sw * 0.08),
        hi = Math.floor(sw * 0.34);
      for (let shift = lo; shift <= hi; shift++) {
        let hits = 0,
          tests = 0,
          min = sw,
          max = 0,
          coverage = 0;
        for (let row = 0; row < bandRows; row++) {
          const scan = lines[row];
          let aligned = 0;
          for (const x of positions[row]) {
            if (x >= shift) {
              tests++;
              const left = x - shift;
              if (scan[left] || scan[left - 1] || scan[left + 1]) hits++;
            }
            if (x + shift >= sw) continue;
            tests++;
            const target = x + shift;
            if (scan[target] || scan[target - 1] || scan[target + 1]) {
              hits++;
              min = Math.min(min, x);
              max = Math.max(max, target);
              aligned++;
            }
          }
          if (aligned >= 2) coverage++;
        }
        if (coverage < bandRows * 0.45 || max - min < sw * 0.56 || hits < bandRows * 4) continue;
        const strength = hits / Math.max(1, tests);
        if (!best || strength > best.strength) best = { strength, shift };
      }
      if (best && best.strength >= 0.61)
        results.push({
          start: round(start * 100),
          end: round((start + 0.26) * 100),
          pitch: pct(best.shift, sw),
          similarity: round(Math.min(1, best.strength), 3),
        });
    }
    return results.sort((a, b) => b.similarity - a.similarity);
  }

  function components(mask, w, h, weights, total) {
    const seen = new Uint8Array(w * h),
      q = new Int32Array(w * h),
      out = [];
    const floor = Math.max(3, w * h * 0.00022);
    let count = 0;
    for (let origin = 0; origin < mask.length; origin++) {
      if (!mask[origin] || seen[origin]) continue;
      let mass = 0,
        begin = 0,
        end = 1,
        x0 = w,
        y0 = h,
        x1 = 0,
        y1 = 0;
      q[0] = origin;
      seen[origin] = 1;
      while (begin < end) {
        const i = q[begin++],
          x = i % w,
          y = Math.floor(i / w);
        mass += weights[i];
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
        for (let yy = Math.max(0, y - 1); yy <= Math.min(h - 1, y + 1); yy++) {
          for (let xx = Math.max(0, x - 1); xx <= Math.min(w - 1, x + 1); xx++) {
            const j = yy * w + xx;
            if (mask[j] && !seen[j]) {
              seen[j] = 1;
              q[end++] = j;
            }
          }
        }
      }
      if (end < floor) continue;
      count++;
      out.push({
        x: pct(x0, w),
        y: pct(y0, h),
        width: pct(x1 - x0 + 1, w),
        height: pct(y1 - y0 + 1, h),
        area: round((100 * end) / (w * h), 3),
        share: round((100 * mass) / total),
      });
    }
    out.sort((a, b) => b.area - a.area);
    const regions = out.slice(0, 120);
    const shapes = new Map();
    for (const r of regions) {
      if (r.width < 3 || r.height < 3) continue;
      const k = Math.round(r.width / 2) + 'x' + Math.round(r.height / 2);
      if (!shapes.has(k)) shapes.set(k, []);
      shapes.get(k).push(r);
    }
    const repeats = [...shapes.values()]
      .filter((g) => g.length >= 2)
      .sort((a, b) => b.length - a.length)
      .slice(0, 4)
      .map((g) => {
        const xs = g.map((s) => s.x).sort((a, b) => a - b),
          ys = g.map((s) => s.y).sort((a, b) => a - b);
        const horizontal = xs.at(-1) - xs[0] > ys.at(-1) - ys[0];
        const coords = horizontal ? xs : ys;
        const pitch = median(coords.slice(1).map((v, i) => v - coords[i]));
        return {
          count: g.length,
          width: round(median(g.map((s) => s.width))),
          height: round(median(g.map((s) => s.height))),
          axis: horizontal ? 'x' : 'y',
          pitch: round(pitch),
        };
      });
    const anchors = [];
    for (const axis of ['x', 'y']) {
      const groups = [];
      const sorted = regions
        .filter((r) => r.area >= 0.1)
        .map((r) => r[axis])
        .sort((a, b) => a - b);
      for (const pos of sorted) {
        if (!groups.length || pos - groups.at(-1)[0] > 1.5) groups.push([]);
        groups.at(-1).push(pos);
      }
      for (const group of groups)
        if (group.length >= 2) anchors.push({ axis, at: round(median(group)), count: group.length });
    }
    anchors.sort((a, b) => b.count - a.count);
    const hierarchy = [...out].sort((a, b) => b.share - a.share).slice(0, 3);
    return { count, hierarchy, regions: regions.slice(0, 8), repeats, anchors: anchors.slice(0, 6) };
  }

  // Metadata is already reduced to declarations. Never include a source string, path or image.
  function hierarchy(runs) {
    const frequencies = new Map();
    const valid = runs.filter((t) => Number.isFinite(t.size) && t.size > 0 && t.size <= 100000);
    for (const run of valid) {
      const px = round(run.size, 1);
      if (!frequencies.has(px)) frequencies.set(px, []);
      frequencies.get(px).push(run);
    }
    function spacing(group, size) {
      const positioned = group.filter((t) => Number.isFinite(t.x) && Number.isFinite(t.y)).sort((a, b) => a.y - b.y);
      const differences = [];
      for (let i = 1; i < positioned.length; i++) {
        const a = positioned[i - 1],
          b = positioned[i];
        const d = b.y - a.y;
        if (Math.abs(b.x - a.x) <= 1.5 && d >= 0.75 * size && d <= 1.8 * size) differences.push(d);
      }
      return differences.length ? round(median(differences)) : null;
    }
    const levels = [...frequencies]
      .sort((a, b) => b[0] - a[0])
      .slice(0, 12)
      .map(([px, g]) => ({
        px,
        count: g.length,
        baselineStep: spacing(g, px),
        family: mode(g.map((s) => s.family).filter(Boolean)) || null,
        weight: mode(g.map((s) => s.weight).filter(Boolean)) || null,
        x: mode(g.map((s) => s.x).filter(Number.isFinite)) ?? null,
        anchor: mode(g.map((s) => s.anchor).filter(Boolean)) || null,
      }));
    const fills = runs.map((s) => s.color).filter((s) => /^#[0-9a-f]{6}$/i.test(s));
    return {
      runs: runs.length,
      levels,
      declaredFamilies: [...new Set(runs.map((r) => r.family).filter(Boolean))].slice(0, 16),
      declaredColor: mode(fills) || null,
      ratio: levels.length > 1 ? round(levels[0].px / Math.max(0.1, levels.at(-1).px)) : null,
    };
  }

  function analyzePixels({
    data,
    width,
    height,
    sourceWidth = width,
    sourceHeight = height,
    kind = 'image',
    textRuns = [],
    notes = [],
  }) {
    if (
      ![width, height].every((n) => Number.isInteger(n) && n >= 1) ||
      width * height > 1048576 ||
      !data ||
      data.length !== width * height * 4
    )
      throw Error('Expected RGBA pixels for a sample of at most 1 megapixel.');
    if (![sourceWidth, sourceHeight].every((n) => Number.isFinite(n) && n > 0))
      throw Error('Invalid source dimensions.');
    const { pixels, colors, background, edgeSupport } = sampleColors(data, width, height);
    const paper = rgb(background),
      mask = new Uint8Array(width * height),
      quadrants = [0, 0, 0, 0];
    const weights = new Float32Array(width * height);
    let mass = 0,
      mx = 0,
      my = 0;
    for (let i = 0; i < mask.length; i++) {
      const p = i * 3;
      const delta = Math.hypot(pixels[p] - paper[0], pixels[p + 1] - paper[1], pixels[p + 2] - paper[2]);
      if (delta <= 30) continue;
      mask[i] = 1;
      const x = ((i % width) + 0.5) / width,
        y = (Math.floor(i / width) + 0.5) / height;
      const weight = Math.sqrt(delta / 441.7);
      weights[i] = weight;
      mass += weight;
      mx += weight * x;
      my += weight * y;
      quadrants[(x >= 0.5 ? 1 : 0) + (y >= 0.5 ? 2 : 0)] += weight;
    }
    const spatial = projections(mask, width, height);
    const blocks = components(mask, width, height, weights, mass);
    blocks.periods = periods(pixels, width, height);
    const balance = mass
      ? {
          x: round((100 * mx) / mass),
          y: round((100 * my) / mass),
          quadrants: quadrants.map((q) => round((100 * q) / mass)),
        }
      : null;
    const typography = hierarchy(textRuns);
    const measured = {
      kind,
      width: sourceWidth,
      height: sourceHeight,
      sample: [width, height],
      colors,
      mask: { color: background, threshold: 30, borderSupport: edgeSupport },
      ...spatial,
      balance,
      blocks,
      typography,
    };
    const { inferred, dna } = suggest(measured);
    return { measured, inferred, dna, notes: [...notes] };
  }

  function roleColors(measured) {
    const { colors, typography, mask } = measured;
    const paper = mask.color;
    const candidates = colors.filter((c) => c.hex !== paper && c.coverage >= 0.08);
    const byInk = (c) => (contrast(paper, c.hex) - 1) * Math.min(1, Math.sqrt(c.coverage));
    const sampledInk = [...candidates].sort((a, b) => byInk(b) - byInk(a))[0]?.hex;
    const declared = typography.declaredColor?.toUpperCase();
    const seen = declared && candidates.some((c) => distance(rgb(c.hex), rgb(declared)) < 35);
    const ink = seen ? declared : sampledInk || V.readable(paper, paper);
    const chromatic = candidates
      .filter((c) => distance(rgb(c.hex), rgb(ink)) > 30)
      .sort((a, b) => chroma(b.hex) * Math.sqrt(b.coverage) - chroma(a.hex) * Math.sqrt(a.coverage));
    const signal = chromatic.find((c) => chroma(c.hex) > 24);
    const accent = signal?.hex || ink;
    const secondarySample = chromatic.find((c) => distance(rgb(c.hex), rgb(accent)) > 55 && chroma(c.hex) > 20);
    const secondary = secondarySample?.hex || mix(accent, paper, 0.5);
    return {
      palette: { paper, ink, accent, secondary },
      roleSource: {
        paper: 'border vote',
        ink: seen ? 'declared text fill' : sampledInk ? 'sample contrast' : 'contrast fallback',
        accent: signal ? 'sample chroma' : 'ink fallback',
        secondary: secondarySample ? 'sample chroma' : 'generated tint',
      },
      contrast: round(contrast(ink, paper), 3),
    };
  }

  function suggest(m) {
    const { palette, roleSource, contrast } = roleColors(m);
    const { levels } = m.typography;
    const head = levels[0];
    const face = (head?.family || m.typography.declaredFamilies[0] || '').toLowerCase().split(',')[0];
    const family = /mono|courier|consolas/.test(face)
      ? 'mono'
      : /georgia|times|garamond|baskerville|^serif/.test(face)
        ? 'serif'
        : /verdana|trebuchet/.test(face)
          ? 'humanist'
          : 'sans';
    const weight = head?.weight && head.weight < 600 ? 400 : 700;
    const short = Math.min(m.width, m.height);
    const leading = head?.baselineStep && head.px > 0 ? round(clamp(head.baselineStep / head.px, 0.88, 1.3)) : 0.95;
    const scale = head ? round(clamp(head.px / short / 0.19, 0.6, 1.4)) : 1;
    const margin = m.balance ? round(clamp(m.inset, 3, 12), 1) : 6;
    const alignment = head?.anchor === 'middle' ? 'center' : head?.anchor === 'end' ? 'right' : 'left';
    const gaps = m.columnGaps.filter((g) => g.start + g.width / 2 > 12 && g.start + g.width / 2 < 88);
    const columns = Math.min(6, 1 + gaps.length);
    const rhythm = m.blocks.periods[0];
    const repetition = m.blocks.repeats.find((r) => r.count >= 3 && r.width >= 8 && r.height >= 8);
    const rowCut = m.rowGaps.find((g) => g.start + g.width / 2 > 31 && g.start + g.width / 2 < 70 && g.width >= 4);
    const focus = m.blocks.regions[0];
    const center = focus && Math.abs(focus.x + focus.width / 2 - 50) < 8;
    let structure = 'split',
      reason = 'Default two-part composition';
    if (rhythm) {
      structure = 'modular';
      reason = 'Periodic vertical edges across a wide band';
    } else if (
      alignment === 'center' ||
      (!head && center && Math.abs((m.balance?.x ?? 0) - 50) < 6 && columns === 1)
    ) {
      structure = 'center';
      reason = head ? 'Centered display text' : 'Central component and balanced mass';
    } else if (repetition && repetition.axis === 'x' && repetition.pitch > 8) {
      structure = 'modular';
      reason = 'Repeated shapes across the horizontal axis';
    } else if (rowCut && rowCut.width >= 10 && rowCut.start < 56) {
      structure = 'stack';
      reason = 'A wide horizontal separation across the central band';
    } else if (gaps.length >= 2 && gaps.filter((g) => g.width > 4).length >= 2) {
      structure = 'columns';
      reason = 'Several vertical clearances in the central band';
    } else if (head?.x >= 34 && head?.x < 63 && alignment === 'left') {
      structure = 'rail';
      reason = 'Display text begins late in the frame';
    } else if (rowCut && columns < 2) {
      structure = 'stack';
      reason = 'Horizontal whitespace divides the frame';
    } else if (!head && m.balance && m.balance.x < 40) {
      structure = 'rail';
      reason = 'Contrast mass lies on the left';
    }
    if (structure === 'split' && gaps.length) reason = 'A central vertical clearance';
    const gap = round(
      clamp(
        gaps.length
          ? ((median(gaps.map((g) => g.width)) * m.width) / short) * 0.5
          : rowCut
            ? ((rowCut.width * m.height) / short) * 0.5
            : 3,
        1,
        7
      ),
      1
    );
    const motif = rhythm
      ? 'blocks'
      : repetition
        ? repetition.count > 7
          ? 'weave'
          : 'blocks'
        : structure === 'stack'
          ? 'tide'
          : structure === 'center'
            ? 'petals'
            : m.edgeDensity > 8
              ? 'terrain'
              : m.whitespace > 82
                ? 'orbits'
                : 'coil';
    const density = clamp(Math.round(12 + 4 * m.edgeDensity + (100 - m.whitespace) / 3), 8, 90);
    const dna = V.validateDNA({
      version: 1,
      palette,
      layout: { structure, margin, gap, align: alignment },
      type: { family, weight, scale, leading },
      art: { motif, density, scale: 0.96, rotation: 0 },
    });
    const caution = [];
    if (m.mask.borderSupport < 55) caution.push('Mixed edges make the background estimate uncertain.');
    if (!m.balance) caution.push('No foreground above the mask threshold. Geometry uses defaults.');
    if (!m.typography.declaredFamilies.length) caution.push('No declared typeface. The output font is a suggestion.');
    if (m.whitespace < 10) caution.push('Dense foreground. Column and margin estimates may be unstable.');
    return { dna, inferred: { columns, structure, reason, alignment, roleSource, contrast, caution } };
  }

  function combine(reports) {
    if (!reports.length || reports.length > 6) throw Error('Choose between one and six references.');
    const designs = reports.map((r) => V.validateDNA(r.dna));
    // Choose one coherent palette by minimizing total distance to the others.
    const costs = designs.map((d) =>
      designs.reduce(
        (a, b) => a + Object.keys(d.palette).reduce((s, k) => s + distance(rgb(d.palette[k]), rgb(b.palette[k])), 0),
        0
      )
    );
    const paletteIndex = costs.indexOf(Math.min(...costs));
    const dna = V.validateDNA(designs[paletteIndex]);
    for (const group of ['layout', 'type', 'art']) {
      for (const key of Object.keys(dna[group])) {
        const values = designs.map((d) => d[group][key]);
        dna[group][key] =
          typeof values[0] === 'number' && key !== 'weight'
            ? round(median(values), key === 'density' ? 0 : 2)
            : mode(values);
      }
    }
    const agreement = designs.filter((d) => d.layout.structure === dna.layout.structure).length;
    return {
      dna: V.validateDNA(dna),
      paletteIndex,
      agreement,
      count: reports.length,
      whitespace: round(median(reports.map((r) => r.measured.whitespace))),
    };
  }
  Object.assign(V, { analyzePixels, suggest, combine });
})((globalThis.VisualDNA ||= {}));
