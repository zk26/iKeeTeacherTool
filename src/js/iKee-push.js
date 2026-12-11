/* 推送服务：推送（主流推送平台） / 接受（WPS 表单、群报数 本地接收服务） */

var PUSH_TYPES = [
  { id: 'wecom', name: '企业微信群机器人', urlLabel: 'Webhook 地址', urlHint: 'https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=...' },
  { id: 'dingtalk', name: '钉钉群机器人', urlLabel: 'Webhook 地址', urlHint: 'https://oapi.dingtalk.com/robot/send?access_token=...' },
  { id: 'feishu', name: '飞书群机器人', urlLabel: 'Webhook 地址', urlHint: 'https://open.feishu.cn/open-apis/bot/v2/hook/...' },
  { id: 'serverchan', name: 'Server酱（微信）', keyLabel: 'SendKey', urlHint: '填 SendKey，例如 SCTxxxx' },
  { id: 'pushplus', name: 'PushPlus（微信）', keyLabel: 'Token', urlHint: '填 PushPlus Token' },
  { id: 'custom', name: '自定义 Webhook', urlLabel: 'POST 地址', urlHint: 'https://example.com/hook' }
];

var PUSH_TABS = 'push';

var TUNNEL_PRESET_FALLBACK = [
  { id: 'cloudflare', name: 'Cloudflare Tunnel（免费）', auto: true, note: '', download: '', command: '' },
  { id: 'ngrok', name: 'ngrok（免费）', auto: true, note: '', download: '', command: '' },
  { id: 'cpolar', name: 'cpolar（免费）', auto: true, note: '', download: '', command: '' },
  { id: 'oray', name: '花生壳（免费版）', manual: true, note: '', download: '', command: '' },
  { id: 'natfrp', name: '樱花 frp（免费）', manual: true, note: '', download: '', command: '' },
  { id: 'custom', name: '自定义命令', custom: true, note: '', download: '', command: '' }
];

var _tunnelPresets = null;
var _tunnelLogs = [];

async function tunnelPresets() {
  if (_tunnelPresets) return _tunnelPresets;
  _tunnelPresets = TUNNEL_PRESET_FALLBACK;
  if (hasBridge()) {
    try {
      var list = await ikee.tunnelPresets();
      if (list && list.length) _tunnelPresets = list;
    } catch (e) {}
  }
  return _tunnelPresets;
}

function pushTunnelLog(line) {
  if (!line) return;
  _tunnelLogs.push(String(line));
  if (_tunnelLogs.length > 60) _tunnelLogs.shift();
  var el = document.getElementById('f_tun_log');
  if (el) {
    el.textContent = _tunnelLogs.join('\n');
    el.scrollTop = el.scrollHeight;
  }
}

function pushCfg() {
  if (!db.pushCfg) db.pushCfg = { port: 8787, token: '', tool: 'cloudflare', command: '', publicUrl: '', autoStart: false };
  return db.pushCfg;
}

function channels() {
  if (!db.pushChannels) db.pushChannels = [];
  return db.pushChannels;
}

function tasks() {
  if (!db.tasks) db.tasks = [];
  return db.tasks;
}

function pushType(id) {
  return PUSH_TYPES.find(function(t) { return t.id === id; }) || PUSH_TYPES[0];
}

function copyText(s) {
  var done = function() { showToast('已复制到剪贴板'); };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(s).then(done, function() { fallbackCopy(s, done); });
  } else {
    fallbackCopy(s, done);
  }
}

function fallbackCopy(s, done) {
  var ta = document.createElement('textarea');
  ta.value = s;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); done(); } catch (e) { showToast('复制失败，请手动选择'); }
  document.body.removeChild(ta);
}

function openExternalUrl(url) {
  if (!url) { showToast('没有可打开的地址'); return; }
  if (hasBridge()) ikee.openExternal(url);
  else window.open(url, '_blank');
}

/* ---------------- 页面 ---------------- */

function renderPush() {
  clearInboxBadge();
  renderPushTabButtons();
  renderChannelList();
  renderTaskList();
  refreshServerBadge();
}

