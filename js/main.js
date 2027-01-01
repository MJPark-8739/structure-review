'use strict';
/* 화면 바꾸기와 누름 처리 */

const VIEWS = { today: vToday, theory: vTheory, card: vCard, newcard: vNewCard, problems: vProblems, solve: vSolve, new: vNew, wrong: vWrong, progress: vProgress, test: vTest };
const TABS = [['today', '오늘'], ['theory', '이론'], ['problems', '문제'], ['wrong', '오답'], ['progress', '진도']];
const UNDER = { card: 'theory', newcard: 'theory', solve: 'problems', new: 'problems', test: 'progress', setup: 'progress' };
if (home) VIEWS.setup = vSetup;
const main = $('#main'), nav = $('#nav'), box = $('#box');
let shown = '', here = '', stale = false, frame = 0;
const spots = new Map();                                      // 목록으로 돌아왔을 때 보던 자리

function route() {
  let h = location.hash.slice(1); try { h = decodeURIComponent(h); } catch { /* 그대로 쓴다 */ }
  const i = h.indexOf('/'), v = i < 0 ? h : h.slice(0, i), arg = i < 0 ? undefined : h.slice(i + 1);
  return VIEWS[v] ? { v, arg } : { v: 'today', arg: undefined };
}
const go = h => { location.hash = h; };

function render(moved) {
  if (PEN.on()) PEN.refresh();                                 // 펜 화면의 문제 그림이 이제 막 도착했을 때
  const r = route(); let html;
  try { html = VIEWS[r.v](r.arg); } catch (e) { console.error(e); html = `<div class="pad"><h1>화면을 그리지 못했습니다</h1><p class="lead">기록은 그대로 있습니다. 오늘 화면으로 돌아가 다시 열어 주세요.</p><p style="margin-top:20px"><a class="btn p" href="#today">오늘 화면으로</a></p></div>`; }
  const tab = UNDER[r.v] || r.v, due = plan().dueP.length;
  const menu = TABS.map(([id, s]) => `<a href="#${id}"${tab === id ? ' aria-current="page"' : ''}>${ico(id)}<span>${s}</span>${id === 'wrong' && due ? `<span class="n" aria-label="오늘 다시 풀 문제 ${due}개">${due}</span>` : ''}</a>`).join('');
  if (nav.dataset.h !== menu) { nav.innerHTML = menu; nav.dataset.h = menu; }
  if (box.open && $('.wait', box)) zoomed();                   // 크게 보는 그림이 이제 막 도착했을 때
  if (!moved && html === shown) return;
  const f = document.activeElement?.closest?.('#main [data-a]'), sel = f && `[data-a="${f.dataset.a}"]${f.dataset.v !== undefined ? `[data-v="${CSS.escape(f.dataset.v)}"]` : ''}`, y = scrollY;
  const pane = moved ? 0 : $('.stick', main)?.scrollTop || 0;
  const had = moved ? null : new Map([...main.querySelectorAll('img')].map(i => [i.outerHTML, i]));   // 다시 그려도 그림이 깜박이지 않게
  main.innerHTML = html; shown = html; if (moved) home?.trim(html);
  if (had?.size) for (const i of main.querySelectorAll('img')) { const o = had.get(i.outerHTML); if (o) { had.delete(i.outerHTML); i.replaceWith(o); } }
  if (r.v === 'today') hookToday();
  if (pane) { const p = $('.stick', main); if (p) p.scrollTop = pane; }
  for (const c of main.querySelectorAll('.slide > [aria-current]')) { const p = c.parentElement; p.scrollLeft = c.offsetLeft - (p.clientWidth - c.offsetWidth) / 2; }
  if (moved) { if (navigator.userActivation?.hasBeenActive ?? true) main.focus({ preventScroll: true }); scrollTo(0, moved === 'back' ? spots.get(location.hash) || 0 : 0); }
  else { scrollTo(0, y); if (sel) $(sel, main)?.focus({ preventScroll: true }); }
}
/* 글을 쓰는 중이거나 화면을 누르고 있는 동안에는 다시 그리지 않는다. 그 사이에 바뀌면 누른 단추가 사라진다 */
let held = false;
const typing = () => { const a = document.activeElement; return !!a && main.contains(a) && a.matches('input:not([type=file],[type=range]), textarea'); };
const settle = () => { if (stale && !held && !typing()) { stale = false; render(); } };
function changed() {
  reindex(); if (frame) return;
  frame = setTimeout(() => { frame = 0; if (held || typing()) stale = true; else render(); }, 16);
}
main.addEventListener('focusout', () => setTimeout(settle, 60));
addEventListener('pointerdown', () => { held = true; }, true);
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => setTimeout(() => { held = false; settle(); }, 60), true);

