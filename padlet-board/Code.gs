// 모아보드 백엔드: Google Drive 자료 파일에 게시판·카드를 저장합니다.
// 관리자 PIN은 해시로만 저장하고, 화면으로 내려보내지 않습니다.
// 저장 동작은 전체 덮어쓰기가 아니라 작업(op) 단위로 받아 잠금 안에서 적용합니다.
var DATA_FILE = '게시판_자료.json';
var PHOTO_FOLDER = '게시판_사진';
var MAX_UPLOAD_BASE64 = 14 * 1024 * 1024; // 약 10MB 파일까지

function doGet() {
  return json_({ ok: true, message: '모아보드 저장 연결이 살아 있어요.', version: 2 });
}
function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var req = JSON.parse(e.postData.contents || '{}');
    var state = readState_();
    if (req.action === 'getState') {
      return json_({ ok: true, version: 2, state: publicState_(state) });
    }
    if (req.action === 'getBoard') {
      var b = findBoard_(state, req.boardId);
      if (!b || b.trashed) return json_({ ok: true, version: 2, notFound: true, folders: state.folders || [] });
      return json_({ ok: true, version: 2, board: publicBoard_(b), folders: state.folders || [] });
    }
    if (req.action === 'verifyPin') {
      var vb = findBoard_(state, req.boardId);
      if (!vb) return json_({ ok: false, error: 'not-found' });
      if (!vb.pinHash) return json_({ ok: false, error: 'no-pin' });
      if (!pinMatches_(vb, req.pin)) return json_({ ok: false, error: 'bad-pin' });
      return json_({ ok: true, token: tokenFor_(vb) });
    }
    if (req.action === 'setPin') {
      var sb = findBoard_(state, req.boardId);
      if (!sb) return json_({ ok: false, error: 'not-found' });
      // 이미 PIN이 있으면 관리자 토큰이 있어야 바꿀 수 있습니다.
      // PIN이 없는 기존 게시판은 처음 설정하는 기기가 정합니다(기존 게시판 잠금 방지).
      if (sb.pinHash && !tokenValid_(sb, req.token)) return json_({ ok: false, error: 'forbidden' });
      if (req.pin) {
        sb.pinSalt = Utilities.getUuid();
        sb.pinHash = hashPin_(sb.pinSalt, String(req.pin));
      } else {
        delete sb.pinHash; delete sb.pinSalt;
      }
      writeState_(state);
      return json_({ ok: true, token: sb.pinHash ? tokenFor_(sb) : '', board: publicBoard_(sb) });
    }
    if (req.action === 'uploadPhoto' || req.action === 'uploadFile') {
      if (String(req.dataUrl || '').length > MAX_UPLOAD_BASE64) {
        return json_({ ok: false, error: 'too-large' });
      }
      if (req.boardId) {
        var ub = findBoard_(state, req.boardId);
        if (ub && !canWriteBoard_(ub, req) && !isAdmin_(ub, req)) {
          return json_({ ok: false, error: 'closed' });
        }
      }
      return json_({ ok: true, url: savePhoto_(req.dataUrl, req.fileName) });
    }
    if (req.action === 'ops') {
      var results = [];
      var affected = {};
      var ops = req.ops || [];
      for (var i = 0; i < ops.length; i++) {
        var r = applyOp_(state, ops[i], req);
        results.push(r);
        if (r.boardId) affected[r.boardId] = true;
      }
      writeState_(state);
      var boards = [];
      for (var id in affected) {
        var ab = findBoard_(state, id);
        if (ab) boards.push(publicBoard_(ab));
      }
      return json_({ ok: true, version: 2, results: results, boards: boards, folders: state.folders || [] });
    }
    // 옛 화면의 전체 상태 저장: PIN이 설정된 게시판이 있으면 받아주지 않습니다
    // (비밀값이 지워지거나 남의 자료가 덮어써지는 것을 막기 위해서입니다).
    if (req.state && req.state.boards) {
      var hasSecret = (state.boards || []).some(function (x) { return !!x.pinHash; });
      if (hasSecret) return json_({ ok: false, error: 'update-required' });
      writeState_(req.state);
      return json_({ ok: true, state: publicState_(readState_()) });
    }
    return json_({ ok: false, error: 'unknown action' });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function applyOp_(state, op, req) {
  var type = op.type, boardId = op.boardId;
  try {
    if (type === 'setFolders') {
      state.folders = (op.folders || []).slice(0, 100);
      return { ok: true, type: type };
    }
    if (type === 'createBoard') {
      var nb = op.board || {};
      if (!nb.id) return { ok: false, type: type, error: 'no-id' };
      if (findBoard_(state, nb.id)) return { ok: true, type: type, boardId: nb.id, duplicate: true };
      nb = JSON.parse(JSON.stringify(nb));
      if (nb.pin) {
        nb.pinSalt = Utilities.getUuid();
        nb.pinHash = hashPin_(nb.pinSalt, String(nb.pin));
        delete nb.pin;
      }
      nb.posts = nb.posts || []; nb.sections = nb.sections || [];
      nb.posts.forEach(function (p) { if (!p.authorId) p.authorId = req.clientId || ''; });
      state.boards.unshift(nb);
      return { ok: true, type: type, boardId: nb.id };
    }
    var b = findBoard_(state, boardId);
    if (!b) return { ok: false, type: type, boardId: boardId, error: 'not-found' };
    var admin = isAdmin_(b, req);
    if (type === 'updateBoard') {
      var patch = op.patch || {};
      var adminFields = ['title', 'desc', 'bg', 'format', 'folder', 'permission', 'closed', 'isTemplate', 'trashed', 'ownerName'];
      var needsAdmin = adminFields.some(function (f) { return f in patch; });
      if (needsAdmin && !admin) return deny_(type, boardId);
      adminFields.forEach(function (f) { if (f in patch) b[f] = patch[f]; });
      b.updatedAt = Date.now();
      return ok_(type, boardId);
    }
    if (type === 'setSections') {
      if (!admin) return deny_(type, boardId);
      b.sections = op.sections || [];
      b.updatedAt = Date.now();
      return ok_(type, boardId);
    }
    if (type === 'purgeBoard') {
      if (!admin) return deny_(type, boardId);
      state.boards = state.boards.filter(function (x) { return x.id !== boardId; });
      return ok_(type, boardId);
    }
    if (type === 'addPost') {
      if (!canWriteBoard_(b, req) && !admin) return { ok: false, type: type, boardId: boardId, error: 'closed' };
      var p = JSON.parse(JSON.stringify(op.post || {}));
      if (!p.id) return { ok: false, type: type, boardId: boardId, error: 'no-id' };
      if ((b.posts || []).some(function (x) { return x.id === p.id; })) return ok_(type, boardId);
      p.authorId = req.clientId || p.authorId || '';
      p.comments = p.comments || []; p.likes = p.likes || 0;
      b.posts = b.posts || []; b.posts.push(p);
      b.updatedAt = Date.now();
      return ok_(type, boardId);
    }
    var post = (b.posts || []).filter(function (x) { return x.id === op.postId; })[0];
    if (type === 'like') {
      if (!post) return { ok: false, type: type, boardId: boardId, error: 'not-found' };
      post.likes = Math.max(0, (post.likes || 0) + (op.delta > 0 ? 1 : -1));
      return ok_(type, boardId);
    }
    if (type === 'addComment') {
      if (!post) return { ok: false, type: type, boardId: boardId, error: 'not-found' };
      if (!canWriteBoard_(b, req) && !admin) return { ok: false, type: type, boardId: boardId, error: 'closed' };
      post.comments = post.comments || [];
      var c = op.comment || {};
      var dup = post.comments.some(function (x) { return x.at === c.at && x.text === c.text && x.authorId === (req.clientId || ''); });
      if (!dup) { c.authorId = req.clientId || ''; post.comments.push(c); }
      b.updatedAt = Date.now();
      return ok_(type, boardId);
    }
    if (type === 'updatePost' || type === 'deletePost') {
      if (!post) return ok_(type, boardId); // 이미 없으면 지운 것으로 본다
      var mine = post.authorId && req.clientId && post.authorId === req.clientId;
      var legacy = !post.authorId && !b.pinHash;
      if (!admin && !mine && !legacy) return deny_(type, boardId);
      if (!admin && !canWriteBoard_(b, req)) return { ok: false, type: type, boardId: boardId, error: 'closed' };
      if (type === 'deletePost') {
        b.posts = b.posts.filter(function (x) { return x.id !== op.postId; });
      } else {
        var pp = op.patch || {};
        ['title', 'body', 'name', 'img', 'file', 'fileName', 'link', 'linkTitle', 'linkDesc', 'linkImg', 'color', 'pinned', 'ord', 'sectionId'].forEach(function (f) {
          if (f in pp) post[f] = pp[f];
        });
      }
      b.updatedAt = Date.now();
      return ok_(type, boardId);
    }
    return { ok: false, type: type, boardId: boardId, error: 'unknown-op' };
  } catch (err) {
    return { ok: false, type: type, boardId: boardId, error: String(err) };
  }
}
function ok_(type, boardId) { return { ok: true, type: type, boardId: boardId }; }
function deny_(type, boardId) { return { ok: false, type: type, boardId: boardId, error: 'forbidden' }; }
function findBoard_(state, id) {
  return (state.boards || []).filter(function (x) { return x.id === id; })[0] || null;
}
function canWriteBoard_(b, req) {
  return b.permission !== 'reader' && !b.closed;
}
// 관리자 판정: PIN이 있으면 토큰이 맞아야 합니다.
// PIN이 없는 기존 게시판은 주인 기기 표시(adminClaim)를 보낸 경우만 관리자로 봅니다.
function isAdmin_(b, req) {
  var token = req.tokens && req.tokens[b.id];
  if (b.pinHash) return tokenValid_(b, token);
  return !!(req.adminClaims && req.adminClaims[b.id]);
}
function secret_() {
  var props = PropertiesService.getScriptProperties();
  var s = props.getProperty('moaboard-secret');
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); props.setProperty('moaboard-secret', s); }
  return s;
}
function sha256_(text) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8);
  return bytes.map(function (x) { return ('0' + (x & 0xff).toString(16)).slice(-2); }).join('');
}
function hashPin_(salt, pin) { return sha256_(salt + '|' + pin); }
function pinMatches_(b, pin) { return !!pin && hashPin_(b.pinSalt || '', String(pin)) === b.pinHash; }
function tokenFor_(b) { return sha256_(secret_() + '|' + b.id + '|' + b.pinHash); }
function tokenValid_(b, token) { return !!token && !!b.pinHash && token === tokenFor_(b); }
function publicBoard_(b) {
  var copy = JSON.parse(JSON.stringify(b));
  copy.hasPin = !!copy.pinHash;
  delete copy.pinHash; delete copy.pinSalt; delete copy.pin;
  return copy;
}
function publicState_(state) {
  return { boards: (state.boards || []).map(publicBoard_), folders: state.folders || [] };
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
    if (s && s.boards) { s.folders = s.folders || []; return s; }
  } catch (err) {}
  return { boards: [], folders: [] };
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
