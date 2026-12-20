'use strict';
/* أدمن ايه الإفيه — لوحة تحكم على سوبابيز */
const SB = 'https://pafrvbjcejxhthtafgsy.supabase.co';
const KEY = 'sb_publishable_I22c_OOIwS0slj7kNybYiA_IExDOsES';
const GAME_BASE = 'https://22joeuni.github.io/eh-elfeh-v2/';
const SKEY = 'ee_admin_session';

/* النسخ المتاحة لللايف، واللينك الموحد اللي بيقرأها */
const VERSIONS = {
  v3: { label: 'v0.3', url: 'https://22joeuni.github.io/eh-elfeh-v3/', desc: 'النسخة اللايف — الحسابات والشلل' },
  v4: { label: 'v0.4', url: 'https://22joeuni.github.io/eh-elfeh-v4/', desc: 'معطل — مش للاستخدام دلوقتي، استخدم v0.4.1 (مش لايف)', tag: 'معطل' },
  v2: { label: 'v0.2', url: 'https://22joeuni.github.io/eh-elfeh-v2/', desc: 'النسخة القديمة (بالموسيقى)' }
};
const LIVE_URL = 'https://22joeuni.github.io/elfeh/';
const TEST_URL = 'https://22joeuni.github.io/elfeh/test/';
const LIVE_DEFAULT = 'v3';

const $ = (s, el) => (el || document).querySelector(s);
const view = () => $('#view');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const AR = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
const num = n => String(n == null ? 0 : n).replace(/\d/g, d => AR[+d]);

const state = { tab: 'cards', cards: [], q: '', cat: 'الكل', profile: null, session: null, events: [], live: null };

/* ---------- session ---------- */
function loadSession() {
  try { return JSON.parse(localStorage.getItem(SKEY) || 'null'); } catch (e) { return null; }
}
function saveSession(s) {
  if (s) localStorage.setItem(SKEY, JSON.stringify(s)); else localStorage.removeItem(SKEY);
  state.session = s;
}
function token() { return state.session ? state.session.access_token : null; }

async function refresh() {
  const s = state.session;
  if (!s || !s.refresh_token) return false;
  const r = await fetch(SB + '/auth/v1/token?grant_type=refresh_token', {
    method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: s.refresh_token })
  });
  if (!r.ok) return false;
  const d = await r.json();
  saveSession({ ...s, access_token: d.access_token, refresh_token: d.refresh_token || s.refresh_token, expires_at: Date.now() + (d.expires_in || 3600) * 1000 });
  return true;
}

async function api(path, opts, retried) {
  const o = Object.assign({}, opts || {});
  o.headers = Object.assign({ apikey: KEY, Authorization: 'Bearer ' + (token() || KEY) }, o.headers || {});
  if (o.body && !(o.body instanceof FormData)) o.headers['Content-Type'] = 'application/json';
  const r = await fetch(SB + path, o);
  if (r.status === 401 && !retried) {
    if (await refresh()) return api(path, opts, true);
    await signOut(true);
    throw new Error('الجلسة خلصت، سجّل دخول تاني');
  }
  const txt = await r.text();
  let data = null;
  try { data = txt ? JSON.parse(txt) : null; } catch (e) { data = txt; }
  if (!r.ok) {
    const msg = (data && (data.message || data.error_description || data.msg || data.hint || data.error)) || ('خطأ ' + r.status);
    throw new Error(msg);
  }
  return data;
}

function toast(msg, isErr) {
  const old = $('.toast'); if (old) old.remove();
  const d = document.createElement('div');
  d.className = 'toast' + (isErr ? ' err' : '');
  d.textContent = msg;
  document.body.appendChild(d);
  setTimeout(() => d.remove(), isErr ? 4200 : 2300);
}

/* ---------- auth ---------- */
async function signIn(email, password) {
  const r = await fetch(SB + '/auth/v1/token?grant_type=password', {
    method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    const m = d.error_description || d.msg || d.message || 'بيانات الدخول غلط';
    if (/banned|blocked/i.test(m)) throw new Error('الأكونت ده موقوف — كلم صاحب اللوحة');
    throw new Error(/invalid/i.test(m) ? 'الإيميل أو الباسورد غلط' : m);
  }
  const s = { access_token: d.access_token, refresh_token: d.refresh_token, expires_at: Date.now() + (d.expires_in || 3600) * 1000, user: d.user };
  saveSession(s);
  await loadProfile();
  await loadLive();
}

/* ---------- live version ---------- */
async function loadLive() {
  try {
    const rows = await api('/rest/v1/app_settings?select=*&key=eq.live_version');
    state.live = (rows && rows[0]) || { key: 'live_version', value: LIVE_DEFAULT };
  } catch (e) { state.live = state.live || { key: 'live_version', value: LIVE_DEFAULT }; }
  return state.live;
}
const liveKey = () => { const v = state.live && state.live.value; return VERSIONS[v] ? v : LIVE_DEFAULT; };

function paintLiveBar() {
  const bar = $('#livebar'); if (!bar) return;
  if (!state.profile) { bar.classList.add('hide'); bar.innerHTML = ''; return; }
  const V = VERSIONS[liveKey()];
  bar.classList.remove('hide');
  bar.innerHTML = `<span>اللايف</span><span class="pill teal">${esc(V.label)}</span>
    <span class="lb-url">${esc(LIVE_URL.replace('https://', '').replace(/\/$/, ''))}</span>
    <button class="btn ghost sm" id="lbbtn">${isOwner() ? 'تغيير' : 'التفاصيل'}</button>`;
  $('#lbbtn').onclick = () => { state.tab = 'live'; render(); };
}

async function loadProfile() {
  const uid = state.session && state.session.user && state.session.user.id;
  if (!uid) throw new Error('مفيش جلسة');
  const rows = await api('/rest/v1/profiles?select=*&id=eq.' + uid);
  const p = rows && rows[0];
  if (!p) throw new Error('الأكونت ده مش متسجل في اللوحة');
  if (p.blocked) { await signOut(true); throw new Error('الأكونت ده متوقف'); }
  if (p.role === 'tester') { await signOut(true); throw new Error('حسابك تيستر — استخدم لينك التجارب'); }
  state.profile = p;
  return p;
}

async function signOut(silent) {
  const t = token();
  saveSession(null); state.profile = null; state.cards = [];
  if (t) { try { await fetch(SB + '/auth/v1/logout', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + t } }); } catch (e) {} }
  if (!silent) render();
}

const isOwner = () => !!(state.profile && state.profile.role === 'owner');
const canEditAll = () => !!(state.profile && (state.profile.role === 'owner' || state.profile.can_edit));
const canTouch = card => canEditAll() || (card && card.created_by && state.profile && card.created_by === state.profile.id);

