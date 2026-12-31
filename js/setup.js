'use strict';
/* 설정: 홈 화면에 추가하기, 저장소 연결, Claude 키, 이 앱 */

S.set = { token: '', key: '', repo: '', err: '', kerr: '', run: '', here: false, ask: null };
const APPLE = /iPad|iPhone/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const ALONE = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); S.set.ask = e; changed(); });
addEventListener('appinstalled', () => { S.set.ask = null; changed(); });

const LINK_ERR = {
  bad_token: '토큰이 맞지 않습니다. 복사한 토큰을 처음부터 끝까지 붙여 넣었는지 확인해 주세요.',
  missing: '이 토큰으로는 저장소가 보이지 않습니다. 토큰을 만들 때 Repository access에서 이 저장소를 골랐는지 확인해 주세요.',
  no_write: '저장소를 볼 수는 있지만 기록을 올릴 수 없습니다. 토큰의 Contents 권한을 Read and write로 바꿔 주세요.',
  public: '이 저장소는 누구나 볼 수 있는 공개 상태라 연결하지 않았습니다. GitHub에서 비공개로 바꾼 다음 다시 눌러 주세요.',
  no_book: '저장소에 책 자료가 없습니다. 저장소 이름이 맞는지 확인해 주세요.',
  offline: '인터넷에 연결되어 있지 않습니다. 연결한 뒤 다시 눌러 주세요.',
  busy: 'GitHub가 잠시 요청을 받지 않습니다. 1분쯤 뒤에 다시 눌러 주세요.',
};
const kWhenAt = at => { const d = new Date(at), day = ymd(d); return `${day === today() ? '오늘' : kDay(day)} ${d.getHours()}시 ${pad(d.getMinutes())}분`; };
const out_ = (href, s, cls = 'btn') => `<a class="${cls}" href="${esc(href)}" target="_blank" rel="noopener">${s}</a>`;
const secret = (k, v, ph) => `<input type="text" class="secret" data-set="${k}" value="${esc(v)}" placeholder="${ph}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">`;
const SHARE = '<svg class="share" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="네모에서 화살표가 위로 나오는 모양"><path d="M12 14.5V3m-4 3.8L12 3l4 3.8M8 10H5.5v11h13V10H16"/></svg>';

function vSetup() {
  const { cfg, st } = home, x = S.set, on = !!cfg.token, first = !on && !ALONE && APPLE && !x.here;   // 아이패드 Safari에서 처음 열었을 때는 홈 화면에 추가하는 법만 보여 준다
  let out = `<div class="pad" style="max-width:760px">${on || home.ready ? `<a class="back" href="#progress">${ico('back')}진도</a>` : ''}<h1>${on ? '설정' : first ? '홈 화면에 추가해 주세요' : '처음 한 번만 연결해 주세요'}</h1>`;

  if (!ALONE && APPLE) {
    out += `<section class="blk">${first ? '' : '<h2>홈 화면에 추가하기</h2>'}<ol class="steps">
      <li>Safari의 공유 단추 ${SHARE}를 누릅니다.</li>
      <li><b>홈 화면에 추가</b>를 고르고 <b>추가</b>를 누릅니다.</li>
      <li>홈 화면에 생긴 <b>구조기술사</b> 아이콘으로 다시 엽니다.</li></ol>
      <p class="tip">저장소 연결은 아이콘으로 연 화면에서 해 주세요. Safari에서 연결한 내용은 홈 화면 앱으로 넘어가지 않습니다.</p></section>`;
    if (first) return out + `<p style="margin-top:22px"><button class="btn t" data-a="here">Safari에서 그대로 쓰기</button></p></div>`;
  } else if (!ALONE) out += `<section class="blk"><h2>바탕화면에 추가하기</h2>${x.ask ? `<p>누르면 이 컴퓨터에 앱으로 설치되고, 다음부터는 아이콘으로 열 수 있습니다.</p><p style="margin-top:12px"><button class="btn" data-a="install">이 컴퓨터에 설치하기</button></p>` : '<p>Chrome이나 Edge에서는 주소창 오른쪽의 설치 단추를 누르면 앱으로 설치됩니다. 이미 설치했다면 그 아이콘으로 열어 주세요.</p>'}</section>`;

  out += on ? linked(cfg, st, x) : linkBox(cfg, x);
  if (on || home.ready || cfg.key) out += claudeBox(cfg, x);
  out += `<section class="blk"><h2>이 앱</h2><p class="mu">버전 ${esc(home.v)}. 새 버전은 앱을 열 때 저절로 들어옵니다.</p><p style="margin-top:10px"><button class="btn" data-a="update"${x.run === 'update' ? ' disabled' : ''}>새 버전 확인하기</button></p></section>`;
  return out + '</div>';
}

