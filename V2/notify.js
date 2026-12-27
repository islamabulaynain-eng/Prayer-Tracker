firebase.initializeApp({
  apiKey: "AIzaSyDfbxgkAsk9pTrgRtZn-ytFju3Cz-eY1r0", authDomain: "prayer-tracker-d4533.firebaseapp.com",
  projectId: "prayer-tracker-d4533", storageBucket: "prayer-tracker-d4533.firebasestorage.app",
  messagingSenderId: "221664769437", appId: "1:221664769437:web:af0fdb8e70da990307ab74"
});
const VAPID = "BPCwH7Ahd-v5nPha-oxzOEZwu1sowmccJZcSysnf5zn2oOoc3Lwz0eS4OHPCIRdcXT18WGGip6zziDZDtgKvY4o";
const PARENT_MSGS = {
  "🌟 تشجيع": ["أنا فخور بيك أوي", "برافو يا بطل", "ربنا يبارك فيك"],
  "🔥 استمرار": ["يوم كامل! ما شاء الله", "إنت أحسن من الأسبوع اللي فات"],
  "🤗 بعد يوم صعب": ["ولا يهمك، بكرة فرصة جديدة", "أنا بحبك في كل الأحوال", "تحب نصلي سوا؟"],
  "⏰ تذكير": ["يلا نتوضى", "ننام بدري عشان الفجر؟", "تعالى إمام وأنا وراك"],
  "🤲 دعاء": ["ربنا يجعلك من المصلين", "ربنا ينور قلبك"],
  "🎉 مفاجأة": ["ليك حضن كبير مستنيك", "إنت اللي تختار أكلة الجمعة"]
};
const KID_MSGS = { "💬 ردود": ["شكراً ❤️", "ادعيلي", "صحّيني للفجر", "تعالى نصلي سوا"] };

const PARENTS = ['بابا طه', 'ماما سمر', 'بابا إسلام', 'ماما آية'];
let parentPin = null, parentName = null;
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const who = () => parentPin ? { user: 'Parent', secret: parentPin, parent: parentName } : { user: currentUser, secret: USERS[currentUser].pass };
const nameOf = k => k === 'Parent' ? 'الأهل' : (USERS[k]?.name || k);

async function api(action, data) {
  const res = await fetch(GOOGLE_SCRIPT_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action, ...who(), ...data }) });
  const json = await res.json();
  if (json.status !== 'success') throw new Error(json.message);
  return json;
}

async function enableNotifications(city) {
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

const parentBtn = document.createElement('button');
parentBtn.className = 'pill'; parentBtn.textContent = '👨‍👩‍👧 دخول الأهل';
parentBtn.onclick = () => {
  box.innerHTML = `<h2>دخول الأهل</h2>
    <p><select id="pName" style="color:#000">${PARENTS.map(p => `<option>${p}</option>`).join('')}</select></p>
    <input id="pPin" class="field" type="password" placeholder="الرقم السري">
    <button class="pill" id="pGo">دخول</button> <button class="pill" id="pNo">إلغاء</button>`;
  box.querySelector('#pName').value = localStorage.getItem('prayerApp_parent') || PARENTS[0];
  box.querySelector('#pNo').onclick = () => box.close();
  box.querySelector('#pGo').onclick = () => {
    const pin = box.querySelector('#pPin').value.trim();
    if (!pin) return;
    parentPin = pin; parentName = box.querySelector('#pName').value;
    localStorage.setItem('prayerApp_parent', parentName);
    openBox();
  };
  box.showModal();
};
document.getElementById('loginScreen').appendChild(parentBtn);
