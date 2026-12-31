'use strict';
/* 오답, 진도, 단원 시험 */

function vWrong(arg) {
  S.wtab = arg === 'note' ? 'note' : '';
  const tabs = `<div class="chips" style="margin-top:16px"><a class="chip" href="#wrong"${S.wtab ? '' : ' aria-current="true"'}>다시 풀 문제</a><a class="chip" href="#wrong/note"${S.wtab ? ' aria-current="true"' : ''}>오답노트</a></div>`;
  if (S.wtab) return vNote(tabs);
  const t = today(), l = [...D.review].filter(([k, d]) => !d.done && itemOf(k)).map(([k, d]) => ({ k, ...d })).sort((a, b) => a.due.localeCompare(b.due));
  const first = new Set(plan().dueP), now = l.filter(x => first.has(x.k)), later = l.filter(x => !first.has(x.k)), fixed = [...D.review.values()].filter(d => d.done).length;
  const since = addDays(t, -30), cnt = Object.fromEntries(CAUSES.map(c => [c, 0]));
  for (const a of D.attempts.values()) if (a.score < PASS && a.day > since && cnt[a.cause] !== undefined) cnt[a.cause]++;
  const top_ = Math.max(...Object.values(cnt)), worst = CAUSES.filter(c => top_ && cnt[c] === top_);
  let out = `<div class="pad"><h1>오답</h1>${tabs}`;
  if (!l.length && !fixed) return out + `<p class="lead" style="max-width:36em;margin-top:18px">${PASS}점을 넘기지 못한 문제와 힌트를 보고 푼 문제가 여기에 모입니다. 1일, 3일, 7일, 14일, 30일 뒤에 다시 나오고, 힌트 없이 다섯 번 통과하면 목록에서 빠집니다.</p></div>`;
  const row = x => probRow(x.k, false, `<span class="st num">${x.aid ? '힌트 보고 풂 ' : ''}${first.has(x.k) ? '' : x.due <= t ? '다음 차례' : kWhen(x.due)}<span class="pips" role="img" aria-label="다섯 번 가운데 ${x.s}번 통과">${'<i class="on"></i>'.repeat(x.s)}${'<i></i>'.repeat(STEP_PROB.length - x.s)}</span></span>`);
  out += `<p class="lead" style="max-width:36em;margin-top:18px">다시 볼 문제 ${l.length}개${fixed ? `, 완전히 익힌 문제 ${fixed}개` : ''}. 힌트 없이 통과할 때마다 점이 하나씩 차고, 다섯 개가 차면 목록에서 빠집니다.</p>`;
  if (now.length) out += `<section class="sec"><h2>오늘 다시 풀 문제</h2><ul class="rows">${now.map(row).join('')}</ul></section>`;
  if (top_) out += `<section class="sec"><h2>최근 30일 동안 놓친 까닭</h2><ul class="cause">${CAUSES.map(c => `<li><span>${c}</span><span class="bar"><i style="width:${cnt[c] / top_ * 100}%"></i></span><span class="num mu">${cnt[c]}번</span></li>`).join('')}</ul><p style="margin-top:14px">${CAUSE_TIP[worst[0]]}</p></section>`;
  if (later.length) out += `<section class="sec"><h2>다음에 나올 문제</h2><ul class="rows">${later.map(row).join('')}</ul></section>`;
  return out + '</div>';
}
/* 오답노트: 틀린 문제마다 문제, 그때 쓴 답안, 고칠 곳, 고쳐 쓴 답안을 한자리에 모은다 */
function vNote(tabs) {
  const l = [...TRY].map(([k, tries]) => ({ k, it: itemOf(k), bad: tries.find(a => a.score < PASS), last: tries[0] })).filter(x => x.it && x.bad).sort((a, b) => b.bad.at - a.bad.at);
  let out = `<div class="pad"><h1>오답</h1>${tabs}`;
  if (!l.length) return out + `<p class="lead" style="max-width:36em;margin-top:18px">${PASS}점을 넘기지 못한 문제가 생기면 문제, 그때 쓴 답안, 고칠 곳이 여기에 모입니다. 답안 위에 빨간 펜으로 고쳐 쓰면 그것도 함께 남습니다.</p></div>`;
  const n = S.notes || 8;
  out += `<p class="lead" style="max-width:36em;margin-top:18px">틀린 문제 ${l.length}개. 풀이를 위에 두고, 그때 쓴 답안에 빨간 펜으로 고쳐 써 보세요.</p><ul class="notes">${l.slice(0, n).map(({ k, it, bad, last }) => {
    const rv = D.review.get(k), state = last.score >= PASS ? (rv?.done ? '익힘' : `${kDay(last.day)}에 ${last.score}점으로 통과`) : rv && !rv.done ? `${kWhen(rv.due)} 다시 풀기` : '';
    return `<li><div class="top"><h2><a href="#solve/${esc(k)}">${esc(it.t)}</a></h2><span class="st num no">${kDay(bad.day)} · ${bad.score}점${bad.cause ? ` · ${esc(bad.cause)}에서 놓침` : ''}</span></div>
      <p class="sm mu">${esc([chName(it.c), it.src, it.page, state].filter(Boolean).join(' · '))}</p>
      <div class="note-g"><div>${it.imgs.length ? `<button class="scan" data-a="zoom" data-v="${esc(it.imgs[0])}"${it.ink ? ' data-ink="1"' : ''}>${pic(it.imgs[0], '문제 그림. 누르면 크게 봅니다.', it.ink ? 'ink' : '')}</button>` : it.term ? `<p>${esc(it.t)}에 대하여 설명하시오</p>` : `<p class="mu">문제 그림은 정석 ${esc(it.where)}에 있습니다.</p>`}</div>
      <div>${(bad.errors || []).map(e => `<p style="margin-bottom:10px"><b class="err">${sx([e.where, e.what].filter(Boolean).join(': '))}</b><br>${sx(e.fix || '')}</p>`).join('') || (bad.how === 'self' ? '<p class="mu">직접 채점한 기록이라 고칠 곳이 적혀 있지 않습니다.</p>' : '')}${bad.next ? `<p>${sx(bad.next)}</p>` : ''}
      ${answers(bad) || '<p class="mu" style="margin-top:10px">그때 쓴 답안은 남아 있지 않습니다.</p>'}
      <div class="btns" style="margin-top:12px"><a class="btn" href="#solve/${esc(k)}">다시 풀기</a></div></div></div></li>`;
  }).join('')}</ul>${l.length > n ? `<p style="margin-top:20px"><button class="btn" data-a="nmore">더 보기 (${l.length - n}개 남음)</button></p>` : ''}`;
  return out + '</div>';
}
const CAUSE_TIP = {
  개념: '개념에서 가장 많이 놓칩니다. 문제를 더 풀기 전에 그 단원의 이론 카드를 먼저 다시 보세요.',
  식: '식을 세우는 데서 가장 많이 놓칩니다. 자유물체도와 부호 약속을 먼저 쓰고 식을 세워 보세요.',
  계산: '계산에서 가장 많이 놓칩니다. 계산기에 넣은 식을 답안에 그대로 적고, 마지막에 평형으로 확인하세요.',
  단위: '단위에서 가장 많이 놓칩니다. 처음에 N, mm로 통일하고 줄마다 단위를 적어 보세요.',
  시간: '시간이 가장 많이 모자랍니다. 25분 가운데 20분 안에 풀이를 끝내는 연습을 해 보세요.',
};

