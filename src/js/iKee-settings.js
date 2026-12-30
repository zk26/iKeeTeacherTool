/* 设置面板：开机启动 · 密码修改 · 系统通知总开关 · 关闭主界面 · AI 配置 */

var APP_SETTINGS = { notify: true, popup: true, notifyTypes: { timetable: true, homework: true, todo: true, project: true }, aiEnabled: false, closeAction: 'ask' };

function loadAppSettings() {
  var n = metaGet('setting_notify');
  var p = metaGet('setting_popup');
  var a = metaGet('setting_aiEnabled');
  var nt = metaGet('setting_notify_types');
  if (n !== undefined && n !== null) APP_SETTINGS.notify = !!n;
  if (p !== undefined && p !== null) APP_SETTINGS.popup = !!p;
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
  metaSet('setting_popup', APP_SETTINGS.popup);
  metaSet('setting_aiEnabled', APP_SETTINGS.aiEnabled);
  metaSet('setting_notify_types', APP_SETTINGS.notifyTypes);
  if (hasBridge() && ikee.settingsSet) {
    ikee.settingsSet({ aiEnabled: APP_SETTINGS.aiEnabled }).catch(function() {});
  }
}

function settingsNotifyEnabled() { return APP_SETTINGS.notify; }
function settingsPopupEnabled() { return APP_SETTINGS.popup !== false; }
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
    + '<div class="setting-row"><div class="set-info"><div class="set-title">弹窗提示</div><div class="set-desc">应用内弹窗提示开关：关闭后将不再弹出任何提示弹窗</div></div>'
    + '<div class="set-ctrl"><label class="toggle-switch"><input type="checkbox" id="setPopup" onchange="onSettingPopupToggle(this.checked)"><span class="tk-slider"></span></label></div></div>'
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

/* ---- 小程序绑定码：SHA-256(机器盐 + 机器特征 + 账号 + 固定盐) → 六织码（HexaLoom） ---- */
function sha256Hex(str) {
  var ascii = unescape(encodeURIComponent(str)); // 先转 UTF-8 字节字符串
  function rightRotate(value, amount) {
    for (var p = 0; p < amount; p++) value = (value >>> 1) | (value & 1) << 31;
    return value;
  }
  var mathPow = Math.pow;
  var maxWord = mathPow(2, 32);
  var i, j;
  var result = '';
  var words = [];
  var asciiBitLength = ascii.length * 8;
  var hash = [];
  var k = [];
  var primeCounter = 0;
  var isComposite = {};
  for (var candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (i = 0; i < 313; i += candidate) isComposite[i] = candidate;
      hash[primeCounter] = (mathPow(candidate, .5) * maxWord) | 0;
      k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
    }
  }
  ascii += '\x80';
  while (ascii.length % 64 - 56) ascii += '\x00';
  for (i = 0; i < ascii.length; i++) {
    j = ascii.charCodeAt(i);
    if (j >> 8) return '';
    words[i >> 2] |= j << ((3 - i) % 4) * 8;
  }
  words[words.length] = (asciiBitLength / maxWord) | 0;
  words[words.length] = asciiBitLength;
  for (j = 0; j < words.length;) {
    var w = words.slice(j, j += 16);
    var oldHash = hash;
    hash = hash.slice(0, 8);
    for (i = 0; i < 64; i++) {
      var w15 = w[i - 15], w2 = w[i - 2];
      var a = hash[0], e = hash[4];
      var temp1 = hash[7]
        + (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25))
        + ((e & hash[5]) ^ ((~e) & hash[6]))
        + k[i]
        + (w[i] = (i < 16) ? w[i] : (
          w[i - 16]
          + (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3))
          + w[i - 7]
          + (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))
        ) | 0);
      var temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22))
        + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
      hash = [(temp1 + temp2) | 0].concat(hash);
      hash[4] = (hash[4] + temp1) | 0;
    }
    for (i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
  }
  for (i = 0; i < 8; i++) {
    for (j = 3; j + 1; j--) {
      var b = (hash[i] >> (j * 8)) & 255;
      result += ((b < 16) ? 0 : '') + b.toString(16);
    }
  }
  return result;
}

/* 机器盐：首次生成后存入加密 meta，随数据目录（每台机器一份）持久化 */
function machineSecret() {
  var s = metaGet('machine_secret');
  if (!s) {
    s = uid() + '-' + uid() + '-' + uid() + '-' + uid();
    metaSet('machine_secret', s);
  }
  return s;
}

/* 绑定 token：每台机器（机器盐 + 主机名 + 系统用户 + 架构）× 每个账号 均不相同 */
function makeBindToken(account, env) {
  env = env || {};
  return sha256Hex('ikee-bind-v1|' + machineSecret()
    + '|' + (env.hostname || '')
    + '|' + (env.user || '')
    + '|' + (env.arch || '')
    + '|' + (account || '')
    + '|ikee002.top');
}

/* 绑定码动态化：payload 携带 20 秒时间片，扫码端按时间片校验有效期 */
var BIND_QR_PERIOD = 20000;
var bindQrTimer = null;
function bindTimeSlot() { return Math.floor(Date.now() / BIND_QR_PERIOD); }

