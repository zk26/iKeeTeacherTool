/* 设置面板：开机启动 · 密码修改 · 系统通知总开关 · 关闭主界面 · AI 配置 */

var APP_SETTINGS = { notify: true, aiEnabled: false, closeAction: 'ask' };

function loadAppSettings() {
  var n = metaGet('setting_notify');
  var a = metaGet('setting_aiEnabled');
  if (n !== undefined && n !== null) APP_SETTINGS.notify = !!n;
  if (a !== undefined && a !== null) APP_SETTINGS.aiEnabled = !!a;
  if (hasBridge() && ikee.settingsGet) {
    ikee.settingsGet().then(function(s) {
      if (s && s.closeAction) { APP_SETTINGS.closeAction = s.closeAction; syncSettingsUI(); }
    }).catch(function() {});
  }
}

function saveAppSettings() {
  metaSet('setting_notify', APP_SETTINGS.notify);
  metaSet('setting_aiEnabled', APP_SETTINGS.aiEnabled);
}

function settingsNotifyEnabled() { return APP_SETTINGS.notify; }
function settingsAiEnabled() { return APP_SETTINGS.aiEnabled; }

function openSettingsPage() {
  var h = '<h3>⚙️ 设置</h3>'
    + '<div class="setting-section-title">通用</div>'
    + '<div class="setting-row"><div class="set-info"><div class="set-title">开机启动</div><div class="set-desc">登录 Windows 后自动运行 iKeeTeacherTool</div></div>'
    + '<div class="set-ctrl"><label class="toggle-switch"><input type="checkbox" id="setLoginStart" onchange="onSettingLoginToggle(this.checked)"><span class="tk-slider"></span></label></div></div>'
    + '<div class="setting-row"><div class="set-info"><div class="set-title">修改密码</div><div class="set-desc">用于加密/解密所有本地数据</div></div>'
    + '<div class="set-ctrl"><button class="btn btn-outline" onclick="openChangePwdModal()">修改</button></div></div>'
    + '<div class="setting-section-title">通知</div>'
    + '<div class="setting-row"><div class="set-info"><div class="set-title">系统通知</div><div class="set-desc">总开关：关闭后课表上课提醒、作业提醒、班级事务提醒将全部停止</div></div>'
    + '<div class="set-ctrl"><label class="toggle-switch"><input type="checkbox" id="setNotify" onchange="onSettingNotifyToggle(this.checked)"><span class="tk-slider"></span></label></div></div>'
    + '<div class="setting-section-title">窗口</div>'
    + '<div class="setting-row"><div class="set-info"><div class="set-title">点击关闭按钮时</div><div class="set-desc">主界面右上角 × 的行为</div></div>'
    + '<div class="set-ctrl"><div class="close-action-group">'
    + '<button id="caAsk" onclick="onSettingCloseAction(\'ask\')">总是询问</button>'
    + '<button id="caMin" onclick="onSettingCloseAction(\'minimize\')">最小化</button>'
    + '<button id="caExit" onclick="onSettingCloseAction(\'exit\')">退出程序</button>'
    + '</div></div></div>'
    + '<div class="setting-section-title">AI</div>'
    + '<div class="setting-row"><div class="set-info"><div class="set-title">本地模型</div><div class="set-desc">开启后可在「超级小助手」中离线对话；若电脑不满足运行条件，开关将不可用</div></div>'
    + '<div class="set-ctrl"><label class="toggle-switch"><input type="checkbox" id="setAiEnabled" onchange="onSettingAiToggle(this.checked)"><span class="tk-slider"></span></label></div></div>'
    + '<div id="setAiState" style="font-size:12px;color:var(--text3);margin-top:4px;"></div>'
    + '<div class="modal-actions"><button class="btn btn-primary" onclick="closeModal()">完成</button></div>';
  openModal(h);
  syncSettingsUI();
  refreshAiSettingState();
}