addEventListener('scroll', () => { if (here) spots.set(here, scrollY); }, { passive: true });
addEventListener('hashchange', e => {
  const old = new URL(e.oldURL).hash.slice(1).split('/')[0] || 'today', now = route().v, up = UNDER[old] && !UNDER[now];
  if (['today', 'theory', 'problems', 'wrong', 'progress'].includes(old) && UNDER[now]) S.flow = old;
  S.prev = old;
  if (now === 'new' || now === 'newcard') S.del = '';
  if (box.open) box.close();
  S.testDone = now === 'test' ? '' : S.testDone; S.del = ''; here = location.hash; render(up ? 'back' : 'new');
});
let wide = innerWidth;
addEventListener('resize', () => { if (innerWidth !== wide) { wide = innerWidth; if (route().v === 'today') { shown = ''; render(); } } });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { flush(); if (day0 !== today()) { day0 = today(); changed(); } } });
let day0 = today();

let tt = 0;
function toast(s) { const t = $('#toast'); t.textContent = s; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 3600); }

const zoomed = () => { box.innerHTML = `<div class="shut"><button class="btn" data-a="shut">닫기</button></div><div class="zoom">${pic(S.zoom.u, '크게 본 그림. 누르면 두 배로 봅니다.', S.zoom.ink)}</div>`; };

