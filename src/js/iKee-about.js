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
    + '<div class="about-row2">'
    + '<div class="card"><div class="card-title"><span class="ct-left"><span class="ct-emoji">🔐</span>数据安全</span></div>'
    + '<ul class="about-list">'
    + '<li>数据 AES-256 加密存储，仅保存在本机</li>'
    + '<li>不上传任何服务器，卸载不会删除数据</li>'
    + '</ul></div>'
    + '<div class="card"><div class="card-title"><span class="ct-left"><span class="ct-emoji">⚙️</span>运行环境 · 开源协议</span></div>'
    + '<ul class="about-list"><li>Electron ' + esc(info.electronVersion) + ' · Node.js ' + esc(info.nodeVersion) + '</li><li>采用 GNU GPL-2.0 开源协议，可自由使用、修改和再分发</li></ul>'
    + (license ? '<button class="btn btn-outline btn-sm" onclick="showLicense()">查看协议全文</button>' : '')
    + '</div>'
    + '</div>'
    + '<div class="card about-sponsor-card"><div class="card-title"><span class="ct-left"><span class="ct-emoji">💛</span>赞赏支持</span></div><img class="about-sponsor" src="sponsor.jpg" alt="赞赏码"></div>';
  window._licenseText = license;
  renderUpdateState(aboutUpdateState);
}

let aboutUpdateState;
const updateDialog = document.getElementById('updateDialog');
let aboutUserCheck = false; // 本次检查是否由用户点击触发（只有触发的才用吐司提示结果）

function renderUpdateState(state) {
  aboutUpdateState = state;
  const verBtn = document.getElementById('aboutVerBtn');
  if (verBtn) {
    verBtn.style.opacity = state?.busy ? '0.5' : '1';
    verBtn.title = state?.busy ? '正在处理更新…' : '点击检查更新';
  }
  // 进度模式：下载/安装期间弹窗保持打开并实时刷新状态文字（仅实质性阶段才自动弹窗）
  if (state?.busy) {
    const st = state.status || '';
    const meaningful = st.indexOf('下载') >= 0 || st.indexOf('安装') >= 0 || st.indexOf('保存') >= 0;
    if (updateDialog.open) {
      document.getElementById('updateNotes').textContent = st || '准备中…';
      const srcEl = document.getElementById('updateSource');
      if (srcEl && st.indexOf('正在从') === 0) srcEl.textContent = '站内直接更新 · 下载完成后自动安装';
    } else if (meaningful && hasBridge() && ikee.updateState) {
      document.getElementById('updateTitle').textContent = '正在更新';
      document.getElementById('updateSource').textContent = '站内直接更新 · 下载完成后自动安装';
      document.getElementById('updateNotes').textContent = st;
      Array.prototype.forEach.call(updateDialog.querySelectorAll('.modal-actions button'), b => { b.style.display = 'none'; });
      updateDialog.returnValue = 'cancel';
      updateDialog.showModal();
    }
    return;
  }
  // 从进度模式恢复：关闭弹窗并把最终状态用吐司提示
  if (updateDialog.open) {
    Array.prototype.forEach.call(updateDialog.querySelectorAll('.modal-actions button'), b => { b.style.display = ''; });
    updateDialog.returnValue = 'cancel';
    updateDialog.close();
    if (state?.status) showToast(state.status);
    return;
  }
  if (!state?.offer) return;
  document.getElementById('updateTitle').textContent = '发现新版本 ' + state.offer.version;
  document.getElementById('updateSource').textContent = '更新来源 · ' + state.offer.source;
  document.getElementById('updateNotes').textContent = state.offer.notes || '此版本未附更新说明。';
  Array.prototype.forEach.call(updateDialog.querySelectorAll('.modal-actions button'), b => { b.style.display = ''; });
  updateDialog.returnValue = 'cancel';
  updateDialog.showModal();
}

/* 主进程安装前要求保存数据：保存后应答，5 秒内未应答更新会中止 */
if (hasBridge() && ikee.onUpdateFlush && ikee.updateFlushed) {
  ikee.onUpdateFlush(() => {
    let ok = false;
    try { if (typeof saveData === 'function') { saveData(); ok = true; } } catch (e) {}
    ikee.updateFlushed(ok);
  });
}

async function checkAboutUpdates() {
  if (aboutUpdateState?.busy) return;
  if (aboutUpdateState?.unavailable) { showToast('当前环境不支持自动更新'); return; }
  aboutUserCheck = true;
  showToast('正在检查更新…');
  try {
    const state = await ikee.checkUpdates();
    if (state) renderUpdateState(state);
  } catch {
    aboutUserCheck = false;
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
