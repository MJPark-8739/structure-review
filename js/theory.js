'use strict';
/* 이론: 단원별 카드 목록, 카드 한 장, 가리고 외우기, 물어보기, 교재 사진으로 카드 만들기 */

const mineCard = id => { const d = D.mycards.get(id); return d ? { key: 'my_' + id, id, c: d.c, t: d.t || '제목 없는 카드', o: d.o || '', k: d.k || [], f: [], x: d.x || '', imgs: d.imgs || [], mine: true } : null; };
const cardOf = key => CARD.get(key) || (key?.startsWith('my_') ? mineCard(key.slice(3)) : null);
const S = { rev: {}, cover: {}, quiz: {}, ask: {}, g: {}, flow: '', theory: '', pf: { c: '', set: 'core', st: '', q: '', n: 60 } };

/* 이론 화면 맨 위의 갈래 */
function theoryTabs(c) {
  const part = PARTS.findIndex(p => p[1].includes(c));
  const chip = (href, on, s) => `<a class="chip" href="#theory/${href}"${on ? ' aria-current="true"' : ''}>${esc(s)}</a>`;
  return `<div class="slide" style="margin-top:16px">
    ${PARTS.map((p, i) => chip(i === part ? c : p[1].find(x => !chDone(x)) || p[1][0], i === part, p[0])).join('')}${chip(c[0] === 'W' ? c : 'W1', c[0] === 'W', '1교시 용어')}${chip('calc', c === 'calc', '계산기')}${chip('my', c === 'my', '내 카드')}</div>`;
}
function vTheory(arg) {
  if (arg === 'calc') return vCalcTips();
  const c = arg && (CH[arg] || TERM_GROUPS[arg] || arg === 'my') ? arg : S.theory || curCh();
  S.theory = c;
  const terms = Object.keys(TERM_GROUPS), part = PARTS.findIndex(p => p[1].includes(c));
  let out = `<div class="pad"><h1>이론</h1>${theoryTabs(c)}`;
  if (c !== 'my') {
    const list = c[0] === 'W' ? terms : PARTS[part][1];
    out += `<div class="slide" style="margin-top:6px">${list.map(x => `<a class="chip" href="#theory/${x}"${x === c ? ' aria-current="true"' : ''}>${esc(chName(x))}</a>`).join('')}</div>`;
  }
  if (c === 'my') {
    const my = [...D.mycards].sort((a, b) => b[1].at - a[1].at).map(([id]) => mineCard(id));
    out += `<div class="sec"><p class="lead" style="margin:0 0 18px;max-width:40em">${C.sample || !home ? '교재에서 필요한 쪽을 사진으로 찍으면 Claude가 제목, 정의, 키워드를 뽑아 카드로 만듭니다.' : '교재에서 필요한 쪽을 사진으로 찍고 제목과 키워드를 적으면 카드가 됩니다.'} 다른 카드와 똑같이 복습에 나옵니다.</p>
      <a class="btn p" href="#newcard">${ico('camera')}교재 사진으로 카드 만들기</a></div>${my.length ? `<div class="sec tiles">${my.map(k => tile(k)).join('')}</div>` : ''}`;
    return out + '</div>';
  }
  const s = chStat(c), cs = cardsIn(c), isCur = c === curCh();
  out += `<section class="sec"><div class="top"><h2>${esc(chName(c))}</h2><span class="mu">카드 ${s.cards}장 가운데 ${s.learned}장 익힘${s.core ? ` · 필수 문제 ${s.core}개 가운데 ${s.tried}개` : ''}</span></div>
    <div class="tiles">${cs.map(k => tile(k)).join('')}</div>`;
  if (CH[c]) out += `<div class="btns" style="margin-top:22px">${isCur ? '' : `<button class="btn" data-a="setcur" data-v="${c}">오늘 할 일을 이 단원으로 바꾸기</button>`}
    <a class="btn" href="#problems/${c}">이 단원 문제 보기</a>${c === '4-4' ? '' : `<a class="btn" href="#test/${c}">단원 시험 보기</a>`}</div>`;
  return out + '</section></div>';
}

