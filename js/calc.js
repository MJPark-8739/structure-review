/* 계산기. TI-Nspire CX II의 Scratchpad 계산 화면과 같은 방식으로 식을 넣어 보는 연습용 계산기다.
   이 앞부분(엔진)은 화면 없이 돈다: 글자를 식으로 읽고, 계산하고, 보여 줄 글과 수식으로 바꾼다.
   값의 종류: 정확한 분수 {n, d}(BigInt), 소수(number), 리스트 {l}, 행렬 {m}, 글 {s}, 참거짓, 함수 {f 매개변수, src 식} */
const CALC_ENGINE = (() => {
  class CalcError extends Error { constructor(code, info) { super(code); this.code = code; this.info = info; } }
  const fail = (code, info) => { throw new CalcError(code, info); };

  /* ── 수 하나 ── */
  const babs = x => x < 0n ? -x : x;
  const gcd = (a, b) => { a = babs(a); b = babs(b); while (b) [a, b] = [b, a % b]; return a; };
  const Q = (n, d = 1n) => { if (d === 0n) fail('div0'); if (d < 0n) { n = -n; d = -d; } const g = gcd(n, d); return g > 1n ? { n: n / g, d: d / g } : { n, d }; };
  const isQ = v => typeof v === 'object' && v !== null && typeof v.n === 'bigint';
  const isS = v => typeof v === 'number' || isQ(v);
  const isL = v => typeof v === 'object' && v !== null && Array.isArray(v.l);
  const isM = v => typeof v === 'object' && v !== null && Array.isArray(v.m);
  const isT = v => typeof v === 'object' && v !== null && typeof v.s === 'string';
  const bits = x => babs(x).toString(16).length * 4;
  const fl = v => { if (!isQ(v)) return v; const s = Math.max(bits(v.n), bits(v.d)) - 1000; return s > 0 ? Number(v.n >> BigInt(s)) / Number(v.d >> BigInt(s)) : Number(v.n) / Number(v.d); };
  const lim = q => bits(q.n) > 2400 || bits(q.d) > 2400 ? fl(q) : q;                 // 너무 길어진 분수는 소수로 넘긴다
  const chk = x => Number.isNaN(x) ? fail('domain') : Number.isFinite(x) ? x : fail('big');
  const add = (a, b) => isQ(a) && isQ(b) ? lim(Q(a.n * b.d + b.n * a.d, a.d * b.d)) : chk(fl(a) + fl(b));
  const sub = (a, b) => isQ(a) && isQ(b) ? lim(Q(a.n * b.d - b.n * a.d, a.d * b.d)) : chk(fl(a) - fl(b));
  const mul = (a, b) => isQ(a) && isQ(b) ? lim(Q(a.n * b.n, a.d * b.d)) : chk(fl(a) * fl(b));
  const div = (a, b) => { if (isQ(a) && isQ(b)) { if (!b.n) fail('div0'); return lim(Q(a.n * b.d, a.d * b.n)); } const y = fl(b); if (y === 0) fail('div0'); return chk(fl(a) / y); };
  const neg = a => isQ(a) ? { n: -a.n, d: a.d } : -a;
  const sgn = a => isQ(a) ? (a.n > 0n ? 1 : a.n < 0n ? -1 : 0) : Math.sign(a);
  const cmp = (a, b) => { if (isQ(a) && isQ(b)) { const x = a.n * b.d - b.n * a.d; return x > 0n ? 1 : x < 0n ? -1 : 0; } return Math.sign(fl(a) - fl(b)); };
  const isInt = a => isQ(a) ? a.d === 1n : Number.isInteger(a);
  const isqrt = n => { if (n < 2n) return n; let x = 1n << BigInt((bits(n) + 1) >> 1), y; for (;;) { y = (x + n / x) >> 1n; if (y >= x) return x; x = y; } };
  function pow(a, b) {
    if (isQ(b) && b.d === 1n) {                                                       // 정수 지수
      const e = b.n, k = babs(e);
      if (isQ(a)) {
        if (e === 0n) return Q(1n);
        if (k <= 4096n && (bits(a.n) + bits(a.d)) * Number(k) < 20000) {
          if (e < 0n && !a.n) fail('div0');
          return lim(e < 0n ? Q(a.d ** k, a.n ** k) : { n: a.n ** k, d: a.d ** k });
        }
      }
      const x = fl(a); if (x === 0 && e < 0n) fail('div0'); return chk(Math.pow(x, Number(e)));
    }
    const x = fl(a), y = fl(b);
    if (x < 0) {                                                                      // 음수의 분수 제곱은 분모가 홀수일 때만 실수다
      if (isQ(b) && b.d % 2n === 1n) { const r = Math.pow(-x, y); return chk(b.n % 2n === 0n ? r : -r); }
      fail('nonreal');
    }
    if (x === 0 && y < 0) fail('div0');
    if (isQ(a) && isQ(b) && b.d === 2n && b.n === 1n) return sqrt(a);
    return chk(Math.pow(x, y));
  }
  function sqrt(a) {
    if (sgn(a) < 0) fail('nonreal');
    if (isQ(a) && bits(a.n) < 2000 && bits(a.d) < 2000) { const p = isqrt(a.n), q = isqrt(a.d); if (p * p === a.n && q * q === a.d) return { n: p, d: q }; }
    return Math.sqrt(fl(a));
  }
  const toQ = x => { if (isQ(x)) return x; if (!Number.isInteger(x) || Math.abs(x) > 9e15) return null; return Q(BigInt(x)); };
  const intOf = (v, name) => { if (!isS(v) || !isInt(v)) fail('args', name); return isQ(v) ? Number(v.n) : v; };

  /* ── 리스트와 행렬 ── */
  const L = l => ({ l }), M = m => ({ m });
  const dims = a => [a.m.length, a.m[0].length];
  const map = (v, f) => isL(v) ? L(v.l.map(x => map(x, f))) : isM(v) ? M(v.m.map(r => r.map(x => map(x, f)))) : f(v);
  const exact = rows => rows.every(r => r.every(isQ));
  const floats = rows => rows.map(r => r.map(x => isS(x) ? fl(x) : fail('args')));
  const SC = { '+': add, '-': sub, '×': mul, '÷': div, '^': pow };
  function arith(op, a, b) {
    const dot = op[0] === '.' && op.length > 1; if (dot) op = op.slice(1);
    if (isS(a) && isS(b)) return SC[op](a, b);
    if (isL(a) || isL(b)) {
      if (isM(a) || isM(b)) fail('dim');
      if (isL(a) && isL(b)) { if (a.l.length !== b.l.length) fail('dim'); return L(a.l.map((x, i) => arith(op, x, b.l[i]))); }
      return isL(a) ? L(a.l.map(x => arith(op, x, b))) : L(b.l.map(x => arith(op, a, x)));
    }
    if (!(isM(a) || isS(a)) || !(isM(b) || isS(b))) fail('args');
    if (dot) {                                                                        // 점 연산: 칸마다
      if (isM(a) && isM(b)) { const [r, c] = dims(a), [r2, c2] = dims(b); if (r !== r2 || c !== c2) fail('dim'); return M(a.m.map((row, i) => row.map((x, j) => SC[op](x, b.m[i][j])))); }
      return isM(a) ? map(a, x => SC[op](x, b)) : map(b, x => SC[op](a, x));
    }
    if (op === '+' || op === '-') {
      if (!(isM(a) && isM(b))) fail('matnum');
      const [r, c] = dims(a), [r2, c2] = dims(b); if (r !== r2 || c !== c2) fail('dim');
      return M(a.m.map((row, i) => row.map((x, j) => SC[op](x, b.m[i][j]))));
    }
    if (op === '×') {
      if (isS(a)) return map(b, x => mul(a, x)); if (isS(b)) return map(a, x => mul(x, b));
      const [r, c] = dims(a), [r2, c2] = dims(b); if (c !== r2) fail('dim');
      return M(a.m.map(row => Array.from({ length: c2 }, (_, j) => row.reduce((s, x, k) => add(s, mul(x, b.m[k][j])), Q(0n)))));
    }
    if (op === '÷') { if (isM(a) && isS(b)) return map(a, x => div(x, b)); fail('matdiv'); }
    if (op === '^') {
      if (!isM(a) || !isS(b) || !isInt(b)) fail('args', '^');
      const [r, c] = dims(a); if (r !== c) fail('dim');
      let k = intOf(b), base = a; if (k < 0) { base = inverse(a); k = -k; }
      if (k > 512) fail('big');
      let out = identity(r, isQ(a.m[0][0])); for (; k; k >>= 1, base = k ? arith('×', base, base) : base) if (k & 1) out = arith('×', out, base);
      return out;
    }
    fail('args');
  }
  const identity = (n, ex = true) => M(Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => ex ? Q(i === j ? 1n : 0n) : +(i === j))));
  /* 가우스 소거. a는 n×(n+k) 덧붙인 행렬. 정확한 분수만 있으면 분수로, 아니면 소수로 부분 피벗을 쓴다. 풀 수 없으면 null */
  function eliminate(rows, n) {
    const ex = exact(rows), a = ex ? rows.map(r => r.slice()) : floats(rows), cols = a[0].length;
    let det = ex ? Q(1n) : 1, scale = 0;
    if (!ex) for (const r of a) for (let j = 0; j < n; j++) scale = Math.max(scale, Math.abs(r[j]));
    for (let c = 0; c < n; c++) {
      let p = -1;
      if (ex) { for (let i = c; i < n; i++) if (a[i][c].n) { p = i; break; } }
      else { let best = 1e-13 * scale; for (let i = c; i < n; i++) if (Math.abs(a[i][c]) > best) { best = Math.abs(a[i][c]); p = i; } }
      if (p < 0) return { det: ex ? Q(0n) : 0, x: null };
      if (p !== c) { [a[p], a[c]] = [a[c], a[p]]; det = neg(det); }
      const pv = a[c][c]; det = mul(det, pv);
      for (let j = c; j < cols; j++) a[c][j] = div(a[c][j], pv);
      for (let i = 0; i < n; i++) if (i !== c && sgn(a[i][c])) { const f = a[i][c]; for (let j = c; j < cols; j++) a[i][j] = sub(a[i][j], mul(f, a[c][j])); }
    }
    return { det, x: a.map(r => r.slice(n)) };
  }
  const square = (a, name) => { if (!isM(a)) fail('args', name); const [r, c] = dims(a); if (r !== c) fail('dim'); return r; };
  const det = a => { const n = square(a, 'det'); return eliminate(a.m, n).det; };
  function inverse(a) { const n = square(a, '^-1'), I = identity(n, exact(a.m)).m, r = eliminate(a.m.map((row, i) => [...row, ...I[i]]), n); if (!r.x) fail('singular'); return M(r.x); }
  const transpose = a => M(a.m[0].map((_, j) => a.m.map(r => r[j])));
  function solveLin(A, b) { const n = A.length; if (!n || A.some(r => r.length !== n) || b.length !== n) fail('dim'); const r = eliminate(A.map((row, i) => [...row, b[i]]), n); return r.x && r.x.map(v => v[0]); }
  /* 행 사다리꼴. reduced면 기약 행 사다리꼴 */
  function echelon(a, reduced) {
    const ex = exact(a.m), m = ex ? a.m.map(r => r.slice()) : floats(a.m), [R, C] = [m.length, m[0].length]; let r = 0, scale = 0;
    if (!ex) for (const row of m) for (const x of row) scale = Math.max(scale, Math.abs(x));
    for (let c = 0; c < C && r < R; c++) {
      let p = -1, best = ex ? 0 : 1e-13 * scale;
      for (let i = r; i < R; i++) { if (ex) { if (m[i][c].n) { p = i; break; } } else if (Math.abs(m[i][c]) > best) { best = Math.abs(m[i][c]); p = i; } }
      if (p < 0) { if (!ex) for (let i = r; i < R; i++) m[i][c] = 0; continue; }
      [m[p], m[r]] = [m[r], m[p]];
      const pv = m[r][c]; for (let j = c; j < C; j++) m[r][j] = div(m[r][j], pv);
      for (let i = reduced ? 0 : r + 1; i < R; i++) if (i !== r && sgn(m[i][c])) { const f = m[i][c]; for (let j = c; j < C; j++) m[i][j] = sub(m[i][j], mul(f, m[r][j])); }
      r++;
    }
    return M(m);
  }
  /* 다항식의 근. c는 높은 차수부터의 계수(소수). 모든 복소근을 구해 [re, im]으로 돌려준다 */
  function polyAll(c) {
    while (c.length > 1 && c[0] === 0) c = c.slice(1);
    const n = c.length - 1; if (n < 1) return [];
    const a = c.map(x => x / c[0]), R = 1 + Math.max(...a.slice(1).map(Math.abs));
    let z = Array.from({ length: n }, (_, k) => { const t = 2 * Math.PI * k / n + .4; return [R * .7 * Math.cos(t), R * .7 * Math.sin(t)]; });
    const P = ([x, y]) => { let re = 1, im = 0; for (let i = 1; i <= n; i++) { [re, im] = [re * x - im * y + a[i], re * y + im * x]; } return [re, im]; };
    for (let it = 0; it < 800; it++) {
      let move = 0;
      z = z.map((zi, i) => {
        let [nr, ni] = P(zi), dr = 1, di = 0;
        for (let j = 0; j < n; j++) if (j !== i) { const xr = zi[0] - z[j][0], xi = zi[1] - z[j][1]; [dr, di] = [dr * xr - di * xi, dr * xi + di * xr]; }
        const q = dr * dr + di * di || 1e-300, sr = (nr * dr + ni * di) / q, si = (ni * dr - nr * di) / q;
        move = Math.max(move, Math.hypot(sr, si)); return [zi[0] - sr, zi[1] - si];
      });
      if (move < 1e-15 * R) break;
    }
    return z;
  }
  function polyReal(c) {
    const z = polyAll(c), n = c.length - 1, out = [];
    const f = x => c.reduce((s, k) => s * x + k, 0), d = x => c.slice(0, -1).reduce((s, k, i) => s * x + k * (n - i), 0);
    for (let [x, y] of z) {
      if (Math.abs(y) > 1e-6 * Math.max(1, Math.abs(x))) continue;
      for (let i = 0; i < 4; i++) { const g = d(x); if (!g) break; const s = f(x) / g; if (!Number.isFinite(s) || Math.abs(s) > 1e-4 * Math.max(1, Math.abs(x))) break; x -= s; }
      out.push(Math.abs(x) < 1e-14 ? 0 : x);
    }
    return out.sort((p, q) => p - q);
  }
  /* 고윳값. 대칭이면 야코비 회전, 아니면 특성다항식의 실근 */
  function eigen(a, vecs) {
    const n = square(a, 'eigVl'), A = floats(a.m); let scale = 0; for (const r of A) for (const x of r) scale = Math.max(scale, Math.abs(x));
    const sym = A.every((r, i) => r.every((x, j) => Math.abs(x - A[j][i]) <= 1e-12 * scale));
    if (sym) {
      const V = identity(n, false).m, B = A.map(r => r.slice());
      for (let sweep = 0; sweep < 60; sweep++) {
        let off = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += B[i][j] ** 2;
        if (off <= 1e-30 * scale * scale) break;
        for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
          if (Math.abs(B[p][q]) < 1e-300) continue;
          const th = (B[q][q] - B[p][p]) / (2 * B[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
          for (let k = 0; k < n; k++) { const x = B[k][p], y = B[k][q]; B[k][p] = c * x - s * y; B[k][q] = s * x + c * y; }
          for (let k = 0; k < n; k++) { const x = B[p][k], y = B[q][k]; B[p][k] = c * x - s * y; B[q][k] = s * x + c * y; }
          for (let k = 0; k < n; k++) { const x = V[k][p], y = V[k][q]; V[k][p] = c * x - s * y; V[k][q] = s * x + c * y; }
        }
      }
      const order = B.map((r, i) => [r[i], i]).sort((x, y) => x[0] - y[0]);
      return { vals: order.map(o => o[0]), vecs: order.map(o => V.map(r => r[o[1]])) };
    }
    const c = [1]; let Mk = identity(n, false).m;                                      // 파데예프-르베리에
    const mm = (X, Y) => X.map(r => Y[0].map((_, j) => r.reduce((s, x, k) => s + x * Y[k][j], 0)));
    for (let k = 1; k <= n; k++) { const AM = mm(A, Mk); let tr = 0; for (let i = 0; i < n; i++) tr += AM[i][i]; const ck = -tr / k; c.push(ck); Mk = AM.map((r, i) => r.map((x, j) => x + (i === j ? ck : 0))); }
    const all = polyAll(c); if (all.some(([x, y]) => Math.abs(y) > 1e-7 * Math.max(scale, Math.abs(x)))) fail('complexeig');
    const vals = polyReal(c); if (vals.length !== n) fail('complexeig');
    if (!vecs) return { vals };
    return { vals, vecs: vals.map(v => nullVec(A.map((r, i) => r.map((x, j) => x - (i === j ? v : 0))), scale)) };
  }
  function nullVec(B, scale) {                                                        // (A-λI)v = 0 을 만족하는 길이 1의 v
    const n = B.length, m = B.map(r => r.slice()), piv = [], cols = [...Array(n).keys()]; let r = 0;
    for (let c = 0; c < n && r < n; c++) {
      let p = r, bc = c, best = 0;
      for (let i = r; i < n; i++) for (let j = c; j < n; j++) if (Math.abs(m[i][j]) > best) { best = Math.abs(m[i][j]); p = i; bc = j; }
      if (best <= 1e-7 * scale) break;
      [m[p], m[r]] = [m[r], m[p]]; if (bc !== c) { for (const row of m) [row[c], row[bc]] = [row[bc], row[c]]; [cols[c], cols[bc]] = [cols[bc], cols[c]]; }
      const pv = m[r][c]; for (let j = c; j < n; j++) m[r][j] /= pv;
      for (let i = 0; i < n; i++) if (i !== r && m[i][c]) { const f = m[i][c]; for (let j = c; j < n; j++) m[i][j] -= f * m[r][j]; }
      piv.push(c); r++;
    }
    const v = Array(n).fill(0), free = r < n ? r : n - 1; v[cols[free]] = 1;
    for (let i = 0; i < Math.min(r, free); i++) v[cols[piv[i]]] = -m[i][free];
    const len = Math.hypot(...v); return v.map(x => x / len);
  }
  const unitSign = v => { let k = 0; v.forEach((x, i) => { if (Math.abs(x) > Math.abs(v[k]) + 1e-12) k = i; }); return v[k] < 0 ? v.map(x => -x) : v; };

  /* ── 수치 해법 ── */
  const GK = [[0.991455371120812639, 0.022935322010529225, 0], [0.949107912342758525, 0.063092092629978553, 0.129484966168869693], [0.864864423359769073, 0.104790010322250184, 0], [0.741531185599394440, 0.140653259715525919, 0.279705391489276668],
    [0.586087235467691130, 0.169004726639267903, 0], [0.405845151377397167, 0.190350578064785410, 0.381830050505118945], [0.207784955007898468, 0.204432940075298892, 0], [0, 0.209482141084727828, 0.417959183673469388]];
  function integrate(f, a, b) {
    if (a === b) return 0; if (a > b) return -integrate(f, b, a);
    let calls = 0;
    const gk = (lo, hi) => { const c = (lo + hi) / 2, h = (hi - lo) / 2; let k = 0, g = 0; for (const [x, wk, wg] of GK) { const y = x ? f(c - h * x) + f(c + h * x) : f(c); k += wk * y; g += wg * y; } calls += 15; return [k * h, Math.abs((k - g) * h)]; };
    const whole = gk(a, b), tol = Math.max(1e-11 * Math.abs(whole[0]), 1e-14);
    const rec = (lo, hi, est, tolr, depth) => {
      if (est[1] <= tolr || depth > 48 || calls > 60000) return est[0];
      const mid = (lo + hi) / 2, l = gk(lo, mid), r = gk(mid, hi);
      return rec(lo, mid, l, tolr / 2, depth + 1) + rec(mid, hi, r, tolr / 2, depth + 1);
    };
    return chk(rec(a, b, whole, tol, 0));
  }
  function brent(f, a, b, fa, fb) {
    let c = a, fc = fa, d = b - a, e = d;
    for (let i = 0; i < 200; i++) {
      if (Math.abs(fc) < Math.abs(fb)) { a = b; b = c; c = a; fa = fb; fb = fc; fc = fa; }
      const tol = 4e-16 * Math.abs(b) + 1e-300, m = (c - b) / 2;
      if (Math.abs(m) <= tol || fb === 0) return b;
      if (Math.abs(e) >= tol && Math.abs(fa) > Math.abs(fb)) {
        let p, q, s = fb / fa;
        if (a === c) { p = 2 * m * s; q = 1 - s; } else { const r = fb / fc, t = fa / fc; p = s * (2 * m * t * (t - r) - (b - a) * (r - 1)); q = (t - 1) * (r - 1) * (s - 1); }
        if (p > 0) q = -q; else p = -p;
        if (2 * p < Math.min(3 * m * q - Math.abs(tol * q), Math.abs(e * q))) { e = d; d = p / q; } else { d = m; e = m; }
      } else { d = m; e = m; }
      a = b; fa = fb; b += Math.abs(d) > tol ? d : (m > 0 ? tol : -tol); fb = f(b);
      if (Number.isNaN(fb)) return NaN;
      if ((fb > 0) === (fc > 0)) { c = a; fc = fa; d = b - a; e = d; }
    }
    return b;
  }
  /* 근 하나. 범위가 있으면 그 안을 훑고, 없으면 초깃값에서 뉴턴법으로 가 보고 안 되면 넓혀 가며 부호가 바뀌는 곳을 찾는다 */
  function findRoot(f0, guess, lo, hi) {
    const f = x => { try { const y = f0(x); return Number.isFinite(y) ? y : NaN; } catch (e) { if (e instanceof CalcError && ['div0', 'domain', 'nonreal', 'big'].includes(e.code)) return NaN; throw e; } };
    const good = (x, ref) => { const y = f(x); if (!(Math.abs(y) <= 1e-7 * Math.max(ref, 1e-300))) return false; const h = Math.max(Math.abs(x), 1) * 1e-6, l = f(x - h), r = f(x + h); return !(Math.abs(l) > 1e6 * ref && Math.abs(r) > 1e6 * ref); };
    const refine = (a, b, fa, fb) => { const x = brent(f, a, b, fa, fb); if (Number.isNaN(x)) return null; const ref = Math.max(Math.abs(fa), Math.abs(fb)); return good(x, ref) || Math.abs(f(x)) <= 1e-9 * ref ? x : null; };
    const scan = pts => { let px = null, py = NaN; const out = []; for (const x of pts) { const y = f(x); if (y === 0) out.push(x); else if (!Number.isNaN(y) && !Number.isNaN(py) && py !== 0 && (y > 0) !== (py > 0)) { const r = refine(px, x, py, y); if (r !== null) out.push(r); } px = x; py = y; } return out; };
    const pick = list => { if (!list.length) return null; if (guess == null) return list[0]; return list.reduce((b, x) => Math.abs(x - guess) < Math.abs(b - guess) ? x : b); };
    if (lo != null && hi != null) { if (lo > hi) [lo, hi] = [hi, lo]; return pick(scan(Array.from({ length: 2001 }, (_, i) => lo + (hi - lo) * i / 2000))); }
    const g = guess ?? (lo ?? 0), starts = guess != null || lo != null ? [g] : [0, 1, -1];
    for (const s of starts) {                                                         // 뉴턴법(수치 미분)
      let x = s, y = f(x), ref = Math.abs(y); if (Number.isNaN(y)) continue; if (y === 0) return x;
      for (let i = 0; i < 80; i++) {
        const h = Math.max(Math.abs(x), 1) * 1e-7, d = (f(x + h) - f(x - h)) / (2 * h); if (!d || Number.isNaN(d)) break;
        let nx = x - y / d; if (lo != null && nx < lo) nx = (x + lo) / 2; if (hi != null && nx > hi) nx = (x + hi) / 2;
        let ny = f(nx), tries = 0; while ((Number.isNaN(ny) || Math.abs(ny) > Math.abs(y)) && tries++ < 30) { nx = (x + nx) / 2; ny = f(nx); }
        if (Number.isNaN(ny)) break;
        const moved = Math.abs(nx - x); x = nx; y = ny;
        if (y === 0 || moved <= 1e-13 * Math.max(Math.abs(x), 1e-3)) { if (good(x, ref)) return Math.abs(x) < 1e-14 ? 0 : x; break; }
      }
    }
    for (let k = 0; k < 2; k++) {                                                     // 넓혀 가며 훑기
      const step = Math.max(Math.abs(g), 1) * (k ? 1 : .01), pts = [];
      for (let i = -400; i <= 400; i++) { const x = g + Math.sign(i) * step * (Math.pow(1.045, Math.abs(i)) - 1); if ((lo == null || x >= lo) && (hi == null || x <= hi)) pts.push(x); }
      const r = pick(scan(pts)); if (r !== null) return r;
    }
    return null;
  }
  function minimize(f0, lo, hi, sign) {
    const f = x => { try { const y = sign * f0(x); return Number.isFinite(y) ? y : Infinity; } catch (e) { if (e instanceof CalcError) return Infinity; throw e; } };
    const N = 400; let bi = 0, by = Infinity; for (let i = 0; i <= N; i++) { const y = f(lo + (hi - lo) * i / N); if (y < by) { by = y; bi = i; } }
    if (by === Infinity) fail('domain');
    let a = lo + (hi - lo) * Math.max(bi - 1, 0) / N, b = lo + (hi - lo) * Math.min(bi + 1, N) / N; const g = (Math.sqrt(5) - 1) / 2;
    let c = b - g * (b - a), d = a + g * (b - a), fc = f(c), fd = f(d);
    for (let i = 0; i < 200 && Math.abs(b - a) > 1e-12 * Math.max(1, Math.abs(a) + Math.abs(b)); i++) { if (fc < fd) { b = d; d = c; fd = fc; c = b - g * (b - a); fc = f(c); } else { a = c; c = d; fc = fd; d = a + g * (b - a); fd = f(d); } }
    const x = (a + b) / 2; return +x.toPrecision(9);                                   // 극값의 자리는 여덟아홉 자리까지만 믿을 수 있다
  }

  /* ── 글자를 식으로 ── */
  const LETTER = 'A-Za-z_αβγδεζηθικλμνξορστυφχψωΓΔΘΛΦΨΩ';
  const RE_NUM = /(?:\d+\.?\d*|\.\d+)(?:ᴇ[-−⁻+]?\d+)?/y, RE_ID = new RegExp(`[${LETTER}][${LETTER}0-9]*`, 'y');
  const OPS2 = { ':=': ':=', '<=': '≤', '>=': '≥', '/=': '≠', '!=': '≠', '.*': '.×', '.×': '.×', './': '.÷', '.÷': '.÷', '.^': '.^', '.+': '.+', '.-': '.-', '.−': '.-', '->': '→' };
  const OPS1 = { '*': '×', '·': '×', '∙': '×', '/': '÷', '−': '-', '⁻': '-', '–': '-' };
  const SINGLE = '+-×÷^(){}[],;=≠<>≤≥→|ᵀ°ʳπℯ√∫Σ!%:▯';
  const INV = { sin: 'asin', cos: 'acos', tan: 'atan', sinh: 'asinh', cosh: 'acosh', tanh: 'atanh' };
  const ALIAS = { arcsin: 'asin', arccos: 'acos', arctan: 'atan', arcsinh: 'asinh', arccosh: 'acosh', arctanh: 'atanh', pi: 'π', integral: '∫', nderiv: 'nderivative', ceil: 'ceiling', sigma: 'Σ', sum_: 'sum' };
  function lex(s) {
    const out = []; let i = 0, m;
    while (i < s.length) {
      const c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      RE_NUM.lastIndex = i;
      if ((m = RE_NUM.exec(s))) {
        const t = m[0], ex = !/[.ᴇ]/.test(t);
        out.push({ t: 'num', i, src: t, v: ex ? Q(BigInt(t)) : chk(Number(t.replace('ᴇ', 'e').replace(/[−⁻]/, '-'))) }); i += t.length; continue;
      }
      RE_ID.lastIndex = i;
      if ((m = RE_ID.exec(s))) {
        let name = m[0].toLowerCase(), len = m[0].length;
        if (s.startsWith('⁻¹', i + len) && INV[name]) { name = INV[name]; len += 2; }
        name = ALIAS[name] || name;
        out.push(SINGLE.includes(name) ? { t: 'op', i, v: name } : { t: 'id', i, v: name, raw: m[0] }); i += len; continue;
      }
      const two = OPS2[s.slice(i, i + 2)];
      if (two) { out.push({ t: 'op', i, v: two }); i += 2; continue; }
      const one = OPS1[c] || c;
      if (SINGLE.includes(one)) { out.push({ t: 'op', i, v: one }); i++; continue; }
      fail('syntax', { at: i, ch: c });
    }
    out.push({ t: 'end', i: s.length }); return out;
  }
  const WORDS = new Set(['and', 'or', 'not']);
  function parse(src) {
    const T = lex(src); let p = 0;
    const is = (v, k = 0) => T[p + k].t === 'op' && T[p + k].v === v, word = v => T[p].t === 'id' && T[p].v === v;
    const eat = v => is(v) && (p++, true), need = v => eat(v) || fail('syntax', { at: T[p].i, want: v });
    const bad = () => fail('syntax', { at: T[p].i, blank: is('▯') });
    function params() { const out = []; need('('); if (!is(')')) do { if (T[p].t !== 'id' || WORDS.has(T[p].v)) bad(); out.push(T[p++].v); } while (eat(',')); need(')'); return out; }
    function target() { if (T[p].t !== 'id' || WORDS.has(T[p].v)) bad(); const name = T[p++].v; return is('(') ? { name, params: params() } : { name }; }
    function statement() {
      if (T[0].t === 'id' && T[0].v === 'define') { p = 1; const t = target(); need('='); return { k: 'sto', ...t, a: expr(), def: true }; }
      if (T[0].t === 'id' && T[0].v === 'delvar') { p = 1; const names = []; do { if (T[p].t !== 'id') bad(); names.push(T[p++].v); } while (eat(',')); return { k: 'del', names }; }
      if (T[0].t === 'id' && T[0].v === 'clearaz' && T[1].t === 'end') { p = 1; return { k: 'clearaz' }; }
      if (T[0].t === 'id' && !WORDS.has(T[0].v)) {                                    // 이름:=식, 이름(매개변수):=식
        let k = 1; if (T[k].t === 'op' && T[k].v === '(') { k++; while (T[k].t === 'id' || (T[k].t === 'op' && T[k].v === ',')) k++; if (T[k].t === 'op' && T[k].v === ')') k++; else k = -1; }
        if (k > 0 && T[k].t === 'op' && T[k].v === ':=') { const t = target(); need(':='); return { k: 'sto', ...t, a: expr(), assign: true }; }
      }
      let a = expr();
      while (eat('→')) a = { k: 'sto', ...target(), a };
      return a;
    }
    const expr = () => { let a = orE(); if (eat('|')) a = { k: 'with', a, c: orE() }; return a; };
    const orE = () => { let a = andE(); while (word('or')) { p++; a = { k: 'logic', op: 'or', a, b: andE() }; } return a; };
    const andE = () => { let a = notE(); while (word('and')) { p++; a = { k: 'logic', op: 'and', a, b: notE() }; } return a; };
    const notE = () => word('not') ? (p++, { k: 'not', a: notE() }) : rel();
    function rel() { let a = sum(); for (const op of ['=', '≠', '<', '>', '≤', '≥']) if (eat(op)) return { k: 'rel', op, a, b: sum() }; return a; }
    function sum() { let a = prod(); for (;;) { const op = ['+', '-', '.+', '.-'].find(v => is(v)); if (!op) return a; p++; a = { k: 'bin', op, a, b: prod() }; } }
    const starts = () => { const t = T[p]; return t.t === 'num' || (t.t === 'id' && !WORDS.has(t.v)) || (t.t === 'op' && ['(', 'π', 'ℯ', '√', '∫', 'Σ', '{', '['].includes(t.v)); };
    function prod() {
      let a = unary();
      for (;;) {
        const op = ['×', '÷', '.×', '.÷'].find(v => is(v));
        if (op) { p++; a = { k: 'bin', op, a, b: unary() }; } else if (starts()) a = { k: 'bin', op: '×', a, b: power(), imp: true }; else return a;
      }
    }
    const unary = () => eat('-') ? { k: 'neg', a: unary() } : eat('+') ? unary() : power();
    function power() { const a = postfix(); const op = ['^', '.^'].find(v => is(v)); if (!op) return a; p++; return { k: 'bin', op, a, b: unary() }; }
    function postfix() {
      let a = primary();
      for (;;) {
        if (eat('!')) a = { k: 'post', op: '!', a }; else if (eat('°')) a = { k: 'post', op: '°', a }; else if (eat('ʳ')) a = { k: 'post', op: 'ʳ', a };
        else if (eat('ᵀ')) a = { k: 'post', op: 'ᵀ', a }; else if (eat('%')) a = { k: 'post', op: '%', a };
        else if (is('[') && a.k !== 'num' && a.k !== 'const') { p++; const i = [expr()]; if (eat(',')) i.push(expr()); need(']'); a = { k: 'idx', a, i }; }
        else return a;
      }
    }
    function args() { const out = []; need('('); if (!is(')')) do out.push(expr()); while (eat(',')); need(')'); return out; }
    function primary() {
      const t = T[p];
      if (t.t === 'num') { p++; return { k: 'num', v: t.v, src: t.src }; }
      if (t.t === 'id') { if (WORDS.has(t.v)) bad(); p++; return is('(') ? { k: 'call', name: t.v, args: args() } : { k: 'var', name: t.v, raw: t.raw }; }
      if (t.t !== 'op') bad();
      if (eat('(')) { const a = expr(); need(')'); return { k: 'par', a }; }
      if (eat('{')) { const l = []; if (!is('}')) do l.push(expr()); while (eat(',')); need('}'); return { k: 'list', l }; }
      if (eat('[')) {
        const rows = [];
        if (is('[')) { while (eat('[')) { const r = []; do r.push(expr()); while (eat(',')); need(']'); rows.push(r); } }
        else { let r = []; for (;;) { r.push(expr()); if (eat(',')) continue; rows.push(r); r = []; if (!eat(';')) break; } }
        need(']'); if (!rows.length || rows.some(r => r.length !== rows[0].length)) fail('dim');
        return { k: 'mat', m: rows };
      }
      if (eat('π')) return { k: 'const', v: 'π' };
      if (eat('ℯ')) return { k: 'const', v: 'ℯ' };
      if (eat('√')) { if (!is('(')) bad(); return { k: 'call', name: 'sqrt', args: args() }; }
      if (eat('∫')) { if (!is('(')) bad(); return { k: 'call', name: 'nint', args: args(), sym: '∫' }; }
      if (eat('Σ')) { if (!is('(')) bad(); return { k: 'call', name: 'Σ', args: args() }; }
      bad();
    }
    if (T[0].t === 'end') fail('empty');
    const out = statement(); if (T[p].t !== 'end') bad(); return out;
  }
  return { CalcError, fail, Q, isQ, isS, isL, isM, isT, fl, add, sub, mul, div, neg, sgn, cmp, pow, sqrt, isInt, toQ, intOf, L, M, dims, map, arith, identity, eliminate, det, inverse, transpose, solveLin, echelon, polyAll, polyReal, eigen, unitSign, integrate, findRoot, minimize, parse, lex, chk, exact, floats, square };
})();
/* 계산기 엔진의 뒷부분: 식을 계산하고(ev), 함수 표와 보여 줄 글·수식을 만든다 */
const CALC_CORE = (() => {
  const E = CALC_ENGINE, { fail, Q, isQ, isS, isL, isM, isT, fl, add, sub, mul, div, neg, sgn, cmp, pow, sqrt, isInt, intOf, L, M, dims, map, arith, chk } = E;
  const ZERO = Q(0n), ONE = Q(1n), D2R = Math.PI / 180;
  const snap = v => { const r = +v.toPrecision(15); return Math.abs(r) < 1e-15 ? 0 : r; };
  const isF = v => typeof v === 'object' && v !== null && Array.isArray(v.f);
  const isB = v => typeof v === 'boolean';
  const DONE = { done: true };

  /* ── 각도 ── */
  const TRIG = { sin: Math.sin, cos: Math.cos, tan: Math.tan };
  function trig(name, v, S) {
    const x = fl(v);
    if (S.angle === 'DEG') {
      const q = ((x % 360) + 360) % 360;
      if (q % 90 === 0) { const k = q / 90; if (name === 'sin') return [0, 1, 0, -1][k]; if (name === 'cos') return [1, 0, -1, 0][k]; if (k % 2) fail('div0'); return 0; }
      if (name === 'tan' && q % 45 === 0) return (q / 45) % 4 === 1 ? 1 : -1;
      return snap(TRIG[name](x * D2R));
    }
    if (name === 'tan' && Math.abs(Math.cos(x)) < 1e-15) fail('div0');
    const y = TRIG[name](x); return Math.abs(y) < 1e-15 ? 0 : y;
  }
  const ATRIG = { asin: Math.asin, acos: Math.acos, atan: Math.atan };
  function atrig(name, v, S) { const x = fl(v); if (name !== 'atan' && Math.abs(x) > 1) fail('nonreal'); const y = ATRIG[name](x); return S.angle === 'DEG' ? snap(y / D2R) : y; }

  /* ── 함수 표: 계산된 값을 받는 것 ── */
  const one = f => (a, S) => { const g = v => { if (!isS(v)) fail('args'); return f(v, S); }; return isL(a[0]) ? map(a[0], g) : g(a[0]); };
  const any = f => (a, S) => map(a[0], v => { if (!isS(v)) fail('args'); return f(v, S); });
  const fdiv = (a, b) => { const q = a / b; return a % b !== 0n && (a < 0n) !== (b < 0n) ? q - 1n : q; };      // 내림 나눗셈
  const floorS = v => isQ(v) ? Q(fdiv(v.n, v.d)) : Math.floor(v), ceilS = v => neg(floorS(neg(v)));
  const fact = v => { if (!isInt(v) || sgn(v) < 0) fail('domain'); const k = intOf(v); if (k > 450) fail('big'); let r = 1n; for (let i = 2n; i <= BigInt(k); i++) r *= i; return isQ(v) ? Q(r) : chk(Number(r)); };
  const nums = (v, name) => { const l = isL(v) ? v.l : isM(v) ? v.m.flat() : fail('args', name); if (!l.every(isS)) fail('args', name); return l; };
  const vec = (v, name) => { const l = isL(v) ? v.l : isM(v) && (v.m.length === 1 || v.m[0].length === 1) ? v.m.flat() : fail('args', name); if (!l.every(isS)) fail('args', name); return l; };
  const like = (v, l) => isL(v) ? L(l) : v.m.length === 1 ? M([l]) : M(l.map(x => [x]));
  const mat = (v, name) => isM(v) ? v : fail('args', name);
  const FN = {
    sqrt: { n: [1, 1], f: one(sqrt) }, abs: { n: [1, 1], f: any(v => sgn(v) < 0 ? neg(v) : v) },
    sin: { n: [1, 1], f: one((v, S) => trig('sin', v, S)) }, cos: { n: [1, 1], f: one((v, S) => trig('cos', v, S)) }, tan: { n: [1, 1], f: one((v, S) => trig('tan', v, S)) },
    asin: { n: [1, 1], f: one((v, S) => atrig('asin', v, S)) }, acos: { n: [1, 1], f: one((v, S) => atrig('acos', v, S)) }, atan: { n: [1, 1], f: one((v, S) => atrig('atan', v, S)) },
    sinh: { n: [1, 1], f: one(v => chk(Math.sinh(fl(v)))) }, cosh: { n: [1, 1], f: one(v => chk(Math.cosh(fl(v)))) }, tanh: { n: [1, 1], f: one(v => Math.tanh(fl(v))) },
    asinh: { n: [1, 1], f: one(v => Math.asinh(fl(v))) }, acosh: { n: [1, 1], f: one(v => fl(v) < 1 ? fail('nonreal') : Math.acosh(fl(v))) }, atanh: { n: [1, 1], f: one(v => Math.abs(fl(v)) >= 1 ? fail('nonreal') : Math.atanh(fl(v))) },
    ln: { n: [1, 1], f: one(v => sgn(v) < 0 ? fail('nonreal') : sgn(v) === 0 ? fail('domain') : cmp(v, ONE) === 0 && isQ(v) ? ZERO : Math.log(fl(v))) },
    log: { n: [1, 2], f: (a, S) => { const b = a[1] === undefined ? 10 : fl(a[1]); if (!(b > 0) || b === 1) fail('domain'); return one(v => sgn(v) < 0 ? fail('nonreal') : sgn(v) === 0 ? fail('domain') : snap(Math.log(fl(v)) / Math.log(b)))(a, S); } },
    exp: { n: [1, 1], f: one(v => chk(Math.exp(fl(v)))) },
    root: { n: [1, 2], f: a => { const k = a[1] === undefined ? Q(2n) : a[1]; if (!isS(a[0]) || !isS(k)) fail('args', 'root'); return pow(a[0], div(ONE, k)); } },
    int: { n: [1, 1], f: any(floorS) }, floor: { n: [1, 1], f: any(floorS) }, ceiling: { n: [1, 1], f: any(ceilS) },
    ipart: { n: [1, 1], f: any(v => sgn(v) < 0 ? ceilS(v) : floorS(v)) }, fpart: { n: [1, 1], f: any(v => sub(v, sgn(v) < 0 ? ceilS(v) : floorS(v))) },
    round: { n: [1, 2], f: a => { const d = a[1] === undefined ? null : intOf(a[1], 'round'); if (d !== null && (d < 0 || d > 12)) fail('domain'); return map(a[0], v => { if (!isS(v)) fail('args'); const x = fl(v); return d === null ? +x.toPrecision(12) : +(Math.round(+(x + 'e' + d)) + 'e-' + d) || 0; }); } },
    sign: { n: [1, 1], f: any(v => Q(BigInt(sgn(v)))) },
    max: { n: [1, 2], f: a => a.length === 1 ? nums(a[0], 'max').reduce((m, x) => cmp(x, m) > 0 ? x : m) : isS(a[0]) && isS(a[1]) ? (cmp(a[0], a[1]) >= 0 ? a[0] : a[1]) : fail('args', 'max') },
    min: { n: [1, 2], f: a => a.length === 1 ? nums(a[0], 'min').reduce((m, x) => cmp(x, m) < 0 ? x : m) : isS(a[0]) && isS(a[1]) ? (cmp(a[0], a[1]) <= 0 ? a[0] : a[1]) : fail('args', 'min') },
    mod: { n: [2, 2], f: ([x, y]) => { if (!isS(x) || !isS(y)) fail('args', 'mod'); return sgn(y) === 0 ? x : sub(x, mul(y, floorS(div(x, y)))); } },
    gcd: { n: [2, 2], f: ([x, y]) => { if (!isQ(x) || !isQ(y) || x.d !== 1n || y.d !== 1n) fail('args', 'gcd'); let a = x.n < 0n ? -x.n : x.n, b = y.n < 0n ? -y.n : y.n; while (b) [a, b] = [b, a % b]; return Q(a); } },
    ncr: { n: [2, 2], f: ([n, r]) => { const N = intOf(n, 'nCr'), R = intOf(r, 'nCr'); if (R < 0 || R > N || N > 3000) return R < 0 || R > N ? ZERO : fail('big'); let v = 1n; for (let i = 1n; i <= BigInt(R); i++) v = v * (BigInt(N) - i + 1n) / i; return Q(v); } },
    npr: { n: [2, 2], f: ([n, r]) => { const N = intOf(n, 'nPr'), R = intOf(r, 'nPr'); if (R < 0 || R > N || N > 3000) return R < 0 || R > N ? ZERO : fail('big'); let v = 1n; for (let i = 0n; i < BigInt(R); i++) v *= BigInt(N) - i; return Q(v); } },
    approx: { n: [1, 1], f: a => approx(a[0]) },
    det: { n: [1, 1], f: a => E.det(mat(a[0], 'det')) },
    identity: { n: [1, 1], f: a => { const n = intOf(a[0], 'identity'); if (n < 1 || n > 30) fail('dim'); return E.identity(n); } },
    newmat: { n: [2, 2], f: a => { const r = intOf(a[0], 'newMat'), c = intOf(a[1], 'newMat'); if (r < 1 || c < 1 || r > 30 || c > 30) fail('dim'); return M(Array.from({ length: r }, () => Array(c).fill(ZERO))); } },
    newlist: { n: [1, 1], f: a => { const n = intOf(a[0], 'newList'); if (n < 0 || n > 999) fail('dim'); return L(Array(n).fill(ZERO)); } },
    dim: { n: [1, 1], f: a => isL(a[0]) ? Q(BigInt(a[0].l.length)) : isM(a[0]) ? L(dims(a[0]).map(x => Q(BigInt(x)))) : fail('args', 'dim') },
    rowdim: { n: [1, 1], f: a => Q(BigInt(mat(a[0], 'rowDim').m.length)) }, coldim: { n: [1, 1], f: a => Q(BigInt(mat(a[0], 'colDim').m[0].length)) },
    ref: { n: [1, 1], f: a => E.echelon(mat(a[0], 'ref'), false) }, rref: { n: [1, 1], f: a => E.echelon(mat(a[0], 'rref'), true) },
    eigvl: { n: [1, 1], f: a => L(E.eigen(mat(a[0], 'eigVl'), false).vals) },
    eigvc: { n: [1, 1], f: a => { const r = E.eigen(mat(a[0], 'eigVc'), true), vs = r.vecs.map(E.unitSign); return M(vs[0].map((_, i) => vs.map(v => Math.abs(v[i]) < 1e-15 ? 0 : v[i]))); } },
    trace: { n: [1, 1], f: a => { const n = E.square(a[0], 'trace'); let s = ZERO; for (let i = 0; i < n; i++) s = add(s, a[0].m[i][i]); return s; } },
    norm: { n: [1, 1], f: a => Math.hypot(...nums(a[0], 'norm').map(fl)) },
    dotp: { n: [2, 2], f: ([x, y]) => { const p = vec(x, 'dotP'), q = vec(y, 'dotP'); if (p.length !== q.length) fail('dim'); return p.reduce((s, v, i) => add(s, mul(v, q[i])), ZERO); } },
    crossp: { n: [2, 2], f: ([x, y]) => { const p = vec(x, 'crossP'), q = vec(y, 'crossP'); if (p.length !== 3 || q.length !== 3) fail('dim'); return like(x, [sub(mul(p[1], q[2]), mul(p[2], q[1])), sub(mul(p[2], q[0]), mul(p[0], q[2])), sub(mul(p[0], q[1]), mul(p[1], q[0]))]); } },
    augment: { n: [2, 2], f: ([x, y]) => { if (isL(x) && isL(y)) return L([...x.l, ...y.l]); mat(x, 'augment'); mat(y, 'augment'); if (x.m.length !== y.m.length) fail('dim'); return M(x.m.map((r, i) => [...r, ...y.m[i]])); } },
    colaugment: { n: [2, 2], f: ([x, y]) => { mat(x, 'colAugment'); mat(y, 'colAugment'); if (x.m[0].length !== y.m[0].length) fail('dim'); return M([...x.m, ...y.m]); } },
    submat: { n: [1, 5], f: a => { const m = mat(a[0], 'subMat'), [R, C] = dims(m), r1 = a[1] === undefined ? 1 : intOf(a[1]), c1 = a[2] === undefined ? 1 : intOf(a[2]), r2 = a[3] === undefined ? R : intOf(a[3]), c2 = a[4] === undefined ? C : intOf(a[4]); if (r1 < 1 || c1 < 1 || r2 > R || c2 > C || r1 > r2 || c1 > c2) fail('dim'); return M(m.m.slice(r1 - 1, r2).map(r => r.slice(c1 - 1, c2))); } },
    diag: { n: [1, 1], f: a => { if (isM(a[0]) && a[0].m.length === a[0].m[0].length && a[0].m.length > 1) return M([a[0].m.map((r, i) => r[i])]); const l = vec(a[0], 'diag'); return M(l.map((x, i) => l.map((_, j) => i === j ? x : ZERO))); } },
    sum: { n: [1, 3], f: a => { const l = nums(a[0], 'sum'), s = a[1] === undefined ? 1 : intOf(a[1]), e = a[2] === undefined ? l.length : intOf(a[2]); return l.slice(s - 1, e).reduce(add, ZERO); } },
    product: { n: [1, 1], f: a => nums(a[0], 'product').reduce(mul, ONE) },
    mean: { n: [1, 1], f: a => { const l = nums(a[0], 'mean'); if (!l.length) fail('dim'); return div(l.reduce(add, ZERO), Q(BigInt(l.length))); } },
    simult: { n: [2, 2], f: ([A, b]) => { const n = E.square(A, 'simult'), c = vec(b, 'simult'); if (c.length !== n) fail('dim'); const x = E.solveLin(A.m, c); if (!x) fail('singular'); return M(x.map(v => [v])); } },
    cumulativesum: { n: [1, 1], f: a => { let s = ZERO; return L(nums(a[0], 'cumulativeSum').map(x => s = add(s, x))); } },
  };
  const approx = v => isQ(v) ? fl(v) : isL(v) || isM(v) ? map(v, approx) : v;

  /* ── 식 그대로 받는 함수 ── */
  const scalar = (n, S, loc, name) => { const v = ev(n, S, loc); if (!isS(v)) fail('args', name); return v; };
  const unknown = (n, name) => n.k === 'var' ? n.name : fail('args', name);
  const child = loc => Object.create(loc || null);
  const fn1 = (node, name, S, loc) => { const l = child(loc); return x => { l[name] = x; const v = ev(node, S, l); if (!isS(v)) fail('args'); return fl(v); }; };
  const zeroOf = node => node.k === 'rel' && node.op === '=' ? (S, l) => { const a = ev(node.a, S, l), b = ev(node.b, S, l); if (!isS(a) || !isS(b)) fail('args'); return sub(a, b); } : node.k === 'rel' ? fail('args') : (S, l) => { const v = ev(node, S, l); if (!isS(v)) fail('args'); return v; };
  const shadow = (name, S, loc) => { if (S.vars.has(name) && !(loc && name in loc)) S.notes?.push({ k: 'shadow', name }); };
  const CAS = { solve: 'nSolve 또는 linSolve', zeros: 'nSolve 또는 polyRoots', czeros: 'polyRoots', csolve: 'nSolve', factor: '', expand: '', desolve: '', limit: '', taylor: '', exact: '', tcollect: '', texpand: '', propfrac: '', comdenom: '', derivative: 'nDerivative', arclen: 'nInt', fmin: 'nfMin', fmax: 'nfMax' };
  const andList = n => n.k === 'logic' && n.op === 'and' ? [...andList(n.a), ...andList(n.b)] : [n.k === 'par' ? n.a : n];
  /* 식을 변수의 다항식으로 읽는다. 낮은 차수부터의 계수를 돌려주고, 다항식이 아니면 null */
  function polyOf(n, name, S, loc) {
    const uses = x => x.k === 'var' ? x.name === name : x.k === 'num' || x.k === 'const' ? false : ['a', 'b', 'c'].some(k => x[k] && uses(x[k])) || (x.args || x.l || x.i || []).some(uses) || (x.m || []).some(r => r.some(uses));
    const padd = (p, q) => Array.from({ length: Math.max(p.length, q.length) }, (_, i) => add(p[i] ?? ZERO, q[i] ?? ZERO));
    const pmul = (p, q) => { const r = Array(p.length + q.length - 1).fill(ZERO); p.forEach((x, i) => q.forEach((y, j) => { r[i + j] = add(r[i + j], mul(x, y)); })); return r; };
    const go = x => {
      if (!uses(x)) { const v = ev(x, S, loc); return isS(v) ? [v] : null; }
      if (x.k === 'var') return [ZERO, ONE];
      if (x.k === 'par') return go(x.a);
      if (x.k === 'neg') { const p = go(x.a); return p && p.map(neg); }
      if (x.k !== 'bin') return null;
      if (x.op === '^') { if (uses(x.b)) return null; const e = ev(x.b, S, loc); if (!isS(e) || !isInt(e) || sgn(e) < 0) return null; const k = intOf(e); if (k > 40) return null; const p = go(x.a); if (!p) return null; let r = [ONE]; for (let i = 0; i < k; i++) r = pmul(r, p); return r; }
      const p = go(x.a), q = go(x.b); if (!p || !q) return null;
      if (x.op === '+') return padd(p, q); if (x.op === '-') return padd(p, q.map(neg)); if (x.op === '×') return pmul(p, q);
      if (x.op === '÷') return q.length === 1 || q.slice(1).every(c => sgn(c) === 0) ? p.map(c => div(c, q[0])) : null;
      return null;
    };
    const p = n.k === 'rel' && n.op === '=' ? (() => { const a = go(n.a), b = go(n.b); return a && b && padd(a, b.map(neg)); })() : go(n);
    if (!p) return null; while (p.length > 1 && sgn(p[p.length - 1]) === 0) p.pop(); return p;
  }
  /* 소수에 아주 가까운 분수(분모 10000 이하). 없으면 null */
  function nearQ(x) {
    if (!Number.isFinite(x)) return null; let h0 = 0n, h1 = 1n, k0 = 1n, k1 = 0n, y = x;
    for (let i = 0; i < 24; i++) {
      const a = Math.floor(y); if (!Number.isSafeInteger(a)) return null;
      [h0, h1] = [h1, BigInt(a) * h1 + h0]; [k0, k1] = [k1, BigInt(a) * k1 + k0];
      if (k1 > 10000n) return null;
      if (Math.abs(Number(h1) / Number(k1) - x) <= 1e-9 * Math.max(1, Math.abs(x))) return Q(h1, k1);
      const f = y - a; if (f < 1e-12) return null; y = 1 / f;
    }
    return null;
  }
  const RAW = {
    nsolve(a, S, loc) {
      if (a.length < 2 || a.length > 4) fail('args', 'nSolve');
      const spec = a[1], name = spec.k === 'rel' && spec.op === '=' ? unknown(spec.a, 'nSolve') : unknown(spec, 'nSolve');
      const guess = spec.k === 'rel' ? fl(scalar(spec.b, S, loc, 'nSolve')) : null, lo = a[2] ? fl(scalar(a[2], S, loc, 'nSolve')) : null, hi = a[3] ? fl(scalar(a[3], S, loc, 'nSolve')) : null;
      shadow(name, S, loc);
      const z = zeroOf(a[0]), l = child(loc), x = E.findRoot(v => { l[name] = v; return fl(z(S, l)); }, guess, lo, hi);
      return x === null ? { s: 'No solution found' } : x;
    },
    linsolve(a, S, loc) {
      if (a.length < 2) fail('args', 'linSolve');
      const eqs = a[0].k === 'list' ? a[0].l : andList(a[0]), names = a.slice(1).flatMap(x => x.k === 'list' ? x.l : [x]).map(x => unknown(x, 'linSolve'));
      if (!eqs.length || eqs.length !== names.length || new Set(names).size !== names.length) fail('args', 'linSolve');
      names.forEach(n => shadow(n, S, loc));
      const g = eqs.map(zeroOf), l = child(loc), at = pt => { names.forEach((n, i) => { l[n] = pt[i]; }); return g.map(f => f(S, l)); };
      const zero = names.map(() => ZERO), c0 = at(zero), A = g.map(() => []);
      names.forEach((_, j) => { const col = at(zero.map((z, i) => i === j ? ONE : z)); col.forEach((v, i) => { A[i][j] = sub(v, c0[i]); }); });
      const probe = names.map((_, i) => Q(BigInt(2 + i), 3n)), got = at(probe);                           // 일차식인지 다른 점에서 확인
      got.forEach((v, i) => { const want = A[i].reduce((s, c, j) => add(s, mul(c, probe[j])), c0[i]), d = Math.abs(fl(sub(v, want))); if (d > 1e-9 * Math.max(1, Math.abs(fl(v)), Math.abs(fl(want)))) fail('nonlinear'); });
      const x = E.solveLin(A, c0.map(neg)); return x ? L(x) : { s: 'No solution found' };
    },
    polyroots(a, S, loc) {
      let c, ex = null;
      if (a.length === 1) { const v = ev(a[0], S, loc); if (!isL(v) || !v.l.every(isS)) fail('args', 'polyRoots'); c = v.l.map(fl); if (v.l.every(isQ)) ex = v.l.slice(); }
      else if (a.length === 2) { const name = unknown(a[1], 'polyRoots'); shadow(name, S, loc); const p = polyOf(a[0], name, S, loc); if (!p) fail('notpoly'); c = p.map(fl).reverse(); if (p.every(isQ)) ex = p.slice().reverse(); }
      else fail('args', 'polyRoots');
      while (c.length > 1 && c[0] === 0) { c.shift(); ex?.shift(); }
      if (c.length < 2) fail('args', 'polyRoots'); if (c.length > 31) fail('big');
      const roots = E.polyReal(c); if (!ex) return L(roots);
      return L(roots.map(r => { const g = nearQ(r); return g && sgn(ex.reduce((s, k) => add(mul(s, g), k), ZERO)) === 0 ? g : r; }));   // 계수가 정확하면 유리수 근은 정확한 값으로
    },
    nint(a, S, loc, node) {
      if (a.length === 2) fail('cas', { name: '부정적분', alt: '∫(식,변수,아래끝,위끝)' });
      if (a.length !== 4) fail('args', node.sym ? '∫' : 'nInt');
      const name = unknown(a[1], 'nInt'), lo = fl(scalar(a[2], S, loc, 'nInt')), hi = fl(scalar(a[3], S, loc, 'nInt'));
      const v = E.integrate(fn1(a[0], name, S, loc), lo, hi); return Math.abs(v) < 1e-300 ? 0 : +v.toPrecision(13);
    },
    nderivative(a, S, loc) {
      if (a.length < 2 || a.length > 3) fail('args', 'nDerivative');
      const spec = a[1], name = spec.k === 'rel' && spec.op === '=' ? unknown(spec.a, 'nDerivative') : unknown(spec, 'nDerivative');
      const x0 = fl(spec.k === 'rel' ? scalar(spec.b, S, loc, 'nDerivative') : lookup(name, S, loc)), order = a[2] ? intOf(scalar(a[2], S, loc), 'nDerivative') : 1;
      if (order !== 1 && order !== 2) fail('domain');
      const f = fn1(a[0], name, S, loc), h = (order === 1 ? 1e-3 : 1e-2) * Math.max(1, Math.abs(x0));
      const D = order === 1 ? k => (f(x0 + k) - f(x0 - k)) / (2 * k) : k => (f(x0 + k) - 2 * f(x0) + f(x0 - k)) / (k * k);
      const v = chk((4 * D(h / 2) - D(h)) / 3); return Math.abs(v) < 1e-9 * Math.max(Math.abs(D(h)), 1e-300) || Math.abs(v) < 1e-12 ? 0 : +v.toPrecision(order === 1 ? 10 : 8);
    },
    'Σ'(a, S, loc) {
      if (a.length !== 4) fail('args', 'Σ');
      const name = unknown(a[1], 'Σ'), lo = intOf(scalar(a[2], S, loc), 'Σ'), hi = intOf(scalar(a[3], S, loc), 'Σ'); if (hi - lo > 1e6) fail('big');
      const l = child(loc); let s = ZERO; for (let i = lo; i <= hi; i++) { l[name] = Q(BigInt(i)); s = arith('+', s, ev(a[0], S, l)); } return s;
    },
    seq(a, S, loc) {
      if (a.length < 4 || a.length > 5) fail('args', 'seq');
      const name = unknown(a[1], 'seq'), lo = scalar(a[2], S, loc, 'seq'), hi = scalar(a[3], S, loc, 'seq'), st = a[4] ? scalar(a[4], S, loc, 'seq') : ONE;
      if (sgn(st) === 0) fail('domain'); const n = Math.floor(fl(div(sub(hi, lo), st)) + 1e-9); if (n > 5000) fail('big');
      const l = child(loc), out = []; for (let i = 0; i <= n; i++) { l[name] = add(lo, mul(st, Q(BigInt(i)))); out.push(ev(a[0], S, l)); } return L(out);
    },
    nfmin: (a, S, loc) => extremum(a, S, loc, 1, 'nfMin'), nfmax: (a, S, loc) => extremum(a, S, loc, -1, 'nfMax'),
    when(a, S, loc) { if (a.length < 2 || a.length > 4) fail('args', 'when'); const c = ev(a[0], S, loc); if (!isB(c)) fail('args', 'when'); const pick = c ? a[1] : a[2]; return pick ? ev(pick, S, loc) : fail('args', 'when'); },
  };
  function extremum(a, S, loc, sign, label) {
    if (a.length !== 2 && a.length !== 4) fail('args', label);
    const name = unknown(a[1], label), lo = a[2] ? fl(scalar(a[2], S, loc, label)) : -1000, hi = a[3] ? fl(scalar(a[3], S, loc, label)) : 1000;
    if (!(lo < hi)) fail('domain'); return E.minimize(fn1(a[0], name, S, loc), lo, hi, sign);
  }

  /* ── 계산 ── */
  const RESERVED = new Set(['ans', 'and', 'or', 'not', 'define', 'delvar', 'clearaz', 'true', 'false', ...Object.keys(FN), ...Object.keys(RAW), ...Object.keys(CAS)]);
  function lookup(name, S, loc) {
    if (loc && name in loc) return loc[name];
    if (name === 'ans') return S.ans === undefined ? fail('noans') : S.ans;
    if (name === 'true') return true; if (name === 'false') return false;
    const v = S.vars.get(name); if (v === undefined) fail(FN[name] || RAW[name] ? 'needparen' : 'undef', name);
    if (isF(v)) fail('needparen', name); return v;
  }
  const numeric = (v, f) => { if (isT(v) || isB(v) || isF(v) || v === DONE) fail('args'); return map(v, x => isS(x) ? f(x) : fail('args')); };
  let depth = 0;
  function ev(n, S, loc) {
    switch (n.k) {
      case 'num': return n.v;
      case 'const': return n.v === 'π' ? Math.PI : Math.E;
      case 'par': return ev(n.a, S, loc);
      case 'var': return lookup(n.name, S, loc);
      case 'neg': return numeric(ev(n.a, S, loc), neg);
      case 'bin': return arith(n.op, ev(n.a, S, loc), ev(n.b, S, loc));
      case 'rel': {
        const a = ev(n.a, S, loc), b = ev(n.b, S, loc); if (!isS(a) || !isS(b)) fail('args', n.op);
        const c = isQ(a) && isQ(b) ? cmp(a, b) : (x => Math.abs(x) <= 1e-13 * Math.max(Math.abs(fl(a)), Math.abs(fl(b))) ? 0 : Math.sign(x))(fl(a) - fl(b));
        return { '=': c === 0, '≠': c !== 0, '<': c < 0, '>': c > 0, '≤': c <= 0, '≥': c >= 0 }[n.op];
      }
      case 'logic': { const a = ev(n.a, S, loc), b = ev(n.b, S, loc); if (!isB(a) || !isB(b)) fail('args', n.op); return n.op === 'and' ? a && b : a || b; }
      case 'not': { const a = ev(n.a, S, loc); if (!isB(a)) fail('args', 'not'); return !a; }
      case 'post': {
        const a = ev(n.a, S, loc);
        if (n.op === 'ᵀ') return isM(a) ? E.transpose(a) : fail('args', 'ᵀ');
        if (n.op === '!') return numeric(a, fact);
        if (n.op === '%') return numeric(a, x => div(x, Q(100n)));
        if (n.op === '°') return numeric(a, x => S.angle === 'DEG' ? x : fl(x) * D2R);
        return numeric(a, x => S.angle === 'DEG' ? snap(fl(x) / D2R) : x);
      }
      case 'idx': {
        const a = ev(n.a, S, loc), i = n.i.map(x => intOf(ev(x, S, loc), '[ ]'));
        if (isL(a) && i.length === 1) return a.l[i[0] - 1] ?? fail('dim');
        if (isM(a) && i.length === 2) return a.m[i[0] - 1]?.[i[1] - 1] ?? fail('dim');
        if (isM(a) && i.length === 1) return a.m[i[0] - 1] ? M([a.m[i[0] - 1]]) : fail('dim');
        fail('args', '[ ]');
      }
      case 'list': return L(n.l.map(x => { const v = ev(x, S, loc); if (!isS(v) && !isB(v) && !isT(v)) fail('dim'); return v; }));
      case 'mat': return M(n.m.map(r => r.map(x => scalar(x, S, loc, '[ ]'))));
      case 'with': {
        const l = child(loc);
        for (const c of andList(n.c)) { if (c.k !== 'rel' || c.op !== '=' || c.a.k !== 'var') fail('withform'); l[c.a.name] = ev(c.b, S, loc); }
        return ev(n.a, S, l);
      }
      case 'call': {
        if (RAW[n.name]) return RAW[n.name](n.args, S, loc, n);
        const u = !(loc && n.name in loc) && S.vars.get(n.name);
        if (isF(u)) {
          if (u.f.length !== n.args.length) fail('args', n.name); if (++depth > 60) { depth = 0; fail('deep'); }
          const l = Object.create(null); u.f.forEach((p, i) => { l[p] = ev(n.args[i], S, loc); });
          try { return ev(u.body, S, l); } finally { depth--; }
        }
        const f = FN[n.name];
        if (f) { if (n.args.length < f.n[0] || n.args.length > f.n[1]) fail('args', n.name); return f.f(n.args.map(x => ev(x, S, loc)), S); }
        if (n.name in CAS) fail('cas', { name: n.name, alt: CAS[n.name] });
        if ((loc && n.name in loc) || u !== undefined && u !== false) fail('varcall', n.name);
        fail('nofunc', n.name);
      }
      case 'sto': {
        if (RESERVED.has(n.name) || (n.params || []).some(p => RESERVED.has(p))) fail('reserved', n.name);
        if (n.params) { S.vars.set(n.name, { f: n.params, body: n.a, src: n.src }); return DONE; }
        const v = ev(n.a, S, loc); if (isB(v) || v === DONE) fail('args', '→'); S.vars.set(n.name, v); return n.def ? DONE : v;
      }
      case 'del': n.names.forEach(x => S.vars.delete(x)); return DONE;
      case 'clearaz': for (const k of [...S.vars.keys()]) if (k.length === 1) S.vars.delete(k); return DONE;
    }
    fail('syntax');
  }

  /* ── 보여 주기 ── */
  /* 소수 한 개. TI의 Float n처럼 유효숫자 n개까지 보이고, 정수로 떨어진 소수에는 점을 붙인다 */
  function fnum(x, dg) {
    if (x === 0) return dg.k === 'fix' ? (0).toFixed(dg.n) : '0.';
    const s = x < 0 ? '−' : '', a = Math.abs(x);
    if (dg.k === 'fix') { if (a < 1e13) { const t = a.toFixed(dg.n); return (+t === 0 ? '' : s) + (dg.n ? t : t + '.'); } const [m, e] = a.toExponential(dg.n).split('e'); return `${s}${m}ᴇ${+e}`; }
    const [m, ex] = a.toExponential(dg.n - 1).split('e'), e = +ex, d = m.replace('.', '');
    const cut = t => t.replace(/0+$/, '');
    if (e >= dg.n || e < -3) { const f = cut(d.slice(1)); return `${s}${d[0]}.${f}ᴇ${e < 0 ? '−' : ''}${Math.abs(e)}`; }
    if (e >= 0) return `${s}${d.slice(0, e + 1)}.${cut(d.slice(e + 1))}`;
    return `${s}0.${'0'.repeat(-e - 1)}${cut(d)}`;
  }
  const qtext = v => v.d === 1n ? String(v.n).replace('-', '−') : `${String(v.n).replace('-', '−')}/${v.d}`;
  function text(v, S) {
    if (v === DONE) return 'Done';
    if (isB(v)) return String(v);
    if (isT(v)) return `"${v.s}"`;
    if (isQ(v)) return qtext(v);
    if (typeof v === 'number') return fnum(v, S.digits);
    if (isL(v)) return `{${v.l.map(x => text(x, S)).join(',')}}`;
    if (isM(v)) return `[${v.m.map(r => r.map(x => text(x, S)).join(',')).join(';')}]`;
    return '';
  }
  const GREEK = { α: '\\alpha', β: '\\beta', γ: '\\gamma', δ: '\\delta', ε: '\\varepsilon', ζ: '\\zeta', η: '\\eta', θ: '\\theta', ι: '\\iota', κ: '\\kappa', λ: '\\lambda', μ: '\\mu', ν: '\\nu', ξ: '\\xi', ο: 'o', ρ: '\\rho', σ: '\\sigma', τ: '\\tau', υ: '\\upsilon', φ: '\\varphi', χ: '\\chi', ψ: '\\psi', ω: '\\omega', Γ: '\\Gamma', Δ: '\\Delta', Θ: '\\Theta', Λ: '\\Lambda', Φ: '\\Phi', Ψ: '\\Psi', Ω: '\\Omega' };
  const tnum = t => t.replace('−', '-').replace(/ᴇ(−?)(\d+)/, (_, m, d) => `\\text{\\scriptsize E}${m ? '\\text{-}' : ''}${d}`);
  function latex(v, S) {
    if (v === DONE) return '\\text{Done}';
    if (isB(v)) return `\\text{${v}}`;
    if (isT(v)) return `\\text{"${v.s}"}`;
    if (isQ(v)) return v.d === 1n ? String(v.n) : `${v.n < 0n ? '-' : ''}\\frac{${v.n < 0n ? -v.n : v.n}}{${v.d}}`;
    if (typeof v === 'number') return tnum(fnum(v, S.digits));
    if (isL(v)) return `\\left\\{${v.l.map(x => latex(x, S)).join(',\\,')}\\right\\}`;
    if (isM(v)) return `\\begin{bmatrix}${v.m.map(r => r.map(x => latex(x, S)).join('&')).join('\\\\')}\\end{bmatrix}`;
    return '';
  }
  const SHOW = { nsolve: 'nSolve', linsolve: 'linSolve', polyroots: 'polyRoots', nint: 'nInt', nderivative: 'nDerivative', nfmin: 'nfMin', nfmax: 'nfMax', eigvl: 'eigVl', eigvc: 'eigVc', newmat: 'newMat', newlist: 'newList', rowdim: 'rowDim', coldim: 'colDim', dotp: 'dotP', crossp: 'crossP', submat: 'subMat', ipart: 'iPart', fpart: 'fPart', ncr: 'nCr', npr: 'nPr', colaugment: 'colAugment', cumulativesum: 'cumulativeSum', clearaz: 'ClearAZ', delvar: 'DelVar', define: 'Define' };
  const TEXFN = { sin: '\\sin', cos: '\\cos', tan: '\\tan', asin: '\\sin^{-1}', acos: '\\cos^{-1}', atan: '\\tan^{-1}', sinh: '\\sinh', cosh: '\\cosh', tanh: '\\tanh', asinh: '\\sinh^{-1}', acosh: '\\cosh^{-1}', atanh: '\\tanh^{-1}', ln: '\\ln', log: '\\log', exp: '\\exp', det: '\\det', max: '\\max', min: '\\min', gcd: '\\gcd' };
  const ident = s => { const t = [...s].map(c => GREEK[c] ? GREEK[c] + ' ' : c === '_' ? '\\_' : c).join(''); return /^[a-zA-Z]$/.test(s) || GREEK[s] ? t : `\\mathit{${t}}`; };
  const fname = n => TEXFN[n] || `\\operatorname{${(SHOW[n] || n).replace(/_/g, '\\_')}}`;
  const bare = n => n.k === 'par' ? n.a : n;
  function tx(n) {
    switch (n.k) {
      case 'num': return tnum(n.src);
      case 'const': return n.v === 'π' ? '\\pi' : 'e';
      case 'par': return `\\left(${tx(n.a)}\\right)`;
      case 'var': return ident(n.raw || n.name);
      case 'neg': return `-${tx(n.a)}`;
      case 'bin': {
        if (n.op === '÷') return `\\frac{${tx(bare(n.a))}}{${tx(bare(n.b))}}`;
        if (n.op === '^' || n.op === '.^') return `{${tx(n.a)}}^{${n.op === '.^' ? '.\\wedge ' : ''}${tx(bare(n.b))}}`;
        const o = { '+': '+', '-': '-', '×': '\\cdot ', '.×': '\\mathbin{.\\!\\cdot}', '.÷': '\\mathbin{./}', '.+': '\\mathbin{.+}', '.-': '\\mathbin{.-}' }[n.op];
        return `${tx(n.a)}${o}${tx(n.b)}`;
      }
      case 'rel': return `${tx(n.a)}${{ '=': '=', '≠': '\\neq ', '<': '<', '>': '>', '≤': '\\leq ', '≥': '\\geq ' }[n.op]}${tx(n.b)}`;
      case 'logic': return `${tx(n.a)}\\text{ ${n.op} }${tx(n.b)}`;
      case 'not': return `\\text{not }${tx(n.a)}`;
      case 'post': return `${tx(n.a)}${{ '!': '!', '°': '^{\\circ}', 'ʳ': '^{r}', 'ᵀ': '^{\\mathsf{T}}', '%': '\\%' }[n.op]}`;
      case 'idx': return `${tx(n.a)}\\left[${n.i.map(tx).join(',')}\\right]`;
      case 'list': return `\\left\\{${n.l.map(tx).join(',\\,')}\\right\\}`;
      case 'mat': return `\\begin{bmatrix}${n.m.map(r => r.map(tx).join('&')).join('\\\\')}\\end{bmatrix}`;
      case 'with': return `${tx(n.a)}\\,|\\,${tx(n.c)}`;
      case 'call': {
        const a = n.args;
        if (n.name === 'sqrt' && a.length === 1) return `\\sqrt{${tx(bare(a[0]))}}`;
        if (n.name === 'abs' && a.length === 1) return `\\left|${tx(bare(a[0]))}\\right|`;
        if (n.name === 'root' && a.length === 2) return `\\sqrt[${tx(a[1])}]{${tx(bare(a[0]))}}`;
        if (n.name === 'nint' && n.sym && a.length === 4) return `\\int_{${tx(a[2])}}^{${tx(a[3])}}${tx(a[0].k === 'bin' && '+-'.includes(a[0].op) ? { k: 'par', a: a[0] } : a[0])}\\,d${tx(a[1])}`;
        if (n.name === 'Σ' && a.length === 4) return `\\sum_{${tx(a[1])}=${tx(a[2])}}^{${tx(a[3])}}\\left(${tx(bare(a[0]))}\\right)`;
        return `${fname(n.name)}\\left(${a.map(tx).join(',')}\\right)`;
      }
      case 'sto': { const t = ident(n.name) + (n.params ? `\\left(${n.params.map(ident).join(',')}\\right)` : ''); return n.def ? `\\text{Define }${t}=${tx(n.a)}` : n.assign ? `${t}:=${tx(n.a)}` : `${tx(n.a)}\\rightarrow ${t}`; }
      case 'del': return `\\text{DelVar }${n.names.map(ident).join(',')}`;
      case 'clearaz': return '\\text{ClearAZ}';
    }
    return '';
  }

  /* ── 오류를 말로 ── */
  const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1); return w + ((c >= 0xac00 && c <= 0xd7a3 ? (c - 0xac00) % 28 : /[lmnr136780]$/i.test(w) ? 1 : 0) ? a : b); };
  function say(e) {
    const i = e.info, nm = typeof i === 'string' ? (SHOW[i] || i) : '';
    switch (e.code) {
      case 'empty': return ['식을 먼저 넣으세요.', ''];
      case 'syntax': return [i?.blank ? '빈칸(▯)을 채운 뒤 enter를 누르세요.' : i?.want ? `괄호나 쉼표가 맞지 않습니다. ${i.want} 가 있어야 할 자리를 확인하세요.` : '식을 읽을 수 없습니다. 괄호, 쉼표, 연산 기호를 확인하세요.', 'Syntax error', i?.at];
      case 'undef': return [`${josa(nm, '에', '에')} 저장된 값이 없습니다. 값을 먼저 저장하거나(→ 또는 :=) 이름을 확인하세요.`, 'Variable is not defined'];
      case 'noans': return ['앞에서 계산한 값이 아직 없습니다.', 'Variable is not defined'];
      case 'needparen': return [`${josa(nm, '은', '는')} 함수입니다. 괄호와 함께 쓰세요.`, 'Syntax error'];
      case 'varcall': return [`${josa(nm, '은', '는')} 값이 든 변수입니다. 변수 바로 뒤에 괄호가 오면 함수로 읽으니, 곱하려면 ×를 넣으세요.`, 'Argument error'];
      case 'nofunc': return [`${josa(nm, '이라는', '라는')} 함수는 이 계산기에 없습니다. catalog에서 이름을 확인하세요.`, 'Function is not defined'];
      case 'args': return [nm ? `${nm}에 넣은 값의 개수나 종류가 맞지 않습니다.` : '함수에 넣은 값의 종류가 맞지 않습니다.', 'Argument error'];
      case 'div0': return ['0으로 나누었습니다. 실제 계산기에서는 undef로 나옵니다.', 'undef'];
      case 'nonreal': return ['실수 범위에서 답이 없습니다(음수의 제곱근 같은 경우).', 'Non-real result'];
      case 'domain': return ['이 함수가 계산할 수 없는 값입니다.', 'Domain error'];
      case 'big': return ['수가 너무 크거나 항이 너무 많습니다.', 'Overflow'];
      case 'dim': return ['크기가 맞지 않습니다. 행과 열의 개수를 확인하세요.', 'Dimension mismatch'];
      case 'matnum': return ['행렬과 수는 더하거나 뺄 수 없습니다. 칸마다 더하려면 .+ 를 씁니다.', 'Dimension mismatch'];
      case 'matdiv': return ['행렬로는 나눌 수 없습니다. 역행렬(^⁻1)을 곱하세요.', 'Data type'];
      case 'singular': return ['역행렬이 없는 행렬입니다(행렬식이 0).', 'Singular matrix'];
      case 'reserved': return [`${josa(nm, '은', '는')} 계산기가 쓰는 이름이라 변수 이름으로 쓸 수 없습니다.`, 'Invalid variable name'];
      case 'cas': return [`${josa(i.name, '은', '는')} CAS 기종에만 있습니다.${i.alt ? ` 여기서는 ${i.alt}를 쓰세요.` : ''}`, ''];
      case 'nonlinear': return ['일차식이 아닙니다. linSolve는 일차 연립방정식만 풉니다. 한 식이면 nSolve를 쓰세요.', 'Argument error'];
      case 'notpoly': return ['다항식이 아닙니다. polyRoots는 다항식만 받습니다. 다른 식은 nSolve로 풉니다.', 'Argument error'];
      case 'complexeig': return ['고윳값이 복소수입니다. 이 계산기는 실수 고윳값만 보여 줍니다.', 'Non-real result'];
      case 'withform': return ['| 뒤에는 x=3 처럼 변수=값 꼴만 쓸 수 있습니다. 여러 개는 and로 잇습니다.', 'Argument error'];
      case 'deep': return ['함수가 자기 자신을 너무 여러 번 부릅니다.', 'Recursion too deep'];
    }
    return ['계산하지 못했습니다.', ''];
  }

  /* ── 한 줄 계산 ── */
  const newState = () => ({ vars: new Map(), ans: undefined, angle: 'RAD', digits: { k: 'float', n: 6 }, mode: 'auto' });
  /* 끝까지 닫지 않은 괄호는 기기처럼 닫아 준다 */
  function closed(src) { let d = 0; for (const c of src) { if (c === '(') d++; else if (c === ')' && d) d--; } return d ? src + ')'.repeat(d) : src; }
  function run(src, S, opt = {}) {
    src = closed(String(src));
    const out = { src, notes: [] }; let ast;
    try { ast = E.parse(src); if (ast.k === 'sto' && ast.params) ast.src = src; out.etex = tx(ast); }
    catch (e) { if (!(e instanceof E.CalcError)) throw e; const [msg, ti, at] = say(e); return { ...out, err: msg, ti, at, code: e.code }; }
    const keep = new Map(S.vars);
    try {
      S.notes = out.notes; depth = 0;
      let v = ev(ast, S, null);
      if ((opt.approx || S.mode === 'approx') && v !== DONE) v = approx(v);
      if (v !== DONE) S.ans = v;
      Object.assign(out, { value: v, text: text(v, S), tex: latex(v, S), exact: v !== DONE && hasQ(v) });
    } catch (e) {
      S.vars = keep;
      if (!(e instanceof E.CalcError)) { if (e instanceof RangeError) return { ...out, err: '식이 너무 깊거나 수가 너무 큽니다.', ti: 'Overflow', code: 'big' }; throw e; }
      const [msg, ti] = say(e); Object.assign(out, { err: msg, ti, code: e.code });
    } finally { S.notes = null; }
    return out;
  }
  const hasQ = v => isQ(v) ? v.d !== 1n : isL(v) ? v.l.some(hasQ) : isM(v) ? v.m.some(r => r.some(hasQ)) : false;
  /* 저장: BigInt는 글자로 바꿔 둔다 */
  const pack = v => isQ(v) ? { q: [String(v.n), String(v.d)] } : typeof v === 'number' ? { x: v } : isL(v) ? { l: v.l.map(pack) } : isM(v) ? { m: v.m.map(r => r.map(pack)) } : isT(v) ? { s: v.s } : isB(v) ? { b: v } : isF(v) ? { f: v.src } : null;
  const unpack = o => !o ? undefined : o.q ? Q(BigInt(o.q[0]), BigInt(o.q[1])) : 'x' in o ? o.x : o.l ? L(o.l.map(unpack)) : o.m ? M(o.m.map(r => r.map(unpack))) : 's' in o ? { s: o.s } : 'b' in o ? o.b : undefined;
  function dump(S) { return { v: [...S.vars].map(([k, v]) => [k, pack(v)]).filter(x => x[1]), ans: S.ans === undefined ? null : pack(S.ans), angle: S.angle, digits: S.digits, mode: S.mode }; }
  function load(o) {
    const S = newState(); if (!o) return S;
    try {
      for (const [k, p] of o.v || []) { if (p.f) { try { const a = E.parse(p.f); if (a.k === 'sto' && a.params) S.vars.set(a.name, { f: a.params, body: a.a, src: p.f }); } catch { /* 읽지 못한 함수는 버린다 */ } } else { const v = unpack(p); if (v !== undefined) S.vars.set(k, v); } }
      S.ans = unpack(o.ans); if (o.angle === 'DEG') S.angle = 'DEG'; if (o.mode === 'approx') S.mode = 'approx';
      if (o.digits && (o.digits.k === 'float' || o.digits.k === 'fix') && o.digits.n >= 0 && o.digits.n <= 12) S.digits = { k: o.digits.k, n: o.digits.n };
    } catch { return newState(); }
    return S;
  }
  return { run, newState, dump, load, text, latex, fnum, SHOW, FN, RAW, CAS, isF, DONE };
})();
/* 계산기 화면. 어디서든 띄워 쓰는 창이고, 자판은 TI-Nspire CX II의 글쇠 묶음을 따랐다(ctrl을 먼저 누르면 글쇠 위의 작은 글씨가 들어간다) */
const CALC = (() => {
  const C = CALC_CORE, BOX = '▯';
  let el = null, hist, inp, pop, msg, S = null, st = null, mod = '', back = 0, popKind = '', drag = null;
  const q = (s, r = el) => r.querySelector(s);
  function restore() {
    const o = LS.get('calc', null) || {}; S = C.load(o.S);
    st = { hist: Array.isArray(o.hist) ? o.hist.filter(h => h && typeof h.e === 'string').slice(-40) : [], pos: o.pos && Number.isFinite(o.pos.x) && Number.isFinite(o.pos.y) ? o.pos : null, fold: !!o.fold, tipped: +o.tipped || 0, draft: typeof o.draft === 'string' ? o.draft : '' };
  }
  const keep = () => LS.set('calc', { S: C.dump(S), hist: st.hist.slice(-40), pos: st.pos, fold: st.fold, tipped: st.tipped, draft: inp ? inp.value : st.draft });

  /* 글쇠: [이름, 글쇠에 보이는 것, { c: ctrl과 함께, s: shift와 함께, w: 폭, cls }] */
  const KEYS = [
    ['ctrl', 'ctrl', { cls: 'm' }], ['shift', 'shift', { cls: 'm' }], ['menu', 'menu', { cls: 'f' }], ['var', 'var', { c: ['sto', 'sto→'], cls: 'f' }], ['tab', 'tab', { cls: 'f' }], ['up', '▲', { cls: 'f', label: '앞에서 넣은 식 불러오기' }], ['del', 'del', { c: ['clear', 'clear'], cls: 'f' }],
    ['eq', '=', { c: ['rel', '≠≥'] }], ['trig', 'trig'], ['7', '7', { cls: 'n' }], ['8', '8', { cls: 'n' }], ['9', '9', { cls: 'n' }], ['tmpl', '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 9h9v11H4zM16 3h5v6h-5z"/></svg>', { c: ['assign', ':='], label: '수식 템플릿' }], ['cat', '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 6.5C10 5 7 4.6 3.5 5v13c3.5-.4 6.5 0 8.5 1.5 2-1.5 5-1.9 8.5-1.5V5C17 4.6 14 5 12 6.5zM12 6.5V19.5"/></svg>', { c: ['sym', '∞β°'], label: 'catalog, 함수 목록' }],
    ['pow', '^', { c: ['nroot', 'ⁿ√'] }], ['sq', 'x²', { c: ['sqrt', '√'] }], ['4', '4', { cls: 'n' }], ['5', '5', { cls: 'n' }], ['6', '6', { cls: 'n' }], ['mul', '×'], ['div', '÷', { c: ['frac', '▯/▯'] }],
    ['ex', 'eˣ', { c: ['ln', 'ln'] }], ['ten', '10ˣ', { c: ['log', 'log'] }], ['1', '1', { cls: 'n' }], ['2', '2', { cls: 'n' }], ['3', '3', { cls: 'n' }], ['add', '+', { s: ['int', '∫'] }], ['sub', '−', { s: ['dif', 'd/dx'] }],
    ['lp', '(', { c: ['lb', '[ ]'] }], ['rp', ')', { c: ['lc', '{ }'] }], ['0', '0', { cls: 'n' }], ['dot', '.', { cls: 'n' }], ['neg', '(−)', { c: ['ans', 'ans'], label: '음수 부호' }], ['enter', 'enter', { c: ['approx', '≈'], cls: 'go', w: 2 }],
    ['ee', 'EE', { label: '10의 거듭제곱' }], ['pi', 'π▸'], ['comma', ','], ['left', '◀', { cls: 'f', label: '왼쪽으로' }], ['right', '▶', { cls: 'f', label: '오른쪽으로' }], ['punc', '?!▸'], ['esc', 'esc', { c: ['undo', 'undo'], cls: 'f' }],
  ];
  const INS = { eq: '=', pow: '^', sq: '^2', mul: '×', div: '/', add: '+', sub: '−', lp: '(', dot: '.', neg: '-', ee: 'ᴇ', comma: ',', ex: 'ℯ^(', ten: '10^(', ln: 'ln(', log: 'log(', sqrt: '√(', nroot: `root(${BOX},${BOX})`, frac: `(${BOX})/(${BOX})`, lb: `[${BOX}]`, lc: `{${BOX}}`, ans: 'ans', assign: ':=', sto: '→', int: `∫(${BOX},${BOX},${BOX},${BOX})`, dif: `nDerivative(${BOX},${BOX}=${BOX})` };
  const LEAD = new Set(['pow', 'sq', 'mul', 'div', 'add', 'sub']);                       // 빈 줄에서 누르면 ans가 먼저 들어가는 글쇠
  const PAL = {
    trig: [['sin', 'sin('], ['cos', 'cos('], ['tan', 'tan('], ['sin⁻¹', 'sin⁻¹('], ['cos⁻¹', 'cos⁻¹('], ['tan⁻¹', 'tan⁻¹(']],
    pi: [['π', 'π'], ['ℯ', 'ℯ'], ['θ', 'θ'], ['°', '°'], ['ʳ', 'ʳ']],
    punc: [['!', '!'], ['%', '%'], ['°', '°'], ['_', '_'], ['|', '|']],
    rel: [['≠', '≠'], ['<', '<'], ['>', '>'], ['≤', '≤'], ['≥', '≥']],
    sym: [['|', '|'], ['→', '→'], ['ᵀ', 'ᵀ'], ['°', '°'], ['ʳ', 'ʳ'], ['≠', '≠'], ['≤', '≤'], ['≥', '≥'], ['θ', 'θ'], ['δ', 'δ'], ['ω', 'ω'], ['λ', 'λ'], ['σ', 'σ'], ['ε', 'ε'], ['Δ', 'Δ']],
  };
  const PAL_NAME = { trig: '삼각함수', pi: 'π와 각도 표시', punc: '기호', rel: '부등호', sym: '기호 모음' };
  const TMPL = [['분수', `(${BOX})/(${BOX})`, '\\frac{▯}{▯}'], ['지수', `^(${BOX})`, '▯^{▯}'], ['제곱근', '√(', '\\sqrt{▯}'], ['n제곱근', `root(${BOX},${BOX})`, '\\sqrt[▯]{▯}'], ['e의 지수', 'ℯ^(', 'e^{▯}'], ['로그', `log(${BOX},${BOX})`, '\\log_{▯}▯'], ['절댓값', 'abs(', '|▯|'],
    ['2×2 행렬', `[${BOX},${BOX};${BOX},${BOX}]`, '\\begin{bmatrix}▯&▯\\\\▯&▯\\end{bmatrix}'], ['m×n 행렬', '!matrix', '\\begin{bmatrix}▯&\\cdots\\\\\\vdots&\\end{bmatrix}'], ['연립방정식', '!linsys', '\\begin{cases}▯\\\\▯\\end{cases}'], ['합', `Σ(${BOX},${BOX},${BOX},${BOX})`, '\\sum_{▯}^{▯}▯'], ['정적분', `∫(${BOX},${BOX},${BOX},${BOX})`, '\\int_{▯}^{▯}▯'], ['한 점의 미분', `nDerivative(${BOX},${BOX}=${BOX})`, '\\frac{d}{d▯}▯']];
  /* 자주 쓰는 메뉴. [CX II 번호, CX II CAS 번호, 기기의 이름, 넣을 것] */
  const MENU = [
    ['1 Actions', [['1 1', '1 1', 'Define', `Define ${BOX}=${BOX}`], ['1 3', '1 3', 'Delete Variable', `DelVar ${BOX}`], ['1 4', '1 4', 'Clear a-z', '!clearaz'], ['1 5', '1 5', 'Clear History', '!clearhist']]],
    ['3 Algebra', [['3 1', '3 6', 'Numerical Solve', `nSolve(${BOX},${BOX})`], ['3 2', '3 7 2', 'Solve System of Linear Equations', '!linsys'], ['3 3 1', '3 8 1', 'Find Roots of Polynomial', `polyRoots(${BOX},${BOX})`]]],
    ['4 Calculus', [['4 1', '4 F 1', 'Numerical Derivative at a Point', `nDerivative(${BOX},${BOX}=${BOX})`], ['4 2', '4 F 3', 'Numerical Integral', `nInt(${BOX},${BOX},${BOX},${BOX})`], ['4 3', '4 5', 'Sum', `Σ(${BOX},${BOX},${BOX},${BOX})`], ['4 5', '4 F 4', 'Numerical Function Minimum', `nfMin(${BOX},${BOX},${BOX},${BOX})`], ['4 6', '4 F 5', 'Numerical Function Maximum', `nfMax(${BOX},${BOX},${BOX},${BOX})`]]],
    ['7 Matrix & Vector', [['7 1 1', '7 1 1', 'Create ▸ Matrix', '!matrix'], ['7 1 3', '7 1 3', 'Create ▸ Identity', 'identity('], ['7 2', '7 2', 'Transpose', 'ᵀ'], ['7 3', '7 3', 'Determinant', 'det('], ['7 5', '7 5', 'Reduced Row-Echelon Form', 'rref('], ['7 6', '7 6', 'Simultaneous', `simult(${BOX},${BOX})`], ['7 B 4', '7 B 4', 'Advanced ▸ Eigenvalues', 'eigVl('], ['7 B 5', '7 B 5', 'Advanced ▸ Eigenvectors', 'eigVc(']]],
  ];
  const CATALOG = [['abs(', 'abs(값)', '절댓값'], ['approx(', 'approx(식)', '소수로 계산'], ['augment(', 'augment(행렬1,행렬2)', '행렬을 옆으로 붙임'], ['ceiling(', 'ceiling(값)', '올림'], ['colAugment(', 'colAugment(행렬1,행렬2)', '행렬을 아래로 붙임'], ['cos(', 'cos(각)', ''], ['cos⁻¹(', 'cos⁻¹(값)', ''], ['crossP(', 'crossP(벡터1,벡터2)', '벡터의 외적'],
    ['Define ', 'Define 이름(변수)=식', '함수나 변수를 정의'], ['DelVar ', 'DelVar 이름', '변수 지우기'], ['det(', 'det(행렬)', '행렬식'], ['diag(', 'diag(리스트)', '대각행렬'], ['dim(', 'dim(리스트나 행렬)', '크기'], ['dotP(', 'dotP(벡터1,벡터2)', '벡터의 내적'], ['eigVc(', 'eigVc(행렬)', '고유벡터(열마다 하나)'], ['eigVl(', 'eigVl(행렬)', '고윳값'],
    ['exp(', 'exp(값)', 'e의 거듭제곱'], ['floor(', 'floor(값)', '내림'], ['identity(', 'identity(n)', '단위행렬'], ['linSolve(', 'linSolve({식1,식2},{x,y})', '일차 연립방정식'], ['ln(', 'ln(값)', '자연로그'], ['log(', 'log(값[,밑])', '로그, 밑을 빼면 10'], ['max(', 'max(값1,값2) 또는 max(리스트)', '큰 값'], ['mean(', 'mean(리스트)', '평균'], ['min(', 'min(값1,값2) 또는 min(리스트)', '작은 값'], ['mod(', 'mod(값1,값2)', '나머지'],
    ['nDerivative(', 'nDerivative(식,변수=값[,차수])', '한 점의 미분값'], ['newMat(', 'newMat(행,열)', '0으로 찬 행렬'], ['nfMax(', 'nfMax(식,변수[,아래,위])', '최대가 되는 자리'], ['nfMin(', 'nfMin(식,변수[,아래,위])', '최소가 되는 자리'], ['nInt(', 'nInt(식,변수,아래끝,위끝)', '정적분'], ['norm(', 'norm(행렬이나 벡터)', '크기(제곱합의 제곱근)'],
    ['nSolve(', 'nSolve(식,변수[=초깃값][,아래,위])', '방정식의 실근 하나'], ['polyRoots(', 'polyRoots(다항식,변수) 또는 polyRoots({계수})', '다항식의 실근 모두'], ['product(', 'product(리스트)', '모두 곱함'], ['ref(', 'ref(행렬)', '행 사다리꼴'], ['root(', 'root(값,n)', 'n제곱근'], ['round(', 'round(값,자릿수)', '반올림'], ['rref(', 'rref(행렬)', '기약 행 사다리꼴'],
    ['seq(', 'seq(식,변수,처음,끝[,간격])', '리스트 만들기'], ['sign(', 'sign(값)', '부호'], ['simult(', 'simult(계수행렬,상수벡터)', '연립방정식을 행렬로'], ['sin(', 'sin(각)', ''], ['sin⁻¹(', 'sin⁻¹(값)', ''], ['sinh(', 'sinh(값)', ''], ['subMat(', 'subMat(행렬,행1,열1,행2,열2)', '행렬의 일부'], ['sum(', 'sum(리스트)', '모두 더함'], ['tan(', 'tan(각)', ''], ['tan⁻¹(', 'tan⁻¹(값)', ''], ['trace(', 'trace(행렬)', '대각합'], ['when(', 'when(조건,참일 때,거짓일 때)', '조건에 따라 고름']];
  const DIGITS = [['float', 6], ['float', 4], ['float', 8], ['float', 10], ['float', 12], ['fix', 2], ['fix', 3], ['fix', 4]];
  const dname = d => d.k === 'fix' ? `Fix ${d.n}` : `Float ${d.n}`;
  const NOTE = { shadow: n => `${n.name}에 저장된 값이 있습니다. 여기서는 미지수로 보고 풀었지만, 실제 계산기에서는 저장된 값이 먼저 들어가 답이 틀어질 수 있습니다. 미지수는 저장하지 않은 이름으로 쓰거나 DelVar ${n.name} 로 지우세요.` };

  function build() {
    el = document.createElement('section'); el.id = 'calc'; el.className = 'calc'; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '계산기');
    const key = ([k, t, o = {}]) => `<button data-c="key" data-v="${k}" class="${o.cls || ''}"${o.w ? ` style="grid-column:span ${o.w}"` : ''}${o.label ? ` aria-label="${o.label}" title="${o.label}"` : ''}${o.cls === 'm' ? ' aria-pressed="false"' : ''}>${o.c ? `<small class="c">${o.c[1]}</small>` : ''}${o.s ? `<small class="s">${o.s[1]}</small>` : ''}<span>${t}</span></button>`;
    el.innerHTML = `<header class="calc-top"><b>계산기</b><button data-c="angle" aria-label="각도 단위. 누르면 바뀝니다"></button><button data-c="mode" aria-label="계산 방식. 누르면 바뀝니다"></button><button data-c="digits" aria-label="보이는 자릿수"></button><span class="calc-gap"></span><button class="x" data-c="fold" aria-label="자판 접기"></button><button class="x" data-c="close" aria-label="계산기 닫기">×</button></header>
      <div class="calc-hist" tabindex="0" aria-label="계산 기록"></div>
      <p class="calc-msg" role="status" hidden></p>
      <div class="calc-line"><input class="calc-in" type="text" inputmode="none" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="식 넣는 줄"></div>
      <div class="calc-seq" hidden></div>
      <div class="calc-pad"><div class="calc-keys">${KEYS.map(key).join('')}</div>
      <div class="calc-abc">${[...'abcdefghijklmnopqrstuvwxyz_'].map(c => `<button data-c="ch" data-v="${c}">${c}</button>`).join('')}</div>
      <div class="calc-pop" hidden></div></div>`;
    document.body.append(el);
    hist = q('.calc-hist'); inp = q('.calc-in'); pop = q('.calc-pop'); msg = q('.calc-msg');
    el.addEventListener('click', click);
    el.addEventListener('keydown', e => { e.stopPropagation(); typed(e); });
    for (const n of ['keyup', 'keypress']) el.addEventListener(n, e => e.stopPropagation());
    inp.addEventListener('input', () => { back = 0; say(''); const a = inp.selectionStart, v = inp.value.replace(/\*/g, '×'); if (v !== inp.value) { inp.value = v; inp.setSelectionRange(a, a); } });
    const top = q('.calc-top');
    top.addEventListener('pointerdown', e => { if (e.target.closest('button') || matchMedia('(max-width: 520px)').matches) return; const r = el.getBoundingClientRect(); drag = { id: e.pointerId, dx: e.clientX - r.left, dy: e.clientY - r.top }; try { top.setPointerCapture(e.pointerId); } catch { /* 이미 뗀 손가락 */ } e.preventDefault(); });
    top.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; st.pos = { x: e.clientX - drag.dx, y: e.clientY - drag.dy }; place(); });
    for (const n of ['pointerup', 'pointercancel']) top.addEventListener(n, e => { if (drag && e.pointerId === drag.id) { drag = null; keep(); } });
    addEventListener('resize', () => { if (el && !el.hidden) place(); });
  }
  /* 창의 자리. 끌어서 옮긴 자리를 기억하고, 화면 밖으로 나가지 않게 한다 */
  function place() {
    if (matchMedia('(max-width: 520px)').matches || !st.pos) { el.style.left = el.style.top = ''; return; }
    const w = el.offsetWidth, h = el.offsetHeight, x = Math.max(4, Math.min(st.pos.x, innerWidth - w - 4)), y = Math.max(4, Math.min(st.pos.y, innerHeight - Math.min(h, 120)));
    el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.right = el.style.bottom = 'auto';
  }
  const focusIn = () => { try { inp.focus({ preventScroll: true }); } catch { /* 가려진 창 */ } };
  function say(t, ti) { msg.hidden = !t; msg.innerHTML = t ? `${esc(t)}${ti ? ` <span class="mu">실제 계산기: ${esc(ti)}</span>` : ''}` : ''; }
  function draw() {
    q('[data-c=angle]').textContent = S.angle; q('[data-c=mode]').textContent = S.mode === 'approx' ? 'Approx' : 'Auto'; q('[data-c=digits]').textContent = dname(S.digits);
    q('[data-c=fold]').textContent = st.fold ? '▴' : '▾'; q('[data-c=fold]').setAttribute('aria-label', st.fold ? '자판 펴기' : '자판 접기'); q('.calc-pad').hidden = st.fold;
    hist.innerHTML = st.hist.length ? st.hist.map((h, i) => `<div class="calc-row"><button class="calc-e" data-c="paste" data-v="e${i}" aria-label="이 식을 다시 넣기">${h.et ? tex('\\displaystyle ' + h.et) : esc(h.e)}</button><button class="calc-r" data-c="paste" data-v="r${i}" aria-label="이 결과를 넣기">${h.rt ? tex('\\displaystyle ' + h.rt) : esc(h.r)}</button>${(h.n || []).map(t => `<p class="calc-note">${esc(t)}</p>`).join('')}</div>`).join('')
      : '<p class="calc-note" style="padding:10px 0">식을 넣고 enter를 누릅니다. ctrl을 누른 다음 enter를 누르면 소수로 나옵니다. 기록의 식이나 결과를 누르면 아래 줄에 다시 들어갑니다.</p>';
    hist.scrollTop = hist.scrollHeight; mods();
  }
  function mods() { el.dataset.mod = mod; for (const b of el.querySelectorAll('.calc-keys .m')) b.setAttribute('aria-pressed', b.dataset.v === mod); }

  /* ── 넣기 ── */
  function insert(text) {
    const a = inp.selectionStart ?? inp.value.length, b = inp.selectionEnd ?? a, close = text.endsWith('(') && !text.includes(BOX);
    inp.setRangeText(close ? text + ')' : text, a, b, 'end');
    const i = text.indexOf(BOX); if (i >= 0) inp.setSelectionRange(a + i, a + i + 1); else if (close) inp.setSelectionRange(a + text.length, a + text.length);
    back = 0; say(''); focusIn();
  }
  function nextBox() { const v = inp.value; let i = v.indexOf(BOX, inp.selectionEnd ?? 0); if (i < 0) i = v.indexOf(BOX); if (i >= 0) inp.setSelectionRange(i, i + 1); else inp.setSelectionRange(v.length, v.length); focusIn(); }
  function del() { const a = inp.selectionStart ?? 0, b = inp.selectionEnd ?? a; if (a !== b) inp.setRangeText('', a, b, 'end'); else if (a > 0) { const n = inp.value.slice(a - 2, a) === '⁻¹' ? 2 : 1; inp.setRangeText('', a - n, a, 'end'); } back = 0; say(''); focusIn(); }
  function move(d) { const a = d < 0 ? Math.max(0, (inp.selectionStart ?? 0) - 1) : Math.min(inp.value.length, (inp.selectionEnd ?? 0) + 1); inp.setSelectionRange(a, a); focusIn(); }
  function recall() { const l = st.hist; if (!l.length) return; back = Math.min(back + 1, l.length); inp.value = l[l.length - back].e; inp.setSelectionRange(inp.value.length, inp.value.length); focusIn(); }
  let undoText = null;
  function enter(approx) {
    let src = inp.value.trim();
    if (!src) { const last = st.hist[st.hist.length - 1]; if (!last) { say('식을 먼저 넣으세요.'); return; } src = last.e; }
    const r = C.run(src, S, { approx });
    if (r.err) { say(r.err, r.ti); if (Number.isInteger(r.at)) inp.setSelectionRange(r.at, r.at); focusIn(); return; }
    const notes = r.notes.map(n => NOTE[n.k]?.(n)).filter(Boolean);
    if (r.exact && !approx && st.tipped < 3) { st.tipped++; notes.push('분수로 나왔습니다. 소수로 보려면 ctrl을 누른 다음 enter를 누르거나, 수에 소수점을 찍어 넣습니다(예: 3.).'); }
    st.hist.push({ e: r.src || src, et: r.etex || '', r: r.text, rt: r.tex, n: notes }); if (st.hist.length > 40) st.hist.shift();
    undoText = null; inp.value = ''; back = 0; say(''); draw(); keep(); focusIn();
  }
  const wrap = t => /[\/]|^−/.test(t) && !/^[[{"]/.test(t) ? `(${t})` : t;                 // 분수나 음수 결과는 괄호로 싸서 넣는다

  /* ── 작은 창: 메뉴, catalog, 변수, 기호 ── */
  function show(kind, html) { popKind = kind; pop.innerHTML = html; pop.hidden = false; pop.scrollTop = 0; }
  function hide() { popKind = ''; pop.hidden = true; pop.innerHTML = ''; }
  const head = t => `<div class="calc-ph"><b>${t}</b><button data-c="hide" aria-label="닫기">닫기</button></div>`;
  const stepper = (name, v, label) => `<div class="calc-step"><span>${label}</span><button data-c="step" data-v="${name}-" aria-label="${label} 줄이기">−</button><output id="calc-${name}">${v}</output><button data-c="step" data-v="${name}+" aria-label="${label} 늘리기">+</button></div>`;
  const POPS = {
    palette: k => show(k, `${head(PAL_NAME[k])}<div class="calc-pal">${PAL[k].map(([t, v]) => `<button data-c="ins" data-v="${esc(v)}">${esc(t)}</button>`).join('')}</div>`),
    tmpl: () => show('tmpl', `${head('템플릿')}<div class="calc-tm">${TMPL.map(([t, v, x]) => `<button data-c="${v[0] === '!' ? 'do' : 'ins'}" data-v="${esc(v[0] === '!' ? v.slice(1) : v)}" aria-label="${t}">${tex(x.replace(/▯/g, '\\square '))}<span>${t}</span></button>`).join('')}</div>`),
    menu: () => show('menu', `${head('menu')}${MENU.map(([g, l]) => `<h4>${g}</h4><ul>${l.map(([n, c, t, v]) => `<li><button data-c="${v[0] === '!' ? 'do' : 'ins'}" data-v="${esc(v[0] === '!' ? v.slice(1) : v)}"><span>${esc(t)}</span><small>menu ${n}${c !== n ? ` · CAS는 ${c}` : ''}</small></button></li>`).join('')}</ul>`).join('')}
      <h4>이 앱에서만</h4><ul><li><button data-c="do" data-v="reset"><span>시험장처럼 모두 초기화</span><small>기록, 변수, 설정을 지우고 RAD · Auto · Float 6으로</small></button></li></ul>
      <p class="calc-note">menu 뒤의 번호는 기기에서 이어서 누르는 글쇠입니다. OS 버전에 따라 다를 수 있으니 기기 화면에서 한 번 확인하세요.</p>`),
    cat: () => show('cat', `${head('catalog')}<ul>${CATALOG.map(([v, s, d]) => `<li><button data-c="ins" data-v="${esc(v)}"><span>${esc(s)}</span>${d ? `<small>${esc(d)}</small>` : ''}</button></li>`).join('')}</ul>`),
    vars: () => { const l = [...S.vars].sort((a, b) => a[0].localeCompare(b[0])); show('vars', `${head('저장된 변수')}${l.length ? `<ul>${l.map(([k, v]) => `<li><button data-c="ins" data-v="${esc(C.isF(v) ? k + '(' : k)}"><span>${esc(C.isF(v) ? `${k}(${v.f.join(',')})` : k)}</span><small>${esc(C.isF(v) ? '함수' : C.text(v, S))}</small></button></li>`).join('')}</ul>` : '<p class="calc-note">저장된 변수가 없습니다. 값 뒤에 ctrl, var를 차례로 누르고 이름을 넣으면 저장됩니다(예: 703.717→a1).</p>'}`); },
    digits: () => show('digits', `${head('보이는 자릿수')}<div class="calc-pal">${DIGITS.map(([k, n]) => `<button data-c="setd" data-v="${k}${n}" aria-pressed="${S.digits.k === k && S.digits.n === n}">${dname({ k, n })}</button>`).join('')}</div><p class="calc-note">기기에서는 home, 5, 2를 차례로 눌러 Display Digits에서 고릅니다. 초기화한 기기는 Float 6입니다.</p>`),
    matrix: () => show('matrix', `${head('행렬 만들기')}${stepper('mr', 2, '행')}${stepper('mc', 2, '열')}<div class="calc-pal"><button data-c="do" data-v="putmatrix" class="go">넣기</button></div><p class="calc-note">칸은 tab으로 옮겨 가며 채웁니다.</p>`),
    linsys: () => show('linsys', `${head('일차 연립방정식')}${stepper('le', 2, '식의 수')}<div class="calc-pal"><button data-c="do" data-v="putlinsys" class="go">넣기</button></div><p class="calc-note">미지수 이름은 x, y, z 순서로 들어갑니다. 넣은 뒤에 고쳐도 됩니다.</p>`),
  };
  const UNK = ['x', 'y', 'z', 'u', 'v', 'w'];
  const DO = {
    matrix: () => POPS.matrix(), linsys: () => POPS.linsys(),
    putmatrix() { const r = +q('#calc-mr').textContent, c = +q('#calc-mc').textContent; hide(); insert(`[${Array.from({ length: r }, () => Array(c).fill(BOX).join(',')).join(';')}]`); },
    putlinsys() { const n = +q('#calc-le').textContent; hide(); insert(`linSolve({${Array(n).fill(BOX).join(',')}},{${UNK.slice(0, n).join(',')}})`); },
    clearaz() { hide(); enterText('ClearAZ'); },
    clearhist() { hide(); st.hist = []; draw(); keep(); focusIn(); },
    reset() { hide(); S = C.newState(); st.hist = []; st.tipped = 0; inp.value = ''; seq = null; drawSeq(); say(''); draw(); keep(); focusIn(); },
  };
  function enterText(t) { inp.value = t; enter(false); }

  function press(k) {
    const o = KEYS.find(x => x[0] === k)?.[2] || {};
    if (k === 'ctrl' || k === 'shift') { mod = mod === k ? '' : k; mods(); focusIn(); return; }
    const m = mod; mod = ''; mods();
    const act = m === 'ctrl' && o.c ? o.c[0] : m === 'shift' && o.s ? o.s[0] : k;
    if (act !== 'esc' && act !== 'menu' && popKind && !['trig', 'tmpl', 'cat', 'var', 'pi', 'punc', 'rel', 'sym'].includes(act)) hide();
    switch (act) {
      case 'enter': return enter(false);
      case 'approx': return enter(true);
      case 'del': return del();
      case 'clear': undoText = inp.value; inp.value = ''; say(''); return focusIn();
      case 'undo': if (undoText !== null) { inp.value = undoText; undoText = null; } return focusIn();
      case 'esc': if (popKind) hide(); else say(''); return focusIn();
      case 'tab': return nextBox();
      case 'up': return recall();
      case 'left': return move(-1);
      case 'right': return move(1);
      case 'menu': return popKind === 'menu' ? hide() : POPS.menu();
      case 'cat': return popKind === 'cat' ? hide() : POPS.cat();
      case 'var': return popKind === 'vars' ? hide() : POPS.vars();
      case 'tmpl': return popKind === 'tmpl' ? hide() : POPS.tmpl();
      case 'trig': case 'pi': case 'punc': case 'rel': case 'sym': return popKind === act ? hide() : POPS.palette(act);
      case 'rp': if (inp.selectionStart === inp.selectionEnd && inp.value[inp.selectionStart] === ')') return move(1); return insert(')');
    }
    if (/^\d$/.test(act)) return insert(act);
    const t = INS[act]; if (t === undefined) return;
    insert(LEAD.has(act) && !inp.value && S.ans !== undefined ? 'ans' + t : t);
  }
  function click(e) {
    const b = e.target.closest('[data-c]'); if (!b) return;
    const v = b.dataset.v;
    switch (b.dataset.c) {
      case 'key': return press(v);
      case 'ch': { const up = mod === 'shift'; mod = ''; mods(); return insert(up ? v.toUpperCase() : v); }
      case 'ins': hide(); return insert(v);
      case 'do': return DO[v]?.();
      case 'hide': hide(); return focusIn();
      case 'step': { const o = q('#calc-' + v.slice(0, 2)), lim = v.startsWith('le') ? [2, 6] : [1, 6]; o.textContent = Math.max(lim[0], Math.min(lim[1], +o.textContent + (v.endsWith('+') ? 1 : -1))); return; }
      case 'paste': { const h = st.hist[+v.slice(1)]; if (h) insert(v[0] === 'e' ? h.e : wrap(h.r)); return; }
      case 'angle': S.angle = S.angle === 'RAD' ? 'DEG' : 'RAD'; draw(); keep(); return focusIn();
      case 'mode': S.mode = S.mode === 'approx' ? 'auto' : 'approx'; draw(); keep(); return focusIn();
      case 'digits': return popKind === 'digits' ? hide() : (st.fold && (st.fold = false, draw()), POPS.digits());
      case 'setd': S.digits = { k: v.replace(/\d+/, ''), n: +v.replace(/\D+/, '') }; hide(); draw(); keep(); return focusIn();
      case 'fold': st.fold = !st.fold; hide(); draw(); keep(); place(); return;
      case 'close': return close();
      case 'next': return next();
    }
  }
  /* 자판이 달린 기기에서 */
  function typed(e) {
    if (e.target !== inp) return;
    if (e.key === 'Enter') { e.preventDefault(); enter(e.ctrlKey || e.metaKey || mod === 'ctrl'); mod = ''; mods(); }
    else if (e.key === 'Tab') { e.preventDefault(); nextBox(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); recall(); }
    else if (e.key === 'Escape') { e.preventDefault(); if (popKind) hide(); else if (inp.value) { undoText = inp.value; inp.value = ''; say(''); } else close(); }
    else if (e.key === ')' && inp.selectionStart === inp.selectionEnd && inp.value[inp.selectionStart] === ')') { e.preventDefault(); move(1); }
  }

  function open(text) {
    if (!el) { restore(); build(); inp.value = st.draft; }
    if (el.hidden) { el.hidden = false; draw(); place(); }
    if (typeof text === 'string') { hide(); if (st.fold) { st.fold = false; draw(); } inp.value = text; const i = text.indexOf(BOX); inp.setSelectionRange(i >= 0 ? i : text.length, i >= 0 ? i + 1 : text.length); say(''); }
    focusIn();
  }
  /* 힌트나 팁의 여러 줄을 차례로 넣는다. 앞줄을 아직 계산하지 않았으면 먼저 계산하고 다음 줄을 넣는다 */
  let seq = null;
  function drawSeq() {
    const b = el?.querySelector('.calc-seq'); if (!b) return;
    b.hidden = !seq; if (!seq) { b.innerHTML = ''; return; }
    const n = seq.list.length, last = seq.at >= n - 1;
    b.innerHTML = `<span>차례로 넣는 줄 ${seq.at + 1} / ${n}</span>${last ? '<span>마지막 줄입니다</span>' : '<button data-c="next">다음 줄 넣기</button>'}`;
  }
  function next() {
    if (!seq || seq.at >= seq.list.length - 1) return;
    if (inp.value.trim() === seq.list[seq.at]) { enter(false); if (inp.value.trim()) return; }   // 앞줄에서 오류가 나면 멈춘다
    seq.at++; const s = seq; open(s.list[s.at]); seq = s; drawSeq();
  }
  function put(t, list, at) { open(t); seq = Array.isArray(list) && list.length > 1 && at >= 0 ? { list: list.slice(), at } : null; drawSeq(); }
  function close() { if (!el || el.hidden) return; hide(); keep(); seq = null; drawSeq(); el.hidden = true; inp.blur(); }
  return { open, close, toggle: () => el && !el.hidden ? close() : open(), put, on: () => !!el && !el.hidden, run: (src, opt) => { if (!S) restore(); return C.run(src, S, opt); }, core: C };
})();
