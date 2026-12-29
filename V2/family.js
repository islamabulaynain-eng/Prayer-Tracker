// ---------- الأدمن وصفحة الأهل والسباق الأسبوعي ----------
// السباق الأسبوعي (الأسبوع يبدأ السبت)
const weekCard = document.createElement('section');
weekCard.className = 'card';
weekCard.innerHTML = '<h2>📅 سباق الأسبوع (من السبت)</h2><div id="weeklyRace"></div>';
$('monthlyRace').closest('section').before(weekCard);
function weekStart() {
  const d = atNoon(cairo().date);
  d.setDate(d.getDate() - (d.getDay() + 1) % 7);
  return dateStr(d);
}
const sumSince = (kid, test) => userLogs(kid).filter(r => test(r.Date)).reduce((t, r) => t + score(r), 0);
const baseRace = renderRace;
renderRace = () => {
  baseRace();
  const from = weekStart();
  const list = Object.entries(USERS).map(([k, u]) => ({ u, score: sumSince(k, d => d >= from && d <= today) }));
  $('weeklyRace').innerHTML = raceRows(list, Math.max(50, ...list.map(x => x.score)), 'نقطة');
};

const page = document.createElement('div');
page.className = 'wrap hidden';
document.body.appendChild(page);
const dialog = document.createElement('dialog');
document.body.appendChild(dialog);
const loginExtra = (text, run) => {
  const b = document.createElement('button');
  b.className = 'pill'; b.textContent = text; b.onclick = run;
  $('loginScreen').appendChild(b);
};
const showPage = on => { $('loginScreen').classList.toggle('hidden', on); page.classList.toggle('hidden', !on); };

// ----- الأهل -----
loginExtra('👨‍👩‍👧 دخول الأهل', () => {
  const parents = people.filter(u => u.role === 'parent');
  if (!parents.length) { loadUsers(); return alert('استنى ثانية وجرب تاني'); }
  dialog.innerHTML = `<h2>دخول الأهل</h2><p><select id="fName">${parents.map(p => `<option value="${p.user}">${p.name}</option>`).join('')}</select></p>
    <input id="fPass" class="field" type="password" placeholder="كلمة السر"><button class="pill" id="fGo">دخول</button> <button class="pill" id="fNo">إلغاء</button>`;
  dialog.querySelector('#fNo').onclick = () => dialog.close();
  dialog.querySelector('#fGo').onclick = async () => {
    const user = dialog.querySelector('#fName').value, secret = dialog.querySelector('#fPass').value.trim();
    try {
      const { theme } = await post({ action: 'login', user, secret });
      setTheme(theme);
      store.set('prayerApp_parentSession', JSON.stringify({ user, secret }));
      dialog.close();
      openParent(user, secret);
    } catch (e) { alert(e.message); }
  };
  dialog.showModal();
});

