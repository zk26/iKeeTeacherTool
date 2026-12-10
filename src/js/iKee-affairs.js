/* 班级事务：通知截图（可直接粘贴）+ 文件管理（文件夹 / 拖入文件） */

var _curFolder = '';
var _shotUrls = {};
var _renameTarget = null;

function readBytes(file, cb) {
  var r = new FileReader();
  r.onerror = function() { showToast('文件读取失败'); };
  r.onload = function(e) { cb(new Uint8Array(e.target.result)); };
  r.readAsArrayBuffer(file);
}

function fmtSize(n) {
  n = n || 0;
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
  return (n / 1024 / 1024).toFixed(1) + ' MB';
}

function fileIcon(name) {
  var ext = (name.split('.').pop() || '').toLowerCase();
  if (['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp'].indexOf(ext) >= 0) return '🖼️';
  if (['xls', 'xlsx', 'csv'].indexOf(ext) >= 0) return '📊';
  if (['doc', 'docx'].indexOf(ext) >= 0) return '📄';
  if (['ppt', 'pptx'].indexOf(ext) >= 0) return '📽️';
  if (['pdf'].indexOf(ext) >= 0) return '📕';
  if (['zip', 'rar', '7z'].indexOf(ext) >= 0) return '🗜️';
  if (['mp3', 'wav', 'mp4', 'avi', 'mov'].indexOf(ext) >= 0) return '🎬';
  return '📎';
}

/* ---------------- 拖放 ---------------- */

function panelDragOver(e) { e.preventDefault(); e.currentTarget.classList.add('drag-over'); }
function panelDragLeave(e) { e.currentTarget.classList.remove('drag-over'); }

function onShotDrop(e) {
  e.preventDefault();
  e.currentTarget.classList.remove('drag-over');
  takeShotFiles(e.dataTransfer.files);
}

function onFileDrop(e) {
  e.preventDefault();
  e.currentTarget.classList.remove('drag-over');
  takeFiles(e.dataTransfer.files);
}

function onShotPick(ev) { takeShotFiles(ev.target.files); ev.target.value = ''; }
function onFilePick(ev) { takeFiles(ev.target.files); ev.target.value = ''; }