function renderPushTabButtons() {
  var a = document.getElementById('tabBtnPush'), b = document.getElementById('tabBtnRecv');
  var pa = document.getElementById('pushTabPush'), pb = document.getElementById('pushTabRecv');
  if (!a) return;
  a.classList.toggle('active', PUSH_TABS === 'push');
  b.classList.toggle('active', PUSH_TABS === 'recv');
  pa.style.display = PUSH_TABS === 'push' ? 'block' : 'none';
  pb.style.display = PUSH_TABS === 'recv' ? 'block' : 'none';
}

function switchPushTab(t) {
  PUSH_TABS = t;
  renderPush();
}

async function refreshServerBadge() {
  var el = document.getElementById('pushServerBadge');
  if (!el || !hasBridge()) return;
  var st = await ikee.serverStatus();
  el.className = 'tag ' + (st.running ? 'tag-ok' : 'tag-pending');
  el.textContent = st.running ? ('接收服务运行中 · 端口 ' + st.port) : '接收服务未启动';
}

/* ---------------- 推送板块 ---------------- */

function renderChannelList() {
  var el = document.getElementById('pushChannelList');
  if (!el) return;
  var list = channels();
  var cnt = document.getElementById('pushChannelCount');
  if (cnt) cnt.textContent = list.length;
  if (!list.length) {
    el.innerHTML = '<div class="card empty"><div class="empty-emoji">📤</div><p>还没有推送渠道，点右上角「+ 添加渠道」</p></div>';
    return;
  }
  el.innerHTML = list.map(function(c) {
    var t = pushType(c.type);
    return '<div class="card channel-card">'
      + '<div class="channel-head"><span class="channel-name">' + esc(c.name || t.name) + '</span>'
      + '<span class="tag tag-pending">' + esc(t.name) + '</span></div>'
      + '<div class="channel-addr">' + esc(c.url || c.key || '') + '</div>'
      + '<div class="channel-op"><button class="btn btn-sm" onclick="openChannelModal(\'' + c.id + '\')">编辑</button>'
      + '<button class="btn btn-sm btn-accent" onclick="testChannel(\'' + c.id + '\')">测试</button>'
      + '<button class="btn btn-sm btn-danger" onclick="deleteChannel(\'' + c.id + '\')">删除</button></div></div>';
  }).join('');
}

function openChannelModal(id) {
  var c = id ? channels().find(function(x) { return x.id === id; }) : null;
  var type = c ? c.type : PUSH_TYPES[0].id;
  var opts = PUSH_TYPES.map(function(t) {
    return '<option value="' + t.id + '"' + (t.id === type ? ' selected' : '') + '>' + esc(t.name) + '</option>';
  }).join('');
  var t = pushType(type);
  var h = '<h3>📤 ' + (id ? '编辑渠道' : '添加推送渠道') + '</h3>'
    + '<div class="form-group"><label>平台</label><select id="f_ch_type" onchange="onChannelTypeChange()">' + opts + '</select></div>'
    + '<div class="form-group"><label>备注名称</label><input type="text" id="f_ch_name" value="' + esc(c ? c.name : '') + '" placeholder="如：教研组群"></div>'
    + '<div class="form-group" id="f_ch_url_wrap" style="display:' + (t.urlLabel ? 'block' : 'none') + ';"><label id="f_ch_url_label">' + esc(t.urlLabel || '地址') + '</label>'
    + '<input type="text" id="f_ch_url" value="' + esc(c ? c.url : '') + '" placeholder="' + esc(t.urlHint || '') + '"></div>'
    + '<div class="form-group" id="f_ch_key_wrap" style="display:' + (t.keyLabel ? 'block' : 'none') + ';"><label id="f_ch_key_label">' + esc(t.keyLabel || '密钥') + '</label>'
    + '<input type="text" id="f_ch_key" value="' + esc(c ? c.key : '') + '" placeholder="' + esc(t.urlHint || '') + '"></div>'
    + '<div class="form-group" id="f_ch_head_wrap" style="display:' + (type === 'custom' ? 'block' : 'none') + ';"><label>自定义请求头（JSON，可留空）</label>'
    + '<textarea id="f_ch_headers" placeholder=\'{"Authorization":"Bearer xxx"}\'>' + esc(c ? c.headers || '' : '') + '</textarea></div>'
    + '<div class="modal-actions"><button class="btn" onclick="closeModal()">取消</button>'
    + '<button class="btn btn-primary" onclick="saveChannel(' + (id ? '\'' + id + '\'' : 'null') + ')">保存</button></div>';
  openModal(h);
}