function openParent(user, secret) {
  parentName = user; parentPin = secret;
  const me = people.find(u => u.user === user) || { name: '', children: [], avatar: '👤' };
  showPage(true);
  page.innerHTML = `<header class="top"><span>${me.avatar}</span><span class="grow">أهلاً ${me.name}</span>
      <button class="pill" id="pBell">🔔</button><button class="pill" id="pSet">⚙️</button><button class="pill" id="pSync">🔄</button><button class="pill" id="pOut">خروج</button></header>
    <section class="card composer" id="pComposer"><h2>💌 ابعت رسالة</h2>
      <small>١. لمين؟</small><div class="chips" id="pTo"></div>
      <small>٢. نوعها إيه؟</small><div class="chips" id="pCats">${Object.keys(PARENT_MSGS).map(g => `<button class="pill" data-g="${g}">${g}</button>`).join('')}</div>
      <div id="pList"></div>
      <input class="field" id="pText" maxlength="150" style="width:100%" placeholder="٣. اختار رسالة أو اكتب بنفسك">
      <button class="big" id="pSend">إرسال 🚀</button><p id="pStatus" aria-live="polite"></p></section>
    <div id="pKids" class="wrap">...</div>
    <details class="card"><summary>آخر الرسائل</summary><div id="pMsgs"></div></details>`;
  const q = id => page.querySelector(id);
  q('#pBell').onclick = () => enableNotifications(store.get('prayerApp_city') || 'Cairo');
  q('#pSet').onclick = openSettings;
  q('#pSync').onclick = () => openParent(parentName, parentPin);
  q('#pOut').onclick = () => { store.del('prayerApp_parentSession'); parentPin = parentName = null; showPage(false); };
  const pick = (box, el) => box.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el));
  const showList = g => {
    q('#pList').innerHTML = PARENT_MSGS[g].map(m => `<button class="choiceMsg">${m}</button>`).join('');
    q('#pList').querySelectorAll('button').forEach(b => b.onclick = () => { pick(q('#pList'), b); q('#pText').value = b.textContent; q('#pStatus').textContent = ''; });
  };
  q('#pCats').querySelectorAll('button').forEach(b => b.onclick = () => { pick(q('#pCats'), b); showList(b.dataset.g); });
  q('#pCats button').click();
  q('#pSend').onclick = async () => {
    const text = q('#pText').value.trim();
    const to = [...q('#pTo').querySelectorAll('.on')].map(b => b.dataset.k);
    if (!to.length || !text) return q('#pStatus').textContent = 'اختار لمين، واختار رسالة';
    q('#pSend').disabled = true; q('#pStatus').textContent = 'بتتبعت...';
    try {
      for (const k of to) await api('send', { to: k, text });
      q('#pStatus').textContent = 'وصلت ✅'; q('#pText').value = ''; pick(q('#pList'), null);
      await parentMessages();
    } catch (e) { q('#pStatus').textContent = 'ما اتبعتتش: ' + e.message; }
    q('#pSend').disabled = false;
  };
  parentData(me);
  parentMessages();
}
async function parentData(me) {
  try {
    const json = await (await fetch(`${GOOGLE_SCRIPT_URL}?t=${Date.now()}`, { cache: 'no-store' })).json();
    allLogs = dedupe(json.data);
  } catch (e) { console.error(e); }
  const now = cairo().date, from = weekStart(), month = hijriKey(now);
  const card = ([k, u]) => {
    const rec = record(now, k) || {};
    return `<div class="card"><b>${u.avatar} ${u.name}</b>
      <div class="row">${PRAYERS.map(p => `${p.label} ${STATUSES.find(s => s.key === rec[p.key])?.face || '➖'}`).join(' · ')}</div>
      <button class="pill" data-send="${k}">💌 رسالة</button><br><small>النهارده ${score(rec)} من 50 · الأسبوع ${sumSince(k, d => d >= from && d <= now)} · الشهر ${sumSince(k, d => hijriKey(d) === month)}</small></div>`;
  };
  const kids = Object.entries(USERS), own = kids.filter(([k]) => me.children.includes(k)), others = kids.filter(([k]) => !me.children.includes(k));
  if (!page.querySelector('#pKids')) return;
  page.querySelector('#pKids').innerHTML = (own.length ? '<h2>أولادي</h2>' + own.map(card).join('') : '') + '<h2>باقي الأولاد</h2>' + others.map(card).join('');
  const to = page.querySelector('#pTo');
  to.innerHTML = '<button class="pill" data-k="all">👨‍👩‍👧‍👦 الكل</button>' + [...own, ...others].map(([k, u]) => `<button class="pill" data-k="${k}">${u.avatar} ${u.name}</button>`).join('');
  const chips = [...to.children];
  chips.forEach(b => b.onclick = () => {
    b.classList.toggle('on');
    chips.filter(c => c !== b && (b.dataset.k === 'all' || c.dataset.k === 'all')).forEach(c => c.classList.remove('on'));
  });
  page.querySelectorAll('[data-send]').forEach(btn => btn.onclick = () => {
    chips.forEach(c => c.classList.toggle('on', c.dataset.k === btn.dataset.send));
    page.querySelector('#pComposer').scrollIntoView({ behavior: 'smooth' });
  });
}
async function parentMessages() {
  const list = page.querySelector('#pMsgs');
  try {
    const { data } = await api('messages');
    list.innerHTML = data.map(m => `<div class="row">${esc(m.from)} ← ${esc(nameOf(m.to))}: ${esc(m.text)}</div>`).join('') || '<p>لسه مفيش رسائل</p>';
  } catch (e) { list.textContent = e.message; }
}

