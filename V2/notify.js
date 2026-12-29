firebase.initializeApp({
  apiKey: "AIzaSyDfbxgkAsk9pTrgRtZn-ytFju3Cz-eY1r0", authDomain: "prayer-tracker-d4533.firebaseapp.com",
  projectId: "prayer-tracker-d4533", storageBucket: "prayer-tracker-d4533.firebasestorage.app",
  messagingSenderId: "221664769437", appId: "1:221664769437:web:af0fdb8e70da990307ab74"
});
const VAPID = "BPCwH7Ahd-v5nPha-oxzOEZwu1sowmccJZcSysnf5zn2oOoc3Lwz0eS4OHPCIRdcXT18WGGip6zziDZDtgKvY4o";
const PARENT_MSGS = {
  "🌟 تشجيع": ["ما شاء الله، حاجة تفرّح القلب 🌟", "برافو! استمرار يرفع الراس 👏", "كل سجدة بتفرق، ربنا يتقبل 🤍", "النهارده كان يوم جميل فعلاً ✨"],
  "🔥 استمرار": ["يوم كامل! ما شاء الله 🏆", "أيام ورا بعض، إيه الجمال ده 🔥", "خطوة كل يوم بتعمل بطل 💪", "الأسبوع ده أحسن من اللي فات 📈"],
  "⏰ تذكير": ["يلا بينا نتوضى 💧", "الصلاة الأول وبعدين نكمل لعب ⚽", "ننام بدري عشان الفجر؟ 🌙", "مين هيصلي معايا دلوقتي؟ 🕌"],
  "🤗 دعم": ["ولا يهمك، بكرة فرصة جديدة 🌅", "الحب ثابت في كل الأحوال ❤️", "لو فيه حاجة صعبة، نتكلم سوا 🤝", "المهم نحاول تاني، وأنا معاك 🌱"],
  "🤲 دعاء": ["ربنا يجعلك من المصلين 🤲", "ربنا ينوّر قلبك ويحفظك ✨", "ربنا يسعدك زي ما أسعدتنا 💚"],
  "🎁 مفاجأة": ["فيه حضن كبير مستني 🤗", "أكلة الجمعة على اختيارك 🍕", "الليلة فيه حكاية قبل النوم 📖", "فسحة قريب، والمكان على ذوقك 🎡"]
};
const KID_MSGS = { "💬 ردود": ["شكراً ❤️", "ادعيلي", "صحّيني للفجر", "تعالى نصلي سوا"] };

const PARENTS = ['بابا طه', 'ماما سمر', 'بابا إسلام', 'ماما آية'];
let parentPin = null, parentName = null;
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const who = () => parentPin ? { user: parentName, secret: parentPin } : { user: currentUser, secret: localStorage.getItem('prayerApp_secret') };
const nameOf = k => k === 'Parent' ? 'الأهل' : (USERS[k]?.name || k);

async function api(action, data) {
  const res = await fetch(GOOGLE_SCRIPT_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action, ...who(), ...data }) });
  const json = await res.json();
  if (json.status !== 'success') throw new Error(json.message);
  return json;
}

const isApp = !!window.Capacitor?.isNativePlatform?.();
const Push = isApp ? window.Capacitor.Plugins.PushNotifications : null;

async function enableApp(city) {
  try {
    if ((await Push.requestPermissions()).receive !== 'granted') return alert('لازم توافق على الإشعارات');
    await Push.removeAllListeners();
    await Push.addListener('registration', async t => {
      try {
        await api('register', { token: 'native:' + t.value, city });
        localStorage.setItem('prayerApp_city', city);
        alert('التنبيهات اتفعلت 🔔');
      } catch (e) { alert('حصلت مشكلة: ' + e.message); }
    });
    await Push.addListener('registrationError', e => alert('حصلت مشكلة: ' + e.error));
    await Push.addListener('pushNotificationReceived', () => updateTicker());
    await Push.register();
  } catch (e) { alert('حصلت مشكلة: ' + e.message); }
}

async function enableNotifications(city) {
  if (isApp) return enableApp(city);
  if (!('Notification' in window) || !('serviceWorker' in navigator))
    return alert('على الآيفون: من زرار المشاركة اختار "إضافة إلى الشاشة الرئيسية" وافتح الموقع من الأيقونة');
  if (await Notification.requestPermission() !== 'granted') return alert('لازم توافق على الإشعارات');
  try {
    await navigator.serviceWorker.register('firebase-messaging-sw.js');
    const reg = await navigator.serviceWorker.ready;
    const token = await firebase.messaging().getToken({ vapidKey: VAPID, serviceWorkerRegistration: reg });
    await api('register', { token, city });
    localStorage.setItem('prayerApp_city', city);
    alert('التنبيهات اتفعلت 🔔');
  } catch (e) { alert('حصلت مشكلة: ' + e.message); }
}

const box = document.createElement('dialog');
box.style.cssText = 'width:min(420px,94vw);max-height:85vh;margin:auto;border:1px solid var(--line);border-radius:18px;background:var(--card);color:var(--ink);padding:14px;text-align:center';
document.body.appendChild(box);

