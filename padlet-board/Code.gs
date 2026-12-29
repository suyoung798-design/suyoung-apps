// 우리 게시판 백엔드: Google Drive 자료 파일에 게시판·카드를 저장합니다.
var DATA_FILE = '게시판_자료.json';
var PHOTO_FOLDER = '게시판_사진';

function doGet() {
  return json_({ ok: true, message: '게시판 저장 연결이 살아 있어요.' });
}
function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var req = JSON.parse(e.postData.contents || '{}');
    if (req.action === 'uploadPhoto' || req.action === 'uploadFile') {
      return json_({ ok: true, url: savePhoto_(req.dataUrl, req.fileName) });
    }
    if (req.action === 'getState') {
      return json_({ ok: true, state: readState_() });
    }
    // 그 밖의 저장 동작은 화면이 보낸 전체 상태를 자료 파일에 씁니다.
    if (req.state && req.state.boards) {
      writeState_(req.state);
      return json_({ ok: true, state: readState_() });
    }
    return json_({ ok: false, error: 'unknown action' });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
function dataFile_() {
  var files = DriveApp.getFilesByName(DATA_FILE);
  if (files.hasNext()) return files.next();
  return DriveApp.createFile(DATA_FILE, JSON.stringify({ boards: [] }), MimeType.PLAIN_TEXT);
}
function readState_() {
  try {
    var s = JSON.parse(dataFile_().getBlob().getDataAsString());
    if (s && s.boards) return s;
  } catch (err) {}
  return { boards: [] };
}
function writeState_(state) {
  dataFile_().setContent(JSON.stringify(state));
}
function savePhoto_(dataUrl, fileName) {
  var m = String(dataUrl || '').match(/^data:([\w.+-]+\/[\w.+-]+);base64,(.+)$/);
  if (!m) return '';
  var folders = DriveApp.getFoldersByName(PHOTO_FOLDER);
  var folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(PHOTO_FOLDER);
  var name = fileName || ('board-' + Date.now() + '.jpg');
  var blob = Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], name);
  var file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  if (m[1].indexOf('image/') === 0) {
    return 'https://drive.google.com/thumbnail?id=' + file.getId() + '&sz=w1000';
  }
  return 'https://drive.google.com/file/d/' + file.getId() + '/view';
}
