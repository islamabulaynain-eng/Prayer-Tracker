const PROJECT_ID = 'prayer-tracker-d4533';
const KID_PASS = { Zain: '111', Salma: '222', Layla: '333' };
const AR = { Fajr: 'الفجر', Dhuhr: 'الظهر', Asr: 'العصر', Maghrib: 'المغرب', Isha: 'العشاء' };
const props = () => PropertiesService.getScriptProperties();

function tab(name, head) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let s = ss.getSheetByName(name);
  if (!s) { s = ss.insertSheet(name, ss.getSheets().length); s.appendRow(head); }
  return s;
}
const tokens = () => tab('Tokens', ['token', 'user', 'city', 'updated']);
const messages = () => tab('Messages', ['time', 'from', 'to', 'text']);
const reply = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);

function handleAction(b) {
  const ok = b.user === 'Parent' ? b.secret === props().getProperty('PARENT_PIN') : KID_PASS[b.user] === b.secret;
  if (!ok || !b.secret) return reply({ status: 'error', message: 'الرقم السري غلط' });
  if (b.action === 'register') {
    const s = tokens(), rows = s.getDataRange().getValues();
    const i = rows.findIndex(r => r[0] === b.token);
    const row = [String(b.token), b.user, b.city === 'Alexandria' ? 'Alexandria' : 'Cairo', new Date()];
    if (i > 0) s.getRange(i + 1, 1, 1, 4).setValues([row]); else s.appendRow(row);
  } else if (b.action === 'send') {
    const to = b.user === 'Parent' ? b.to : 'Parent';
    const text = String(b.text || '').slice(0, 150);
    if (!text || (to !== 'Parent' && !KID_PASS[to])) return reply({ status: 'error', message: 'رسالة غير صالحة' });
    messages().appendRow([new Date(), b.user, to, "'" + text]);
    const from = b.user === 'Parent' ? 'بابا وماما' : b.user;
    tokens().getDataRange().getValues().slice(1).filter(r => r[1] === to).forEach(r => push(r[0], '💌 رسالة من ' + from, text));
  } else if (b.action === 'messages') {
    const data = messages().getDataRange().getValues().slice(1)
      .filter(r => b.user === 'Parent' || r[1] === b.user || r[2] === b.user)
      .slice(-20).reverse().map(r => ({ from: r[1], to: r[2], text: r[3] }));
    return reply({ status: 'success', data });
  }
  return reply({ status: 'success' });
}

function accessToken() {
  const cache = CacheService.getScriptCache();
  if (cache.get('fcm')) return cache.get('fcm');
  const sa = JSON.parse(props().getProperty('SERVICE_ACCOUNT'));
  const now = Math.floor(Date.now() / 1000);
  const enc = o => Utilities.base64EncodeWebSafe(JSON.stringify(o)).replace(/=+$/, '');
  const input = enc({ alg: 'RS256', typ: 'JWT' }) + '.' + enc({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 });
  const sig = Utilities.base64EncodeWebSafe(Utilities.computeRsaSha256Signature(input, sa.private_key)).replace(/=+$/, '');
  const res = UrlFetchApp.fetch('https://oauth2.googleapis.com/token', { method: 'post',
    payload: { grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: input + '.' + sig } });
  const token = JSON.parse(res.getContentText()).access_token;
  cache.put('fcm', token, 3000);
  return token;
}

function push(token, title, body) {
  const res = UrlFetchApp.fetch('https://fcm.googleapis.com/v1/projects/' + PROJECT_ID + '/messages:send', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + accessToken() },
    payload: JSON.stringify({ message: { token, data: { title, body }, webpush: { headers: { Urgency: 'high', TTL: '1800' } } } })
  });
  if (res.getResponseCode() !== 200) console.log(res.getContentText());
}

function timings(city) {
  const day = Utilities.formatDate(new Date(), 'Africa/Cairo', 'dd-MM-yyyy');
  const cache = CacheService.getScriptCache(), key = city + day;
  if (cache.get(key)) return JSON.parse(cache.get(key));
  const res = UrlFetchApp.fetch('https://api.aladhan.com/v1/timingsByCity/' + day + '?city=' + city + '&country=Egypt&method=5');
  const t = JSON.parse(res.getContentText()).data.timings;
  cache.put(key, JSON.stringify(t), 21600);
  return t;
}

// بتشتغل كل 5 دقايق
function sendPrayerReminders() {
  const hm = Utilities.formatDate(new Date(), 'Africa/Cairo', 'HH:mm').split(':');
  const now = hm[0] * 60 + Number(hm[1]);
  const kids = tokens().getDataRange().getValues().slice(1).filter(r => KID_PASS[r[1]]);
  const cache = CacheService.getScriptCache();
  ['Cairo', 'Alexandria'].forEach(city => {
    const list = kids.filter(r => r[2] === city);
    if (!list.length) return;
    const t = timings(city);
    Object.keys(AR).forEach(p => {
      const [h, m] = t[p].split(':').map(Number);
      const late = now - (h * 60 + m), key = 'sent' + city + p;
      if (late < 0 || late >= 10 || cache.get(key)) return;
      cache.put(key, '1', 1800);
      list.forEach(r => push(r[0], '🕌 حان وقت صلاة ' + AR[p], 'يلا يا بطل نتوضى ونصلي'));
    });
  });
}

// شغلها مرة واحدة بإيدك
function setup() {
  tokens(); messages(); accessToken();
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'sendPrayerReminders').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('sendPrayerReminders').timeBased().everyMinutes(5).create();
}
