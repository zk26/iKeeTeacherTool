/* 关于页面 */

async function renderAbout() {
  var el = document.getElementById('aboutBody');
  if (!el) return;
  var info = { dataDir: '（当前不是桌面应用环境）', appVersion: '2.1.0', electronVersion: '-', nodeVersion: '-' };
  if (hasBridge()) {
    try { info = await ikee.info(); } catch (e) {}
  }
  var license = '';
  if (hasBridge()) {
    try { license = await ikee.license(); } catch (e) {}
  }
  el.innerHTML = '<div class="card about-hero"><img class="about-logo" src="../build/icon.ico" alt="">'
    + '<div class="about-title">iKeeTeacherTool</div>'
    + '<div class="about-ver about-ver-click" id="aboutVerBtn" onclick="checkAboutUpdates()" title="点击检查更新">版本 ' + esc(info.appVersion) + ' 🔄</div>'
    + '<div class="about-dev">开发者：大茂小可 · ikee002.top</div></div>'
    + '<div class="card"><div class="card-title"><span class="ct-left"><span class="ct-emoji">🔄</span>软件更新</span></div><p class="update-status" id="aboutUpdateStatus" role="status"></p></div>'
    + '<div class="card"><div class="card-title"><span class="ct-left"><span class="ct-emoji">🔐</span>数据安全</span></div>'
    + '<ul class="about-list">'
    + '<li>全部数据使用 AES-GCM 256 位加密，密钥由你的密码经 PBKDF2（60 万次迭代）派生</li>'
    + '<li>加密数据库保存在本机文件系统中，不存放在浏览器缓存里，也不会上传任何服务器</li>'
    + '<li>数据目录：<code>' + esc(info.dataDir) + '</code></li>'
    + '<li>截图与附件同样加密后存放在数据目录的 files 子目录中</li>'
    + '</ul></div>'
    + '<div class="card"><div class="card-title"><span class="ct-left"><span class="ct-emoji">⚙️</span>运行环境 · 开源协议</span></div>'
    + '<ul class="about-list"><li>Electron ' + esc(info.electronVersion) + ' · Node.js ' + esc(info.nodeVersion) + '</li><li>采用 GNU GPL-2.0 开源协议，可自由使用、修改和再分发</li></ul>'
    + (license ? '<button class="btn btn-outline btn-sm" onclick="showLicense()">查看协议全文</button>' : '')
    + '</div>'
    + '<div class="card about-sponsor-card"><div class="card-title"><span class="ct-left"><span class="ct-emoji">💛</span>赞赏支持</span></div><img class="about-sponsor" src="sponsor.jpg" alt="赞赏码"></div>';
  window._licenseText = license;
  renderUpdateState(aboutUpdateState);
}

let aboutUpdateState;
const updateDialog = document.getElementById('updateDialog');

function renderUpdateState(state) {
  aboutUpdateState = state;
  const status = document.getElementById('aboutUpdateStatus');
  const verBtn = document.getElementById('aboutVerBtn');
  if (status) status.textContent = state?.status || '正在读取更新状态…';
  if (verBtn) {
    verBtn.style.opacity = state?.busy ? '0.5' : '1';
    verBtn.title = state?.busy ? '正在检查更新…' : '点击检查更新';
  }
  if (!state?.offer || updateDialog.open) return;
  document.getElementById('updateTitle').textContent = '发现新版本 ' + state.offer.version;
  document.getElementById('updateSource').textContent = '更新来源 · ' + state.offer.source;
  document.getElementById('updateNotes').textContent = state.offer.notes || '此版本未附更新说明。';
  updateDialog.returnValue = 'cancel';
  updateDialog.showModal();
}

async function checkAboutUpdates() {
  if (aboutUpdateState?.busy) return;
  if (aboutUpdateState?.unavailable) { showToast('当前环境不支持自动更新'); return; }
  if (aboutUpdateState?.status) {
    const status = document.getElementById('aboutUpdateStatus');
    if (status) status.textContent = '正在检查更新…';
  }
  try {
    const state = await ikee.checkUpdates();
    if (state) renderUpdateState(state);
  } catch {
    showToast('检查更新失败，请稍后重试');
  }
}

if (hasBridge() && ikee.updateState) {
  ikee.onUpdateState(renderUpdateState);
  ikee.updateState().then(state => {
    if (!aboutUpdateState && state) renderUpdateState(state);
  }).catch(() => {});
  updateDialog.addEventListener('close', () => {
    ikee.chooseUpdate(updateDialog.returnValue).catch(() => showToast('未能提交更新选择'));
  });
} else {
  aboutUpdateState = { status: '自动更新适用于 Windows 安装版', unavailable: true };
}

function showLicense() {
  openModal('<h3>📜 GNU General Public License v2.0</h3><pre class="license-pre">' + esc(window._licenseText || '') + '</pre><div class="modal-actions"><button class="btn" onclick="closeModal()">关闭</button></div>');
}
