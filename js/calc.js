/* 계산기. TI-Nspire CX II CAS의 Scratchpad 계산 화면과 같은 방식으로 식을 넣어 보는 연습용 계산기다.
   이 앞부분(엔진)은 화면 없이 돈다: 글자를 식으로 읽고, 수와 문자식을 계산한다.
   값의 종류: 정확한 분수 {n, d}(BigInt), 소수(number), 문자식 X, 리스트 {l}, 행렬 {m}, 글 {s}, 참거짓, 함수 {f 매개변수, src 식} */
const CALC_ENGINE = (() => {
  class CalcError extends Error { constructor(code, info) { super(code); this.code = code; this.info = info; } }
  const fail = (code, info) => { throw new CalcError(code, info); };

  /* ── 수 하나 (이름이 n으로 시작하는 것은 수만 받는다) ── */
  const babs = x => x < 0n ? -x : x;
  const gcd = (a, b) => { a = babs(a); b = babs(b); while (b) [a, b] = [b, a % b]; return a; };
  const Q = (n, d = 1n) => { if (d === 0n) fail('div0'); if (d < 0n) { n = -n; d = -d; } const g = gcd(n, d); return g > 1n ? { n: n / g, d: d / g } : { n, d }; };
  const isQ = v => typeof v === 'object' && v !== null && typeof v.n === 'bigint';
  const isS = v => typeof v === 'number' || isQ(v);
  const isL = v => typeof v === 'object' && v !== null && Array.isArray(v.l);
  const isM = v => typeof v === 'object' && v !== null && Array.isArray(v.m);
  const isT = v => typeof v === 'object' && v !== null && typeof v.s === 'string';
  const bits = x => babs(x).toString(16).length * 4;
  const nfl = v => { if (!isQ(v)) return v; const s = Math.max(bits(v.n), bits(v.d)) - 1000; return s > 0 ? Number(v.n >> BigInt(s)) / Number(v.d >> BigInt(s)) : Number(v.n) / Number(v.d); };
  const lim = q => bits(q.n) > 2400 || bits(q.d) > 2400 ? nfl(q) : q;                // 너무 길어진 분수는 소수로 넘긴다
  const chk = x => Number.isNaN(x) ? fail('domain') : Number.isFinite(x) ? x : fail('big');
  const nadd = (a, b) => isQ(a) && isQ(b) ? lim(Q(a.n * b.d + b.n * a.d, a.d * b.d)) : chk(nfl(a) + nfl(b));
  const nsub = (a, b) => isQ(a) && isQ(b) ? lim(Q(a.n * b.d - b.n * a.d, a.d * b.d)) : chk(nfl(a) - nfl(b));
  const nmul = (a, b) => isQ(a) && isQ(b) ? lim(Q(a.n * b.n, a.d * b.d)) : chk(nfl(a) * nfl(b));
  const ndiv = (a, b) => { if (isQ(a) && isQ(b)) { if (!b.n) fail('div0'); return lim(Q(a.n * b.d, a.d * b.n)); } const y = nfl(b); if (y === 0) fail('div0'); return chk(nfl(a) / y); };
  const nneg = a => isQ(a) ? { n: -a.n, d: a.d } : -a;
  const nsgn = a => isQ(a) ? (a.n > 0n ? 1 : a.n < 0n ? -1 : 0) : Math.sign(a);
  const ncmp = (a, b) => { if (isQ(a) && isQ(b)) { const x = a.n * b.d - b.n * a.d; return x > 0n ? 1 : x < 0n ? -1 : 0; } return Math.sign(nfl(a) - nfl(b)); };
  const nisInt = a => isQ(a) ? a.d === 1n : Number.isInteger(a);
  const isZero = v => isQ(v) ? !v.n : v === 0;
  const isqrt = n => { if (n < 2n) return n; let x = 1n << BigInt((bits(n) + 1) >> 1), y; for (;;) { y = (x + n / x) >> 1n; if (y >= x) return x; x = y; } };
  function npow(a, b) {
    if (isQ(b) && b.d === 1n) {                                                       // 정수 지수
      const e = b.n, k = babs(e);
      if (isQ(a)) {
        if (e === 0n) return Q(1n);
        if (k <= 4096n && (bits(a.n) + bits(a.d)) * Number(k) < 20000) {
          if (e < 0n && !a.n) fail('div0');
          return lim(e < 0n ? Q(a.d ** k, a.n ** k) : { n: a.n ** k, d: a.d ** k });
        }
      }
      const x = nfl(a); if (x === 0 && e < 0n) fail('div0'); return chk(Math.pow(x, Number(e)));
    }
    const x = nfl(a), y = nfl(b);
    if (x < 0 && Number.isInteger(y)) return chk(Math.pow(x, y));                     // 2. 처럼 소수로 적은 정수 지수
    if (x < 0) {                                                                      // 음수의 분수 제곱은 분모가 홀수일 때만 실수다
      if (isQ(b) && b.d % 2n === 1n) { const r = Math.pow(-x, y); return chk(b.n % 2n === 0n ? r : -r); }
      fail('nonreal');
    }
    if (x === 0 && y < 0) fail('div0');
    return chk(Math.pow(x, y));
  }
  const toQ = x => { if (isQ(x)) return x; if (!Number.isInteger(x) || Math.abs(x) > 9e15) return null; return Q(BigInt(x)); };
  const ZERO = Q(0n), ONE = Q(1n), D2R = Math.PI / 180;
  const snap = v => { const r = +v.toPrecision(15); return Math.abs(r) < 1e-15 ? 0 : r; };
  /* 삼각함수의 수 값. deg면 도 */
  const TRIG = { sin: Math.sin, cos: Math.cos, tan: Math.tan }, ATRIG = { asin: Math.asin, acos: Math.acos, atan: Math.atan };
  function ntrig(name, x, deg) {
    if (deg) {
      const q = ((x % 360) + 360) % 360;
      if (q % 90 === 0) { const k = q / 90; if (name === 'sin') return [0, 1, 0, -1][k]; if (name === 'cos') return [1, 0, -1, 0][k]; if (k % 2) fail('div0'); return 0; }
      if (name === 'tan' && q % 45 === 0) return (q / 45) % 4 === 1 ? 1 : -1;
      return snap(TRIG[name](x * D2R));
    }
    if (name === 'tan' && Math.abs(Math.cos(x)) < 1e-15) fail('div0');
    const y = TRIG[name](x); return Math.abs(y) < 1e-15 ? 0 : y;
  }
  function natrig(name, x, deg) { if (name !== 'atan' && Math.abs(x) > 1) fail('nonreal'); const y = ATRIG[name](x); return deg ? snap(y / D2R) : y; }

  /* ── 문자식 ──
     원소: 변수 'v', 상수 'c'(π, ℯ), 거듭제곱근 'r'(속의 n제곱근), 함수값 'f'(sin(u), ln(u), 절댓값 …). 같은 원소는 하나만 만든다.
     문자식 X: 분자 p와 분모 q. 둘 다 항의 모음(Map)이고 항은 { c 계수(분수나 소수), m [[원소 번호, 지수]…] }이다.
     분모가 항 하나면 분자 쪽의 음수 지수로 옮겨 두므로 q는 없거나 항이 둘 이상이다. 문자가 다 사라진 값은 수로 돌려준다. */
  class X { constructor(p, q) { this.p = p; this.q = q || null; } }
  const isX = v => v instanceof X, isN = v => isS(v) || isX(v);
  const KERN = [], KEYS = new Map();
  const mkey = m => { let s = ''; for (const [k, e] of m) s += k + '^' + e + '*'; return s; };
  const nser = c => isQ(c) ? (c.d === 1n ? String(c.n) : c.n + '/' + c.d) : 'f' + c;
  const pser = P => [...P.values()].map(t => nser(t.c) + '*' + mkey(t.m)).sort().join('+');
  const ser = v => isS(v) ? nser(v) : v.q ? `(${pser(v.p)})/(${pser(v.q)})` : `(${pser(v.p)})`;
  function kern(kind, name, args = [], n = 0) {
    const key = kind === 'v' || kind === 'c' ? kind + ':' + name : kind === 'r' ? `r:${n}:${ser(args[0])}` : `f:${name}:${args.map(ser).join(',')}`;
    let K = KEYS.get(key);
    if (!K) { K = { id: KERN.length, kind, name, args, n, key, abs: kind === 'f' && name === 'abs' }; KERN.push(K); KEYS.set(key, K); }
    return K;
  }
  /* 항의 모음 */
  const first = P => P.values().next().value;
  function cadd(a, b) {                                                               // 계수끼리 더하기. 소수는 거의 0이면 0으로 본다
    if (isQ(a) && isQ(b)) return nadd(a, b);
    const x = nfl(a), y = nfl(b), s = x + y; return Math.abs(s) <= 2e-14 * Math.max(Math.abs(x), Math.abs(y)) ? 0 : chk(s);
  }
  function put(P, c, m) {                                                             // P에 항 c·m을 더한다
    if (isZero(c)) { if (!isQ(c)) P.fz = true; return; }
    const k = mkey(m), t = P.get(k);
    if (!t) { P.set(k, { c, m }); return; }
    const s = cadd(t.c, c); if (isZero(s)) { P.delete(k); if (!isQ(s)) P.fz = true; } else P.set(k, { c: s, m });
  }
  const constP = c => { const P = new Map(); put(P, c, []); return P; };
  function mmul(a, b) {
    const out = []; let i = 0, j = 0;
    while (i < a.length || j < b.length) {
      if (j >= b.length || (i < a.length && a[i][0] < b[j][0])) out.push(a[i++]);
      else if (i >= a.length || b[j][0] < a[i][0]) out.push(b[j++]);
      else { const e = a[i][1] + b[j][1]; if (e) out.push([a[i][0], e]); i++; j++; }
    }
    return out;
  }
  const minv = m => m.map(([k, e]) => [k, -e]);
  function padd(A, B, sign = 1) { const R = new Map(A); if (A.fz || B.fz) R.fz = true; for (const t of B.values()) put(R, sign < 0 ? nneg(t.c) : t.c, t.m); return R; }
  function pmul(A, B) {
    if (A.size * B.size > 60000) fail('big');
    const R = new Map(); if (A.fz || B.fz) R.fz = true;
    for (const s of A.values()) for (const t of B.values()) put(R, nmul(s.c, t.c), mmul(s.m, t.m));
    return R;
  }
  function pmap(P, f, m) { const R = new Map(); if (P.fz) R.fz = true; for (const t of P.values()) put(R, f ? f(t.c) : t.c, m ? mmul(t.m, m) : t.m); return R; }
  function ppow(A, n) {
    if (n === 0) return constP(ONE);
    if (A.size === 1) { const t = first(A), R = new Map(); put(R, npow(t.c, Q(BigInt(n))), t.m.map(([k, e]) => [k, e * n])); return R; }
    let R = null, B = A; for (let k = n; k; k >>= 1) { if (k & 1) R = R ? pmul(R, B) : B; if (k > 1) B = pmul(B, B); } return R;
  }
  const exactP = P => { for (const t of P.values()) if (!isQ(t.c)) return false; return true; };
  const idsP = P => { const s = new Set(); for (const t of P.values()) for (const [k] of t.m) s.add(k); return s; };
  /* 합에서 항의 차례: 주된 문자의 높은 차수부터. 문자는 r~z가 먼저, 그다음 a~q 차례로 주된 문자가 된다 (x+y, a·x²+b·x+c) */
  const rank = s => { const c = s.charCodeAt(0); return (c >= 114 && c <= 122 ? '0' : c >= 97 && c <= 113 ? '1' : '2') + s; };
  const vlist = t => t.v || (t.v = t.m.filter(([k]) => KERN[k].kind === 'v').map(([k, e]) => [rank(KERN[k].name), e]).sort((x, y) => x[0] < y[0] ? -1 : 1));
  function tcmp(s, t) {
    const a = vlist(s), b = vlist(t);
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      const x = a[i], y = b[i]; if (!x) return 1; if (!y) return -1;
      if (x[0] !== y[0]) return x[0] < y[0] ? -1 : 1;
      if (x[1] !== y[1]) return y[1] - x[1];
    }
    const ka = s.m.map(([k, e]) => KERN[k].key + '^' + e).join('*'), kb = t.m.map(([k, e]) => KERN[k].key + '^' + e).join('*');
    return ka < kb ? -1 : ka > kb ? 1 : 0;
  }
  const terms = P => [...P.values()].sort(tcmp);
  const lead = P => { let b = null; for (const t of P.values()) if (!b || tcmp(t, b) < 0) b = t; return b; };
  /* 모든 항에 공통인 단항식 (없는 원소는 지수 0으로 본다) */
  function mono(P) {
    const lo = new Map(); let n = 0;
    for (const t of P.values()) { n++; for (const [k, e] of t.m) { const o = lo.get(k); if (o) { o.e = Math.min(o.e, e); o.c++; } else lo.set(k, { e, c: 1 }); } }
    const out = []; for (const [k, o] of lo) { const e = o.c < n ? Math.min(o.e, 0) : o.e; if (e) out.push([k, e]); }
    return out.sort((a, b) => a[0] - b[0]);
  }
  /* 정확한 계수의 다항식: 나누어떨어지는 나눗셈과 최대공약식 */
  function mlex(a, b) { for (let i = 0; ; i++) { const x = a[i], y = b[i]; if (!x && !y) return 0; if (!x) return -1; if (!y) return 1; if (x[0] !== y[0]) return x[0] < y[0] ? 1 : -1; if (x[1] !== y[1]) return x[1] - y[1]; } }
  const maxTerm = P => { let b = null; for (const t of P.values()) if (!b || mlex(t.m, b.m) > 0) b = t; return b; };
  function mdivide(a, b) {                                                            // a/b. b가 a를 나누지 않으면 null
    const out = []; let j = 0;
    for (const [k, e] of a) { while (j < b.length && b[j][0] < k) return null; if (j < b.length && b[j][0] === k) { const d = e - b[j][1]; if (d < 0) return null; if (d) out.push([k, d]); j++; } else out.push([k, e]); }
    return j < b.length ? null : out;
  }
  function pdiv(A, B) {                                                               // A = 몫·B 이면 몫, 아니면 null
    const lb = maxTerm(B), Qt = new Map(); let R = new Map(A), guard = 0;
    while (R.size) {
      const lr = maxTerm(R), m = mdivide(lr.m, lb.m); if (!m) return null;
      const c = ndiv(lr.c, lb.c); put(Qt, c, m);
      for (const t of B.values()) put(R, nneg(nmul(c, t.c)), mmul(m, t.m));
      if (++guard > 20000) return null;
    }
    return Qt;
  }
  function zfactor(P) {                                                               // P를 이 수로 나누면 계수가 서로소인 정수가 되고 맨 앞 항이 양수가 된다
    let g = 0n, l = 1n; for (const t of P.values()) { g = gcd(g, t.c.n); l = l / gcd(l, t.c.d) * t.c.d; }
    return Q(lead(P).c.n < 0n ? -g : g, l);
  }
  const primz = P => { const f = zfactor(P); return f.n === 1n && f.d === 1n ? P : pmap(P, c => ndiv(c, f)); };
  const isOneP = P => P.size === 1 && !first(P).m.length;
  const degIn = (t, x) => { for (const [k, e] of t.m) if (k === x) return e; return 0; };
  const pdeg = (P, x) => { let d = 0; for (const t of P.values()) d = Math.max(d, degIn(t, x)); return d; };
  function ucoef(P, x) {                                                              // x의 차수 → 계수(다항식)
    const out = new Map();
    for (const t of P.values()) { const d = degIn(t, x); let C = out.get(d); if (!C) out.set(d, C = new Map()); put(C, t.c, t.m.filter(([k]) => k !== x)); }
    return out;
  }
  function content(P, x) { let g = null; for (const C of ucoef(P, x).values()) { g = g ? pgcd(g, C) : primz(C); if (isOneP(g)) break; } return g; }
  function prem(A, B, x) {                                                            // x에 대한 유사 나머지
    const ub = ucoef(B, x), db = Math.max(...ub.keys()), lb = ub.get(db); let R = A, guard = 0;
    for (;;) {
      if (!R.size) return R;
      const ur = ucoef(R, x), dr = Math.max(...ur.keys()); if (dr < db) return R;
      R = padd(pmul(R, lb), pmap(pmul(ur.get(dr), B), null, dr > db ? [[x, dr - db]] : null), -1);
      if (++guard > 400) fail('big');
    }
  }
  function pgcd(A, B) {
    if (!A.size) return primz(B); if (!B.size) return primz(A);
    const va = idsP(A), vb = idsP(B); let x = -1; for (const v of va) if (vb.has(v)) { x = v; break; }
    if (x < 0) return constP(ONE);
    const ca = content(A, x), cb = content(B, x);
    let a = primz(pdiv(A, ca)), b = primz(pdiv(B, cb)), guard = 0;
    if (pdeg(a, x) < pdeg(b, x)) [a, b] = [b, a];
    for (;;) {
      const r = prem(a, b, x);
      if (!r.size) break;
      if (pdeg(r, x) === 0 || ++guard > 60) { b = constP(ONE); break; }
      a = b; b = primz(pdiv(r, content(r, x)));
    }
    return primz(pmul(pgcd(ca, cb), b));
  }

  /* 원소의 수 값(문자가 들어 있으면 null)과 들어 있는 변수 */
  const NF = {
    sin: x => ntrig('sin', x, false), cos: x => ntrig('cos', x, false), tan: x => ntrig('tan', x, false), 'sin°': x => ntrig('sin', x, true), 'cos°': x => ntrig('cos', x, true), 'tan°': x => ntrig('tan', x, true),
    asin: x => natrig('asin', x, false), acos: x => natrig('acos', x, false), atan: x => natrig('atan', x, false), 'asin°': x => natrig('asin', x, true), 'acos°': x => natrig('acos', x, true), 'atan°': x => natrig('atan', x, true),
    sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, asinh: Math.asinh, acosh: Math.acosh, atanh: Math.atanh, ln: Math.log, exp: Math.exp, abs: Math.abs, '^': (x, y) => Math.pow(x, y),
  };
  function kval(K) {
    if (K.v !== undefined) return K.v;
    let v = null;
    try {
      if (K.kind === 'c') v = K.name === 'π' ? Math.PI : Math.E;
      else if (K.kind === 'r') { const a = xnum(K.args[0]); if (a !== null) v = a < 0 ? (K.n % 2 ? -Math.pow(-a, 1 / K.n) : NaN) : Math.pow(a, 1 / K.n); }
      else if (K.kind === 'f') { const a = K.args.map(xnum); if (a.every(x => x !== null)) v = NF[K.name](...a); }
    } catch (e) { if (!(e instanceof CalcError)) throw e; v = null; }
    return K.v = v !== null && Number.isFinite(v) ? v : null;
  }
  function xnum(v) {                                                                  // 문자가 없으면 수 값, 있으면 null
    if (isS(v)) return nfl(v);
    const at = P => { let s = 0; for (const t of P.values()) { let x = nfl(t.c); for (const [k, e] of t.m) { const y = kval(KERN[k]); if (y === null) return null; x *= Math.pow(y, e); } s += x; } return s; };
    const a = at(v.p); if (a === null) return null; if (!v.q) return a; const b = at(v.q); return b === null || b === 0 ? null : a / b;
  }
  function kvars(K) {
    if (K.fv) return K.fv;
    const s = new Set(); if (K.kind === 'v') s.add(K.name); else for (const a of K.args) for (const n of vars(a)) s.add(n);
    return K.fv = s;
  }
  function vars(v) { const s = new Set(); if (isX(v)) for (const P of [v.p, v.q]) if (P) for (const t of P.values()) for (const [k] of t.m) for (const n of kvars(KERN[k])) s.add(n); return s; }
  const hasFloat = v => typeof v === 'number' || (isX(v) && !(exactP(v.p) && (!v.q || exactP(v.q))));

  /* 정리: 어떤 계산이든 마지막에 여기를 거쳐 한 가지 꼴이 된다 */
  function reducible(P) {
    for (const t of P.values()) {
      let r2 = 0, ex = 0;
      for (const [k, e] of t.m) {
        const K = KERN[k];
        if (K.kind === 'r') { if (e < 0 || e >= K.n) return true; if (K.n === 2 && isQ(K.args[0]) && ++r2 > 1) return true; }
        else if (K.abs && (e >= 2 || e <= -2)) return true;
        else if (K.kind === 'f' && K.name === 'exp' && (e !== 1 || ++ex > 1)) return true;
      }
    }
    return false;
  }
  function rebuild(P) {                                                               // 근호와 절댓값의 지수를 줄여 다시 계산한 값
    let sum = ZERO;
    for (const t of P.values()) {
      let v = t.c, rad = null, expo = null; const rest = [];
      for (const [k, e] of t.m) {
        const K = KERN[k];
        if (K.kind === 'r') {
          const j = Math.floor(e / K.n), s = e - j * K.n;
          if (j) v = xmul(v, xpowi(K.args[0], j));
          if (s) { if (K.n === 2 && isQ(K.args[0])) rad = rad ? nmul(rad, K.args[0]) : K.args[0]; else rest.push([k, s]); }
        } else if (K.abs && (e >= 2 || e <= -2)) { const s = e % 2, j = (e - s) / 2; v = xmul(v, xpowi(K.args[0], 2 * j)); if (s) rest.push([k, s]); }
        else if (K.kind === 'f' && K.name === 'exp') { const w = xmul(Q(BigInt(e)), K.args[0]); expo = expo === null ? w : xadd(expo, w); }   // ℯ의 거듭제곱끼리는 지수를 더한다
        else rest.push([k, e]);
      }
      if (expo !== null) v = xmul(v, xexp(expo));
      if (rad) v = xmul(v, xsqrt(rad));                                               // 수의 제곱근 여럿은 하나로 합친다
      if (rest.length) v = xmul(v, new X(new Map([[mkey(rest), { c: ONE, m: rest }]]), null));
      sum = xadd(sum, v);
    }
    return isQ(sum) && !sum.n && P.fz ? 0 : sum;
  }
  function soak(P) {                                                                  // 소수와 만난 상수 원소(π, √2 …)는 수로 바뀐다
    const fc = P.get(''), fconst = !!fc && !isQ(fc.c); let need = false;
    const allc = t => t.m.every(([k]) => kval(KERN[k]) !== null);
    for (const t of P.values()) { if (!t.m.length) continue; if (!isQ(t.c) ? t.m.some(([k]) => kval(KERN[k]) !== null) : fconst && allc(t)) { need = true; break; } }
    if (!need) return P;
    const R = new Map(); if (P.fz) R.fz = true;
    for (const t of P.values()) {
      if (t.m.length && (!isQ(t.c) || (fconst && allc(t)))) { let c = nfl(t.c); const m = []; for (const [k, e] of t.m) { const x = kval(KERN[k]); if (x === null) m.push([k, e]); else c = chk(c * Math.pow(x, e)); } put(R, c, m); }
      else put(R, t.c, t.m);
    }
    return soak(R);
  }
  /* sin²+cos² = 1. 항의 수가 줄어드는 쪽으로만 바꾼다 (sin²+cos² → 1, 1−cos² → sin²) */
  function pyth(P) {
    let cand = null;
    for (const t of P.values()) for (const [k, e] of t.m) if (e >= 2) { const K = KERN[k]; if (K.kind === 'f' && /^(sin|cos)°?$/.test(K.name)) (cand || (cand = new Set())).add(k); }
    if (!cand) return P;
    let best = P;
    for (const k of cand) {
      const K = KERN[k], o = kern('f', (K.name[0] === 's' ? 'cos' : 'sin') + (K.name.endsWith('°') ? '°' : ''), K.args);
      const one = padd(constP(ONE), new Map([[o.id + '^2*', { c: ONE, m: [[o.id, 2]] }]]), -1);      // 1 − 짝의 제곱
      let R = new Map(); if (P.fz) R.fz = true;
      for (const t of P.values()) {
        const e = degIn(t, k); if (e < 2) { put(R, t.c, t.m); continue; }
        const rest = t.m.filter(([kk]) => kk !== k), m = e % 2 ? mmul(rest, [[k, 1]]) : rest, base = new Map(); put(base, t.c, m);
        R = padd(R, pmul(base, ppow(one, (e - e % 2) / 2)));
      }
      if (R.size < best.size) best = R;
    }
    return best === P ? P : pyth(best);
  }
  /* 분모에 수의 제곱근이 둘 이상이면(√2, √3, √6 …) 소수의 제곱근으로 쪼개 하나씩 없앤다. √2·√3이 √6으로 합쳐지면 켤레를 곱해도 끝나지 않기 때문이다 */
  let RATD = 0;
  function primesOf(N) { const out = []; let n = N; for (let d = 2n; d * d <= n; d++) { if (d > 100000n) return null; while (n % d === 0n) { out.push(d); n /= d; } } if (n > 1n) out.push(n); return out; }
  function ratQ(p, q) {
    const ks = new Map();
    for (const t of q.values()) for (const [k] of t.m) { const K = KERN[k]; if (K.kind === 'r' && K.n === 2 && isQ(K.args[0]) && K.args[0].d === 1n && !ks.has(k)) { const f = primesOf(K.args[0].n); if (!f) return null; ks.set(k, f); } }
    if (ks.size < 2) return null;
    const all = [...new Set([...ks.values()].flat().map(String))]; if (all.length > 5) return null;
    const pk = new Map(all.map(pr => [pr, kern('r', '', [Q(BigInt(pr))], 2)]));
    const red = P => {                                                                // (√p)² 은 p
      const R = new Map(); if (P.fz) R.fz = true;
      for (const t of P.values()) { let c = t.c; const m = []; for (const [k, e] of t.m) { const K = KERN[k]; if (e >= 2 && K.kind === 'r' && K.n === 2 && isQ(K.args[0])) { const s = e % 2; c = nmul(c, npow(K.args[0], Q(BigInt((e - s) / 2)))); if (s) m.push([k, s]); } else m.push([k, e]); } put(R, c, m); }
      return R;
    };
    const split = P => {
      const R = new Map(); if (P.fz) R.fz = true;
      for (const t of P.values()) { let m = []; for (const [k, e] of t.m) m = mmul(m, ks.has(k) ? ks.get(k).map(pr => [pk.get(String(pr)).id, e]).sort((x, y) => x[0] < y[0] ? -1 : 1) : [[k, e]]); put(R, t.c, m); }
      return red(R);
    };
    let qq = split(q), acc = constP(ONE);
    for (const K of pk.values()) {
      const A = new Map(), B = new Map(); let has = false;
      for (const t of qq.values()) { if (t.m.some(([k]) => k === K.id)) { has = true; put(B, t.c, t.m.filter(([k]) => k !== K.id)); } else put(A, t.c, t.m); }
      if (!has) continue;
      const conj = padd(A, pmap(B, null, [[K.id, 1]]), -1); qq = red(pmul(qq, conj)); acc = red(pmul(acc, conj));
    }
    return qq.size ? mk(pmul(p, acc), qq) : null;
  }
  const sqrtIn = q => { for (const t of q.values()) for (const [k] of t.m) { const K = KERN[k]; if (K.kind === 'r' && K.n === 2 && kval(K) !== null) return k; } return null; };
  function mk(p, q) {
    if (q && !q.size) fail('div0');
    if (reducible(p) || (q && reducible(q))) { const a = rebuild(p); return q ? xdiv(a, rebuild(q)) : a; }
    p = pyth(soak(p)); if (q) q = pyth(soak(q));
    if (q && q.size === 1) { const t = first(q); return mk(pmap(p, c => ndiv(c, t.c), t.m.length ? minv(t.m) : null), null); }
    if (q) {
      if (!p.size) return p.fz ? 0 : ZERO;
      const low = mono(q); if (low.length) { const inv = minv(low); return mk(pmap(p, null, inv), pmap(q, null, inv)); }
      const rk = sqrtIn(q);
      if (rk !== null && RATD < 12) {                                                 // 분모의 제곱근(수)은 켤레를 곱해 없앤다
        RATD++;
        try {
          const alt = ratQ(p, q); if (alt !== null) return alt;
          const A = new Map(), B = new Map();
          for (const t of q.values()) { if (t.m.some(([k]) => k === rk)) put(B, t.c, t.m.filter(([k]) => k !== rk)); else put(A, t.c, t.m); }
          const conj = padd(A, pmap(B, null, [[rk, 1]]), -1); return mk(pmul(p, conj), pmul(q, conj));
        } finally { RATD--; }
      }
      if (exactP(p) && exactP(q)) {
        const lowp = mono(p), pp = lowp.length ? pmap(p, null, minv(lowp)) : p, g = pgcd(pp, q);
        if (!isOneP(g)) { const p2 = pdiv(pp, g), q2 = pdiv(q, g); if (p2 && q2) return mk(lowp.length ? pmap(p2, null, lowp) : p2, q2); }
        const f = zfactor(q); if (!(f.n === 1n && f.d === 1n)) { p = pmap(p, c => ndiv(c, f)); q = pmap(q, c => ndiv(c, f)); }
      } else {
        const lc = lead(q).c;
        if (!(isQ(lc) ? lc.n === 1n && lc.d === 1n : lc === 1)) { const np = soak(pmap(p, c => ndiv(c, lc))), nq = soak(pmap(q, c => ndiv(c, lc))); return nq.size === 1 ? mk(np, nq) : new X(np, nq); }
      }
      return new X(p, q);
    }
    if (!p.size) return p.fz ? 0 : ZERO;
    if (p.size === 1) { const t = first(p); if (!t.m.length) return t.c; }
    return new X(p, null);
  }
  const PX = v => isX(v) ? v.p : constP(v), QX = v => isX(v) ? v.q : null;
  function xadd(a, b) {
    if (isS(a) && isS(b)) return nadd(a, b);
    const qa = QX(a), qb = QX(b);
    if (qa === qb) return mk(padd(PX(a), PX(b)), qa);
    return mk(padd(qb ? pmul(PX(a), qb) : PX(a), qa ? pmul(PX(b), qa) : PX(b)), qa && qb ? pmul(qa, qb) : qa || qb);
  }
  const xneg = a => isX(a) ? new X(pmap(a.p, nneg), a.q) : nneg(a);
  const xsub = (a, b) => xadd(a, xneg(b));
  function xmul(a, b) {
    if (isS(a) && isS(b)) return nmul(a, b);
    const qa = QX(a), qb = QX(b); return mk(pmul(PX(a), PX(b)), qa && qb ? pmul(qa, qb) : qa || qb);
  }
  function xdiv(a, b) {
    if (isS(b)) { if (isZero(b)) fail('div0'); return isS(a) ? ndiv(a, b) : mk(pmap(a.p, c => ndiv(c, b)), a.q); }
    const qa = QX(a), pa = PX(a); return mk(b.q ? pmul(pa, b.q) : pa, qa ? pmul(qa, b.p) : b.p);
  }
  function xpowi(a, n) {                                                              // 정수 제곱
    if (isS(a)) return npow(a, Q(BigInt(n)));
    if (n === 1) return a; if (n === 0) return ONE;
    if (n < 0) return xdiv(ONE, n === -1 ? a : xpowi(a, -n));
    if (n > 240) fail('big');
    return mk(ppow(a.p, n), a.q ? ppow(a.q, n) : null);
  }
  const kx = (K, e = 1) => new X(new Map([[K.id + '^' + e + '*', { c: ONE, m: [[K.id, e]] }]]), null);
  const sym = name => kx(kern('v', name));
  const PIK = kern('c', 'π'), EK = kern('c', 'ℯ'), PI = kx(PIK), EX = kx(EK);
  const xeq = (a, b) => ser(a) === ser(b);
  const negLead = v => isS(v) ? nsgn(v) < 0 : nsgn(lead(v.p).c) < 0;
  const single = v => isX(v) && !v.q && v.p.size === 1 ? first(v.p) : null;          // 항 하나짜리면 그 항
  const isKern = (v, K) => { const t = single(v); return !!t && t.m.length === 1 && t.m[0][0] === K.id && t.m[0][1] === 1 && isQ(t.c) && t.c.n === 1n && t.c.d === 1n; };

  /* 제곱근과 거듭제곱 */
  function sqfree(N) {                                                                // N = s²·t (t는 제곱인수가 없다). 너무 크면 null
    if (N > 9007199254740991n) return null;
    let n = Number(N), s = 1, t = 1;
    for (let p = 2; p * p * p <= n; p++) { if (n % p) continue; let e = 0; while (n % p === 0) { n /= p; e++; } s *= p ** (e >> 1); if (e & 1) t *= p; }
    const r = Math.round(Math.sqrt(n)); if (r * r === n) s *= r; else t *= n;
    return [BigInt(s), BigInt(t)];
  }
  const kpos = K => K.kind === 'c' || (K.kind === 'r' && K.n % 2 === 0) || (K.kind === 'f' && (K.name === 'abs' || K.name === 'exp' || K.name === 'cosh'));   // 음수가 아닌 원소
  function xsqrt(v) {
    if (typeof v === 'number') { if (v < 0) fail('nonreal'); return Math.sqrt(v); }
    if (isQ(v)) {
      if (v.n < 0n) fail('nonreal'); if (!v.n) return ZERO;
      const f = sqfree(v.n * v.d); if (!f) return Math.sqrt(nfl(v));
      const c = Q(f[0], v.d); if (f[1] === 1n) return c;
      const K = kern('r', '', [Q(f[1])], 2); return new X(new Map([[K.id + '^1*', { c, m: [[K.id, 1]] }]]), null);
    }
    const x = xnum(v); if (x !== null) { if (x < 0) fail('nonreal'); if (hasFloat(v)) return Math.sqrt(x); }
    const t = single(v);
    if (t && nsgn(t.c) > 0) {                                                         // 항 하나면 제곱인 부분을 밖으로 낸다
      let out = ONE, cin = t.c; const rem = [];
      if (!isQ(t.c)) { out = Math.sqrt(t.c); cin = ONE; } else { const f = sqfree(t.c.n * t.c.d); if (f) { out = Q(f[0], t.c.d); cin = Q(f[1]); } }
      for (const [k, e] of t.m) {
        const K = KERN[k], s = e % 2, j = (e - s) / 2;
        if (j) out = xmul(out, xpowi(kpos(K) ? kx(K) : xabs(kx(K)), j));
        if (s) rem.push([k, s]);
      }
      if (!rem.length && isQ(cin) && cin.n === 1n && cin.d === 1n) return out;
      const inner = rem.length ? mk(new Map([[mkey(rem), { c: cin, m: rem }]]), null) : cin;
      return xmul(out, isS(inner) ? xsqrt(inner) : kx(kern('r', '', [inner], 2)));
    }
    if (!t && exactP(v.p) && (!v.q || exactP(v.q))) {                                 // 완전제곱식이면 √(x²+2x+1) = |x+1|
      const a = psqrt(v.p), b = v.q ? psqrt(v.q) : null;
      if (a && (!v.q || b)) { const r = xabs(mk(a, null)); return v.q ? xdiv(r, xabs(mk(b, null))) : r; }
    }
    if (!t && !v.q && exactP(v.p)) {                                                   // 여러 항이면 계수의 공통 제곱수를 밖으로: √(16·a+16) = 4·√(a+1)
      const z = zfactor(v.p), f = nsgn(z) > 0 ? sqfree(z.n * z.d) : null;
      if (f && (f[0] !== 1n || z.d !== 1n)) return xmul(Q(f[0], z.d), kx(kern('r', '', [mk(pmap(v.p, k => nmul(ndiv(k, z), Q(f[1]))), null)], 2)));
    }
    return kx(kern('r', '', [v], 2));
  }
  function xroot(v, n) {                                                              // n제곱근 (n은 2 이상의 정수)
    if (n === 2) return xsqrt(v);
    if (typeof v === 'number') return npow(v, Q(1n, BigInt(n)));
    if (isQ(v)) {
      if (!v.n) return ZERO;
      if (v.n < 0n) { if (n % 2 === 0) fail('nonreal'); return xneg(xroot(nneg(v), n)); }
      const rt = N => { if (bits(N) > 900) return null; const r = BigInt(Math.round(Math.pow(Number(N), 1 / n))); for (const c of [r - 1n, r, r + 1n]) if (c > 0n && c ** BigInt(n) === N) return c; return null; };
      const a = rt(v.n), b = rt(v.d); if (a && b) return Q(a, b);
      return kx(kern('r', '', [v], n));
    }
    const x = xnum(v); if (x !== null) { if (x < 0 && n % 2 === 0) fail('nonreal'); if (hasFloat(v)) return x < 0 ? -Math.pow(-x, 1 / n) : Math.pow(x, 1 / n); }
    const t = single(v);
    if (t && isQ(t.c) && (t.c.n > 0n || n % 2)) {                                     // 항 하나면 n제곱인 부분을 밖으로 낸다: ³√(a³) = a
      const minus = t.c.n < 0n, cabs = minus ? nneg(t.c) : t.c, cr = xroot(cabs, n), rem = [];
      let out = isQ(cr) ? cr : ONE, pulled = isQ(cr) && !(cr.n === 1n && cr.d === 1n);
      for (const [k, e] of t.m) {
        const K = KERN[k], s = e % n, j = (e - s) / n;
        if (j) { out = xmul(out, xpowi(n % 2 || kpos(K) ? kx(K) : xabs(kx(K)), j)); pulled = true; }
        if (s) rem.push([k, s]);
      }
      if (pulled || minus) {
        const cin = isQ(cr) ? ONE : cabs, inner = rem.length ? mk(new Map([[mkey(rem), { c: cin, m: rem }]]), null) : cin;
        const r = isS(inner) ? (isQ(inner) && inner.n === 1n && inner.d === 1n ? out : xmul(out, xroot(inner, n))) : xmul(out, kx(kern('r', '', [inner], n)));
        return minus ? xneg(r) : r;
      }
    }
    return kx(kern('r', '', [v], n));
  }
  function xpow(a, b) {
    if (isS(a) && isS(b)) {
      if (isQ(b) && b.d === 1n) return npow(a, b);
      if (isQ(a) && isQ(b) && b.d <= 12n && babs(b.n) <= 60n) { if (!a.n && b.n < 0n) fail('div0'); return xpowi(xroot(a, Number(b.d)), Number(b.n)); }
      return npow(a, b);
    }
    if (isQ(b)) {
      if (b.d === 1n) { if (babs(b.n) > 512n) fail('big'); return xpowi(a, Number(b.n)); }
      if (b.d <= 12n && babs(b.n) <= 60n) return xpowi(xroot(a, Number(b.d)), Number(b.n));
    }
    const x = xnum(a), y = xnum(b);
    if (x !== null && y !== null && (hasFloat(a) || hasFloat(b))) return npow(x, y);
    if (isKern(a, EK)) return xexp(b);
    return kx(kern('f', '^', [a, b]));
  }
  function xexp(b) {
    if (typeof b === 'number') return chk(Math.exp(b));
    if (isQ(b)) return xpow(EX, b);
    const y = xnum(b); if (y !== null && hasFloat(b)) return chk(Math.exp(y));
    const t = single(b); if (t && t.m.length === 1 && t.m[0][1] === 1 && isQ(t.c) && t.c.n === 1n && t.c.d === 1n && KERN[t.m[0][0]].name === 'ln' && KERN[t.m[0][0]].kind === 'f') return KERN[t.m[0][0]].args[0];
    return kx(kern('f', 'exp', [b]));
  }
  function xln(v) {
    if (typeof v === 'number') return v < 0 ? fail('nonreal') : v === 0 ? fail('domain') : Math.log(v);
    if (isQ(v)) { if (v.n < 0n) fail('nonreal'); if (!v.n) fail('domain'); if (v.n === 1n && v.d === 1n) return ZERO; return kx(kern('f', 'ln', [v])); }
    const x = xnum(v); if (x !== null) { if (x < 0) fail('nonreal'); if (x === 0) fail('domain'); if (hasFloat(v)) return Math.log(x); }
    const t = single(v);
    if (t && t.m.length === 1 && isQ(t.c) && t.c.n === 1n && t.c.d === 1n) { const K = KERN[t.m[0][0]]; if (K === EK) return Q(BigInt(t.m[0][1])); if (K.kind === 'f' && K.name === 'exp' && t.m[0][1] === 1) return K.args[0]; }
    return kx(kern('f', 'ln', [v]));
  }
  function xlog(v, b) {                                                               // 밑이 b인 로그
    if (typeof v === 'number' || typeof b === 'number') { const x = fl(v), y = fl(b); if (!(y > 0) || y === 1) fail('domain'); if (x < 0) fail('nonreal'); if (x === 0) fail('domain'); return snap(Math.log(x) / Math.log(y)); }
    if (isQ(b) && (b.n <= 0n || (b.n === 1n && b.d === 1n))) fail('domain');
    if (isQ(v) && isQ(b) && v.n > 0n) { let p = ONE; for (let k = 0; k <= 80; k++) { if (ncmp(p, v) === 0) return Q(BigInt(k)); p = nmul(p, b); } p = ONE; for (let k = 1; k <= 80; k++) { p = ndiv(p, b); if (ncmp(p, v) === 0) return Q(BigInt(-k)); } }
    return xdiv(xln(v), xln(b));
  }
  /* 수만 다른 로그를 합친다: ln(2·abs(a))−ln(abs(a)) 는 ln(2). ln(c·u)를 ln(c)+ln(u)로 펴 보고 로그의 가짓수가 줄 때만 그 값을 쓴다 */
  function xlntidy(v) {
    if (!isX(v)) return v;
    const lns = w => { const s = new Set(); if (isX(w)) for (const P of [w.p, w.q]) if (P) for (const t of P.values()) for (const [k] of t.m) if (KERN[k].kind === 'f' && KERN[k].name === 'ln') s.add(k); return s; };
    const before = lns(v); if (before.size < 2) return v;
    let w;
    try {
      const lnq = q => { const a = primesOf(q.n), b = primesOf(q.d); if (!a || !b) return xln(q); let s = ZERO; for (const x of a) s = xadd(s, xln(Q(x))); for (const x of b) s = xsub(s, xln(Q(x))); return s; };   // ln(6) = ln(2)+ln(3)
      w = xmap(v, K => {
        if (K.kind !== 'f' || K.name !== 'ln') return kx(K);
        const a = K.args[0]; if (isQ(a)) return a.n > 0n ? lnq(a) : kx(K);
        const t = single(a); if (!t || !isQ(t.c) || !t.m.length || t.c.n <= 0n || (t.c.n === 1n && t.c.d === 1n)) return kx(K);
        return xadd(lnq(t.c), xln(new X(new Map([[mkey(t.m), { c: ONE, m: t.m }]]), null)));
      });
    } catch (e) { if (!(e instanceof CalcError)) throw e; return v; }
    return lns(w).size < before.size ? w : v;
  }
  function xabs(v) {
    if (isS(v)) return nsgn(v) < 0 ? nneg(v) : v;
    const x = xnum(v); if (x !== null) return x < 0 ? xneg(v) : v;
    const t = single(v);
    if (t) { let out = nsgn(t.c) < 0 ? nneg(t.c) : t.c; for (const [k, e] of t.m) { const K = KERN[k]; out = xmul(out, xpowi(kpos(K) || e % 2 === 0 ? kx(K) : kx(kern('f', 'abs', [kx(K)])), e)); } return out; }
    return kx(kern('f', 'abs', [negLead(v) ? xneg(v) : v]));
  }

  /* 삼각함수: 30°, 45°의 배수는 정확한 값으로 */
  let SIN12 = null;
  function sin12(k) {
    if (!SIN12) { const h = Q(1n, 2n); SIN12 = [ZERO, null, h, xmul(h, xsqrt(Q(2n))), xmul(h, xsqrt(Q(3n))), null, ONE]; }
    k = ((k % 24) + 24) % 24; if (k > 12) return xneg(sin12(k - 12)); return SIN12[k > 6 ? 12 - k : k];
  }
  function twelfth(v, deg) {                                                          // 각이 15°의 정수배이고 30°나 45°의 배수면 그 배수(0~23)
    let r = null;
    if (isQ(v)) { if (deg) r = ndiv(v, Q(180n)); else if (!v.n) r = ZERO; }
    else if (!deg) { const t = single(v); if (t && isQ(t.c) && t.m.length === 1 && t.m[0][0] === PIK.id && t.m[0][1] === 1) r = t.c; }
    if (!r || !isQ(r)) return null;
    const m = nmul(r, Q(12n)); if (!isQ(m) || m.d !== 1n) return null;
    const k = Number(((m.n % 24n) + 24n) % 24n); return k % 2 === 0 || k % 3 === 0 ? k : null;
  }
  function xtrig(name, v, deg) {
    if (typeof v === 'number') return ntrig(name, v, deg);
    const k = twelfth(v, deg);
    if (k !== null) { if (name === 'sin') return sin12(k); if (name === 'cos') return sin12(k + 6); const c = sin12(k + 6); if (isZero(c)) fail('div0'); return xdiv(sin12(k), c); }
    const x = xnum(v); if (x !== null && hasFloat(v)) return ntrig(name, x, deg);
    const nm = deg ? name + '°' : name;
    if (negLead(v)) { const u = kx(kern('f', nm, [xneg(v)])); return name === 'cos' ? u : xneg(u); }
    return kx(kern('f', nm, [v]));
  }
  let ATAB = null;
  function xatrig(name, v, deg) {
    if (typeof v === 'number') return natrig(name, v, deg);
    const x = xnum(v);
    if (x !== null) { if (name !== 'atan' && Math.abs(x) > 1 + 1e-15) fail('nonreal'); if (hasFloat(v)) return natrig(name, x, deg); }
    if (!ATAB) { const s2 = xdiv(xsqrt(Q(2n)), Q(2n)), s3 = xsqrt(Q(3n)); ATAB = { asin: [[ZERO, 0], [Q(1n, 2n), 2], [s2, 3], [xdiv(s3, Q(2n)), 4], [ONE, 6]], atan: [[ZERO, 0], [xdiv(s3, Q(3n)), 2], [ONE, 3], [s3, 4]] }; }
    const ng = negLead(v), u = ng ? xneg(v) : v, key = ser(u), unit = deg ? Q(15n) : xdiv(PI, Q(12n));
    const hit = ATAB[name === 'atan' ? 'atan' : 'asin'].find(r => ser(r[0]) === key);
    if (hit) { const a = xmul(Q(BigInt(hit[1])), unit); if (name === 'acos') return xsub(xmul(Q(6n), unit), ng ? xneg(a) : a); return ng ? xneg(a) : a; }
    const nm = deg ? name + '°' : name;
    if (name === 'acos') return kx(kern('f', nm, [v]));
    const w = kx(kern('f', nm, [u])); return ng ? xneg(w) : w;
  }
  const HYP = { sinh: [Math.sinh, ZERO], cosh: [Math.cosh, ONE], tanh: [Math.tanh, ZERO], asinh: [Math.asinh, ZERO], acosh: [x => x < 1 ? fail('nonreal') : Math.acosh(x), null], atanh: [x => Math.abs(x) >= 1 ? fail('nonreal') : Math.atanh(x), ZERO] };
  function xhyp(name, v) {
    const [f, z] = HYP[name];
    if (typeof v === 'number') return chk(f(v));
    if (isQ(v) && !v.n && z) return z;
    const x = xnum(v); if (x !== null) { const y = chk(f(x)); if (hasFloat(v)) return y; }
    return kx(kern('f', name, [v]));
  }
  /* 이름으로 함수값 만들기 (원소 이름 그대로) */
  function xcall(name, a) {
    const deg = name.endsWith('°'), base = deg ? name.slice(0, -1) : name;
    if (TRIG[base]) return xtrig(base, a[0], deg);
    if (ATRIG[base]) return xatrig(base, a[0], deg);
    if (HYP[name]) return xhyp(name, a[0]);
    if (name === 'ln') return xln(a[0]); if (name === 'exp') return xexp(a[0]); if (name === 'abs') return xabs(a[0]); if (name === '^') return xpow(a[0], a[1]);
    fail('args', name);
  }

  /* 원소를 바꿔 다시 계산하기: 대입, 소수로 바꾸기 */
  function xmap(v, f) {
    if (isS(v)) return v;
    const memo = new Map(), val = k => { let x = memo.get(k); if (x === undefined) memo.set(k, x = f(KERN[k])); return x; };
    const at = P => { let s = ZERO; for (const t of P.values()) { let x = t.c; for (const [k, e] of t.m) x = xmul(x, xpowi(val(k), e)); s = xadd(s, x); } return s; };
    const a = at(v.p); return v.q ? xdiv(a, at(v.q)) : a;
  }
  function kre(K, g) {                                                                // 원소의 속을 g로 바꾼 값
    if (K.kind === 'v' || K.kind === 'c') return kx(K);
    const a = K.args.map(g); if (a.every((x, i) => x === K.args[i])) return kx(K);
    return K.kind === 'r' ? xroot(a[0], K.n) : xcall(K.name, a);
  }
  function xsubst(v, binds) {                                                         // binds: 이름 → 값
    if (isS(v)) return v;
    let hit = false; for (const n of vars(v)) if (binds.has(n)) { hit = true; break; }
    if (!hit) return v;
    const g = w => xsubst(w, binds);
    return xmap(v, K => K.kind === 'v' ? (binds.has(K.name) ? binds.get(K.name) : kx(K)) : kre(K, g));
  }
  function xapprox(v) {
    if (isQ(v)) return nfl(v); if (!isX(v)) return v;
    const x = xnum(v); if (x !== null) return chk(x);
    return xmul(1, xmap(v, K => kre(K, xapprox)));
  }

  /* 미분 */
  function xdiff(v, name) {
    if (isS(v) || !vars(v).has(name)) return ZERO;
    const dp = pdiff(v.p, name); if (!v.q) return dp;
    const q = new X(v.q, null), p = mk(new Map(v.p), null);
    return xdiv(xsub(xmul(dp, q), xmul(p, pdiff(v.q, name))), xmul(q, q));
  }
  function pdiff(P, name) {
    let sum = ZERO;
    for (const t of P.values()) for (let i = 0; i < t.m.length; i++) {
      const [k, e] = t.m[i], K = KERN[k]; if (!kvars(K).has(name)) continue;
      const m = t.m.slice(); if (e === 1) m.splice(i, 1); else m[i] = [k, e - 1];
      sum = xadd(sum, xmul(mk(new Map([[mkey(m), { c: nmul(t.c, Q(BigInt(e))), m }]]), null), kdiff(K, name)));
    }
    return sum;
  }
  function kdiff(K, name) {
    if (K.kind === 'v') return ONE;
    const a = K.args[0], da = xdiff(a, name), u = kx(K);
    if (K.kind === 'r') return xdiv(xmul(u, da), xmul(Q(BigInt(K.n)), a));
    const deg = K.name.endsWith('°'), base = deg ? K.name.slice(0, -1) : K.name, rate = deg ? xdiv(PI, Q(180n)) : ONE;
    const one = Q(1n), sq = xmul(a, a);
    switch (base) {
      case 'sin': return xmul(xmul(xtrig('cos', a, deg), da), rate);
      case 'cos': return xneg(xmul(xmul(xtrig('sin', a, deg), da), rate));
      case 'tan': return xdiv(xmul(da, rate), xpowi(xtrig('cos', a, deg), 2));
      case 'asin': return xdiv(da, xmul(xsqrt(xsub(one, sq)), rate));
      case 'acos': return xneg(xdiv(da, xmul(xsqrt(xsub(one, sq)), rate)));
      case 'atan': return xdiv(da, xmul(xadd(one, sq), rate));
      case 'sinh': return xmul(xhyp('cosh', a), da);
      case 'cosh': return xmul(xhyp('sinh', a), da);
      case 'tanh': return xdiv(da, xpowi(xhyp('cosh', a), 2));
      case 'asinh': return xdiv(da, xsqrt(xadd(sq, one)));
      case 'acosh': return xdiv(da, xsqrt(xsub(sq, one)));
      case 'atanh': return xdiv(da, xsub(one, sq));
      case 'ln': return xdiv(da, a);
      case 'exp': return xmul(u, da);
      case 'abs': return xdiv(xmul(a, da), u);
      case '^': { const b = K.args[1], db = xdiff(b, name); return xmul(u, xadd(xmul(db, xln(a)), xdiv(xmul(b, da), a))); }
    }
    fail('nodiff', K.name);
  }

  /* 한 변수의 다항식으로 보기: [c0, c1, …] (계수는 값). 다항식이 아니면 null */
  function xcoefs(v, name) {
    if (isS(v)) return [v];
    const K = KEYS.get('v:' + name); if (!K || !vars(v).has(name)) return [v];
    if (v.q) for (const t of v.q.values()) for (const [k] of t.m) if (kvars(KERN[k]).has(name)) return null;
    const out = [];
    for (const t of v.p.values()) {
      let d = 0; const m = [];
      for (const [k, e] of t.m) { if (k === K.id) d = e; else { if (kvars(KERN[k]).has(name)) return null; m.push([k, e]); } }
      if (d < 0 || d > 400) return null; while (out.length <= d) out.push(new Map()); put(out[d], t.c, m);
    }
    return out.map(P => mk(P, v.q));
  }
  const xpoly = (c, x) => c.reduceRight((s, k) => xadd(xmul(s, x), k), ZERO);         // 계수로 다시 식 만들기

  /* ── 적분 ── */
  let DEG = false;                                                                    // 지금 각도 단위가 도인가 (계산을 시작할 때 맞춰 둔다)
  const UN = '\u0001u';                                                               // 치환에 쓰는, 넣을 수 없는 이름
  const binom = (n, k) => { let r = 1n; for (let i = 1n; i <= BigInt(k); i++) r = r * (BigInt(n) - i + 1n) / i; return r; };
  const linear = (a, name) => { const c = xcoefs(a, name); return c && c.length === 2 ? [c[1], c[0]] : null; };   // a = α·x+β 이면 [α, β]
  const depends = (P, name) => { for (const t of P.values()) for (const [k] of t.m) if (kvars(KERN[k]).has(name)) return true; return false; };
  function xint(v, name) {                                                            // 부정적분. 구하지 못하면 null
    const x = sym(name);
    if (isS(v) || !vars(v).has(name)) return xmul(v, x);
    if (v.q && depends(v.q, name)) return ratint(v, name);
    const xid = KEYS.get('v:' + name).id; let sum = ZERO;
    for (const t of v.p.values()) {
      let n = 0; const free = [], dep = [];
      for (const [k, e] of t.m) { if (k === xid) n = e; else if (kvars(KERN[k]).has(name)) dep.push([KERN[k], e]); else free.push([k, e]); }
      const r = dint(n, dep, name, x); if (r === null) return null;
      sum = xadd(sum, xmul(mk(new Map([[mkey(free), { c: t.c, m: free }]]), null), r));
    }
    return v.q ? xdiv(sum, new X(v.q, null)) : sum;
  }
  const ipoly = (n, x) => n === -1 ? xln(xabs(x)) : xdiv(xpowi(x, n + 1), Q(BigInt(n + 1)));
  function iexp(n, w, name, x) {                                                      // ∫xⁿ·ℯ^w dx (w는 일차식)
    const lin = linear(w, name); if (!lin || n < 0 || n > 40) return null;
    const g = lin[0], ew = xexp(w); let I = xdiv(ew, g);
    for (let k = 1; k <= n; k++) I = xsub(xdiv(xmul(xpowi(x, k), ew), g), xmul(xdiv(Q(BigInt(k)), g), I));
    return I;
  }
  function itrig(n, f, u, deg, name, x) {                                             // ∫xⁿ·sin(u) dx 또는 cos(u) (u는 일차식)
    const lin = linear(u, name); if (!lin || n < 0 || n > 40) return null;
    const w = deg ? xmul(lin[0], xdiv(PI, Q(180n))) : lin[0], s = xtrig('sin', u, deg), c = xtrig('cos', u, deg);
    let Is = xneg(xdiv(c, w)), Ic = xdiv(s, w);
    for (let k = 1; k <= n; k++) { const xk = xpowi(x, k), kw = xdiv(Q(BigInt(k)), w); [Is, Ic] = [xadd(xneg(xdiv(xmul(xk, c), w)), xmul(kw, Ic)), xsub(xdiv(xmul(xk, s), w), xmul(kw, Is))]; }
    return f === 'sin' ? Is : Ic;
  }
  function dint(n, dep, name, x) {                                                    // ∫xⁿ·(x가 든 원소들) dx
    if (!dep.length) return ipoly(n, x);
    if (dep.length === 1) {
      const [K, e] = dep[0], u = K.args[0], lin = linear(u, name);
      if (K.kind === 'r') {
        if (!lin) return null; const [al, be] = lin, rt = xpowi(kx(K), e);
        if (isS(be) && isZero(be)) { const d = Q(BigInt(n * K.n + e + K.n), BigInt(K.n)); return d.n ? xdiv(xmul(rt, xpowi(x, n + 1)), d) : null; }   // (αx)^(e/r)·xⁿ
        if (n < 0 || n > 12) return null;
        let s = ZERO;                                                                 // x = (u−β)/α 로 바꿔 항마다
        for (let j = 0; j <= n; j++) s = xadd(s, xdiv(xmul(xmul(Q(binom(n, j)), xpowi(xneg(be), n - j)), xmul(xpowi(u, j + 1), rt)), Q(BigInt(j * K.n + e + K.n), BigInt(K.n))));
        return xdiv(s, xpowi(al, n + 1));
      }
      if (K.kind === 'f' && K.name === 'ln' && e === 1 && lin) {
        if (isS(lin[1]) && isZero(lin[1]) && n !== -1) { const p = xdiv(xpowi(x, n + 1), Q(BigInt(n + 1))); return xsub(xmul(p, kx(K)), xdiv(p, Q(BigInt(n + 1)))); }
        if (n === 0) return xdiv(xsub(xmul(u, kx(K)), u), lin[0]);
        return null;
      }
      if (K.kind === 'f' && (K.name === 'tan' || K.name === 'tan°') && e === 1 && n === 0 && lin) {
        const deg = K.name === 'tan°', w = deg ? xmul(lin[0], xdiv(PI, Q(180n))) : lin[0];
        return xneg(xdiv(xln(xabs(xtrig('cos', u, deg))), w));
      }
    }
    let parts = [{ c: ONE, f: null, u: null }], ex = null, degm = null;                // 삼각함수의 곱은 합으로 바꾼다
    for (const [K, e] of dep) {
      if (K.kind !== 'f' || e < 0) return null;
      const dg = K.name.endsWith('°'), base = dg ? K.name.slice(0, -1) : K.name, a = K.args[0];
      if (!linear(a, name)) return null;
      if (base === 'exp') { const w = xmul(Q(BigInt(e)), a); ex = ex ? xadd(ex, w) : w; continue; }
      if (base !== 'sin' && base !== 'cos') return null;
      if (degm !== null && degm !== dg) return null; degm = dg;
      for (let i = 0; i < e; i++) {
        const next = [];
        for (const p of parts) {
          if (!p.f) { next.push({ c: p.c, f: base, u: a }); continue; }
          const s = xadd(p.u, a), d = xsub(p.u, a), h = xdiv(p.c, Q(2n));
          if (p.f === 'sin' && base === 'sin') next.push({ c: h, f: 'cos', u: d }, { c: xneg(h), f: 'cos', u: s });
          else if (p.f === 'cos' && base === 'cos') next.push({ c: h, f: 'cos', u: d }, { c: h, f: 'cos', u: s });
          else if (p.f === 'sin') next.push({ c: h, f: 'sin', u: s }, { c: h, f: 'sin', u: d });
          else next.push({ c: h, f: 'sin', u: s }, { c: xneg(h), f: 'sin', u: d });
        }
        parts = next; if (parts.length > 128) return null;
      }
    }
    let k0 = ONE;
    if (ex !== null && !linear(ex, name)) { if (vars(ex).has(name)) return null; k0 = xexp(ex); ex = null; }
    let sum = ZERO;
    for (const p of parts) {
      let r, c = p.c, f = p.f;
      if (f && !vars(p.u).has(name)) { c = xmul(c, xtrig(f, p.u, degm)); f = null; }  // 각에서 x가 사라졌다
      if (!f) r = ex === null ? ipoly(n, x) : iexp(n, ex, name, x);
      else if (ex === null) r = itrig(n, f, p.u, degm, name, x);
      else {                                                                          // ℯ^w·sin(u), ℯ^w·cos(u)
        if (n !== 0) return null;
        const g = linear(ex, name)[0], l = linear(p.u, name)[0], w = degm ? xmul(l, xdiv(PI, Q(180n))) : l, s = xtrig('sin', p.u, degm), co = xtrig('cos', p.u, degm);
        r = xdiv(xmul(xexp(ex), f === 'sin' ? xsub(xmul(g, s), xmul(w, co)) : xadd(xmul(g, co), xmul(w, s))), xadd(xmul(g, g), xmul(w, w)));
      }
      if (r === null) return null;
      sum = xadd(sum, xmul(c, r));
    }
    return xmul(k0, sum);
  }
  const atanRad = z => DEG ? xmul(xatrig('atan', z, true), xdiv(PI, Q(180n))) : xatrig('atan', z, false);
  function ratint(v, name) {                                                          // 분모에 x가 있는 분수식
    const x = sym(name), qx = new X(v.q, null), px = mk(new Map(v.p), null), P = xcoefs(px, name), Qc = xcoefs(qx, name);
    if (!Qc) return null;
    if (!P) {                                                                         // C·(일차식의 근호)/(그 일차식)
      if (Qc.length !== 2 || !isX(px) || px.q) return null;
      let sum = ZERO;
      for (const t of px.p.values()) {
        const dep = t.m.filter(([k]) => kvars(KERN[k]).has(name)); if (dep.length !== 1) return null;
        const K = KERN[dep[0][0]], e = dep[0][1]; if (K.kind !== 'r' || e < 1) return null;
        const s = xdiv(K.args[0], qx), lin = linear(K.args[0], name); if (!lin || vars(s).has(name)) return null;
        const free = t.m.filter(([k]) => k !== K.id);
        sum = xadd(sum, xdiv(xmul(xmul(mk(new Map([[mkey(free), { c: t.c, m: free }]]), null), s), xmul(Q(BigInt(K.n)), xpowi(kx(K), e))), xmul(lin[0], Q(BigInt(e)))));
      }
      return sum;
    }
    const m = Qc.length - 1, R = P.slice(), S = [], zero = w => isS(w) && isZero(w);
    while (R.length - 1 >= m) {
      const d = R.length - 1 - m, c = xdiv(R[R.length - 1], Qc[m]); S[d] = c;
      for (let i = 0; i < m; i++) R[d + i] = xsub(R[d + i], xmul(c, Qc[i]));
      R.pop(); while (R.length && zero(R[R.length - 1])) R.pop();
    }
    let res = ZERO; S.forEach((c, i) => { res = xadd(res, xdiv(xmul(c, xpowi(x, i + 1)), Q(BigInt(i + 1)))); });
    if (!R.length) return res;
    if (m === 1) return xadd(res, xmul(xdiv(R[0], Qc[1]), xln(xabs(qx))));
    if (m === 2) {
      const [c, b, a] = Qc, r0 = R[0], r1 = R[1] || ZERO, D = xsub(xmul(Q(4n), xmul(a, c)), xmul(b, b)), lin = xadd(xmul(xmul(Q(2n), a), x), b), dn = xnum(D);
      let J;
      if (zero(D)) J = xdiv(Q(-2n), lin);
      else if (dn !== null ? dn > 0 : positive(D)) { const s = xsqrt(D); J = xmul(xdiv(Q(2n), s), atanRad(xdiv(lin, s))); }
      else if (dn !== null && dn < 0) { const s = xsqrt(xneg(D)); J = xdiv(xln(xabs(xdiv(xsub(lin, s), xadd(lin, s)))), s); }
      else return null;
      const A = xdiv(r1, xmul(Q(2n), a));
      return xadd(res, xadd(xmul(A, xln(xabs(qx))), xmul(xsub(r0, xmul(A, b)), J)));
    }
    const a = Qc[m], s = xdiv(Qc[m - 1], xmul(Q(BigInt(m)), a));                        // 분모가 a·(x+s)^m 꼴이면
    if (!xeq(qx, xmul(a, xpowi(xadd(x, s), m)))) return null;
    const U = sym(UN), rc = xcoefs(xsubst(xpoly(R, x), new Map([[name, xsub(U, s)]])), UN); if (!rc) return null;
    let sum = ZERO; rc.forEach((c, k) => { sum = xadd(sum, xmul(c, k - m === -1 ? xln(xabs(U)) : xdiv(xpowi(U, k - m + 1), Q(BigInt(k - m + 1))))); });
    return xadd(res, xdiv(xsubst(sum, new Map([[UN, xadd(x, s)]])), a));
  }
  function positive(v) {                                                              // 양수임이 보이는가
    if (isS(v)) return nsgn(v) > 0;
    const x = xnum(v); if (x !== null) return x > 0;
    if (v.q) return false;
    for (const t of v.p.values()) if (nsgn(t.c) < 0 || !t.m.every(([k, e]) => e % 2 === 0 || kpos(KERN[k]))) return false;
    return true;
  }
  /* 적분 구간 안에서 0이 되면 안 되는 것들: 분모, 음수 지수로 든 원소, tan의 cos */
  function poles(v, name) {
    const out = []; if (!isX(v)) return out;
    if (v.q && depends(v.q, name)) out.push(new X(v.q, null));
    for (const t of v.p.values()) for (const [k, e] of t.m) { const K = KERN[k]; if (!kvars(K).has(name)) continue; if (e < 0) out.push(kx(K)); if (K.kind === 'f' && (K.name === 'tan' || K.name === 'tan°')) out.push(xtrig('cos', K.args[0], K.name === 'tan°')); }
    return out;
  }

  /* ── 인수분해 (간단한 꼴) ── */
  function divisors(n, cap) { n = babs(n); const out = []; for (let i = 1n; i * i <= n; i++) { if (n % i === 0n) { out.push(i); if (i * i !== n) out.push(n / i); if (out.length > cap) return null; } if (i > 200000n) return null; } return out; }
  function psqrt(D) {                                                                 // 완전제곱인 다항식의 제곱근. 아니면 null
    if (!D.size) return new Map();
    const lt = maxTerm(D); if (nsgn(lt.c) <= 0 || lt.m.some(([, e]) => e % 2)) return null;
    const rn = isqrt(lt.c.n), rd = isqrt(lt.c.d); if (rn * rn !== lt.c.n || rd * rd !== lt.c.d) return null;
    const s0 = { c: Q(rn, rd), m: lt.m.map(([k, e]) => [k, e / 2]) }, S = new Map(); put(S, s0.c, s0.m);
    for (let i = 0; i < 40; i++) {
      const R = padd(D, pmul(S, S), -1); if (!R.size) return S;
      const t = maxTerm(R), m = mdivide(t.m, s0.m); if (!m) return null;
      const before = S.size; put(S, ndiv(t.c, nmul(Q(2n), s0.c)), m); if (S.size === before) return null;
    }
    return null;
  }
  function factorP(P, out) {                                                          // 계수가 서로소인 정수이고 공통 단항식이 없는 다항식 → out에 [다항식, 지수]
    const push = F => { const k = pser(F), o = out.find(x => x.k === k); if (o) o.e++; else out.push({ k, F, e: 1 }); };
    const vs = [...idsP(P)].sort((a, b) => { const x = rank(KERN[a].name || ''), y = rank(KERN[b].name || ''); return x < y ? -1 : x > y ? 1 : a - b; }); if (!vs.length) return;   // 주된 문자부터 본다: 앞서 무엇을 넣었는지에 따라 인수의 차례가 달라지지 않게
    if (vs.length === 1) {                                                            // 한 문자: 유리수 근을 찾아 일차식을 떼어 낸다
      const x = vs[0], n = pdeg(P, x); let c = Array.from({ length: n + 1 }, () => 0n); for (const t of P.values()) c[degIn(t, x)] = t.c.n;
      const at = (p, q) => { let s = 0n; for (let i = c.length - 1; i >= 0; i--) s = s * p + c[i] * q ** BigInt(c.length - 1 - i); return s; };
      for (let guard = 0; guard < 80 && c.length > 2; guard++) {
        const dp = divisors(c[0], 300), dq = divisors(c[c.length - 1], 300); if (!dp || !dq || dp.length * dq.length > 6000) break;
        let hit = null;
        find: for (const q of dq) for (const p0 of dp) for (const p of [p0, -p0]) if (gcd(p, q) === 1n && at(p, q) === 0n) { hit = [p, q]; break find; }
        if (!hit) break;
        const [p, q] = hit, d = Array(c.length - 1).fill(0n); let ok = true;
        for (let i = c.length - 1; i >= 1 && ok; i--) { const num = c[i] + (i < c.length - 1 ? p * d[i] : 0n); if (num % q) ok = false; else d[i - 1] = num / q; }
        if (!ok) break;
        const F = new Map(); put(F, Q(q), [[x, 1]]); put(F, Q(-p), []); push(F); c = d;
      }
      if (c.length > 1) { const F = new Map(); c.forEach((k, i) => put(F, Q(k), i ? [[x, i]] : [])); push(primz(F)); }
      return;
    }
    for (const x of vs) {                                                             // 여러 문자: 어떤 문자로 본 계수들의 공통 인수를 떼어 낸다. a·x+a·y+b·x+b·y = (a+b)·(x+y)
      const g = content(P, x); if (!g || isOneP(g)) continue;
      const Q2 = pdiv(P, g); if (!Q2 || isOneP(Q2)) continue;
      factorP(primz(g), out); factorP(primz(Q2), out); return;
    }
    for (const x of vs) {                                                             // 여러 문자: 어떤 문자의 이차식이고 판별식이 완전제곱이면 둘로 나눈다
      if (pdeg(P, x) !== 2) continue;
      const u = ucoef(P, x), a = u.get(2), b = u.get(1) || new Map(), c0 = u.get(0) || new Map();
      const s = psqrt(padd(pmul(b, b), pmap(pmul(a, c0), c => nmul(c, Q(4n))), -1)); if (!s) continue;
      const N = padd(padd(pmap(a, c => nmul(c, Q(2n)), [[x, 1]]), b), s, -1), g = pgcd(pmap(a, c => nmul(c, Q(2n))), padd(b, s, -1));
      const F1 = primz(pdiv(N, g) || N), Q2 = pdiv(P, F1); if (!Q2) continue;
      push(F1); factorP(primz(Q2), out); return;
    }
    push(P);
  }
  /* 값의 인수분해: { c 수, f [[값, 지수]…] }. 할 것이 없으면 null */
  function xfactor(v) {
    if (!isX(v) || !exactP(v.p) || (v.q && !exactP(v.q))) return null;
    let c = ONE; const f = [];
    const side = (P, sign) => {
      const z = zfactor(P); c = sign > 0 ? nmul(c, z) : ndiv(c, z); let R = pmap(P, k => ndiv(k, z));
      const lo = mono(R); if (lo.length) { R = pmap(R, null, minv(lo)); for (const [k, e] of lo) f.push([kx(KERN[k]), sign * e]); }
      const out = []; if (!isOneP(R)) factorP(R, out);
      for (const o of out) f.push([mk(new Map(o.F), null), sign * o.e]);
    };
    side(v.p, 1); if (v.q) side(v.q, -1);
    return { c, f };
  }
  /* 한 문자에 대한 나눗셈: [몫, 나머지/분모]. 다항식 꼴이 아니면 null */
  function xdivrem(v, name) {
    if (!isX(v) || !v.q) return null;
    const x = sym(name), qx = new X(v.q, null), P = xcoefs(mk(new Map(v.p), null), name), Qc = xcoefs(qx, name);
    if (!P || !Qc || Qc.length < 2 || P.length < Qc.length) return null;
    const m = Qc.length - 1, R = P.slice(), S = [];
    while (R.length - 1 >= m) { const d = R.length - 1 - m, c = xdiv(R[R.length - 1], Qc[m]); S[d] = c; for (let i = 0; i < m; i++) R[d + i] = xsub(R[d + i], xmul(c, Qc[i])); R.pop(); while (R.length && isS(R[R.length - 1]) && isZero(R[R.length - 1])) R.pop(); }
    let s = ZERO; S.forEach((c, i) => { s = xadd(s, xmul(c, xpowi(x, i))); });
    return [s, R.length ? xdiv(xpoly(R, x), qx) : ZERO];
  }
  /* 분자와 분모로 가르기: [분자, 분모] (둘 다 음수 지수와 분수 계수가 없다) */
  function xnumden(v) {
    if (isQ(v)) return [Q(v.n), Q(v.d)]; if (!isX(v)) return [v, ONE];
    const lo = mono(v.p).filter(([, e]) => e < 0), dm = minv(lo);                     // 분자의 음수 지수를 분모로
    let p = lo.length ? pmap(v.p, null, dm) : v.p, l = 1n;
    if (exactP(p)) { for (const t of p.values()) l = l / gcd(l, t.c.d) * t.c.d; if (l !== 1n) p = pmap(p, c => nmul(c, Q(l))); }
    let d = lo.length ? new Map([[mkey(dm), { c: Q(l), m: dm }]]) : constP(Q(l)); if (v.q) d = pmul(d, v.q);
    const wrap = P => P.size === 1 && !first(P).m.length ? first(P).c : new X(P, null);
    return [wrap(p), wrap(d)];
  }

  /* 문자에 수를 넣은 값(소수). env: 이름 → 수. 값이 없는 문자가 있으면 symarg */
  function xevalf(v, env) {
    if (!isX(v)) return nfl(v);
    const kv = K => {
      if (K.kind === 'v') { const x = env.get(K.name); return x === undefined ? fail('symarg', [K.name]) : x; }
      if (K.kind === 'c') return K.name === 'π' ? Math.PI : Math.E;
      if (K.kind === 'r') { const a = xevalf(K.args[0], env); return a < 0 ? (K.n % 2 ? -Math.pow(-a, 1 / K.n) : NaN) : Math.pow(a, 1 / K.n); }
      return NF[K.name](...K.args.map(a => xevalf(a, env)));
    };
    const at = P => { let s = 0; for (const t of P.values()) { let x = nfl(t.c); for (const [k, e] of t.m) x *= Math.pow(kv(KERN[k]), e); s += x; } return s; };
    const a = at(v.p); return v.q ? a / at(v.q) : a;
  }

  /* ── 수와 문자식을 함께 받는 셈 ── */
  const fl = v => { if (!isX(v)) return nfl(v); const x = xnum(v); return x === null ? fail('symarg', [...vars(v)].filter(n => n !== UN)) : chk(x); };
  const add = xadd, sub = xsub, mul = xmul, div = xdiv, neg = xneg, pow = xpow, sqrt = xsqrt;
  const sgn = v => isX(v) ? Math.sign(fl(v)) : nsgn(v);
  const cmp = (a, b) => isS(a) && isS(b) ? ncmp(a, b) : Math.sign(fl(a) - fl(b));
  const isInt = v => isS(v) && nisInt(v);
  const intOf = (v, name) => { if (!isS(v) || !nisInt(v)) fail('args', name); return isQ(v) ? Number(v.n) : v; };

  /* ── 리스트와 행렬 ── */
  const L = l => ({ l }), M = m => ({ m });
  const dims = a => [a.m.length, a.m[0].length];
  const map = (v, f) => isL(v) ? L(v.l.map(x => map(x, f))) : isM(v) ? M(v.m.map(r => r.map(x => map(x, f)))) : f(v);
  const exact = rows => rows.every(r => r.every(isQ));
  const lettered = rows => rows.some(r => r.some(isX));                               // 문자식이 든 행렬은 식 그대로 소거한다
  const anyFloat = rows => rows.some(r => r.some(x => typeof x === 'number'));
  const floats = rows => rows.map(r => r.map(x => isN(x) ? fl(x) : fail('args')));
  const nz = v => !(isS(v) && isZero(v));
  const SC = { '+': add, '-': sub, '×': mul, '÷': div, '^': pow };
  function arith(op, a, b) {
    const dot = op[0] === '.' && op.length > 1; if (dot) op = op.slice(1);
    if (isN(a) && isN(b)) return SC[op](a, b);
    if (isL(a) || isL(b)) {
      if (isM(a) || isM(b)) fail('dim');
      if (isL(a) && isL(b)) { if (a.l.length !== b.l.length) fail('dim'); return L(a.l.map((x, i) => arith(op, x, b.l[i]))); }
      return isL(a) ? L(a.l.map(x => arith(op, x, b))) : L(b.l.map(x => arith(op, a, x)));
    }
    if (!(isM(a) || isN(a)) || !(isM(b) || isN(b))) fail('args');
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
      if (isN(a)) return map(b, x => mul(a, x)); if (isN(b)) return map(a, x => mul(x, b));
      const [r, c] = dims(a), [r2, c2] = dims(b); if (c !== r2) fail('dim');
      return M(a.m.map(row => Array.from({ length: c2 }, (_, j) => row.reduce((s, x, k) => add(s, mul(x, b.m[k][j])), ZERO))));
    }
    if (op === '÷') { if (isM(a) && isN(b)) return map(a, x => div(x, b)); fail('matdiv'); }
    if (op === '^') {
      if (!isM(a) || !isInt(b)) fail('args', '^');
      const [r, c] = dims(a); if (r !== c) fail('dim');
      let k = intOf(b), base = a; if (k < 0) { base = inverse(a); k = -k; }
      if (k > 512) fail('big');
      let out = identity(r, !anyFloat(a.m)); for (; k; k >>= 1, base = k ? arith('×', base, base) : base) if (k & 1) out = arith('×', out, base);
      return out;
    }
    fail('args');
  }
  const identity = (n, ex = true) => M(Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => ex ? Q(i === j ? 1n : 0n) : +(i === j))));
  /* 가우스 소거. a는 n×(n+k) 덧붙인 행렬. 정확한 분수만 있으면 분수로, 문자식이 있으면 식 그대로, 아니면 소수로 부분 피벗을 쓴다. 풀 수 없으면 x가 null */
  function eliminate(rows, n) {
    const ex = exact(rows), sy = !ex && lettered(rows), a = ex || sy ? rows.map(r => r.slice()) : floats(rows), cols = a[0].length;
    let det = ex || sy ? ONE : 1, scale = 0;
    if (!ex && !sy) for (const r of a) for (let j = 0; j < n; j++) scale = Math.max(scale, Math.abs(r[j]));
    for (let c = 0; c < n; c++) {
      let p = -1;
      if (ex || sy) { for (let i = c; i < n; i++) if (nz(a[i][c])) { if (p < 0 || (isS(a[i][c]) && !isS(a[p][c]))) p = i; if (isS(a[i][c])) break; } }   // 수로 된 칸을 먼저 고른다
      else { let best = 1e-13 * scale; for (let i = c; i < n; i++) if (Math.abs(a[i][c]) > best) { best = Math.abs(a[i][c]); p = i; } }
      if (p < 0) return { det: ex || sy ? ZERO : 0, x: null };
      if (p !== c) { [a[p], a[c]] = [a[c], a[p]]; det = neg(det); }
      const pv = a[c][c]; det = mul(det, pv);
      for (let j = c; j < cols; j++) a[c][j] = div(a[c][j], pv);
      for (let i = 0; i < n; i++) if (i !== c && nz(a[i][c])) { const f = a[i][c]; for (let j = c; j < cols; j++) a[i][j] = sub(a[i][j], mul(f, a[c][j])); }
    }
    return { det, x: a.map(r => r.slice(n)) };
  }
  const square = (a, name) => { if (!isM(a)) fail('args', name); const [r, c] = dims(a); if (r !== c) fail('dim'); return r; };
  function det(a) {
    const n = square(a, 'det');
    if (lettered(a.m) && n <= 4) {                                                    // 문자식은 여인수 전개가 더 깔끔하다
      const go = (m) => m.length === 1 ? m[0][0] : m[0].reduce((s, x, j) => nz(x) ? (j % 2 ? sub : add)(s, mul(x, go(m.slice(1).map(r => r.filter((_, k) => k !== j))))) : s, ZERO);
      return go(a.m);
    }
    return eliminate(a.m, n).det;
  }
  function inverse(a) { const n = square(a, '^-1'), I = identity(n, !anyFloat(a.m)).m, r = eliminate(a.m.map((row, i) => [...row, ...I[i]]), n); if (!r.x) fail('singular'); return M(r.x); }
  const transpose = a => M(a.m[0].map((_, j) => a.m.map(r => r[j])));
  function solveLin(A, b) { const n = A.length; if (!n || A.some(r => r.length !== n) || b.length !== n) fail('dim'); const r = eliminate(A.map((row, i) => [...row, b[i]]), n); return r.x && r.x.map(v => v[0]); }
  /* 행 사다리꼴. reduced면 기약 행 사다리꼴 */
  function echelon(a, reduced) {
    const ex = exact(a.m), sy = !ex && lettered(a.m), m = ex || sy ? a.m.map(r => r.slice()) : floats(a.m), [R, C] = [m.length, m[0].length]; let r = 0, scale = 0;
    if (!ex && !sy) for (const row of m) for (const x of row) scale = Math.max(scale, Math.abs(x));
    for (let c = 0; c < C && r < R; c++) {
      let p = -1, best = 1e-13 * scale;
      for (let i = r; i < R; i++) { if (ex || sy) { if (nz(m[i][c])) { p = i; break; } } else if (Math.abs(m[i][c]) > best) { best = Math.abs(m[i][c]); p = i; } }
      if (p < 0) { if (!ex && !sy) for (let i = r; i < R; i++) m[i][c] = 0; continue; }
      [m[p], m[r]] = [m[r], m[p]];
      const pv = m[r][c]; for (let j = c; j < C; j++) m[r][j] = div(m[r][j], pv);
      for (let i = reduced ? 0 : r + 1; i < R; i++) if (i !== r && nz(m[i][c])) { const f = m[i][c]; for (let j = c; j < C; j++) m[i][j] = sub(m[i][j], mul(f, m[r][j])); }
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

  /* 범위 안의 근을 모두 찾는다(부호가 바뀌는 곳과, 0에 닿았다 돌아가는 곳). lo, hi가 없으면 0에서 멀어질수록 성기게 훑는다 */
  function findRoots(f0, lo, hi) {
    const f = x => { try { const y = f0(x); return Number.isFinite(y) ? y : NaN; } catch (e) { if (e instanceof CalcError && ['div0', 'domain', 'nonreal', 'big'].includes(e.code)) return NaN; throw e; } };
    const pts = [];
    if (lo != null && hi != null && Number.isFinite(lo) && Number.isFinite(hi)) { if (lo > hi) [lo, hi] = [hi, lo]; for (let i = 0; i <= 4000; i++) pts.push(lo + (hi - lo) * i / 4000); }
    else {
      const g = lo != null && Number.isFinite(lo) ? lo : hi != null && Number.isFinite(hi) ? hi : 0, set = new Set([g]);
      for (const step of [.01, 1]) for (let i = 1; i <= 400; i++) { const d = step * (Math.pow(1.045, i) - 1); set.add(g + d); set.add(g - d); }
      for (let i = -200; i <= 200; i++) set.add(g + i * .25);                           // 가까운 곳은 촘촘히
      for (const x of [...set].sort((a, b) => a - b)) if ((lo == null || x >= lo) && (hi == null || x <= hi)) pts.push(x);
    }
    const out = [], ok = (x, ref) => { const y = f(x); if (!(Math.abs(y) <= 1e-7 * Math.max(ref, 1e-300))) return false; const h = Math.max(Math.abs(x), 1) * 1e-6, l = f(x - h), r = f(x + h); return !(Math.abs(l) > 1e6 * ref && Math.abs(r) > 1e6 * ref); };
    let x0 = null, y0 = NaN, x1 = null, y1 = NaN;
    for (const x of pts) {
      const y = f(x);
      if (y === 0) out.push([x, 0]);
      else if (!Number.isNaN(y) && !Number.isNaN(y1) && y1 !== 0) {
        if ((y > 0) !== (y1 > 0)) { const r = brent(f, x1, x, y1, y), ref = Math.max(Math.abs(y1), Math.abs(y)); if (!Number.isNaN(r) && (ok(r, ref) || Math.abs(f(r)) <= 1e-9 * ref)) out.push([r, 0]); }
        else if (!Number.isNaN(y0) && y0 !== 0 && (y0 > 0) === (y1 > 0) && Math.abs(y1) < Math.abs(y0) && Math.abs(y1) < Math.abs(y)) {   // 닿았다 돌아가는 곳(세 점의 부호가 같을 때만)
          let a = x0, b = x; const gr = (Math.sqrt(5) - 1) / 2; let c = b - gr * (b - a), d = a + gr * (b - a), fc = Math.abs(f(c)), fd = Math.abs(f(d));
          for (let i = 0; i < 120 && b - a > 1e-13 * Math.max(1, Math.abs(a) + Math.abs(b)); i++) { if (!(fc >= fd)) { b = d; d = c; fd = fc; c = b - gr * (b - a); fc = Math.abs(f(c)); } else { a = c; c = d; fc = fd; d = a + gr * (b - a); fd = Math.abs(f(d)); } }
          const m = (a + b) / 2; if (Math.abs(f(m)) <= 1e-11 * Math.max(Math.abs(y0), Math.abs(y), 1e-300)) out.push([+m.toPrecision(8), 1]);
        }
      }
      x0 = x1; y0 = y1; x1 = x; y1 = y;
    }
    out.sort((a, b) => a[0] - b[0]);
    const kept = [];                                                                  // 거의 같은 근은 하나로: 더 정밀하게 찾은 쪽을 남긴다
    for (const r of out) { const p = kept[kept.length - 1]; if (p && Math.abs(r[0] - p[0]) <= 1e-6 * Math.max(1, Math.abs(r[0]))) { if (r[1] < p[1]) kept[kept.length - 1] = r; } else kept.push(r); }
    return kept.map(r => Math.abs(r[0]) < 1e-14 ? 0 : r[0]);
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
      if (eat('∫')) { if (!is('(')) bad(); return { k: 'call', name: '∫', args: args() }; }
      if (eat('Σ')) { if (!is('(')) bad(); return { k: 'call', name: 'Σ', args: args() }; }
      bad();
    }
    if (T[0].t === 'end') fail('empty');
    const out = statement(); if (T[p].t !== 'end') bad(); return out;
  }
  return { CalcError, fail, Q, isQ, isS, isX, isN, isL, isM, isT, fl, nfl, add, sub, mul, div, neg, sgn, cmp, pow, sqrt, isInt, isZero, toQ, intOf, L, M, dims, map, arith, identity, eliminate, det, inverse, transpose, solveLin, echelon,
    polyAll, polyReal, eigen, unitSign, integrate, findRoot, findRoots, minimize, parse, lex, chk, exact, floats, square, gcd, isqrt, sqfree, snap, ntrig, natrig, ZERO, ONE,
    X, KERN, kern, kx, sym, PI, EX, mk, ser, xeq, xnum, vars, kvars, hasFloat, single, isKern, negLead, positive, lead, terms, mono, zfactor, pmap, minv, first, exactP,
    xpowi, xsqrt, xroot, xpow, xexp, xln, xlog, xlntidy, xabs, xtrig, xatrig, xhyp, xcall, xmap, xsubst, xapprox, xdiff, xint, poles, xcoefs, xpoly, xevalf, xfactor, xdivrem, xnumden, divisors, setDeg: d => { DEG = !!d; } };
})();
/* 계산기 엔진의 뒷부분: 식을 계산하고(ev), 함수 표와 보여 줄 글·수식을 만든다.
   값의 종류가 더 있다: 참거짓이 정해지지 않은 식 BX({bx:'rel', op, a, b}, {bx:'and'|'or', t}) — 방정식과 solve의 답,
   보여 주는 모양을 지닌 값 W({w:'prod', c, fs}|{w:'sum', parts}|{w:'frac', num, den}, 모두 v에 보통 값) — factor, expand, comDenom, propFrac의 답 */
