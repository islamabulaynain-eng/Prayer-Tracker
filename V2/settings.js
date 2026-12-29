// ---------- المستخدمين والإعدادات وقفل المواعيد ----------
const post = async body => {
  const res = await fetch(GOOGLE_SCRIPT_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
  const j = await res.json();
  if (j.status !== 'success') throw new Error(j.message);
  return j;
};
const setTheme = t => { document.documentElement.dataset.theme = t; store.set('prayerApp_theme', t); };

function applyUsers(list) {
  list.forEach(u => USERS[u.user] = { name: u.name, avatar: u.avatar, color: u.color });
  $('heroPick').innerHTML = Object.entries(USERS).map(([k, u]) =>
    `<button class="hero" data-k="${k}" onclick="pickHero('${k}')"><span>${u.avatar}</span>${u.name}</button>`).join('');
  if (currentUser) { $('userAvatar').textContent = USERS[currentUser].avatar; refresh(); }
}
async function loadUsers() {
  try {
    const { data } = await post({ action: 'users' });
    store.set('prayerApp_users', JSON.stringify(data));
    applyUsers(data);
  } catch (e) { console.error(e); }
}

login = async () => {
  const user = pickedUser, secret = $('passwordInput').value.trim();
  if (!user || !secret) return $('loginError').classList.remove('hidden');
  try {
    const { theme } = await post({ action: 'login', user, secret });
    store.set('prayerApp_secret', secret);
    store.set('prayerApp_currentUser', user);
    setTheme(theme);
    enter(user);
  } catch (e) { alert('ما قدرناش ندخلك: ' + e.message); }
};

// مواقيت الصلاة (القاهرة أو الإسكندرية)
let times = null;
const cairo = () => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date()).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
};
async function loadTimes() {
  const city = store.get('prayerApp_city') || 'Cairo', date = cairo().date;
  if (times && times.date === date && times.city === city) return;
  try { times = JSON.parse(store.get('prayerApp_times')); } catch (e) {}
  if (!times || times.date !== date || times.city !== city) {
    try {
      const d = date.split('-').reverse().join('-');
      const res = await fetch(`https://api.aladhan.com/v1/timingsByCity/${d}?city=${city}&country=Egypt&method=5`);
      times = { date, city, t: (await res.json()).data.timings };
      store.set('prayerApp_times', JSON.stringify(times));
    } catch (e) { console.error(e); }
  }
  if (currentUser) renderDay();
}
// لو مفيش نت خالص نستخدم آخر مواقيت محفوظة
function isDue(prayer) {
  const now = cairo();
  if (selected < now.date) return true;
  return selected === now.date && !!times && now.time >= times.t[prayer].slice(0, 5);
}

const baseRender = renderDay;
renderDay = () => {
  baseRender();
  document.querySelectorAll('#prayers .prayer').forEach((card, i) => {
    const key = PRAYERS[i].key;
    if (isDue(key)) return;
    card.querySelectorAll('.choice').forEach(b => b.disabled = true);
    card.querySelector('h3').textContent += times ? ` 🔒 ${times.t[key].slice(0, 5)}` : ' 🔒';
  });
};
setStatus = (prayer, status) => {
  if (isDue(prayer)) save({ [prayer]: status }); else renderDay();
};
markAllOnTime = () => {
  const due = PRAYERS.filter(p => isDue(p.key));
  if (due.length) save(Object.fromEntries(due.map(p => [p.key, 'ontime'])));
  else alert('لسه ميعاد الصلاة ما جاش');
};
document.querySelector('#tab-log > .big').textContent = '✨ اللي فات ميعاده: صليته في وقته';

// صفحة الإعدادات
const settings = document.createElement('dialog');
document.body.appendChild(settings);
const AVATARS = ['🦁', '🦅', '🚀', '🌸', '🐯', '🦋', '⭐', '🌙', '⚽', '🐬'];
const options = (list, value) => list.map(([v, l]) => `<option value="${v}" ${v === value ? 'selected' : ''}>${l}</option>`).join('');
function openSettings() {
  const theme = document.documentElement.dataset.theme;
  settings.innerHTML = `<h2>⚙️ إعدادات حسابي</h2>
    <p>شكلي <select id="sAvatar">${options(AVATARS.map(a => [a, a]), USERS[currentUser].avatar)}</select></p>
    <p>الوضع الأساسي <select id="sTheme">${options([['light', 'فاتح ☀️'], ['dark', 'غامق 🌙']], theme)}</select></p>
    <p>مدينتي <select id="sCity">${options([['Cairo', 'القاهرة'], ['Alexandria', 'الإسكندرية']], store.get('prayerApp_city') || 'Cairo')}</select></p>
    <input id="sPass" class="field" type="password" placeholder="كلمة سر جديدة (اختياري)">
    <button class="pill" id="sSave">حفظ</button> <button class="pill" id="sClose">قفل</button>
    <p><small>لو غيرت المدينة دوس 🔔 تاني من 💌</small></p>`;
  settings.querySelector('#sClose').onclick = () => settings.close();
  settings.querySelector('#sSave').onclick = async () => {
    const v = id => settings.querySelector(id).value;
    const newPass = v('#sPass').trim();
    try {
      await post({ action: 'settings', user: currentUser, secret: store.get('prayerApp_secret'), newPass, avatar: v('#sAvatar'), theme: v('#sTheme') });
      if (newPass) store.set('prayerApp_secret', newPass);
      store.set('prayerApp_city', v('#sCity'));
      setTheme(v('#sTheme'));
      settings.close();
      await loadUsers();
      await loadTimes();
    } catch (e) { alert('ما اتحفظش: ' + e.message); }
  };
  settings.showModal();
}
const gear = document.createElement('button');
gear.className = 'pill'; gear.textContent = '⚙️'; gear.setAttribute('aria-label', 'الإعدادات');
gear.onclick = openSettings;
document.querySelector('#appScreen .top').appendChild(gear);

// الأهل: إضافة طفل جديد
const baseOpenBox = openBox;
openBox = () => {
  const done = baseOpenBox();
  if (parentPin) {
    const add = document.createElement('details');
    add.innerHTML = `<summary>➕ إضافة طفل جديد</summary>
      <input class="field" id="aName" placeholder="الاسم"><input class="field" id="aPass" placeholder="كلمة السر">
      <p><select id="aAvatar">${options(AVATARS.map(a => [a, a]), '⭐')}</select> <button class="pill" id="aGo">إضافة</button></p>`;
    box.querySelector('#nClose').before(add);
    add.querySelector('#aGo').onclick = async () => {
      try {
        await api('addUser', { name: add.querySelector('#aName').value, newPass: add.querySelector('#aPass').value.trim(), avatar: add.querySelector('#aAvatar').value });
        await loadUsers();
        alert('اتضاف ✅');
        openBox();
      } catch (e) { alert(e.message); }
    };
  }
  return done;
};

const enterBefore = enter;
enter = key => { enterBefore(key); $('userAvatar').textContent = USERS[key].avatar; loadTimes(); };

try { applyUsers(JSON.parse(store.get('prayerApp_users') || '[]')); } catch (e) {}
const saved = store.get('prayerApp_currentUser');
if (saved && !store.get('prayerApp_secret')) logout();
else if (saved && !currentUser && USERS[saved]) enter(saved);
loadUsers();
loadTimes();
setInterval(() => { loadTimes(); if (currentUser && !document.hidden) renderDay(); }, 60000);
