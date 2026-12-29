/* 设置面板：开机启动 · 密码修改 · 系统通知总开关 · 关闭主界面 · AI 配置 */

var APP_SETTINGS = { notify: true, notifyTypes: { timetable: true, homework: true, todo: true, project: true }, aiEnabled: false, closeAction: 'ask' };

function loadAppSettings() {
  var n = metaGet('setting_notify');
  var a = metaGet('setting_aiEnabled');
  var nt = metaGet('setting_notify_types');
  if (n !== undefined && n !== null) APP_SETTINGS.notify = !!n;
  if (a !== undefined && a !== null) APP_SETTINGS.aiEnabled = !!a;
  if (nt && typeof nt === 'object') APP_SETTINGS.notifyTypes = Object.assign(APP_SETTINGS.notifyTypes, nt);
  if (typeof refreshUserAvatar === 'function') refreshUserAvatar();
  if (hasBridge() && ikee.settingsGet) {
    ikee.settingsGet().then(function(s) {
      if (s) {
        if (s.closeAction) { APP_SETTINGS.closeAction = s.closeAction; }
        if (typeof s.aiEnabled === 'boolean') { APP_SETTINGS.aiEnabled = s.aiEnabled; }
        syncSettingsUI();
        if (typeof refreshAiSettingState === 'function') refreshAiSettingState();
      }
    }).catch(function() {});
  }
}

function saveAppSettings() {
  metaSet('setting_notify', APP_SETTINGS.notify);
  metaSet('setting_aiEnabled', APP_SETTINGS.aiEnabled);
  metaSet('setting_notify_types', APP_SETTINGS.notifyTypes);
  if (hasBridge() && ikee.settingsSet) {
    ikee.settingsSet({ aiEnabled: APP_SETTINGS.aiEnabled }).catch(function() {});
  }
}

function settingsNotifyEnabled() { return APP_SETTINGS.notify; }
function settingsAiEnabled() { return APP_SETTINGS.aiEnabled; }

function openSettingsPage() { switchPage('settings'); }

function renderSettings() {
  var wrap = document.getElementById('settingsWrap');
  if (!wrap) return;
  var cur = document.documentElement.getAttribute('data-theme') || 'light';
  var themeCards = THEMES.map(function(t) {
    return '<div class="theme-card' + (t.id === cur ? ' active' : '') + '" onclick="setTheme(\'' + t.id + '\')">'
      + '<div class="th-name">' + t.name + '<span class="th-check">✓</span></div>'
      + '<div class="th-desc">' + t.desc + '</div>'
      + '<div class="theme-swatch">' + t.swatch.map(function(c) { return '<span style="background:' + c + '"></span>'; }).join('') + '</div>'
      + '</div>';
  }).join('');
  var h = '<div class="card" style="margin-bottom:16px;">'
    + '<div class="setting-section-title">通用</div>'
    + '<div class="setting-row"><div class="set-info"><div class="set-title">开机启动</div><div class="set-desc">登录 Windows 后自动运行 iKeeTeacherTool</div></div>'
    + '<div class="set-ctrl"><label class="toggle-switch"><input type="checkbox" id="setLoginStart" onchange="onSettingLoginToggle(this.checked)"><span class="tk-slider"></span></label></div></div>'
    + '</div>'
    + '<div class="card" style="margin-bottom:16px;">'
    + '<div class="setting-section-title">外观 · 主题</div>'
    + '<div class="theme-grid">' + themeCards + '</div>'
    + '</div>'
    + '<div class="card" style="margin-bottom:16px;">'
    + '<div class="setting-section-title">通知</div>'
    + '<div class="setting-row"><div class="set-info"><div class="set-title">系统通知</div><div class="set-desc">总开关：关闭后所有系统提醒将全部停止</div></div>'
    + '<div class="set-ctrl"><label class="toggle-switch"><input type="checkbox" id="setNotify" onchange="onSettingNotifyToggle(this.checked)"><span class="tk-slider"></span></label></div></div>'
    + NOTIFY_TYPE_DEFS.map(function(d) {
      return '<div class="setting-row notify-sub-row"><div class="set-info"><div class="set-title">' + d.label + '</div><div class="set-desc">' + d.desc + '</div></div>'
        + '<div class="set-ctrl"><label class="toggle-switch"><input type="checkbox" id="setNotifyType_' + d.key + '" onchange="onSettingNotifyType(\'' + d.key + '\', this.checked)"><span class="tk-slider"></span></label></div></div>';
    }).join('')
    + '</div>'
    + '<div class="card" style="margin-bottom:16px;">'
    + '<div class="setting-section-title">窗口</div>'
    + '<div class="setting-row"><div class="set-info"><div class="set-title">点击关闭按钮时</div><div class="set-desc">主界面右上角 × 的行为</div></div>'
    + '<div class="set-ctrl"><div class="close-action-group">'
    + '<button id="caAsk" onclick="onSettingCloseAction(\'ask\')">总是询问</button>'
    + '<button id="caMin" onclick="onSettingCloseAction(\'minimize\')">最小化到托盘</button>'
    + '<button id="caExit" onclick="onSettingCloseAction(\'exit\')">退出程序</button>'
    + '</div></div></div>'
    + '</div>'
    + '<div class="card">'
    + '<div class="setting-section-title">AI</div>'
    + '<div class="setting-row"><div class="set-info"><div class="set-title">本地模型</div><div class="set-desc">开启后可在「超级小助手」中离线对话；若电脑不满足运行条件，开关将不可用</div></div>'
    + '<div class="set-ctrl"><label class="toggle-switch"><input type="checkbox" id="setAiEnabled" onchange="onSettingAiToggle(this.checked)"><span class="tk-slider"></span></label></div></div>'
    + '<div id="setAiState" style="font-size:12px;color:var(--text3);margin-top:4px;"></div>'
    + '</div>';
  wrap.innerHTML = h;
  syncSettingsUI();
  refreshAiSettingState();
}