/* ---------- login screen ---------- */
function renderLogin(msg) {
  document.body.classList.remove('is-owner');
  const so = $('#signout'); if (so) so.style.display = 'none';
  $('#tabs').innerHTML = '';
  $('#who').textContent = '';
  const lb = $('#livebar'); if (lb) { lb.classList.add('hide'); lb.innerHTML = ''; }
  view().innerHTML = `
    <h1>ادخل اللوحة</h1>
    <p class="lede">الإيميل والباسورد اللي اتبعتوا لك.</p>
    <div class="card">
      <form id="lf">
        <label class="f">الإيميل</label>
        <input type="email" id="em" autocomplete="username" inputmode="email" dir="ltr" placeholder="name@efeh.joe">
        <label class="f">الباسورد</label>
        <input type="password" id="pw" autocomplete="current-password" dir="ltr">
        <div style="height:14px"></div>
        <button class="btn red block" type="submit" id="lb">دخول</button>
      </form>
      <div id="lerr" class="muted" style="color:var(--red);margin-top:10px;${msg ? '' : 'display:none'}">${esc(msg || '')}</div>
    </div>`;
  $('#lf').addEventListener('submit', async e => {
    e.preventDefault();
    const b = $('#lb'); b.disabled = true; b.textContent = '...';
    try {
      await signIn($('#em').value.trim(), $('#pw').value);
      toast('أهلاً ' + (state.profile.username || ''));
      render();
    } catch (err) {
      const e2 = $('#lerr'); e2.style.display = 'block'; e2.textContent = err.message;
      b.disabled = false; b.textContent = 'دخول';
    }
  });
}

/* ---------- shell ---------- */
function render() {
  const so = $('#signout');
  if (!state.profile) { if (so) so.style.display = 'none'; renderLogin(); return; }
  if (so) {
    so.style.display = 'inline-flex';
    so.onclick = async () => { await signOut(true); state.profile = null; renderLogin(); toast('خرجت'); };
  }
  document.body.classList.toggle('is-owner', isOwner());
  $('#who').innerHTML = esc(state.profile.email) + '<br>' +
    (isOwner() ? 'أونر' : (state.profile.role === 'tester' ? 'تيستر' : (state.profile.can_edit ? 'أدمن' : 'يضيف بس')));
  paintLiveBar();
  renderTabs();
  if (state.tab === 'cards') renderCards();
  else if (state.tab === 'new') renderForm(null);
  else if (state.tab === 'live') renderLive();
  else if (state.tab === 'members') renderMembers();
  else if (state.tab === 'log') renderLog();
  else if (state.tab === 'stats') renderStats();
  else if (state.tab === 'accounts') renderAccounts();
}

function renderTabs() {
  const tabs = [['cards', '📚', 'الكروت'], ['new', '➕', 'كارت جديد'], ['live', '🌐', 'النسخة']];
  tabs.push(['stats', '📊', 'الإحصائيات']);
  tabs.push(['accounts', '📱', 'الحسابات']);
  if (isOwner()) tabs.push(['members', '👥', 'الأعضاء'], ['log', '📝', 'السجل']);
  $('#tabs').innerHTML = tabs.map(([k, i, t]) =>
    `<button data-tab="${k}" class="${state.tab === k ? 'on' : ''}"><span>${i}</span>${t}</button>`).join('');
  $('#tabs').querySelectorAll('button').forEach(b => b.onclick = () => { state.tab = b.dataset.tab; render(); });
}

/* ---------- cards list ---------- */
async function loadCards() {
  state.cards = await api('/rest/v1/cards?select=*&order=position.asc,created_at.asc');
  return state.cards;
}

const imgUrl = p => (!p ? '' : (/^https?:/i.test(p) ? p : GAME_BASE + p.replace(/^\/+/, '')));

