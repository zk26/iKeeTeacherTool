/* 本地存储层：加密数据库与设置文件保存在安装目录下的 data 目录中，
   不再使用浏览器 localStorage。首次启动时自动把旧数据迁移过来。 */

var _META = {};
var LEGACY_KEYS = ['ctw_v2', 'ctw_pwd_hash', 'ctw_salt', 'ctw_sidebar_config', 'ctw_app_title'];

function hasBridge() { return typeof window.ikee !== 'undefined'; }

function metaGet(k, d) {
  return Object.prototype.hasOwnProperty.call(_META, k) ? _META[k] : d;
}

function metaSet(k, v) {
  _META[k] = v;
  if (hasBridge()) {
    ikee.metaWriteSync(_META);
  } else {
    try { localStorage.setItem('ikee_meta', JSON.stringify(_META)); } catch (e) {}
  }
}

function storeDbWrite(enc) {
  if (hasBridge()) {
    ikee.dbWrite(enc);
  } else {
    try { localStorage.setItem('ctw_v2', enc); } catch (e) {}
  }
}

async function storeDbRead() {
  if (hasBridge()) return await ikee.dbRead();
  return localStorage.getItem('ctw_v2');
}

async function migrateLegacy() {
  var present = LEGACY_KEYS.some(function(k) { return localStorage.getItem(k) !== null; });
  if (!present) return;
  try {
    var raw = localStorage.getItem('ctw_v2');
    if (raw) {
      var current = await storeDbRead();
      if (!current) {
        await ikee.dbWrite(raw);
        var back = await ikee.dbRead();
        if (back === raw) localStorage.removeItem('ctw_v2');
      }
    }
    var ph = localStorage.getItem('ctw_pwd_hash');
    var ps = localStorage.getItem('ctw_salt');
    if (ph && !metaGet('pwdHash')) {
      metaSet('pwdHash', ph);
      metaSet('pwdSalt', ps);
      localStorage.removeItem('ctw_pwd_hash');
      localStorage.removeItem('ctw_salt');
    }
    var sc = localStorage.getItem('ctw_sidebar_config');
    if (sc && !metaGet('sidebar')) {
      try { metaSet('sidebar', JSON.parse(sc)); localStorage.removeItem('ctw_sidebar_config'); } catch (e) {}
    }
    var at = localStorage.getItem('ctw_app_title');
    if (at && !metaGet('appTitle')) {
      metaSet('appTitle', at);
      localStorage.removeItem('ctw_app_title');
    }
  } catch (e) {
    console.error('旧数据迁移失败', e);
  }
}

async function storeInit() {
  if (hasBridge()) {
    _META = (await ikee.metaRead()) || {};
  } else {
    try { _META = JSON.parse(localStorage.getItem('ikee_meta') || '{}') || {}; } catch (e) { _META = {}; }
  }
  await migrateLegacy();
}

/* ---- 附件仓库：文件内容加密后落盘，元数据存放在加密数据库里 ---- */

async function blobPut(fileId, bytes) {
  var enc = await encryptBytes(bytes, _cryptoKey);
  if (hasBridge()) {
    await ikee.fileWrite(fileId, enc);
  }
  return fileId;
}

async function blobGet(fileId) {
  if (!hasBridge()) return null;
  var enc = await ikee.fileRead(fileId);
  if (!enc) return null;
  try {
    return await decryptBytes(enc, _cryptoKey);
  } catch (e) {
    return null;
  }
}

async function blobDelete(fileId) {
  if (hasBridge()) await ikee.fileDelete(fileId);
}

async function blobOpen(fileName, fileId) {
  var bytes = await blobGet(fileId);
  if (!bytes) { showToast('文件内容丢失或解密失败'); return; }
  await ikee.fileOpen(fileName, bytes);
}

function newBlobId() { return 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

function bytesToUrl(bytes, mime) {
  var b = new Blob([bytes], { type: mime || 'application/octet-stream' });
  return URL.createObjectURL(b);
}
