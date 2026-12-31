'use strict';
/* 펜으로 쓰기: 애플 펜슬로 쓰고 손가락으로 종이를 넘긴다.
   쓴 것은 획(점들의 줄)으로 이 기기에 남겨 두고, 다 쓰면 쪽마다 그림으로 만들어 돌려준다. */
const PEN = (() => {
  const PW = 1000, PH = 1414;                                  // 한 쪽의 크기. 획의 자리는 이 단위로 적는다
  const HEAD = 96, FOOT = 38, EDGE = 44, NO = 84, ROWS = 22, ROW = (PH - HEAD - FOOT) / ROWS;   // 실제 답안지처럼 22줄
  const Q = 16, MAXP = 12, OUT = 1240, RUB = 13;               // 점 자리는 1/16 단위 정수, 가장 많이 12쪽, 내보낼 그림의 폭, 지우개 반지름
  const COLORS = ['#14161b', '#1746d1', '#d81f14'], CNAME = ['검정', '파랑', '빨강'], WIDTHS = [2.6, 3.8, 5.8], WNAME = ['가는 펜', '보통 펜', '굵은 펜'];
  const SPLIT = [.12, .76], WIDE = 900, NARROW = 600;         // 문제 칸이 화면에서 차지할 수 있는 높이의 비율, 문제 그림의 가장 큰 폭과 줄일 수 있는 폭
  const pref = { c: 0, w: 1, finger: false, split: .5, ...LS.get('pen', {}), tool: 'pen', wide: false };   // 문제를 가린 것은 기억하지 않는다. 열 때마다 문제가 보여야 한다
  const keepPref = () => LS.set('pen', { c: doc?.color != null ? doc.c0 : pref.c, w: pref.w, finger: pref.finger, split: pref.split });
  const idx = LS.get('pens', {});                              // 쓰던 답안의 목록 { 이름: { n 글씨가 있는 쪽 수, at } }

  /* ── 이 기기에 남기기 ── */
  let dbp = null;
  const db = () => dbp ||= new Promise((ok, no) => {
    const r = indexedDB.open('kse-pen', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('d');
    r.onsuccess = () => { const d = r.result; d.onclose = () => { dbp = null; }; d.onversionchange = () => { d.close(); dbp = null; }; ok(d); };
    r.onerror = () => no(r.error);
  }).catch(e => { dbp = null; throw e; });
  async function tx(mode, fn, again) {
    try {
      const d = await db();
      return await new Promise((ok, no) => { const t = d.transaction('d', mode), q = fn(t.objectStore('d')); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error || new Error('idb')); });
    } catch (e) { if (again) throw e; dbp = null; return tx(mode, fn, true); }   // 잠들었다 깨면 연결이 끊겨 있을 때가 있다
  }
  const load = id => tx('readonly', o => {
    const m = o.get(`${id}|m`), p = Array.from({ length: MAXP }, (_, i) => o.get(`${id}|${i}`));
    return { get result() { return m.result ? p.slice(0, m.result.n).map(r => r.result || []) : null; } };
  });
  function drop(id) {
    delete idx[id]; LS.set('pens', idx);
    return tx('readwrite', o => o.delete(IDBKeyRange.bound(`${id}|`, `${id}|\uffff`))).catch(() => {});
  }
  const inked = () => doc.pages.filter(p => p.s.length).length;
  let saveT = 0, waitAt = 0, warned = false;
  function save(now) {
    clearTimeout(saveT); if (!doc) return;
    if (!now) { waitAt ||= Date.now(); saveT = setTimeout(save, Date.now() - waitAt > 4000 ? 0 : 700, true); return; }   // 쉬지 않고 써도 4초에 한 번은 남긴다
    waitAt = 0;
    const d = doc, dirty = d.pages.map((p, i) => p.dirty ? i : -1).filter(i => i >= 0); if (!dirty.length) return;
    const n = inked(); for (const i of dirty) d.pages[i].dirty = false;
    if (!n) { drop(d.id); return; }
    idx[d.id] = { n, at: Date.now() }; LS.set('pens', idx);
    tx('readwrite', o => {
      for (const i of dirty) o.put(d.pages[i].s.map(({ t, c, w, p }) => ({ t, c, w, p })), `${d.id}|${i}`);
      o.put({ n: d.pages.length, at: Date.now() }, `${d.id}|m`);
    }).catch(() => {
      for (const i of dirty) d.pages[i].dirty = true;
      if (!warned) { warned = true; toast('쓴 답안을 이 기기에 남기지 못했습니다. 나가기 전에 답안 완성을 눌러 주세요.'); }
    });
  }

  /* ── 그리기 ── */
  const box = st => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; const p = st.p; for (let i = 0; i < p.length; i += 3) { const x = p[i] / Q, y = p[i + 1] / Q; if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; } return [a, b, c, d]; };
  const wOf = (st, i) => st.t ? st.w : st.w * (.55 + st.p[i * 3 + 2] / 255 * .9);   // 누르는 힘에 따라 굵기가 달라진다. 직선은 한 굵기
  const tone = (g, st) => { g.strokeStyle = g.fillStyle = COLORS[st.c]; g.lineCap = g.lineJoin = 'round'; };
  /* i번 점이 들어왔을 때 굳는 부분: 앞 중점에서 이번 중점까지. 꺾인 자리가 둥글게 이어진다 */
  function seg(g, st, i) {
    const p = st.p, x0 = p[i * 3 - 3] / Q, y0 = p[i * 3 - 2] / Q, mx = (x0 + p[i * 3] / Q) / 2, my = (y0 + p[i * 3 + 1] / Q) / 2;
    g.lineWidth = (wOf(st, i - 1) + wOf(st, i)) / 2; g.beginPath();
    if (i === 1) { g.moveTo(x0, y0); g.lineTo(mx, my); }
    else { g.moveTo((p[i * 3 - 6] / Q + x0) / 2, (p[i * 3 - 5] / Q + y0) / 2); g.quadraticCurveTo(x0, y0, mx, my); }
    g.stroke();
  }
  /* 마지막 중점에서 펜 끝까지. 쓰는 동안에는 덧그림판에만 그리고, 획이 끝나면 종이에 굳힌다 */
  function tail(g, st) {
    const p = st.p, n = p.length / 3, x = p[n * 3 - 3] / Q, y = p[n * 3 - 2] / Q;
    if (n === 1) { g.beginPath(); g.arc(x, y, wOf(st, 0) / 2, 0, 7); g.fill(); return; }
    g.lineWidth = wOf(st, n - 1); g.beginPath(); g.moveTo((p[n * 3 - 6] / Q + x) / 2, (p[n * 3 - 5] / Q + y) / 2); g.lineTo(x, y); g.stroke();
  }
  function stroke(g, st) { tone(g, st); const n = st.p.length / 3; for (let i = 1; i < n; i++) seg(g, st, i); tail(g, st); }
  function sheet(g, pg) {
    g.fillStyle = '#fff'; g.fillRect(0, 0, PW, PH);
    if (pg.bg) { const b = pg.bg, k = Math.min(PW / b.width, PH / b.height), w = b.width * k, h = b.height * k; g.drawImage(b, (PW - w) / 2, (PH - h) / 2, w, h); return; }
    g.strokeStyle = '#c5cee6'; g.lineWidth = 1.4; g.beginPath();
    for (let i = 0; i <= ROWS; i++) { g.moveTo(EDGE, HEAD + ROW * i); g.lineTo(PW - EDGE, HEAD + ROW * i); }
    for (const x of [EDGE, EDGE + NO, PW - EDGE]) { g.moveTo(x, HEAD); g.lineTo(x, PH - FOOT); }
    g.stroke();
  }

  /* ── 화면 ── */
  let el = null, bar, body, side, grip, paper, live, lg, doc = null, cur = null, pan = null, drag = null, pw0 = 0, glide = 0, penAt = 0, lbox = null, tick = 0, io = null, ro = null, rz = 0, busy = false, sideHtml = '', raf = 0, sure = 0;
  const tb = (a, v, label, inner) => `<button class="pen-b" data-p="${a}" data-v="${v}" aria-pressed="false" aria-label="${label}" title="${label}">${inner}</button>`;
  const barHtml = d => `<button class="btn t" data-p="close" aria-label="나가기">${ico('back')}<span>나가기</span></button>
    ${d.clock ? `<button class="pen-clock" data-p="clock" aria-label="걸린 시간. 누르면 멈추거나 이어 갑니다"><output id="penClock">00:00</output><span class="mu">/ ${d.lim}분</span><span class="pen-run"></span></button>` : `<span class="pen-name">${esc(d.title)}</span>`}
    <div class="pen-tools" role="toolbar" aria-label="필기 도구">${tb('tool', 'pen', '펜', ico('pen'))}${tb('tool', 'line', '직선', ico('line'))}${tb('tool', 'erase', '지우개', ico('eraser'))}<i></i>
      ${COLORS.map((c, i) => tb('c', i, CNAME[i], `<b style="background:${c}"></b>`)).join('')}<i></i>
      ${WIDTHS.map((w, i) => tb('w', i, WNAME[i], `<b class="w" style="height:${2 + i * 2}px"></b>`)).join('')}<i></i>
      <button class="pen-b" data-p="undo" aria-label="되돌리기" title="되돌리기">${ico('undo')}</button><button class="pen-b" data-p="redo" aria-label="다시 하기" title="다시 하기">${ico('redo')}</button></div>
    <button class="pen-b" data-a="calc" aria-label="계산기" title="계산기">${ico('calc')}</button>
    <details class="pen-more"><summary class="pen-b" aria-label="더 보기" title="더 보기">${ico('more')}</summary><div class="pen-menu">
      <button data-p="finger" aria-pressed="false">손가락으로 쓰기</button><button data-p="wipe">모두 지우기</button></div></details>
    <button class="btn pen-wide" data-p="wide"></button><button class="btn p" data-p="done">${esc(d.label)}</button>`;

  function build() {
    el = document.createElement('div'); el.id = 'pen'; el.className = 'pen'; el.hidden = true;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
    el.innerHTML = '<div class="pen-bar"></div><div class="pen-body"><aside class="pen-side"></aside><div class="pen-grip" role="separator" aria-orientation="horizontal" tabindex="0"></div><div class="pen-paper" tabindex="-1"></div></div>';
    document.body.append(el);
    bar = el.firstElementChild; body = bar.nextElementSibling; side = $('.pen-side', el); grip = $('.pen-grip', el); paper = $('.pen-paper', el);
    live = document.createElement('canvas'); live.className = 'pen-live'; lg = live.getContext('2d');
    el.addEventListener('click', click);
    paper.addEventListener('pointerdown', down); paper.addEventListener('pointermove', move);
    for (const n of ['pointerup', 'pointercancel']) paper.addEventListener(n, up);
    for (const n of ['wheel', 'keydown']) paper.addEventListener(n, () => { if (doc) doc.aim = null; }, { passive: true });
    side.addEventListener('load', fit, true);                  // 문제 그림이 도착하면 크기를 다시 맞춘다
    grip.addEventListener('pointerdown', gripDown); grip.addEventListener('pointermove', gripMove);
    for (const n of ['pointerup', 'pointercancel']) grip.addEventListener(n, gripUp);
    for (const n of ['touchstart', 'touchmove']) grip.addEventListener(n, e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
    grip.addEventListener('keydown', e => { const d = { ArrowUp: -.04, ArrowDown: .04 }[e.key]; if (d && doc) { e.preventDefault(); pref.split = clamp(side.offsetHeight / body.clientHeight + d, ...SPLIT); fit(); keepPref(); } });
    /* 아이패드: 쓰는 동안 화면이 따라 움직이거나, 글자 인식이나 길게 누르기가 끼어들지 않게 한다 */
    for (const n of ['touchstart', 'touchmove', 'touchend']) paper.addEventListener(n, e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
    for (const n of ['gesturestart', 'gesturechange', 'contextmenu']) el.addEventListener(n, e => e.preventDefault());
    /* 화면 양쪽 가장자리에서 시작한 손길은 뒤로 가기 동작으로 넘어가지 않게 막는다 */
    el.addEventListener('touchstart', e => { const x = e.touches[0]?.clientX; if (e.cancelable && (x < 22 || x > innerWidth - 22) && !e.target.closest('button, summary')) e.preventDefault(); }, { passive: false });
  }

  function addPage(s = []) {
    const i = doc.pages.length, pe = document.createElement('div');
    for (const st of s) { if (!(st.p instanceof Int16Array)) st.p = Int16Array.from(st.p); st.b = box(st); }
    doc.pages.push({ s, bg: doc.bgs?.[i] || null, dirty: false });
    pe.className = 'pen-page'; pe.dataset.n = i; pe.innerHTML = `<canvas></canvas><span class="pen-no">${i + 1}쪽</span>`;
    paper.append(pe); io.observe(pe); return pe;
  }
  /* 그림판은 화면에 보이는 쪽과 그 앞뒤에만 둔다. 아이패드는 그림판에 쓸 수 있는 메모리가 정해져 있다 */
  function paint(i) {
    const pe = paper.children[i], c = pe.firstElementChild, r = Math.min(2, devicePixelRatio || 1), w = Math.round(pe.clientWidth * r); if (!w) return;
    if (c.width !== w) { c.width = w; c.height = Math.round(w * PH / PW); }
    const g = c.getContext('2d'), k = c.width / PW; g.setTransform(k, 0, 0, k, 0, 0);
    sheet(g, doc.pages[i]); for (const st of doc.pages[i].s) if (!st.x) stroke(g, st);
    pe.dataset.on = '1';
  }
  const free = i => { const pe = paper.children[i], c = pe.firstElementChild; c.width = c.height = 0; delete pe.dataset.on; };
  const seen = l => { if (doc) for (const e of l) { const i = +e.target.dataset.n; if (e.isIntersecting) { if (!e.target.dataset.on) paint(i); } else if (e.target.dataset.on && cur?.i !== i) free(i); } };
  const refit = () => { if (!doc || cur || paper.clientWidth === pw0) return; pw0 = paper.clientWidth; for (const pe of paper.children) if (pe.dataset.on) paint(+pe.dataset.n); };

  function sync() {
    if (!doc) return;
    const erase = pref.tool === 'erase', on = (b, v) => b.setAttribute('aria-pressed', v);
    for (const b of bar.querySelectorAll('[data-p=tool]')) on(b, b.dataset.v === pref.tool);
    for (const b of bar.querySelectorAll('[data-p=c]')) on(b, !erase && +b.dataset.v === pref.c);
    for (const b of bar.querySelectorAll('[data-p=w]')) on(b, !erase && +b.dataset.v === pref.w);
    on($('[data-p=finger]', bar), pref.finger); marks();
    const w = $('[data-p=wide]', bar); w.hidden = !doc.left; w.textContent = pref.wide ? `${doc.what} 보기` : `${doc.what} 가리기`;
    el.classList.toggle('wide', pref.wide || !doc.left); el.dataset.tool = pref.tool; grip.setAttribute('aria-label', `${doc.what} 칸의 크기. 손가락으로 끌어서 바꿉니다`);
    refresh();
  }
  function marks() {
    $('[data-p=undo]', bar).disabled = !doc.undo.length; $('[data-p=redo]', bar).disabled = !doc.redo.length;
    $('[data-p=wipe]', bar).textContent = sure ? '한 번 더 누르면 모두 지웁니다' : '모두 지우기';
  }
  /* 위 칸(문제나 풀이)과 시계. 그림이 늦게 도착하면 화면 쪽에서 다시 부른다 */
  function refresh() {
    if (!doc) return;
    if (doc.left) {
      const tabs = doc.tabs ? `<div class="chips" style="margin-bottom:12px">${doc.tabs.map(([v, s]) => `<button class="chip" data-p="tab" data-v="${v}" aria-pressed="${doc.tab === v}">${s}</button>`).join('')}</div>` : '';
      const h = `<div class="pen-q">${tabs}${doc.left(doc.tab)}</div>`; if (h !== sideHtml) side.innerHTML = sideHtml = h;
    }
    fit(); clock();
  }
  /* 문제 칸은 종이 위에 둔다. 문제가 한눈에 들어오게 그림을 칸 높이에 맞춰 줄이고, 칸은 내용보다 커지지 않는다.
     그림이 NARROW보다 작아져야 하면 더 줄이지 않고 칸 안에서 밀어 본다 */
  function fit() {
    const q = side?.firstElementChild, H = body?.clientHeight;
    if (!doc?.left || pref.wide || !q || !H) { place(); return; }
    const cs = getComputedStyle(side), inner = side.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    const room = Math.max(64, Math.min(Math.round(H * clamp(pref.split, ...SPLIT)), H - grip.offsetHeight - 180));
    side.style.maxHeight = room + 'px'; grip.setAttribute('aria-valuenow', Math.round(room / H * 100));
    /* 힌트를 곁에 펴면(.pen-aid) 문제만 줄인다. 넓은 화면에서는 문제 오른쪽에, 좁으면 문제 아래에 둔다 */
    const aid = q.querySelector(':scope > .pen-aid'), big = side.classList.contains('big'), m = aid ? q.querySelector(':scope > .pen-main') : q;
    const two = !!aid && !big && inner >= 880, aw = two ? clamp(Math.round(inner * .4), 320, 460) : 0, free = inner - (two ? aw + 20 : 0);
    const goal = aid && !two ? Math.max(Math.round(room * .5), room - 190) : room;
    if (aid) { q.classList.toggle('two', two); q.style.width = big ? '' : inner + 'px'; aid.style.width = two ? aw + 'px' : ''; aid.style.maxHeight = two ? Math.max(120, room - pad) + 'px' : ''; }
    if (big) m.style.width = Math.max(inner, 1136) + 'px';
    else {
      const most = Math.min(free, WIDE), least = m.querySelector('[data-read]') ? most : Math.min(most, NARROW); let w = most;   // 풀이처럼 길게 읽을 것은 줄이지 않는다
      for (let n = 0; n < 4; n++) {
        m.style.width = w + 'px';
        let p = 0; for (const e of m.querySelectorAll('.pic')) p += e.offsetHeight;
        const all = m.offsetHeight + pad;
        if (all <= goal || !p || w <= least) break;
        w = Math.max(least, Math.min(w - 1, Math.floor(w * (goal - (all - p)) / p)));
      }
    }
    place();
  }
  /* 열었을 때 볼 자리: 새 답안은 첫 줄, 쓰던 답안은 마지막으로 쓴 곳. 문제 그림이 늦게 와서 칸이 커져도 종이에 손을 대기 전까지는 다시 맞춘다 */
  function place() {
    const a = doc?.aim, pe = a && paper.children[a.i]; if (!pe) return;
    const k = pe.clientWidth / PW;
    paper.scrollTop = Math.max(0, Math.round(pe.offsetTop + (a.y == null ? -14 : a.y ? a.y * k - paper.clientHeight * .4 : (HEAD - 26) * k)));
  }
  /* 문제 칸과 종이 사이의 손잡이를 손가락으로 끌어 문제 칸의 크기를 정한다.
     펜은 쓰기만 한다: 손잡이에 닿은 펜은 바로 아래 종이에 쓰려다 조금 높이 닿은 것으로 보고 그 쪽에 획을 시작한다 */
  function gripDown(e) {
    if (!doc || drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if (e.pointerType === 'pen') { e.preventDefault(); down(e, document.elementFromPoint(e.clientX, paper.getBoundingClientRect().top + 1)?.closest?.('.pen-page') || null); return; }
    if (e.pointerType === 'touch' && (cur || Date.now() - penAt < 600)) return;       // 펜을 쥔 손바닥은 못 본 척한다
    e.preventDefault();
    drag = { id: e.pointerId, kind: e.pointerType, y: e.clientY, h: side.offsetHeight, was: pref.split, moved: false };
    try { grip.setPointerCapture(e.pointerId); } catch { /* 이미 떨어진 손가락 */ }
    grip.classList.add('on');
  }
  function gripMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved) { if (Math.abs(e.clientY - drag.y) < 4) return; drag.moved = true; }
    pref.split = clamp((drag.h + e.clientY - drag.y) / body.clientHeight, ...SPLIT); fit();
  }
  function gripUp(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; gripOff();
    if (e.type === 'pointercancel' && d.kind === 'touch') { pref.split = d.was; fit(); } else if (d.moved) keepPref();
  }
  const gripOff = () => { drag = null; grip.classList.remove('on'); };
  function clock() {
    const o = $('#penClock'); if (!o || !doc?.clock) return;
    const s = doc.clock(), run = doc.running(); o.textContent = mmss(s); o.classList.toggle('over', s >= doc.lim * 60);
    o.parentElement.lastElementChild.textContent = run ? '' : s ? '멈춤' : '';
  }

  /* o: { id 남길 이름, title, label 끝내는 단추, left(tab) 위 칸의 내용(data-read가 든 것은 그림을 줄이지 않는다), what 위 칸의 이름, tabs, bg 바탕으로 깔 그림들, color, lim, clock, running, onClock, onInk, onDone(그림들) } */
  async function open(o) {
    if (doc || busy) return; busy = true;
    try {
      if (!el) build();
      const saved = await load(o.id).catch(() => null), bgs = o.bg ? await Promise.all(o.bg.map(b => createImageBitmap(b))) : null;
      doc = { what: '문제', ...o, tab: o.tabs?.[0][0] || '', pages: [], undo: [], redo: [], bgs, max: bgs ? bgs.length : MAXP, c0: pref.c };
      if (o.color != null) pref.c = o.color;
      pref.tool = 'pen'; pref.wide = false; sure = 0; sideHtml = ''; side.textContent = ''; side.classList.remove('big'); side.style.maxHeight = ''; paper.textContent = ''; pw0 = 0; gripOff();
      io = new IntersectionObserver(seen, { root: paper, rootMargin: '70% 0px' });
      const l = bgs ? bgs.map((_, i) => saved?.[i] || []) : (saved || []); while (!bgs && l.length && !l.at(-1).length) l.pop();
      for (const s of l) addPage(s);
      if (!bgs && doc.pages.length < MAXP) addPage();
      bar.innerHTML = barHtml(doc); el.setAttribute('aria-label', o.title);
      el.hidden = false; document.documentElement.classList.add('pen-on'); for (const x of [main, nav]) x.inert = true;
      history.pushState({ pen: 1 }, '');                       // 뒤로 가기는 이 화면만 닫는다. 손바닥이 화면 가장자리를 밀어도 문제 화면에 남는다
      const last = bgs ? 0 : Math.max(0, l.length - 1), ink = bgs ? [] : doc.pages[last].s;
      doc.aim = { i: last, y: bgs ? null : ink.reduce((m, st) => Math.max(m, st.b[3]), 0) };
      sync();
      ro = new ResizeObserver(es => { if (es.some(x => x.target === body)) fit(); clearTimeout(rz); rz = setTimeout(refit, 80); }); ro.observe(paper); ro.observe(body);
      tick = setInterval(clock, 500);
      paper.focus({ preventScroll: true });
      if (doc.left && !LS.get('penTip')) setTimeout(() => { if (doc && LS.set('penTip', 1)) toast(`${doc.what}와 답안지 사이의 손잡이를 손가락으로 끌면 ${doc.what} 칸의 크기가 바뀝니다.`); }, 1200);   // 처음 한 번만 알려 준다
    } catch { doc = null; toast('펜 화면을 열지 못했습니다. 한 번 더 눌러 주세요.'); }
    finally { busy = false; }
  }
  function close() {
    if (!doc) return;
    if (cur) cur.kind === 'touch' && cur.tool !== 'erase' ? abort() : finish();
    cancelAnimationFrame(glide); cancelAnimationFrame(raf); raf = 0; pan = null; gripOff();
    const d = doc, left = inked(); save(true);
    clearInterval(tick); clearTimeout(rz); io.disconnect(); ro.disconnect();
    for (const pe of paper.children) pe.firstElementChild.width = pe.firstElementChild.height = 0;
    live.remove(); live.width = live.height = 0; paper.textContent = ''; side.textContent = ''; sideHtml = '';
    for (const b of d.bgs || []) b.close?.();
    if (d.color != null) pref.c = d.c0;
    doc = null; el.hidden = true; document.documentElement.classList.remove('pen-on'); for (const x of [main, nav]) x.inert = false;
    if (history.state?.pen) history.back();                    // 열 때 넣은 한 칸을 되돌린다
    changed(); return left;
  }
  /* 쪽마다 그림으로 만든다. 답안은 글씨가 있는 쪽만, 고쳐 쓰기는 바탕 그림이 있는 쪽 모두 */
  function shot(pg) {
    const c = document.createElement('canvas'); c.width = OUT; c.height = Math.round(OUT * PH / PW);
    const g = c.getContext('2d'), k = OUT / PW; g.setTransform(k, 0, 0, k, 0, 0); sheet(g, pg); for (const st of pg.s) stroke(g, st);
    return new Promise((ok, no) => c.toBlob(b => { c.width = c.height = 0; b ? ok(b) : no(new Error('canvas')); }, 'image/jpeg', .86));
  }
  async function done() {
    if (busy || !doc) return; if (cur) finish();
    const d = doc; if (!inked()) { toast(d.bgs ? '아직 고쳐 쓴 곳이 없습니다.' : '아직 쓴 것이 없습니다.'); return; }
    busy = true; $('[data-p=done]', bar).disabled = true;
    try {
      const out = []; for (const pg of d.pages) if (pg.s.length || pg.bg) out.push(await shot(pg));
      close(); d.onDone(out);
    } catch { if (doc) $('[data-p=done]', bar).disabled = false; toast('답안 그림을 만들지 못했습니다. 한 번 더 눌러 주세요.'); }
    finally { busy = false; }
  }

  /* ── 되돌리기 ── */
  function touched(i, kept) {                                  // kept: 종이에 이미 그려져 있어 다시 그리지 않아도 될 때
    doc.pages[i].dirty = true;
    if (!kept && paper.children[i].dataset.on) paint(i);
    save();
  }
  const show = i => { const pe = paper.children[i], top = pe.offsetTop - paper.scrollTop; if (top + pe.offsetHeight < 80 || top > paper.clientHeight - 80) paper.scrollTop = pe.offsetTop - 14; };
  function act(op, kept) { doc.undo.push(op); doc.redo.length = 0; if (doc.undo.length > 300) doc.undo.shift(); sure = 0; for (const i of op.k === 'wipe' ? op.all.keys() : [op.i]) touched(i, kept); marks(); }
  function flip(op, back) {
    if (op.k === 'wipe') { op.all.forEach((s, i) => { doc.pages[i].s = back ? [...s] : []; touched(i); }); marks(); return; }
    const pg = doc.pages[op.i];
    if (op.k === 'add') back ? pg.s.splice(pg.s.lastIndexOf(op.st), 1) : pg.s.push(op.st);
    else if (back) for (const x of op.items) pg.s.splice(x.at, 0, x.st);              // 앞에서부터 제자리에 다시 끼운다
    else pg.s = pg.s.filter(st => !op.items.some(x => x.st === st));
    show(op.i); touched(op.i); marks();
  }
  function undo() { const op = doc.undo.pop(); if (op) { doc.redo.push(op); flip(op, true); } }
  function redo() { const op = doc.redo.pop(); if (op) { doc.undo.push(op); flip(op, false); } }
  function wipe() {
    if (!inked()) return;
    if (!sure) { sure = 1; return; }
    const all = doc.pages.map(p => p.s); for (const p of doc.pages) p.s = [];
    sure = 0; act({ k: 'wipe', all }); $('.pen-more', bar).open = false; doc.aim = { i: 0, y: 0 }; place();
  }

  /* ── 펜과 손가락 ── */
  const pos = e => { const r = cur.r; return [clamp((e.clientX - r.left) / r.width * PW, 0, PW), clamp((e.clientY - r.top) / r.height * PH, 0, PH)]; };
  function begin(e, pe) {
    const i = +pe.dataset.n; if (!pe.dataset.on) paint(i);
    const c = pe.firstElementChild, g = c.getContext('2d'), k = c.width / PW; if (!k) return;
    g.setTransform(k, 0, 0, k, 0, 0);
    cur = { id: e.pointerId, kind: e.pointerType, tool: pref.tool, i, r: pe.getBoundingClientRect(), g, t0: e.timeStamp, pr: -1, hit: [], at: null, st: { t: pref.tool === 'line' ? 1 : 0, c: pref.c, w: WIDTHS[pref.w], p: [] } };
    try { paper.setPointerCapture(e.pointerId); } catch { /* 이미 떨어진 펜 */ }
    if (live.parentNode !== pe) pe.append(live);
    if (live.width !== c.width || live.height !== c.height) { live.width = c.width; live.height = c.height; }
    lg.setTransform(k, 0, 0, k, 0, 0); lbox = null;
    tone(g, cur.st); add(e); draft();
    doc.onInk?.();
  }
  function add(e) {
    const c = cur, [x, y] = pos(e), st = c.st, p = st.p;
    if (c.tool === 'erase') { rub(x, y); return; }
    if (c.tool === 'line') {
      if (!p.length) { p.push(Math.round(x * Q), Math.round(y * Q), 128, Math.round(x * Q), Math.round(y * Q), 128); return; }
      const dx = x - p[0] / Q, dy = y - p[1] / Q, flat = Math.abs(dy) < Math.abs(dx) * .05, tall = Math.abs(dx) < Math.abs(dy) * .05;   // 거의 수평이나 수직이면 반듯하게 맞춘다
      p[3] = tall ? p[0] : Math.round(x * Q); p[4] = flat ? p[1] : Math.round(y * Q); return;
    }
    const X = Math.round(x * Q), Y = Math.round(y * Q), n = p.length / 3;
    if (n) { const dx = X - p[n * 3 - 3], dy = Y - p[n * 3 - 2]; if (dx * dx + dy * dy < 30) return; }
    const f = c.kind === 'pen' ? e.pressure || .12 : .5; c.pr = c.pr < 0 ? f : c.pr * .6 + f * .4;
    p.push(X, Y, Math.round(clamp(c.pr, 0, 1) * 255)); if (n) seg(c.g, st, n);
  }
  /* 덧그림판: 아직 굳지 않은 펜 끝, 긋고 있는 직선, 지우개 자리 */
  function draft() {
    if (lbox) { lg.clearRect(lbox[0], lbox[1], lbox[2] - lbox[0], lbox[3] - lbox[1]); lbox = null; }
    const c = cur; if (!c) return;
    if (c.tool === 'erase') {
      if (!c.at) return; const [x, y] = c.at;
      lg.lineWidth = 1.5; lg.strokeStyle = '#5b6270'; lg.beginPath(); lg.arc(x, y, RUB, 0, 7); lg.stroke(); lbox = [x - RUB - 4, y - RUB - 4, x + RUB + 4, y + RUB + 4]; return;
    }
    const p = c.st.p, n = p.length / 3; if (!n) return;
    tone(lg, c.st); c.tool === 'line' ? stroke(lg, c.st) : tail(lg, c.st);
    const a = c.tool === 'line' ? 0 : Math.max(0, n - 2), m = c.st.w * 2 + 4;
    lbox = [Math.min(p[a * 3], p[n * 3 - 3]) / Q - m, Math.min(p[a * 3 + 1], p[n * 3 - 2]) / Q - m, Math.max(p[a * 3], p[n * 3 - 3]) / Q + m, Math.max(p[a * 3 + 1], p[n * 3 - 2]) / Q + m];
  }
  const far = (x, y, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? clamp(((x - ax) * dx + (y - ay) * dy) / l, 0, 1) : 0; return Math.hypot(x - ax - dx * t, y - ay - dy * t); };
  function near(st, x, y) {
    const r = RUB + st.w / 2, b = st.b, p = st.p, n = p.length / 3;
    if (x < b[0] - r || x > b[2] + r || y < b[1] - r || y > b[3] + r) return false;
    if (n === 1) return Math.hypot(x - p[0] / Q, y - p[1] / Q) <= r;
    for (let i = 1; i < n; i++) if (far(x, y, p[i * 3 - 3] / Q, p[i * 3 - 2] / Q, p[i * 3] / Q, p[i * 3 + 1] / Q) <= r) return true;
    return false;
  }
  /* 지우개는 닿은 획을 통째로 지운다. 빠르게 움직여도 놓치지 않게 지나온 길을 잘게 나눠 본다 */
  function rub(x, y) {
    const c = cur, l = c.at || [x, y], n = Math.max(1, Math.ceil(Math.hypot(x - l[0], y - l[1]) / (RUB * .7)));
    for (let j = 1; j <= n; j++) {
      const ex = l[0] + (x - l[0]) * j / n, ey = l[1] + (y - l[1]) * j / n;
      for (const st of doc.pages[c.i].s) if (!st.x && near(st, ex, ey)) { st.x = true; c.hit.push(st); c.again = true; }
    }
    c.at = [x, y];
    if (c.again && !raf) raf = requestAnimationFrame(() => { raf = 0; if (cur?.again) { cur.again = false; paint(cur.i); } });
  }
  function finish() {
    const c = cur; cur = null; draft();
    const pg = doc.pages[c.i];
    if (c.tool === 'erase') {
      if (!c.hit.length) return;
      const items = pg.s.map((st, at) => ({ at, st })).filter(x => x.st.x); for (const x of items) delete x.st.x;
      pg.s = pg.s.filter(st => !items.some(x => x.st === st)); act({ k: 'del', i: c.i, items }); return;
    }
    const st = c.st, p = st.p; if (!p.length) return;
    if (c.tool === 'line') { if (Math.hypot(p[3] - p[0], p[4] - p[1]) < 4 * Q) return; stroke(c.g, st); } else { tone(c.g, st); tail(c.g, st); }
    st.p = Int16Array.from(p); st.b = box(st); pg.s.push(st);
    if (c.i === doc.pages.length - 1 && doc.pages.length < doc.max) addPage();        // 마지막 쪽에 쓰기 시작하면 빈 쪽을 하나 더 붙인다
    act({ k: 'add', i: c.i, st }, true);
  }
  /* 손가락으로 쓰다가 두 손가락이 되면 넘기려는 것이므로 쓰던 획은 버린다 */
  function abort() {
    const c = cur; cur = null; draft();
    for (const st of c.hit) delete st.x;
    paint(c.i);
  }
  function down(e, under) {                                    // under: 손잡이에 닿은 펜이 쓰려던 쪽
    if (!doc || (e.pointerType === 'mouse' && e.button !== 0)) return;
    cancelAnimationFrame(glide);
    const more = $('.pen-more', bar); if (more.open) more.open = false;
    if (sure) { sure = 0; marks(); }
    const kind = e.pointerType, pe = under !== undefined ? under : e.target.closest?.('.pen-page');
    doc.aim = null;
    if (drag && drag.kind === 'touch' && kind === 'pen') { pref.split = drag.was; gripOff(); fit(); }
    if (kind === 'touch') {
      if (Date.now() - penAt < 600 || (cur && cur.kind !== 'touch')) return;          // 펜을 쥔 손바닥은 못 본 척한다
      if (cur) { if (e.timeStamp - cur.t0 < 260 && cur.st.p.length <= 24) abort(); else return; }   // 손가락으로 쓰다가 두 손가락이 되면 넘기려는 것
      else if (pref.finger && !pan && pe) { e.preventDefault(); begin(e, pe); return; }
      if (pan) return;
      pan = { id: e.pointerId, y: e.clientY, top: paper.scrollTop, top0: paper.scrollTop, t0: e.timeStamp, t: e.timeStamp, ly: e.clientY, v: 0, moved: false };
      try { paper.setPointerCapture(e.pointerId); } catch { /* 이미 떨어진 손가락 */ }
      return;
    }
    if (kind === 'pen') penAt = Date.now();
    if (pan) { if (kind === 'pen' && e.timeStamp - pan.t0 < 600) paper.scrollTop = pan.top0; pan = null; }   // 펜보다 먼저 닿은 손바닥이 종이를 밀었으면 제자리로
    if (cur) finish();                                         // 뗀 것을 놓친 획이 남아 있으면 마무리한다
    if (pe) { e.preventDefault(); begin(e, pe); }
  }
  function move(e) {
    if (cur && e.pointerId === cur.id) {
      e.preventDefault(); if (cur.kind === 'pen') penAt = Date.now();
      const l = e.getCoalescedEvents?.(); for (const x of l?.length ? l : [e]) add(x);
      draft(); return;
    }
    if (pan && e.pointerId === pan.id) {
      if (!pan.moved) { if (Math.abs(e.clientY - pan.y) < 8) return; Object.assign(pan, { moved: true, y: e.clientY, top: paper.scrollTop, ly: e.clientY, t: e.timeStamp }); return; }
      paper.scrollTop = pan.top - (e.clientY - pan.y);
      const dt = e.timeStamp - pan.t; if (dt > 0) { pan.v = pan.v * .4 + (pan.ly - e.clientY) / dt * .6; pan.ly = e.clientY; pan.t = e.timeStamp; }
    }
  }
  function up(e) {
    if (cur && e.pointerId === cur.id) { if (cur.kind === 'pen') penAt = Date.now(); e.type === 'pointercancel' && cur.kind === 'touch' ? abort() : finish(); return; }
    if (pan && e.pointerId === pan.id) {
      let v = e.type === 'pointerup' && pan.moved && e.timeStamp - pan.t < 90 ? pan.v : 0, last = performance.now(); pan = null;
      if (Math.abs(v) < .2) return;
      const step = now => {                                    // 손을 떼도 조금 더 흘러가다 멈춘다
        const dt = Math.min(34, now - last), was = paper.scrollTop; last = now;
        paper.scrollTop = was + v * dt; v *= Math.exp(-dt / 330);
        if (Math.abs(v) > .03 && paper.scrollTop !== was) glide = requestAnimationFrame(step);
      };
      glide = requestAnimationFrame(step);
    }
  }
  function click(e) {
    if (e.target.closest('.pen-side .pic')) { if (!side.classList.toggle('big')) side.scrollLeft = 0; fit(); return; }
    const b = e.target.closest('[data-p]'); if (!b || b.disabled || !doc) return;
    const a = b.dataset.p, v = b.dataset.v;
    if (a !== 'wipe') sure = 0;
    if (a === 'close') { const fix = !!doc.bgs; if (close()) toast(fix ? '고쳐 쓰던 것은 이 기기에 남아 있습니다. 이어서 쓰고 저장을 눌러 주세요.' : '쓴 답안은 이 기기에 남아 있습니다. 다 쓰면 답안 완성을 눌러 주세요.'); return; }
    if (a === 'done') { done(); return; }
    if (a === 'tool') pref.tool = v;
    else if (a === 'c' || a === 'w') { pref[a] = +v; if (pref.tool === 'erase') pref.tool = 'pen'; if (doc.color == null || a === 'w') keepPref(); }
    else if (a === 'undo') undo(); else if (a === 'redo') redo();
    else if (a === 'finger') { pref.finger = !pref.finger; keepPref(); }
    else if (a === 'wide') pref.wide = !pref.wide;
    else if (a === 'tab') { doc.tab = v; side.scrollTop = 0; side.classList.remove('big'); }
    else if (a === 'clock') doc.onClock?.();
    else if (a === 'wipe') wipe();
    sync();
  }
  function keys(e) {
    if (e.key === 'Escape') { e.preventDefault(); click({ target: $('[data-p=close]', bar) }); }
    else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !cur) { e.preventDefault(); e.shiftKey ? redo() : undo(); }
  }
  document.addEventListener('keydown', e => { if (doc) keys(e); });
  addEventListener('hashchange', () => { if (doc) close(); });
  addEventListener('popstate', () => { if (doc) close(); });
  if (history.state?.pen) history.replaceState(null, '');     // 펜 화면을 연 채로 앱이 다시 열렸을 때
  try { history.scrollRestoration = 'manual'; } catch {}      // 화면 자리는 앱이 직접 맞춘다. 펜 화면을 닫을 때 브라우저가 옛 자리로 되돌리지 않게
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(true); });
  addEventListener('pagehide', () => save(true));

  return { open, close, refresh, drop, on: () => !!doc, draft: id => idx[id] || null };
})();