// ----- الأدمن -----
loginExtra('🔑 الإدارة', () => {
  const pin = prompt('رقم الأدمن');
  if (pin) openAdmin(pin.trim());
});
async function openAdmin(pin) {
  try { await post({ action: 'login', user: 'Admin', secret: pin }); } catch (e) { return alert(e.message); }
  await loadUsers();
  showPage(true);
  page.innerHTML = `<header class="top"><span class="grow">🔑 الإدارة</span><button class="pill" id="aOut">خروج</button></header>
    <section class="card">
      <p><select id="aWho"><option value="">➕ مستخدم جديد</option>${people.map(u => `<option value="${u.user}">${u.role === 'parent' ? 'أب/أم' : 'طفل'}: ${u.name}</option>`).join('')}</select></p>
      <p id="aRoleBox"><select id="aRole"><option value="kid">طفل</option><option value="parent">أب / أم</option></select></p>
      <input class="field" id="aName" placeholder="الاسم فقط"><input class="field" id="aPass" placeholder="كلمة السر">
      <div id="aParent" class="hidden"><p><select id="aGender"><option value="m">أب</option><option value="f">أم</option></select></p>
        <p>أولاده: ${people.filter(u => u.role !== 'parent').map(u => `<label class="pill"><input type="checkbox" value="${u.user}"> ${u.name}</label>`).join(' ')}</p></div>
      <button class="big" id="aSave">حفظ</button></section>`;
  const q = id => page.querySelector(id);
  const fill = () => {
    const u = people.find(x => x.user === q('#aWho').value);
    q('#aRoleBox').classList.toggle('hidden', !!u);
    q('#aName').value = u ? u.name : '';
    q('#aPass').value = '';
    q('#aPass').placeholder = u ? 'كلمة سر جديدة (اختياري)' : 'كلمة السر';
    if (u) q('#aRole').value = u.role;
    q('#aGender').value = u?.gender || 'm';
    page.querySelectorAll('input[type=checkbox]').forEach(c => c.checked = !!u?.children?.includes(c.value));
    q('#aParent').classList.toggle('hidden', q('#aRole').value !== 'parent');
  };
  q('#aWho').onchange = fill;
  q('#aRole').onchange = () => q('#aParent').classList.toggle('hidden', q('#aRole').value !== 'parent');
  q('#aOut').onclick = () => { page.innerHTML = ''; showPage(false); };
  q('#aSave').onclick = async () => {
    q('#aSave').disabled = true;
    try {
      await post({ action: 'saveUser', user: 'Admin', secret: pin, target: q('#aWho').value, role: q('#aRole').value, name: q('#aName').value,
        newPass: q('#aPass').value.trim(), gender: q('#aGender').value, children: [...page.querySelectorAll('input:checked')].map(c => c.value) });
      alert('اتحفظ ✅');
      openAdmin(pin);
    } catch (e) { alert(e.message); q('#aSave').disabled = false; }
  };
}

try {
  const s = JSON.parse(store.get('prayerApp_parentSession'));
  if (s && !currentUser) openParent(s.user, s.secret);
} catch (e) {}
loadUsers().then(() => { if (parentPin) openParent(parentName, parentPin); });