/* ===== 用户账号面板（头像入口） ===== */
function getUserProfile() {
  return {
    name: (metaGet('user_name') || '大茂小可'),
    avatar: metaGet('user_avatar') || ''
  };
}

function refreshUserAvatar() {
  var p = getUserProfile();
  var img = document.getElementById('userAvatarImg');
  var ch = document.getElementById('userAvatarChar');
  var nm = document.getElementById('userBarName');
  if (nm) nm.textContent = p.name;
  if (img && ch) {
    if (p.avatar) { img.src = p.avatar; img.style.display = 'block'; ch.style.display = 'none'; }
    else { img.style.display = 'none'; ch.style.display = ''; ch.textContent = (p.name || '大').charAt(0); }
  }
}

function openUserPanel() {
  var p = getUserProfile();
  var avatarHtml = p.avatar
    ? '<img src="' + p.avatar + '" alt="">'
    : (p.name || '大').charAt(0);
  var h = '<h3>👤 我的账号</h3>'
    + '<div class="up-row">'
    + '<div class="up-avatar-edit" id="upAvatarEdit" onclick="pickUserAvatar()" title="点击更换头像">' + avatarHtml + '</div>'
    + '<div style="flex:1;">'
    + '<div class="form-group" style="margin-bottom:8px;"><label>昵称</label><input type="text" id="upName" value="' + esc(p.name) + '" placeholder="你的昵称"></div>'
    + '<div style="font-size:12px;color:var(--text3);">账号：ikee002.top · 本地 AES 加密存储</div>'
    + '</div>'
    + '</div>'
    + '<div class="setting-section-title">账号安全</div>'
    + '<div class="setting-row"><div class="set-info"><div class="set-title">设置密码</div><div class="set-desc">用于加密/解密所有本地数据</div></div>'
    + '<div class="set-ctrl"><button class="btn btn-outline" onclick="openChangePwdModal()">修改密码</button></div></div>'
    + '<div class="setting-section-title">绑定小程序</div>'
    + '<div class="setting-row"><div class="set-info"><div class="set-title">微信小程序</div><div class="set-desc">绑定后消息、考勤与班级数据可与小程序同步</div></div>'
    + '<div class="set-ctrl"><span class="tag tag-pending">未绑定</span></div></div>'
    + '<div class="qr-placeholder"><div class="qr-emoji">🔗</div><div>小程序二维码<br>小程序和配套软件正在开发中....</div></div>'
    + '<div class="modal-actions"><button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="saveUserProfile()">保存</button></div>';
  openModal(h);
}

