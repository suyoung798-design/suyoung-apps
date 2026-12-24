/**
 * 프롬프트 송신기 앱 (강사용, 따로 쓰는 버전)
 * - 자료는 내 구글 드라이브에 저장됩니다.
 *   · 프롬프트 목록: '프롬프트송수신_자료.json' 파일
 *   · 대표 사진: '프롬프트송수신_사진' 폴더
 * - 강사 키(TEACHER_KEY)를 아는 사람만 송신기를 쓸 수 있습니다.
 *   아래 TEACHER_KEY 값을 나만 아는 숫자/단어로 바꿔주세요.
 */

// ▼▼▼ 여기만 바꾸세요: 강사 키 (송신기를 열 때 입력) ▼▼▼
var TEACHER_KEY = '여기에-강사키를-정하세요';
// ▲▲▲ 예: 'suyoung2026' 처럼 나만 아는 것으로 ▲▲▲

var DATA_FILE_NAME = '프롬프트송수신_자료.json';
var IMAGE_FOLDER_NAME = '프롬프트송수신_사진';
var CATEGORIES = ['이미지', '영상', '사진 보정', '카드뉴스', '바이브코딩', '업무 자동화'];

function doGet(e) {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('프롬프트 송신기')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .addMetaTag('og:title', '프롬프트 송신기')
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

function saveData_(data) {
  var props = PropertiesService.getScriptProperties();
  var fileId = props.getProperty('DATA_FILE_ID');
  var file = DriveApp.getFileById(fileId);
  file.setContent(JSON.stringify(data));
}

/** 동시 접속 충돌 방지용 잠금 안에서 실행 */
function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}

function checkTeacher_(key) {
  if (!key || String(key) !== String(TEACHER_KEY)) {
    throw new Error('강사 키가 맞지 않아요.');
  }
}

function imageFolder_() {
  var props = PropertiesService.getScriptProperties();
  var folderId = props.getProperty('IMAGE_FOLDER_ID');
  if (folderId) {
    try { return DriveApp.getFolderById(folderId); } catch (err) { /* 아래에서 새로 만듦 */ }
  }
  var found = DriveApp.getFoldersByName(IMAGE_FOLDER_NAME);
  var folder = found.hasNext() ? found.next() : DriveApp.createFolder(IMAGE_FOLDER_NAME);
  props.setProperty('IMAGE_FOLDER_ID', folder.getId());
  return folder;
}

/* ---------------- 강사(송신기) 기능 ---------------- */

function getTeacherState(key) {
  checkTeacher_(key);
  var data = loadData_();
  return {
    categories: CATEGORIES,
    prompts: data.prompts,
    session: {
      active: !!data.session.password,
      password: data.session.password,
      sentence: data.session.sentence,
      sentIds: data.session.sentIds
    }
  };
}

/** 프롬프트 저장/수정. imageDataUrl 이 있으면 드라이브에 사진 저장. */
function savePrompt(key, prompt) {
  checkTeacher_(key);
  return withLock_(function () {
    var data = loadData_();
    var imageUrl = prompt.imageUrl || null;

    if (prompt.imageDataUrl) {
      var m = String(prompt.imageDataUrl).match(/^data:([^;]+);base64,(.+)$/);
      if (m) {
        var ext = m[1].indexOf('png') >= 0 ? 'png' : 'jpg';
        var blob = Utilities.newBlob(Utilities.base64Decode(m[2]), m[1],
          '대표사진_' + new Date().getTime() + '.' + ext);
        var file = imageFolder_().createFile(blob);
        file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
        imageUrl = 'https://drive.google.com/thumbnail?id=' + file.getId() + '&sz=w600';
      }
    }

    var saved;
    if (prompt.id) {
      for (var i = 0; i < data.prompts.length; i++) {
        if (data.prompts[i].id === prompt.id) {
          data.prompts[i].title = prompt.title;
          data.prompts[i].body = prompt.body;
          data.prompts[i].keywords = prompt.keywords || '';
          data.prompts[i].category = prompt.category;
          data.prompts[i].imageUrl = imageUrl;
          saved = data.prompts[i];
          break;
        }
      }
    }
    if (!saved) {
      saved = {
        id: new Date().getTime(),
        title: prompt.title,
        body: prompt.body,
        keywords: prompt.keywords || '',
        category: prompt.category,
        imageUrl: imageUrl
      };
      data.prompts.unshift(saved);
    }
    saveData_(data);
    return saved;
  });
}

function deletePrompt(key, id) {
  checkTeacher_(key);
  return withLock_(function () {
    var data = loadData_();
    data.prompts = data.prompts.filter(function (p) { return p.id !== id; });
    data.session.sentIds = data.session.sentIds.filter(function (x) { return x !== id; });
    saveData_(data);
    return true;
  });
}

/** 강의 암호 정하기(숫자/단어). 새 암호면 이전에 보낸 것은 비워짐. */
function setPassword(key, password) {
  checkTeacher_(key);
  var pw = String(password || '').trim();
  if (!pw) throw new Error('강의 암호를 입력해 주세요.');
  return withLock_(function () {
    var data = loadData_();
    data.session = { password: pw, sentence: null, sentIds: [] };
    saveData_(data);
    clearFailLock_();
    return { active: true, password: pw };
  });
}

function sendSentence(key, sentence) {
  checkTeacher_(key);
  return withLock_(function () {
    var data = loadData_();
    if (!data.session.password) throw new Error('먼저 강의 암호를 정해 주세요.');
    data.session.sentence = String(sentence || '').trim() || null;
    saveData_(data);
    return true;
  });
}

function sendPrompt(key, id) {
  checkTeacher_(key);
  return withLock_(function () {
    var data = loadData_();
    if (!data.session.password) throw new Error('먼저 강의 암호를 정해 주세요.');
    if (data.session.sentIds.indexOf(id) < 0) data.session.sentIds.push(id);
    saveData_(data);
    return true;
  });
}

function unsendPrompt(key, id) {
  checkTeacher_(key);
  return withLock_(function () {
    var data = loadData_();
    data.session.sentIds = data.session.sentIds.filter(function (x) { return x !== id; });
    saveData_(data);
    return true;
  });
}

/** 수업 종료 초기화: 암호·문장·보낸 프롬프트를 모두 비움 */
function resetClass(key) {
  checkTeacher_(key);
  return withLock_(function () {
    var data = loadData_();
    data.session = { password: null, sentence: null, sentIds: [] };
    saveData_(data);
    clearFailLock_();
    return true;
  });
}

function clearFailLock_() {
  var cache = CacheService.getScriptCache();
  cache.remove('failCount');
  cache.remove('lockedUntil');
}