function vProgress() {
  const t = today(), all = PROBS.filter(p => p.core), done = all.filter(p => lastTry(p.key)).length, ln = CARDS.filter(k => learned(k.key)).length, wn = TERMS.filter(k => learned(k.key)).length;
  const left = all.length - done, week = 5 * 2 + 2 + 4, fin = left ? addDays(t, Math.ceil(left / week * 7)) : null;
  let out = `<div class="pad"><div class="top"><h1>진도</h1>${home ? '<a class="btn" href="#setup">설정</a>' : ''}</div><p class="lead">${all.length ? `필수 문제 ${all.length}개 가운데 ${done}개, ` : ''}역학 카드 ${CARDS.length}장 가운데 ${ln}장, 1교시 용어 ${TERMS.length}개 가운데 ${wn}개를 마쳤습니다.${fin ? ` 하루 몫대로 풀면 역학은 ${kDay(fin)}쯤 한 번 끝납니다.` : ''}</p>`;

  const days = Array.from({ length: 14 }, (_, i) => addDays(t, i - 13)), val = days.map(d => {
    let m = 0; for (const a of D.attempts.values()) if (a.day === d) m += a.sec > 60 ? a.sec / 60 : 15;
    for (const c of D.cards.values()) if (c.first === d) m += 12; else if (c.last === d) m += 2; return Math.round(m);
  }), mx = Math.max(60, ...val);
  if (val.some(Boolean)) out += `<section class="sec"><div class="top"><h2>최근 공부한 시간</h2><span class="mu">카드와 문제 기록으로 어림한 값</span></div><ol class="days">${days.map((d, i) => `<li class="${val[i] ? '' : 'z'}${d === t ? ' t' : ''}"><i style="height:${Math.max(3, val[i] / mx * 96)}px" title="${kDay(d)} ${kTime(val[i])}"></i><span class="num">${toDate(d).getDate()}</span></li>`).join('')}</ol></section>`;

  for (const [name, list] of PARTS) out += `<section class="sec"><h2>${name}</h2><ul class="rows">${list.map(c => {
    const s = chStat(c), r = (s.learned + s.tried) / (s.cards + s.core);
    const sub = [s.core ? `문제 ${s.tried}/${s.core}` : '', `카드 ${s.learned}/${s.cards}`, s.avg != null ? `평균 ${s.avg}점` : '', s.test ? `단원 시험 ${s.test.score}점` : ''].filter(Boolean).join(' · ');
    return `<li><a class="row" href="#theory/${c}"><span class="b prog"><h3>${esc(CH[c])}</h3><span class="bar"><i style="width:${r * 100}%"></i></span><span class="st num ${s.passed ? 'ok' : ''}">${s.passed ? ico('check') + '통과' : Math.round(r * 100) + '%'}</span><span class="sm mu num" style="grid-column:1/-1">${sub}</span></span></a></li>`;
  }).join('')}</ul></section>`;

  out += `<section class="sec"><h2>전체 일정</h2><p style="max-width:44em;margin-bottom:14px">철근콘크리트부터는 이론 카드와 문제가 아직 앱에 들어 있지 않습니다. 순서가 오기 전에 채워 넣습니다. 그 전에도 기출 책 문제를 사진으로 올리면 단원별로 모입니다.</p><ul class="sched">`;
  const line = (cl, w, s) => `<li class="${cl}"><span class="num">${w}</span><span>${s}</span></li>`, sp = p => `${kDay(p.a)}~${kDay(p.b).replace(/^\d+월 /, toDate(p.a).getMonth() === toDate(p.b).getMonth() ? '' : '$&')}`;
  const on = p => p.a <= t && t <= p.b ? 'on' : '', exam = x => `${x.n}회 시험${x.goal ? `, 목표 ${x.goal}점` : ''} (접수 ${x.reg}, 발표 ${x.out})`;
  out += PHASES.map(p => line(on(p), sp(p), esc(p.t))).join('') + line('ex', kDay(EXAMS[0].d), exam(EXAMS[0]))
    + PHASES2.map(p => line(on(p), sp(p), esc(p.t))).join('') + line('ex', kDay(EXAMS[1].d), exam(EXAMS[1]));
  out += '</ul></section>';
  const n = saveNote(); return out + (n ? `<p class="sec sm mu">${n}</p>` : '') + '</div>';
}