function saveUserProfile() {
  var inp = document.getElementById('upName');
  var name = (inp && inp.value || '').trim();
  metaSet('user_name', name || '大茂小可');
  refreshUserAvatar();
  closeModal();
  showToast('账号信息已保存');
}

function pickUserAvatar() {
  var f = document.createElement('input');
  f.type = 'file';
  f.accept = 'image/*';
  f.onchange = function() {
    var file = f.files && f.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function() {
      var img = new Image();
      img.onload = function() {
        var size = 128;
        var cv = document.createElement('canvas');
        cv.width = size; cv.height = size;
        var ctx = cv.getContext('2d');
        var s = Math.min(img.width, img.height);
        ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
        var data = cv.toDataURL('image/jpeg', 0.85);
        metaSet('user_avatar', data);
        refreshUserAvatar();
        var ed = document.getElementById('upAvatarEdit');
        if (ed) ed.innerHTML = '<img src="' + data + '" alt="">';
        showToast('头像已更新');
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };
  f.click();
}

var NOTIFY_TYPE_DEFS = [
  { key: 'timetable', label: '上课提醒', desc: '按课表时间：上课前 5 分钟与准点开课各提醒一次（含周末）' },
  { key: 'homework', label: '作业截止提醒', desc: '作业截止当天按设置的提醒时间通知' },
  { key: 'todo', label: '班级事务提醒', desc: '待办到期或到达指定提醒时间时通知' },
  { key: 'project', label: '项目提醒', desc: '项目管理器：任务当天截止、项目截止前 3 天与当天通知' }
];

function syncSettingsUI() {
  var login = document.getElementById('setLoginStart');
  var notify = document.getElementById('setNotify');
  var ai = document.getElementById('setAiEnabled');
  if (notify) notify.checked = APP_SETTINGS.notify;
  NOTIFY_TYPE_DEFS.forEach(function(d) {
    var el = document.getElementById('setNotifyType_' + d.key);
    if (el) el.checked = APP_SETTINGS.notifyTypes[d.key] !== false;
  });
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
  syncSettingsUI();
  showToast(on ? '系统通知已开启' : '系统通知已关闭，所有提醒将停止');
}

function onSettingNotifyType(key, on) {
  APP_SETTINGS.notifyTypes[key] = on;
  saveAppSettings();
}

function onSettingAiToggle(on) {
  var sw = document.getElementById('setAiEnabled');
  if (!on) {
    APP_SETTINGS.aiEnabled = false;
    saveAppSettings();
    refreshAiSettingState();
    showToast('本地模型已关闭');
    return;
  }
  // 开启前先跑启动自检，全部通过才真正打开开关
  if (!hasBridge() || !ikee.aiVerify) {
    if (sw) sw.checked = false;
    showToast('当前环境不支持本地 AI');
    return;
  }
  APP_SETTINGS.aiEnabled = false;
  saveAppSettings();
  if (sw) sw.checked = false;
  showAiStartupModal();
}

/* AI 启动检查清单弹窗：逐项启动并打勾，全部 ✅ 才允许使用；失败项可单独重试 */
function showAiStartupModal() {
  var items = [
    { key: 'module', label: '本地推理组件（node-llama-cpp）' },
    { key: 'model', label: '模型文件（Qwen3-1.7B GGUF）' },
    { key: 'load', label: '模型加载与自检（首次需数秒）' }
  ];
  var h = '<h3>🤖 正在启动本地 AI</h3>'
    + '<p style="font-size:13px;color:var(--text2);line-height:1.7;margin-bottom:12px;">正在逐项检查并启动所需组件，<b>全部完成后开关才会打开</b>：</p>'
    + '<div class="ai-check-list">'
    + items.map(function(it) {
      return '<div class="ai-check-item" id="aic_' + it.key + '"><span class="ai-check-icon" id="aici_' + it.key + '">⏳</span><div class="ai-check-body"><div class="ai-check-label">' + it.label + '</div><div class="ai-check-reason" id="aicr_' + it.key + '">检查中…</div></div><button class="ai-check-retry" id="aicb_' + it.key + '" style="display:none;" onclick="retryAiCheckStep(\'' + it.key + '\')">↻ 重试</button></div>';
    }).join('')
    + '</div>'
    + '<div class="modal-actions"><button class="btn" onclick="closeModal()">关闭</button></div>';
  openModal(h);
  applyAiVerifyResult();
}

function applyAiVerifyResult() {
  var stepOk = {};
  ikee.aiVerify().then(function(res) {
    (res && res.steps || []).forEach(function(s) {
      stepOk[s.key] = s.ok;
      var icon = document.getElementById('aici_' + s.key);
      var reason = document.getElementById('aicr_' + s.key);
      var item = document.getElementById('aic_' + s.key);
      var retry = document.getElementById('aicb_' + s.key);
      if (icon) icon.textContent = s.ok ? '✅' : '❌';
      if (item) { item.classList.remove('ok', 'fail'); item.classList.add(s.ok ? 'ok' : 'fail'); }
      if (retry) retry.style.display = s.ok ? 'none' : '';
      if (reason) reason.textContent = s.ok ? '完成' : (s.reason || '未通过');
    });
    finishAiVerify(!!(res && res.allOk), stepOk);
  }).catch(function() {
    showToast('检查失败，请重试');
  });
}

function finishAiVerify(allOk, stepOk) {
  syncSettingsUI();
  refreshAiSettingState();
  if (allOk) {
    APP_SETTINGS.aiEnabled = true;
    saveAppSettings();
    syncSettingsUI();
    refreshAiSettingState();
    showToast('✅ 本地 AI 已就绪，可以使用超级小助手了');
  } else {
    showToast('❌ 本机暂不满足运行条件，可对失败项单独重试');
  }
}

/* 单项重试：只重新检查该步骤，成功后若全部通过则打开开关 */
function retryAiCheckStep(key) {
  var icon = document.getElementById('aici_' + key);
  var reason = document.getElementById('aicr_' + key);
  var item = document.getElementById('aic_' + key);
  var retry = document.getElementById('aicb_' + key);
  if (icon) icon.textContent = '⏳';
  if (reason) reason.textContent = '检查中…';
  if (item) item.classList.remove('ok', 'fail');
  if (retry) retry.style.display = 'none';
  ikee.aiVerifyStep(key).then(function(res) {
    var ok = !!(res && res.ok);
    if (icon) icon.textContent = ok ? '✅' : '❌';
    if (item) item.classList.add(ok ? 'ok' : 'fail');
    if (retry) retry.style.display = ok ? 'none' : '';
    if (reason) reason.textContent = ok ? '完成' : (res && res.reason || '未通过');
    if (!ok) return;
    // 该项通过后，检查清单里其余项是否也已全部 ✅
    var pending = ['module', 'model', 'load'].filter(function(k) {
      if (k === key) return false;
      var ic = document.getElementById('aici_' + k);
      return !ic || ic.textContent !== '✅';
    });
    if (!pending.length) { finishAiVerify(true); return; }
    // 其余未通过的项若是被该项依赖所致，连带自动重查一次
    if (key === 'module' || key === 'model') {
      if (pending.indexOf('load') >= 0) retryAiCheckStep('load');
    }
  }).catch(function() {
    if (icon) icon.textContent = '❌';
    if (reason) reason.textContent = '检查失败';
    if (retry) retry.style.display = '';
  });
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
  // 仅当关闭询问弹窗正在显示时才跳过。
  // 注意：closeModal() 只隐藏遮罩、不清空 DOM，#closeAskRemember 会残留，
  // 不能只判断元素是否存在，否则最小化到托盘再恢复后点 × 会被静默吞掉。
  var ov = document.getElementById('modalOverlay');
  if (ov && ov.classList.contains('show') && document.getElementById('closeAskRemember')) return;
  var h = '<h3>🌙 关闭主界面</h3>'
    + '<p style="font-size:14px;line-height:1.8;margin:6px 0 4px;">要退出 <b>iKeeTeacherTool</b>，还是最小化到系统托盘继续运行？</p>'
    + '<div class="close-ask-actions">'
    + '<button class="btn btn-outline close-ask-btn" onclick="chooseCloseAction(\'minimize\')">💬 最小化到托盘</button>'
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
