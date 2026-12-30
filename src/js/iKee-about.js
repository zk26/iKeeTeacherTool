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
let updModalOpen = false; // 当前 modal 是否为更新相关弹窗
let updModalKind = null; // 当前更新弹窗类型：offer / progress / fail
let updSidebarBg = false; // 用户点了「后台运行/空闲时间更新」：侧边栏显示下载进度条
let updResultShown = false; // 更新结果弹窗（成功/未完成）只弹一次
let aboutUserCheck = false; // 本次检查是否由用户点击触发（只有触发的才用吐司提示结果）

/* 侧边栏版本号联动：有未安装的更新时显示红点；后台下载时显示进度条 */
function syncSidebarUpdateUI(state) {
  var dot = document.getElementById('verDot');
  if (dot) dot.style.display = (state && state.offer) ? 'block' : 'none';
  var prog = document.getElementById('verProgress');
  var fill = document.getElementById('verProgressFill');
  if (!prog || !fill) return;
  if (state && state.busy && updSidebarBg) {
    prog.style.display = 'block';
    var m = String(state.status || '').match(/(\d{1,3})%/);
    if (m) {
      fill.style.width = Math.min(100, parseInt(m[1], 10)) + '%';
      prog.classList.remove('indeterminate');
    } else {
      prog.classList.add('indeterminate');
    }
  } else {
    prog.style.display = 'none';
    if (!state || !state.busy) updSidebarBg = false;
  }
}

/* 侧边栏版本号：取自应用实际版本 */
function loadSidebarVersion() {
  var el = document.getElementById('sidebarVersionText');
  if (!el) return;
  if (hasBridge() && ikee.info) {
    ikee.info().then(function(info) {
      if (info && info.appVersion) el.textContent = 'v' + info.appVersion;
    }).catch(function() {});
  }
}
loadSidebarVersion();

/* 站内静默安装的结果反馈：新版本首次启动时由 update-done 拉取结果并弹出 */
function openUpdateResultModal(r) {
  if (updResultShown) return;
  // 若更新相关弹窗（offer/进度/失败）正在展示，等其关闭后再弹结果
  if (updModalOpen) { setTimeout(() => openUpdateResultModal(r), 3000); return; }
  updResultShown = true;
  if (r.ok) {
    openModal('<h3>✅ 更新成功</h3><p class="update-status">' + esc(r.status) + '</p>'
      + '<p style="font-size:12px;color:var(--text3);">数据已自动保留，无需重新配置。</p>'
      + '<div class="modal-actions"><button class="btn btn-primary" onclick="closeModal()">好的</button></div>');
  } else {
    openModal('<h3>⚠️ 自动更新未完成</h3><p class="update-status">' + esc(r.status) + '</p>'
      + '<p style="font-size:12px;color:var(--text3);">安装程序未能完成升级（常见原因为网络中断或安全软件拦截），当前版本仍可正常使用，可稍后重新检查更新。</p>'
      + '<div class="modal-actions"><button class="btn btn-primary" onclick="closeModal()">知道了</button></div>');
  }
}

function renderUpdateState(state) {
  aboutUpdateState = state;
  syncSidebarUpdateUI(state);
  const verBtn = document.getElementById('aboutVerBtn');
  if (verBtn) {
    verBtn.style.opacity = state?.busy ? '0.5' : '1';
    verBtn.title = state?.busy ? '正在处理更新…' : '点击检查更新';
  }
  // 进度模式：下载/安装期间弹窗保持打开并实时刷新状态文字（仅实质性阶段才自动弹窗）
  if (state?.busy) {
    const st = state.status || '';
    const meaningful = st.indexOf('下载') >= 0 || st.indexOf('安装') >= 0 || st.indexOf('保存') >= 0;
    if (updModalOpen) {
      if (updModalKind === 'offer') { updModalOpen = false; updModalKind = null; closeModal(); if (meaningful) openUpdateProgressModal(st); }
      else {
        const el = document.getElementById('updLive');
        if (el) el.textContent = st || '准备中…';
      }
    } else if (meaningful && hasBridge() && ikee.updateState) {
      openUpdateProgressModal(st);
    }
    return;
  }
  const st = state?.status || '';
  // 失败必须弹出明确的结果弹窗（带重试），不能只弹一闪而过的吐司
  if (st.indexOf('更新未完成') === 0) {
    if (updModalOpen) { updModalOpen = false; updModalKind = null; closeModal(); }
    openUpdateFailModal(st);
    return;
  }
  if (updModalOpen) {
    // offer 弹窗已在展示且推送仍带 offer（用户点「检查更新」时的推送+返回值双触发）：
    // 保持弹窗不关，避免把刚弹出的更新弹窗变成吐司
    if (updModalKind === 'offer' && state?.offer) return;
    updModalOpen = false;
    updModalKind = null;
    closeModal();
    if (st) showToast(st);
    return;
  }
  if (!state?.offer) return;
  // 锁屏（数据未解锁）时不要弹更新框，解锁后进入关于页会再次渲染
  const lockEl = document.getElementById('lockScreen');
  if (lockEl && lockEl.style.display !== 'none' && lockEl.offsetParent !== null) return;
  openUpdateOfferModal(state.offer);
}

