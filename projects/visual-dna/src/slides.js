/* Read a bounded subset of OOXML. Only embedded still pictures can contribute media pixels. */
(function (V) {
  'use strict';
  const one = (node, name) => node?.getElementsByTagNameNS('*', name)[0];
  const direct = (node, name) => [...(node?.children || [])].find((x) => x.localName === name);
  const attr = (node, key) => node?.getAttribute(key);
  const num = (node, key, fallback = 0) => {
    const n = Number(attr(node, key));
    return Number.isFinite(n) && Math.abs(n) < 1e10 ? n : fallback;
  };
  const color = (node) => {
    const value = attr(one(node, 'srgbClr'), 'val') || attr(one(node, 'sysClr'), 'lastClr');
    return /^[a-f0-9]{6}$/i.test(value || '') ? '#' + value.toUpperCase() : null;
  };
  const px = (emu) => emu / 9525;

  async function readSlides(buffer, limit = 6) {
    if (limit < 1) throw Error('At most six reference pages can be analyzed together.');
    const zip = V.openSlidesZip(buffer);
    const get = async (name) => {
      const source = await zip.read(name);
      return source ? V.parseXML(source) : null;
    };
    const pres = await get('ppt/presentation.xml');
    if (!pres) throw Error('Expected an unencrypted PowerPoint presentation.');
    const rels = await get('ppt/_rels/presentation.xml.rels');
    const size = one(pres, 'sldSz');
    const w = px(num(size, 'cx')),
      h = px(num(size, 'cy'));
    if (!(w > 0 && h > 0 && w / h < 60 && h / w < 60)) throw Error('Invalid PowerPoint dimensions.');
    const relationships = new Map();
    for (const rel of rels?.documentElement.children || []) {
      if (attr(rel, 'TargetMode') === 'External') continue;
      const match = attr(rel, 'Target')?.match(/^(?:\/?ppt\/)?(slides\/slide\d+\.xml)$/);
      if (match) relationships.set(attr(rel, 'Id'), 'ppt/' + match[1]);
    }
    const ids = [...(one(pres, 'sldIdLst')?.children || [])].map((n) => attr(n, 'r:id'));
    let paths = ids.map((id) => relationships.get(id)).filter(Boolean);
    if (!paths.length && !rels)
      paths = zip.names
        .filter((s) => /^ppt\/slides\/slide\d+\.xml$/.test(s))
        .sort((a, b) => parseInt(a.match(/\d+/)[0]) - parseInt(b.match(/\d+/)[0]));
    if (!paths.length) throw Error('No supported slide pages were found.');
    const theme = await get('ppt/theme/theme1.xml'),
      scheme = one(theme, 'clrScheme');
    const colors = Object.create(null);
    for (const item of scheme?.children || []) colors[item.localName] = color(item);
    Object.assign(colors, { bg1: colors.lt1, bg2: colors.lt2, tx1: colors.dk1, tx2: colors.dk2 });
    function fill(node) {
      const solid = direct(node, 'solidFill');
      return color(solid) || colors[attr(one(solid, 'schemeClr'), 'val')] || null;
    }
    const slides = [],
      decoded = new Map(),
      budget = { remaining: 24000000 };
    async function picturesFor(root, path) {
      const pictures = [...root.getElementsByTagNameNS('*', 'pic')];
      const lookup = new Map();
      if (!pictures.length) return lookup;
      const links = await get(path.replace('slides/', 'slides/_rels/') + '.rels');
      const targets = new Map();
      for (const r of links?.documentElement.children || []) {
        if (attr(r, 'TargetMode') === 'External' || !attr(r, 'Type')?.endsWith('/image')) continue;
        const part = attr(r, 'Target')?.match(/^(?:\.\.\/|\/?ppt\/)(media\/[a-z0-9_.-]+\.(?:png|jpe?g|webp))$/i);
        if (part) targets.set(attr(r, 'Id'), 'ppt/' + part[1]);
      }
      for (const pic of pictures.slice(0, 16)) {
        const part = targets.get(attr(one(pic, 'blip'), 'r:embed'));
        if (!part) continue;
        if (!decoded.has(part)) {
          try {
            const bytes = await zip.image(part);
            decoded.set(part, bytes ? await V.picturePreview(bytes, budget) : null);
          } catch {
            decoded.set(part, null);
          }
        }
        if (decoded.get(part)) lookup.set(pic, decoded.get(part));
      }
      return lookup;
    }
    for (const path of paths.slice(0, limit)) {
      const root = await get(path);
      if (!root) throw Error('A referenced page is missing from the slide archive.');
      const notes = ['Simplified slide preview. Masters, cropping, charts, effects and text wrapping may differ.'];
      if (paths.length > limit) notes.push('Only the first ' + limit + ' pages were included.');
      const pictureData = await picturesFor(root, path),
        pictures = [];
      const nodes = [V.rect(0, 0, w, h, fill(one(root, 'bgPr')) || '#FFFFFF')],
        textRuns = [];
      let omitted = 0,
        count = 0;
      function walk(group, frame, depth = 0) {
        if (depth > 16) throw Error('Slide contains too many nested groups.');
        for (const shape of group?.children || []) {
          if (++count > 2000) throw Error('Too many objects on this slide.');
          const tag = shape.localName;
          if (tag === 'grpSpPr' || tag === 'nvGrpSpPr') continue;
          if (tag !== 'grpSp' && tag !== 'sp' && tag !== 'pic') {
            omitted++;
            continue;
          }
          const style = direct(shape, tag === 'grpSp' ? 'grpSpPr' : 'spPr');
          const xf = direct(style, 'xfrm'),
            off = direct(xf, 'off'),
            ext = direct(xf, 'ext');
          const x = frame.x + px(num(off, 'x')) * frame.sx,
            y = frame.y + px(num(off, 'y')) * frame.sy;
          const width = px(num(ext, 'cx')) * frame.sx,
            height = px(num(ext, 'cy')) * frame.sy;
          if (tag === 'grpSp') {
            const child = direct(xf, 'chOff'),
              dims = direct(xf, 'chExt');
            const sx = width / px(num(dims, 'cx')),
              sy = height / px(num(dims, 'cy'));
            if (sx > 0 && sy > 0 && Number.isFinite(sx + sy)) {
              walk(shape, { x: x - px(num(child, 'x')) * sx, y: y - px(num(child, 'y')) * sy, sx, sy }, depth + 1);
            } else omitted++;
            continue;
          }
          const body = direct(shape, 'txBody');
          const visibleBox = width > 0 && height > 0 && [x, y, width, height].every((v) => Math.abs(v) < 1e6);
          if (tag === 'pic') {
            const png = pictureData.get(shape);
            if (visibleBox && png) {
              const id = 'picture' + pictures.length;
              pictures.push({ x, y, width, height, png, id });
              nodes.push(V.el('g', { id }));
            } else omitted++;
            continue;
          }
          const bg = fill(style);
          if (bg && visibleBox) {
            const geom = attr(direct(style, 'prstGeom'), 'prst');
            if (geom === 'ellipse')
              nodes.push(
                V.el('ellipse', { cx: x + width / 2, cy: y + height / 2, rx: width / 2, ry: height / 2, fill: bg })
              );
            else nodes.push(V.rect(x, y, width, height, bg));
          }
          if (!body) continue;
          if (!visibleBox) omitted++;
          const bodyProps = direct(body, 'bodyPr');
          let top = y + px(num(bodyProps, 'tIns'));
          for (const p of [...body.children].filter((n) => n.localName === 'p')) {
            const pPr = direct(p, 'pPr'),
              defaults = direct(pPr, 'defRPr');
            const anchor = { ctr: 'middle', r: 'end', l: 'start' }[attr(pPr, 'algn')] || null;
            const start =
              x + (anchor === 'middle' ? width / 2 : anchor === 'end' ? width : px(num(bodyProps, 'lIns')));
            const parts = [];
            let max = 0;
            for (const r of [...p.children].filter((n) => ['r', 'fld'].includes(n.localName))) {
              const value = direct(r, 't')?.textContent;
              if (!value) continue;
              const props = direct(r, 'rPr');
              const points = (num(props, 'sz') || num(defaults, 'sz')) / 100;
              const size = points > 0 && points <= 4000 ? (points * 4) / 3 : null;
              const latin = attr(direct(props, 'latin'), 'typeface') || attr(direct(defaults, 'latin'), 'typeface');
              const family = latin && !latin.startsWith('+') && latin.length < 140 ? latin : null;
              const bold = attr(props, 'b') ?? attr(defaults, 'b');
              const weight = bold === null || bold === undefined ? null : ['true', '1'].includes(bold) ? 700 : 400;
              const ink = fill(props) || fill(defaults);
              textRuns.push({
                family,
                weight,
                size,
                color: ink,
                anchor,
                y: visibleBox && size ? V.round(top + size * 0.9) : null,
                x: visibleBox ? V.round((start / w) * 100) : null,
              });
              max = Math.max(max, size || 22);
              parts.push(
                V.el(
                  'tspan',
                  {
                    'font-family': family || 'sans-serif',
                    'font-size': size || 22,
                    'font-weight': weight || 400,
                    fill: ink || '#202020',
                  },
                  [value]
                )
              );
            }
            if (parts.length && visibleBox) {
              nodes.push(V.el('text', { x: start, y: top + max * 0.9, 'text-anchor': anchor || 'start' }, parts));
              top += max * 1.2;
            }
          }
        }
      }
      walk(one(root, 'spTree'), { x: 0, y: 0, sx: 1, sy: 1 });
      if (omitted) notes.push(omitted + ' unsupported or unpositioned objects omitted from the preview.');
      if (nodes.length === 1)
        notes.push('No visible supported shapes. Use a PNG of this slide to measure its layout.');
      const svg = V.serialize(
        V.el(
          'svg',
          {
            xmlns: 'http://www.w3.org/2000/svg',
            width: w,
            height: h,
            viewBox: '0 0 ' + V.round(w) + ' ' + V.round(h),
          },
          nodes
        )
      );
      slides.push({ svg, notes, textRuns, pictures });
    }
    return slides;
  }

  Object.assign(V, { readSlides });
})((globalThis.VisualDNA ||= {}));