/* 계산기 팁: TI-Nspire CX II CAS를 시험장에서처럼 쓰는 법. 「계산기에 넣기」는 앱의 계산기에 그 식을 넣어 준다 */
const keyTxt = s => esc(s).replace(/\[\[(.+?)\]\]/g, '<kbd>$1</kbd>').replace(/`(.+?)`/g, '<code>$1</code>');
const tryRows = l => `<ul class="kin">${l.map(([e, r, n, a]) => `<li><code>${esc(e)}</code><span class="res num">${esc(r)}</span>${n ? `<span class="sm mu">${esc(n)}</span>` : ''}<button class="chip" data-a="calcput" data-v="${esc(e)}"${a ? ' data-ap' : ''}>계산기에 넣기</button></li>`).join('')}</ul>`;   // a: ctrl 다음 enter로 넣는 줄
function vCalcTips() {
  const G = typeof CALC_GUIDE === 'object' ? CALC_GUIDE : [];
  return `<div class="pad"><h1>이론</h1>${theoryTabs('calc')}
    <section class="sec"><div class="top"><h2>계산기 빨리 쓰기</h2><span class="mu">TI-Nspire CX II CAS</span></div>
      <p class="lead" style="margin:0;max-width:40em">시험장에서 쓰는 순서대로 모았습니다. 「계산기에 넣기」를 누르면 앱의 계산기에 식이 들어갑니다. 같은 식을 실제 계산기에도 넣어 보며 손에 익히세요.</p>
      <div class="btns" style="margin-top:16px"><button class="btn p" data-a="calc">${ico('calc')}계산기 열기</button></div>
      <p class="tip" style="margin-top:16px">글쇠 이름과 함수 쓰는 법은 TI의 설명서를 따랐습니다. <b>menu 뒤의 번호</b>는 CX II CAS(OS 5.4) 기준이고 OS 버전에 따라 다를 수 있으니, 기기 화면에서 한 번 확인해 두세요. 「해 보기」의 값은 이 앱의 계산기로 확인한 것이고, 문자식은 기기에서 항의 순서가 다르게 보일 수 있습니다.</p>
      <div class="slide" style="margin-top:14px">${G.map((s, i) => `<button class="chip" data-a="calcsec" data-v="${i}">${esc(s.h)}</button>`).join('')}</div></section>
    ${G.map((s, i) => `<section class="sec" id="ct${i}"><h2>${esc(s.h)}</h2><div class="ctips">${s.tips.map(t => `<article><h3>${esc(t.t)}</h3>${t.p.map(p => `<p>${keyTxt(p)}</p>`).join('')}${t.try?.length ? `<p class="sm mu" style="margin-top:12px">해 보기${t.try.length > 1 ? ' · 위에서부터 차례로 넣습니다' : ''}</p>${tryRows(t.try)}` : ''}</article>`).join('')}</div></section>`).join('')}
    <p class="sm mu" style="margin-top:28px">참고한 설명서: ${(typeof CALC_SOURCES === 'object' ? CALC_SOURCES : []).map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`).join(', ')}</p></div>`;
}

function vCard(key) {
  const k = cardOf(key);
  if (!k) return missing('카드를 찾지 못했습니다', 'theory');
  const list = k.mine ? [...D.mycards.keys()].map(id => 'my_' + id) : cardsIn(k.c).map(x => x.key), i = list.indexOf(key);
  const d = D.cards.get(key) || {}, due = isDue(key);
  if (S.cover[key] === undefined) S.cover[key] = due;
  const cov = S.cover[key], rev = S.rev[key] ||= new Set();
  const hide = (n, label, body) => cov && !rev.has(n) ? `<button data-a="reveal" data-v="${n}" data-k="${esc(key)}">${label}</button>` : body;
  const back = S.flow === 'today' ? ['today', '오늘'] : k.mine ? ['theory/my', '내 카드'] : [`theory/${k.c}`, chName(k.c)];

  let fig = '';
  if (k.g) fig = `<div class="board">${picture(k)}</div>`;
  else if (k.imgs?.length) fig = k.imgs.map(id => `<button class="scan" data-a="zoom" data-v="${esc(blobUrl(id))}">${shot(blobUrl(id), '교재 사진')}</button>`).join('');
  const pic = `<div class="c1">${fig}${k.term ? `<p class="sm mu" style="margin-top:10px">답안에는 이 그림을 손으로 그려 넣습니다.</p>` : ''}</div>`;
  let sub = '';
  if (k.q) sub = quizBox(key, k.q);
  if (k.term) sub = `<h2>답안 써 보기</h2><p>펜으로 10분 동안 정의, 그림, 키워드를 써 보고 채점받을 수 있습니다.</p><p style="margin-top:12px"><a class="btn" href="#solve/${esc(key)}">10분 답안 쓰기</a></p>`;
  const left = `<div class="left">${pic}${sub ? `<section class="c3">${sub}</section>` : ''}</div>`;

  let r = `<div class="c2"><p class="mu">${esc(chName(k.c))}${i >= 0 ? ` · ${list.length}장 가운데 ${i + 1}번째` : ''}</p><h1 style="margin-top:2px">${esc(k.t)}</h1>${k.e ? `<p class="mu">${esc(k.e)}</p>` : ''}${due ? `<p class="tip" style="margin-top:14px">복습할 카드입니다. 뜻을 먼저 떠올려 본 다음 눌러서 확인하세요.</p>` : ''}
    <div class="lead keys" style="border:0;margin-top:${cov ? 18 : 10}px">${hide('o', '정의 보기', `<p>${sx(k.o)}</p>`)}</div>
    <section class="blk"><div class="top"><h2>키워드</h2><button class="btn t" data-a="cover" data-v="${esc(key)}">${cov ? '모두 보기' : '가리고 외우기'}</button></div>
    <ul class="keys" style="margin-top:4px">${k.k.map((q, n) => `<li><b>${sx(q[0])}</b><span>${hide('k' + n, '눌러서 확인', sx(q[1]))}</span></li>`).join('')}</ul></section>`;
  if (k.f?.length) r += `<section class="blk"><h2>공식</h2><div class="eqs">${cov && !rev.has('f') ? `<button class="btn" data-a="reveal" data-v="f" data-k="${esc(key)}">공식 보기</button>` : k.f.map(f => `<div>${tex(f, true)}</div>`).join('')}</div>${k.p && SHEET(k.p) ? `<button class="btn t" data-a="zoom" data-v="${SHEET(k.p)}" data-ink="1">정석 공식 요약 ${k.p}쪽 보기</button>` : ''}</section>`;
  if (k.x) r += `<div class="tip"><h3>시험에서는</h3><p>${sx(k.x)}</p></div>`;
  const box = askBox(key); if (box) r += `<section class="blk" id="ask">${box}</section>`;
  r += keptBox(key);
  r += `<label class="field"><span>메모</span><textarea data-memo="${esc(key)}" rows="3" placeholder="헷갈리는 점이나 나만의 암기법">${esc(d.memo || '')}</textarea></label>`;
  if (k.mine) r += `<p style="margin-top:16px"><button class="btn t" data-a="delcard" data-v="${esc(k.id)}">${S.del === key ? '한 번 더 누르면 지웁니다' : '이 카드 지우기'}</button></p>`;
  const ng = kWhen(addDays(today(), 1)), ok = kWhen(nextDue(d));
  const dock = `<div class="dock"><p class="sm mu">${ng === ok ? `어느 쪽을 눌러도 ${ng} 한 번 더 나옵니다.` : `알겠음은 ${ok}, 다시 볼래요는 ${ng} 나옵니다.`}</p><button class="btn" data-a="rate" data-v="0" data-k="${esc(key)}">다시 볼래요</button><button class="btn p" data-a="rate" data-v="1" data-k="${esc(key)}">알겠음</button></div>`;
  return `<div class="pad"><a class="back" href="#${back[0]}">${ico('back')}${esc(back[1])}</a><div class="card">${left}${r}</div></div>${dock}</div>`;
}
const nextDue = d => { const s = !d.first ? 0 : d.last === today() ? Math.max(d.s, d.p ?? 0) : Math.min((d.s ?? 0) + 1, STEP_CARD.length - 1); return addDays(today(), STEP_CARD[s]); };

/* 확인 문제: 첫 번째 보기가 정답이라 섞어서 보여 준다 */
function quizBox(key, q) {
  const z = S.quiz[key] ||= { ord: shuffle(q.a.map((_, i) => i)), pick: null };
  return `<h2>확인 문제</h2><p>${sx(q.s)}</p><div class="opts">${z.ord.map(i => {
    const cl = z.pick == null ? '' : i === 0 ? ' ok' : i === z.pick ? ' no' : '';
    return `<button class="opt${cl}" data-a="quiz" data-v="${i}" data-k="${esc(key)}"${z.pick == null ? '' : ' disabled'}>${sx(q.a[i])}</button>`;
  }).join('')}</div>${z.pick == null ? '' : `<p class="why" role="status"><b>${z.pick === 0 ? '맞았습니다.' : '틀렸습니다.'}</b> ${sx(q.e)}</p>`}`;
}

/* 물어보기: 카드는 카드 내용으로, 문제는 문제와 풀이 그림으로 묻는다. 답은 저절로 남는다.
   Claude 키가 없으면 같은 질문을 Claude 앱으로 넘긴다 */
const QUICK = ['더 쉽게 설명해 줘', '숫자를 넣은 예제로 보여 줘', '시험 답안에는 어떻게 써?'];
const QUICK_SOL = ['이 풀이에 쓰인 이론을 설명해 줘', '풀이를 한 줄씩 쉽게 풀어 줘', '왜 이 방법으로 푸는지 알려 줘'];
const qaOf = key => D.qa.get(key)?.l || [];
function askBox(key) {
  const k = cardOf(key), it = k ? null : itemOf(key), ai = !!C.sample; if (!(k || it) || (!ai && !home)) return '';
  const a = S.ask[key] || {}, off = a.run ? ' disabled' : '';
  return `<h2>${k ? '이해가 안 되면 물어보기' : '풀이에 대해 물어보기'}</h2>
    ${ai ? '' : `<p class="mu">질문을 고르거나 적으면 ${k ? '카드 내용과 함께' : '문제와 풀이 그림을 붙여'} Claude 앱으로 넘깁니다.</p>`}
    <div class="chips" style="margin:${ai ? 4 : 10}px 0 12px">${(k ? QUICK : QUICK_SOL).map(q => `<button class="chip" data-a="ask" data-v="${esc(q)}" data-k="${esc(key)}"${off}>${esc(q)}</button>`).join('')}</div>
    <div class="ask"><input type="text" enterkeyhint="send" aria-label="물어볼 내용" placeholder="${k ? '예: 왜 단부 모멘트가 더 커?' : '예: 여기서 왜 이 식을 써?'}" autocomplete="off" value="${esc(a.typed || '')}" data-typed="${esc(key)}"><button class="btn p" data-a="asksend"${off}>${ai ? '묻기' : ico('share') + '보내기'}</button></div>
    ${ai ? `<div id="askout">${askOut(key)}</div>` : `<p class="sm mu" style="margin-top:10px">${k ? '공유 창에서 Claude를 고르면 새 대화에 질문이 들어갑니다. 공유 창에 Claude가 없으면' : '공유 창에서 Claude를 고르면 그림과 질문이 새 대화로 넘어갑니다. 질문은 복사도 해 두니 입력 칸이 비어 있으면 붙여 넣어 주세요. 공유 창에 Claude가 없으면 거기서 이미지 저장을 고른 다음'} <a href="https://claude.ai/new" target="_blank" rel="noopener" data-a="asklink" data-k="${esc(key)}">질문을 복사하고 Claude 열기</a>를 ${k ? '눌러 주세요.' : '눌러, 저장한 그림을 붙여 주세요.'} 이 앱 안에서 바로 답을 받으려면 <a href="#setup">설정</a>에서 Claude 키를 넣으면 됩니다.</p>`}`;
}
const relBtns = l => { l = (l || []).filter(c => CARD.has(c)); return l.length ? `<div class="btns" style="margin-top:12px">${l.map(c => `<a class="btn" href="#card/${esc(c)}">${esc(CARD.get(c).t)} 카드 보기</a>`).join('')}</div>` : ''; };
/* 지난 질문과 답. Claude를 쓸 수 없는 화면에서도 보인다. 지금 위에 보이는 답은 뺀다 */
function keptBox(key) {
  const now = S.ask[key]?.id, l = qaOf(key).filter(x => x.id !== now);
  return l.length ? `<section class="blk"><h2>지난 질문과 답</h2><ul class="rows">${l.map(x => `<li><details data-id="${esc(key)}.${esc(x.id)}"${S.open?.has(key + '.' + x.id) ? ' open' : ''}><summary class="row" style="cursor:pointer;min-height:56px"><span class="b"><h3>${esc(x.q)}</h3></span></summary><div class="md" style="padding:4px 0 14px">${md(x.a)}${relBtns(x.rel)}<p><button class="btn t" data-a="askdrop" data-v="${esc(x.id)}" data-k="${esc(key)}">지우기</button></p></div></details></li>`).join('')}</ul></section>` : '';
}
function askOut(key) {
  const a = S.ask[key]; if (!a?.q) return '';
  return `<p style="margin-top:16px"><b>${esc(a.q)}</b></p><div class="md" aria-live="polite">${a.text ? md(a.text) : ''}</div>${a.run ? '' : relBtns(a.rel)}
    ${a.run ? `<div class="busy"><i></i><span>${a.text ? '이어서 쓰고 있습니다.' : a.pics ? '문제와 풀이를 읽고 있습니다. 1분쯤 걸릴 수 있습니다.' : '생각하고 있습니다. 1분쯤 걸릴 수 있습니다.'}</span><button class="btn t" data-a="askstop" data-k="${esc(key)}">그만두기</button></div>` : ''}
    ${a.err ? `<p class="err" style="margin-top:10px">${esc(a.err)}</p>` : ''}
    ${!a.run && a.id ? `<p class="sm mu" style="margin-top:10px">이 답은 저장했습니다. 이어서 더 물어볼 수 있습니다.</p>` : ''}`;
}
const talk = prev => prev.length ? `앞서 나눈 문답\n${prev.map(([a, b]) => `질문: ${a}\n답: ${b}`).join('\n\n')}\n\n` : '';
const cardPrompt = (k, q, prev) => `건축구조기술사 필기시험을 준비하는 사람이 이론 카드를 보다가 질문했다. 카드 내용을 바탕으로 한국어 존댓말로 답한다.
- 핵심부터 말하고, 전체 400자 안팎으로 짧게 쓴다. 필요하면 짧은 목록을 쓴다.
- 수식은 $...$ 안에 LaTeX로 쓴다. 제목 표시(#)와 표는 쓰지 않는다.
- 설계기준의 숫자나 조항은 확실하지 않으면 "기준에서 확인이 필요하다"고 쓴다.

카드 제목: ${k.t} (${chName(k.c)})
정의: ${k.o}
키워드: ${k.k.map(x => x.join(': ')).join(' / ')}
${k.f?.length ? '공식: ' + k.f.join(' ; ') : ''}
${k.x ? '시험에서는: ' + k.x : ''}

${talk(prev)}질문: ${q}`;
/* 답의 맨 끝 "관련 카드: 번호, 번호" 줄은 떼어 단추로 보여 준다 */
function cutRel(s) {
  const m = s.match(/\n[^\n가-힣]*관련 카드\s*[:：]([^\n]*)\s*$/); if (!m) return [s, []];
  return [s.slice(0, m.index).trimEnd(), (m[1].match(/[A-Za-z0-9_-]+/g) || []).filter(x => CARD.has(x)).slice(0, 2)];
}
async function ask(key, q) {
  q = (q || '').trim(); const k = cardOf(key), it = k ? null : itemOf(key); if (!(k || it) || !q || S.ask[key]?.run) return;
  if (!C.sample) { askOutside(key, q); return; }
  const was = S.ask[key], prev = [...(was?.prev || []), ...(was?.id ? [[was.q, was.text]] : [])].slice(-3);   // 이어 묻는 질문에는 앞의 문답을 함께 보낸다
  const a = S.ask[key] = { q, run: true, text: '', ctl: new AbortController(), prev, pics: !k };
  changed();
  const paint = () => { const o = $('#askout'); if (o && route().arg === key) o.innerHTML = askOut(key); };
  try {
    const p = k ? { prompt: cardPrompt(k, q, prev) } : await solPrompt(it, q, prev), merged = !home && p.head;
    const { text } = await C.sample(merged ? `${p.head}\n\n${p.prompt}` : p.prompt, { images: p.images, head: merged ? undefined : p.head, cache: false, signal: a.ctl.signal, onText: ({ text }) => { a.text = cutRel(text)[0]; paint(); } });
    [a.text, a.rel] = cutRel(text);
    if (a.text) { a.id = uid(); put('qa', key, { l: [{ id: a.id, q, a: a.text.slice(0, 6000), rel: a.rel, at: Date.now() }, ...qaOf(key)].slice(0, 12) }); }
  } catch (e) { a.text = cutRel(e?.text || '')[0]; a.err = e?.code ? aiSays(e) : '문제나 풀이 그림을 불러오지 못했습니다. 한 번 더 눌러 주세요.'; }
  a.run = false; changed();
}
/* Claude가 쓴 글: 모두 글자로 바꾼 다음 문단, 목록, 굵은 글씨, 수식만 살린다 */
function md(src) {
  const m = [], put = (x, big) => `\u0001${m.push(tex(x, big)) - 1}\u0002`;
  const s = esc(String(src).replace(/[\u0001\u0002]/g, '').replace(/\$\$([\s\S]+?)\$\$/g, (_, x) => put(x, true)).replace(/\$([^$\n]+?)\$/g, (_, x) => put(x, false))).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  let out = '', ul = false;
  for (const raw of s.split('\n')) {
    const li = raw.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)/), line = raw.replace(/^#+\s*/, '').trim();
    if (li) { out += (ul ? '' : '<ul>') + `<li>${li[1]}</li>`; ul = true; continue; }
    if (ul) { out += '</ul>'; ul = false; }
    if (line) out += `<p>${line}</p>`;
  }
  return (ul ? out + '</ul>' : out).replace(/\u0001(\d+)\u0002/g, (_, i) => m[+i]);
}
/* Claude 호출이 실패했을 때 할 말 */
const AI_OFF = ['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed'];
function aiSays(e) {
  const c = e?.code || '';
  if (c === 'cancelled') return '';
  if (AI_OFF.includes(c)) { C.sample = null; return '이 화면에서는 Claude를 쓸 수 없습니다. 직접 채점과 카드는 그대로 쓸 수 있습니다.'; }
  if (c === 'images_unavailable') { C.maxImg = 0; return '이 화면에서는 사진을 Claude에게 보낼 수 없습니다. 직접 채점으로 기록해 주세요.'; }
  if (c === 'bad_key') { return 'API 키가 맞지 않습니다. 설정에서 키를 다시 넣어 주세요.'; }
  if (c === 'no_credit') return 'API 크레딧이 떨어졌습니다. Claude Console에서 남은 크레딧을 확인해 주세요. 그동안 직접 채점은 쓸 수 있습니다.';
  if (c === 'overloaded') return '지금은 Claude 서버가 붐빕니다. 잠시 뒤에 다시 눌러 주세요.';
  if (c === 'offline') return '인터넷에 연결되어 있지 않습니다. 연결한 뒤 다시 눌러 주세요.';
  if (c === 'rejected') return 'Claude가 이 요청을 받지 않았습니다. 사진을 줄이거나 다시 찍어 눌러 주세요.';
  if (c === 'rate_limited') return '지금은 Claude 사용 한도에 걸렸습니다. 잠시 뒤에 다시 눌러 주세요.';
  if (c === 'session_expired') return 'Claude 로그인이 풀렸습니다. 다시 로그인한 뒤 눌러 주세요.';
  if (c === 'image_rejected') return '사진을 읽지 못했습니다. 다른 사진으로 바꿔 주세요.';
  if (c === 'refused') return 'Claude가 답하지 않았습니다. 문제와 답안만 보이게 다시 찍거나 질문을 바꿔 주세요.';
  if (c === 'empty_completion' || c === 'invalid_json') return '답이 끝까지 오지 않았습니다. 한 번 더 눌러 주세요.';
  return '연결이 끊겼습니다. 한 번 더 눌러 주세요.';
}
const missing = (s, to) => `<div class="pad"><h1>${s}</h1><p class="lead">지워졌거나 아직 불러오는 중일 수 있습니다.</p><p style="margin-top:20px"><a class="btn p" href="#${to}">돌아가기</a></p></div>`;

/* 카드 평가 뒤에 갈 곳 */
function afterCard(key) {
  const p = plan(), nx = p.due.find(x => x[1] === 'card' && x[2] !== key);
  if (S.flow === 'today') return nx ? `card/${nx[2]}` : p.cTodo[0] ? `card/${p.cTodo[0].key}` : p.wTodo[0] ? `card/${p.wTodo[0].key}` : 'today';
  const k = cardOf(key), l = k.mine ? [] : cardsIn(k.c), i = l.indexOf(k), n = [...l.slice(i + 1), ...l.slice(0, i)].find(x => !learned(x.key));
  return n ? `card/${n.key}` : k.mine ? 'theory/my' : `theory/${k.c}`;
}