function onChannelTypeChange() {
  var type = document.getElementById('f_ch_type').value, t = pushType(type);
  document.getElementById('f_ch_url_wrap').style.display = t.urlLabel ? 'block' : 'none';
  document.getElementById('f_ch_key_wrap').style.display = t.keyLabel ? 'block' : 'none';
  document.getElementById('f_ch_head_wrap').style.display = type === 'custom' ? 'block' : 'none';
  document.getElementById('f_ch_url_label').textContent = t.urlLabel || '地址';
  document.getElementById('f_ch_key_label').textContent = t.keyLabel || '密钥';
  document.getElementById('f_ch_url').placeholder = t.urlHint || '';
  document.getElementById('f_ch_key').placeholder = t.urlHint || '';
}

function saveChannel(id) {
  var type = document.getElementById('f_ch_type').value;
  var d = {
    type: type,
    name: document.getElementById('f_ch_name').value.trim() || pushType(type).name,
    url: document.getElementById('f_ch_url').value.trim(),
    key: document.getElementById('f_ch_key').value.trim(),
    headers: document.getElementById('f_ch_headers').value.trim()
  };
  if (pushType(type).urlLabel && !d.url) { showToast('请填写地址'); return; }
  if (pushType(type).keyLabel && !d.key) { showToast('请填写密钥'); return; }
  if (id) {
    Object.assign(channels().find(function(x) { return x.id === id; }), d);
  } else {
    d.id = uid();
    channels().push(d);
  }
  saveData(); closeModal(); renderChannelList(); showToast('渠道已保存');
}

function deleteChannel(id) {
  uiConfirm('删除这个推送渠道？', { title: '🗑 删除推送渠道', danger: true, okText: '删除' }).then(function(ok) {
    if (!ok) return;
    db.pushChannels = channels().filter(function(x) { return x.id !== id; });
    saveData(); renderChannelList(); showToast('已删除');
  });
}

async function testChannel(id) {
  var c = channels().find(function(x) { return x.id === id; });
  if (!c) return;
  showToast('正在发送测试消息…');
  var r = await ikee.pushSend(c, { title: 'iKeeTeacherTool 测试', content: '这是一条来自 iKeeTeacherTool 的测试推送。' });
  showToast(r.ok ? '推送成功' : ('推送失败：' + (r.message || r.body || r.status)));
}

function openSendModal() {
  var list = channels();
  if (!list.length) { showToast('请先添加推送渠道'); return; }
  var opts = list.map(function(c) { return '<option value="' + c.id + '">' + esc(c.name) + '</option>'; }).join('');
  openModal('<h3>📤 立即推送</h3>'
    + '<div class="form-group"><label>渠道</label><select id="f_send_ch">' + opts + '</select></div>'
    + '<div class="form-group"><label>标题</label><input type="text" id="f_send_title" value="班级通知"></div>'
    + '<div class="form-group"><label>内容</label><textarea id="f_send_content" style="min-height:110px;" placeholder="要推送的内容…"></textarea></div>'
    + '<div class="modal-actions"><button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="doSend()">发送</button></div>');
}

async function doSend() {
  var id = document.getElementById('f_send_ch').value;
  var title = document.getElementById('f_send_title').value.trim();
  var content = document.getElementById('f_send_content').value.trim();
  if (!content) { showToast('请输入内容'); return; }
  var c = channels().find(function(x) { return x.id === id; });
  if (!c) return;
  closeModal();
  showToast('正在推送…');
  var r = await ikee.pushSend(c, { title: title, content: content });
  showToast(r.ok ? '推送成功' : ('推送失败：' + (r.message || r.body || r.status)));
}