const CALC_CORE = (() => {
  const E = CALC_ENGINE, { fail, Q, isQ, isS, isX, isN, isL, isM, isT, fl, add, sub, mul, div, neg, sgn, cmp, pow, sqrt, isInt, intOf, L, M, dims, map, arith, chk, ZERO, ONE } = E;
  const isF = v => typeof v === 'object' && v !== null && Array.isArray(v.f);
  const isB = v => typeof v === 'boolean';
  const isBX = v => typeof v === 'object' && v !== null && typeof v.bx === 'string';
  const isW = v => typeof v === 'object' && v !== null && typeof v.w === 'string';
  const plain = v => isW(v) ? v.v : v;
  const DONE = { done: true };
  const deg = S => S.angle === 'DEG';
  const qi = n => Q(BigInt(n));
  const letters = v => isX(v) ? E.vars(v) : isL(v) ? new Set(v.l.flatMap(x => [...letters(x)])) : isM(v) ? new Set(v.m.flat().flatMap(x => [...letters(x)])) : isBX(v) ? new Set((v.bx === 'rel' ? [v.a, v.b] : v.t).flatMap(x => [...letters(x)])) : isW(v) ? letters(v.v) : new Set();
  const lettered = v => letters(v).size > 0;

  /* ── 참거짓이 정해지지 않은 식 ── */
  const FLIP = { '=': '≠', '≠': '=', '<': '≥', '≥': '<', '>': '≤', '≤': '>' };
  function mkrel(op, a, b) {
    if (!isN(a) || !isN(b)) fail('args', op);
    let c = null;
    if (isQ(a) && isQ(b)) c = cmp(a, b);
    else if (E.ser(a) === E.ser(b)) c = 0;
    else {
      const d = sub(a, b), x = E.xnum(d);
      if (x !== null) { const ref = Math.max(Math.abs(E.xnum(a) ?? 0), Math.abs(E.xnum(b) ?? 0)); c = isS(d) && isQ(d) ? sgn(d) : Math.abs(x) <= 1e-13 * ref ? 0 : Math.sign(x); }
    }
    if (c === null) return { bx: 'rel', op, a, b };
    return { '=': c === 0, '≠': c !== 0, '<': c < 0, '>': c > 0, '≤': c <= 0, '≥': c >= 0 }[op];
  }
  function bxjoin(kind, a, b) {                                                       // and, or
    const stop = kind === 'or';                                                       // or는 참이 하나면 참, and는 거짓이 하나면 거짓
    if (isB(a)) return a === stop ? stop : b; if (isB(b)) return b === stop ? stop : a;
    if (!isBX(a) || !isBX(b)) fail('args', kind);
    const t = []; for (const x of [a, b]) { if (x.bx === kind) t.push(...x.t); else t.push(x); }
    return { bx: kind, t };
  }
  const bxnot = v => isB(v) ? !v : !isBX(v) ? fail('args', 'not') : v.bx === 'rel' ? { ...v, op: FLIP[v.op] } : { bx: v.bx === 'and' ? 'or' : 'and', t: v.t.map(bxnot) };
  /* 속의 값을 바꾼 뒤 다시 정리한다 */
  const bxmap = (v, f) => v.bx === 'rel' ? mkrel(v.op, f(v.a), f(v.b)) : v.t.map(x => bxmap(x, f)).reduce((s, x) => bxjoin(v.bx, s, x));
  /* 값 속의 수·문자식마다 f를 적용한다 */
  const deep = (v, f) => isN(v) ? f(v) : isL(v) || isM(v) ? map(v, x => deep(x, f)) : isBX(v) ? bxmap(v, f) : isW(v) ? deep(v.v, f) : v;

  /* ── 함수 표: 계산된 값을 받는 것 ── */
  const one = f => (a, S) => { const g = v => { if (!isN(v)) fail('args'); return f(v, S); }; return isL(a[0]) ? map(a[0], g) : g(a[0]); };
  const any = f => (a, S) => map(a[0], v => { if (!isN(v)) fail('args'); return f(v, S); });
  const num = v => isX(v) ? fl(v) : v;                                                // 문자가 없는 식은 수로. 문자가 있으면 symarg
  const whole = (v, r) => isQ(r) || E.hasFloat(v) || !Number.isSafeInteger(r) ? r : qi(r);   // 정확한 값에서 나온 정수는 정수로
  const fdiv = (a, b) => { const q = a / b; return a % b !== 0n && (a < 0n) !== (b < 0n) ? q - 1n : q; };      // 내림 나눗셈
  const floorS = v => isQ(v) ? Q(fdiv(v.n, v.d)) : Math.floor(v), ceilS = v => neg(floorS(neg(v)));
  const fact = v => { if (!isInt(v) || sgn(v) < 0) fail(isX(v) ? 'symarg' : 'domain', isX(v) ? [...E.vars(v)] : undefined); const k = intOf(v); if (k > 450) fail('big'); let r = 1n; for (let i = 2n; i <= BigInt(k); i++) r *= i; return isQ(v) ? Q(r) : chk(Number(r)); };
  const nums = (v, name) => { const l = isL(v) ? v.l : isM(v) ? v.m.flat() : fail('args', name); if (!l.every(isN)) fail('args', name); return l; };
  const vec = (v, name) => { const l = isL(v) ? v.l : isM(v) && (v.m.length === 1 || v.m[0].length === 1) ? v.m.flat() : fail('args', name); if (!l.every(isN)) fail('args', name); return l; };
  const like = (v, l) => isL(v) ? L(l) : v.m.length === 1 ? M([l]) : M(l.map(x => [x]));
  const mat = (v, name) => isM(v) ? v : fail('args', name);
  const trig = name => ({ n: [1, 1], f: one((v, S) => E.xtrig(name, v, deg(S))) }), atrig = name => ({ n: [1, 1], f: one((v, S) => E.xatrig(name, v, deg(S))) }), hyp = name => ({ n: [1, 1], f: one(v => E.xhyp(name, v)) });
  const FN = {
    sqrt: { n: [1, 1], f: one(v => sqrt(v)) }, abs: { n: [1, 1], f: any(v => E.xabs(v)) },
    sin: trig('sin'), cos: trig('cos'), tan: trig('tan'), asin: atrig('asin'), acos: atrig('acos'), atan: atrig('atan'),
    sinh: hyp('sinh'), cosh: hyp('cosh'), tanh: hyp('tanh'), asinh: hyp('asinh'), acosh: hyp('acosh'), atanh: hyp('atanh'),
    ln: { n: [1, 1], f: one(v => E.xln(v)) },
    log: { n: [1, 2], f: (a, S) => { const b = a[1] === undefined ? qi(10) : a[1]; if (!isN(b)) fail('args', 'log'); return one(v => E.xlog(v, b))(a, S); } },
    exp: { n: [1, 1], f: one(v => E.xexp(v)) },
    root: { n: [1, 2], f: a => { const k = a[1] === undefined ? qi(2) : a[1]; if (!isN(a[0]) || !isN(k)) fail('args', 'root'); return isInt(k) && isQ(k) && k.n >= 2n && k.n <= 12n ? E.xroot(a[0], Number(k.n)) : pow(a[0], div(ONE, k)); } },
    int: { n: [1, 1], f: any(v => whole(v, floorS(num(v)))) }, floor: { n: [1, 1], f: any(v => whole(v, floorS(num(v)))) }, ceiling: { n: [1, 1], f: any(v => whole(v, ceilS(num(v)))) },
    ipart: { n: [1, 1], f: any(v => { const x = num(v); return whole(v, sgn(x) < 0 ? ceilS(x) : floorS(x)); }) }, fpart: { n: [1, 1], f: any(v => { const x = num(v); return sub(x, sgn(x) < 0 ? ceilS(x) : floorS(x)); }) },
    round: { n: [1, 2], f: a => { const d = a[1] === undefined ? null : intOf(a[1], 'round'); if (d !== null && (d < 0 || d > 12)) fail('domain'); return map(a[0], v => { if (!isN(v)) fail('args'); const x = fl(v); return d === null ? +x.toPrecision(12) : +(Math.round(+(x + 'e' + d)) + 'e-' + d) || 0; }); } },
    sign: { n: [1, 1], f: any(v => qi(sgn(num(v)))) },
    max: { n: [1, 2], f: a => a.length === 1 ? nums(a[0], 'max').reduce((m, x) => cmp(x, m) > 0 ? x : m) : isN(a[0]) && isN(a[1]) ? (cmp(a[0], a[1]) >= 0 ? a[0] : a[1]) : fail('args', 'max') },
    min: { n: [1, 2], f: a => a.length === 1 ? nums(a[0], 'min').reduce((m, x) => cmp(x, m) < 0 ? x : m) : isN(a[0]) && isN(a[1]) ? (cmp(a[0], a[1]) <= 0 ? a[0] : a[1]) : fail('args', 'min') },
    mod: { n: [2, 2], f: ([x, y]) => { if (!isN(x) || !isN(y)) fail('args', 'mod'); x = num(x); y = num(y); return sgn(y) === 0 ? x : sub(x, mul(y, floorS(div(x, y)))); } },
    gcd: { n: [2, 2], f: ([x, y]) => { if (!isQ(x) || !isQ(y) || x.d !== 1n || y.d !== 1n) fail('args', 'gcd'); return Q(E.gcd(x.n, y.n)); } },
    lcm: { n: [2, 2], f: ([x, y]) => { if (!isQ(x) || !isQ(y) || x.d !== 1n || y.d !== 1n) fail('args', 'lcm'); const g = E.gcd(x.n, y.n); return g ? Q((x.n < 0n ? -x.n : x.n) / g * (y.n < 0n ? -y.n : y.n)) : ZERO; } },
    ncr: { n: [2, 2], f: ([n, r]) => { const N = intOf(n, 'nCr'), R = intOf(r, 'nCr'); if (R < 0 || R > N || N > 3000) return R < 0 || R > N ? ZERO : fail('big'); let v = 1n; for (let i = 1n; i <= BigInt(R); i++) v = v * (BigInt(N) - i + 1n) / i; return Q(v); } },
    npr: { n: [2, 2], f: ([n, r]) => { const N = intOf(n, 'nPr'), R = intOf(r, 'nPr'); if (R < 0 || R > N || N > 3000) return R < 0 || R > N ? ZERO : fail('big'); let v = 1n; for (let i = 0n; i < BigInt(R); i++) v *= BigInt(N) - i; return Q(v); } },
    approx: { n: [1, 1], f: a => approx(a[0]) },
    exact: { n: [1, 2], f: a => { const tol = a[1] === undefined ? 1e-13 : fl(a[1]); return deep(a[0], v => exactOf(v, tol)); } },
    expand: { n: [1, 2], f: a => expandOf(a[0], a[1]) }, factor: { n: [1, 2], f: a => factorOf(a[0]) },
    comdenom: { n: [1, 2], f: a => comDenomOf(a[0]) }, propfrac: { n: [1, 2], f: a => propFracOf(a[0], a[1]) },
    getnum: { n: [1, 1], f: a => isN(a[0]) ? E.xnumden(a[0])[0] : fail('args', 'getNum') }, getdenom: { n: [1, 1], f: a => isN(a[0]) ? E.xnumden(a[0])[1] : fail('args', 'getDenom') },
    left: { n: [1, 1], f: a => isBX(a[0]) && a[0].bx === 'rel' ? a[0].a : fail('args', 'left') }, right: { n: [1, 1], f: a => isBX(a[0]) && a[0].bx === 'rel' ? a[0].b : fail('args', 'right') },
    det: { n: [1, 1], f: a => E.det(mat(a[0], 'det')) },
    identity: { n: [1, 1], f: a => { const n = intOf(a[0], 'identity'); if (n < 1 || n > 30) fail('dim'); return E.identity(n); } },
    newmat: { n: [2, 2], f: a => { const r = intOf(a[0], 'newMat'), c = intOf(a[1], 'newMat'); if (r < 1 || c < 1 || r > 30 || c > 30) fail('dim'); return M(Array.from({ length: r }, () => Array(c).fill(ZERO))); } },
    newlist: { n: [1, 1], f: a => { const n = intOf(a[0], 'newList'); if (n < 0 || n > 999) fail('dim'); return L(Array(n).fill(ZERO)); } },
    dim: { n: [1, 1], f: a => isL(a[0]) ? qi(a[0].l.length) : isM(a[0]) ? L(dims(a[0]).map(qi)) : fail('args', 'dim') },
    rowdim: { n: [1, 1], f: a => qi(mat(a[0], 'rowDim').m.length) }, coldim: { n: [1, 1], f: a => qi(mat(a[0], 'colDim').m[0].length) },
    ref: { n: [1, 1], f: a => E.echelon(mat(a[0], 'ref'), false) }, rref: { n: [1, 1], f: a => E.echelon(mat(a[0], 'rref'), true) },
    eigvl: { n: [1, 1], f: a => L(E.eigen(mat(a[0], 'eigVl'), false).vals) },
    eigvc: { n: [1, 1], f: a => { const r = E.eigen(mat(a[0], 'eigVc'), true), vs = r.vecs.map(E.unitSign); return M(vs[0].map((_, i) => vs.map(v => Math.abs(v[i]) < 1e-15 ? 0 : v[i]))); } },
    trace: { n: [1, 1], f: a => { const n = E.square(a[0], 'trace'); let s = ZERO; for (let i = 0; i < n; i++) s = add(s, a[0].m[i][i]); return s; } },
    norm: { n: [1, 1], f: a => sqrt(nums(a[0], 'norm').reduce((s, x) => add(s, mul(x, x)), ZERO)) },
    dotp: { n: [2, 2], f: ([x, y]) => { const p = vec(x, 'dotP'), q = vec(y, 'dotP'); if (p.length !== q.length) fail('dim'); return p.reduce((s, v, i) => add(s, mul(v, q[i])), ZERO); } },
    crossp: { n: [2, 2], f: ([x, y]) => { const p = vec(x, 'crossP'), q = vec(y, 'crossP'); if (p.length !== 3 || q.length !== 3) fail('dim'); return like(x, [sub(mul(p[1], q[2]), mul(p[2], q[1])), sub(mul(p[2], q[0]), mul(p[0], q[2])), sub(mul(p[0], q[1]), mul(p[1], q[0]))]); } },
    augment: { n: [2, 2], f: ([x, y]) => { if (isL(x) && isL(y)) return L([...x.l, ...y.l]); mat(x, 'augment'); mat(y, 'augment'); if (x.m.length !== y.m.length) fail('dim'); return M(x.m.map((r, i) => [...r, ...y.m[i]])); } },
    colaugment: { n: [2, 2], f: ([x, y]) => { mat(x, 'colAugment'); mat(y, 'colAugment'); if (x.m[0].length !== y.m[0].length) fail('dim'); return M([...x.m, ...y.m]); } },
    submat: { n: [1, 5], f: a => { const m = mat(a[0], 'subMat'), [R, C] = dims(m), r1 = a[1] === undefined ? 1 : intOf(a[1]), c1 = a[2] === undefined ? 1 : intOf(a[2]), r2 = a[3] === undefined ? R : intOf(a[3]), c2 = a[4] === undefined ? C : intOf(a[4]); if (r1 < 1 || c1 < 1 || r2 > R || c2 > C || r1 > r2 || c1 > c2) fail('dim'); return M(m.m.slice(r1 - 1, r2).map(r => r.slice(c1 - 1, c2))); } },
    diag: { n: [1, 1], f: a => { if (isM(a[0]) && a[0].m.length === a[0].m[0].length && a[0].m.length > 1) return M([a[0].m.map((r, i) => r[i])]); const l = vec(a[0], 'diag'); return M(l.map((x, i) => l.map((_, j) => i === j ? x : ZERO))); } },
    sum: { n: [1, 3], f: a => { const l = nums(a[0], 'sum'), s = a[1] === undefined ? 1 : intOf(a[1]), e = a[2] === undefined ? l.length : intOf(a[2]); return l.slice(s - 1, e).reduce(add, ZERO); } },
    product: { n: [1, 1], f: a => nums(a[0], 'product').reduce(mul, ONE) },
    mean: { n: [1, 1], f: a => { const l = nums(a[0], 'mean'); if (!l.length) fail('dim'); return div(l.reduce(add, ZERO), qi(l.length)); } },
    simult: { n: [2, 2], f: ([A, b]) => { const n = E.square(A, 'simult'), c = vec(b, 'simult'); if (c.length !== n) fail('dim'); const x = E.solveLin(A.m, c); if (!x) fail('singular'); return M(x.map(v => [v])); } },
    cumulativesum: { n: [1, 1], f: a => { let s = ZERO; return L(nums(a[0], 'cumulativeSum').map(x => s = add(s, x))); } },
  };
  const approx = v => deep(v, E.xapprox);
  /* 소수에 가까운 분수. 연분수를 tol 안에 들 때까지 편다 */
  function exactOf(v, tol) {
    if (isX(v)) return E.hasFloat(v) ? E.mk(E.pmap(v.p, c => exactOf(c, tol)), v.q ? E.pmap(v.q, c => exactOf(c, tol)) : null) : v;
    if (typeof v !== 'number') return v;
    if (!Number.isFinite(v)) fail('domain'); if (Number.isInteger(v) && Math.abs(v) < 9e15) return qi(v);
    let h0 = 0n, h1 = 1n, k0 = 1n, k1 = 0n, y = Math.abs(v);
    for (let i = 0; i < 40; i++) {
      const a = Math.floor(y); if (!Number.isSafeInteger(a)) break;
      [h0, h1] = [h1, BigInt(a) * h1 + h0]; [k0, k1] = [k1, BigInt(a) * k1 + k0];
      if (Math.abs(Number(h1) / Number(k1) - Math.abs(v)) <= tol * Math.max(1e-300, Math.abs(v))) break;
      const f = y - a; if (f < 1e-15) break; y = 1 / f;
    }
    return Q(v < 0 ? -h1 : h1, k1);
  }

  /* ── 모양을 바꾸는 함수: 값은 같고 보여 주는 모양만 다르다 ── */
  function primes(n) {                                                                // 소인수분해 [[p, e]…]. 너무 크면 null
    if (n > 10n ** 15n) return null; let m = Number(n); const out = [];
    for (let p = 2; p * p <= m; p += p === 2 ? 1 : 2) { if (m % p) continue; let e = 0; while (m % p === 0) { m /= p; e++; } out.push([qi(p), e]); }
    if (m > 1) out.push([qi(m), 1]); return out;
  }
  function factorOf(v) {
    if (isL(v) || isM(v)) return map(v, x => plain(factorOf(x)));
    if (isBX(v)) return v; if (!isN(v)) fail('args', 'factor');
    if (isQ(v)) {
      if (!v.n) return v; const a = primes(v.n < 0n ? -v.n : v.n), b = primes(v.d); if (!a || !b || (a.length + b.length <= 1 && (a[0] || b[0] || [0, 1])[1] === 1)) return v;
      return { w: 'prod', c: v.n < 0n ? qi(-1) : ONE, fs: [...a, ...b.map(([p, e]) => [p, -e])], v };
    }
    if (!isX(v)) return v;
    const r = E.xfactor(v); if (!r) return v;
    if (r.f.length === 0 || (r.f.length === 1 && r.f[0][1] === 1 && isQ(r.c) && r.c.n === 1n && r.c.d === 1n)) return v;
    return { w: 'prod', c: r.c, fs: r.f, v };
  }
  const mainVar = (v, hint) => { const s = letters(v); if (hint && isX(hint)) { const h = [...E.vars(hint)]; if (h.length === 1 && s.has(h[0])) return h[0]; } return [...s].sort().reverse()[0]; };   // 알파벳 뒤쪽 문자를 주된 문자로
  function expandOf(v, hint) {
    if (isL(v) || isM(v)) return map(v, x => plain(expandOf(x, hint)));
    if (isBX(v)) return bxmap(v, x => plain(expandOf(x, hint))); if (!isN(v)) fail('args', 'expand');
    if (!isX(v) || !v.q) return v;
    const name = mainVar(v, hint), r = name && E.xdivrem(v, name);                    // 분수식은 몫과 나머지로 가른다
    if (!r || (isS(r[0]) && E.isZero(r[0]))) return v;
    return { w: 'sum', parts: [r[0], r[1]].filter(x => !(isS(x) && E.isZero(x))), v };
  }
  function comDenomOf(v) {
    if (isL(v) || isM(v)) return map(v, x => plain(comDenomOf(x)));
    if (isBX(v)) return bxmap(v, x => plain(comDenomOf(x))); if (!isN(v)) fail('args', 'comDenom');
    if (!isX(v)) return v;
    const [n, d] = E.xnumden(v); if (isQ(d) && d.n === 1n && d.d === 1n) return v;
    return { w: 'frac', num: n, den: d, v };
  }
  function propFracOf(v, hint) {
    if (isL(v) || isM(v)) return map(v, x => plain(propFracOf(x, hint)));
    if (!isN(v)) fail('args', 'propFrac');
    if (isQ(v)) { if (v.d === 1n || (v.n < v.d && -v.n < v.d)) return v; const q = v.n / v.d; return { w: 'sum', parts: [Q(q), Q(v.n - q * v.d, v.d)], v }; }   // 대분수
    return expandOf(v, hint);
  }

  /* ── 식 그대로 받는 함수 ── */
  const unknown = (n, name) => n.k === 'var' ? n.name : fail('args', name);
  const child = loc => Object.create(loc || null);
  const scalar = (n, S, loc, name) => { const v = plain(ev(n, S, loc)); if (!isN(v)) fail('args', name); return v; };
  const numIn = (S, f) => { S.num = (S.num || 0) + 1; try { return f(); } finally { S.num--; } };       // 이 안에서는 π 같은 상수도 소수로 계산해 빠르다
  const fn1 = (node, name, S, loc) => { const l = child(loc); return x => { l[name] = x; return numIn(S, () => { const v = plain(ev(node, S, l)); if (!isN(v)) fail('args'); return fl(v); }); }; };
  const zeroOf = node => node.k === 'rel' && node.op === '=' ? (S, l) => { const a = plain(ev(node.a, S, l)), b = plain(ev(node.b, S, l)); if (!isN(a) || !isN(b)) fail('args'); return sub(a, b); } : node.k === 'rel' ? fail('ineq') : (S, l) => { const v = plain(ev(node, S, l)); if (!isN(v)) fail('args'); return v; };
  const shadow = (name, S, loc) => { S.bound?.add(name); if (S.vars.has(name) && !(loc && name in loc)) S.notes?.push({ k: 'shadow', name }); };
  const note = (S, k) => { if (S.notes && !S.notes.some(n => n.k === k)) S.notes.push({ k }); };
  const NOTYET = { csolve: 'solve', czeros: 'zeros', desolve: '', limit: '', taylor: '', tcollect: '', texpand: '', arclen: '∫(√(1+(d(식,x))^2),x,a,b)', fmin: 'nfMin 또는 solve(d(식,x)=0,x)', fmax: 'nfMax 또는 solve(d(식,x)=0,x)', series: '', dominantterm: '', cfactor: 'factor', polyquotient: 'propFrac', polyremainder: 'propFrac' };
  const bareN = n => n.k === 'par' ? bareN(n.a) : n;
  const andList = n => { n = bareN(n); return n.k === 'logic' && n.op === 'and' ? [...andList(n.a), ...andList(n.b)] : [n]; };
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

  /* ── 방정식 풀기 ── */
  /* 풀 문자의 목록: x, x=어림값, {x, y} */
  function specs(nodes, S, loc, label) {
    const out = [];
    for (const n0 of nodes.flatMap(x => bareN(x).k === 'list' ? bareN(x).l : [x])) {
      const n = bareN(n0);
      if (n.k === 'var') out.push({ name: n.name, guess: null });
      else if (n.k === 'rel' && n.op === '=' && bareN(n.a).k === 'var') out.push({ name: bareN(n.a).name, guess: fl(scalar(n.b, S, loc, label)) });
      else fail('args', label);
    }
    if (!out.length || new Set(out.map(o => o.name)).size !== out.length) fail('args', label);
    return out;
  }
  /* 방정식을 좌변−우변으로. 식 하나가 여러 방정식일 수 있다(and, 리스트, 저장해 둔 방정식) */
  function diffs(n, S, l, label) {
    n = bareN(n);
    if (n.k === 'list') return n.l.flatMap(x => diffs(x, S, l, label));
    if (n.k === 'logic' && n.op === 'and') return [...diffs(n.a, S, l, label), ...diffs(n.b, S, l, label)];
    if (n.k === 'rel') { if (n.op !== '=') fail('ineq'); const a = plain(ev(n.a, S, l)), b = plain(ev(n.b, S, l)); if (!isN(a) || !isN(b)) fail('args', label); return [sub(a, b)]; }
    const from = w => isBX(w) && w.bx === 'rel' ? (w.op === '=' ? [sub(w.a, w.b)] : fail('ineq')) : isBX(w) && w.bx === 'and' ? w.t.flatMap(from) : isL(w) ? w.l.flatMap(from) : isB(w) ? [w ? ZERO : ONE] : isN(w) ? [w] : fail('args', label);
    return from(plain(ev(n, S, l)));
  }
  /* | 뒤에 붙인 조건에서 문자의 범위를 읽는다 */
  function bounds(name, S, loc) {
    let lo = null, hi = null;
    for (const c0 of (loc && loc['|c']) || []) {
      const c = bareN(c0); if (c.k !== 'rel' || c.op === '=' || c.op === '≠') continue;
      const a = bareN(c.a), b = bareN(c.b), left = a.k === 'var' && a.name === name, right = b.k === 'var' && b.name === name; if (left === right) continue;
      let v = null; try { const w = plain(ev(left ? c.b : c.a, S, loc)); v = isN(w) ? E.xnum(w) : null; } catch (e) { if (!(e instanceof E.CalcError)) throw e; }
      if (v === null) continue;
      if (left ? (c.op === '<' || c.op === '≤') : (c.op === '>' || c.op === '≥')) hi = hi === null ? v : Math.min(hi, v); else lo = lo === null ? v : Math.max(lo, v);
    }
    return [lo, hi];
  }
  const holds = (name, r, S, loc) => ((loc && loc['|c']) || []).every(c => { const l = child(loc); l[name] = r; try { return ev(c, S, l) !== false; } catch (e) { if (!(e instanceof E.CalcError)) throw e; return false; } });
  /* 문자가 남은 근이 | 뒤의 조건에 어긋나는가: 부호가 정해질 때만 안다. x>0 and a>0 이면 −√(a)는 답이 아니다 */
  function against(name, r, S, loc) {
    const cons = (loc && loc['|c']) || []; if (!cons.length) return false;
    const s = signOf(r, signs(cons, S, loc)); if (!s) return false;
    const [lo, hi] = bounds(name, S, loc);
    return (s < 0 && lo !== null && lo >= 0) || (s > 0 && hi !== null && hi <= 0);
  }
  const unabs = v => isX(v) ? E.xmap(v, K => K.kind === 'f' && K.name === 'abs' ? K.args[0] : E.kx(K)) : v;
  function quad(a, b, c) {                                                            // a·x²+b·x+c = 0 의 실근
    let D = sub(mul(b, b), mul(qi(4), mul(a, c)));
    if (typeof D === 'number' && Math.abs(D) <= 1e-12 * Math.abs(fl(mul(b, b)))) D = ZERO;
    const d = E.xnum(D); if (d !== null && d < 0) return [];
    const a2 = mul(qi(2), a); if (isS(D) && E.isZero(D)) return [neg(div(b, a2))];
    const s = unabs(sqrt(D)); return [div(sub(s, b), a2), div(neg(add(s, b)), a2)];       // ±가 붙으므로 |u|는 u로 써도 같은 두 근이다
  }
  /* 한 문자에 대한 근. { roots: [값…], all: 어떤 값이든 답, more: 더 있을 수 있음 } */
  function roots1(F, name, S, loc) {
    if (isS(F)) return E.isZero(F) ? { roots: [], all: true } : { roots: [] };
    if (!E.vars(F).has(name)) fail('nosolve');
    const [N, D] = E.xnumden(F), at = (G, r) => E.xsubst(G, new Map([[name, r]]));
    const c = isX(N) ? E.xcoefs(N, name) : [N], fixed = k => isS(k) || E.xnum(k) !== null;
    let roots = [], more = false;
    const byFactor = G => {                                                           // 인수마다: 일차와 이차는 식으로, 그보다 높으면 수로
      const f = E.xfactor(G), list = f ? f.f.map(x => x[0]) : [G];
      for (const g of list) {
        if (!isX(g) || !E.vars(g).has(name)) continue;
        const k = E.xcoefs(g, name);
        if (!k) {                                                                     // 근호 하나로 된 인수는 속이 0이 되는 곳이 근이다
          const t = E.single(g), K = t && t.m.length === 1 && t.m[0][1] > 0 && E.KERN[t.m[0][0]];
          if (!K || K.kind !== 'r') fail('nosolve');
          const r = roots1(K.args[0], name, S, loc); if (r.all) fail('nosolve'); roots.push(...r.roots); continue;
        }
        const n = k.length - 1;
        if (n === 1) roots.push(neg(div(k[0], k[1]))); else if (n === 2) roots.push(...quad(k[2], k[1], k[0]));
        else if (n <= 12 && k.slice(1, n).every(x => isS(x) && E.isZero(x))) {          // a·xⁿ+b = 0 은 거듭제곱근으로
          const v = neg(div(k[0], k[n])), known = isS(v) || E.xnum(v) !== null, s = known ? Math.sign(isS(v) ? sgn(v) : E.xnum(v)) : 1;
          if (n % 2) roots.push(E.xroot(v, n)); else if (s > 0) { const r = unabs(E.xroot(v, n)); roots.push(neg(r), r); } else if (s === 0) roots.push(ZERO);
        }
        else if (k.every(fixed)) { if (k.length > 31) fail('big'); roots.push(...E.polyReal(k.map(fl).reverse())); } else fail('nosolve');
      }
    };
    if (c && c.length < 2) return { roots: [] };
    if (c && c.length === 2) roots = [neg(div(c[0], c[1]))];
    else if (c && c.length === 3) roots = quad(c[2], c[1], c[0]);
    else if (c && c.every(fixed) && !c.every(isQ)) { if (c.length > 31) fail('big'); roots = E.polyReal(c.map(fl).reverse()); }
    else if (c) byFactor(N);
    else {                                                                            // 다항식이 아니면 수로 훑어 찾는다
      const others = [...E.vars(F)].filter(n => n !== name);
      const isolate = () => {                                                         // A·√(u)+B = 0 꼴: A²·u = B² 를 푼다
        const ids = new Set(); for (const t of N.p.values()) for (const [k] of t.m) { const K = E.KERN[k]; if (K.kind !== 'v' && E.kvars(K).has(name)) ids.add(k); }
        const K = ids.size === 1 ? E.KERN[[...ids][0]] : null; if (!K || K.kind !== 'r' || K.n !== 2) fail('nosolve');
        const put = val => E.xmap(N, J => J === K ? val : E.kx(J)), B = put(ZERO), A = sub(put(ONE), B);
        if (E.ser(sub(put(qi(2)), B)) !== E.ser(mul(qi(2), A))) fail('nosolve');
        const r = roots1(sub(mul(mul(A, A), K.args[0]), mul(B, B)), name, S, loc); if (r.all) fail('nosolve'); roots.push(...r.roots);
      };
      let done = false;                                                               // 먼저 식으로: 인수마다 풀거나 근호를 한쪽으로 몰아 풀고, 넣어 보아 값이 없거나 0이 아닌 것은 버린다
      try {
        try { byFactor(N); } catch (e) { if (!(e instanceof E.CalcError) || e.code !== 'nosolve') throw e; roots = []; isolate(); }
        roots = roots.filter(r => { try { const v = at(F, r), x = isN(v) ? E.xnum(v) : NaN; return x === null || Math.abs(x) <= 1e-9; } catch (e) { if (!(e instanceof E.CalcError)) throw e; return false; } });
        done = others.length > 0 || roots.every(r => typeof r !== 'number' && !(isX(r) && E.hasFloat(r)));   // 문자가 없을 때는 모든 근이 정확한 값일 때만 쓴다
      } catch (e) { if (!(e instanceof E.CalcError)) throw e; if (others.length) fail('symarg', others); }
      if (!done) {
        roots = []; if (others.length) fail('symarg', others);
      const env = new Map(), [lo, hi] = bounds(name, S, loc);
      let found = E.findRoots(v => { env.set(name, v); return E.xevalf(F, env); }, lo, hi);
      if (found.length > 12) found = found.sort((p, q) => Math.abs(p) - Math.abs(q)).slice(0, 12);
      more = !(lo != null && hi != null && Number.isFinite(lo) && Number.isFinite(hi));   // 범위를 다 훑었으면 더 없다
      roots = found.map(r => {                                                        // 분수나 π의 분수배로 딱 떨어지면 정확한 값으로
        for (const cand of [nearQ(r), (g => g && mul(g, E.PI))(nearQ(r / Math.PI))]) { if (!cand) continue; try { const v = at(F, cand); if (isQ(v) && !v.n) return cand; } catch (e) { if (!(e instanceof E.CalcError)) throw e; } }
        return r;
      });
      }
    }
    const out = [];
    for (const r of roots) {
      const x = E.xnum(r);
      if (isX(D)) { let d = null; try { d = at(D, r); } catch (e) { if (!(e instanceof E.CalcError)) throw e; continue; } const dv = isN(d) ? E.xnum(d) : null; if (dv !== null && Math.abs(dv) <= 1e-10) continue; }   // 분모가 0이 되는 값은 답이 아니다
      if (x !== null ? !holds(name, r, S, loc) : against(name, r, S, loc)) continue;
      if (out.some(o => E.ser(o) === E.ser(r) || (x !== null && E.xnum(o) !== null && Math.abs(E.xnum(o) - x) <= 1e-10 * Math.max(1, Math.abs(x))))) continue;
      out.push(r);
    }
    if (out.every(r => E.xnum(r) !== null)) out.sort((p, q) => E.xnum(p) - E.xnum(q));
    else {                                                                            // 문자가 남은 근은 문자에 양수를 넣어 본 값의 차례로 (−√(a), √(a))
      const names = new Set(); for (const r of out) for (const n of E.vars(r)) names.add(n);
      const env = new Map([...names].sort().map((n, i) => [n, 1.3 + 0.37 * i])), val = r => { try { const y = E.xevalf(r, env); return Number.isFinite(y) ? y : NaN; } catch (e) { if (!(e instanceof E.CalcError)) throw e; return NaN; } };
      const ys = out.map(val); if (ys.every(y => !Number.isNaN(y))) { const order = out.map((r, i) => i).sort((i, j) => ys[i] - ys[j]); const sorted = order.map(i => out[i]); out.length = 0; out.push(...sorted); }
    }
    return { roots: out, more };
  }
  /* 연립방정식. 해(이름 → 값)의 목록 */
  function system(Fs, sp, S, loc) {
    const names = sp.map(o => o.name), zero = new Map(names.map(k => [k, ZERO])), A = [], b = [];
    let linear = true;
    for (const F of Fs) {
      const row = [];
      for (const k of names) { const c = isX(F) ? E.xcoefs(F, k) : [F]; if (!c || c.length > 2) { linear = false; break; } const c1 = c[1] || ZERO; if (isX(c1) && names.some(m => E.vars(c1).has(m))) { linear = false; break; } row.push(c1); }
      if (!linear) break;
      A.push(row); b.push(neg(isX(F) ? E.xsubst(F, zero) : F));
    }
    if (linear) { const x = E.solveLin(A, b); if (!x) fail('nounique'); return [new Map(names.map((k, i) => [k, x[i]]))]; }
    return elim(Fs, names, sp, S, loc);
  }
  function elim(Fs, names, sp, S, loc) {
    if (names.length === 1) {
      const r = roots1(Fs[0], names[0], S, loc); if (r.all) fail('nounique'); if (r.more) note(S, 'more');
      return r.roots.map(v => new Map([[names[0], v]]));
    }
    for (let i = 0; i < Fs.length; i++) for (const k of names) {                      // 어떤 식이 어떤 문자의 일차식이면 그 문자를 없앤다
      if (!isX(Fs[i])) continue;
      const N = E.xnumden(Fs[i])[0], c = isX(N) ? E.xcoefs(N, k) : null; if (!c || c.length !== 2) continue;
      if (isX(c[1]) && names.some(m => E.vars(c[1]).has(m))) continue;
      const val = neg(div(c[0], c[1])), bind = new Map([[k, val]]);
      const subs = elim(Fs.filter((_, j) => j !== i).map(F => isX(F) ? E.xsubst(F, bind) : F), names.filter(m => m !== k), sp, S, loc);
      return subs.map(m => { const full = new Map(m); full.set(k, isX(val) ? E.xsubst(val, m) : val); return full; });
    }
    return newton(Fs, names, sp, S);
  }
  function newton(Fs, names, sp, S) {                                                 // 수치 해 하나
    const others = new Set(Fs.flatMap(F => [...letters(F)])); names.forEach(k => others.delete(k)); if (others.size) fail('symarg', [...others]);
    const n = names.length, env = new Map(), f = x => { names.forEach((k, i) => env.set(k, x[i])); try { return Fs.map(F => E.xevalf(F, env)); } catch (e) { if (!(e instanceof E.CalcError)) throw e; return [NaN]; } };
    const size = y => y.some(v => !Number.isFinite(v)) ? Infinity : Math.hypot(...y), g0 = names.map(k => sp.find(o => o.name === k)?.guess);
    const starts = [g0.map(g => g ?? 0), g0.map(g => g ?? 1), g0.map(g => g ?? -1), g0.map((g, i) => g ?? .5 + i), g0.map((g, i) => g ?? 10 * (i + 1)), g0.map((g, i) => g ?? -3 - i)];
    for (const s of starts) {
      let x = s.slice(), y = f(x), e = size(y); const ref = Math.max(e, 1e-300); if (!Number.isFinite(e)) continue;
      for (let it = 0; it < 120; it++) {
        if (e === 0) break;
        const J = y.map(() => Array(n).fill(0));
        for (let j = 0; j < n; j++) { const h = 1e-6 * Math.max(1, Math.abs(x[j])), p = x.slice(), q = x.slice(); p[j] += h; q[j] -= h; const fp = f(p), fq = f(q); for (let i = 0; i < n; i++) J[i][j] = (fp[i] - fq[i]) / (2 * h); }
        if (J.some(r => r.some(v => !Number.isFinite(v)))) break;
        let dx; try { dx = E.solveLin(J, y.map(v => -v)); } catch (err) { if (!(err instanceof E.CalcError)) throw err; dx = null; } if (!dx) break;
        let t = 1, nx, ny, ne; for (;;) { nx = x.map((v, i) => v + t * dx[i]); ny = f(nx); ne = size(ny); if (ne < e || t < 1e-4) break; t /= 2; }
        if (!(ne < e)) break;
        const moved = Math.max(...dx.map((d, i) => Math.abs(t * d) / Math.max(1, Math.abs(nx[i])))); x = nx; y = ny; e = ne;
        if (moved <= 1e-13) break;
      }
      if (e <= 1e-9 * Math.max(ref, 1)) { note(S, 'more'); return [new Map(names.map((k, i) => [k, Math.abs(x[i]) < 1e-14 ? 0 : +x[i].toPrecision(13)]))]; }
    }
    fail('nosolve');
  }
  /* 분모가 있고 분자가 여러 항인 근은 기기처럼 분수 하나로 보여 준다: p−a·p/l 은 −p·(a−l)/l. 값은 그대로이고 보여 주는 모양만 다르다 */
  function oneFrac(v) {
    if (!isX(v) || E.hasFloat(v) || !E.vars(v).size) return null;
    const [n, d] = E.xnumden(v); if (isQ(d) && d.n === 1n && d.d === 1n) return null;
    if (!isX(n) || n.q || n.p.size < 2) return null;
    const w = factorOf(v); return isW(w) ? w : null;
  }
  const RAW = {
    solve(a, S, loc) {
      if (a.length < 2) fail('args', 'solve');
      const sp = specs(a.slice(1), S, loc, 'solve'), l = child(loc), eq = (k, v) => { const o = { bx: 'rel', op: '=', a: E.sym(k), b: v }, w = oneFrac(v); if (w) o.show = w; return o; };
      sp.forEach(o => { shadow(o.name, S, loc); l[o.name] = E.sym(o.name); });
      const Fs = diffs(a[0], S, l, 'solve');
      if (sp.length === 1 && Fs.length === 1) {
        const r = roots1(Fs[0], sp[0].name, S, l); if (r.more) note(S, 'more');
        return r.all ? true : r.roots.length ? r.roots.map(v => eq(sp[0].name, v)).reduce((s, x) => bxjoin('or', s, x)) : false;
      }
      if (Fs.length !== sp.length) fail('count');
      const sols = system(Fs, sp, S, l);
      return sols.length ? sols.map(m => sp.map(o => eq(o.name, m.get(o.name))).reduce((s, x) => bxjoin('and', s, x))).reduce((s, x) => bxjoin('or', s, x)) : false;
    },
    zeros(a, S, loc) {
      if (a.length !== 2) fail('args', 'zeros');
      const sp = specs([a[1]], S, loc, 'zeros'); if (sp.length !== 1) fail('args', 'zeros');
      const l = child(loc); shadow(sp[0].name, S, loc); l[sp[0].name] = E.sym(sp[0].name);
      const Fs = diffs(a[0], S, l, 'zeros'); if (Fs.length !== 1) fail('args', 'zeros');
      const r = roots1(Fs[0], sp[0].name, S, l); if (r.more) note(S, 'more'); if (r.all) fail('nounique');
      return L(r.roots);
    },
    nsolve(a, S, loc) {
      if (a.length < 2 || a.length > 4) fail('args', 'nSolve');
      const spec = bareN(a[1]), name = spec.k === 'rel' && spec.op === '=' ? unknown(bareN(spec.a), 'nSolve') : unknown(spec, 'nSolve');
      const guess = spec.k === 'rel' ? fl(scalar(spec.b, S, loc, 'nSolve')) : null, lo = a[2] ? fl(scalar(a[2], S, loc, 'nSolve')) : null, hi = a[3] ? fl(scalar(a[3], S, loc, 'nSolve')) : null;
      shadow(name, S, loc);
      const z = zeroOf(bareN(a[0])), l = child(loc), x = E.findRoot(v => { l[name] = v; return numIn(S, () => fl(z(S, l))); }, guess, lo, hi);
      return x === null ? { s: 'No solution found' } : x;
    },
    linsolve(a, S, loc) {
      if (a.length < 2) fail('args', 'linSolve');
      const names = a.slice(1).flatMap(x => bareN(x).k === 'list' ? bareN(x).l : [x]).map(x => unknown(bareN(x), 'linSolve'));
      if (new Set(names).size !== names.length) fail('args', 'linSolve');
      const l = child(loc); names.forEach(n => { shadow(n, S, loc); l[n] = E.sym(n); });
      const Fs = diffs(a[0], S, l, 'linSolve'); if (!Fs.length || Fs.length !== names.length) fail('args', 'linSolve');
      const zero = new Map(names.map(k => [k, ZERO])), A = [], b = [];
      for (const F of Fs) {
        const row = names.map(k => { const c = isX(F) ? E.xcoefs(F, k) : [F]; if (!c || c.length > 2) fail('nonlinear'); const c1 = c[1] || ZERO; if (isX(c1) && names.some(m => E.vars(c1).has(m))) fail('nonlinear'); return c1; });
        A.push(row); b.push(neg(isX(F) ? E.xsubst(F, zero) : F));
      }
      const x = E.solveLin(A, b); return x ? L(x) : { s: 'No solution found' };
    },
    polyroots(a, S, loc) {
      let F, name = '\u0001t';
      if (a.length === 1) { const v = plain(ev(a[0], S, loc)); if (!isL(v) || !v.l.every(isN) || v.l.length < 2) fail('args', 'polyRoots'); F = E.xpoly(v.l.slice().reverse(), E.sym(name)); }
      else if (a.length === 2) { name = unknown(bareN(a[1]), 'polyRoots'); shadow(name, S, loc); const l = child(loc); l[name] = E.sym(name); const d = diffs(a[0], S, l, 'polyRoots'); if (d.length !== 1) fail('args', 'polyRoots'); F = d[0]; }
      else fail('args', 'polyRoots');
      const c = isX(F) ? E.xcoefs(F, name) : [F]; if (!c) fail('notpoly'); if (c.length < 2) fail('args', 'polyRoots'); if (c.length > 31) fail('big');
      const bad = [...letters(L(c))]; if (bad.length) fail('symarg', bad);
      return L(roots1(F, name, S, null).roots);
    },
    '∫'(a, S, loc) {
      if (a.length < 2 || a.length > 4) fail('args', '∫');
      const name = unknown(bareN(a[1]), '∫'), l = child(loc); shadow(name, S, loc); l[name] = E.sym(name);
      const f = plain(ev(a[0], S, l)); if (!isN(f)) fail('args', '∫');
      const F = E.xint(f, name);
      if (a.length < 4) { if (F === null) fail('noint'); return a[2] ? add(F, scalar(a[2], S, loc, '∫')) : F; }
      const lo = scalar(a[2], S, loc, '∫'), hi = scalar(a[3], S, loc, '∫'), nlo = E.xnum(lo), nhi = E.xnum(hi);
      if (F !== null) {
        if (nlo !== null && nhi !== null) {                                           // 구간 안에서 분모가 0이 되면 이 값은 믿을 수 없다
          const env = new Map();
          for (const g of [...E.poles(f, name), ...E.poles(F, name)]) {
            if ([...E.vars(g)].some(n => n !== name)) continue;
            let prev = NaN; for (let i = 0; i <= 400; i++) { env.set(name, nlo + (nhi - nlo) * i / 400); const y = E.xevalf(g, env); if (y === 0 || (i && y * prev < 0)) fail('diverge'); prev = y; }
          }
        }
        const at = r => isX(F) ? E.xsubst(F, new Map([[name, r]])) : F;
        try { const v = sub(at(hi), at(lo)); return isX(v) ? E.xlntidy(v) : v; } catch (e) { if (!(e instanceof E.CalcError) || !['div0', 'domain', 'nonreal'].includes(e.code)) throw e; fail('diverge'); }
      }
      if (nlo === null || nhi === null) fail('noint');
      const v = E.integrate(fn1(a[0], name, S, loc), nlo, nhi); return Math.abs(v) < 1e-300 ? 0 : +v.toPrecision(13);
    },
    nint(a, S, loc) {
      if (a.length !== 4) fail('args', 'nInt');
      const name = unknown(bareN(a[1]), 'nInt'), lo = fl(scalar(a[2], S, loc, 'nInt')), hi = fl(scalar(a[3], S, loc, 'nInt')); shadow(name, S, loc);
      const v = E.integrate(fn1(a[0], name, S, loc), lo, hi); return Math.abs(v) < 1e-300 ? 0 : +v.toPrecision(13);
    },
    derivative(a, S, loc) {
      if (a.length < 2 || a.length > 3) fail('args', 'd');
      const name = unknown(bareN(a[1]), 'd'), order = a[2] ? intOf(scalar(a[2], S, loc, 'd'), 'd') : 1, l = child(loc); if (order < 0 || order > 12) fail('domain');
      shadow(name, S, loc); l[name] = E.sym(name);
      return deep(plain(ev(a[0], S, l)), v => { for (let i = 0; i < order; i++) v = E.xdiff(v, name); return v; });
    },
    nderivative(a, S, loc) {
      if (a.length < 2 || a.length > 3) fail('args', 'nDerivative');
      const spec = bareN(a[1]), name = spec.k === 'rel' && spec.op === '=' ? unknown(bareN(spec.a), 'nDerivative') : unknown(spec, 'nDerivative');
      const x0 = fl(spec.k === 'rel' ? scalar(spec.b, S, loc, 'nDerivative') : lookup(name, S, loc)), order = a[2] ? intOf(scalar(a[2], S, loc), 'nDerivative') : 1;
      if (order !== 1 && order !== 2) fail('domain');
      const f = fn1(a[0], name, S, loc), h = (order === 1 ? 1e-3 : 1e-2) * Math.max(1, Math.abs(x0));
      const D = order === 1 ? k => (f(x0 + k) - f(x0 - k)) / (2 * k) : k => (f(x0 + k) - 2 * f(x0) + f(x0 - k)) / (k * k);
      const v = chk((4 * D(h / 2) - D(h)) / 3); return Math.abs(v) < 1e-9 * Math.max(Math.abs(D(h)), 1e-300) || Math.abs(v) < 1e-12 ? 0 : +v.toPrecision(order === 1 ? 10 : 8);
    },
    'Σ'(a, S, loc) {
      if (a.length !== 4) fail('args', 'Σ');
      const name = unknown(bareN(a[1]), 'Σ'), ends = [a[2], a[3]].map(x => { const v = plain(ev(x, S, loc)); if (isX(v) && E.xnum(v) === null) fail('symarg', [...E.vars(v)]); return intOf(isN(v) ? v : scalar(x, S, loc), 'Σ'); }), lo = ends[0], hi = ends[1]; if (hi - lo > 1e6) fail('big'); shadow(name, S, loc);
      const l = child(loc); let s = ZERO; for (let i = lo; i <= hi; i++) { l[name] = qi(i); s = arith('+', s, plain(ev(a[0], S, l))); } return s;
    },
    seq(a, S, loc) {
      if (a.length < 4 || a.length > 5) fail('args', 'seq');
      const name = unknown(bareN(a[1]), 'seq'), lo = scalar(a[2], S, loc, 'seq'), hi = scalar(a[3], S, loc, 'seq'), st = a[4] ? scalar(a[4], S, loc, 'seq') : ONE; shadow(name, S, loc);
      if (sgn(st) === 0) fail('domain'); const n = Math.floor(fl(div(sub(hi, lo), st)) + 1e-9); if (n > 5000) fail('big');
      const l = child(loc), out = []; for (let i = 0; i <= n; i++) { l[name] = add(lo, mul(st, qi(i))); out.push(plain(ev(a[0], S, l))); } return L(out);
    },
    nfmin: (a, S, loc) => extremum(a, S, loc, 1, 'nfMin'), nfmax: (a, S, loc) => extremum(a, S, loc, -1, 'nfMax'),
    when(a, S, loc) { if (a.length < 2 || a.length > 4) fail('args', 'when'); const c = ev(a[0], S, loc); if (!isB(c)) fail(isBX(c) ? 'symarg' : 'args', isBX(c) ? [...letters(c)] : 'when'); const pick = c ? a[1] : a[2]; return pick ? ev(pick, S, loc) : fail('args', 'when'); },
  };
  function extremum(a, S, loc, sign, label) {
    if (a.length !== 2 && a.length !== 4) fail('args', label);
    const name = unknown(bareN(a[1]), label), lo = a[2] ? fl(scalar(a[2], S, loc, label)) : -1000, hi = a[3] ? fl(scalar(a[3], S, loc, label)) : 1000; shadow(name, S, loc);
    if (!(lo < hi)) fail('domain'); return E.minimize(fn1(a[0], name, S, loc), lo, hi, sign);
  }

  /* ── 계산 ── */
  const RESERVED = new Set(['ans', 'and', 'or', 'not', 'define', 'delvar', 'clearaz', 'true', 'false', 'derivative', ...Object.keys(FN), ...Object.keys(RAW), ...Object.keys(NOTYET)]);
  /* 저장해 둔 식 속의 문자에 지금 값이 있으면 넣는다 */
  function settle(v, S, loc, guard = 0) {
    if (isX(v)) {
      let binds = null;
      for (const n of E.vars(v)) {
        let w; if (loc && n in loc) w = loc[n]; else { w = S.vars.get(n); if (w === undefined || isF(w)) continue; }
        if (!isN(w) || (isX(w) && E.ser(w) === E.ser(E.sym(n)))) continue;
        (binds || (binds = new Map())).set(n, S.num && isX(w) ? (E.xnum(w) ?? w) : w);
      }
      if (!binds) return v; if (guard > 24) fail('circular');
      return settle(E.xsubst(v, binds), S, loc, guard + 1);
    }
    if (isL(v) || isM(v)) return map(v, x => settle(x, S, loc, guard));
    if (isBX(v)) return bxmap(v, x => settle(x, S, loc, guard));
    return v;
  }
  const orList = n => { n = bareN(n); return n.k === 'logic' && n.op === 'or' ? [...orList(n.a), ...orList(n.b)] : [n]; };
  /* | 뒤의 부등식에서 부호가 정해지는 문자: 이름 → 1(양수) 또는 −1(음수) */
  function signs(cons, S, loc) {
    const out = new Map();
    for (const c0 of cons) {
      const c = bareN(c0); if (c.k !== 'rel' || c.op === '≠' || c.op === '=') continue;
      const a = bareN(c.a), b = bareN(c.b), left = a.k === 'var', right = b.k === 'var'; if (left === right) continue;
      let v = null; try { const w = plain(ev(left ? c.b : c.a, S, loc)); v = isN(w) ? E.xnum(w) : null; } catch (e) { if (!(e instanceof E.CalcError)) throw e; }
      if (v === null) continue;
      const above = left ? c.op === '>' || c.op === '≥' : c.op === '<' || c.op === '≤', strict = c.op === '>' || c.op === '<';
      if (above && (v > 0 || (v === 0 && strict))) out.set(left ? a.name : b.name, 1); else if (!above && (v < 0 || (v === 0 && strict))) out.set(left ? a.name : b.name, -1);
    }
    return out;
  }
  function signOf(v, sg) {                                                              // 1, −1, 모르면 0
    if (isS(v)) return Math.sign(sgn(v));
    const t = isX(v) && E.single(v); if (!t) return 0;
    let s = Math.sign(sgn(t.c));
    for (const [k, e] of t.m) { const K = E.KERN[k]; if (e % 2 === 0) continue; const x = K.kind === 'v' ? sg.get(K.name) || 0 : K.kind === 'c' || (K.kind === 'r' && K.n % 2 === 0) || (K.kind === 'f' && (K.name === 'abs' || K.name === 'exp')) ? 1 : 0; if (!x) return 0; s *= x; }
    return s;
  }
  const assume = (v, sg) => deep(v, x => !isX(x) ? x : E.xmap(x, K => {
    if (K.kind === 'v' || K.kind === 'c') return E.kx(K);
    const a = K.args.map(w => assume(w, sg));
    if (K.kind === 'f' && K.name === 'abs') { const s = signOf(a[0], sg); return s > 0 ? a[0] : s < 0 ? neg(a[0]) : E.xabs(a[0]); }
    return K.kind === 'r' ? E.xroot(a[0], K.n) : E.xcall(K.name, a);
  }));
  function lookup(name, S, loc) {
    if (loc && name in loc) return loc[name];
    if (name === 'ans') return S.ans === undefined ? fail('noans') : settle(S.ans, S, loc);
    if (name === 'true') return true; if (name === 'false') return false;
    const v = S.vars.get(name);
    if (v === undefined) { if (FN[name] || RAW[name] || name in NOTYET) fail('needparen', name); if (S.num) fail('symarg', [name]); return E.sym(name); }
    if (isF(v)) fail('needparen', name);
    const w = settle(v, S, loc); S.hit = true;
    if (S.num && isX(w)) { const x = E.xnum(w); if (x !== null) return x; }
    return w;
  }
  const numeric = (v, f) => { v = plain(v); if (isT(v) || isB(v) || isF(v) || v === DONE) fail('args'); return isBX(v) ? bxmap(v, f) : map(v, x => isN(x) ? f(x) : fail('args')); };
  /* 방정식의 양쪽에 같은 셈을 한다: (x+2=5)−2 */
  function binop(op, a, b) {
    a = plain(a); b = plain(b);
    const eq = v => isBX(v) && v.bx === 'rel' && v.op === '=';
    if (eq(a) || eq(b)) {
      if ((isBX(a) && !eq(a)) || (isBX(b) && !eq(b)) || isB(a) || isB(b)) fail('args', op);
      return mkrel('=', arith(op, eq(a) ? a.a : a, eq(b) ? b.a : b), arith(op, eq(a) ? a.b : a, eq(b) ? b.b : b));
    }
    if (isBX(a) || isBX(b)) fail('args', op);
    return arith(op, a, b);
  }
  let depth = 0;
  function ev(n, S, loc) {
    switch (n.k) {
      case 'num': return n.v;
      case 'const': return S.num ? (n.v === 'π' ? Math.PI : Math.E) : n.v === 'π' ? E.PI : E.EX;
      case 'par': return ev(n.a, S, loc);
      case 'var': return lookup(n.name, S, loc);
      case 'neg': return numeric(ev(n.a, S, loc), neg);
      case 'bin': return binop(n.op, ev(n.a, S, loc), ev(n.b, S, loc));
      case 'rel': return mkrel(n.op, plain(ev(n.a, S, loc)), plain(ev(n.b, S, loc)));
      case 'logic': return bxjoin(n.op, ev(n.a, S, loc), ev(n.b, S, loc));
      case 'not': return bxnot(ev(n.a, S, loc));
      case 'post': {
        const a = ev(n.a, S, loc);
        if (n.op === 'ᵀ') return isM(plain(a)) ? E.transpose(plain(a)) : fail('args', 'ᵀ');
        if (n.op === '!') return numeric(a, fact);
        if (n.op === '%') return numeric(a, x => div(x, qi(100)));
        if (n.op === '°') return numeric(a, x => deg(S) ? x : S.num ? fl(x) * Math.PI / 180 : mul(x, div(E.PI, qi(180))));
        return numeric(a, x => !deg(S) ? x : S.num ? fl(x) * 180 / Math.PI : div(mul(x, qi(180)), E.PI));
      }
      case 'idx': {
        const a = plain(ev(n.a, S, loc)), i = n.i.map(x => intOf(plain(ev(x, S, loc)), '[ ]'));
        if (isL(a) && i.length === 1) return a.l[i[0] - 1] ?? fail('dim');
        if (isM(a) && i.length === 2) return a.m[i[0] - 1]?.[i[1] - 1] ?? fail('dim');
        if (isM(a) && i.length === 1) return a.m[i[0] - 1] ? M([a.m[i[0] - 1]]) : fail('dim');
        fail('args', '[ ]');
      }
      case 'list': return L(n.l.map(x => { const v = plain(ev(x, S, loc)); if (!isN(v) && !isB(v) && !isT(v) && !isBX(v)) fail('dim'); return v; }));
      case 'mat': return M(n.m.map(r => r.map(x => scalar(x, S, loc, '[ ]'))));
      case 'with': {
        const l = child(loc), binds = new Map(), cons = [], lists = [];
        const bind = (name, v) => { if (!isN(v) && !isL(v) && !isM(v)) fail('withform'); l[name] = v; if (isN(v)) binds.set(name, v); else if (isL(v) && v.l.every(isN)) lists.push([name, v]); };
        const from = w => {                                                           // 저장해 둔 방정식이나 solve의 답을 조건으로 쓸 때
          if (isBX(w) && w.bx === 'and') return w.t.forEach(from);
          if (isBX(w) && w.bx === 'rel' && w.op === '=' && isX(w.a)) { const t = E.single(w.a), K = t && t.m.length === 1 && t.m[0][1] === 1 && E.KERN[t.m[0][0]]; if (K && K.kind === 'v' && E.isKern(w.a, K)) return bind(K.name, w.b); }
          if (w === true) return; fail('withform');
        };
        for (const c of andList(n.c)) {
          if (c.k === 'rel' && c.op === '=' && bareN(c.a).k === 'var') bind(bareN(c.a).name, plain(ev(c.b, S, loc)));
          else if (c.k === 'rel' || (c.k === 'logic' && c.op === 'or' && orList(c).every(x => x.k === 'rel' && x.op !== '='))) cons.push(c);   // x<−1 or x>1 같은 범위도 조건이다
          else from(plain(ev(c, S, loc)));
        }
        if (cons.length) l['|c'] = [...((loc && loc['|c']) || []), ...cons];
        let v = ev(n.a, S, l);
        if (binds.size) v = deep(plain(v), x => isX(x) ? E.xsubst(x, binds) : x);       // 저장된 식 속에 남은 문자에도 넣는다
        for (const [name, lst] of lists) { const p = plain(v); if (isX(p) && E.vars(p).has(name)) v = L(lst.l.map(x => E.xsubst(p, new Map([[name, x]])))); }   // 저장된 식의 문자에 리스트를 넣으면 값도 리스트다
        const sg = signs(cons, S, loc); return sg.size ? assume(plain(v), sg) : v;      // a>0 이면 |a|는 a
      }
      case 'call': {
        const u = !(loc && n.name in loc) && S.vars.get(n.name);
        if (n.name === 'd' && !isF(u) && (n.args.length === 2 || n.args.length === 3) && bareN(n.args[1]).k === 'var') return RAW.derivative(n.args, S, loc, n);
        if (RAW[n.name]) return RAW[n.name](n.args, S, loc, n);
        if (isF(u)) {
          if (u.f.length !== n.args.length) fail('args', n.name); if (++depth > 60) { depth = 0; fail('deep'); }
          const l = Object.create(null); u.f.forEach((p, i) => { l[p] = plain(ev(n.args[i], S, loc)); });
          try { return ev(u.body, S, l); } finally { depth--; }
        }
        const f = FN[n.name];
        if (f) { if (n.args.length < f.n[0] || n.args.length > f.n[1]) fail('args', n.name); const r = f.f(n.args.map(x => plain(ev(x, S, loc))), S); return isW(r) && n !== S.top ? r.v : r; }
        if (n.name in NOTYET) fail('notyet', { name: n.name, alt: NOTYET[n.name] });
        if (n.name === 'd' && u === undefined && !(loc && 'd' in loc)) fail('dform');
        if ((loc && n.name in loc) || (u !== undefined && u !== false)) fail('varcall', n.name);
        fail('nofunc', n.name);
      }
      case 'sto': {
        if (RESERVED.has(n.name) || (n.params || []).some(p => RESERVED.has(p))) fail('reserved', n.name);
        if (n.params) { S.vars.set(n.name, { f: n.params, body: n.a, src: n.src }); return DONE; }
        let shown = ev(n.a, S, loc), v = plain(shown); if (isB(v) || v === DONE) fail('args', '→');
        if (S.apx) shown = v = approx(v);                                               // ctrl+enter나 Approx 방식이면 소수로 바꾼 값이 저장된다
        if (letters(v).has(n.name)) fail('circular', n.name);
        S.vars.set(n.name, v); S.bound?.add(n.name); return n.def ? DONE : shown;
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
  /* 문자식을 보여 줄 모양으로 바꾼다: 수 num, 문자 sym, 거듭제곱 pow, 함수 fn, 제곱근 sqrt, 절댓값 abs, 곱 prod, 분수 frac, 합 sum([{neg, t}]) */
  const Nn = v => ({ k: 'num', v }), prod = l => l.length === 1 ? l[0] : { k: 'prod', l }, frac = (n, d) => ({ k: 'frac', n, d }), sum = l => ({ k: 'sum', l });
  const KORD = K => K.kind === 'c' ? (K.name === 'π' ? '0a' : '0b') : K.kind === 'r' && isS(K.args[0]) ? '1' + E.ser(K.args[0]) : K.kind === 'v' ? '2' + K.name : '3' + K.key;
  const byKind = (a, b) => { const x = KORD(a[0]), y = KORD(b[0]); return x < y ? -1 : x > y ? 1 : 0; };
  const isOne = c => isQ(c) && c.n === 1n && c.d === 1n;
  function irOf(v) {
    if (isS(v)) { const ng = sgn(v) < 0, a = ng ? neg(v) : v, t = isQ(a) && a.d !== 1n ? frac(Nn(Q(a.n)), Nn(Q(a.d))) : Nn(a); return ng ? sum([{ neg: true, t }]) : t; }
    return v.q ? ratio(v) : sumOf(v.p);
  }
  function kIR(K, e) {
    let b;
    if (K.kind === 'v' || K.kind === 'c') b = { k: 'sym', name: K.name };
    else if (K.kind === 'r') { if (K.n !== 2) return { k: 'pow', a: irOf(K.args[0]), e: irOf(Q(BigInt(e), BigInt(K.n))) }; b = { k: 'sqrt', a: irOf(K.args[0]) }; }
    else if (K.name === 'exp') b = { k: 'pow', a: { k: 'sym', name: 'ℯ' }, e: irOf(K.args[0]) };
    else if (K.name === '^') b = { k: 'pow', a: irOf(K.args[0]), e: irOf(K.args[1]) };
    else if (K.name === 'abs') b = { k: 'abs', a: irOf(K.args[0]) };
    else b = { k: 'fn', name: K.name.replace('°', ''), args: K.args.map(irOf) };
    return e === 1 ? b : { k: 'pow', a: b, e: Nn(qi(e)) };
  }
  function termIR(t) {
    const ng = sgn(t.c) < 0, c = ng ? neg(t.c) : t.c, num = [], den = [];
    let ks = t.m.map(([k, e]) => [E.KERN[k], e]).sort(byKind);
    for (const [K, e] of ks.slice()) {                                                // √(x)/x 는 1/√(x) 로 보인다
      if (K.kind !== 'r' || K.n !== 2 || e !== 1 || !isX(K.args[0])) continue;
      const u = E.single(K.args[0]); if (!u || !isOne(u.c) || u.m.length !== 1 || u.m[0][1] !== 1) continue;
      const j = ks.findIndex(([K2, e2]) => K2.id === u.m[0][0] && e2 <= -1); if (j < 0) continue;
      ks = ks.map(([K2, e2], i) => i === j ? [K2, e2 + 1] : K2 === K ? [K2, -1] : [K2, e2]).filter(x => x[1] !== 0);
    }
    for (const [K, e] of ks) (e > 0 ? num : den).push(kIR(K, Math.abs(e)));
    const cn = isQ(c) ? Q(c.n) : c, cd = isQ(c) ? c.d : 1n;
    if (!(isOne(cn) || cn === 1) || !num.length) num.unshift(Nn(cn));                   // 1.·x 는 x 로 보인다
    if (cd !== 1n) den.unshift(Nn(Q(cd)));
    return { neg: ng, num, den, dkey: den.length ? cd + '|' + ks.filter(x => x[1] < 0).map(([K, e]) => K.id + '^' + e).join('*') : '' };
  }
  const termOf = p => ({ neg: p.neg, t: p.den.length ? frac(prod(p.num), prod(p.den)) : prod(p.num) });
  function sumOf(P) {
    const ps = E.terms(P).map(termIR);
    const flip = l => { if (l.length === 2 && l[0].neg && !l[1].neg) l.reverse(); return l; };   // −x+1 은 1−x 로
    if (ps.length > 1 && ps[0].dkey && ps.every(p => p.dkey === ps[0].dkey)) return frac(sum(flip(ps.map(p => ({ neg: p.neg, t: prod(p.num) })))), prod(ps[0].den));   // 분모가 같으면 한 분수로
    const l = flip(ps.map(termOf));
    return l.length === 1 && !l[0].neg ? l[0].t : sum(l);
  }
  function ratio(v) {                                                                 // 분모가 여러 항인 분수식
    let p = v.p, q = v.q, c = ONE, ng = false;
    if (E.exactP(p)) { c = E.zfactor(p); p = E.pmap(p, k => div(k, c)); if (sgn(c) < 0) { ng = true; c = neg(c); } }
    const lo = E.mono(p); if (lo.length) p = E.pmap(p, null, E.minv(lo));
    if (ng && E.terms(q).some(t => sgn(t.c) < 0)) { q = E.pmap(q, neg); ng = false; }  // −1/(b−a) 는 1/(a−b) 로
    const num = [], den = [], ks = lo.map(([k, e]) => [E.KERN[k], e]).sort(byKind), qs = E.ser(new E.X(q, null));
    if (!isOne(Q(c.n))) num.push(Nn(Q(c.n))); if (c.d !== 1n) den.push(Nn(Q(c.d)));
    const rk = ks.find(([K, e]) => e === 1 && K.kind === 'r' && K.n === 2 && isX(K.args[0]) && !K.args[0].q && E.ser(K.args[0]) === qs);   // √(u)/u 는 1/√(u) 로
    for (const [K, e] of ks) if (!rk || K !== rk[0]) (e > 0 ? num : den).push(kIR(K, Math.abs(e)));
    const unit = p.size === 1 && !E.first(p).m.length && isOne(E.first(p).c);
    if (!unit) num.push(sumOf(p));
    den.push(rk ? { k: 'sqrt', a: sumOf(q) } : sumOf(q));
    if (!num.length) num.push(Nn(ONE));
    const t = frac(prod(num), prod(den));
    return ng ? sum([{ neg: true, t }]) : t;
  }
  function shape(v) {                                                                 // 모양을 지닌 값
    if (!isW(v)) return irOf(v);
    if (v.w === 'frac') return frac(irOf(v.num), irOf(v.den));
    if (v.w === 'sum') return sum(v.parts.flatMap(x => { const r = irOf(x); return r.k === 'sum' ? r.l : [{ neg: false, t: r }]; }));
    const ng = sgn(v.c) < 0, c = ng ? neg(v.c) : v.c, num = [], den = [];
    if (!isOne(Q(c.n)) ) num.push(Nn(Q(c.n))); if (c.d !== 1n) den.push(Nn(Q(c.d)));
    const lone = g => { const u = E.single(g); return u && isOne(u.c) && u.m.length === 1 && u.m[0][1] === 1 ? E.KERN[u.m[0][0]] : null; };
    const ones = v.fs.filter(([g]) => lone(g)).map(([g, e]) => [lone(g), e, g]).sort(byKind).map(([, e, g]) => [g, e]);   // 문자 하나짜리 인수는 항 안에서와 같은 차례로 앞에 둔다
    for (const [g, e] of [...ones, ...v.fs.filter(([g]) => !lone(g))]) { const b = irOf(g), a = Math.abs(e); (e > 0 ? num : den).push(a === 1 ? b : { k: 'pow', a: b, e: Nn(qi(a)) }); }
    if (!num.length) num.push(Nn(ONE));
    const t = den.length ? frac(prod(num), prod(den)) : prod(num);
    return ng ? sum([{ neg: true, t }]) : t;
  }
  const FTEXT = { asin: 'sin⁻¹', acos: 'cos⁻¹', atan: 'tan⁻¹', asinh: 'sinh⁻¹', acosh: 'cosh⁻¹', atanh: 'tanh⁻¹' };
  const atom = ir => ir.k === 'sym' || (ir.k === 'num' && isQ(ir.v));
  function T(ir, S) {
    const par = x => `(${T(x, S)})`;
    switch (ir.k) {
      case 'num': return isQ(ir.v) ? String(ir.v.n) : fnum(ir.v, S.digits);
      case 'sym': return ir.name;
      case 'fn': return `${FTEXT[ir.name] || ir.name}(${ir.args.map(a => T(a, S)).join(',')})`;
      case 'sqrt': return `√(${T(ir.a, S)})`;
      case 'abs': return `abs(${T(ir.a, S)})`;
      case 'pow': return `${atom(ir.a) ? T(ir.a, S) : par(ir.a)}^${atom(ir.e) ? T(ir.e, S) : par(ir.e)}`;
      case 'prod': return ir.l.map(x => x.k === 'sum' || x.k === 'frac' ? par(x) : T(x, S)).join('·');
      case 'frac': return `${ir.n.k === 'sum' || ir.n.k === 'frac' ? par(ir.n) : T(ir.n, S)}/${ir.d.k === 'prod' || ir.d.k === 'sum' || ir.d.k === 'frac' ? par(ir.d) : T(ir.d, S)}`;
      case 'sum': return ir.l.map((x, i) => (x.neg ? '−' : i ? '+' : '') + (x.t.k === 'sum' ? par(x.t) : T(x.t, S))).join('');
    }
    return '';
  }
  function text(v, S) {
    if (v === DONE) return 'Done';
    if (isB(v)) return String(v);
    if (isT(v)) return `"${v.s}"`;
    if (typeof v === 'number') return fnum(v, S.digits);
    if (isL(v)) return `{${v.l.map(x => text(x, S)).join(',')}}`;
    if (isM(v)) return `[${v.m.map(r => r.map(x => text(x, S)).join(',')).join(';')}]`;
    if (isBX(v)) return v.bx === 'rel' ? `${text(v.a, S)}${v.op}${text(v.show || v.b, S)}` : v.t.map(x => x.bx === 'or' ? `(${text(x, S)})` : text(x, S)).join(` ${v.bx} `);
    if (isN(v) || isW(v)) return T(shape(v), S);
    return '';
  }
  const GREEK = { α: '\\alpha', β: '\\beta', γ: '\\gamma', δ: '\\delta', ε: '\\varepsilon', ζ: '\\zeta', η: '\\eta', θ: '\\theta', ι: '\\iota', κ: '\\kappa', λ: '\\lambda', μ: '\\mu', ν: '\\nu', ξ: '\\xi', ο: 'o', ρ: '\\rho', σ: '\\sigma', τ: '\\tau', υ: '\\upsilon', φ: '\\varphi', χ: '\\chi', ψ: '\\psi', ω: '\\omega', Γ: '\\Gamma', Δ: '\\Delta', Θ: '\\Theta', Λ: '\\Lambda', Φ: '\\Phi', Ψ: '\\Psi', Ω: '\\Omega' };
  const tnum = t => t.replace('−', '-').replace(/ᴇ(−?)(\d+)/, (_, m, d) => `\\text{\\scriptsize E}${m ? '\\text{-}' : ''}${d}`);
  const SHOW = { nsolve: 'nSolve', linsolve: 'linSolve', polyroots: 'polyRoots', nint: 'nInt', nderivative: 'nDerivative', nfmin: 'nfMin', nfmax: 'nfMax', eigvl: 'eigVl', eigvc: 'eigVc', newmat: 'newMat', newlist: 'newList', rowdim: 'rowDim', coldim: 'colDim', dotp: 'dotP', crossp: 'crossP', submat: 'subMat', ipart: 'iPart', fpart: 'fPart', ncr: 'nCr', npr: 'nPr', colaugment: 'colAugment', cumulativesum: 'cumulativeSum', clearaz: 'ClearAZ', delvar: 'DelVar', define: 'Define',
    comdenom: 'comDenom', propfrac: 'propFrac', getnum: 'getNum', getdenom: 'getDenom', csolve: 'cSolve', czeros: 'cZeros', desolve: 'deSolve', tcollect: 'tCollect', texpand: 'tExpand', arclen: 'arcLen', fmin: 'fMin', fmax: 'fMax', cfactor: 'cFactor', polyquotient: 'polyQuotient', polyremainder: 'polyRemainder', dominantterm: 'dominantTerm' };
  const TEXFN = { sin: '\\sin', cos: '\\cos', tan: '\\tan', asin: '\\sin^{-1}', acos: '\\cos^{-1}', atan: '\\tan^{-1}', sinh: '\\sinh', cosh: '\\cosh', tanh: '\\tanh', asinh: '\\sinh^{-1}', acosh: '\\cosh^{-1}', atanh: '\\tanh^{-1}', ln: '\\ln', log: '\\log', exp: '\\exp', det: '\\det', max: '\\max', min: '\\min', gcd: '\\gcd' };
  const ident = s => { const t = [...s].map(c => GREEK[c] ? GREEK[c] + ' ' : c === '_' ? '\\_' : c).join(''); return /^[a-zA-Z]$/.test(s) || GREEK[s] ? t : `\\mathit{${t}}`; };
  const fname = n => TEXFN[n] || `\\operatorname{${(SHOW[n] || n).replace(/_/g, '\\_')}}`;
  function TX(ir, S) {
    const par = x => `\\left(${TX(x, S)}\\right)`;
    switch (ir.k) {
      case 'num': return isQ(ir.v) ? String(ir.v.n) : tnum(fnum(ir.v, S.digits));
      case 'sym': return ir.name === 'π' ? '\\pi ' : ir.name === 'ℯ' ? 'e' : ident(ir.name);
      case 'fn': return `${fname(ir.name)}\\left(${ir.args.map(a => TX(a, S)).join(',')}\\right)`;
      case 'sqrt': return `\\sqrt{${TX(ir.a, S)}}`;
      case 'abs': return `\\left|${TX(ir.a, S)}\\right|`;
      case 'pow': return `{${atom(ir.a) ? TX(ir.a, S) : par(ir.a)}}^{${TX(ir.e, S)}}`;
      case 'prod': return ir.l.map(x => x.k === 'sum' ? par(x) : TX(x, S)).join('\\cdot ');
      case 'frac': return `\\frac{${TX(ir.n, S)}}{${TX(ir.d, S)}}`;
      case 'sum': return ir.l.map((x, i) => (x.neg ? '-' : i ? '+' : '') + (x.t.k === 'sum' ? par(x.t) : TX(x.t, S))).join('');
    }
    return '';
  }
  const RELTEX = { '=': '=', '≠': '\\neq ', '<': '<', '>': '>', '≤': '\\leq ', '≥': '\\geq ' };
  function latex(v, S) {
    if (v === DONE) return '\\text{Done}';
    if (isB(v)) return `\\text{${v}}`;
    if (isT(v)) return `\\text{"${v.s}"}`;
    if (typeof v === 'number') return tnum(fnum(v, S.digits));
    if (isL(v)) return `\\left\\{${v.l.map(x => latex(x, S)).join(',\\,')}\\right\\}`;
    if (isM(v)) return `\\begin{bmatrix}${v.m.map(r => r.map(x => latex(x, S)).join('&')).join('\\\\')}\\end{bmatrix}`;
    if (isBX(v)) return v.bx === 'rel' ? `${latex(v.a, S)}${RELTEX[v.op]}${latex(v.show || v.b, S)}` : v.t.map(x => x.bx === 'or' ? `\\left(${latex(x, S)}\\right)` : latex(x, S)).join(`\\text{ ${v.bx} }`);
    if (isN(v) || isW(v)) return TX(shape(v), S);
    return '';
  }
  const bare = n => n.k === 'par' ? n.a : n;
  function tx(n) {                                                                    // 넣은 식을 수식 모양으로
    switch (n.k) {
      case 'num': return tnum(n.src);
      case 'const': return n.v === 'π' ? '\\pi ' : 'e';
      case 'par': return `\\left(${tx(n.a)}\\right)`;
      case 'var': return ident(n.raw || n.name);
      case 'neg': return `-${tx(n.a)}`;
      case 'bin': {
        if (n.op === '÷') return `\\frac{${tx(bare(n.a))}}{${tx(bare(n.b))}}`;
        if (n.op === '^' || n.op === '.^') return `{${tx(n.a)}}^{${n.op === '.^' ? '.\\wedge ' : ''}${tx(bare(n.b))}}`;
        const o = { '+': '+', '-': '-', '×': '\\cdot ', '.×': '\\mathbin{.\\!\\cdot}', '.÷': '\\mathbin{./}', '.+': '\\mathbin{.+}', '.-': '\\mathbin{.-}' }[n.op];
        return `${tx(n.a)}${o}${tx(n.b)}`;
      }
      case 'rel': return `${tx(n.a)}${RELTEX[n.op]}${tx(n.b)}`;
      case 'logic': return `${tx(n.a)}\\text{ ${n.op} }${tx(n.b)}`;
      case 'not': return `\\text{not }${tx(n.a)}`;
      case 'post': return `${tx(n.a)}${{ '!': '!', '°': '^{\\circ}', 'ʳ': '^{r}', 'ᵀ': '^{\\mathsf{T}}', '%': '\\%' }[n.op]}`;
      case 'idx': return `${tx(n.a)}\\left[${n.i.map(tx).join(',')}\\right]`;
      case 'list': return `\\left\\{${n.l.map(tx).join(',\\,')}\\right\\}`;
      case 'mat': return `\\begin{bmatrix}${n.m.map(r => r.map(tx).join('&')).join('\\\\')}\\end{bmatrix}`;
      case 'with': return `${tx(n.a)}\\,|\\,${tx(n.c)}`;
      case 'call': {
        const a = n.args, body = x => tx(x.k === 'bin' && '+-'.includes(x.op) ? { k: 'par', a: x } : x);
        if (n.name === 'sqrt' && a.length === 1) return `\\sqrt{${tx(bare(a[0]))}}`;
        if (n.name === 'abs' && a.length === 1) return `\\left|${tx(bare(a[0]))}\\right|`;
        if (n.name === 'root' && a.length === 2) return `\\sqrt[${tx(a[1])}]{${tx(bare(a[0]))}}`;
        if (n.name === '∫' && a.length === 4) return `\\int_{${tx(a[2])}}^{${tx(a[3])}}${body(a[0])}\\,d${tx(a[1])}`;
        if (n.name === '∫' && a.length === 2) return `\\int ${body(a[0])}\\,d${tx(a[1])}`;
        if ((n.name === 'd' || n.name === 'derivative') && (a.length === 2 || a.length === 3) && bare(a[1]).k === 'var') return a.length === 2 ? `\\frac{d}{d${tx(a[1])}}\\left(${tx(bare(a[0]))}\\right)` : `\\frac{d^{${tx(a[2])}}}{d${tx(a[1])}^{${tx(a[2])}}}\\left(${tx(bare(a[0]))}\\right)`;
        if (n.name === 'Σ' && a.length === 4) return `\\sum_{${tx(a[1])}=${tx(a[2])}}^{${tx(a[3])}}\\left(${tx(bare(a[0]))}\\right)`;
        return `${n.name === '∫' ? '\\int' : fname(n.name)}\\left(${a.map(tx).join(',')}\\right)`;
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
      case 'symarg': return [`${Array.isArray(i) && i.length ? `${josa(i.slice(0, 4).join(', '), '에', '에')} 값이 없어 ` : '문자가 남아 있어 '}수로 계산할 수 없습니다. 값을 먼저 저장하거나(→ 또는 :=) 이름을 확인하세요.`, 'Variable is not defined'];
      case 'circular': return ['변수가 자기 자신을 가리킵니다(x:=x+1 처럼). 다른 이름에 저장하거나 값을 먼저 넣으세요.', 'Circular definition'];
      case 'noint': return ['이 적분은 식으로 구하지 못했습니다. 아래끝과 위끝을 수로 넣으면 값으로 계산합니다. 실제 기기는 더 많은 꼴을 풉니다.', ''];
      case 'diverge': return ['적분 구간 안에 값이 정해지지 않는 점이 있습니다(분모가 0이 되는 곳 등).', 'undef'];
      case 'nosolve': return ['이 식은 이 계산기가 풀지 못했습니다. 문자에 값을 넣어 수로 풀거나 nSolve를 쓰세요. 실제 기기는 더 많은 꼴을 풉니다.', ''];
      case 'nounique': return ['해가 없거나 하나로 정해지지 않습니다. 식이 서로 같은 뜻이 아닌지 확인하세요.', ''];
      case 'count': return ['식의 개수와 풀 문자의 개수가 같아야 합니다. solve(식1 and 식2,x,y) 처럼 넣습니다.', 'Argument error'];
      case 'ineq': return ['부등식은 이 계산기가 풀지 못합니다. 등식으로 넣으세요. 범위는 식 뒤에 |x>0 처럼 붙입니다.', 'Argument error'];
      case 'nodiff': return ['이 함수는 이 계산기가 미분하지 못합니다.', ''];
      case 'dform': return ['미분은 d(식,변수) 꼴로 넣습니다. 예: d(x^3,x). 두 번 미분은 d(식,x,2) 입니다.', 'Argument error'];
      case 'notyet': return [`${josa(SHOW[i.name] || i.name, '은', '는')} 실제 기기에는 있지만 이 계산기에는 아직 없습니다.${i.alt ? ` 여기서는 ${i.alt}를 쓰세요.` : ''}`, ''];
      case 'nonlinear': return ['일차식이 아닙니다. linSolve는 일차 연립방정식만 풉니다. solve나 nSolve를 쓰세요.', 'Argument error'];
      case 'notpoly': return ['다항식이 아닙니다. polyRoots는 다항식만 받습니다. 다른 식은 solve나 nSolve로 풉니다.', 'Argument error'];
      case 'complexeig': return ['고윳값이 복소수입니다. 이 계산기는 실수 고윳값만 보여 줍니다.', 'Non-real result'];
      case 'withform': return ['| 뒤에는 x=3 이나 x>0 같은 조건을 씁니다. 여러 개는 and로 잇습니다.', 'Argument error'];
      case 'deep': return ['함수가 자기 자신을 너무 여러 번 부릅니다.', 'Recursion too deep'];
    }
    return ['계산하지 못했습니다.', ''];
  }

  /* ── 한 줄 계산 ── */
  const newState = () => ({ vars: new Map(), ans: undefined, angle: 'RAD', digits: { k: 'float', n: 6 }, mode: 'auto' });
  /* 끝까지 닫지 않은 괄호는 기기처럼 닫아 준다 */
  function closed(src) { let d = 0; for (const c of src) { if (c === '(') d++; else if (c === ')' && d) d--; } return d ? src + ')'.repeat(d) : src; }
  /* ctrl+enter로 소수로 바꿔 볼 만한 값인가: 문자가 없는 분수, 제곱근, π */
  const exactish = v => isQ(v) ? v.d !== 1n : isX(v) ? !E.hasFloat(v) && E.xnum(v) !== null : isL(v) ? v.l.some(exactish) : isM(v) ? v.m.some(r => r.some(exactish)) : isBX(v) ? (v.bx === 'rel' ? exactish(v.b) : v.t.some(exactish)) : isW(v) ? exactish(v.v) : false;
  function run(src, S, opt = {}) {
    src = closed(String(src));
    const out = { src, notes: [] }; let ast;
    try { ast = E.parse(src); if (ast.k === 'sto' && ast.params) ast.src = src; out.etex = tx(ast); }
    catch (e) { if (!(e instanceof E.CalcError)) throw e; const [msg, ti, at] = say(e); return { ...out, err: msg, ti, at, code: e.code }; }
    const keep = new Map(S.vars);
    try {
      S.notes = out.notes; S.bound = new Set(); S.num = 0; depth = 0; E.setDeg(deg(S)); S.apx = !!(opt.approx || S.mode === 'approx'); S.hit = false;
      let top = ast; while (top.k === 'par' || (top.k === 'sto' && !top.params)) top = top.a; S.top = top;
      let v = ev(ast, S, null);
      if ((opt.approx || S.mode === 'approx') && v !== DONE) v = approx(v);
      if (v !== DONE) S.ans = plain(v);
      const free = [...letters(v)].filter(n => !S.bound.has(n)).sort();
      if (free.length) out.notes.push({ k: 'free', names: free, mixed: !!S.hit });   // mixed: 저장된 값을 쓴 식인데 값이 없는 문자가 섞였다(이름을 잘못 친 경우가 많다)
      Object.assign(out, { value: v, text: text(v, S), tex: latex(v, S), exact: v !== DONE && exactish(v) });
    } catch (e) {
      S.vars = keep;
      if (!(e instanceof E.CalcError)) { if (e instanceof RangeError) return { ...out, err: '식이 너무 깊거나 수가 너무 큽니다.', ti: 'Overflow', code: 'big' }; throw e; }
      const [msg, ti] = say(e); Object.assign(out, { err: msg, ti, code: e.code });
    } finally { S.notes = null; S.bound = null; S.top = null; S.num = 0; S.apx = false; }
    return out;
  }
  /* 저장: BigInt는 글자로, 문자식은 항과 원소의 구조 그대로 */
  const packK = K => K.kind === 'v' ? { v: K.name } : K.kind === 'c' ? { c: K.name } : K.kind === 'r' ? { r: K.n, a: pack(K.args[0]) } : { f: K.name, a: K.args.map(pack) };
  const packP = P => [...P.values()].map(t => [pack(t.c), t.m.map(([k, e]) => [packK(E.KERN[k]), e])]);
  const pack = v => isQ(v) ? { q: [String(v.n), String(v.d)] } : typeof v === 'number' ? { x: v } : isX(v) ? { X: [packP(v.p), v.q ? packP(v.q) : null] } : isL(v) ? { l: v.l.map(pack) } : isM(v) ? { m: v.m.map(r => r.map(pack)) } : isT(v) ? { s: v.s } : isB(v) ? { b: v }
    : isBX(v) ? (v.bx === 'rel' ? { bx: 'rel', op: v.op, a: pack(v.a), b: pack(v.b) } : { bx: v.bx, t: v.t.map(pack) }) : isF(v) ? { f: v.src } : null;
  const unK = o => 'v' in o ? E.sym(o.v) : 'c' in o ? (o.c === 'π' ? E.PI : E.EX) : 'r' in o ? E.xroot(unpack(o.a), o.r) : E.xcall(o.f, o.a.map(unpack));
  const unP = l => l.reduce((s, [c, m]) => add(s, m.reduce((t, [k, e]) => mul(t, E.xpowi(unK(k), e)), unpack(c))), ZERO);
  const unpack = o => !o ? undefined : o.bx === 'rel' ? { bx: 'rel', op: o.op, a: unpack(o.a), b: unpack(o.b) } : o.bx ? { bx: o.bx, t: o.t.map(unpack) } : o.q ? Q(BigInt(o.q[0]), BigInt(o.q[1])) : 'x' in o ? o.x : o.X ? (o.X[1] ? div(unP(o.X[0]), unP(o.X[1])) : unP(o.X[0])) : o.l ? L(o.l.map(unpack)) : o.m ? M(o.m.map(r => r.map(unpack))) : 's' in o ? { s: o.s } : 'b' in o ? o.b
    : undefined;
  function dump(S) { return { v: [...S.vars].map(([k, v]) => [k, pack(v)]).filter(x => x[1]), ans: S.ans === undefined ? null : pack(S.ans), angle: S.angle, digits: S.digits, mode: S.mode }; }
  function load(o) {
    const S = newState(); if (!o) return S;
    try {
      for (const [k, p] of o.v || []) { if (p.f) { try { const a = E.parse(p.f); if (a.k === 'sto' && a.params) S.vars.set(a.name, { f: a.params, body: a.a, src: p.f }); } catch { /* 읽지 못한 함수는 버린다 */ } } else { try { const v = unpack(p); if (v !== undefined) S.vars.set(k, v); } catch { /* 읽지 못한 값은 버린다 */ } }
      }
      try { S.ans = unpack(o.ans); } catch { S.ans = undefined; }
      if (o.angle === 'DEG') S.angle = 'DEG'; if (o.mode === 'approx') S.mode = 'approx';
      if (o.digits && (o.digits.k === 'float' || o.digits.k === 'fix') && o.digits.n >= 0 && o.digits.n <= 12) S.digits = { k: o.digits.k, n: o.digits.n };
    } catch { return newState(); }
    return S;
  }
  /* 한 줄이 쓰는 이름과 저장하는 이름: { use, def }. 읽지 못하는 줄이면 둘 다 비어 있다.
     차례로 넣는 줄이 문자로 쓰는 이름에 앞에서 저장한 값이 남아 있는지 볼 때 쓴다 */
  function names(src) {
    const use = new Set(), def = new Set(); let ast;
    try { ast = E.parse(String(src)); } catch { return { use: [], def: [] }; }
    const walk = (n, skip) => {
      if (!n || typeof n !== 'object') return; if (Array.isArray(n)) { for (const x of n) walk(x, skip); return; }
      if (n.k === 'var') { if (!skip || !skip.has(n.name)) use.add(n.name); return; }
      if (n.k === 'sto') { def.add(n.name); walk(n.a, n.params ? new Set([...(skip || []), ...n.params]) : skip); return; }
      for (const key in n) if (key !== 'k') walk(n[key], skip);
    };
    walk(ast, null);
    return { use: [...use], def: [...def] };
  }
  return { run, newState, dump, load, names, text, latex, fnum, SHOW, FN, RAW, NOTYET, isF, isBX, isW, DONE };
})();
/* 계산기 화면. 어디서든 띄워 쓰는 창이고, 자판은 TI-Nspire CX II CAS의 글쇠 묶음을 따랐다(ctrl을 먼저 누르면 글쇠 위의 작은 글씨가 들어간다) */
const CALC = (() => {
  const C = CALC_CORE, BOX = '▯';
  let el = null, hist, inp, pop, msg, S = null, st = null, mod = '', back = 0, popKind = '', drag = null;
  const q = (s, r = el) => r.querySelector(s);
  function restore() {
    const o = LS.get('calc', null) || {}; S = C.load(o.S);
    st = { hist: Array.isArray(o.hist) ? o.hist.filter(h => h && typeof h.e === 'string').slice(-40) : [], pos: o.pos && Number.isFinite(o.pos.x) && Number.isFinite(o.pos.y) ? o.pos : null, fold: !!o.fold, tipped: o.cas ? +o.tipped || 0 : 0, draft: typeof o.draft === 'string' ? o.draft : '' };
  }
  const keep = () => LS.set('calc', { S: C.dump(S), hist: st.hist.slice(-40), pos: st.pos, fold: st.fold, tipped: st.tipped, cas: 1, draft: inp ? inp.value : st.draft });

  /* 글쇠: [이름, 글쇠에 보이는 것, { c: ctrl과 함께, s: shift와 함께, w: 폭, cls }] */
  const KEYS = [
    ['ctrl', 'ctrl', { cls: 'm' }], ['shift', 'shift', { cls: 'm' }], ['menu', 'menu', { cls: 'f' }], ['var', 'var', { c: ['sto', 'sto→'], cls: 'f' }], ['tab', 'tab', { cls: 'f' }], ['up', '▲', { cls: 'f', label: '앞에서 넣은 식 불러오기' }], ['del', 'del', { c: ['clear', 'clear'], cls: 'f' }],
    ['eq', '=', { c: ['rel', '≠≥'] }], ['trig', 'trig'], ['7', '7', { cls: 'n' }], ['8', '8', { cls: 'n' }], ['9', '9', { cls: 'n' }], ['tmpl', '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 9h9v11H4zM16 3h5v6h-5z"/></svg>', { c: ['assign', ':='], label: '수식 템플릿' }], ['cat', '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 6.5C10 5 7 4.6 3.5 5v13c3.5-.4 6.5 0 8.5 1.5 2-1.5 5-1.9 8.5-1.5V5C17 4.6 14 5 12 6.5zM12 6.5V19.5"/></svg>', { c: ['sym', '∞β°'], label: 'catalog, 함수 목록' }],
    ['pow', '^', { c: ['nroot', 'ⁿ√'] }], ['sq', 'x²', { c: ['sqrt', '√'] }], ['4', '4', { cls: 'n' }], ['5', '5', { cls: 'n' }], ['6', '6', { cls: 'n' }], ['mul', '×'], ['div', '÷', { c: ['frac', '▯/▯'] }],
    ['ex', 'eˣ', { c: ['ln', 'ln'] }], ['ten', '10ˣ', { c: ['log', 'log'] }], ['1', '1', { cls: 'n' }], ['2', '2', { cls: 'n' }], ['3', '3', { cls: 'n' }], ['add', '+', { s: ['int', '∫'] }], ['sub', '−', { s: ['dif', 'd/dx'] }],
    ['lp', '(', { c: ['lb', '[ ]'] }], ['rp', ')', { c: ['lc', '{ }'] }], ['0', '0', { cls: 'n' }], ['dot', '.', { cls: 'n' }], ['neg', '(−)', { c: ['ans', 'ans'], label: '음수 부호' }], ['enter', 'enter', { c: ['approx', '≈'], cls: 'go', w: 2 }],
    ['ee', 'EE', { label: '10의 거듭제곱' }], ['pi', 'π▸'], ['comma', ','], ['left', '◀', { cls: 'f', label: '왼쪽으로' }], ['right', '▶', { cls: 'f', label: '오른쪽으로' }], ['punc', '?!▸'], ['esc', 'esc', { c: ['undo', 'undo'], cls: 'f' }],
  ];
  const INS = { eq: '=', pow: '^', sq: '^2', mul: '×', div: '/', add: '+', sub: '−', lp: '(', dot: '.', neg: '-', ee: 'ᴇ', comma: ',', ex: 'ℯ^(', ten: '10^(', ln: 'ln(', log: 'log(', sqrt: '√(', nroot: `root(${BOX},${BOX})`, frac: `(${BOX})/(${BOX})`, lb: `[${BOX}]`, lc: `{${BOX}}`, ans: 'ans', assign: ':=', sto: '→', int: `∫(${BOX},${BOX},${BOX},${BOX})`, dif: `d(${BOX},${BOX})` };
  const LEAD = new Set(['pow', 'sq', 'mul', 'div', 'add', 'sub']);                       // 빈 줄에서 누르면 ans가 먼저 들어가는 글쇠
  const PAL = {
    trig: [['sin', 'sin('], ['cos', 'cos('], ['tan', 'tan('], ['sin⁻¹', 'sin⁻¹('], ['cos⁻¹', 'cos⁻¹('], ['tan⁻¹', 'tan⁻¹(']],
    pi: [['π', 'π'], ['ℯ', 'ℯ'], ['θ', 'θ'], ['°', '°'], ['ʳ', 'ʳ']],
    punc: [['!', '!'], ['%', '%'], ['°', '°'], ['_', '_'], ['|', '|'], ['and', ' and '], ['or', ' or ']],
    rel: [['≠', '≠'], ['<', '<'], ['>', '>'], ['≤', '≤'], ['≥', '≥'], ['|', '|'], ['and', ' and '], ['or', ' or ']],
    sym: [['|', '|'], ['→', '→'], ['ᵀ', 'ᵀ'], ['°', '°'], ['ʳ', 'ʳ'], ['≠', '≠'], ['≤', '≤'], ['≥', '≥'], ['θ', 'θ'], ['δ', 'δ'], ['ω', 'ω'], ['λ', 'λ'], ['σ', 'σ'], ['ε', 'ε'], ['Δ', 'Δ']],
  };
  const PAL_NAME = { trig: '삼각함수', pi: 'π와 각도 표시', punc: '기호', rel: '부등호와 조건', sym: '기호 모음' };
  const TMPL = [['분수', `(${BOX})/(${BOX})`, '\\frac{▯}{▯}'], ['지수', `^(${BOX})`, '▯^{▯}'], ['제곱근', '√(', '\\sqrt{▯}'], ['n제곱근', `root(${BOX},${BOX})`, '\\sqrt[▯]{▯}'], ['e의 지수', 'ℯ^(', 'e^{▯}'], ['로그', `log(${BOX},${BOX})`, '\\log_{▯}▯'], ['절댓값', 'abs(', '|▯|'],
    ['2×2 행렬', `[${BOX},${BOX};${BOX},${BOX}]`, '\\begin{bmatrix}▯&▯\\\\▯&▯\\end{bmatrix}'], ['m×n 행렬', '!matrix', '\\begin{bmatrix}▯&\\cdots\\\\\\vdots&\\end{bmatrix}'], ['연립방정식', '!sys', '\\begin{cases}▯\\\\▯\\end{cases}'], ['합', `Σ(${BOX},${BOX},${BOX},${BOX})`, '\\sum_{▯}^{▯}▯'], ['정적분', `∫(${BOX},${BOX},${BOX},${BOX})`, '\\int_{▯}^{▯}▯'], ['부정적분', `∫(${BOX},${BOX})`, '\\int ▯\\,d▯'], ['미분', `d(${BOX},${BOX})`, '\\frac{d}{d▯}▯'], ['두 번 미분', `d(${BOX},${BOX},2)`, '\\frac{d^2}{d▯^2}▯']];
  /* 자주 쓰는 메뉴. [기기에서 menu 뒤에 누르는 글쇠(CX II CAS, OS 5.4), 기기의 이름, 넣을 것] */
  const MENU = [
    ['1 Actions', [['1 1', 'Define', `Define ${BOX}=${BOX}`], ['1 3', 'Delete Variable', `DelVar ${BOX}`], ['1 4', 'Clear a-z', '!clearaz'], ['1 5', 'Clear History', '!clearhist']]],
    ['3 Algebra', [['3 1', 'Solve', `solve(${BOX},${BOX})`], ['3 2', 'Factor', `factor(${BOX})`], ['3 3', 'Expand', `expand(${BOX})`], ['3 4', 'Zeros', `zeros(${BOX},${BOX})`], ['3 6', 'Numerical Solve', `nSolve(${BOX},${BOX})`], ['3 7 1', 'Solve System of Equations', '!sys'], ['3 7 2', 'Solve System of Linear Equations', '!linsys'], ['3 8 1', 'Polynomial Tools ▸ Find Roots of Polynomial', `polyRoots(${BOX},${BOX})`], ['3 9', 'Fraction Tools ▸ Common Denominator', `comDenom(${BOX})`]]],
    ['4 Calculus', [['4 1', 'Derivative', `d(${BOX},${BOX})`], ['4 2', 'Derivative at a Point', `d(${BOX},x)|x=${BOX}`], ['4 3', 'Integral (아래끝과 위끝을 넣으면 정적분)', `∫(${BOX},${BOX},${BOX},${BOX})`], ['4 3', 'Integral (끝을 비우면 부정적분)', `∫(${BOX},${BOX})`], ['4 5', 'Sum', `Σ(${BOX},${BOX},${BOX},${BOX})`], ['4 F 1', 'Numerical Calculations ▸ Numerical Derivative at a Point', `nDerivative(${BOX},${BOX}=${BOX})`], ['4 F 3', 'Numerical Calculations ▸ Numerical Integral', `nInt(${BOX},${BOX},${BOX},${BOX})`], ['4 F 4', 'Numerical Calculations ▸ Numerical Function Minimum', `nfMin(${BOX},${BOX},${BOX},${BOX})`], ['4 F 5', 'Numerical Calculations ▸ Numerical Function Maximum', `nfMax(${BOX},${BOX},${BOX},${BOX})`]]],
    ['7 Matrix & Vector', [['7 1 1', 'Create ▸ Matrix', '!matrix'], ['7 1 3', 'Create ▸ Identity', 'identity('], ['7 2', 'Transpose', 'ᵀ'], ['7 3', 'Determinant', 'det('], ['7 5', 'Reduced Row-Echelon Form', 'rref('], ['7 6', 'Simultaneous', `simult(${BOX},${BOX})`], ['7 B 4', 'Advanced ▸ Eigenvalues', 'eigVl('], ['7 B 5', 'Advanced ▸ Eigenvectors', 'eigVc(']]],
  ];
  const CATALOG = [['abs(', 'abs(값)', '절댓값'], ['approx(', 'approx(식)', '소수로 계산'], ['augment(', 'augment(행렬1,행렬2)', '행렬을 옆으로 붙임'], ['ceiling(', 'ceiling(값)', '올림'], ['colAugment(', 'colAugment(행렬1,행렬2)', '행렬을 아래로 붙임'], ['comDenom(', 'comDenom(식[,변수])', '통분해서 분수 하나로'], ['cos(', 'cos(각)', ''], ['cos⁻¹(', 'cos⁻¹(값)', ''], ['crossP(', 'crossP(벡터1,벡터2)', '벡터의 외적'],
    ['Define ', 'Define 이름(변수)=식', '함수나 변수를 정의'], ['DelVar ', 'DelVar 이름', '변수 지우기'], ['derivative(', 'derivative(식,변수[,차수])', '미분. menu 4 1이나 shift −로 넣는 d/dx와 같음'], ['det(', 'det(행렬)', '행렬식'], ['diag(', 'diag(리스트)', '대각행렬'], ['dim(', 'dim(리스트나 행렬)', '크기'], ['dotP(', 'dotP(벡터1,벡터2)', '벡터의 내적'], ['eigVc(', 'eigVc(행렬)', '고유벡터(열마다 하나)'], ['eigVl(', 'eigVl(행렬)', '고윳값'],
    ['exact(', 'exact(값)', '소수를 분수로'], ['exp(', 'exp(값)', 'e의 거듭제곱'], ['expand(', 'expand(식[,변수])', '전개, 부분분수'], ['factor(', 'factor(식[,변수])', '인수분해. 정수는 소인수분해'], ['floor(', 'floor(값)', '내림'], ['getDenom(', 'getDenom(식)', '분모'], ['getNum(', 'getNum(식)', '분자'], ['identity(', 'identity(n)', '단위행렬'], ['integral(', 'integral(식,변수[,아래끝,위끝])', '적분. shift +로 넣는 ∫와 같음'], ['left(', 'left(등식)', '등식의 왼쪽'], ['linSolve(', 'linSolve({식1,식2},{x,y})', '일차 연립방정식'], ['ln(', 'ln(값)', '자연로그'], ['log(', 'log(값[,밑])', '로그, 밑을 빼면 10'], ['max(', 'max(값1,값2) 또는 max(리스트)', '큰 값'], ['mean(', 'mean(리스트)', '평균'], ['min(', 'min(값1,값2) 또는 min(리스트)', '작은 값'], ['mod(', 'mod(값1,값2)', '나머지'],
    ['nDerivative(', 'nDerivative(식,변수=값[,차수])', '한 점의 미분값'], ['newMat(', 'newMat(행,열)', '0으로 찬 행렬'], ['nfMax(', 'nfMax(식,변수[,아래,위])', '최대가 되는 자리'], ['nfMin(', 'nfMin(식,변수[,아래,위])', '최소가 되는 자리'], ['nInt(', 'nInt(식,변수,아래끝,위끝)', '정적분'], ['norm(', 'norm(행렬이나 벡터)', '크기(제곱합의 제곱근)'],
    ['nSolve(', 'nSolve(식,변수[=초깃값][,아래,위])', '방정식의 실근 하나'], ['polyRoots(', 'polyRoots(다항식,변수) 또는 polyRoots({계수})', '다항식의 실근 모두'], ['product(', 'product(리스트)', '모두 곱함'], ['propFrac(', 'propFrac(식)', '대분수로, 다항식은 나눗셈한 꼴로'], ['ref(', 'ref(행렬)', '행 사다리꼴'], ['right(', 'right(등식)', '등식의 오른쪽'], ['root(', 'root(값,n)', 'n제곱근'], ['round(', 'round(값,자릿수)', '반올림'], ['rref(', 'rref(행렬)', '기약 행 사다리꼴'],
    ['seq(', 'seq(식,변수,처음,끝[,간격])', '리스트 만들기'], ['sign(', 'sign(값)', '부호'], ['simult(', 'simult(계수행렬,상수벡터)', '연립방정식을 행렬로'], ['sin(', 'sin(각)', ''], ['sin⁻¹(', 'sin⁻¹(값)', ''], ['sinh(', 'sinh(값)', ''], ['solve(', 'solve(방정식,변수) 또는 solve(식1 and 식2,x,y)', '방정식을 풀어 x=… 꼴로'], ['subMat(', 'subMat(행렬,행1,열1,행2,열2)', '행렬의 일부'], ['sum(', 'sum(리스트)', '모두 더함'], ['tan(', 'tan(각)', ''], ['tan⁻¹(', 'tan⁻¹(값)', ''], ['trace(', 'trace(행렬)', '대각합'], ['when(', 'when(조건,참일 때,거짓일 때)', '조건에 따라 고름'], ['zeros(', 'zeros(식,변수)', '식이 0이 되는 값의 리스트']];
  const DIGITS = [['float', 6], ['float', 4], ['float', 8], ['float', 10], ['float', 12], ['fix', 2], ['fix', 3], ['fix', 4]];
  const dname = d => d.k === 'fix' ? `Fix ${d.n}` : `Float ${d.n}`;
  const NOTE = {
    free: n => n.mixed ? `${n.names.join(', ')}에는 저장된 값이 없어 문자 그대로 계산했습니다. 값을 넣으려던 것이라면 이름을 확인하세요. 저장된 이름은 var 글쇠로 봅니다.` : '',
    more: () => '범위를 정하지 않아 가까운 답만 찾았습니다. 답이 더 있을 수 있고, 실제 기기는 삼각함수 방정식의 답을 n1이 든 일반해로 보여 줍니다. 식 뒤에 |x>0 and x<10 처럼 범위를 붙이면 기기와 같은 답이 나옵니다.',
    shadow: n => `${n.name}에 저장된 값이 있습니다. 여기서는 미지수로 보고 풀었지만, 실제 계산기에서는 저장된 값이 먼저 들어가 답이 틀어질 수 있습니다. 미지수는 저장하지 않은 이름으로 쓰거나 DelVar ${n.name} 로 지우세요.`,
  };

  function build() {
    el = document.createElement('section'); el.id = 'calc'; el.className = 'calc'; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '계산기');
    const key = ([k, t, o = {}]) => `<button data-c="key" data-v="${k}" class="${o.cls || ''}"${o.w ? ` style="grid-column:span ${o.w}"` : ''}${o.label ? ` aria-label="${o.label}" title="${o.label}"` : ''}${o.cls === 'm' ? ' aria-pressed="false"' : ''}>${o.c ? `<small class="c">${o.c[1]}</small>` : ''}${o.s ? `<small class="s">${o.s[1]}</small>` : ''}<span>${t}</span></button>`;
    el.innerHTML = `<header class="calc-top"><b>계산기</b><button data-c="angle" aria-label="각도 단위. 누르면 바뀝니다"></button><button data-c="mode" aria-label="계산 방식. 누르면 바뀝니다"></button><button data-c="digits" aria-label="보이는 자릿수"></button><span class="calc-gap"></span><button class="x" data-c="fold" aria-label="자판 접기"></button><button class="x" data-c="close" aria-label="계산기 닫기">×</button></header>
      <div class="calc-hist" tabindex="0" aria-label="계산 기록"></div>
      <p class="calc-msg" role="status" hidden></p>
      <div class="calc-line"><input class="calc-in" type="text" inputmode="none" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="식 넣는 줄"></div>
      <div class="calc-seq" hidden></div>
      <div class="calc-warn" role="status" hidden></div>
      <div class="calc-pad"><div class="calc-keys">${KEYS.map(key).join('')}</div>
      <div class="calc-abc">${[...'abcdefghijklmnopqrstuvwxyz_'].map(c => `<button data-c="ch" data-v="${c}">${c}</button>`).join('')}<button data-c="ch" data-v=" " aria-label="띄어쓰기" title="띄어쓰기">␣</button></div>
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
    hist.scrollTop = hist.scrollHeight; mods(); drawWarn();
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
  function enter(approx, why) {
    let src = inp.value.trim();
    if (!src) { const last = st.hist[st.hist.length - 1]; if (!last) { say('식을 먼저 넣으세요.'); return; } src = last.e; }
    const r = C.run(src, S, { approx });
    if (r.err) { say(r.err, r.ti); if (Number.isInteger(r.at)) inp.setSelectionRange(r.at, r.at); focusIn(); return; }
    const notes = r.notes.map(n => NOTE[n.k]?.(n)).filter(Boolean); if (why) notes.push(why);
    if (r.exact && !approx && S.mode !== 'approx' && st.tipped < 6) { st.tipped++; notes.push('CAS 기종은 정수만 넣으면 분수, √, π가 든 정확한 값으로 답합니다. 소수로 보려면 ctrl을 누른 다음 enter를 누릅니다. 수에 소수점을 찍어 넣어도(예: 3.) 소수로 나옵니다.'); }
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
    menu: () => show('menu', `${head('menu')}${MENU.map(([g, l]) => `<h4>${g}</h4><ul>${l.map(([n, t, v]) => `<li><button data-c="${v[0] === '!' ? 'do' : 'ins'}" data-v="${esc(v[0] === '!' ? v.slice(1) : v)}"><span>${esc(t)}</span><small>menu ${n}</small></button></li>`).join('')}</ul>`).join('')}
      <h4>이 앱에서만</h4><ul><li><button data-c="do" data-v="reset"><span>시험장처럼 모두 초기화</span><small>기록, 변수, 설정을 지우고 RAD · Auto · Float 6으로</small></button></li></ul>
      <p class="calc-note">menu 뒤의 번호는 CX II CAS(OS 5.4)에서 이어서 누르는 글쇠입니다. OS 버전에 따라 다를 수 있으니 기기 화면에서 한 번 확인하세요.</p>`),
    cat: () => show('cat', `${head('catalog')}<ul>${CATALOG.map(([v, s, d]) => `<li><button data-c="ins" data-v="${esc(v)}"><span>${esc(s)}</span>${d ? `<small>${esc(d)}</small>` : ''}</button></li>`).join('')}</ul>`),
    vars: () => { const l = [...S.vars].sort((a, b) => a[0].localeCompare(b[0])); show('vars', `${head('저장된 변수')}${l.length ? `<ul>${l.map(([k, v]) => `<li><button data-c="ins" data-v="${esc(C.isF(v) ? k + '(' : k)}"><span>${esc(C.isF(v) ? `${k}(${v.f.join(',')})` : k)}</span><small>${esc(C.isF(v) ? '함수' : C.text(v, S))}</small></button></li>`).join('')}</ul>` : '<p class="calc-note">저장된 변수가 없습니다. 값 뒤에 ctrl, var를 차례로 누르고 이름을 넣으면 저장됩니다(예: 703.717→a1).</p>'}`); },
    digits: () => show('digits', `${head('보이는 자릿수')}<div class="calc-pal">${DIGITS.map(([k, n]) => `<button data-c="setd" data-v="${k}${n}" aria-pressed="${S.digits.k === k && S.digits.n === n}">${dname({ k, n })}</button>`).join('')}</div><p class="calc-note">기기에서는 home, 5, 2를 차례로 눌러 Display Digits에서 고릅니다. 초기화한 기기는 Float 6입니다.</p>`),
    matrix: () => show('matrix', `${head('행렬 만들기')}${stepper('mr', 2, '행')}${stepper('mc', 2, '열')}<div class="calc-pal"><button data-c="do" data-v="putmatrix" class="go">넣기</button></div><p class="calc-note">칸은 tab으로 옮겨 가며 채웁니다.</p>`),
    sys: () => show('sys', `${head('연립방정식')}${stepper('se', 2, '식의 수')}<div class="calc-pal"><button data-c="do" data-v="putsys" class="go">넣기</button></div><p class="calc-note">solve로 풉니다. 일차식이 아니어도 되고, 문자가 남아도 됩니다. 미지수 이름은 x, y, z 순서로 들어가며 넣은 뒤에 고쳐도 됩니다.</p>`),
    linsys: () => show('linsys', `${head('일차 연립방정식')}${stepper('le', 2, '식의 수')}<div class="calc-pal"><button data-c="do" data-v="putlinsys" class="go">넣기</button></div><p class="calc-note">미지수 이름은 x, y, z 순서로 들어갑니다. 넣은 뒤에 고쳐도 됩니다.</p>`),
  };
  const UNK = ['x', 'y', 'z', 'u', 'v', 'w'];
  const DO = {
    matrix: () => POPS.matrix(), linsys: () => POPS.linsys(), sys: () => POPS.sys(),
    putsys() { const n = +q('#calc-se').textContent; hide(); insert(`solve({${Array(n).fill(BOX).join(',')}},{${UNK.slice(0, n).join(',')}})`); },
    putmatrix() { const r = +q('#calc-mr').textContent, c = +q('#calc-mc').textContent; hide(); insert(`[${Array.from({ length: r }, () => Array(c).fill(BOX).join(',')).join(';')}]`); },
    putlinsys() { const n = +q('#calc-le').textContent; hide(); insert(`linSolve({${Array(n).fill(BOX).join(',')}},{${UNK.slice(0, n).join(',')}})`); },
    clearaz() { hide(); enterText('ClearAZ'); },
    clearhist() { hide(); st.hist = []; draw(); keep(); focusIn(); },
    reset() { hide(); S = C.newState(); st.hist = []; st.tipped = 0; inp.value = ''; seq = null; lines = null; drawSeq(); say(''); draw(); keep(); focusIn(); },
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
      case 'step': { const o = q('#calc-' + v.slice(0, 2)), lim = v.startsWith('le') || v.startsWith('se') ? [2, 6] : [1, 6]; o.textContent = Math.max(lim[0], Math.min(lim[1], +o.textContent + (v.endsWith('+') ? 1 : -1))); return; }
      case 'paste': { const h = st.hist[+v.slice(1)]; if (h) insert(v[0] === 'e' ? h.e : wrap(h.r)); return; }
      case 'angle': S.angle = S.angle === 'RAD' ? 'DEG' : 'RAD'; draw(); keep(); return focusIn();
      case 'mode': S.mode = S.mode === 'approx' ? 'auto' : 'approx'; draw(); keep(); return focusIn();
      case 'digits': return popKind === 'digits' ? hide() : (st.fold && (st.fold = false, draw()), POPS.digits());
      case 'setd': S.digits = { k: v.replace(/\d+/, ''), n: +v.replace(/\D+/, '') }; hide(); draw(); keep(); return focusIn();
      case 'fold': st.fold = !st.fold; hide(); draw(); keep(); place(); return;
      case 'close': return close();
      case 'next': return next();
      case 'delstale': return delStale(v);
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
  let seq = null, lines = null;                                                        // lines: 힌트나 팁에서 넣은 줄들과 지금 자리 (한 줄짜리도 든다)
  /* 지금 넣는 줄부터 끝까지, 줄이 문자나 미지수로 쓰는 이름 가운데 앞에서 저장한 값이나 함수가 남아 있는 것.
     이 줄들이 스스로 저장하는 이름(→)은 저장한 줄 다음부터는 빼고 본다 */
  function stale() {
    if (!lines || !S) return []; const def = new Set(), out = [];
    lines.list.forEach((l, i) => {
      const n = C.names(l);
      if (i >= lines.at) for (const x of n.use) { if (def.has(x) || out.includes(x)) continue; if (S.vars.has(x)) out.push(x); }
      for (const x of n.def) def.add(x);
    });
    return out;
  }
  function drawWarn() {
    const b = el?.querySelector('.calc-warn'); if (!b) return;
    const l = stale(); b.hidden = !l.length; if (!l.length) { b.innerHTML = ''; return; }
    const cmd = 'DelVar ' + l.join(',');
    b.innerHTML = `<span><b>${esc(l.join(', '))}</b>에 앞에서 저장한 값이 남아 있습니다. 이 줄은 그 이름을 문자나 미지수로 쓰므로, 실제 계산기에서는 저장한 값이 먼저 들어가 답이 달라집니다. 먼저 지우세요.</span><button data-c="delstale" data-v="${esc(cmd)}">${esc(cmd)}</button>`;
  }
  function delStale(cmd) { const t = inp.value; enterText(cmd); if (!inp.value) { inp.value = t; inp.setSelectionRange(t.length, t.length); } drawWarn(); focusIn(); }   // 지우는 줄을 기록에 남기고, 넣으려던 줄은 그대로 둔다
  function drawSeq() {
    drawWarn();
    const b = el?.querySelector('.calc-seq'); if (!b) return;
    b.hidden = !seq; if (!seq) { b.innerHTML = ''; return; }
    const n = seq.list.length, last = seq.at >= n - 1;
    b.innerHTML = `<span>차례로 넣는 줄 ${seq.at + 1} / ${n}</span>${last ? '<span>마지막 줄입니다</span>' : '<button data-c="next">다음 줄 넣기</button>'}`;
  }
  function next() {
    if (!seq || seq.at >= seq.list.length - 1) return;
    if (inp.value.trim() === seq.list[seq.at]) {                                       // 앞줄을 아직 계산하지 않았으면 먼저 계산한다. 오류가 나면 멈춘다
      let why = '';
      const ap = !!seq.ap?.[seq.at];                                                   // 팁에서 ctrl 다음 enter로 넣으라고 한 줄
      if (!ap && seq.dec && S.mode !== 'approx') { const p = C.run(inp.value, C.load(C.dump(S))); if (!p.err && p.exact) why = `기기에서 enter만 누르면 ${p.text.length > 44 ? p.text.slice(0, 42) + '…' : p.text} 꼴로 나옵니다. 여기서는 ctrl+enter로 소수로 계산했습니다.`; }
      enter(ap || !!why, why); if (inp.value.trim()) return;
    }
    seq.at++; if (lines) lines.at = seq.at; const s = seq; open(s.list[s.at]); seq = s; drawSeq(); if (s.ap?.[s.at]) say(AP_TIP);
  }
  const AP_TIP = '이 줄은 ctrl을 누른 다음 enter를 눌러 소수로 봅니다.';
  function put(t, list, at, dec, ap) { open(t); seq = Array.isArray(list) && list.length > 1 && at >= 0 ? { list: list.slice(), at, dec: !!dec, ap: Array.isArray(ap) ? ap.slice() : null } : null; lines = seq ? { list: seq.list, at } : { list: [t], at: 0 }; drawSeq(); if (Array.isArray(ap) && ap[Math.max(0, at)]) say(AP_TIP); }   // dec: 힌트의 줄. 값이 분수나 π로 나오면 소수로 계산해 준다
  function close() { if (!el || el.hidden) return; hide(); keep(); seq = null; lines = null; drawSeq(); el.hidden = true; inp.blur(); }
  return { open, close, toggle: () => el && !el.hidden ? close() : open(), put, on: () => !!el && !el.hidden, run: (src, opt) => { if (!S) restore(); return C.run(src, S, opt); }, core: C };
})();