const ACT = {
  more() { const t = today(); put('days', t, { extra: (D.days.get(t)?.extra || 0) + 1 }); },
  setcur(c) { put('meta', 'settings', { cur: c }); toast(`오늘 할 일을 ${CH[c]} 단원으로 바꿨습니다.`); },
  cover(k) { S.cover[k] = !S.cover[k]; S.rev[k] = new Set(); changed(); },
  reveal(n, el) { S.rev[el.dataset.k].add(n); changed(); },
  quiz(i, el) { S.quiz[el.dataset.k].pick = +i; changed(); },
  rate(v, el) {
    const k = el.dataset.k, due = rateCard(k, v === '1');
    toast(`${kWhen(due)} 다시 나옵니다.`); S.cover[k] = S.rev[k] = S.quiz[k] = undefined;
    const to = afterCard(k); if ('#' + to === location.hash) render('new'); else go(to);
  },
  ask(q, el) { ask(el.dataset.k, q); }, asksend(_, el) { sendAsk($('input', el.parentElement)); }, askstop(_, el) { S.ask[el.dataset.k]?.ctl.abort(); },
  askdrop(id, el) { const k = el.dataset.k, l = qaOf(k).filter(x => x.id !== id); l.length ? put('qa', k, { l }) : drop('qa', k); },
  /* Claude 웹으로: 누르는 순간의 질문을 주소에 싣고, 긴 설명은 붙여 넣을 수 있게 복사해 둔다 */
  asklink(_, el) {
    const k = el.dataset.k, q = (S.ask[k]?.typed || '').trim() || (cardOf(k) ? '이 내용을 쉽게 설명해 주세요.' : '이 풀이에 쓰인 이론을 설명해 주세요.');
    el.href = 'https://claude.ai/new?q=' + encodeURIComponent(outText(k, q, false, true));
    navigator.clipboard?.writeText(outText(k, q, false)).catch(() => {});
    toast(cardOf(k) ? '질문을 복사했습니다. Claude 입력 칸에 붙여 넣으면 카드 내용도 함께 들어갑니다.' : '질문을 복사했습니다. Claude에서 저장해 둔 풀이 그림을 함께 붙여 주세요.');
  },
  pen(k) { penOpen(k); }, penfix(id) { penFix(id); }, nmore() { S.notes = (S.notes || 8) + 8; changed(); },
  delcard(id) { const k = 'my_' + id; if (S.del !== k) { S.del = k; return changed(); } go('theory/my'); drop('mycards', id); drop('cards', k); if (D.qa.has(k)) drop('qa', k); },
  delq(id) { const k = 'my_' + id; if (S.del !== k) { S.del = k; return changed(); } go('problems'); drop('myq', id); if (D.review.has(k)) drop('review', k); if (D.qa.has(k)) drop('qa', k); PEN.drop(k); },
  pmore() { S.pf.n += 60; $('#plist').innerHTML = probList(); shown = ''; },
  clock(k) { const s = spent(k); setT(T?.key === k && T.on ? { key: k, acc: s, on: 0 } : { key: k, acc: s, on: Date.now() }); changed(); },
  clock0(k) { setT({ key: k, acc: 0, on: 0 }); changed(); },
  sol(k) { const g = S.g[k]; g.sol = !g.sol; if (g.sol && g.phase === 'idle' && itemOf(k)?.sols.length) g.peek = true; changed(); },   // 채점하기 전에 풀이를 펼치면 보고 푼 것으로 남긴다
  hint(k, el) { openHint(k, el.dataset.h); }, hintpane() { S.aid = !S.aid; changed(); },
  hintmake(k) { makeHints(k); }, hintstop(k) { S.hm[k]?.ctl?.abort(); }, hintout(k) { hintOutside(k); },
  calc() { CALC.toggle(); }, calcput(v, el) { const l = el?.closest('.kin'), bs = l ? [...l.querySelectorAll('[data-a=calcput]')] : []; CALC.put(v, bs.map(b => b.dataset.v), bs.indexOf(el), !!l?.hasAttribute('data-dec'), bs.length ? bs.map(b => b.hasAttribute('data-ap')) : [!!el?.hasAttribute?.('data-ap')]); }, calcsec(v) { const e = document.getElementById('ct' + v); if (e) scrollTo({ top: Math.max(0, e.getBoundingClientRect().top + scrollY - 12), behavior: 'smooth' }); },
  grade(k) { gradeByClaude(k); }, gstop(k) { S.g[k].ctl?.abort(); }, self(k) { selfGrade(k); },
  gback(k) { Object.assign(S.g[k], { phase: 'idle', r: null, err: '' }); changed(); },
  cause(c, el) { const g = S.g[el.dataset.k]; g.cause = g.cause === c ? '' : c; changed(); },
  save(k) { saveTry(k); }, again(k) { S.g[k] = { files: [], phase: 'idle' }; S.testDone = ''; delete HS[k]; LS.set('hint', HS); changed(); scrollTo(0, 0); },
  unshot(id, el) { const l = fileList(el.dataset.k), i = l.findIndex(f => f.id === id); if (i >= 0) { URL.revokeObjectURL(l[i].url); l.splice(i, 1); } changed(); },
  readq: () => readQ(), saveq: () => saveQ(), readcard: () => readCard(), savecard: () => saveCard(),
  tstart(c) { makeTest(c); render('new'); },
  tq(v) { const [i, j] = v.split('.').map(Number); S.test.items[i].v = j; keepTest(); changed(); },
  tdone() { const x = S.test; x.ok = x.items.filter(right).length; x.done = true; keepTest(); render('new'); },
  zoom(u, el) { S.zoom = { u, ink: el.dataset.ink ? 'ink' : '' }; zoomed(); box.showModal(); },
  shut() { box.close(); },
};
if (home) Object.assign(ACT, SETUP);
const fileList = k => k === 'reg.imgs' ? S.reg.imgs : k === 'reg.sols' ? S.reg.sols : k === 'rc.imgs' ? S.rc.imgs : S.g[k].files;

