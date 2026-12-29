'use strict';
/* 오늘 화면: 시험까지의 일정을 연속보로 그리고, 오늘 할 일을 아래에 놓는다 */

function beam(W) {
  const t = today(), second = t > EXAMS[0].d, ex = second ? EXAMS[1] : EXAMS[0], list = second ? PHASES2 : PHASES;
  const a = list[0].a, all = gap(a, ex.d), L = 16, R = 26, y = 70;
  const X = d => L + (W - L - R) * clamp(gap(a, d), 0, all) / all;
  const n = v => v.toFixed(1);
  let s = `<line x1="${L}" y1="${y}" x2="${W - R}" y2="${y}" stroke="#fff" stroke-width="5"/>`;
  list.forEach((p, i) => {
    const x1 = X(p.a), x2 = i + 1 < list.length ? X(list[i + 1].a) : W - R, c = (x1 + x2) / 2, on = p.a <= t && t < (list[i + 1]?.a || ex.d);
    const rate = phaseRate(p), bow = h => `M${n(x1)} ${y + 3}Q${n(c)} ${n(y + 3 + h * 2)} ${n(x2)} ${y + 3}`;
    s += `<path d="${bow(34)}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.5" stroke-dasharray="5 4"/>`;
    if (rate) s += `<path d="${bow(34 * rate)}z" fill="#fff" fill-opacity=".9"/>`;
    s += `<text x="${n(c)}" y="130" text-anchor="middle" font-size="14" fill="#fff" ${on ? 'font-weight="700"' : 'fill-opacity=".86"'}>${esc(p.t)}${rate ? ` ${Math.round(rate * 100)}%` : ''}</text>`;
    s += i ? `<circle cx="${n(x1)}" cy="${y + 9}" r="5.5" fill="var(--blue)" stroke="#fff" stroke-width="2"/>` : `<path d="M${n(x1)} ${y + 3}l-8 13h16z" fill="var(--blue)" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>`;
    const d = toDate(p.a); s += `<text x="${n(x1)}" y="${y + 33}" text-anchor="middle" font-size="13" fill="#fff" fill-opacity=".86">${d.getMonth() + 1}/${d.getDate()}</text>`;
  });
  s += `<circle cx="${W - R}" cy="${y + 9}" r="5.5" fill="var(--blue)" stroke="#fff" stroke-width="2"/>`;
  s += `<text x="${W - 2}" y="${y - 14}" text-anchor="end" font-size="15" font-weight="700" fill="#fff">${kDay(ex.d)} 시험</text>`;
  const x = X(t), end = x > W - 190;
  s += `<path d="M${n(x)} 6V${y - 12}" stroke="#ff9a8f" stroke-width="4.5"/><path d="M${n(x)} ${y - 3}l-8-14h16z" fill="#ff9a8f"/>`;
  s += `<text x="${n(end ? x - 11 : x + 11)}" y="19" ${end ? 'text-anchor="end"' : ''} font-size="15" font-weight="700" fill="#fff">오늘</text>`;
  return `<svg width="${W}" height="140" viewBox="0 0 ${W} 140" role="img" aria-label="시험까지의 일정. 지금은 ${esc((list.find((p, i) => p.a <= t && t < (list[i + 1]?.a || ex.d)) || list[0]).t)} 구간입니다." data-x="${n(x)}">${s}</svg>`;
}

const tick = done => `<span class="tick">${done ? ico('check') : ''}</span>`;
const stateOfCard = k => {
  const d = D.cards.get(k); if (!d?.first) return ['', ''];
  return isDue(k) ? ['no', '복습할 때'] : ['ok', d.last === today() ? '오늘 익힘' : `${kWhen(d.due)} 복습`];
};
function tile(k, done, note) {
  const [cl, s] = done ? ['ok', '마침'] : note ? ['', note] : stateOfCard(k.key);
  return `<a class="tile${done ? ' done' : ''}" href="#card/${esc(k.key)}"><div class="fig">${k.g ? picture(k) : k.imgs?.[0] ? shot(blobUrl(k.imgs[0])) : ''}</div>
    <div class="cap"><h3>${esc(k.t)}</h3>${s ? `<span class="st ${cl}">${cl === 'ok' ? ico('check') : ''}${s}</span>` : ''}</div></a>`;
}
const scoreTag = k => { const a = lastTry(k); return a ? `<span class="st num ${a.score >= PASS ? 'ok' : 'no'}">${a.score}점</span>` : ''; };
function probRow(key, done, right = '') {
  const it = itemOf(key); if (!it) return '';
  const peek = it.imgs[0] ? `<span class="peek${it.ink ? '' : ' photo'}">${pic(it.imgs[0])}</span>` : '';
  return `<li><a class="row${done ? ' done' : ''}" href="#solve/${esc(key)}">${tick(done)}<span class="b"><h3>${esc(it.t)}</h3><p>${esc([chName(it.c), it.src, it.page].filter(Boolean).join(' · '))}</p></span>${right || scoreTag(key)}${peek}</a></li>`;
}

