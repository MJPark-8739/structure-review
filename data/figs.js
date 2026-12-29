// 개념도를 그리는 작은 도구. 좌표계는 모두 320 x 190.
// 색: k 구조물, r 하중, b 응답(응력도·모멘트·처짐), g 치수와 보조선
const FIG = (() => {
  const C = { k: 'var(--st)', r: 'var(--ld)', b: 'var(--rs)', g: 'var(--mu)', w: 'var(--pg)' };
  const n = v => Math.round(v * 10) / 10;
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  // _x 아래첨자, ^x 위첨자
  const sub = s => esc(s).replace(/([_^])(\{[^}]*\}|.)/g, (m, a, b) =>
    `<tspan dy="${a === '_' ? 4 : -5}" font-size=".72em">${b.replace(/[{}]/g, '')}</tspan><tspan dy="${a === '_' ? -4 : 5}">&#8203;</tspan>`);
  const l = (x1, y1, x2, y2, c = 'k', w = 2.5, d = '') =>
    `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" stroke="${C[c]}" stroke-width="${w}"${d ? ` stroke-dasharray="${d}"` : ''}/>`;
  const p = (d, c = 'k', w = 2.5, f = 'none', da = '') =>
    `<path d="${d}" stroke="${c ? C[c] : 'none'}" stroke-width="${w}" fill="${f}" stroke-linejoin="round"${da ? ` stroke-dasharray="${da}"` : ''}/>`;
  const t = (x, y, s, c = 'k', z = 13, an = 'middle') =>
    `<text x="${n(x)}" y="${n(y)}" fill="${C[c]}" font-size="${z}" text-anchor="${an}">${sub(s)}</text>`;
  const a = (x1, y1, x2, y2, c = 'r', w = 2, z = 9) => {
    const g = Math.atan2(y2 - y1, x2 - x1), q = e => `${n(x2 - z * Math.cos(g + e))},${n(y2 - z * Math.sin(g + e))}`;
    return l(x1, y1, x2 - z * .7 * Math.cos(g), y2 - z * .7 * Math.sin(g), c, w) + `<polygon points="${n(x2)},${n(y2)} ${q(.42)} ${q(-.42)}" fill="${C[c]}"/>`;
  };
  const aa = (x1, y1, x2, y2, c = 'g', w = 1.5, z = 7) => { const mx = (x1 + x2) / 2, my = (y1 + y2) / 2; return a(mx, my, x2, y2, c, w, z) + a(mx, my, x1, y1, c, w, z); };
  const dot = (x, y, r = 3.5, c = 'k') => `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="${C[c]}"/>`;
  const cir = (x, y, r, c = 'k', w = 2, f = 'none', d = '') => `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" stroke="${c ? C[c] : 'none'}" stroke-width="${w}" fill="${f}"${d ? ` stroke-dasharray="${d}"` : ''}/>`;
  const hin = (x, y, r = 4.5) => cir(x, y, r, 'k', 2, 'var(--pg)');
  const rc = (x, y, w, h, f = 'var(--ti)', c = 'k', sw = 2) => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${f}" stroke="${c ? C[c] : 'none'}" stroke-width="${sw}"/>`;
  const hat = (x, y, w = 28) => { let s = l(x - w / 2, y, x + w / 2, y, 'k', 2); for (let i = -w / 2 + 4; i <= w / 2; i += 6) s += l(x + i, y, x + i - 5, y + 6, 'g', 1.2); return s; };
  const pin = (x, y, s = 13) => p(`M${x} ${y}l${-s * .7} ${s}h${s * 1.4}z`, 'k', 2, 'var(--pg)') + hat(x, y + s);
  const rol = (x, y, r = 6) => cir(x, y + r, r, 'k', 2, 'var(--pg)') + hat(x, y + 2 * r + 1);
  // d: 벽이 붙는 쪽. l 왼쪽, r 오른쪽, b 아래, t 위
  const fix = (x, y, h = 44, d = 'l') => {
    let s = ''; const v = d === 'l' || d === 'r';
    s += v ? l(x, y - h / 2, x, y + h / 2, 'k', 3) : l(x - h / 2, y, x + h / 2, y, 'k', 3);
    for (let i = -h / 2 + 3; i <= h / 2; i += 7) s += d === 'l' ? l(x, y + i, x - 7, y + i + 6, 'g', 1.2) : d === 'r' ? l(x, y + i, x + 7, y + i - 6, 'g', 1.2) : d === 'b' ? l(x + i, y, x + i - 6, y + 7, 'g', 1.2) : l(x + i, y, x + i + 6, y - 7, 'g', 1.2);
    return s;
  };
  const udl = (x1, x2, y, h = 20, k = 7, c = 'r') => { let s = l(x1, y - h, x2, y - h, c, 1.8); for (let i = 0; i < k; i++) { const x = x1 + (x2 - x1) * i / (k - 1); s += a(x, y - h, x, y - 1, c, 1.5, 6); } return s; };
  const dm = (x1, x2, y, s) => l(x1, y - 5, x1, y + 5, 'g', 1.2) + l(x2, y - 5, x2, y + 5, 'g', 1.2) + (Math.abs(x2 - x1) > 22 ? aa(x1, y, x2, y, 'g', 1.2, 6) : l(x1, y, x2, y, 'g', 1.2)) + t((x1 + x2) / 2, y - 6, s, 'g', 12);
  const dv = (y1, y2, x, s, side = 1) => l(x - 5, y1, x + 5, y1, 'g', 1.2) + l(x - 5, y2, x + 5, y2, 'g', 1.2) + (Math.abs(y2 - y1) > 22 ? aa(x, y1, x, y2, 'g', 1.2, 6) : l(x, y1, x, y2, 'g', 1.2)) + t(x + 8 * side, (y1 + y2) / 2 + 4, s, 'g', 12, side > 0 ? 'start' : 'end');
  // 회전 화살표. f, e는 시작과 끝 각도(도), e > f면 시계방향
  const mo = (x, y, r = 16, f = -200, e = 20, c = 'r', w = 2) => {
    const R = Math.PI / 180, P = q => [x + r * Math.cos(q * R), y + r * Math.sin(q * R)], s = Math.sign(e - f), [x1, y1] = P(f), [x2, y2] = P(e), [ax, ay] = P(e - s * 400 / r);
    const g = Math.atan2(y2 - ay, x2 - ax), q = k => `${n(x2 - 8 * Math.cos(g + k))},${n(y2 - 8 * Math.sin(g + k))}`, [xe, ye] = P(e - s * 200 / r);
    return p(`M${n(x1)} ${n(y1)}A${r} ${r} 0 ${Math.abs(e - f) > 180 ? 1 : 0} ${s > 0 ? 1 : 0} ${n(xe)} ${n(ye)}`, c, w) + `<polygon points="${n(x2)},${n(y2)} ${q(.45)} ${q(-.45)}" fill="${C[c]}"/>`;
  };
  const sp = (x1, y1, x2, y2, c = 'k', k = 5, w = 6) => {
    const L = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / L, uy = (y2 - y1) / L, P = (s, o) => `${n(x1 + ux * s - uy * o)} ${n(y1 + uy * s + ux * o)}`; let d = `M${n(x1)} ${n(y1)}L${P(L * .15, 0)}`;
    for (let i = 0; i < k * 2; i++) d += `L${P(L * .15 + L * .7 * (i + .5) / (k * 2), i % 2 ? -w : w)}`; return p(d + `L${P(L * .85, 0)}L${n(x2)} ${n(y2)}`, c, 2);
  };
  const ax = (x, y, w, h, xl = '', yl = '') => a(x, y, x + w, y, 'g', 1.5, 7) + a(x, y, x, y - h, 'g', 1.5, 7) + t(x + w - 2, y + 15, xl, 'g', 12, 'end') + t(x + 7, y - h + 9, yl, 'g', 12, 'start');
  const hs = (x, y, b = 60, h = 90, tf = 9, tw = 6, f = 'var(--ti)', c = 'k') =>
    p(`M${x - b / 2} ${y - h / 2}h${b}v${tf}h${-(b - tw) / 2}v${h - 2 * tf}h${(b - tw) / 2}v${tf}h${-b}v${-tf}h${(b - tw) / 2}v${-(h - 2 * tf)}h${-(b - tw) / 2}z`, c, 2, f);
  // 점들을 지나는 부드러운 곡선
  const cv = (pts, c = 'b', w = 2.5, f = 'none', da = '', tail = '') => {
    let d = `M${pts[0]}`; for (let i = 0; i < pts.length - 1; i++) { const a0 = pts[i - 1] || pts[i], b0 = pts[i], c0 = pts[i + 1], d0 = pts[i + 2] || c0; d += `C${n(b0[0] + (c0[0] - a0[0]) / 6)} ${n(b0[1] + (c0[1] - a0[1]) / 6)} ${n(c0[0] - (d0[0] - b0[0]) / 6)} ${n(c0[1] - (d0[1] - b0[1]) / 6)} ${c0[0]} ${c0[1]}`; } return p(d + tail, c, w, f, da);
  };
  // 함수 그래프: x1..x2 구간을 k등분
  const fn = (f, x1, x2, k = 24) => Array.from({ length: k + 1 }, (_, i) => { const x = x1 + (x2 - x1) * i / k; return [n(x), n(f(x))]; });
  const svg = (body, label = '') => `<svg viewBox="0 0 320 190" role="img" aria-label="${esc(label).replace(/"/g, '&quot;')}">${body}</svg>`;
  const T = 'var(--ti)', B = 'var(--bf)', R = 'var(--rf)', K = 'var(--st)';
  return { l, p, t, a, aa, dot, cir, hin, rc, hat, pin, rol, fix, udl, dm, dv, mo, sp, ax, hs, cv, fn, svg, T, B, R, K };
})();