/* ---------------- 接受板块：设置 ---------------- */

function hookUrl(publicBase, source) {
  var cfg = pushCfg();
  var base = (publicBase || '').replace(/\/+$/, '');
  var path = '/hook/' + cfg.token + '?source=' + source;
  return base ? base + path : path;
}

async function openRecvSettings() {
  var cfg = pushCfg();
  if (!cfg.token) { cfg.token = Math.random().toString(36).slice(2) + Date.now().toString(36); saveData(); }
  var presets = await tunnelPresets();
  if (!presets.some(function(p) { return p.id === cfg.tool; })) cfg.tool = presets[0].id;
  var tools = presets.map(function(p) {
    return '<option value="' + p.id + '"' + (cfg.tool === p.id ? ' selected' : '') + '>' + esc(p.name) + '</option>';
  }).join('');
  var h = '<h3>⚙ 接收服务设置</h3>'
    + '<div class="form-row"><div class="form-group" style="flex:0 0 140px;"><label>监听端口</label><input type="number" id="f_srv_port" value="' + cfg.port + '"></div>'
    + '<div class="form-group" style="flex:1;"><label>访问令牌（相当于密码，请勿外泄）</label><input type="text" id="f_srv_token" value="' + esc(cfg.token) + '"></div></div>'
    + '<div class="form-group"><label><input type="checkbox" id="f_srv_auto"' + (cfg.autoStart ? ' checked' : '') + '> 启动软件时自动运行接收服务</label></div>'
    + '<div class="modal-actions" style="justify-content:flex-start;"><button class="btn btn-accent" onclick="startRecvServer()">▶ 启动服务器</button>'
    + '<button class="btn btn-outline" onclick="stopRecvServer()">■ 停止</button><span id="srvState" style="align-self:center;font-size:12px;color:var(--text2);"></span></div>'
    + '<hr style="border:none;border-top:1px solid var(--border);margin:16px 0;">'
    + '<div class="form-group"><label>内网穿透工具（免费通道）</label><select id="f_tun_tool" onchange="onTunnelToolChange()">' + tools + '</select></div>'
    + '<div class="tunnel-note" id="f_tun_note"></div>'
    + '<div class="form-group" id="f_tun_cmd_wrap"><label>自定义穿透命令</label>'
    + '<input type="text" id="f_tun_cmd" value="' + esc(cfg.command || '') + '" placeholder="如：cloudflared tunnel --url http://127.0.0.1:{port}"></div>'
    + '<div class="modal-actions" id="f_tun_btns" style="justify-content:flex-start;"><button class="btn btn-accent" onclick="startTunnel()">▶ 启动穿透</button>'
    + '<button class="btn btn-outline" onclick="stopTunnel()">■ 停止穿透</button></div>'
    + '<div class="form-group"><label>公网地址（自动识别后填入，也可手动填写）</label><input type="text" id="f_pub_url" value="' + esc(cfg.publicUrl || '') + '" placeholder="https://你的公网域名"></div>'
    + '<div class="form-group"><label>穿透日志</label><div class="tunnel-log" id="f_tun_log"></div></div>'
    + '<div class="modal-actions"><button class="btn" onclick="closeModal()">关闭</button><button class="btn btn-primary" onclick="saveRecvSettings()">保存设置</button></div>';
  openModal(h);
  onTunnelToolChange();
  refreshSrvState();
  var logEl = document.getElementById('f_tun_log');
  if (logEl) logEl.textContent = _tunnelLogs.join('\n');
}