function vToday() {
  const p = plan(), ex = nextExam(), cur = curCh(), st = chStat(cur), n = p.done + p.todo;
  const dday = ex ? gap(p.t, ex.d) : 0, note = saveNote(), mech = ORDER.every(chDone);
  const sec = (h, right, body) => `<section class="sec"><div class="top"><h2>${h}</h2><span class="mu">${right}</span></div>${body}</section>`;
  let out = `<header class="hero"><p class="day">${kDay(p.t)} ${kWeek(p.t)}</p>
    <h1>${ex ? dday ? `${ex.n}회까지 ${dday}일` : `오늘은 ${ex.n}회 시험일입니다` : '143회까지 모두 끝났습니다'}</h1>
    <p class="now">${mech ? '역학 단원을 모두 한 번 끝냈습니다.' : `지금 단원은 ${esc(CH[cur])}입니다. ${st.core ? `필수 문제 ${st.core}개 가운데 ${st.tried}개를 풀었습니다.` : `이론 카드 ${st.cards}장 가운데 ${st.learned}장을 익혔습니다.`}`}</p>
    <div class="beam" id="beam">${beam(beamW())}</div></header><div class="pad">`;
  out += `<div class="top"><h2>오늘 할 일</h2><span class="mu num">${p.todo ? `${n}개 가운데 ${p.done}개 마침 · 남은 시간 약 ${kTime(Math.max(5, Math.round(p.left / 5) * 5))}` : ''}</span></div>`;
  if (!p.todo) out += `<p class="lead">오늘 몫을 모두 마쳤습니다. 시간이 남으면 아래에서 더 할 수 있습니다.</p>`;

  if (p.due.length || p.again.length) {
    const cards = p.dueC;
    let b = '<ul class="rows">';
    if (p.agC.length && !cards.length) b += `<li class="row done">${tick(true)}<span class="b"><h3>카드 ${p.agC.length}장을 다시 봤습니다</h3></span></li>`;
    b += p.agP.map(k => probRow(k, true)).join('');
    if (cards.length) {
      const names = cards.slice(0, 3).map(k => cardOf(k)?.t).filter(Boolean).join(', ');
      b += `<li><a class="row" href="#card/${esc(cards[0])}">${tick(false)}<span class="b"><h3>카드 ${cards.length}장 다시 보기</h3><p>${esc(names)}${cards.length > 3 ? ` 외 ${cards.length - 3}장` : ''}</p></span><span class="st">${kTime(cards.length * 2)}</span></a></li>`;
    }
    b += p.dueP.map(k => probRow(k, false)).join('');
    const late = p.wait.filter(x => x[1] === 'solve').length;
    if (late) b += `</ul><p class="sm mu" style="margin-top:12px">다시 풀 문제가 ${late}개 더 있습니다. 내일부터 차례로 나오고, <a href="#wrong">오답</a>에서 먼저 풀어도 됩니다.</p><ul>`;
    out += sec('복습', '', b + '</ul>');
  }
  if (p.tTodo) out += sec('단원 시험', '약 50분', `<ul class="rows"><li><a class="row" href="#test/${p.tTodo}">${tick(false)}<span class="b"><h3>${esc(CH[p.tTodo])} 단원 시험</h3><p>개념과 계산 10문제, 기출 1문제. ${PASS}점부터 통과</p></span></a></li></ul>`);
  if (p.tDone) out += sec('단원 시험', '', `<ul class="rows"><li><a class="row done" href="#test/${p.tDone.c}">${tick(true)}<span class="b"><h3>${esc(CH[p.tDone.c])} 단원 시험</h3></span><span class="st num ${p.tDone.score >= PASS ? 'ok' : 'no'}">${p.tDone.score}점</span></a></li></ul>`);

  const cs = [...p.cDone.map(k => tile(k, true)), ...p.cTodo.map(k => tile(k, false, chName(k.c)))], ws = [...p.wDone.map(k => tile(k, true)), ...p.wTodo.map(k => tile(k, false, '1교시 용어'))];
  if (cs.length + ws.length) out += sec('이론', '카드 한 장에 15분', `<div class="tiles">${cs.join('')}${ws.join('')}</div>`);
  if (p.pDone.length + p.pTodo.length) out += sec('기출 문제', '한 문제에 25분', `<ul class="rows two">${p.pDone.map(k => probRow(k, true)).join('')}${p.pTodo.map(k => probRow(k, false)).join('')}</ul>`);

  out += `<div class="sec btns"><button class="btn${p.todo ? '' : ' p'}" data-a="more">${ico('plus')}카드와 문제 하나씩 더 하기</button><a class="btn" href="#new">${ico('camera')}기출 책 문제 사진으로 올리기</a></div>`;
  if (home && !home.ready) out += `<p class="tip">책 문제는 <a href="#setup">설정</a>에서 저장소를 연결하면 나옵니다. 그 전에도 이론 카드는 모두 볼 수 있습니다.</p>`;
  if (note) out += `<p class="sec sm mu">${note}</p>`;
  return out + '</div>';
}
const beamW = () => { const w = document.documentElement.clientWidth; return Math.max(760, Math.min(w >= 900 ? w - 92 - 72 : w - (w >= 700 ? 56 : 40), 1600)); };
function hookToday() {
  const b = $('#beam'); if (!b) return;
  const x = +b.firstElementChild.dataset.x; b.scrollLeft = Math.max(0, x - b.clientWidth * .3);
}