function openUpdateOfferModal(offer) {
  const h = '<h3>🚀 发现新版本 ' + esc(offer.version) + '</h3>'
    + '<p class="update-status">更新来源 · ' + esc(offer.source) + '</p>'
    + '<pre class="update-notes" tabindex="0">' + esc(offer.notes || '此版本未附更新说明。') + '</pre>'
    + '<div class="modal-actions">'
    + '<button class="btn" onclick="chooseUpdateModal(\'cancel\')">取消</button>'
    + '<button class="btn btn-outline" onclick="chooseUpdateModal(\'idle\')">空闲时间更新</button>'
    + '<button class="btn btn-primary" onclick="chooseUpdateModal(\'now\')">立即更新</button>'
    + '</div>';
  openModal(h);
  updModalOpen = true;
  updModalKind = 'offer';
}

function openUpdateProgressModal(st) {
  openModal('<h3>⏳ 正在更新</h3>'
    + '<p style="font-size:12px;color:var(--text3);margin-bottom:10px;">站内直接更新 · 下载完成后自动安装并重启，请保持网络畅通</p>'
    + '<pre class="update-notes" id="updLive">' + esc(st || '准备中…') + '</pre>'
    + '<div class="modal-actions"><button class="btn" onclick="cancelUpdateModal()">取消下载</button>'
    + '<button class="btn" onclick="closeUpdateProgress()">后台运行</button></div>');
  updModalOpen = true;
  updModalKind = 'progress';
}

function cancelUpdateModal() {
  updModalOpen = false;
  updModalKind = null;
  updSidebarBg = false;
  closeModal();
  if (hasBridge() && ikee.cancelUpdate) ikee.cancelUpdate().catch(() => {});
}

function openUpdateFailModal(st) {
  openModal('<h3>⚠️ 更新未完成</h3>'
    + '<pre class="update-notes">' + esc(st) + '</pre>'
    + '<p style="font-size:12px;color:var(--text3);margin-bottom:8px;">多为网络波动或受限导致下载中断，可重试（会自动尝试其他下载源），多次失败建议稍后重试。</p>'
    + '<div class="modal-actions"><button class="btn" onclick="closeModal()">关闭</button>'
    + '<button class="btn btn-primary" onclick="retryUpdateModal()">↻ 重试下载</button></div>');
  updModalOpen = true;
  updModalKind = 'fail';
}

function chooseUpdateModal(choice) {
  updModalOpen = false;
  updModalKind = null;
  closeModal();
  if (choice === 'idle') updSidebarBg = true; // 空闲时间更新：后台进行，侧边栏显示进度
  if (hasBridge() && ikee.chooseUpdate) ikee.chooseUpdate(choice).catch(() => showToast('未能提交更新选择'));
  if (choice === 'cancel') showToast('已取消本次更新');
}

function retryUpdateModal() { chooseUpdateModal('now'); }
function closeUpdateProgress() { updModalOpen = false; updModalKind = null; updSidebarBg = true; closeModal(); syncSidebarUpdateUI(aboutUpdateState); }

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
  // 站内更新为静默安装：新版本首次启动时弹窗告知用户安装成功与否
  if (ikee.updateDone) {
    ikee.updateDone().then(r => {
      if (r && r.done) openUpdateResultModal(r);
    }).catch(() => {});
  }
} else {
  aboutUpdateState = { status: '自动更新适用于 Windows 安装版', unavailable: true };
}

function showLicense() {
  openModal('<h3>📜 GNU General Public License v2.0</h3><pre class="license-pre">' + esc(window._licenseText || '') + '</pre><div class="modal-actions"><button class="btn" onclick="closeModal()">关闭</button></div>');
}