async function onTunnelToolChange() {
  var sel = document.getElementById('f_tun_tool');
  if (!sel) return;
  var presets = await tunnelPresets();
  var p = presets.find(function(x) { return x.id === sel.value; }) || presets[0];
  document.getElementById('f_tun_cmd_wrap').style.display = p.custom ? 'block' : 'none';
  document.getElementById('f_tun_btns').style.display = p.manual ? 'none' : '';
  var note = document.getElementById('f_tun_note');
  note.innerHTML = '<span>' + esc(p.note || '') + '</span>'
    + (p.download ? '<button class="btn btn-sm btn-outline" onclick="openExternalUrl(\'' + p.download + '\')">↗ 下载 / 打开官网</button>' : '')
    + (p.command ? '<code class="tunnel-cmd">' + esc(p.command) + '</code>' : '');
  var cmd = document.getElementById('f_tun_cmd');
  if (p.command) cmd.placeholder = p.command;
}

async function refreshSrvState() {
  var el = document.getElementById('srvState');
  if (!el || !hasBridge()) return;
  var st = await ikee.serverStatus();
  el.textContent = st.running ? ('运行中 · ' + st.host + ':' + st.port) : '未启动';
}

function readSettingsForm() {
  var cfg = pushCfg();
  cfg.port = parseInt(document.getElementById('f_srv_port').value, 10) || 8787;
  cfg.token = document.getElementById('f_srv_token').value.trim() || cfg.token;
  cfg.autoStart = document.getElementById('f_srv_auto').checked;
  cfg.tool = document.getElementById('f_tun_tool').value;
  cfg.command = document.getElementById('f_tun_cmd').value.trim();
  cfg.publicUrl = document.getElementById('f_pub_url').value.trim();
  return cfg;
}

function saveRecvSettings() {
  readSettingsForm();
  saveData(); closeModal(); renderPush(); showToast('设置已保存');
}

async function startRecvServer() {
  var cfg = readSettingsForm();
  saveData();
  var r = await ikee.serverStart({ port: cfg.port, host: '0.0.0.0', token: cfg.token });
  showToast(r.ok ? '接收服务已启动' : ('启动失败：' + r.message));
  refreshSrvState();
  refreshServerBadge();
  renderTaskList();
}

async function stopRecvServer() {
  await ikee.serverStop();
  showToast('接收服务已停止');
  refreshSrvState();
  refreshServerBadge();
  renderTaskList();
}

async function startTunnel() {
  var cfg = readSettingsForm();
  saveData();
  var r = await ikee.tunnelStart({ tool: cfg.tool, command: cfg.command, port: cfg.port });
  if (!r.ok) { showToast('穿透启动失败：' + r.message); return; }
  showToast('穿透已启动，等待获取公网地址…');
}

async function stopTunnel() {
  await ikee.tunnelStop();
  showToast('穿透已停止');
  renderTaskList();
}
/* ---------------- 接受板块：任务卡片 ---------------- */