async function renderCards() {
  view().innerHTML = '<div class="empty">بتحمّل…</div>';
  try { await loadCards(); } catch (e) { view().innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
  const cats = ['الكل'].concat(Array.from(new Set(state.cards.map(c => c.cat))).filter(Boolean));
  view().innerHTML = `
    <h1>الكروت (${num(state.cards.length)})</h1>
    <p class="lede">أي كارت تضيفه هنا بيظهر في اللعبة على طول.</p>
    <input type="text" id="q" placeholder="دور في السؤال أو الإجابة" value="${esc(state.q)}">
    <div class="chips" id="cats" style="margin-top:8px">
      ${cats.map(c => `<button class="chip ${state.cat === c ? 'on' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}
    </div>
    <div id="list"></div>`;
  $('#q').oninput = e => { state.q = e.target.value; paintList(); };
  $('#cats').querySelectorAll('.chip').forEach(b => b.onclick = () => {
    state.cat = b.dataset.cat;
    $('#cats').querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === b));
    paintList();
  });
  paintList();
}

function paintList() {
  const q = state.q.trim().toLowerCase();
  const list = state.cards.filter(c =>
    (state.cat === 'الكل' || c.cat === state.cat) &&
    (!q || (c.prompt + ' ' + c.answer + ' ' + (c.extra_answers || []).join(' ') + ' ' + (c.hint || '')).toLowerCase().includes(q))
  );
  const box = $('#list');
  if (!list.length) { box.innerHTML = '<div class="empty">مفيش كروت بالفلتر ده.</div>'; return; }
  box.innerHTML = list.map(c => {
    const when = c.created_at ? new Date(c.created_at).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' }) : '';
    const im = c.img ? `<img class="thumb" src="${esc(imgUrl(c.img))}" loading="lazy" alt="">` : '<div class="thumb ph">🖼️</div>';
    return `<div class="card" data-id="${c.id}">
      <div class="item">${im}
        <div class="grow">
          <div class="q">${esc(c.prompt)}</div>
          <div class="a">↳ ${esc(c.answer)}</div>
          ${(c.extra_answers || []).length ? `<div class="muted">+ ${esc((c.extra_answers || []).join(' / '))}</div>` : ''}
          <div class="muted" style="margin-top:4px">${esc(c.cat)} · ${esc(c.created_by_email || '—')} · ${esc(when)}${c.active ? '' : ' · <span class="pill red">مخفي</span>'}</div>
        </div>
      </div>
      <div class="acts">
        ${canTouch(c) ? `<button class="btn ghost sm" data-act="edit">تعديل</button>` : ''}
        ${isOwner() ? `<button class="btn ghost sm" data-act="history">تاريخه</button>` : ''}
        ${canTouch(c) ? `<button class="btn ghost sm" data-act="del" style="color:var(--red)">حذف</button>` : ''}
      </div>
    </div>`;
  }).join('');
  box.querySelectorAll('.card').forEach(el => {
    const card = state.cards.find(c => c.id === el.dataset.id);
    el.querySelectorAll('button[data-act]').forEach(b => b.onclick = () => {
      const a = b.dataset.act;
      if (a === 'edit') renderForm(card);
      if (a === 'history') cardHistory(card);
      if (a === 'del') delCard(card);
    });
  });
}

async function delCard(card) {
  if (!confirm('تحذف الكارت ده نهائي؟\n\n' + card.prompt + '\n↳ ' + card.answer)) return;
  try {
    await api('/rest/v1/cards?id=eq.' + card.id, { method: 'DELETE' });
    toast('اتحذف');
    state.tab = 'cards'; render();
  } catch (e) { toast(e.message, true); }
}

/* ---------- card form ---------- */
const CATS = ['ميم', 'جملة', 'مثل'];

function sheet(html) {
  const old = $('#sheet'); if (old) old.remove();
  const d = document.createElement('div');
  d.id = 'sheet'; d.className = 'sheet';
  d.innerHTML = '<div class="inner">' + html + '</div>';
  d.addEventListener('click', e => { if (e.target === d) d.remove(); });
  document.body.appendChild(d);
  return d;
}
const closeSheet = () => { const s = $('#sheet'); if (s) s.remove(); };

function renderForm(card) {
  state.tab = 'new';
  renderTabs();
  const c = card || { cat: 'ميم', prompt: '', answer: '', extra_answers: [], hint: '', src: '', img: '', reveal: '', video_id: '', video_start: '', video_end: '', active: true, position: '' };
  const cats = CATS.concat(state.cards.map(x => x.cat)).filter((v, i, a) => a.indexOf(v) === i);
  view().innerHTML = `
    <h1>${card ? 'تعديل كارت' : 'كارت جديد'}</h1>
    <p class="lede">${card ? 'التعديل بيتسجل باسمك في السجل.' : 'الكارت بيظهر في اللعبة أول ما تحفظ.'}</p>
    <div class="card">
      <label class="f">النوع</label>
      <div class="chips" id="fcats">${cats.map(k => `<button class="chip ${k === c.cat ? 'on' : ''}" data-c="${esc(k)}">${esc(k)}</button>`).join('')}</div>
      <input type="text" id="fcat" value="${esc(c.cat)}" placeholder="أو اكتب نوع جديد">

      <label class="f">السؤال / البداية *</label>
      <textarea id="fprompt" placeholder="مثال: إيه الميم ده؟">${esc(c.prompt)}</textarea>

      <label class="f">الإجابة الصح *</label>
      <input type="text" id="fanswer" value="${esc(c.answer)}" placeholder="الإجابة اللي بتتقبل">

      <label class="f">إجابات زيادة بتتقبل كمان</label>
      <div id="fextras"></div>
      <button class="btn ghost sm" id="addextra" type="button">+ إجابة زيادة</button>

      <label class="f">توضيح / تلميح</label>
      <input type="text" id="fhint" value="${esc(c.hint || '')}">

      <label class="f">المصدر (فيلم/مسلسل)</label>
      <input type="text" id="fsrc" value="${esc(c.src || '')}">

      <label class="f">صورة السؤال</label>
      <input type="text" id="fimg" value="${esc(c.img || '')}" dir="ltr" placeholder="لينك صورة أو media/m1-q.jpg">
      <div class="row" style="margin-top:6px">
        <input type="file" id="fimgf" accept="image/*" style="font-size:12px">
      </div>

      <label class="f">صورة الإجابة (اختياري)</label>
      <input type="text" id="freveal" value="${esc(c.reveal || '')}" dir="ltr">
      <div class="row" style="margin-top:6px">
        <input type="file" id="frevealf" accept="image/*" style="font-size:12px">
      </div>

      <label class="f">فيديو يوتيوب (اختياري)</label>
      <div class="row">
        <input type="text" id="fvid" value="${esc(c.video_id || '')}" dir="ltr" placeholder="YouTube ID" class="grow">
        <input type="number" id="fvstart" value="${c.video_start == null ? '' : c.video_start}" placeholder="من" style="max-width:78px">
        <input type="number" id="fvend" value="${c.video_end == null ? '' : c.video_end}" placeholder="لـ" style="max-width:78px">
      </div>

      <label class="f">الترتيب (رقم أصغر = قبل)</label>
      <input type="number" id="fpos" value="${c.position == null ? '' : c.position}" placeholder="تلقائي">

      <label class="f row" style="gap:8px;align-items:center">
        <input type="checkbox" id="factive" ${c.active ? 'checked' : ''} style="width:22px;height:22px;min-height:0">
        <span>ظاهر في اللعبة</span>
      </label>

      <div style="height:14px"></div>
      <button class="btn red block" id="fsave">${card ? 'احفظ التعديل' : 'أضف الكارت'}</button>
      ${card ? '<div style="height:8px"></div><button class="btn ghost block" id="fcancel">إلغاء</button>' : ''}
    </div>`;

  const extrasBox = $('#fextras');
  const addExtra = v => {
    const d = document.createElement('div');
    d.className = 'row'; d.style.marginBottom = '6px';
    d.innerHTML = `<input type="text" value="${esc(v || '')}" placeholder="إجابة مقبولة زيادة" class="grow"><button class="btn ghost sm" type="button" style="color:var(--red)">✕</button>`;
    d.querySelector('button').onclick = () => d.remove();
    extrasBox.appendChild(d);
  };
  (c.extra_answers || []).forEach(addExtra);
  $('#addextra').onclick = () => addExtra('');

  $('#fcats').querySelectorAll('.chip').forEach(b => b.onclick = () => {
    $('#fcat').value = b.dataset.c;
    $('#fcats').querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === b));
  });

  const up = (fileInput, target) => {
    fileInput.onchange = async () => {
      const f = fileInput.files && fileInput.files[0];
      if (!f) return;
      toast('بترفع الصورة…');
      try {
        const ext = (f.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
        const path = 'u/' + Date.now() + '-' + Math.random().toString(36).slice(2, 7) + '.' + ext;
        const r = await fetch(SB + '/storage/v1/object/memes/' + path, {
          method: 'POST',
          headers: { apikey: KEY, Authorization: 'Bearer ' + token(), 'Content-Type': f.type || 'image/jpeg', 'x-upsert': 'true' },
          body: f
        });
        if (!r.ok) { const t = await r.text(); throw new Error(t.slice(0, 140) || 'فشل الرفع'); }
        $(target).value = SB + '/storage/v1/object/public/memes/' + path;
        toast('اترفعت ✓');
      } catch (e) { toast(e.message, true); }
    };
  };
  up($('#fimgf'), '#fimg');
  up($('#frevealf'), '#freveal');

  if (card) $('#fcancel').onclick = () => { state.tab = 'cards'; render(); };

  $('#fsave').onclick = async () => {
    const btn = $('#fsave'); btn.disabled = true; btn.textContent = 'بيحفظ…';
    const extras = Array.from(extrasBox.querySelectorAll('input')).map(i => i.value.trim()).filter(Boolean);
    const payload = {
      cat: ($('#fcat').value || 'ميم').trim(),
      prompt: $('#fprompt').value.trim(),
      answer: $('#fanswer').value.trim(),
      extra_answers: extras,
      hint: $('#fhint').value.trim() || null,
      src: $('#fsrc').value.trim() || null,
      img: $('#fimg').value.trim() || null,
      reveal: $('#freveal').value.trim() || null,
      video_id: $('#fvid').value.trim() || null,
      video_start: $('#fvstart').value === '' ? null : Number($('#fvstart').value),
      video_end: $('#fvend').value === '' ? null : Number($('#fvend').value),
      active: $('#factive').checked
    };
    if ($('#fpos').value !== '') payload.position = Number($('#fpos').value);
    if (!payload.prompt || !payload.answer) {
      toast('السؤال والإجابة مطلوبين', true); btn.disabled = false; btn.textContent = 'احفظ'; return;
    }
    try {
      if (card) {
        await api('/rest/v1/cards?id=eq.' + card.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(payload) });
        toast('اتحفظ ✓');
      } else {
        if (payload.position == null) {
          const max = state.cards.reduce((m, c) => Math.max(m, c.position || 0), 0);
          payload.position = max + 10;
        }
        await api('/rest/v1/cards', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(payload) });
        toast('اتضاف ✓');
      }
      state.tab = 'cards'; state.q = ''; render();
    } catch (e) { toast(e.message, true); btn.disabled = false; btn.textContent = card ? 'احفظ التعديل' : 'أضف الكارت'; }
  };
}

/* ---------- history of one card ---------- */
async function cardHistory(card) {
  let evs = [];
  try { evs = await api('/rest/v1/card_events?select=*&card_id=eq.' + card.id + '&order=at.desc&limit=40'); }
  catch (e) { toast(e.message, true); return; }
  sheet(`<div class="row between"><h2 style="margin:0">تاريخ الكارت</h2><button class="btn ghost sm" onclick="closeSheet()">✕</button></div>
    <p class="lede">${esc(card.prompt)}</p>
    ${evs.length ? evs.map(evHtml).join('') : '<div class="empty">مفيش تغييرات مسجلة.</div>'}`);
  bindReverts();
}

function evHtml(e) {
  const label = { insert: 'أضاف', update: 'عدّل', delete: 'حذف', user_update: 'غيّر صلاحية', password_reset: 'عمل باسورد جديد', version: 'غيّر النسخة اللايف' }[e.action] || e.action;
  const cls = e.action === 'delete' ? 'del' : (e.action === 'insert' ? 'add' : '');
  const when = new Date(e.at).toLocaleString('ar-EG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  let detail = '';
  if (e.action === 'update' && e.before && e.after) {
    const diffs = [];
    ['prompt', 'answer', 'cat', 'hint', 'src', 'img', 'reveal', 'active'].forEach(k => {
      const a = JSON.stringify(e.before[k]), b = JSON.stringify(e.after[k]);
      if (a !== b) diffs.push(k);
    });
    if (JSON.stringify(e.before.extra_answers) !== JSON.stringify(e.after.extra_answers)) diffs.push('extra_answers');
    detail = diffs.length ? 'غيّر: ' + diffs.map(k => ({ prompt: 'السؤال', answer: 'الإجابة', cat: 'النوع', hint: 'التوضيح', src: 'المصدر', img: 'الصورة', reveal: 'صورة الإجابة', active: 'الظهور', extra_answers: 'إجابات زيادة' }[k] || k)).join('، ') : '';
  }
  if (e.action === 'delete' && e.before) detail = 'الكارت: ' + (e.before.prompt || '');
  return `<div class="ev ${cls}">
    <div class="t">${esc(when)}</div>
    <div style="font-weight:900;font-size:14px">${esc(e.actor_email || '—')} ${esc(label)}</div>
    ${detail ? `<div class="muted">${esc(detail)}</div>` : ''}
    ${isOwner() ? `<button class="btn ghost sm" data-ev="${e.id}" style="margin-top:6px">رجّع الحالة دي</button>` : ''}
  </div>`;
}

function bindReverts() {
  document.querySelectorAll('button[data-ev]').forEach(b => b.onclick = async () => {
    if (!confirm('ترجّع الكارت للحالة اللي قبل التغيير ده؟')) return;
    try {
      const r = await api('/rest/v1/rpc/owner_revert', { method: 'POST', body: JSON.stringify({ p_event: Number(b.dataset.ev) }) });
      if (r && r.ok === false) throw new Error(r.error || 'فشل');
      toast('رجعت الحالة ✓'); closeSheet();
      state.tab = 'cards'; render();
    } catch (e) { toast(e.message, true); }
  });
}

/* ---------- live version tab ---------- */
async function renderLive() {
  view().innerHTML = '<div class="empty">بتحمّل…</div>';
  await loadLive();
  paintLiveBar();
  const k = liveKey(), V = VERSIONS[k];
  const when = state.live && state.live.updated_at
    ? new Date(state.live.updated_at).toLocaleString('ar-EG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
  const by = (state.live && state.live.updated_by_email) || '';
  view().innerHTML = `
    <h1>النسخة اللايف</h1>
    <p class="lede">${isOwner() ? 'اختار نسخة وهتكون هي اللي بتفتح من اللينك الموحد على طول.' : 'دي النسخة اللي اللينك الموحد بيفتحها دلوقتي. الأونر بس هو اللي بيغيّرها.'}</p>
    <div class="card">
      <div class="row between"><div class="q">اللايف دلوقتي</div><span class="pill teal">${esc(V.label)}</span></div>
      <div class="muted" style="margin-top:4px">${esc(V.desc)}</div>
      ${when ? `<div class="muted" style="margin-top:2px">آخر تغيير: ${esc(when)}${by ? ' · ' + esc(by) : ''}</div>` : ''}
    </div>
    <div class="card">
      <label class="f" style="margin-top:0">اللينك الموحد</label>
      <div class="code" id="liveurl">${esc(LIVE_URL)}</div>
      <div class="row" style="margin-top:8px">
        <button class="btn teal grow" id="cpl">انسخ اللينك</button>
        <a class="btn ghost grow" href="${esc(LIVE_URL)}" target="_blank" rel="noopener" style="text-decoration:none">افتحه</a>
      </div>
      <p class="muted" style="margin-top:8px">اللينك ده بيفتح النسخة اللايف لوحدها — ابعته بدل لينكات النسخ.</p>
    </div>
    <div class="card">
      <label class="f" style="margin-top:0">لينك التيست (أدمنز وتيسترز بس)</label>
      <div class="code" id="testurl">${esc(TEST_URL)}</div>
      <div class="row" style="margin-top:8px">
        <button class="btn ghost grow" id="cpt">انسخ</button>
        <a class="btn ghost grow" href="${esc(TEST_URL)}" target="_blank" rel="noopener" style="text-decoration:none">افتحه</a>
      </div>
      <p class="muted" style="margin-top:8px">اللي بيدخل بحسابه يشوف كل النسخ ويجرّبها. محدش بيغيّر اللايف من هناك.</p>
    </div>
    <h2>النسخ</h2>
    ${Object.keys(VERSIONS).map(key => {
      const v = VERSIONS[key], on = key === k;
      return `<div class="vrow ${on ? 'on' : ''}" data-v="${key}">
        <div class="row between"><div class="vt">${esc(v.label)}${v.tag ? ' <span class="pill dim">' + esc(v.tag) + '</span>' : ''}</div>${on ? '<span class="pill">شغّالة دلوقتي</span>' : ''}</div>
        <div class="vd">${esc(v.desc)}</div>
        ${isOwner() && !on ? `<button class="btn red sm" data-set="${key}" style="margin-top:8px">خلّيها هي اللايف</button>` : ''}
      </div>`;
    }).join('')}
    <div class="vrow" style="opacity:.92">
      <div class="row between"><div class="vt">v0.5</div><span class="pill dim">تحت التطوير</span></div>
      <div class="vd">ما تباصي بدل عالمكشوف، وسمّاع متسامح أكتر مع الغلط الإملائي. لسه بتتبني.</div>
      <a class="btn ghost sm" href="https://22joeuni.github.io/eh-elfeh-v05/" target="_blank" rel="noopener" style="margin-top:8px;text-decoration:none">افتحها</a>
    </div>
    <div class="vrow" style="opacity:.92">
      <div class="row between"><div class="vt">v0.4.2</div><span class="pill dim">تست</span></div>
      <div class="vd">نسخة التجارب الحالية — فيها إصلاح السمّاع في المتصفح وسجل أحداثه. دي اللي بتتجرب.</div>
      <a class="btn ghost sm" href="https://22joeuni.github.io/eh-elfeh-v042/" target="_blank" rel="noopener" style="margin-top:8px;text-decoration:none">افتحها</a>
    </div>
    <div class="vrow" style="opacity:.92">
      <div class="row between"><div class="vt">v0.4.1</div><span class="pill dim">تست</span></div>
      <div class="vd">نسخة v0.4 زي ما كانت شغالة يوم ٢٠ ديسمبر — للرجوع بس، مابتدخلش اللايف ومابننشرهاش.</div>
      <a class="btn ghost sm" href="https://22joeuni.github.io/eh-elfeh-v041/" target="_blank" rel="noopener" style="margin-top:8px;text-decoration:none">افتحها</a>
    </div>
    ${isOwner() ? '<p class="muted">v0.1 (الديمو) مش موجودة في اللستة عن قصد — مش بنلمسها.</p>' : '<p class="muted">لو محتاج تغيّرها، كلّم الأونر.</p>'}`;
  const cp = $('#cpl');
  if (cp) cp.onclick = async () => {
    try { await navigator.clipboard.writeText(LIVE_URL); toast('اتنسخ ✓'); }
    catch (e) {
      const el = $('#liveurl');
      const r = document.createRange(); r.selectNodeContents(el);
      const s = getSelection(); s.removeAllRanges(); s.addRange(r);
      toast('اتحدد — انسخه بإيدك', true);
    }
  };
  view().querySelectorAll('button[data-set]').forEach(b => b.onclick = () => setLive(b.dataset.set));
  const cpt = $('#cpt');
  if (cpt) cpt.onclick = async () => {
    try { await navigator.clipboard.writeText(TEST_URL); toast('اتنسخ ✓'); }
    catch (e) {
      const el = $('#testurl');
      const r = document.createRange(); r.selectNodeContents(el);
      const s = getSelection(); s.removeAllRanges(); s.addRange(r);
      toast('اتحدد — انسخه بإيدك', true);
    }
  };
}

async function setLive(key) {
  if (!isOwner()) return;
  const V = VERSIONS[key]; if (!V) return;
  if (!confirm('تخلّي ' + V.label + ' هي النسخة اللايف؟\n\nاللينك الموحد هيبدأ يفتحها على طول.')) return;
  try {
    const r = await api('/rest/v1/rpc/owner_set_live_version', { method: 'POST', body: JSON.stringify({ p_version: key }) });
    if (r && r.ok === false) throw new Error(r.error === 'owner_only' ? 'الأونر بس هو اللي يغيّر' : (r.error || 'فشل'));
    state.live = Object.assign({ key: 'live_version' }, state.live || {}, { value: key });
    toast('اتغيّرت ✓');
    state.tab = 'live'; render();
  } catch (e) { toast(e.message, true); }
}

/* ---------- members (owner) ---------- */
async function renderMembers() {
  if (!isOwner()) { state.tab = 'cards'; render(); return; }
  view().innerHTML = '<div class="empty">بتحمّل…</div>';
  let ps = [];
  try { ps = await api('/rest/v1/profiles?select=*&order=created_at.asc'); }
  catch (e) { view().innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
  view().innerHTML = `
    <h1>الأعضاء (${num(ps.length)})</h1>
    <p class="lede">تقدر تحدّد مين أدمن ومين تيستر، توقّف أي حد، وتعمل باسورد جديد. التيستر بيدخل لينك التجارب بس.</p>
    <button class="btn red block" id="addm" style="margin-bottom:10px">➕ عضو جديد</button>
    ${ps.map(p => {
      const isMe = p.id === state.profile.id;
      const roleLabel = p.role === 'owner' ? 'أونر' : (p.role === 'tester' ? 'تيستر' : 'أدمن');
      return `<div class="card" data-u="${p.id}">
        <div class="row between">
          <div class="grow">
            <div class="q" dir="ltr" style="text-align:right">${esc(p.email)}</div>
            <div class="muted">${esc(p.username || '')} · ${roleLabel}${p.blocked ? ' · <span class="pill red">موقوف</span>' : ''}${p.role === 'editor' && !p.can_edit ? ' · <span class="pill">يضيف بس</span>' : ''}</div>
          </div>
        </div>
        ${isMe ? '<div class="muted" style="margin-top:6px">ده أكونتك.</div>'
          : (p.role === 'owner' ? '<div class="muted" style="margin-top:6px">أونر تاني.</div>'
          : `<div class="acts">
          <button class="btn ${p.role === 'editor' ? 'teal' : 'ghost'} sm" data-act="role" data-role="editor">أدمن</button>
          <button class="btn ${p.role === 'tester' ? 'teal' : 'ghost'} sm" data-act="role" data-role="tester">تيستر</button>
        </div>
        <div class="acts">
          ${p.role === 'editor' ? `<button class="btn ghost sm" data-act="edit">${p.can_edit ? 'يضيف بس' : 'يضيف ويعدل'}</button>` : ''}
          <button class="btn ghost sm" data-act="block" style="color:${p.blocked ? 'var(--teal)' : 'var(--red)'}">${p.blocked ? 'فك الوقف' : 'وقّفه'}</button>
          <button class="btn ghost sm" data-act="pw">باسورد جديد</button>
        </div>`)}
      </div>`;
    }).join('')}`;
  const addBtn = $('#addm');
  if (addBtn) addBtn.onclick = addMember;
  view().querySelectorAll('.card[data-u]').forEach(el => {
    const p = ps.find(x => x.id === el.dataset.u);
    el.querySelectorAll('button[data-act]').forEach(b => b.onclick = async () => {
      const a = b.dataset.act;
      try {
        if (a === 'role') {
          const r = b.dataset.role;
          if (r === p.role) return;
          const label = r === 'editor' ? 'أدمن' : 'تيستر';
          if (!confirm('تخلي ' + p.email + ' ' + label + '؟' + (r === 'tester' ? '\n\nالتيستر بيدخل لينك التجارب بس، ومش بيدخل اللوحة.' : ''))) return;
          const res = await api('/rest/v1/rpc/owner_set_role', { method: 'POST', body: JSON.stringify({ p_user: p.id, p_role: r }) });
          if (res && res.ok === false) throw new Error(res.error === 'self' ? 'مش تقدر تغيّر دورك' : (res.error || 'فشل'));
          toast('بقى ' + label + ' ✓'); renderMembers();
        }
        if (a === 'edit') {
          await api('/rest/v1/rpc/owner_set_user', { method: 'POST', body: JSON.stringify({ p_user: p.id, p_can_edit: !p.can_edit }) });
          toast('اتغيرت الصلاحية ✓'); renderMembers();
        }
        if (a === 'block') {
          if (!p.blocked && !confirm('توقف ' + p.email + ' على طول؟ مش هيقدر يدخل ولا يعدل.')) return;
          await api('/rest/v1/rpc/owner_set_user', { method: 'POST', body: JSON.stringify({ p_user: p.id, p_blocked: !p.blocked }) });
          toast(p.blocked ? 'اتفك الوقف ✓' : 'اتوقف ✓'); renderMembers();
        }
        if (a === 'pw') resetPassword(p);
      } catch (e) { toast(e.message, true); }
    });
  });
}

function errMsg(code) {
  return {
    not_owner: 'الأونر بس هو اللي يعمل أعضاء',
    bad_email: 'الإيميل مش مظبوط',
    bad_username: 'اليوزر قصير',
    bad_role: 'الدور مش صح',
    weak_password: 'الباسورد ٨ حروف على الأقل',
    email_taken: 'الإيميل ده مستخدم قبل كده',
    username_taken: 'اليوزر ده مأخوذ',
    phone_taken: 'الموبايل ده متسجل قبل كده'
  }[code] || (code || 'فشل');
}

function addMember() {
  const s = sheet(`<div class="row between"><h2 style="margin:0">عضو جديد</h2><button class="btn ghost sm" onclick="closeSheet()">✕</button></div>
    <p class="lede">الإيميل والباسورد اللي هيدخل بيهم، واليوزر والموبايل بتاعه.</p>
    <label class="f">الإيميل</label>
    <input type="email" id="me" dir="ltr" placeholder="name@efeh.joe" autocapitalize="off" spellcheck="false">
    <label class="f">اليوزر</label>
    <input type="text" id="mu" placeholder="اسمه" autocapitalize="off" spellcheck="false">
    <label class="f">الموبايل</label>
    <input type="tel" id="mp" dir="ltr" placeholder="01xxxxxxxxx" inputmode="tel">
    <label class="f">الدور</label>
    <div class="chips" id="mr">
      <button class="chip on" data-r="editor">أدمن</button>
      <button class="chip" data-r="tester">تيستر</button>
    </div>
    <label class="f">الباسورد</label>
    <input type="text" id="mpw" dir="ltr" value="${esc(genPassword())}" autocapitalize="off" autocorrect="off" spellcheck="false">
    <div class="row" style="margin-top:8px"><button class="btn ghost sm" id="mregen">اقترح واحد تاني</button></div>
    <p class="muted" style="margin-top:8px">٨ حروف على الأقل. هيتعرض لك بعد الحفظ عشان تبعته له.</p>
    <div style="height:10px"></div>
    <button class="btn red block" id="msave">اعمل الحساب</button>`);
  let role = 'editor';
  $('#mr').querySelectorAll('.chip').forEach(b => b.onclick = () => {
    role = b.dataset.r;
    $('#mr').querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === b));
  });
  $('#mregen').onclick = () => { $('#mpw').value = genPassword(); };
  $('#msave').onclick = async () => {
    const b = $('#msave'); b.disabled = true; b.textContent = 'بيعمل…';
    const em = $('#me').value.trim(), un = $('#mu').value.trim(), ph = $('#mp').value.trim(), pw = $('#mpw').value.trim();
    try {
      const r = await api('/rest/v1/rpc/owner_create_member', { method: 'POST', body: JSON.stringify({
        p_email: em, p_username: un, p_phone: ph, p_role: role, p_password: pw
      }) });
      if (r && r.ok === false) throw new Error(errMsg(r.error));
      closeSheet();
      sheet(`<h2 style="margin-top:0">اتعمل ✓</h2>
        <p class="lede">${esc(un)} — ${role === 'editor' ? 'أدمن' : 'تيستر'}</p>
        <div class="code" id="cred">${esc(em)}<br>${esc(pw)}</div>
        <p class="lede" style="margin-top:10px">انسخهم وابعتهم له. ${role === 'tester' ? 'بيدخل من لينك التجارب.' : 'بيدخل من اللوحة.'}</p>
        <button class="btn teal block" id="ccred">انسخ الإيميل والباسورد</button>
        <div style="height:8px"></div>
        <button class="btn ghost block" onclick="closeSheet()">قفل</button>`);
      $('#ccred').onclick = async () => {
        try { await navigator.clipboard.writeText(em + '\n' + pw); toast('اتنسخ ✓'); } catch (e) { toast('انسخه بإيدك', true); }
      };
      renderMembers();
    } catch (e) { toast(e.message, true); b.disabled = false; b.textContent = 'اعمل الحساب'; }
  };
}

function genPassword() {
  const A = 'abcdefghjkmnpqrstuvwxyz', B = 'ABCDEFGHJKMNPQRSTUVWXYZ', D = '23456789';
  const all = A + B + D;
  const buf = new Uint32Array(12);
  crypto.getRandomValues(buf);
  let out = A[buf[0] % A.length] + B[buf[1] % B.length] + D[buf[2] % D.length];
  for (let i = 3; i < 12; i++) out += all[buf[i] % all.length];
  return out;
}

async function resetPassword(p) {
  const s0 = sheet(`<div class="row between"><h2 style="margin:0">باسورد جديد</h2><button class="btn ghost sm" onclick="closeSheet()">✕</button></div>
    <p class="lede">${esc(p.email)}</p>
    <label class="f">اكتب الباسورد اللي انت عايزه</label>
    <input type="text" id="npw" dir="ltr" value="${esc(genPassword())}" autocapitalize="off" autocorrect="off" spellcheck="false">
    <div class="row" style="margin-top:8px">
      <button class="btn ghost sm" id="regen">اقترح واحد تاني</button>
    </div>
    <p class="muted" style="margin-top:8px">٨ حروف على الأقل. الباسورد القديم مش هيعمل بعد الحفظ.</p>
    <div style="height:10px"></div>
    <button class="btn red block" id="savepw">احفظ الباسورد</button>`);
  $('#regen').onclick = () => { $('#npw').value = genPassword(); };
  $('#savepw').onclick = async () => {
    const pw = ($('#npw').value || '').trim();
    if (pw.length < 8) { toast('٨ حروف على الأقل', true); return; }
    const b = $('#savepw'); b.disabled = true; b.textContent = 'بيحفظ…';
    try {
      const r = await api('/rest/v1/rpc/owner_reset_password', { method: 'POST', body: JSON.stringify({ p_user: p.id, p_new_password: pw }) });
      if (r && r.ok === false) throw new Error(r.error === 'weak_password' ? '٨ حروف على الأقل' : (r.error || 'فشل'));
      closeSheet();
      sheet(`<h2 style="margin-top:0">اتحفظ ✓</h2>
        <p class="lede">${esc(p.email)}</p>
        <div class="code" id="pwc">${esc(pw)}</div>
        <p class="lede" style="margin-top:10px">انسخه وابعته له.</p>
        <button class="btn teal block" id="cpw">انسخ الباسورد</button>
        <div style="height:8px"></div>
        <button class="btn ghost block" onclick="closeSheet()">قفل</button>`);
      $('#cpw').onclick = async () => {
        try { await navigator.clipboard.writeText(pw); toast('اتنسخ ✓'); } catch (e) { toast('انسخه بإيدك', true); }
      };
    } catch (e) {
      toast(e.message, true);
      b.disabled = false; b.textContent = 'احفظ الباسورد';
    }
  };
}

/* ---------- audit log (owner) ---------- */
async function renderLog() {
  if (!isOwner()) { state.tab = 'cards'; render(); return; }
  view().innerHTML = '<div class="empty">بتحمّل…</div>';
  let evs = [];
  try { evs = await api('/rest/v1/card_events?select=*&order=at.desc&limit=80'); }
  catch (e) { view().innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
  view().innerHTML = `
    <h1>السجل</h1>
    <p class="lede">مين ضاف أو عدّل أو حذف، وامتى.</p>
    ${evs.length ? evs.map(e => {
      let head = '';
      if (e.card_id) {
        const c = state.cards.find(x => x.id === e.card_id);
        head = c ? c.prompt : '';
      }
      return `<div class="card">${head ? `<div class="q" style="margin-bottom:4px">${esc(head)}</div>` : ''}${evHtml(e)}</div>`;
    }).join('') : '<div class="empty">مفيش حركة لسه.</div>'}`;
  bindReverts();
}


/* ---------- stats tab ---------- */
const VLAB = { 'v0.3': 'v0.3 — اللايف', 'v0.4': 'v0.4 — تجارب', 'v0.2': 'v0.2 — القديمة' };

function statCard(label, n, sub) {
  return `<div class="kpi"><div class="l">${esc(label)}</div><div class="n">${num(n)}</div>${sub ? `<div class="s">${esc(sub)}</div>` : ''}</div>`;
}
function dayKey(s) { return String(s == null ? '' : s).slice(0, 10); }
function dayLabel(s) {
  const k = dayKey(s);
  try {
    const d = new Date(k + 'T00:00:00');
    if (isNaN(d.getTime())) return k;
    return d.toLocaleDateString('ar-EG', { weekday: 'short', day: 'numeric', month: 'short' });
  } catch (e) { return k; }
}

async function renderStats() {
  view().innerHTML = '<div class="empty">بتحمّل…</div>';
  let d = null;
  try {
    d = await api('/rest/v1/rpc/stats_summary', { method: 'POST', body: JSON.stringify({ p_days: 14 }) });
  } catch (e) {
    view().innerHTML = `<div class="empty">${esc(e.message)}</div>`;
    return;
  }
  if (!d || d.ok === false) {
    view().innerHTML = `<div class="empty">${esc((d && d.error) || 'مش قادر أجيب الأرقام')}</div>`;
    return;
  }
  const T = d.total || {}, TD = d.today_counts || {};
  const byV = {};
  (d.versions || []).forEach(v => { byV[v.version] = v; });
  const vkeys = ['v0.3', 'v0.4'].filter(k => true).concat(Object.keys(byV).filter(k => k !== 'v0.3' && k !== 'v0.4'));
  const daily = (d.daily || []).slice().reverse();
  const todayStr = d.today;

  view().innerHTML = `
    <h1>الإحصائيات</h1>
    <p class="lede">أرقام حقيقية من أول يوم — بتتحدّث كل ما حد يفتح اللعبة.</p>
    <div class="kpis">
      ${statCard('زوار النهاردة', TD.visits, 'مشاهدات: ' + num(TD.views))}
      ${statCard('تحميلات (تثبيت)', T.installs, 'تشغيل كتطبيق: ' + num(T.standalone))}
      ${statCard('إجمالي المشاهدات', T.views, 'من أول ما العداد اشتغل')}
      ${statCard('زيارات فريدة', T.visits, 'أجهزة مختلفة، مش عدد فتحات')}
    </div>
    <h2>كل نسخة لوحدها</h2>
    ${vkeys.map(k => {
      const v = byV[k] || { views: 0, visits: 0, installs: 0, standalone: 0 };
      return `<div class="card">
        <div class="row between"><div class="q">${esc(VLAB[k] || k)}</div><span class="pill">${num(v.views)} مشاهدة</span></div>
        <div class="trow head" style="margin-top:6px"><span></span><span>مشاهدات</span><span>زوار</span><span>تثبيت</span></div>
        <div class="trow"><span>المجموع</span><span>${num(v.views)}</span><span>${num(v.visits)}</span><span>${num(v.installs)}</span></div>
      </div>`;
    }).join('')}
    <h2>آخر ١٤ يوم</h2>
    <div class="card">
      <div class="trow head"><span>اليوم</span><span>مشاهدات</span><span>زوار</span><span>تثبيت</span></div>
      ${daily.map(r => `<div class="trow ${dayKey(r.day) === todayStr ? 'today' : ''}">
        <span>${esc(dayLabel(r.day))}${dayKey(r.day) === todayStr ? ' · النهاردة' : ''}</span>
        <span>${num(r.views)}</span><span>${num(r.visits)}</span><span>${num(r.installs)}</span>
      </div>`).join('')}
    </div>
    <div class="row" style="margin-top:6px">
      <button class="btn ghost grow" id="statrefresh">حدّث الأرقام</button>
    </div>
    <p class="muted">العداد بيحسب: فتحة صفحة (مشاهدة)، جهاز مختلف في نفس اليوم (زائر)، وضغط «حفظ على الهوم سكرين» اللي اتقبل (تثبيت). مفيش كوكيز ومفيش IP ومفيش أي بيانات شخصية — بس معرّف عشوائي بيتخزن في المتصفح.</p>`;

  const b = $('#statrefresh');
  if (b) b.onclick = () => { renderStats(); toast('اتحدّثت'); };
}

/* ---------- accounts tab ---------- */
const WA = { accounts: [], q: '', total: 0 };

function waNumber(phone) {
  const d = String(phone || '').replace(/[^0-9]/g, '');
  if (!d) return '';
  if (d.startsWith('20')) return d;
  if (d.startsWith('0')) return '20' + d.slice(1);
  if (d.length === 10) return '20' + d;
  return d;
}
function joinLabel(s) {
  const v = String(s == null ? '' : s);
  if (!v) return '—';
  try {
    const d = new Date(v);
    if (isNaN(d.getTime())) return v.slice(0, 10);
    return d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch (e) { return v.slice(0, 10); }
}

async function renderAccounts() {
  view().innerHTML = '<div class="empty">بتحمّل…</div>';
  let d = null;
  try {
    d = await api('/rest/v1/rpc/admin_accounts', { method: 'POST', body: JSON.stringify({ p_q: '' }) });
  } catch (e) {
    view().innerHTML = `<div class="empty">${esc(e.message)}</div>`;
    return;
  }
  if (!d || d.ok === false) {
    const msg = (d && d.error) === 'not_member' ? 'الحسابات للأدمن والأونر بس' : 'مش قادر أجيب الحسابات';
    view().innerHTML = `<div class="empty">${esc(msg)}</div>`;
    return;
  }
  WA.accounts = d.accounts || [];
  WA.total = d.total || 0;
  drawAccounts();
}

function drawAccounts() {
  const q = WA.q.trim().toLowerCase();
  const qd = q.replace(/[^0-9]/g, '');
  const rows = WA.accounts.filter(a => !q
    || String(a.username || '').toLowerCase().includes(q)
    || (qd && String(a.phone || '').includes(qd)));

  view().innerHTML = `
    <h1>الحسابات</h1>
    <p class="lede">كل اللي عملوا حساب في اللعبة. الرقم ظاهر كامل عشان تكلم أي حد وتسأله عن تجربته.</p>
    <div class="kpis">
      ${statCard('إجمالي الحسابات', WA.total, 'من أول ما الحسابات اشتغلت')}
      ${statCard('الظاهرين دلوقتي', rows.length, q ? 'نتيجة البحث' : 'كل الحسابات')}
    </div>
    <div class="row" style="margin:8px 0">
      <input id="acctq" type="text" inputmode="search" class="grow" placeholder="دوّر بالاسم أو الرقم" value="${esc(WA.q)}">
      <button class="btn ghost" id="acctrefresh">حدّث</button>
    </div>
    ${rows.length ? rows.map(a => `
      <div class="card">
        <div class="row between"><div class="q">${esc(a.username)}</div><span class="pill">${esc(a.group_name || 'من غير شلة')}</span></div>
        <div class="muted" style="margin-top:4px">اتعمل: ${esc(joinLabel(a.created_at))}${a.groups_count > 1 ? ' · ' + num(a.groups_count) + ' شلل' : ''}</div>
        <div dir="ltr" style="font-weight:900;font-size:19px;margin-top:8px;letter-spacing:1px">${esc(a.phone)}</div>
        <div class="row" style="margin-top:8px">
          <button class="btn ghost sm grow" data-act="acctcopy" data-phone="${esc(a.phone)}">نسخ</button>
          <a class="btn teal sm grow" href="https://wa.me/${esc(waNumber(a.phone))}" target="_blank" rel="noopener">واتساب</a>
        </div>
      </div>`).join('') : '<div class="empty">مفيش نتايج بالبحث ده</div>'}
    <p class="muted">الأرقام دي بتوصل للأدمن والأونر بس من جوه اللوحة بعد تسجيل الدخول — مش متاحة لأي حد تاني ولا من اللعبة.</p>`;

  const qi = $('#acctq');
  if (qi) {
    qi.oninput = () => {
      WA.q = qi.value;
      drawAccounts();
      const n = $('#acctq');
      if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); }
    };
  }
  const rb = $('#acctrefresh');
  if (rb) rb.onclick = () => { renderAccounts(); toast('اتحدّثت'); };
  view().querySelectorAll('[data-act=acctcopy]').forEach(b => {
    b.onclick = async () => {
      const ph = b.dataset.phone || '';
      try { await navigator.clipboard.writeText(ph); toast('اتنسخ الرقم'); }
      catch (e) {
        const t = document.createElement('textarea');
        t.value = ph; document.body.appendChild(t); t.select();
        let ok = false;
        try { ok = document.execCommand('copy'); } catch (err) {}
        document.body.removeChild(t);
        toast(ok ? 'اتنسخ الرقم' : 'مش قادر أنسخ — علّم على الرقم وانسخه');
      }
    };
  });
}

/* ---------- boot ---------- */
async function boot() {
  saveSession(loadSession());
  if (state.session) {
    try {
      if (!state.session.expires_at || state.session.expires_at < Date.now() + 60000) await refresh();
      await loadProfile();
      await loadLive();
      render();
      return;
    } catch (e) {
      saveSession(null);
      renderLogin(e.message === 'الأكونت ده متوقف' ? e.message : '');
      return;
    }
  }
  renderLogin();
}
boot();