function syncSettingsUI() {
  var login = document.getElementById('setLoginStart');
  var notify = document.getElementById('setNotify');
  var ai = document.getElementById('setAiEnabled');
  if (notify) notify.checked = APP_SETTINGS.notify;
  if (ai) ai.checked = APP_SETTINGS.aiEnabled;
  if (login) {
    login.disabled = !hasBridge() || !ikee.settingsGet;
    if (hasBridge() && ikee.settingsGet) {
      ikee.settingsGet().then(function(s) {
        if (s && typeof s.openAtLogin === 'boolean') login.checked = s.openAtLogin;
        login.disabled = !s || !s.canSetLoginItem;
      }).catch(function() { login.disabled = true; });
    }
  }
  var map = { ask: 'caAsk', minimize: 'caMin', exit: 'caExit' };
  Object.keys(map).forEach(function(k) {
    var el = document.getElementById(map[k]);
    if (el) el.classList.toggle('active', APP_SETTINGS.closeAction === k);
  });
}

function onSettingLoginToggle(on) {
  if (!hasBridge() || !ikee.settingsSet) return;
  ikee.settingsSet({ openAtLogin: on }).then(function(s) {
    if (s && s.error) showToast('设置开机启动失败：' + s.error);
    else showToast(on ? '已开启开机启动' : '已关闭开机启动');
  }).catch(function() { showToast('设置失败'); });
}

function onSettingNotifyToggle(on) {
  APP_SETTINGS.notify = on;
  saveAppSettings();
  showToast(on ? '系统通知已开启' : '系统通知已关闭，所有提醒将停止');
}

function onSettingAiToggle(on) {
  APP_SETTINGS.aiEnabled = on;
  saveAppSettings();
  refreshAiSettingState();
  if (typeof initAssistantPage === 'function' && document.getElementById('page-assistant') && document.getElementById('page-assistant').classList.contains('active')) initAssistantPage();
  showToast(on ? '本地模型已开启' : '本地模型已关闭');
}

function onSettingCloseAction(action) {
  APP_SETTINGS.closeAction = action;
  if (hasBridge() && ikee.settingsSet) ikee.settingsSet({ closeAction: action }).catch(function() {});
  syncSettingsUI();
}

/* 「点击关闭按钮时 = 总是询问」的主题化弹窗，替代系统原生对话框 */
if (typeof hasBridge === 'function' && hasBridge() && ikee.onCloseAsk) {
  ikee.onCloseAsk(function() { showCloseAskModal(); });
}

function showCloseAskModal() {
  if (document.getElementById('closeAskRemember')) return; // 已在弹窗中，避免重复
  var h = '<h3>🌙 关闭主界面</h3>'
    + '<p style="font-size:14px;line-height:1.8;margin:6px 0 4px;">要退出 <b>iKeeTeacherTool</b>，还是最小化到后台继续运行？</p>'
    + '<div class="close-ask-actions">'
    + '<button class="btn btn-outline close-ask-btn" onclick="chooseCloseAction(\'minimize\')">💬 最小化到后台</button>'
    + '<button class="btn btn-primary close-ask-btn" onclick="chooseCloseAction(\'exit\')">⏻ 退出程序</button>'
    + '</div>'
    + '<label class="close-ask-remember"><input type="checkbox" id="closeAskRemember">记住我的选择（可在设置中修改）</label>';
  openModal(h);
}

function chooseCloseAction(choice) {
  var cb = document.getElementById('closeAskRemember');
  var remember = !!(cb && cb.checked);
  closeModal();
  if (hasBridge() && ikee.closeChoose) ikee.closeChoose(choice, remember);
}

function refreshAiSettingState() {
  var el = document.getElementById('setAiState');
  if (!el) return;
  if (!hasBridge() || !ikee.aiStatus) { el.textContent = '当前运行环境不支持本地 AI。'; return; }
  el.textContent = '正在检测本机 AI 能力…';
  ikee.aiStatus({ aiEnabled: APP_SETTINGS.aiEnabled }).then(function(st) {
    el.textContent = st && st.available
      ? '✅ 本机满足运行条件，可在「超级小助手」中对话。'
      : '⚠️ ' + ((st && st.reason) || '本机暂不支持本地模型运行。');
  }).catch(function() { el.textContent = '⚠️ 无法检测本机 AI 能力。'; });
}