async function openBox() {
  const city = localStorage.getItem('prayerApp_city') || 'Cairo';
  const groups = parentPin ? PARENT_MSGS : KID_MSGS;
  box.innerHTML = `<h2>💌 الرسائل</h2>${parentPin ? `<p>أهلاً ${parentName}</p>` : ''}
    <p><select id="nCity" style="color:#000"><option value="Cairo">القاهرة</option><option value="Alexandria">الإسكندرية</option></select>
    <button class="pill" id="nOn">🔔 فعّل التنبيهات</button></p>
    ${parentPin ? `<p>ابعت لـ <select id="nTo" style="color:#000">${Object.entries(USERS).map(([k, u]) => `<option value="${k}">${u.name}</option>`).join('')}</select></p>` : ''}
    ${Object.entries(groups).map(([g, list]) => `<details><summary>${g}</summary>${list.map(m => `<button class="pill msg">${m}</button>`).join(' ')}</details>`).join('')}
    <div id="nList">...</div><button class="pill" id="nClose">قفل</button>`;
  box.querySelector('#nCity').value = city;
  box.querySelector('#nOn').onclick = () => enableNotifications(box.querySelector('#nCity').value);
  box.querySelector('#nClose').onclick = () => { box.close(); parentPin = null; };
  box.querySelectorAll('.msg').forEach(b => b.onclick = async () => {
    b.disabled = true;
    try { await api('send', { to: parentPin ? box.querySelector('#nTo').value : 'Parent', text: b.textContent }); await loadMessages(); }
    catch (e) { alert('الرسالة ما اتبعتتش: ' + e.message); }
    b.disabled = false;
  });
  if (!box.open) box.showModal();
  await loadMessages();
}

async function loadMessages() {
  const list = box.querySelector('#nList');
  try {
    const { data } = await api('messages');
    list.innerHTML = data.map(m => `<div class="row">${esc(nameOf(m.from))} ← ${esc(nameOf(m.to))}: ${esc(m.text)}</div>`).join('') || '<p>لسه مفيش رسائل</p>';
  } catch (e) {
    list.textContent = 'تعذر تحميل الرسائل: ' + e.message;
    if (parentPin) parentPin = null;
  }
}

const mail = document.createElement('button');
mail.className = 'pill'; mail.textContent = '💌'; mail.setAttribute('aria-label', 'الرسائل');
mail.onclick = () => { parentPin = null; openBox(); };
document.querySelector('.top').appendChild(mail);

// رابط تنزيل تطبيق الأندرويد
if (!isApp) {
  const link = document.createElement('a');
  link.className = 'big'; link.textContent = '📲 ثبّت التطبيق';
  link.href = 'salah.apk'; link.setAttribute('download', 'salah.apk'); link.style.textDecoration = 'none';
  document.getElementById('loginScreen').appendChild(link);
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('firebase-messaging-sw.js');

// ---------- شريط رسالة الأهل ----------
const ticker = document.createElement('div');
ticker.className = 'card hidden';
ticker.style.cssText = 'overflow:hidden;background:#ffe9a8;color:#3a2800;cursor:pointer';
ticker.innerHTML = '<div dir="ltr"><div id="tickText" dir="rtl" style="font-weight:800"></div></div><div id="tickReplies" class="hidden"></div>';
document.querySelector('#appScreen .top').after(ticker);
const tickText = ticker.querySelector('#tickText'), tickReplies = ticker.querySelector('#tickReplies');
let shown = '';

async function updateTicker() {
  const kid = currentUser;
  if (!kid || parentPin || document.hidden) return;
  try {
    const { data } = await api('messages');
    if (kid !== currentUser) return;
    // الأحدث أولاً: آخر رسالة من الأهل للطفل ده خلال ٢٤ ساعة
    const m = data.find(x => x.to === kid && Date.now() - x.time < 864e5);
    ticker.classList.toggle('hidden', !m);
    if (!m || shown === kid + m.time) return;
    shown = kid + m.time;
    tickText.textContent = `💌 ${m.from}: ${m.text}`;
    tickReplies.classList.add('hidden');
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      tickText.getAnimations().forEach(a => a.cancel());
      tickText.animate([{ transform: 'translateX(-100%)' }, { transform: 'translateX(100%)' }], { duration: 7000, iterations: 2 });
    }
  } catch (e) { console.error(e); }
}

ticker.onclick = () => {
  tickText.getAnimations().forEach(a => a.cancel());
  tickReplies.innerHTML = KID_MSGS["💬 ردود"].map(t => `<button class="pill" style="color:#000;background:#fff">${t}</button>`).join(' ');
  tickReplies.classList.remove('hidden');
  tickReplies.querySelectorAll('button').forEach(b => b.onclick = async e => {
    e.stopPropagation();
    b.disabled = true;
    try { await api('send', { to: 'Parent', text: b.textContent }); tickReplies.textContent = 'ردك وصل ✅'; }
    catch (err) { b.disabled = false; alert('الرد ما اتبعتش، جرب تاني'); }
  });
};

box.addEventListener('close', () => parentPin = null);
const originalEnter = enter, originalLogout = logout;
enter = key => { originalEnter(key); updateTicker(); };
logout = () => { originalLogout(); shown = ''; ticker.classList.add('hidden'); };
document.addEventListener('visibilitychange', updateTicker);
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', updateTicker);
setInterval(updateTicker, 120000);
updateTicker();
