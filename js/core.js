'use strict';
/* 도구, 일정, 문제 목록, 저장, 오늘 계획 */

const home = window.HOME || null;                             // 홈 화면 앱이면 있고, claude.ai 안에서는 없다
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* 글 속의 M_p, y_{max} 같은 아래첨자를 살린다 */
const sx = s => esc(s).replace(/_\{([^}]+)\}|_([A-Za-z0-9]+)/g, (_, a, b) => `<sub>${a || b}</sub>`);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const pad = (n, w = 2) => String(n).padStart(w, '0');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const shuffle = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const LS = {
  get(k, d) { try { const v = localStorage.getItem('kse.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { v == null ? localStorage.removeItem('kse.' + k) : localStorage.setItem('kse.' + k, JSON.stringify(v)); return true; } catch { return false; } },
};
const tex = (s, big) => { try { return katex.renderToString(s, { displayMode: !!big, throwOnError: false, strict: false, trust: false }); } catch { return esc(s); } };

/* 날짜는 모두 이 기기의 날짜, 'yyyy-mm-dd' */
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => ymd(new Date());
const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return ymd(d); };
const gap = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
const kDay = s => { const d = toDate(s); return `${d.getMonth() + 1}월 ${d.getDate()}일`; };
const kWeek = s => '일월화수목금토'[toDate(s).getDay()] + '요일';
const kWhen = s => { const n = gap(today(), s); return n <= 0 ? '오늘' : n === 1 ? '내일' : n < 7 ? `${n}일 뒤` : kDay(s); };
const kTime = m => m < 60 ? `${m}분` : `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ''}`;
const mmss = s => `${pad(Math.floor(s / 60))}:${pad(Math.floor(s % 60))}`;

const ICONS = {
  today: 'M12 2.5v10m-3.5-3.5L12 12.5 15.5 9M2.5 15.5h19M5.5 15.5 3 20.5h5zM18.5 15.5 16 20.5h5z',
  theory: 'M4 4.5h16v15H4zM7.5 9.5h9M7.5 9.5q4.5 8 9 0',
  problems: 'M6 3h8.5L19 7.5V21H6zM14 3v5h5M9 12.5h7M9 16.5h5',
  wrong: 'M20 12a8 8 0 1 1-2.5-5.8M20 3v5h-5',
  progress: 'M5 20v-8M12 20V5M19 20v-5',
  back: 'M14.5 5.5 8 12l6.5 6.5', next: 'M9.5 5.5 16 12l-6.5 6.5', check: 'M5 12.5l4.5 4.5L19 7.5', x: 'M6 6l12 12M18 6 6 18',
  camera: 'M4 8h3.5L9 5.5h6L16.5 8H20v11H4zM12 16.5a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z',
  play: 'M8 5.5v13l10.5-6.5z', pause: 'M8 6v12M16 6v12', plus: 'M12 5v14M5 12h14',
  pen: 'M4 20l1.3-5L16.4 3.9a2 2 0 0 1 2.8 0l.9.9a2 2 0 0 1 0 2.8L9 18.7zM14.3 6l3.7 3.7', line: 'M4.5 19.5l15-15', eraser: 'M9 19.5 3.9 14.4a1.7 1.7 0 0 1 0-2.4l8.2-8.2a1.7 1.7 0 0 1 2.4 0l5.6 5.6a1.7 1.7 0 0 1 0 2.4L12 19.5zM7.6 8.5l7.8 7.8M12 19.5h8.5',
  undo: 'M8.5 6 4 10.5 8.5 15M4 10.5h10a5 5 0 0 1 0 10h-3', redo: 'M15.5 6 20 10.5 15.5 15M20 10.5H10a5 5 0 0 0 0 10h3', more: 'M5 12h.01M12 12h.01M19 12h.01',
  share: 'M12 14.5V3m-4 3.8L12 3l4 3.8M8 10H5.5v11h13V10H16',
  calc: 'M6 3h12v18H6zM9 7h6M9 11.5h.01M12 11.5h.01M15 11.5h.01M9 14.7h.01M12 14.7h.01M15 14.7h.01M9 17.9h.01M12 17.9h.01M15 17.9h.01',
};
const ico = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[n]}"/></svg>`;

/* ── 단원과 일정 ── */
const CH = {
  '2-1': '축하중', '2-2': '전단', '2-3': '비틀림', '2-4': '굽힘', '2-5': '응력과 변형률', '2-6': '평면응력', '2-7': '단면의 성질',
  '3-1': '보', '3-2': '골조', '3-3': '트러스', '3-4': '케이블', '3-5': '아치', '3-6': '이동하중',
  '4-1': '구조동역학', '4-2': '소성해석', '4-3': '안정론', '4-4': 'TI-nspire 계산기',
};
const ORDER = Object.keys(CH);
const PARTS = [['재료역학', ORDER.slice(0, 7)], ['구조기본', ORDER.slice(7, 13)], ['구조응용', ORDER.slice(13)]];
const MORE = { rc: '철근콘크리트', st: '강구조·합성', ld: '하중·내진·내풍', fd: '기초·지반', pl: '구조계획·시공', tm: '1교시 용어' };
const chName = c => CH[c] || TERM_GROUPS[c] || MORE[c] || '';

/* 일정은 data/plan.js에 있다. 홈 화면 앱은 비공개 저장소에 둔 내 일정을 먼저 쓴다 */
const { PHASES, PHASES2, EXAMS } = home?.plan || PLAN;
for (const p of PHASES) if (p.p != null) p.c = PARTS[p.p][1];
const nextExam = () => EXAMS.find(e => e.d >= today()) || null;

/* ── 카드와 문제 ── */
CARDS.forEach(k => { k.key = `${k.c}_${k.id}`; });           // b1과 B1이 섞이지 않게 단원 번호를 붙인다
TERMS.forEach(k => { k.key = k.id; k.term = true; });
const CARD = new Map([...CARDS, ...TERMS].map(k => [k.key, k]));
const picture = k => FIG.svg(k.g(), k.t);
const cardsIn = c => (c[0] === 'W' ? TERMS : CARDS).filter(k => k.c === c);

/* 정석 스캔. 여러 쪽이 한 그림에 붙어 있어 볼 자리를 주소 끝의 #xywh=왼쪽,위,폭,높이 로 함께 적는다 */
const cutOf = ([g, y, w, h]) => `s/${pad(g, 3)}.webp#xywh=0,${y},${w},${h}`;
const SHEET = n => PAGE[n] ? cutOf(PAGE[n]) : '';
const probImg = p => { if (p.core) return `q/${pad(p.i, 3)}.webp`; const [n, x, y, w, h] = CUT[p.i], [g, top] = PAGE[n]; return `s/${pad(g, 3)}.webp#xywh=${x},${top + y},${w},${h}`; };
const boxOf = u => u.match(/#xywh=(\d+),(\d+),(\d+),(\d+)$/)?.slice(1).map(Number);
/* 홈 화면 앱에서는 그림이 이 기기의 저장소에 있어 읽어 올 때까지 빈 자리를 보여 준다 */
const src = u => home ? home.src(u) : u;
const hole = (u, more = '') => `<span class="wait"${more}>${esc(home.why(u))}</span>`;
const shot = (u, alt = '') => { const s = src(u); return s ? `<img src="${esc(s)}" alt="${esc(alt)}" loading="lazy">` : hole(u); };
function pic(u, alt = '', cls = '') {
  const b = boxOf(u), at = src(u.split('#')[0]);
  if (!at) return `<span class="pic ${cls}">${hole(u.split('#')[0], b ? ` style="aspect-ratio:${b[2]}/${b[3]}"` : '')}</span>`;
  if (!b) return `<img class="pic ${cls}" src="${esc(at)}" alt="${esc(alt)}">`;
  const [x, y, w, h] = b, pc = (a, z) => (a / z * 100).toFixed(3) + '%';
  return `<span class="pic crop ${cls}"${alt ? ` role="img" aria-label="${esc(alt)}"` : ''} style="aspect-ratio:${w}/${h}"><img src="${esc(at)}" alt="" style="width:${pc(SHEET_W, w)};left:${pc(-x, w)};top:${pc(-y, h)}"></span>`;
}
const srcName = q => {
  const r = q.slice(1).split('-');
  if (q[0] === '기') return `기술고시 20${r[0]}년 ${r[1]} ${r[2]}번`;
  return `${q[0] === '건' ? '건축구조기술사' : '토목구조기술사'} ${r[0]}회 ${r[1]}교시 ${r[2]}번`;
};
const PROBS = PROBLEMS.map((r, i) => ({ i, key: 'p' + pad(i, 3), c: r[0], kind: r[1][0], a: r[2], b: r[3], t: r[4], core: !!r[5], img: !!r[6], src: srcName(r[1]), head: `${r[1][0] === '기' ? '기술고시' : r[1][0] === '건' ? '건축구조기술사' : '토목구조기술사'} | ${r[1].slice(1)}` }));
const PROB = new Map(PROBS.map(p => [p.key, p]));
const coreIn = c => PROBS.filter(p => p.c === c && p.core);

/* 채점 기준 */
const RUBRIC = {
  P: [['model', '가정과 풀이 과정', 50], ['calc', '계산', 30], ['unit', '단위와 그림', 10], ['concl', '결론', 10]],
  T: [['def', '정의', 30], ['key', '핵심 키워드', 40], ['fig', '그림', 20], ['use', '적용과 결론', 10]],
};
const CAUSES = ['개념', '식', '계산', '단위', '시간'];
const PASS = 70;

/* 풀 것 하나를 같은 모양으로: 정석 문제, 내가 올린 문제, 1교시 용어 */
function itemOf(key) {
  const p = PROB.get(key);
  if (p) {
    const pages = []; for (let n = p.a; n <= p.b; n++) if (PAGE[n]) pages.push(n);
    return { key, t: p.t, src: p.src, head: p.head, c: p.c, page: `정석 ${p.a}쪽`, imgs: p.img ? [probImg(p)] : [], sols: pages.map(SHEET), where: pages.length > 1 ? `${p.a}~${pages.at(-1)}쪽` : `${p.a}쪽`, limit: 25, rub: 'P', ink: true };
  }
  if (key.startsWith('my_')) {
    const m = D.myq.get(key.slice(3)); if (!m) return null;
    return { key, t: m.t || '제목 없는 문제', src: m.src || '내가 올린 문제', c: m.c, page: '', imgs: (m.imgs || []).map(blobUrl), sols: (m.sols || []).map(blobUrl), where: '', limit: m.lim || 25, rub: m.c === 'tm' ? 'T' : 'P', cond: m.cond, mine: true };
  }
  const k = CARD.get(key);
  if (k && k.term) return { key, t: k.t, src: '1교시 용어', c: k.c, page: '', imgs: [], sols: [], where: '', limit: 10, rub: 'T', term: k };
  return null;
}
const blobUrl = id => home ? `photos/${id}.jpg` : '/_blob/' + encodeURIComponent(id);

/* ── 저장: 먼저 이 기기에 적고, 연결되면 저장소로 올린다 ── */
const COLL = ['cards', 'attempts', 'review', 'myq', 'mycards', 'tests', 'days', 'meta', 'qa', 'hints'];   // qa: 물어본 것과 답, 카드나 문제마다 하나. hints: Claude가 만들어 준 단계별 힌트
const D = {}, onServer = {}, synced = new Set();
const C = { db: undefined, assets: undefined, sample: undefined, maxImg: 0, err: '', late: false };   // undefined 확인 중, null 없음
let pend = LS.get('pend', []);
{
  const old = home ? {} : LS.get('data', {});                // 홈 화면 앱의 기록은 home.js가 채운다
  for (const c of COLL) { D[c] = new Map(Object.entries(old[c] || {})); onServer[c] = new Set(); }
  overlay();
}
function overlay(only) {
  for (const q of pend) if (!only || q.c === only) q.op === 'del' ? D[q.c].delete(q.id) : D[q.c].set(q.id, { ...D[q.c].get(q.id), ...q.data });
}
let keepT = 0;
function keep() {
  LS.set('pend', pend.map(({ c, id, op, data }) => ({ c, id, op, data })));
  if (home) return;
  clearTimeout(keepT);
  keepT = setTimeout(() => LS.set('data', Object.fromEntries(COLL.map(c => [c, Object.fromEntries(D[c])]))), 400);
}
function put(c, id, data) {
  D[c].set(id, { ...D[c].get(id), ...data });
  const q = pend.find(x => x.c === c && x.id === id && x.op === 'put' && !x.busy);
  q ? Object.assign(q.data, data) : pend.push({ c, id, op: 'put', data: { ...data } });
  keep(); changed(); flush();
}
function drop(c, id) {
  D[c].delete(id);
  pend = pend.filter(x => x.busy || x.c !== c || x.id !== id);
  pend.push({ c, id, op: 'del' });
  keep(); changed(); flush();
}
let sending = false, tries0 = 0;
async function flush() {
  if (home) return home.push();
  if (sending || !C.db) return;
  sending = true;
  try {
    for (let q; (q = pend.find(x => synced.has(x.c)));) {
      q.busy = true;
      const ref = C.db.collection(q.c).doc(q.id);
      try {
        if (q.op === 'del') { await ref.delete(); onServer[q.c].delete(q.id); }
        else {
          if (onServer[q.c].has(q.id)) await ref.update(q.data); else await ref.set(q.data);
          onServer[q.c].add(q.id);
        }
        pend.splice(pend.indexOf(q), 1); tries0 = 0; if (C.err) { C.err = ''; changed(); }
        keep();
      } catch (e) {
        q.busy = false;
        const gone = e?.code === 'invalid_argument' && onServer[q.c].has(q.id);
        if (gone && !q.again) { q.again = true; onServer[q.c].delete(q.id); q.data = { ...D[q.c].get(q.id) }; continue; }   // 다른 기기에서 지워진 문서
        C.err = e?.code || 'unavailable'; changed();
        if (C.err !== 'revoked' && C.err !== 'quota_exceeded' && tries0++ < 6) setTimeout(flush, 2000 * 2 ** tries0 + Math.random() * 800);
        break;
      }
    }
  } finally { sending = false; }
}
function subscribe(db) {
  C.db = db;
  const slow = setTimeout(() => { C.late = true; changed(); }, 10000);
  for (const c of COLL) {
    db.collection(c).onSnapshot(snap => {
      const sure = !snap.metadata.fromCache;
      if (!sure && D[c].size) return;                        // 확인되지 않은 옛 사본으로 덮지 않는다
      D[c] = new Map(snap.docs.map(d => [d.id, d.data()]));
      if (sure) { synced.add(c); onServer[c] = new Set(D[c].keys()); }
      overlay(c); keep(); changed();
      if (synced.size === COLL.length) { clearTimeout(slow); C.late = false; }
      if (sure) flush();
    }, e => { clearTimeout(slow); C.err = e?.code || 'unavailable'; changed(); });
  }
}
function saveNote() {
  if (home) return home.note();
  if (C.err === 'quota_exceeded') return '저장 공간이 가득 찼습니다. 새 기록은 이 기기에만 남습니다.';
  if (C.db === null) return '저장소에 연결되지 않아 이 기기에만 저장하고 있습니다. 다음에 연결되면 자동으로 올립니다.';
  if (C.err) return '저장소 연결이 끊겼습니다. 기록은 이 기기에 남아 있고, 다음에 열 때 자동으로 올립니다.';
  if (C.late && synced.size < COLL.length) return '저장소 응답을 기다리고 있습니다. 기록은 이 기기에 먼저 남깁니다.';
  return '';
}

/* ── 기록에서 뽑아 쓰는 값 ── */
let TRY = new Map();
function reindex() {
  TRY = new Map();
  for (const [id, a] of D.attempts) { const l = TRY.get(a.k); l ? l.push({ id, ...a }) : TRY.set(a.k, [{ id, ...a }]); }
  for (const l of TRY.values()) l.sort((x, y) => y.at - x.at);
}
const triesOf = k => TRY.get(k) || [];
const lastTry = k => triesOf(k)[0] || null;
const firstDay = k => triesOf(k).at(-1)?.day || '';
const learned = k => !!D.cards.get(k)?.first;
const isDue = k => { const d = D.cards.get(k); return !!d?.first && d.due <= today() && d.last !== today(); };

function chStat(c) {
  const cs = cardsIn(c), ps = coreIn(c), tried = ps.filter(p => lastTry(p.key));
  const tests = [...D.tests.values()].filter(t => t.c === c).sort((a, b) => b.at - a.at);
  return {
    cards: cs.length, learned: cs.filter(k => learned(k.key)).length, core: ps.length, tried: tried.length,
    avg: tried.length ? Math.round(tried.reduce((s, p) => s + lastTry(p.key).score, 0) / tried.length) : null,
    test: tests[0] || null, passed: tests.some(t => t.score >= PASS),
  };
}
const chDone = c => { const s = chStat(c); return s.learned === s.cards && s.tried === s.core; };
function curCh() {
  const s = D.meta.get('settings')?.cur;
  return s && CH[s] && !chDone(s) ? s : ORDER.find(c => !chDone(c)) || ORDER[0];
}
function phaseRate(ph) {
  if (!ph.c) return null;
  let n = 0, d = 0; for (const c of ph.c) { const s = chStat(c); n += s.learned + s.tried; d += s.cards + s.core; }
  return d ? n / d : 0;
}
const testReady = () => ORDER.find(c => { if (c === '4-4' || !PROBS.length) return false; const s = chStat(c); return !s.passed && s.learned === s.cards && s.tried >= s.core * .6; }) || null;

/* 오늘 할 일: 저장해 두지 않고 기록에서 매번 다시 만든다 */
function plan() {
  const t = today(), w = toDate(t).getDay(), extra = D.days.get(t)?.extra || 0;
  const from = ORDER.indexOf(curCh()), seq = [...ORDER.slice(from), ...ORDER.slice(0, from)];
  const tDone = [...D.tests.values()].find(x => x.day === t), tTodo = w % 6 === 0 && !tDone ? testReady() : null;   // 단원 시험은 토요일과 일요일
  const nCard = (w % 6 ? 2 : 1) + extra, nProb = (w ? 2 : tDone || tTodo ? 3 : 4) + extra;

  /* 역학 카드는 문제를 풀고 있는 단원과 그다음 단원까지만 미리 보고, 남는 자리는 용어 카드로 채운다 */
  const cDone = CARDS.filter(k => D.cards.get(k.key)?.first === t), wDone = TERMS.filter(k => D.cards.get(k.key)?.first === t);
  const newIn = l => l.flatMap(c => cardsIn(c).filter(k => !learned(k.key))), wAll = TERMS.filter(k => !learned(k.key));
  const room = Math.max(0, nCard + 1 - cDone.length - wDone.length), forW = !wDone.length && wAll.length ? 1 : 0;
  let cTodo = newIn(seq.slice(0, 2)).slice(0, Math.max(0, room - forW));
  const wTodo = wAll.slice(0, room - cTodo.length);
  if (cTodo.length + wTodo.length < room) cTodo = newIn(seq).slice(0, room - wTodo.length);

  const isProb = k => PROB.has(k) || k.startsWith('my_');
  const pDone = [...TRY.keys()].filter(k => isProb(k) && firstDay(k) === t);
  const mine = [...D.myq.keys()].map(id => 'my_' + id).filter(k => !lastTry(k));
  const fresh = [...seq.flatMap(c => coreIn(c)), ...PROBS.filter(p => !p.core && p.kind === '건' && p.img)].filter(p => !lastTry(p.key)).map(p => p.key);
  const pTodo = [...mine, ...fresh].slice(0, Math.max(0, nProb - pDone.length));

  const due = [], again = [];
  for (const [k, d] of D.cards) if (d.first && d.first !== t && CARD_OR_MINE(k)) d.last === t ? again.push(k) : d.due <= t && due.push([d.due, 'card', k]);
  for (const [k, d] of D.review) if (d.from !== t && itemOf(k)) d.last === t ? again.push(k) : !d.done && d.due <= t && due.push([d.due, 'solve', k]);
  due.sort((a, b) => (a[1] === b[1] ? a[0].localeCompare(b[0]) : a[1] === 'solve' ? 1 : -1));
  /* 며칠 쉬어도 복습이 한꺼번에 쏟아지지 않게 하루 몫을 정해 둔다. 오래된 것부터 나온다 */
  const rest = Math.min(20, due.filter(x => x[1] === 'card').length + again.filter(k => D.cards.get(k)?.last === t).length) * 2 + (cDone.length + cTodo.length) * 15 + (wDone.length + wTodo.length) * 10 + nProb * 30 + (tDone || tTodo ? 50 : 0);
  const cap = { card: 20, solve: Math.max(w % 6 ? 3 : 4, Math.floor(((w % 6 ? 180 : 260) - rest) / 20)) + extra }, used = { card: 0, solve: again.filter(k => D.review.get(k)?.last === t).length }, wait = [];
  for (let i = 0; i < due.length; i++) if (++used[due[i][1]] > cap[due[i][1]]) wait.push(...due.splice(i--, 1));

  const left = due.reduce((s, x) => s + (x[1] === 'card' ? 2 : 20), 0) + cTodo.length * 15 + pTodo.length * 30 + wTodo.length * 10 + (tTodo ? 50 : 0);
  const dueC = due.filter(x => x[1] === 'card').map(x => x[2]), dueP = due.filter(x => x[1] === 'solve').map(x => x[2]);
  const agC = again.filter(k => D.cards.get(k)?.last === t), agP = again.filter(k => D.review.get(k)?.last === t && lastTry(k));
  const done = (agC.length && !dueC.length ? 1 : 0) + agP.length + cDone.length + wDone.length + pDone.length + (tDone ? 1 : 0);
  const todo = (dueC.length ? 1 : 0) + dueP.length + cTodo.length + wTodo.length + pTodo.length + (tTodo ? 1 : 0);
  return { t, w, extra, due, dueC, dueP, agC, agP, wait, again, cDone, cTodo, wDone, wTodo, pDone, pTodo, tDone, tTodo, left, done, todo };
}
const CARD_OR_MINE = k => CARD.has(k) || (k.startsWith('my_') && D.mycards.has(k.slice(3)));

/* 복습 간격(일) */
const STEP_CARD = [1, 3, 8, 20, 50], STEP_PROB = [1, 3, 7, 14, 30];
function rateCard(key, good) {
  const t = today(), d = D.cards.get(key) || {};
  if (d.last === t && d.first) {                              // 같은 날 다시 눌러도 단계가 두 번 오르지 않는다
    const s = good ? Math.max(d.s, d.p ?? 0) : 0;
    put('cards', key, { s, due: addDays(t, STEP_CARD[s]) }); return addDays(t, STEP_CARD[s]);
  }
  const s = !d.first || !good ? 0 : Math.min((d.s ?? 0) + 1, STEP_CARD.length - 1), due = addDays(t, STEP_CARD[s]);
  put('cards', key, { first: d.first || t, last: t, p: s, s, due, n: (d.n || 0) + 1 });
  return due;
}
/* hr: 이번에 본 힌트의 몫(0~1). 절반 넘게 보고 풀었으면 점수와 상관없이 내일 다시, 조금 봤으면 간격을 늘리지 않는다 */
function rateProb(key, score, hr = 0) {
  const t = today(), d = D.review.get(key);
  if (score < PASS || hr > .5) { put('review', key, { from: d?.from || t, last: t, s: 0, due: addDays(t, 1), done: false, score, aid: score >= PASS }); return addDays(t, 1); }
  if (hr > 0 && (!d || d.done)) { put('review', key, { from: t, last: t, s: 1, due: addDays(t, STEP_PROB[1]), done: false, score, aid: true }); return addDays(t, STEP_PROB[1]); }
  if (!d || d.done) return null;
  const s = hr > 0 || (d.last === t && d.from !== t) ? d.s : d.s + 1;
  if (s >= STEP_PROB.length) { put('review', key, { last: t, done: true, score }); return null; }
  put('review', key, { last: t, s, due: addDays(t, STEP_PROB[s]), score, aid: hr > 0 });
  return addDays(t, STEP_PROB[s]);
}