document.addEventListener('click', e => {
  const z = e.target.closest('.zoom .pic'); if (z) { z.parentElement.classList.toggle('big'); return; }
  const el = e.target.closest('[data-a]'); if (!el || el.disabled) return;
  if (typing()) document.activeElement.blur();                 // 아이패드에서는 단추를 눌러도 글 칸이 잡혀 있어 결과가 안 그려진다
  ACT[el.dataset.a]?.(el.dataset.v, el);
});
function sendAsk(i) { const q = i.value.trim(), k = i.dataset.typed; if (S.ask[k]?.run) return; if (!q) { toast('질문을 적거나 위에서 골라 주세요.'); return; } i.blur(); ask(k, q); }
document.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229 && e.target.dataset?.typed) { e.preventDefault(); sendAsk(e.target); } });
document.addEventListener('toggle', e => { const id = e.target.dataset?.id; if (!id) return; S.open ||= new Set(); e.target.open ? S.open.add(id) : S.open.delete(id); }, true);
document.addEventListener('input', e => {
  const d = e.target.dataset, v = e.target.value;
  if (d.pf) { S.pf[d.pf] = v; S.pf.n = 60; $('#plist').innerHTML = probList(); shown = ''; }
  else if (d.part) {
    const g = S.g[d.k]; g.parts[d.part] = +v; $('#o_' + d.part).textContent = `${v} / ${d.max}`;
    const s = total(g), b = $('#sum'); b.firstElementChild.textContent = s; b.classList.toggle('no', s < PASS);
  }
  else if (d.reg) S.reg[d.reg] = v;
  else if (d.rc) { const had = !!S.rc.t.trim(); S.rc[d.rc] = v; if (d.rc === 't' && had !== !!v.trim()) $('[data-a=savecard]').disabled = !v.trim(); }
  else if (d.tn) { S.test.items[+d.tn].v = v; keepTest(); const m = S.test.items.filter(q => q.y === 'q' ? q.v == null : q.v === '').length; $('#tleft').textContent = m ? `아직 답하지 않은 문제가 ${m}개 있습니다.` : ''; }
  else if (d.typed) (S.ask[d.typed] ||= {}).typed = v;
  else if (d.set) S.set[d.set] = v;
  else if (d.memo) { clearTimeout(memoT); memoT = setTimeout(saveMemo, 900, d.memo, e.target); }
});
document.addEventListener('change', async e => {
  const el = e.target, d = el.dataset;
  if (d.memo) { clearTimeout(memoT); saveMemo(d.memo, el); return; }
  if (d.part) { changed(); return; }
  if (!d.up || !el.files.length) return;
  const files = [...el.files], list = d.up === 'ans' ? S.g[d.k].files : d.up === 'card' ? S.rc.imgs : S.reg[d.up];
  const slow = setTimeout(toast, 500, '사진을 준비하는 중입니다.');
  const bad = await addFiles(list, files); el.value = ''; clearTimeout(slow);
  bad ? toast(`사진 ${bad}장은 열 수 없어 뺐습니다. JPG나 PNG로 다시 올려 주세요.`) : $('#toast').classList.remove('on'); changed();
});

let memoT = 0;
function saveMemo(k, el) { if ((D.cards.get(k)?.memo || '') !== el.value) put('cards', k, { memo: el.value }); }

/* 앱이 새 버전으로 바뀌어 다시 열려도 보던 화면과 쓰던 글을 되돌린다. 사진은 되돌릴 수 없어 뺀다 */
const words = (o, no) => o && Object.fromEntries(Object.entries(o).filter(([k, v]) => typeof v === 'string' && !no.includes(k)));
function restore(d) {
  if (d?.reg) S.reg = { ...R0(), ...d.reg };
  if (d?.rc) S.rc = { ...RC0(), ...d.rc };
  if (d?.pf) S.pf = d.pf;
  if (d?.flow) S.flow = d.flow;
  if (d?.at && !location.hash) location.hash = d.at; else if (d?.reg || d?.rc || d?.pf) changed();
}

/* 시작 */
reindex(); here = location.hash; render('new');
if (!home) {
  const hot = window.claude?.hot;
  hot?.snapshot?.(() => ({ at: location.hash, flow: S.flow, pf: S.pf, reg: words(S.reg, ['err', 'saveErr']) || null, rc: words(S.rc, ['err', 'saveErr']) || null }));
  hot?.ready ? hot.ready(restore) : restore(hot?.data);
}
if (home) home.start();
else (async () => {
  const use = async n => { try { return await window.claude.use(n); } catch { return null; } };
  if (!window.claude?.use) { C.db = C.assets = C.sample = null; changed(); return; }
  use('sample').then(async s => { const l = s ? await s.limits().catch(() => null) : null; C.maxImg = l?.images?.maxCount || 0; C.sample = s; changed(); });
  use('assets').then(a => { C.assets = a; });
  const db = await use('db'); if (db) subscribe(db); else { C.db = null; changed(); }
})();