/* 绑定状态：扫码确认后本地标记（随账号名隔离，改昵称后需重新绑定） */
function isMpBound() {
  return !!metaGet('mp_bound_account') && metaGet('mp_bound_account') === (metaGet('user_name') || '大茂小可');
}

async function renderBindQr() {
  var box = document.getElementById('bindQrBox');
  if (!box) return;
  if (!window.Hexaloom) { box.innerHTML = '<div class="qr-emoji">🔗</div><div>二维码组件未加载</div>'; return; }
  var env = window._ikeeEnv;
  if (!env && hasBridge() && ikee.info) {
    try { env = window._ikeeEnv = await ikee.info(); } catch (e) { env = {}; }
  }
  env = env || {};
  var account = metaGet('user_name') || '大茂小可';
  var payload = 'IKEE-BIND|v1|' + makeBindToken(account, env) + '|' + bindTimeSlot();
  try {
    var enc = window.Hexaloom.encode(payload);
    box.innerHTML = '';
    var cv = document.createElement('canvas');
    box.appendChild(cv);
    window.Hexaloom.render(cv, enc.bits, enc.mask, { version: enc.version, theme: 'ocean', pixelSize: 208 });
  } catch (e) {
    box.innerHTML = '<div class="qr-emoji">🔗</div><div>二维码生成失败</div>';
  }
}

/* 绑定码弹窗：每秒倒计时，20 秒到点自动重绘新码；弹窗关闭后定时器自清理 */
function startBindQrRefresh() {
  stopBindQrRefresh();
  var deadline = Date.now() + BIND_QR_PERIOD;
  bindQrTimer = setInterval(function() {
    if (!document.getElementById('bindQrBox')) { stopBindQrRefresh(); return; }
    var left = deadline - Date.now();
    if (left <= 0) {
      deadline = Date.now() + BIND_QR_PERIOD;
      renderBindQr();
      left = BIND_QR_PERIOD;
    }
    var cd = document.getElementById('bindQrCountdown');
    if (cd) cd.textContent = Math.ceil(left / 1000) + ' 秒后自动刷新';
  }, 1000);
}
function stopBindQrRefresh() {
  if (bindQrTimer) { clearInterval(bindQrTimer); bindQrTimer = null; }
}

function openBindQrModal() {
  var h = '<h3>📱 绑定小程序</h3>'
    + '<div class="bind-qr-wrap"><div id="bindQrBox" class="bind-qr-box"><div class="qr-emoji">🔗</div><div>二维码生成中…</div></div>'
    + '<div class="bind-qr-tip">微信扫码绑定 · <span id="bindQrCountdown">20 秒后自动刷新</span></div></div>'
    + '<div class="modal-actions"><button class="btn" onclick="openUserPanel()">返回</button>'
    + '<button class="btn btn-primary" onclick="confirmMpBound()">我已扫码绑定</button></div>';
  openModal(h);
  renderBindQr();
  startBindQrRefresh();
}

function confirmMpBound() {
  metaSet('mp_bound_account', metaGet('user_name') || '大茂小可');
  stopBindQrRefresh();
  openUserPanel();
  showToast('小程序绑定完成');
}

function unbindMiniApp() {
  metaSet('mp_bound_account', '');
  openUserPanel();
  showToast('已解绑小程序');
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
    + (isMpBound()
      ? '<div class="setting-row"><div class="set-info"><div class="set-title">✅ 已绑定</div><div class="set-desc">当前账号已完成小程序绑定</div></div>'
        + '<div class="set-ctrl"><button class="btn btn-outline" onclick="unbindMiniApp()">解绑</button></div></div>'
      : '<div class="setting-row"><div class="set-info"><div class="set-title">绑定小程序</div><div class="set-desc">微信扫码绑定，绑定码每 20 秒刷新</div></div>'
        + '<div class="set-ctrl"><button class="btn btn-outline" onclick="openBindQrModal()">扫码绑定</button></div></div>')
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
  var popup = document.getElementById('setPopup');
  var ai = document.getElementById('setAiEnabled');
  if (notify) notify.checked = APP_SETTINGS.notify;
  if (popup) popup.checked = APP_SETTINGS.popup !== false;
  NOTIFY_TYPE_DEFS.forEach(function(d) {
    var el = document.getElementById('setNotifyType_' + d.key);
    if (el) {
      // 各子项记住自己的开/关状态；总开关关闭时整个灰化禁用，恢复打开后回到原状态
      el.checked = APP_SETTINGS.notifyTypes[d.key] !== false;
      el.disabled = !APP_SETTINGS.notify;
      var row = el.closest('.setting-row');
      if (row) row.classList.toggle('row-disabled', !APP_SETTINGS.notify);
    }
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

function onSettingPopupToggle(on) {
  showToast(on ? '弹窗提示已开启' : '弹窗提示已关闭，将不再弹出提示'); // 先提示再生效，否则提示会被自己拦下
  APP_SETTINGS.popup = on;
  saveAppSettings();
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