/* ── 단원 시험: 개념·계산 40점 + 기출 한 문제 60점 ── */
S.test = LS.get('test', null);
const keepTest = () => LS.set('test', S.test);
function makeTest(c) {
  const qs = shuffle(cardsIn(c).filter(k => k.q)).slice(0, 6).map(k => ({ y: 'q', key: k.key, ord: shuffle(k.q.a.map((_, i) => i)), v: null }));
  const gens = GEN.filter(g => g.c === c), ns = [];
  for (let i = 0; ns.length < 10 - qs.length && i < gens.length * 2; i++) { const q = gens[i % gens.length].f(); if (!ns.some(x => x.s === q.s)) ns.push({ y: 'n', ...q, v: '' }); }
  const ps = coreIn(c).length ? coreIn(c) : PROBS.filter(p => p.c === c && p.img);
  const rank = p => { const a = lastTry(p.key); return (a ? a.score : 55) + Math.random() * 25; };      // 점수가 낮았던 문제가 먼저 나온다
  S.test = { c, items: [...qs, ...ns], done: false, ok: 0, pk: [...ps].sort((a, b) => rank(a) - rank(b))[0].key, at: Date.now() }; keepTest();
}
const right = q => q.y === 'q' ? q.v === 0 : q.v !== '' && Math.abs(num(q.v) - q.a) <= Math.abs(q.a) * .02 + 1e-9;
const num = s => parseFloat(String(s).replace(/[,\s]/g, '').replace('−', '-'));
function endTest(pk, pscore) {
  const x = S.test, n = x.items.length, a = Math.round(40 * x.ok / n), b = Math.round(pscore * .6);
  put('tests', uid(), { c: x.c, day: today(), at: Date.now(), score: a + b, quiz: a, prob: b, ok: x.ok, n, pk }); S.test = null; keepTest();
}
function vTest(c) {
  if (!CH[c] || c === '4-4') return missing('이 단원에는 시험이 없습니다', 'theory');
  if (!PROBS.length) return `<div class="pad"><h1>책 문제가 아직 없습니다</h1><p class="lead">단원 시험에는 기출 문제가 하나 들어갑니다. 설정에서 저장소를 연결하면 볼 수 있습니다.</p><p style="margin-top:20px"><a class="btn p" href="#setup">설정으로 가기</a></p></div>`;
  const head = `<div class="pad" style="max-width:860px"><a class="back" href="#theory/${c}">${ico('back')}${esc(CH[c])}</a><h1>${esc(CH[c])} 단원 시험</h1>`, x = S.test?.c === c ? S.test : null, s = chStat(c);
  if (!x) {
    let o = head, r = s.test;
    if (r) o += `<div class="score${r.score >= PASS ? '' : ' no'}" style="margin-top:18px"><strong>${r.score}</strong><span>점 · ${kDay(r.day)} 시험</span></div><dl class="dl"><dt>개념과 계산</dt><dd class="num">${r.quiz} / 40점 (${r.n}문제 가운데 ${r.ok}개)</dd><dt>기출 문제</dt><dd class="num">${r.prob} / 60점</dd></dl>
      <p class="lead">${r.score >= PASS ? '통과했습니다. 다음 단원으로 넘어가도 좋습니다.' : `${PASS}점에 못 미쳤습니다. 틀린 문제와 카드를 복습한 뒤 다시 보세요.`}</p>`;
    else o += `<p class="lead">개념과 계산을 먼저 풀고(40점), 이어서 기출 한 문제를 손으로 풉니다(60점). 모두 50분쯤 걸리고 ${PASS}점부터 통과입니다.</p>`;
    if (S.test) o += `<p class="tip">${esc(CH[S.test.c])} 단원 시험을 보던 중입니다. 새로 시작하면 그 시험은 지워집니다. <a href="#test/${S.test.c}">이어서 보기</a></p>`;
    return o + `<div class="btns" style="margin-top:22px">${r ? '<a class="btn p" href="#today">오늘 화면으로</a>' : ''}<button class="btn${r ? '' : ' p'}" data-a="tstart" data-v="${c}">${r ? '한 번 더 보기' : '시험 시작'}</button></div></div>`;
  }
  const n = x.items.length, a = Math.round(40 * x.ok / n);
  let o = head;
  if (x.done) o += `<div class="score" style="margin-top:18px"><strong>${a}</strong><span>/ 40점 · ${n}문제 가운데 ${x.ok}개를 맞혔습니다</span></div><p class="lead">이제 기출 한 문제를 손으로 풀면 시험이 끝납니다.</p><p style="margin-top:14px"><a class="btn p" href="#solve/${x.pk}">기출 문제 풀기</a></p>`;
  else o += `<p class="lead">계산 문제는 정답과 2% 안쪽이면 맞은 것으로 봅니다. 계산기를 써도 됩니다.</p>`;
  o += `<ol class="qs">${x.items.map((q, i) => {
    const ok = x.done && right(q); let body, why = '';
    if (q.y === 'q') {
      const z = CARD.get(q.key).q;
      body = `<p class="q">${i + 1}. ${sx(z.s)}</p><div class="opts">${q.ord.map(j => `<button class="opt${x.done ? j === 0 ? ' ok' : j === q.v ? ' no' : '' : ''}" data-a="tq" data-v="${i}.${j}" aria-pressed="${q.v === j}"${x.done ? ' disabled' : ''}>${sx(z.a[j])}</button>`).join('')}</div>`; why = z.e;
    } else {
      body = `<p class="q">${i + 1}. ${sx(q.s)}</p><div class="ans"><input type="text" inputmode="decimal" data-tn="${i}" aria-label="${i + 1}번 답" value="${esc(q.v)}"${x.done ? ' disabled' : ''} autocomplete="off"><span>${esc(q.u)}</span></div>`; why = q.e;
    }
    return `<li>${body}${x.done ? `<p class="why"><b${ok ? '' : ' class="err"'}>${ok ? '맞았습니다.' : '틀렸습니다.'}</b> ${sx(why)}</p>` : ''}</li>`;
  }).join('')}</ol>`;
  if (!x.done) { const m = x.items.filter(q => q.y === 'q' ? q.v == null : q.v === '').length; o += `<p style="margin-top:24px" id="tleft" class="mu">${m ? `아직 답하지 않은 문제가 ${m}개 있습니다.` : ''}</p><p style="margin-top:10px"><button class="btn p" data-a="tdone">답안 내기</button></p>`; }
  return o + '</div>';
}
