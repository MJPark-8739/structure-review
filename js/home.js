'use strict';
/* 홈 화면 앱에만 있는 부분. 기록과 그림을 이 기기에 두고, 내 비공개 GitHub 저장소와 맞추고, 내 API 키로 Claude에게 묻는다.
   토큰과 키는 이 기기에만 남고 저장소로는 보내지 않는다. */
window.HOME = (() => {
  const get = (k, d) => { try { const v = localStorage.getItem('kse.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } };
  const set = (k, v) => { try { v == null ? localStorage.removeItem('kse.' + k) : localStorage.setItem('kse.' + k, JSON.stringify(v)); return true; } catch { return false; } };

  const tag = document.currentScript.dataset;                  // 버전과, 이 다음에 불러올 파일들
  /* 주소가 이름.github.io 이면 그 이름을 저장소 주인으로 본다. rid는 연결한 저장소의 번호 */
  const cfg = { owner: location.hostname.endsWith('.github.io') ? location.hostname.split('.')[0] : '', repo: 'structure-review-data', rid: 0, token: '', key: '', model: 'claude-opus-5-6', ...get('home', {}) };
  const keepCfg = () => set('home', cfg);
  const st = { busy: false, err: '', at: get('at', 0), got: 0, all: 0, fresh: false, newer: false };
  const me = { cfg, st, v: tag.v || '', ready: false, plan: null };

  /* ── 이 기기의 저장소 ── */
  let dbp = null;
  const open = () => dbp ||= new Promise((ok, no) => {
    const slow = setTimeout(() => no(new Error('idb slow')), 6000), r = indexedDB.open('kse', 1);
    r.onupgradeneeded = () => { for (const s of ['kv', 'files', 'out']) r.result.createObjectStore(s); };
    r.onsuccess = () => { clearTimeout(slow); const db = r.result; db.onclose = () => { dbp = null; }; db.onversionchange = () => { db.close(); dbp = null; }; ok(db); };
    r.onerror = () => { clearTimeout(slow); no(r.error); };
  }).catch(e => { dbp = null; throw e; });
  async function tx(store, mode, fn, again) {
    try {
      const db = await open();
      return await new Promise((ok, no) => { const t = db.transaction(store, mode), q = fn(t.objectStore(store)); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error || new Error('idb')); });
    } catch (e) { if (again) throw e; dbp = null; return tx(store, mode, fn, true); }   // 잠들었다 깨면 연결이 끊겨 있을 때가 있어 한 번 더 연다
  }
  const idb = {
    get: (s, k) => tx(s, 'readonly', o => o.get(k)), put: (s, k, v) => tx(s, 'readwrite', o => o.put(v, k)),
    del: (s, k) => tx(s, 'readwrite', o => o.delete(k)), keys: s => tx(s, 'readonly', o => o.getAllKeys()),
  };
  const bytes64 = buf => { const b = new Uint8Array(buf); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
  const text64 = s => bytes64(new TextEncoder().encode(s));

  /* ── GitHub ── */
  async function gh(path, { method = 'GET', body, as = '' } = {}) {
    let r;
    try {
      r = await fetch(`https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}${path}`, {
        method, cache: 'no-store', body: body && JSON.stringify(body),
        headers: { Authorization: 'Bearer ' + cfg.token, Accept: `application/vnd.github${as && '.' + as}+json`, 'X-GitHub-Api-Version': '2022-11-28' },
      });
      if (r.ok) return as === 'raw' ? await r.arrayBuffer() : await r.json();
    } catch { throw { code: 'offline' }; }
    const s = r.status, limited = s === 429 || (s === 403 && (r.headers.get('retry-after') || r.headers.get('x-ratelimit-remaining') === '0'));
    throw { code: s === 401 ? 'bad_token' : s === 404 ? 'missing' : s === 409 || s === 422 ? 'conflict' : limited ? 'busy' : s === 403 ? 'no_write' : 'server', status: s };
  }
  const at = p => '/contents/' + p.split('/').map(encodeURIComponent).join('/');
  const list = p => gh(at(p));                                   // 폴더 안의 파일 이름과 sha

  /* 기록 파일: 모음마다 하나, 풀이 기록은 달마다 하나. base는 저장소에 있는 그대로이고, 화면의 값은 언제나 base에 아직 못 올린 것(pend)을 얹은 것이다 */
  const base = {};
  const fileOf = q => q.c === 'attempts' ? 'attempts-' + (D.attempts.get(q.id)?.day || today()).slice(0, 7) : q.c;
  function rebuild() {
    for (const c of COLL) D[c] = new Map();
    for (const [name, f] of Object.entries(base)) { const c = COLL.find(x => name === x || name.startsWith(x + '-')); if (c) for (const [id, d] of Object.entries(f.docs)) D[c].set(id, d); }
    overlay();
  }
  /* 다른 저장소로 옮길 때: 지금 보이는 기록을 모두 올릴 것으로 넣고, 전 저장소의 사본은 버린다 */
  async function move() {
    const has = new Set(pend.map(q => q.c + '/' + q.id));
    for (const c of COLL) for (const [id, d] of D[c]) if (!has.has(c + '/' + id)) pend.push({ c, id, op: 'put', data: { ...d } });
    for (const n of Object.keys(base)) delete base[n];
    keep(); for (const k of ['base', 'book', 'tree']) await idb.del('kv', k).catch(() => {});
  }
  async function fetchFile(name) {
    const info = await gh(at(`records/${name}.json`), { as: 'object' }).catch(e => { if (e.code === 'missing') return null; throw e; });
    if (!info) { delete base[name]; return; }
    base[name] = { sha: info.sha, docs: JSON.parse(new TextDecoder().decode(await gh(at(`records/${name}.json`), { as: 'raw' }))) };
  }
  async function pull() {
    const now = (await list('records').catch(e => { if (e.code === 'missing') return []; throw e; })).filter(f => f.name.endsWith('.json')), names = new Set(now.map(f => f.name.slice(0, -5)));
    let moved = false, young = false;
    const fresh = n => { const y = Date.now() - (base[n]?.at || 0); return y >= 0 && y < 30000 && (young = true); };   // 방금 올린 파일은 GitHub가 잠깐 옛것을 돌려줄 수 있어 조금 뒤에 다시 본다
    for (const f of now) { const n = f.name.slice(0, -5); if (base[n]?.sha !== f.sha && !fresh(n)) { await fetchFile(n); moved = true; } }
    for (const n of Object.keys(base)) if (!names.has(n) && !fresh(n)) { delete base[n]; moved = true; }
    if (young) setTimeout(() => sync(true), 35000);
    if (moved) { await idb.put('kv', 'base', base).catch(() => {}); rebuild(); changed(); }
  }
  async function push() {
    while (pend.length) {
      const name = fileOf(pend[0]), mine = pend.filter(q => fileOf(q) === name); mine.forEach(q => { q.busy = true; });
      try {
        for (let n = 0; ; n++) {
          const docs = { ...base[name]?.docs };
          for (const q of mine) if (q.op === 'del') delete docs[q.id]; else docs[q.id] = { ...docs[q.id], ...q.data };
          try {
            const r = await gh(at(`records/${name}.json`), { method: 'PUT', body: { message: `records: ${name}`, content: text64(JSON.stringify(docs)), sha: base[name]?.sha } });
            base[name] = { sha: r.content.sha, docs, at: Date.now() }; break;
          } catch (e) { if (e.code !== 'conflict' || n > 3) throw e.code === 'conflict' ? { code: 'server' } : e; await fetchFile(name); }   // 다른 기기가 먼저 고쳤으면 그 위에 다시 얹는다
        }
        await idb.put('kv', 'base', base).catch(() => {});
        pend = pend.filter(q => !mine.includes(q)); keep();
      } finally { mine.forEach(q => { q.busy = false; }); }
    }
  }
  /* 사진은 기기에 먼저 두고 하나씩 올린다 */
  async function pushPhotos() {
    for (const p of await idb.keys('out').catch(() => [])) {
      const f = await idb.get('files', p);
      if (f) try { await gh(at(p), { method: 'PUT', body: { message: 'photo', content: bytes64(f.buf) } }); } catch (e) { if (e.code !== 'conflict') throw e; }   // 이미 올라가 있다
      await idb.del('out', p);
    }
  }

  /* ── 맞추기 ── */
  const STOP = ['bad_token', 'missing', 'no_write'];
  let timer = 0, tries = 0, again = false, lastPull = 0;
  const soon = (ms = 3000) => { if (cfg.token) { clearTimeout(timer); timer = setTimeout(sync, ms); } };
  async function sync(full) {
    if (!cfg.token) return;
    if (st.busy) { again = true; return; }
    st.busy = true; clearTimeout(timer);
    try {
      if (full === true || Date.now() - lastPull > 6e5) { await pull(); lastPull = Date.now(); }
      await push(); await pushPhotos();
      st.err = ''; st.at = Date.now(); set('at', st.at); tries = 0;
    } catch (e) {
      st.err = e?.code || 'server';
      if (!STOP.includes(st.err) && tries < 7) soon(3000 * 2 ** tries++);
    }
    st.busy = false; changed();
    if (again) { again = false; soon(500); }
  }

  /* ── 책: 문제 목록과 그림 ── */
  let have = {}, tree = null, getting = false;
  const where = p => p.startsWith('photos/') ? p : 'book/' + p;
  const typeOf = p => p.endsWith('.webp') ? 'image/webp' : p.endsWith('.png') ? 'image/png' : 'image/jpeg';
  async function book() {
    const l = await list('book'), j = l.find(f => f.name === 'book.json'), old = await idb.get('kv', 'book').catch(() => null);
    if (!j) throw { code: 'no_book' };
    let isNew = false;
    if (old?.sha !== j.sha) { const b = JSON.parse(new TextDecoder().decode(await gh(at('book/book.json'), { as: 'raw' }))); await idb.put('kv', 'book', { ...b, sha: j.sha }); isNew = true; }
    tree = await idb.get('kv', 'tree').catch(() => null) || {};
    for (const d of l.filter(f => f.type === 'dir')) if (tree[d.name]?.sha !== d.sha) tree[d.name] = { sha: d.sha, files: Object.fromEntries((await gh('/git/trees/' + d.sha)).tree.filter(f => f.type === 'blob').map(f => [f.path, f.sha])) };
    await idb.put('kv', 'tree', tree).catch(() => {});
    return isNew;
  }
  const wanted = () => ['q', 's', ...Object.keys(tree || {}).filter(d => d !== 'q' && d !== 's')].flatMap(d => Object.entries(tree?.[d]?.files || {}).map(([f, sha]) => [`${d}/${f}`, sha]));
  async function download() {
    if (getting || !cfg.token || !tree) return;
    getting = true;
    try {
      const keys = new Set(await idb.keys('files').catch(() => [])), all = wanted(), left = all.filter(([p, sha]) => !keys.has(p) || have[p] !== sha);
      st.all = all.length; st.got = all.length - left.length;
      let seen = 0, stop = null;
      const work = async () => {
        for (let x; !stop && (x = left.shift());) try {
          const [p, sha] = x, buf = await gh(at(where(p)), { as: 'raw' });
          await idb.put('files', p, { buf, type: typeOf(p) }); have[p] = sha; st.got++;
          if (urls.get(p)?.err) urls.delete(p);
          if (Date.now() - seen > 1200) { seen = Date.now(); idb.put('kv', 'have', have).catch(() => {}); changed(); }
        } catch (e) { if (e?.code !== 'missing') stop = e; }
      };
      await Promise.all([work(), work(), work(), work()]);
      await idb.put('kv', 'have', have).catch(() => {});
      if (stop && !STOP.includes(stop.code)) setTimeout(download, 60000);                      // 끊기면 1분 뒤에 이어서 받는다
    } finally { getting = false; changed(); }
  }

  /* 화면에 쓸 그림. 처음 부를 때는 빈 문자열을 주고, 읽어 오면 화면을 다시 그린다 */
  const urls = new Map(), loading = new Map();
  function src(p) {
    if (/^(blob|data):/.test(p)) return p;
    const v = urls.get(p); if (v?.url) return v.url;
    if (!v || (v.err && Date.now() - v.at > 15000 && navigator.onLine)) {
      urls.set(p, {});
      blob(p).then(b => urls.set(p, { url: URL.createObjectURL(b) }), e => urls.set(p, { err: e?.code || 'server', at: Date.now() })).then(changed);
    }
    return '';
  }
  const why = p => { const e = urls.get(p)?.err; return !e ? '' : e === 'missing' ? '저장소에 없는 그림입니다.' : cfg.token ? '아직 받지 못한 그림입니다. 인터넷에 연결하면 보입니다.' : '설정에서 저장소를 연결하면 보입니다.'; };
  async function blob(p) {
    const f = await idb.get('files', p).catch(() => null); if (f) return new Blob([f.buf], { type: f.type });
    if (!cfg.token) throw { code: 'no_token' };
    if (!loading.has(p)) loading.set(p, gh(at(where(p)), { as: 'raw' }).finally(() => loading.delete(p)));
    const buf = await loading.get(p), [d, f2] = p.split('/'); idb.put('files', p, { buf, type: typeOf(p) }).then(() => { const sha = tree?.[d]?.files[f2]; if (sha) have[p] = sha; }).catch(() => {});
    return new Blob([buf], { type: typeOf(p) });
  }
  function trim(html) { if (urls.size > 60) for (const [p, v] of urls) if (v.url && !html.includes(v.url)) { URL.revokeObjectURL(v.url); urls.delete(p); } }
  async function upload(b) {
    const id = uid(), p = `photos/${id}.jpg`;
    await idb.put('files', p, { buf: await b.arrayBuffer(), type: b.type || 'image/jpeg' }); await idb.put('out', p, Date.now()); soon();
    return { id };
  }

  /* ── Claude ── */
  const COST = { 'claude-opus-5-6': [4, 20], 'claude-sonnet-5-6': [2, 10] };   // 100만 토큰에 몇 달러인지 (입력, 출력)
  let sdk = null;
  const loadSdk = () => sdk ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/claude.js'; s.onload = ok; s.onerror = () => { sdk = null; s.remove(); no({ code: 'offline' }); }; document.head.append(s); });
  const client = async key => { await loadSdk(); return new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true }); };   // 내 기기에서 내 키로만 부르므로 브라우저에서 바로 쓴다
  const fault = e => {
    if (e?.code && !(e instanceof Error)) return e;
    if (e instanceof Anthropic.APIUserAbortError) return { code: 'cancelled' };
    if (e instanceof Anthropic.APIConnectionError) return { code: navigator.onLine ? 'dropped' : 'offline' };   // 다른 앱으로 나갔다 오면 끊길 수 있다
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return { code: 'bad_key' };
    if (e instanceof Anthropic.RateLimitError) return { code: 'rate_limited' };
    if (e instanceof Anthropic.APIError) return { code: e.status === 402 || /credit balance/i.test(e.message) ? 'no_credit' : e.status >= 500 ? 'overloaded' : 'rejected' };
    return { code: 'unavailable' };
  };
  /* head: 이어 묻는 동안 바뀌지 않는 앞부분. 그림과 함께 캐시에 두어 다음 질문부터 싸고 빠르게 읽는다 */
  async function call(prompt, { images = [], head, schema, effort = 'medium', onText, signal } = {}) {
    let text = '';
    try {
      const c = await client(cfg.key), content = [];
      for (const b of images) content.push({ type: 'image', source: { type: 'base64', media_type: b.type, data: bytes64(await b.arrayBuffer()) } });
      if (head) content.push({ type: 'text', text: head, cache_control: { type: 'ephemeral' } });
      content.push({ type: 'text', text: prompt });
      const s = c.beta.messages.stream({
        model: cfg.model, max_tokens: 32000, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
        output_config: { effort, ...(schema && { format: { type: 'json_schema', schema } }) }, messages: [{ role: 'user', content }],
      }, { signal });
      if (onText) s.on('text', d => { text += d; onText({ text, delta: d }); });
      const m = await s.finalMessage(), [i, o] = COST[cfg.model] || COST['claude-opus-5-6'], u = m.usage, k = 'ai-' + today().slice(0, 7), was = D.meta.get(k) || {};
      put('meta', k, { n: (was.n || 0) + 1, usd: +((was.usd || 0) + ((u.input_tokens + (u.cache_creation_input_tokens || 0) * 1.25 + (u.cache_read_input_tokens || 0) * .05) * i + u.output_tokens * o) / 1e6).toFixed(4) });
      if (m.stop_reason === 'refusal') throw { code: 'refused' };
      if (m.stop_reason !== 'end_turn') throw { code: 'empty_completion' };
      const from = m.content.findLastIndex(b => b.type === 'fallback') + 1, say = m.content.slice(from).filter(b => b.type === 'text').map(b => b.text);
      return { text: schema ? say.at(-1) || '' : say.join('') };
    } catch (e) { throw { ...fault(e), text }; }
  }
  const ai = Object.assign((prompt, o) => call(prompt, o), {
    async json(prompt, o) { const { text } = await call(prompt, o); try { return JSON.parse(text); } catch { throw { code: 'invalid_json' }; } },
  });
  function setAI() { C.sample = cfg.key ? ai : null; C.maxImg = cfg.key ? 12 : 0; }
  async function useKey(key) {
    try { await (await client(key)).models.retrieve(cfg.model); } catch (e) { throw fault(e); }   // 요금이 들지 않는 확인
    cfg.key = key; keepCfg(); setAI(); changed();
  }

  /* ── 연결 ── */
  async function connect(v) {
    if (st.busy) throw { code: 'busy' };
    const old = { ...cfg }; Object.assign(cfg, v); st.busy = true;
    try {
      const r = await gh(''); if (!r.private) throw { code: 'public' };                       // 책 그림과 기록이 공개되는 일을 막는다
      if (cfg.rid && cfg.rid !== r.id) await move();
      Object.assign(cfg, { owner: r.owner.login, repo: r.name, rid: r.id });
      await book().catch(e => { throw e?.code === 'missing' ? { code: 'no_book' } : e; }); await pull(); rebuild();
      put('meta', 'home', { at: Date.now() }); await push();                                 // 쓸 수 있는 토큰인지도 여기서 드러난다
      keepCfg(); set('skip', null); st.err = ''; navigator.storage?.persist?.().catch(() => {});
    } catch (e) { Object.assign(cfg, old); throw e?.code ? e : { code: 'server' }; } finally { st.busy = false; clearTimeout(timer); }
    location.hash = 'today'; location.reload();
  }
  function disconnect() { cfg.token = ''; keepCfg(); st.err = ''; st.all = st.got = 0; changed(); }

  function note() {
    const go = s => `<a href="#setup">${s}</a>`;
    if (!cfg.token) return `기록을 이 기기에만 저장하고 있습니다. ${go('설정')}에서 저장소를 연결하면 자동으로 백업됩니다.`;
    if (st.err === 'bad_token') return `GitHub 토큰이 만료되었거나 지워졌습니다. 기록은 이 기기에 남아 있습니다. ${go('설정')}에서 새 토큰을 넣어 주세요.`;
    if (st.err === 'missing' || st.err === 'no_write') return `저장소에 기록을 올릴 수 없습니다. 기록은 이 기기에 남아 있습니다. ${go('설정')}에서 다시 연결해 주세요.`;
    if (pend.length && st.err) return '아직 올리지 못한 기록이 있습니다. 이 기기에 남아 있고, 인터넷에 연결되면 자동으로 올립니다.';
    if (st.fresh || st.newer) return (st.fresh ? '새 자료가 들어왔습니다.' : '앱의 새 버전이 들어왔습니다.') + ' <button class="btn t" data-a="reload" style="min-height:0;padding:0">새로 열기</button>';
    if (st.all && st.got < st.all) return `책 그림을 받고 있습니다 (${st.all}장 가운데 ${st.got}장). 다 받으면 인터넷 없이도 볼 수 있습니다.`;
    return '';
  }

  /* 풀이 시간을 재거나 채점하는 동안에는 화면이 꺼지지 않게 한다 */
  let lock = null;
  async function awake() {
    const need = !document.hidden && (!!T?.on || Object.values(S.g).some(g => g.phase === 'run'));
    if (need && !lock) { lock = 'wait'; try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch { lock = null; } }
    else if (!need && lock?.release) { const l = lock; lock = null; l.release().catch(() => {}); }
  }

  /* ── 시작 ── */
  (async () => {
    const [b, bk, hv, tr] = await Promise.all(['base', 'book', 'have', 'tree'].map(k => idb.get('kv', k).catch(() => null)));
    Object.assign(base, b || {}); have = hv || {}; tree = tr;
    Object.assign(window, { PROBLEMS: bk?.problems || [], PAGE: bk?.page || {}, CUT: bk?.cut || {}, SHEET_W: bk?.w || 1136, HINTS: bk?.hints || {} });
    me.ready = !!bk; me.plan = bk?.plan || null;
    for (const f of tag.next.split(' ')) {
      const s = document.createElement('script'); s.src = f; s.async = false;
      s.onerror = () => { document.getElementById('main').innerHTML = '<div class="pad"><h1>앱을 다 불러오지 못했습니다</h1><p class="lead">인터넷에 연결한 뒤 앱을 닫았다가 다시 열어 주세요. 기록은 그대로 있습니다.</p></div>'; };
      document.body.append(s);
    }
  })();
  async function refresh() {
    await sync(true); if (['offline', 'bad_token', 'missing'].includes(st.err)) return;
    try { st.fresh = await book() && me.ready || st.fresh; } catch (e) { if (e?.code !== 'offline') console.warn('book', e?.code); return; }
    changed(); download();
  }
  let seen = Date.now(), touched = false, asked = seen;         // 화면을 켠 때, 그 뒤로 눌렀는지, 새 버전을 물어본 때
  function start() {
    rebuild(); C.db = null; C.assets = { upload }; setAI(); changed();
    setInterval(awake, 2000);
    addEventListener('online', () => { tries = 0; refresh(); });
    document.addEventListener('visibilitychange', () => {
      awake(); if (document.hidden) { if (pend.length) sync(); return; }
      seen = Date.now(); touched = false;
      if (seen - lastPull > 3e5) { tries = 0; refresh(); }
      if (seen - asked > 36e5) { asked = seen; me.sw?.update().catch(() => {}); }             // 며칠씩 켜 둔 앱도 새 버전을 받게 한다
    });
    if (cfg.token) refresh(); else if (!get('skip', false) && !location.hash) location.hash = 'setup';
    navigator.serviceWorker?.register('sw.js', { updateViaCache: 'none' }).then(r => { me.sw = r; }).catch(() => {});
    /* 막 연 참에 새 버전이 들어왔으면 바로 새 화면으로 바꾼다. 쓰는 중이면 알려만 주고, 누르거나 다음에 열 때 바뀐다 */
    let had = !!navigator.serviceWorker?.controller;
    const idle = () => !typing() && !PEN.on() && !S.reg?.imgs.length && !S.rc?.imgs.length && !Object.values(S.g).some(g => g.files?.length || g.phase === 'run' || g.phase === 'edit');
    addEventListener('pointerdown', () => { touched = true; }, true);
    navigator.serviceWorker?.addEventListener('controllerchange', () => { if (!had) { had = true; return; } if (!touched && Date.now() - seen < 15000 && idle()) location.reload(); else { st.newer = true; changed(); } });
  }
  const forget = () => { cfg.key = ''; keepCfg(); setAI(); changed(); };
  return Object.assign(me, {
    start, src, why, blob, trim, note, connect, disconnect, useKey, forget, refresh, push: soon, awake,
    model(m) { cfg.model = m; keepCfg(); changed(); }, skip() { set('skip', true); location.hash = 'today'; },
  });
})();
