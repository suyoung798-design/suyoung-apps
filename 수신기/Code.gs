/**
 * 프롬프트 수신기 앱 (수강생용, 따로 쓰는 버전)
 * - 자료는 내 구글 드라이브에 저장됩니다.
 *   · 프롬프트 목록: '프롬프트송수신_자료.json' 파일
 *   · 대표 사진: '프롬프트송수신_사진' 폴더
 * - 강의 암호를 아는 수강생만, 허락 확인 후 받기를 눌러야 받을 수 있습니다.
 * - 송신기 앱과 같은 구글 계정으로 만들어야 같은 드라이브 자료를 봅니다.
 */

// 수신기에는 강사 키가 없습니다. 강의 암호를 아는 수강생만 받을 수 있습니다.

var DATA_FILE_NAME = '프롬프트송수신_자료.json';
var IMAGE_FOLDER_NAME = '프롬프트송수신_사진';

function doGet(e) {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('프롬프트 받기')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .addMetaTag('og:title', '프롬프트 수신기')
    .addMetaTag('og:image', 'https://drive.google.com/thumbnail?id=1QFnaWuKvMmmI9olLlfyNnVcFWR4TPkOx&sz=w1200')
    .setFaviconUrl('https://drive.google.com/thumbnail?id=1gC_0P3qK3vniZmaCokiIU-mEnhSu3qLw&sz=w512');
}

/* ---------------- 자료 읽기/쓰기 (드라이브 JSON) ---------------- */

function loadData_() {
  var props = PropertiesService.getScriptProperties();
  var fileId = props.getProperty('DATA_FILE_ID');
  var file = null;
  if (fileId) {
    try { file = DriveApp.getFileById(fileId); } catch (err) { file = null; }
  }
  if (!file) {
    var found = DriveApp.getFilesByName(DATA_FILE_NAME);
    if (found.hasNext()) file = found.next();
  }
  if (!file) {
    var empty = { prompts: [], session: { password: null, sentence: null, sentIds: [] } };
    file = DriveApp.createFile(DATA_FILE_NAME, JSON.stringify(empty), 'application/json');
    props.setProperty('DATA_FILE_ID', file.getId());
    return empty;
  }
  props.setProperty('DATA_FILE_ID', file.getId());
  try {
    var data = JSON.parse(file.getBlob().getDataAsString());
    if (!data.prompts) data.prompts = [];
    if (!data.session) data.session = { password: null, sentence: null, sentIds: [] };
    if (!data.session.sentIds) data.session.sentIds = [];
    return data;
  } catch (err) {
    return { prompts: [], session: { password: null, sentence: null, sentIds: [] } };
  }
}

/* ---------------- 수강생(수신기) 기능 ----------------
   순서: ① 암호 확인(허락) → ② 받기 → 그때만 내용이 건네짐 */

function failState_() {
  var cache = CacheService.getScriptCache();
  return {
    count: Number(cache.get('failCount') || 0),
    lockedUntil: Number(cache.get('lockedUntil') || 0)
  };
}
function clearFailLock_() {
  var cache = CacheService.getScriptCache();
  cache.remove('failCount');
  cache.remove('lockedUntil');
}

/** ① 암호가 맞는지(허락 여부)만 알려줌. 내용은 아직 안 보냄. */
function verifyPassword(password) {
  var now = new Date().getTime();
  var st = failState_();
  if (st.lockedUntil > now) {
    return { ok: false, message: '암호를 여러 번 틀려서 잠시 막혔어요. 조금 뒤에 다시 해보세요.' };
  }
  var data = loadData_();
  if (!data.session.password) {
    return { ok: false, message: '아직 수업이 시작되지 않았어요.' };
  }
  if (String(password || '').trim() === String(data.session.password)) {
    clearFailLock_();
    return { ok: true };
  }
  var cache = CacheService.getScriptCache();
  var count = st.count + 1;
  cache.put('failCount', String(count), 600);
  if (count >= 5) {
    var lockMs = Math.min(60000 * Math.pow(2, count - 5), 30 * 60000);
    cache.put('lockedUntil', String(now + lockMs), 1800);
    return { ok: false, message: '암호를 여러 번 틀려서 잠시 막혔어요. 조금 뒤에 다시 해보세요.' };
  }
  return { ok: false, message: '암호가 맞지 않아요.' };
}

/** ② 받기: 암호를 다시 확인한 뒤에만 문장과 프롬프트를 건넴 */
function receiveContent(password) {
  var check = verifyPassword(password);
  if (!check.ok) return { ok: false, message: check.message };
  var data = loadData_();
  var sent = data.prompts.filter(function (p) {
    return data.session.sentIds.indexOf(p.id) >= 0;
  });
  return { ok: true, sentence: data.session.sentence, prompts: sent };
}