function linkBox(cfg, x) {
  const name = x.repo || (cfg.owner ? `${cfg.owner}/${cfg.repo}` : ''), [owner, repo] = name.split('/');
  const make = `https://github.com/settings/personal-access-tokens/new?name=structure-review&description=${encodeURIComponent('건축구조기술사 공부 앱')}${owner ? `&target_name=${encodeURIComponent(owner)}` : ''}&expires_in=366&contents=write`;
  return `<section class="blk"><h2>책과 기록 연결하기</h2><p>책 그림과 공부 기록은 나만 볼 수 있는 비공개 저장소에 있습니다. 토큰을 한 번 넣으면 이 기기에서는 계속 열립니다.</p>
    <ol class="steps"><li>${out_(make, 'GitHub에서 토큰 만들기')}<p class="sm mu" style="margin-top:6px">이름, 기간 1년, 권한은 미리 채워져 있습니다.</p></li>
    <li>Repository access에서 <b>Only select repositories</b>를 누르고 <b>${esc(repo || 'structure-review-data')}</b>만 고릅니다.</li>
    <li>맨 아래 <b>Generate token</b>을 누르고, 나온 토큰을 복사해 여기에 붙여 넣습니다.</li></ol>
    <label class="field"><span>토큰</span>${secret('token', x.token, 'github_pat_로 시작합니다')}</label>
    <details class="more" data-id="setrepo"${S.open?.has('setrepo') || !cfg.owner ? ' open' : ''}><summary>다른 저장소 쓰기</summary><label class="field" style="margin-top:6px"><span>저장소</span><input type="text" data-set="repo" value="${esc(name)}" placeholder="주인/저장소" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"></label></details>
    ${x.err ? `<p class="err" role="alert" style="margin-top:14px">${esc(x.err)}</p>` : ''}
    ${x.run === 'link' ? '<div class="busy"><i></i><span>저장소를 확인하고 있습니다.</span></div>' : `<div class="btns" style="margin-top:18px"><button class="btn p" data-a="link">연결하기</button><button class="btn" data-a="skip">연결하지 않고 이론부터 보기</button></div>`}
    <p class="sm mu" style="margin-top:12px">토큰은 이 기기에만 저장되고, GitHub에 연결할 때만 씁니다.</p></section>`;
}

function linked(cfg, st, x) {
  const left = pend.length, dt = (a, b) => `<dt>${a}</dt><dd>${b}</dd>`;
  const say = st.err && LINK_ERR[st.err] ? LINK_ERR[st.err].replace(' 다시 눌러 주세요.', ' 자동으로 다시 맞춥니다.') : st.err ? 'GitHub와 맞추지 못했습니다. 잠시 뒤에 자동으로 다시 맞춥니다.' : '';
  return `<section class="blk"><h2>책과 기록</h2><dl class="dl">${dt('저장소', `${esc(cfg.owner)}/${esc(cfg.repo)}`)}${dt('마지막 저장', st.busy ? '지금 맞추는 중' : st.at ? kWhenAt(st.at) : '아직 없음')}${dt('올릴 기록', left ? `${left}개 남음` : '모두 올렸습니다')}${dt('책 그림', st.all ? st.got < st.all ? `${st.all}장 가운데 ${st.got}장 받음` : `${st.all}장 모두 받음` : '확인하는 중')}</dl>
    ${say ? `<p class="err" role="alert" style="margin-top:12px">${esc(say)}</p>` : ''}
    <div class="btns" style="margin-top:16px"><button class="btn" data-a="sync"${st.busy ? ' disabled' : ''}>지금 맞추기</button><button class="btn" data-a="unlink">${x.sure ? '한 번 더 누르면 연결을 끊습니다' : '토큰 바꾸기'}</button></div>
    ${x.sure ? '<p class="sm mu" style="margin-top:10px">연결을 끊어도 이 기기의 기록과 책 그림은 그대로 남습니다. 새 토큰을 넣으면 이어집니다.</p>' : ''}</section>`;
}