function takeShotFiles(files) {
  var n = 0;
  Array.prototype.forEach.call(files || [], function(f) {
    if (!/^image\//.test(f.type)) return;
    n++;
    readBytes(f, function(bytes) { addShotBytes(bytes, f.type, f.name); });
  });
  if (!n && files && files.length) showToast('通知截图只能放图片，文件请拖到「文件管理」');
}

function takeFiles(files) {
  var n = 0;
  Array.prototype.forEach.call(files || [], function(f) {
    n++;
    readBytes(f, function(bytes) { addFileItem(f.name, bytes, f.type); });
  });
  if (n) showToast('正在导入 ' + n + ' 个文件…');
}

/* ---------------- 通知截图 ---------------- */

async function addShotBytes(bytes, mime, name) {
  var blobId = newBlobId();
  await blobPut(blobId, bytes);
  curShots().push({
    id: uid(),
    title: (name || '通知截图').replace(/\.[^.]+$/, ''),
    date: getDateStr(0),
    blobId: blobId,
    mime: mime || 'image/png',
    todoId: ''
  });
  saveData();
  renderShots();
  showToast('截图已贴上');
}

function renderShots() {
  var el = document.getElementById('shotList');
  if (!el) return;
  var list = curShots();
  if (!list.length) {
    el.innerHTML = '<div class="empty"><div class="empty-emoji">🖼️</div><p>还没有截图<br>在别处截图后，回到这里按 <b>Ctrl+V</b> 即可直接贴上，也可以把图片拖进来</p></div>';
    return;
  }
  var todos = curTodos();
  var h = '<div class="shot-grid">';
  list.slice().reverse().forEach(function(s) {
    var opts = '<option value="">— 关联待办 —</option>' + todos.map(function(t) {
      return '<option value="' + t.id + '"' + (s.todoId === t.id ? ' selected' : '') + '>' + esc(t.title) + '</option>';
    }).join('');
    h += '<div class="shot-card">'
      + '<div class="shot-img-wrap" onclick="viewShot(\'' + s.id + '\')"><img id="shotimg_' + s.id + '" alt=""></div>'
      + '<div class="shot-meta">'
      + '<input class="shot-title" value="' + esc(s.title) + '" onblur="renameShot(\'' + s.id + '\',this.value)" placeholder="标题">'
      + '<select class="shot-link" onchange="linkShot(\'' + s.id + '\',this.value)">' + opts + '</select>'
      + '<div class="shot-date">' + esc(s.date) + '</div>'
      + '</div>'
      + '<button class="shot-del" title="删除" onclick="deleteShot(\'' + s.id + '\')">✕</button>'
      + '</div>';
  });
  el.innerHTML = h + '</div>';
  list.forEach(function(s) { ensureShotUrl(s); });
}

async function ensureShotUrl(s) {
  var img = document.getElementById('shotimg_' + s.id);
  if (!img) return;
  if (_shotUrls[s.id]) { img.src = _shotUrls[s.id]; return; }
  var bytes = await blobGet(s.blobId);
  if (!bytes) { img.alt = '图片丢失'; return; }
  _shotUrls[s.id] = bytesToUrl(bytes, s.mime);
  var again = document.getElementById('shotimg_' + s.id);
  if (again) again.src = _shotUrls[s.id];
}

async function viewShot(id) {
  var s = curShots().find(function(x) { return x.id === id; });
  if (!s) return;
  var url = _shotUrls[s.id];
  if (!url) {
    var bytes = await blobGet(s.blobId);
    if (!bytes) { showToast('图片内容丢失'); return; }
    url = _shotUrls[s.id] = bytesToUrl(bytes, s.mime);
  }
  openModal('<h3>🖼️ ' + esc(s.title) + '</h3><div class="shot-view"><img src="' + url + '" alt=""></div><div class="modal-actions"><button class="btn" onclick="closeModal()">关闭</button></div>');
}

function renameShot(id, t) {
  var s = curShots().find(function(x) { return x.id === id; });
  if (!s) return;
  s.title = (t || '').trim() || '通知截图';
  saveData();
}

function linkShot(id, todoId) {
  var s = curShots().find(function(x) { return x.id === id; });
  if (!s) return;
  s.todoId = todoId || '';
  saveData();
  showToast(todoId ? '已关联待办' : '已取消关联');
}

async function deleteShot(id) {
  if (!await uiConfirm('删除这张截图？', { title: '🗑 删除截图', danger: true, okText: '删除' })) return;
  var s = curShots().find(function(x) { return x.id === id; });
  if (!s) return;
  await blobDelete(s.blobId);
  if (_shotUrls[id]) { URL.revokeObjectURL(_shotUrls[id]); delete _shotUrls[id]; }
  curClass().shots = curShots().filter(function(x) { return x.id !== id; });
  saveData();
  renderShots();
  showToast('已删除');
}

document.addEventListener('paste', function(e) {
  var page = document.getElementById('page-todos');
  if (!page || !page.classList.contains('active')) return;
  var items = e.clipboardData && e.clipboardData.items;
  if (!items) return;
  var handled = false;
  for (var i = 0; i < items.length; i++) {
    if (items[i].type.indexOf('image') === 0) {
      var f = items[i].getAsFile();
      if (f) { handled = true; readBytes(f, function(bytes) { addShotBytes(bytes, f.type, f.name); }); }
    }
  }
  if (handled) e.preventDefault();
});

/* ---------------- 文件管理 ---------------- */

function openFolder(id) { _curFolder = id || ''; renderFiles(); }

function renderFiles() {
  var bc = document.getElementById('fileBreadcrumb');
  var fl = document.getElementById('fileList');
  if (!bc || !fl) return;
  var chain = [], pid = _curFolder, guard = 0;
  while (pid && guard++ < 50) {
    var f = curFolders().find(function(x) { return x.id === pid; });
    if (!f) break;
    chain.unshift(f);
    pid = f.parentId;
  }
  var h = '<span class="crumb" onclick="openFolder(\'\')">📁 根目录</span>';
  chain.forEach(function(x) {
    h += '<span class="crumb-sep">/</span><span class="crumb" onclick="openFolder(\'' + x.id + '\')">' + esc(x.name) + '</span>';
  });
  bc.innerHTML = h;

  var rows = '';
  curFolders().filter(function(x) { return (x.parentId || '') === _curFolder; }).forEach(function(x) {
    rows += '<div class="file-row" ondblclick="openFolder(\'' + x.id + '\')">'
      + '<span class="file-ico">📁</span><span class="file-name">' + esc(x.name) + '</span>'
      + '<span class="file-size"></span><span class="file-date"></span>'
      + '<span class="file-op"><button class="btn btn-sm" onclick="event.stopPropagation();askRenameFolder(\'' + x.id + '\')">重命名</button>'
      + '<button class="btn btn-sm btn-danger" onclick="event.stopPropagation();deleteFolder(\'' + x.id + '\')">删除</button></span></div>';
  });
  curFiles().filter(function(x) { return (x.folderId || '') === _curFolder; }).forEach(function(x) {
    rows += '<div class="file-row">'
      + '<span class="file-ico">' + fileIcon(x.name) + '</span>'
      + '<span class="file-name" title="' + esc(x.name) + '">' + esc(x.name) + '</span>'
      + '<span class="file-size">' + fmtSize(x.size) + '</span>'
      + '<span class="file-date">' + esc(x.date) + '</span>'
      + '<span class="file-op"><button class="btn btn-sm" onclick="openFileItem(\'' + x.id + '\')">打开</button>'
      + '<button class="btn btn-sm" onclick="askRenameFile(\'' + x.id + '\')">重命名</button>'
      + '<button class="btn btn-sm btn-danger" onclick="deleteFileItem(\'' + x.id + '\')">删除</button></span></div>';
  });
  fl.innerHTML = rows || '<div class="empty"><div class="empty-emoji">📂</div><p>这里还是空的<br>把文件直接拖进来，或者点右上角「+ 文件」</p></div>';
}

async function addFileItem(name, bytes, mime) {
  var blobId = newBlobId();
  await blobPut(blobId, bytes);
  curFiles().push({
    id: uid(), name: name, folderId: _curFolder, blobId: blobId,
    size: bytes.length, date: getDateStr(0), mime: mime || ''
  });
  saveData();
  renderFiles();
}

function newFolder() {
  openModal('<h3>📁 新建文件夹</h3><div class="form-group"><label>文件夹名称</label><input type="text" id="f_newfolder" placeholder="如：期中材料"></div><div class="modal-actions"><button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="doNewFolder()">创建</button></div>');
  setTimeout(function() { var i = document.getElementById('f_newfolder'); if (i) i.focus(); }, 50);
}

function doNewFolder() {
  var n = document.getElementById('f_newfolder').value.trim();
  if (!n) { showToast('请输入名称'); return; }
  curFolders().push({ id: uid(), name: n, parentId: _curFolder });
  saveData(); closeModal(); renderFiles(); showToast('文件夹已创建');
}

function askRenameFolder(id) {
  var f = curFolders().find(function(x) { return x.id === id; });
  if (!f) return;
  _renameTarget = { type: 'folder', id: id };
  openModal('<h3>✏ 重命名文件夹</h3><div class="form-group"><label>名称</label><input type="text" id="f_rename" value="' + esc(f.name) + '"></div><div class="modal-actions"><button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="doRename()">保存</button></div>');
}

function askRenameFile(id) {
  var f = curFiles().find(function(x) { return x.id === id; });
  if (!f) return;
  _renameTarget = { type: 'file', id: id };
  openModal('<h3>✏ 重命名文件</h3><div class="form-group"><label>名称</label><input type="text" id="f_rename" value="' + esc(f.name) + '"></div><div class="modal-actions"><button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="doRename()">保存</button></div>');
}

function doRename() {
  var n = document.getElementById('f_rename').value.trim();
  if (!n) { showToast('请输入名称'); return; }
  if (!_renameTarget) return;
  if (_renameTarget.type === 'folder') {
    var f = curFolders().find(function(x) { return x.id === _renameTarget.id; });
    if (f) f.name = n;
  } else {
    var x = curFiles().find(function(y) { return y.id === _renameTarget.id; });
    if (x) x.name = n;
  }
  saveData(); closeModal(); renderFiles();
}

async function deleteFolder(id) {
  if (!await uiConfirm('删除这个文件夹及其中的所有内容？', { title: '🗑 删除文件夹', danger: true, okText: '删除' })) return;
  var ids = [id], guard = 0;
  while (guard++ < 200) {
    var more = curFolders().filter(function(x) { return ids.indexOf(x.parentId) >= 0 && ids.indexOf(x.id) < 0; }).map(function(x) { return x.id; });
    if (!more.length) break;
    ids = ids.concat(more);
  }
  var doomed = curFiles().filter(function(x) { return ids.indexOf(x.folderId) >= 0; });
  for (var i = 0; i < doomed.length; i++) { await blobDelete(doomed[i].blobId); }
  curClass().files = curFiles().filter(function(x) { return ids.indexOf(x.folderId) < 0; });
  curClass().folders = curFolders().filter(function(x) { return ids.indexOf(x.id) < 0; });
  if (ids.indexOf(_curFolder) >= 0) _curFolder = '';
  saveData(); renderFiles(); showToast('已删除');
}

async function deleteFileItem(id) {
  if (!await uiConfirm('删除这个文件？', { title: '🗑 删除文件', danger: true, okText: '删除' })) return;
  var f = curFiles().find(function(x) { return x.id === id; });
  if (!f) return;
  await blobDelete(f.blobId);
  curClass().files = curFiles().filter(function(x) { return x.id !== id; });
  saveData(); renderFiles(); showToast('已删除');
}

async function openFileItem(id) {
  var f = curFiles().find(function(x) { return x.id === id; });
  if (!f) return;
  if (!hasBridge()) { showToast('需要在桌面应用中才能打开文件'); return; }
  await blobOpen(f.name, f.blobId);
}
