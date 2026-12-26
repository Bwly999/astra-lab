/* Twelve authored studies. A preset is a curated recipe, separate from the measured report. */
(function (V) {
  'use strict';
  const briefs = {
    exhibition: {
      kicker: 'FIELDWORK STUDIO',
      edition: 'EXHIBITION  /  01',
      title: 'Phase\nShift',
      summary: 'An exhibition of sound, light and motion in contemporary art.',
      facts: [
        { label: 'DATES', value: '12–18 June 2027' },
        { label: 'LOCATION', value: 'Studio 04, Bristol' },
        { label: 'ADMISSION', value: 'Free entry' },
      ],
    },
    research: {
      kicker: 'OCEAN OBSERVATORY',
      edition: 'FIELD NOTE  /  27',
      title: 'Canopy drift',
      summary: 'Mapping the movement of floating kelp through coastal currents.',
      facts: [
        { label: 'STATIONS', value: '24 transects' },
        { label: 'STUDY PERIOD', value: 'Apr–Sep 2026' },
        { label: 'SAMPLES', value: '1,082 records' },
      ],
    },
    workshop: {
      kicker: 'PRINT ROOM',
      edition: 'WORKSHOP  /  03',
      title: 'Ink on paper',
      summary: 'Make a two-color edition with hand-cut stencils and found materials.',
      facts: [
        { label: 'WHEN', value: 'Friday, 14:00' },
        { label: 'WHERE', value: 'East Hall' },
        { label: 'PLACES', value: '12 seats' },
      ],
    },
    bilingual: {
      kicker: '小型出版计划',
      edition: 'OPEN CALL  /  08',
      title: '城市回声\nCity Echoes',
      summary: '记录街角的微小声音。A listening journal for everyday places.',
      facts: [
        { label: '日期 · DATE', value: '2027 年 4 月 8 日' },
        { label: '地点 · PLACE', value: '南岸工作室' },
        { label: '报名 · JOIN', value: '免费预约' },
      ],
    },
  };
  const rows = [
    [
      'signal',
      'Signal',
      'Tone\nIndex',
      'F7F4EA 161616 FA4C1C FF9D61',
      'split',
      6.8,
      2.8,
      'left',
      'sans',
      700,
      1.05,
      'coil',
      55,
      1,
      0,
    ],
    [
      'nocturne',
      'Nocturne',
      'After\nhours',
      '191B36 EBF0FF B7A4FF 5274FA',
      'rail',
      7,
      3,
      'left',
      'serif',
      400,
      1.03,
      'orbits',
      30,
      0.96,
      -15,
    ],
    [
      'grove',
      'Grove',
      'Fieldnotes',
      'DDE9D4 143F30 176647 91A563',
      'stack',
      6.4,
      3,
      'left',
      'serif',
      400,
      1,
      'terrain',
      22,
      1.09,
      2,
    ],
    [
      'parcel',
      'Parcel',
      'Unit\nPlay',
      'FFD846 161713 283CB6 F55722',
      'modular',
      5,
      1.5,
      'left',
      'sans',
      700,
      0.98,
      'blocks',
      24,
      1.05,
      0,
    ],
    [
      'bloom',
      'Bloom',
      'In flower',
      'F8D8E9 5A1230 C93060 F2659A',
      'center',
      6.2,
      2,
      'center',
      'serif',
      400,
      0.93,
      'petals',
      32,
      0.97,
      15,
    ],
    [
      'current',
      'Current',
      'Flux\nmode',
      '153FC4 F4F8FF A3EFFF 438AF7',
      'split',
      5.6,
      2.5,
      'left',
      'sans',
      700,
      1.12,
      'tide',
      44,
      0.96,
      -12,
    ],
    [
      'frame',
      'Frame',
      'Alloy',
      'E5E2DC 272C28 434642 B5B9B4',
      'columns',
      6.4,
      3,
      'left',
      'mono',
      700,
      0.83,
      'steps',
      47,
      1,
      0,
    ],
    [
      'sol',
      'Sol',
      'Solar\ncycle',
      'C63C20 FFF1CF FADB76 F9AD57',
      'rail',
      6,
      3.6,
      'left',
      'humanist',
      700,
      1.1,
      'rays',
      47,
      1.02,
      0,
    ],
    [
      'relay',
      'Relay',
      'Wire\nworks',
      '101E1B CBF7D3 B8F34F 2A8665',
      'stack',
      5,
      3,
      'left',
      'mono',
      400,
      0.9,
      'ribbon',
      36,
      1,
      0,
    ],
    [
      'stitch',
      'Stitch',
      'Warp',
      'F8F0DD 302944 E65E26 6542AF',
      'modular',
      7,
      2,
      'left',
      'humanist',
      700,
      0.86,
      'weave',
      21,
      1,
      0,
    ],
    [
      'echo',
      'Echo',
      'Soft light',
      'E6E3FF 2E205F 3732A8 9F7BF1',
      'columns',
      5.5,
      2,
      'left',
      'serif',
      400,
      1,
      'lenses',
      48,
      1.07,
      7,
    ],
    [
      'fold',
      'Fold',
      'Angle',
      'E8F4F1 0E3243 197F9F 00BEA4',
      'center',
      6.5,
      1.8,
      'center',
      'sans',
      700,
      0.93,
      'fans',
      38,
      1.08,
      0,
    ],
  ];
  const samples = rows.map(
    ([
      id,
      name,
      title,
      colors,
      structure,
      margin,
      gap,
      align,
      family,
      weight,
      scale,
      motif,
      density,
      artScale,
      rotation,
    ]) => {
      const [paper, ink, accent, secondary] = colors.split(' ').map((c) => '#' + c);
      const dna = V.validateDNA({
        version: 1,
        palette: { paper, ink, accent, secondary },
        layout: { structure, margin, gap, align },
        type: { family, weight, scale, leading: 0.93 },
        art: { motif, density, scale: artScale, rotation },
      });
      return { id, name, title, dna };
    }
  );

  // Independent reference plates use only circles, rules and rectangles.
  // No line of the renderer reads SVG paths or text from these plates.
  function referenceSVG(index) {
    const { dna, title } = samples[index];
    const { paper, ink, accent: a, secondary: b } = dna.palette;
    const { structure, margin, align } = dna.layout;
    const { family, weight } = dna.type;
    const m = Math.round(margin * 7.5),
      w = 1200 - 2 * m;
    const nodes = [V.rect(0, 0, 1200, 750, paper)];
    const text = (x, y, value, size, face = 'sans', bold = 700, anchor = 'start') =>
      nodes.push(
        V.el(
          'text',
          {
            x,
            y,
            'font-size': size,
            'font-family': V.fonts[face],
            'font-weight': bold,
            'text-anchor': anchor,
            fill: ink,
          },
          [value]
        )
      );
    const panel = (x, y, width, height, variant) => {
      const n = 7 + (index % 5);
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1),
          color = i % 3 === 0 ? b : a;
        switch (variant % 4) {
          case 0: {
            const rr = Math.min(width * 0.47, height * 0.47) * (1 - u * 0.91);
            nodes.push(V.circle(x + width / 2 + u * width * 0.17, y + height / 2, rr, i % 2 ? paper : color));
            break;
          }
          case 1: {
            const h = height * (0.55 + 0.42 * Math.cos(u * Math.PI * 2 + 0.5));
            nodes.push(V.rect(x + (width * i) / n, y + (height - h) * 0.5, (width / n) * 0.82, h, color));
            break;
          }
          case 2:
            nodes.push(
              V.rect(x + i * width * 0.045, y + i * height * 0.04, width * 0.49, height * 0.53, color, {
                stroke: paper,
                'stroke-width': 5,
              })
            );
            break;
          case 3:
            nodes.push(
              V.circle(
                x + width * (0.1 + 0.8 * u),
                y + height * (0.5 + 0.23 * Math.sin(u * 6)),
                Math.min(width, height) * 0.18,
                color,
                { stroke: paper, 'stroke-width': 4 }
              )
            );
        }
      }
    };
    const year = String(10 + index);
    text(m, m + 25, 'COLOUR ARCHIVE', 22);
    text(1200 - m, m + 25, 'PLATE   /   ' + year, 20, 'mono', 400, 'end');
    const heading = (x, y, size, side = 'start', oneLine = false) => {
      const words = oneLine ? [title.replace('\n', ' ')] : title.split('\n');
      words.forEach((word, i) => text(x, y + i * size * 0.94, word, size, family, weight, side));
    };
    if (structure === 'split') {
      heading(m, 315, 160);
      panel(584, 120, 540, 470, index);
      text(m, 555, 'A study in rhythm and repetition.', 27, 'sans', 400);
    } else if (structure === 'rail') {
      panel(m, 114, 425, 472, index);
      heading(550, 303, 153);
      text(550, 553, 'Observations on light and space.', 25, 'sans', 400);
    } else if (structure === 'stack') {
      panel(m, 115, w, 255, index);
      heading(m, 548, 107, 'start', true);
      text(1200 - m, 550, 'Motion studies', 27, 'sans', 400, 'end');
    } else if (structure === 'modular') {
      heading(m, 264, 142, 'start', true);
      for (let i = 0; i < 4; i++) panel(m + (i * w) / 4, 335, w * 0.232, 250, index);
    } else if (align === 'center') {
      panel(320, 104, 560, 273, index);
      heading(600, 536, 122, 'middle');
      text(600, 590, 'Studies in symmetry', 27, 'serif', 400, 'middle');
    } else {
      heading(m, 350, 84);
      panel(480, 125, 380, 445, index);
      text(900, 332, 'Light and form', 28);
      text(900, 380, 'Series 12', 27, 'sans', 400);
    }
    nodes.push(V.rect(m, 616, w, 2, ink));
    text(m, 750 - m, 'DESIGN STUDIES', 20, 'mono', 400);
    text(600, 750 - m, '№ ' + year, 20, 'mono', 400, 'middle');
    text(1200 - m, 750 - m, 'VOL. 2', 20, 'mono', 400, 'end');
    return V.serialize(
      V.el('svg', { xmlns: 'http://www.w3.org/2000/svg', width: 1200, height: 750, viewBox: '0 0 1200 750' }, nodes)
    );
  }
  Object.assign(V, { samples, briefs, referenceSVG });
})((globalThis.VisualDNA ||= {}));