function claudeBox(cfg, x) {
  const m = D.meta.get('ai-' + today().slice(0, 7)), opt = (v, s) => `<option value="${v}"${v === cfg.model ? ' selected' : ''}>${s}</option>`;
  let o = `<section class="blk"><h2>Claude에게 채점받기</h2>`;
  if (cfg.key) return o + `<p>키가 들어 있습니다. 답안 채점, 풀이와 카드에 대해 물어보기, 사진 읽기를 쓸 수 있습니다.</p>
    <p style="margin-top:8px">${m ? `이번 달에 ${m.n}번 물었고 약 ${m.usd < 1 ? m.usd.toFixed(2) : m.usd.toFixed(1)}달러를 썼습니다.` : '이번 달에는 아직 쓰지 않았습니다.'} ${out_('https://platform.claude.com/', '남은 크레딧 보기', '')}</p>
    <label class="field"><span>모델</span><select data-pick="model">${opt('claude-opus-5-6', 'Claude Opus 5.6 (가장 꼼꼼함)')}${opt('claude-sonnet-5-6', 'Claude Sonnet 5.6 (요금이 절반)')}</select></label>
    <p style="margin-top:14px"><button class="btn" data-a="forget">키 지우기</button></p></section>`;
  return o + `<p>API 키를 넣으면 쓴 답안을 채점받고, 풀이와 카드에 대해 물으면 앱 안에서 바로 답을 받습니다. 채점은 한 문제에 0.2달러 안팎, 질문은 한 번에 0.1달러 안팎이 듭니다. 키가 없으면 풀이를 보며 직접 채점하고, 질문은 Claude 앱으로 넘깁니다.</p>
    <ol class="steps"><li>Max 요금제라면 ${out_('https://support.claude.com/en/articles/17154008', '매달 나오는 API 크레딧', '')}을 먼저 연결합니다. 그 안에서는 따로 돈이 들지 않습니다.</li>
    <li>${out_('https://platform.claude.com/keys/api-keys', 'Claude Console에서 키 만들기')}</li><li>만든 키를 복사해 여기에 붙여 넣습니다.</li></ol>
    <label class="field"><span>API 키</span>${secret('key', x.key, 'sk-ant-로 시작합니다')}</label>
    ${x.kerr ? `<p class="err" role="alert" style="margin-top:14px">${esc(x.kerr)}</p>` : ''}
    <p style="margin-top:16px"><button class="btn" data-a="usekey"${x.run === 'key' ? ' disabled' : ''}>${x.run === 'key' ? '키를 확인하는 중' : '키 넣기'}</button></p>
    <p class="sm mu" style="margin-top:12px">키는 이 기기에만 저장되고, Claude에게 물을 때만 씁니다. 채점과 질문에 보낸 그림과 글은 Anthropic 서버에 30일 동안 남습니다.</p></section>`;
}

const SETUP = {
  reload() { location.reload(); },
  here() { S.set.here = true; changed(); },
  skip() { home.skip(); },
  async install() { const e = S.set.ask; S.set.ask = null; await e?.prompt(); changed(); },
  async link() {
    const x = S.set, token = x.token.trim(), [owner, repo] = (x.repo.trim() || `${home.cfg.owner}/${home.cfg.repo}`).replace(/^https:\/\/github\.com\/|\.git$|\/$/g, '').split('/');
    x.err = !token ? '토큰을 붙여 넣어 주세요.' : !owner || !repo ? '저장소를 주인/저장소 모양으로 적어 주세요.' : ''; if (x.err) return changed();
    x.run = 'link'; changed();
    try { await home.connect({ token, owner, repo }); } catch (e) { x.err = LINK_ERR[e.code] || 'GitHub가 응답하지 않았습니다. 잠시 뒤에 다시 눌러 주세요.'; x.run = ''; changed(); }
  },
  sync() { home.refresh(); changed(); },
  unlink() { const x = S.set; if (!x.sure) { x.sure = true; return changed(); } x.sure = false; home.disconnect(); },
  async usekey() {
    const x = S.set, key = x.key.trim(); x.kerr = key ? '' : '키를 붙여 넣어 주세요.'; if (!key) return changed();
    x.run = 'key'; changed();
    try { await home.useKey(key); x.key = ''; toast('키를 넣었습니다. 이제 답안을 채점받고 풀이에 대해 물어볼 수 있습니다.'); }
    catch (e) { x.kerr = e.code === 'bad_key' ? '키가 맞지 않습니다. 복사한 키를 처음부터 끝까지 붙여 넣었는지 확인해 주세요.' : aiSays(e); }
    x.run = ''; changed();
  },
  forget() { home.forget(); toast('이 기기에서 키를 지웠습니다.'); },
  async update() {
    const x = S.set; x.run = 'update'; changed();
    try { const r = await home.sw?.update(); toast(r?.installing || r?.waiting ? '새 버전을 받고 있습니다. 앱을 닫았다가 다시 열면 바뀝니다.' : '지금이 가장 새 버전입니다.'); } catch { toast('확인하지 못했습니다. 인터넷에 연결한 뒤 다시 눌러 주세요.'); }
    x.run = ''; changed();
  },
};
document.addEventListener('change', e => { if (e.target.dataset.pick === 'model') home.model(e.target.value); });
