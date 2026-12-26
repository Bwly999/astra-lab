/* Original geometric studies. The renderer never accepts source graphics. */
(function (V) {
  'use strict';
  const { round, mix } = V;
  const { cos, sin, PI } = Math;
  const tau = 2 * PI;
  const el = (tag, attrs, children = []) => ({ tag, attrs, children });
  const rect = (x, y, width, height, fill, other = {}) => el('rect', { x, y, width, height, fill, ...other });
  const circle = (cx, cy, r, fill, other = {}) => el('circle', { cx, cy, r, fill, ...other });
  const path = (d, fill, other = {}) => el('path', { d, fill, ...other });
  const rotate = (angle, x = 300, y = 300) => 'rotate(' + [round(angle), x, y].join(' ') + ')';
  const points = (pairs) => 'M' + pairs.map((p) => p.map((v) => round(v)).join(' ')).join('L');
  const series = (n, make) => Array.from({ length: n }, (_, i) => make(i, i / Math.max(1, n - 1)));
  const ring = (cx, cy, rx, ry, angle, fill, other = {}) =>
    el('ellipse', { cx, cy, rx, ry, fill, transform: rotate(angle, round(cx), round(cy)), ...other });

  function design(dna) {
    const { paper, ink, accent: a, secondary: b } = dna.palette;
    const n = dna.art.density;
    const line = (stroke, width) => ({ stroke, 'stroke-width': width });
    switch (dna.art.motif) {
      case 'coil': {
        // A continuous folded annulus. Each rib turns around its own centre.
        const rings = series(n, (i, t) => {
          const theta = -1.18 + t * 5.62;
          const cx = 298 + 160 * cos(theta) + 37 * sin(theta * 2);
          const cy = 296 + 178 * sin(theta);
          const rx = 104 + 33 * sin(2 * theta + 1.4);
          const ry = 64 + 39 * cos(3 * theta);
          return ring(cx, cy, rx, ry, (theta * 180) / PI + 32, mix(a, b, 0.22 * (1 - t)), line(paper, 1.4 + 43 / n));
        });
        return [el('g', { transform: 'translate(-13 -22) ' + rotate(-32) }, rings)];
      }
      case 'fans':
        return series(n, (i, t) => {
          const x = 24 + 552 * t,
            y = 66 + 113 * Math.sin(5.7 * t);
          return path('M40 528L' + round(x) + ' ' + round(y + 98) + 'L552 518Z', mix(a, b, t), line(paper, 100 / n));
        });
      case 'petals':
        return series(n, (i, t) =>
          ring(300, 300, 277, 58 + 38 * sin(4 * PI * t), (180 * i) / n, 'none', line(i % 5 === 0 ? b : a, 148 / n))
        );
      case 'terrain':
        return series(n, (i, t) => {
          const d = points(
            series(100, (j, u) => {
              const angle = tau * u;
              const radius = (233 - 222 * t) * (1 + 0.15 * sin(5 * angle + 5 * t) + 0.1 * cos(3 * angle + t));
              return [294 + 84 * t + radius * cos(angle), 300 + radius * sin(angle) - t * 46];
            })
          );
          return path(d + 'Z', 'none', line(mix(a, b, t), 104 / n));
        });
      case 'blocks': {
        const count = 2 + Math.floor(n / 21),
          size = 560 / count;
        const colors = [a, b, ink, a, ink, b, b];
        return series(count ** 2, (i) => {
          const x = (i % count) * size + 20,
            y = Math.floor(i / count) * size + 20;
          const fill = colors[(i * 3 + Math.floor(i / count) * 2) % colors.length];
          return el(
            'g',
            { transform: 'translate(' + round(x) + ' ' + round(y) + ') scale(' + round(size / 100, 5) + ')' },
            [
              path(
                [
                  'M0 0H100V100A100 100 0 0 1 0 0',
                  'M0 100A100 100 0 0 1 100 0V100Z',
                  'M0 0H100L0 100Z',
                  'M0 0H100V50A50 50 0 0 1 0 50Z',
                ][(i + Math.floor(i / count)) % 4],
                fill,
                { transform: rotate(90 * (i % 4), 50, 50) }
              ),
            ]
          );
        });
      }
      case 'rays':
        return series(n, (i, t) => {
          const theta = (tau * i) / n,
            gap = (tau / n) * 0.64;
          const radius = 243 + 37 * sin(9 * theta);
          return path(
            points([
              [300 + 54 * cos(theta), 300 + 54 * sin(theta)],
              [300 + radius * cos(theta + 0.37), 300 + radius * sin(theta + 0.37)],
              [300 + radius * cos(theta + 0.37 + gap), 300 + radius * sin(theta + 0.37 + gap)],
            ]) + 'Z',
            i % 4 === 0 ? b : a
          );
        });
      case 'ribbon':
        return series(n, (i, t) => {
          const y = 65 + 471 * t;
          const cy = 545 - 494 * t;
          return path(
            'M15 ' +
              round(y) +
              'C185 ' +
              round(y + 223 * sin(t * tau)) +
              ' 268 ' +
              round(cy - 142) +
              ' 365 ' +
              round(cy) +
              'S507 ' +
              round(552 - y) +
              ' 585 ' +
              round(y),
            'none',
            line(mix(a, b, t), 156 / n)
          );
        });
      case 'weave': {
        const count = Math.max(4, Math.floor(n / 5)),
          size = 560 / count;
        return series(count ** 2, (i) => {
          const x = 20 + (i % count) * size,
            y = 20 + Math.floor(i / count) * size;
          const angle = ((i % count) + Math.floor(i / count)) % 2;
          return rect(x, y + size * 0.15, size, size * 0.7, angle ? b : a, {
            rx: size * 0.32,
            transform: rotate(45 + angle * 90, round(x + size / 2), round(y + size / 2)),
          });
        });
      }
      case 'lenses':
        return series(Math.ceil(n / 3), (i, t) =>
          circle(300 + 130 * cos(t * 5.5), 300 + 130 * sin(t * 5.5), 156 - 124 * t, mix(a, b, t), line(paper, 2.5))
        );
      case 'steps':
        return series(Math.ceil(n / 3), (i, t) =>
          rect(34 + t * 252, 26 + t * 245, 276, 275, mix(a, b, t), {
            ...line(paper, 2),
            transform: rotate(12 * sin(t * 4)),
          })
        );
      case 'tide':
        return series(n, (i, t) =>
          path(
            points(
              series(81, (j, u) => [18 + u * 564, 115 + 361 * t + 73 * sin(7 * u + t * 4) + 29 * sin(17 * u - t * 3)])
            ),
            'none',
            line(mix(a, b, t), 165 / n)
          )
        );
      case 'orbits':
        return series(n, (i, t) =>
          ring(
            300,
            300 + sin(t * tau) * 54,
            277,
            115 + 60 * cos(t * tau),
            t * 132 - 74,
            'none',
            line(mix(a, b, t), 140 / n)
          )
        );
      default:
        throw Error('Unsupported motif.');
    }
  }
  function artwork(dna, box) {
    const { x, y, width, height } = box;
    const { rotation, scale } = dna.art;
    const transform = 'translate(300 300) rotate(' + rotation + ') scale(' + scale + ') translate(-300 -300)';
    return el(
      'svg',
      {
        x,
        y,
        width,
        height,
        viewBox: '0 0 600 600',
        preserveAspectRatio: 'none',
        overflow: 'hidden',
        'aria-hidden': 'true',
        'data-part': 'art',
      },
      [el('g', { transform }, design(dna))]
    );
  }
  function spark(x, y, size, color) {
    return el(
      'g',
      {
        transform: 'translate(' + round(x) + ' ' + round(y) + ') scale(' + round(size / 40, 5) + ')',
        'aria-hidden': 'true',
      },
      series(6, (i) => rect(-2.5, -20, 5, 40, color, { transform: rotate(30 * i, 0, 0) }))
    );
  }

  Object.assign(V, { el, rect, path, circle, artwork, spark });
})((globalThis.VisualDNA ||= {}));