function renderTaskList() {
  var el = document.getElementById('pushTaskList');
  if (!el) return;
  var cfg = pushCfg();
  var base = cfg.publicUrl || '';
  var addr = '<div class="card"><div class="card-title"><span class="ct-left"><span class="ct-emoji">🔌</span>接收连接地址</span>'
    + '<span class="card-hint">把地址填到对应平台的数据推送设置里</span></div>'
    + '<div class="addr-row"><span class="addr-lab">WPS 表单</span><code class="addr-val">' + esc(hookUrl(base, 'wps')) + '</code>'
    + '<button class="btn btn-sm btn-outline" onclick="copyText(\'' + hookUrl(base, 'wps').replace(/'/g, "\\'") + '\')">复制</button></div>'
    + '<div class="addr-row"><span class="addr-lab">群报数</span><code class="addr-val">' + esc(hookUrl(base, 'qunbaoshu')) + '</code>'
    + '<button class="btn btn-sm btn-outline" onclick="copyText(\'' + hookUrl(base, 'qunbaoshu').replace(/'/g, "\\'") + '\')">复制</button></div>'
    + '<div class="addr-note">未填写公网地址时显示的是相对路径，请先在「设置」里启动穿透或填写公网地址。</div></div>';

  var list = tasks();
  var cards = list.length ? '<div class="task-grid">' + list.slice().reverse().map(function(t) {
    var expect = t.expect || curStudents().length || 0;
    var got = (t.records || []).length;
    var pct = expect ? Math.round(got / expect * 100) : (got ? 100 : 0);
    if (pct > 100) pct = 100;
    return '<div class="card task-card">'
      + '<div class="task-head"><span class="task-name">📋 ' + esc(t.name) + '</span><span class="tag tag-pending">' + esc(t.source) + '</span></div>'
      + '<div class="task-progress"><div class="hw-progress-bar"><div class="hw-progress-fill" style="width:' + pct + '%"></div></div>'
      + '<span class="task-pct">' + got + '/' + (expect || '?') + ' · ' + pct + '%</span></div>'
      + '<div class="task-meta">最近更新：' + esc((t.lastTime || '').replace('T', ' ').slice(0, 19)) + '</div>'
      + '<div class="task-op"><button class="btn btn-sm btn-accent" onclick="openExternalUrl(\'' + esc(t.formUrl || '').replace(/'/g, "\\'") + '\')">↗ 打开表单</button>'
      + '<button class="btn btn-sm" onclick="openTaskData(\'' + t.id + '\')">查看数据</button>'
      + '<button class="btn btn-sm" onclick="editTask(\'' + t.id + '\')">编辑</button>'
      + '<button class="btn btn-sm btn-danger" onclick="deleteTask(\'' + t.id + '\')">删除</button></div>'
      + '</div>';
  }).join('') + '</div>'
    : '<div class="card empty"><div class="empty-emoji">📥</div><p>还没有收到数据<br>启动接收服务并把连接地址填到 WPS 表单 / 群报数 的数据推送设置里</p></div>';

  el.innerHTML = addr + cards;
}

function openTaskData(id) {
  var t = tasks().find(function(x) { return x.id === id; });
  if (!t) return;
  var recs = t.records || [];
  if (!recs.length) { showToast('暂无数据'); return; }
  var cols = [];
  recs.forEach(function(r) { Object.keys(r).forEach(function(k) { if (cols.indexOf(k) < 0) cols.push(k); }); });
  var th = cols.map(function(c) { return '<th>' + esc(c) + '</th>'; }).join('');
  var tb = recs.map(function(r) {
    return '<tr>' + cols.map(function(c) { return '<td>' + esc(r[c] == null ? '' : r[c]) + '</td>'; }).join('') + '</tr>';
  }).join('');
  openModal('<h3>📋 ' + esc(t.name) + ' · 已收 ' + recs.length + ' 条</h3>'
    + '<div class="table-wrap" style="max-height:420px;overflow:auto;"><table><thead><tr>' + th + '</tr></thead><tbody>' + tb + '</tbody></table></div>'
    + '<div class="modal-actions"><button class="btn" onclick="closeModal()">关闭</button></div>');
}

function editTask(id) {
  var t = tasks().find(function(x) { return x.id === id; });
  if (!t) return;
  openModal('<h3>✏ 编辑任务</h3>'
    + '<div class="form-group"><label>任务名称</label><input type="text" id="f_task_name" value="' + esc(t.name) + '"></div>'
    + '<div class="form-group"><label>表单地址（点「打开表单」时使用）</label><input type="text" id="f_task_url" value="' + esc(t.formUrl || '') + '" placeholder="https://f.wps.cn/xxxx"></div>'
    + '<div class="form-group"><label>应交人数（留空则按班级人数计算）</label><input type="number" id="f_task_expect" value="' + (t.expect || '') + '"></div>'
    + '<div class="modal-actions"><button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="saveTask(\'' + t.id + '\')">保存</button></div>');
}

function saveTask(id) {
  var t = tasks().find(function(x) { return x.id === id; });
  if (!t) return;
  t.name = document.getElementById('f_task_name').value.trim() || t.name;
  t.formUrl = document.getElementById('f_task_url').value.trim();
  t.expect = parseInt(document.getElementById('f_task_expect').value, 10) || 0;
  saveData(); closeModal(); renderTaskList(); showToast('已保存');
}

function deleteTask(id) {
  uiConfirm('删除这个任务及其已收到的数据？', { title: '🗑 删除推送任务', danger: true, okText: '删除' }).then(function(ok) {
    if (!ok) return;
    db.tasks = tasks().filter(function(x) { return x.id !== id; });
    saveData(); renderTaskList(); showToast('已删除');
  });
}

/* ---------------- 收件箱 → 任务 ---------------- */

function pickRecords(obj) {
  if (Array.isArray(obj)) return obj;
  if (!obj || typeof obj !== 'object') return [];
  var keys = ['records', 'data', 'list', 'rows', 'items', 'formData'];
  for (var i = 0; i < keys.length; i++) {
    if (Array.isArray(obj[keys[i]])) return obj[keys[i]];
  }
  return [obj];
}

function taskKeyOf(source, obj) {
  if (!obj || typeof obj !== 'object') return source + ':default';
  var id = obj.formId || obj.form_id || obj.taskId || obj.id || obj.title || obj.formTitle || obj.name;
  return source + ':' + (id || 'default');
}

function taskNameOf(source, obj) {
  if (obj && typeof obj === 'object') {
    var n = obj.formTitle || obj.title || obj.name || obj.formName;
    if (n) return String(n);
  }
  return source === 'qunbaoshu' ? '群报数推送' : (source === 'wps' ? 'WPS 表单推送' : '数据推送');
}

async function consumeInbox() {
  if (!hasBridge()) return;
  var list = await ikee.inboxList();
  if (!list || !list.length) return;
  var changed = 0;
  list.forEach(function(rec) {
    var obj = null;
    try { obj = JSON.parse(rec.body); } catch (e) { obj = { content: rec.body }; }
    var source = rec.source || 'webhook';
    var key = taskKeyOf(source, obj);
    var recs = pickRecords(obj).filter(function(r) { return r && typeof r === 'object'; });
    var t = tasks().find(function(x) { return x.key === key; });
    if (!t) {
      t = { id: uid(), key: key, name: taskNameOf(source, obj), source: source, formUrl: (obj && (obj.formUrl || obj.url)) || '', expect: 0, records: [], lastTime: rec.time };
      tasks().push(t);
    }
    t.records = (t.records || []).concat(recs);
    t.lastTime = rec.time;
    ikee.inboxClear(rec.id);
    changed += recs.length;
  });
  saveData();
  if (document.getElementById('page-push') && document.getElementById('page-push').classList.contains('active')) renderPush();
  else if (changed) { window._inboxUnread = (window._inboxUnread || 0) + 1; updateInboxBadge(); }
  if (changed) showToast('收到 ' + changed + ' 条新数据');
}

/* 推送服务未读徽章：不在推送页收到新数据时计数，进入推送页清零 */
function updateInboxBadge() {
  var b = document.getElementById('badgeInbox');
  if (!b) return;
  var n = window._inboxUnread || 0;
  b.textContent = n;
  b.style.display = n > 0 ? '' : 'none';
}

function clearInboxBadge() {
  window._inboxUnread = 0;
  updateInboxBadge();
}

async function initPushService() {
  if (!hasBridge()) return;
  var cfg = pushCfg();
  if (cfg.autoStart && cfg.token) {
    await ikee.serverStart({ port: cfg.port, host: '0.0.0.0', token: cfg.token });
  }
  ikee.onInbox(function() { consumeInbox(); });
  ikee.onTunnelLog(pushTunnelLog);
  ikee.onTunnel(function(d) {
    if (d && d.url) {
      pushCfg().publicUrl = d.url;
      saveData();
      var inp = document.getElementById('f_pub_url');
      if (inp) inp.value = d.url;
      showToast('公网地址：' + d.url);
      renderTaskList();
    } else if (d && d.error) {
      showToast('穿透失败：' + d.error);
    }
  });
  await consumeInbox();
  updateInboxBadge();
  refreshServerBadge();
}
