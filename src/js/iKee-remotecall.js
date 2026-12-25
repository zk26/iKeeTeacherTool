/* 远程叫班：向班级电子白板发消息 · 在线状态 · 送达已读
   通道：MQTT（官方 / EMQX Cloud Serverless / 腾讯云 / 阿里云 / 自建 / 局域网）
        与 Supabase Realtime（Broadcast + Presence）
   配套白板端 exe 通过同一协议互通（协议见「连接设置」中的说明） */

var _rc = { client: null, ws: null, timer: null, connected: false, online: false, lastSeen: 0 };

function rcNow() {
  var d = new Date();
  var p = function (n) { return ('0' + n).slice(-2); };
  return (d.getMonth() + 1) + '.' + d.getDate() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
}

function rcCfg() {
  if (!db.remoteCall) db.remoteCall = {};
  var c = db.remoteCall;
  if (!c.mode) c.mode = 'official';
  if (!c.mqttUrl) c.mqttUrl = '';
  if (!c.clientId) c.clientId = 'teacher_' + Math.random().toString(36).slice(2, 8);
  if (!c.username) c.username = '';
  if (!c.password) c.password = '';
  if (!c.supabaseUrl) c.supabaseUrl = '';
  if (!c.supabaseKey) c.supabaseKey = '';
  return c;
}

function rcRoom() {
  return String(rcCfg().channel || curClass().name || 'class').replace(/\s+/g, '_');
}

function rcMsgs() {
  var c = curClass();
  if (!c.callMessages) c.callMessages = [];
  return c.callMessages;
}

function rcTopics() {
  var room = rcRoom();
  return {
    down: 'ikee/call/' + room + '/down',
    up: 'ikee/call/' + room + '/up',
    presence: 'ikee/call/' + room + '/presence'
  };
}

/* ---------- 状态与渲染 ---------- */

function rcUpdateStatusBadge() {
  var el = document.getElementById('rcStatus');
  if (!el) return;
  if (_rc.connected) {
    el.className = 'tag tag-ok';
    el.textContent = _rc.online ? '已连接 · 白板在线' : '已连接 · 等待白板上线';
  } else {
    el.className = 'tag tag-pending';
    el.textContent = '未连接';
  }
  var badge = document.getElementById('badgeRC');
  if (badge) {
    if (_rc.online && _rc.connected) {
      badge.style.display = 'inline-block';
      badge.textContent = '●';
    } else {
      badge.style.display = 'none';
    }
  }
}

function renderRemoteCall() {
  var box = document.getElementById('rcMessages');
  if (!box) return;
  var msgs = rcMsgs();
  if (!msgs.length) {
    box.innerHTML = '<div class="rc-empty">📣 暂无消息<br><span>在「连接设置」中配置好通道后，发给班级电子白板的消息会显示在这里</span></div>';
  } else {
    box.innerHTML = msgs.map(function (m) {
      var up = m.dir === 'up';
      var state = { sent: '发送中', delivered: '已送达', read: '已读' }[m.status] || '已发送';
      return '<div class="rc-row ' + (up ? 'rc-up' : 'rc-down') + '">'
        + '<div class="rc-bubble' + (up ? ' rc-bubble-up' : '') + '">' + esc(m.text || '') + '</div>'
        + '<div class="rc-meta">' + esc(m.ts || '') + (up ? ' · ' + state : '') + '</div></div>';
    }).join('');
    box.scrollTop = box.scrollHeight;
  }
  var page = document.getElementById('page-remotecall');
  if (page && page.classList.contains('active')) {
    msgs.forEach(function (m) { if (m.dir === 'down') m.read = true; });
  }
  rcUpdateStatusBadge();
}

/* ---------- 收发 ---------- */

function rcOnRemote(m, topic) {
  if (!m || typeof m !== 'object') return;
  if (m.type === 'ack' || m.type === 'state') {
    var st = m.state === 'read' ? 'read' : (m.state === 'delivered' ? 'delivered' : null);
    if (m.id && st) {
      rcMsgs().forEach(function (x) {
        if (x.id !== m.id) return;
        if (st === 'read') x.status = 'read';
        else if (x.status !== 'read') x.status = 'delivered';
      });
      saveData();
      renderRemoteCall();
    }
    return;
  }
  if (m.type === 'presence') {
    if (m.from === 'board') {
      _rc.online = m.online !== false;
      _rc.lastSeen = Date.now();
      rcUpdateStatusBadge();
    }
    return;
  }
  if (m.from === 'board') {
    rcMsgs().push({
      id: m.id || ('b' + Date.now().toString(36)),
      dir: 'down',
      type: m.type || 'text',
      text: m.text || '',
      ts: m.ts || rcNow(),
      status: '',
      read: false
    });
    saveData();
    renderRemoteCall();
    rcPublishMsg({ type: 'ack', id: m.id, state: 'delivered', from: 'teacher' });
  }
}

function rcPublishMsg(payload) {
  var cfg = rcCfg();
  if (cfg.mode === 'supabase') {
    if (_rc.ws && _rc.ws.readyState === 1) {
      _rc.ws.send(JSON.stringify([null, String(Date.now()), 'realtime:ikee-call-' + rcRoom(), 'broadcast', { type: 'broadcast', event: 'msg', payload: payload }]));
      return true;
    }
    return false;
  }
  if (_rc.client && _rc.connected) {
    _rc.client.publish(rcTopics().down, JSON.stringify(payload), { qos: 1 });
    return true;
  }
  return false;
}

function rcSend() {
  var el = document.getElementById('rcInput');
  if (!el) return;
  if (el.querySelector && el.querySelector('.rc-slot:not(.filled)')) { showToast('请先点击＿＿选择姓名或地点'); return; }
  var t = (el.innerText || '').replace(/\n+/g, ' ').trim();
  if (!t) { showToast('请输入消息'); return; }
  var msg = { id: 'm' + Date.now().toString(36), dir: 'up', type: 'text', text: t, ts: rcNow(), status: 'sent' };
  rcMsgs().push(msg);
  saveData();
  renderRemoteCall();
  el.innerHTML = '';
  if (!rcPublishMsg({ id: msg.id, type: msg.type, text: msg.text, from: 'teacher', ts: msg.ts })) {
    showToast('未连接服务器，消息已本地保存');
  }
}

function rcSlotHtml(kind) {
  return '<span class="rc-slot" contenteditable="false" data-kind="' + (kind === 'call' ? 'name' : 'place') + '" onclick="rcPickSlot(\'' + kind + '\',this)">＿＿</span>';
}

function rcQuick(kind) {
  var el = document.getElementById('rcInput');
  if (!el) return;
  el.innerHTML = kind === 'call'
    ? '叫：' + rcSlotHtml('call') + ' 来办公室'
    : '下一节课去：' + rcSlotHtml('arrange') + ' 上课';
  el.focus();
}

function rcQuickAndPick(kind) {
  rcQuick(kind);
  var el = document.getElementById('rcInput');
  var slot = el && el.querySelector ? el.querySelector('.rc-slot') : null;
  rcPickSlot(kind, slot);
}

function rcPickSlot(kind, slotEl) {
  if (kind === 'call') {
    openRosterPicker(function (name) {
      if (slotEl) { slotEl.textContent = name; slotEl.classList.add('filled'); }
    });
  } else {
    openPlaceDialog(function (place) {
      if (slotEl) { slotEl.textContent = place; slotEl.classList.add('filled'); }
    });
  }
}

/* ---------- 全部花名册选人弹窗（分类 + 搜索） ---------- */
var _spCb = null, _spClass = '__all', _spData = [];

function collectRoster() {
  var out = [];
  (typeof db !== 'undefined' && db && db.classes ? db.classes : []).forEach(function (c) {
    (c.students || []).forEach(function (s) {
      out.push({ id: s.id, name: s.name, gender: s.gender || '', group: s.group || '', cls: c.name });
    });
  });
  return out;
}

function openRosterPicker(cb) {
  _spCb = cb;
  _spClass = '__all';
  _spData = collectRoster();
  if (!_spData.length) { showToast('花名册暂无学生'); return; }
  var classes = [];
  (typeof db !== 'undefined' && db && db.classes ? db.classes : []).forEach(function (c) {
    if (c.name && classes.indexOf(c.name) < 0) classes.push(c.name);
  });
  var chips = '<button type="button" class="sp-chip active" onclick="spFilter(\'__all\',this)">全部</button>'
    + classes.map(function (n) {
      return '<button type="button" class="sp-chip" onclick="spFilter(\'' + String(n).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + '\',this)">' + esc(n) + '</button>';
    }).join('');
  var h = '<h3>👥 选择学生</h3>'
    + '<input type="text" id="spSearch" class="sp-search" placeholder="搜索姓名 / 分组 / 班级…" oninput="spRender()">'
    + '<div class="sp-chips" id="spChips">' + chips + '</div>'
    + '<div class="sp-list" id="spList"></div>';
  openModal(h);
  spRender();
}

function spFilter(cls, btn) {
  _spClass = cls;
  var box = document.getElementById('spChips');
  if (box) Array.prototype.forEach.call(box.querySelectorAll('.sp-chip'), function (b) { b.classList.remove('active'); });
  if (btn) btn.classList.add('active');
  spRender();
}

function spRender() {
  var inp = document.getElementById('spSearch');
  var kw = ((inp && inp.value) || '').trim().toLowerCase();
  var f = _spData.filter(function (s) {
    if (_spClass !== '__all' && s.cls !== _spClass) return false;
    if (!kw) return true;
    return s.name.toLowerCase().indexOf(kw) >= 0
      || String(s.group || '').toLowerCase().indexOf(kw) >= 0
      || String(s.cls || '').toLowerCase().indexOf(kw) >= 0;
  });
  var el = document.getElementById('spList');
  if (!el) return;
  el.innerHTML = f.length ? f.map(function (s) {
    return '<div class="sp-item" onclick="spChoose(\'' + s.id + '\')">'
      + '<span class="sp-name">' + esc(s.name) + '</span>'
      + (s.gender ? '<span class="tag tag-' + (s.gender === '男' ? 'male' : 'female') + '">' + esc(s.gender) + '</span>' : '')
      + '<span class="sp-meta">' + esc(s.cls) + (s.group ? ' · ' + esc(s.group) : '') + '</span>'
      + '</div>';
  }).join('') : '<div class="sp-empty">没有匹配的学生</div>';
}

function spChoose(id) {
  var s = _spData.find(function (x) { return x.id === id; });
  if (!s) return;
  closeModal();
  var cb = _spCb;
  _spCb = null;
  if (cb) cb(s.name);
}

/* ---------- 地点输入弹窗 ---------- */
var _placeCb = null;

function openPlaceDialog(cb) {
  _placeCb = cb;
  var h = '<h3>📍 输入地点</h3>'
    + '<div class="form-group"><label>上课地点</label><input type="text" id="placeInput" placeholder="如：高一4班教室 / 实验楼302" onkeydown="if(event.key===\'Enter\')placeConfirm()"></div>'
    + '<div class="modal-actions"><button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="placeConfirm()">确定</button></div>';
  openModal(h);
  setTimeout(function () { var i = document.getElementById('placeInput'); if (i) i.focus(); }, 50);
}

function placeConfirm() {
  var inp = document.getElementById('placeInput');
  var v = ((inp && inp.value) || '').trim();
  if (!v) { showToast('请输入地点'); return; }
  closeModal();
  var cb = _placeCb;
  _placeCb = null;
  if (cb) cb(v);
}

/* ---------- MQTT 通道 ---------- */

function rcMqttConnect(cfg) {
  if (typeof mqtt === 'undefined') { showToast('MQTT 组件未加载，请重启应用'); return; }
  var opts = { clientId: cfg.clientId, reconnectPeriod: 5000, connectTimeout: 10000 };
  if (cfg.username) opts.username = cfg.username;
  if (cfg.password) opts.password = cfg.password;
  var client;
  try {
    client = mqtt.connect(cfg.mqttUrl, opts);
  } catch (e) {
    showToast('连接失败：' + e.message);
    return;
  }
  _rc.client = client;
  var tp = rcTopics();
  client.on('connect', function () {
    _rc.connected = true;
    client.subscribe([tp.up, tp.presence], { qos: 1 });
    client.publish(tp.presence, JSON.stringify({ from: 'teacher', online: true, ts: rcNow() }), { qos: 1, retain: true });
    rcUpdateStatusBadge();
    showToast('已连接消息服务器');
  });
  client.on('message', function (topic, payload) {
    try { rcOnRemote(JSON.parse(payload.toString()), topic); } catch (e) {}
  });
  client.on('error', function (e) { showToast('MQTT 错误：' + (e && e.message ? e.message : '未知错误')); });
  client.on('offline', function () { _rc.connected = false; _rc.online = false; rcUpdateStatusBadge(); });
  client.on('reconnect', function () { rcUpdateStatusBadge(); });
}

/* ---------- Supabase Realtime 通道（Phoenix 协议） ---------- */

function rcSupabaseConnect(cfg) {
  var base = String(cfg.supabaseUrl || '').replace(/\/+$/, '');
  if (!/^https?:\/\//.test(base)) { showToast('请填写 Supabase Project URL（https://xxx.supabase.co）'); return; }
  var wsUrl = base.replace(/^http/, 'ws') + '/realtime/v1/websocket?apikey=' + encodeURIComponent(cfg.supabaseKey || '') + '&vsn=1.0.0';
  var topic = 'realtime:ikee-call-' + rcRoom();
  var ws;
  try {
    ws = new WebSocket(wsUrl);
  } catch (e) {
    showToast('WebSocket 创建失败：' + e.message);
    return;
  }
  _rc.ws = ws;
  var joinRef = 'j' + Date.now().toString(36);
  var refN = 1;
  function frame(event, payload, isJoin) {
    try { ws.send(JSON.stringify([isJoin ? joinRef : null, String(refN++), topic, event, payload])); } catch (e) {}
  }
  ws.onopen = function () {
    frame('phx_join', { config: { broadcast: { self: true }, presence: { key: 'teacher' } } }, true);
    _rc.timer = setInterval(function () {
      try { ws.send(JSON.stringify([null, String(refN++), 'phoenix', 'heartbeat', {}])); } catch (e) {}
    }, 25000);
    _rc.connected = true;
    rcUpdateStatusBadge();
    showToast('已连接 Supabase Realtime');
  };
  ws.onmessage = function (ev) {
    var f;
    try { f = JSON.parse(ev.data); } catch (e) { return; }
    if (!Array.isArray(f)) return;
    var event = f[3], payload = f[4];
    if (event === 'broadcast') {
      var p = payload && payload.payload ? payload.payload : payload;
      rcOnRemote(p || {}, f[2]);
    } else if (event === 'presence_state') {
      var st = payload || {};
      _rc.online = Object.keys(st).some(function (k) { return /board/i.test(k); });
      rcUpdateStatusBadge();
    } else if (event === 'presence_diff') {
      _rc.online = true;
      _rc.lastSeen = Date.now();
      rcUpdateStatusBadge();
    }
  };
  ws.onclose = function () {
    _rc.connected = false;
    if (_rc.timer) { clearInterval(_rc.timer); _rc.timer = null; }
    rcUpdateStatusBadge();
  };
  ws.onerror = function () { showToast('Supabase Realtime 连接出错'); };
}

/* ---------- 连接管理 ---------- */

function rcConnect() {
  var cfg = rcCfg();
  rcDisconnect(true);
  if (cfg.mode === 'supabase') {
    rcSupabaseConnect(cfg);
  } else {
    if (!cfg.mqttUrl) { showToast('请先填写 MQTT 服务器地址'); return; }
    rcMqttConnect(cfg);
  }
  renderRemoteCall();
}

function rcDisconnect(silent) {
  if (_rc.client) {
    try {
      if (_rc.connected) {
        var tp = rcTopics();
        _rc.client.publish(tp.presence, JSON.stringify({ from: 'teacher', online: false }), { qos: 1, retain: true });
      }
      _rc.client.end(true);
    } catch (e) {}
    _rc.client = null;
  }
  if (_rc.ws) {
    try { _rc.ws.close(); } catch (e) {}
    _rc.ws = null;
  }
  if (_rc.timer) { clearInterval(_rc.timer); _rc.timer = null; }
  _rc.connected = false;
  _rc.online = false;
  rcUpdateStatusBadge();
  if (!silent) showToast('已断开连接');
}

/* ---------- 连接设置 ---------- */

var RC_MODES = [
  { v: 'official', label: '官方服务器（开发中，届时在小程序下单开通）' },
  { v: 'emqx', label: 'EMQX Cloud Serverless (MQTT)' },
  { v: 'tencent', label: '腾讯云 MQTT' },
  { v: 'aliyun', label: '阿里云 MQTT' },
  { v: 'custom', label: '自建 MQTT 服务器' },
  { v: 'lan', label: '局域网 MQTT（校内自建）' },
  { v: 'supabase', label: 'Supabase Realtime' }
];

function openRemoteCallSettings() {
  var c = rcCfg();
  var modeOpts = RC_MODES.map(function (m) {
    return '<option value="' + m.v + '"' + (c.mode === m.v ? ' selected' : '') + '>' + m.label + '</option>';
  }).join('');
  var h = '<h3>⚙️ 远程叫班 · 连接设置</h3>'
    + '<div class="form-group"><label>通道类型</label><select id="rc_set_mode" onchange="onRcModeChange()">' + modeOpts + '</select></div>'
    + '<div class="form-group"><label>房间标识（与白板端一致，默认为班级名）</label><input type="text" id="rc_set_channel" value="' + esc(c.channel || curClass().name || '') + '" placeholder="如：高一6班"></div>'
    + '<div id="rc_mqtt_box">'
    + '<div class="rc-set-section">MQTT 连接</div>'
    + '<div class="form-group"><label>服务器地址</label><input type="text" id="rc_set_mqtt_url" value="' + esc(c.mqttUrl) + '" placeholder="wss://xxx:8084/mqtt 或 ws://192.168.x.x:8083/mqtt"></div>'
    + '<div class="form-row"><div class="form-group"><label>ClientID</label><input type="text" id="rc_set_client" value="' + esc(c.clientId) + '"></div>'
    + '<div class="form-group"><label>用户名</label><input type="text" id="rc_set_user" value="' + esc(c.username) + '"></div>'
    + '<div class="form-group"><label>密码</label><input type="password" id="rc_set_pass" value="' + esc(c.password) + '"></div></div>'
    + '</div>'
    + '<div id="rc_supa_box" style="display:none;">'
    + '<div class="rc-set-section">Supabase Realtime</div>'
    + '<div class="form-group"><label>Project URL</label><input type="text" id="rc_set_supa_url" value="' + esc(c.supabaseUrl) + '" placeholder="https://xxx.supabase.co"></div>'
    + '<div class="form-group"><label>Anon Key</label><input type="text" id="rc_set_supa_key" value="' + esc(c.supabaseKey) + '" placeholder="公开 anon key"></div>'
    + '</div>'
    + '<div class="rc-proto">📡 配套白板端协议（供开发参考）<br>'
    + '· MQTT：老师→白板 <b>ikee/call/&lt;房间&gt;/down</b>，白板→老师 <b>/up</b>，在线心跳 <b>/presence</b><br>'
    + '· Supabase Realtime：频道 <b>ikee-call-&lt;房间&gt;</b>，broadcast 事件 <b>msg</b><br>'
    + '· 消息 JSON：<b>{id, type:"text|call|arrange", text, from:"teacher|board", ts}</b>；回执 <b>{type:"ack", id, state:"delivered|read"}</b></div>'
    + '<div class="modal-actions"><button class="btn" onclick="rcDisconnect();closeModal()">断开</button><button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="saveRemoteCallSettings(true)">保存并连接</button></div>';
  openModal(h);
  onRcModeChange();
}

function onRcModeChange() {
  var mode = (document.getElementById('rc_set_mode') || {}).value || 'official';
  var mq = document.getElementById('rc_mqtt_box');
  var sp = document.getElementById('rc_supa_box');
  if (mq) mq.style.display = mode === 'supabase' ? 'none' : '';
  if (sp) sp.style.display = mode === 'supabase' ? '' : 'none';
  var urlEl = document.getElementById('rc_set_mqtt_url');
  if (urlEl && mode === 'official' && !urlEl.value) urlEl.value = 'wss://mqtt.ikee002.top:8084/mqtt';
}

function saveRemoteCallSettings(connectAfter) {
  var c = rcCfg();
  var g = function (id) { var el = document.getElementById(id); return el ? el.value.trim() : ''; };
  c.mode = g('rc_set_mode') || 'official';
  c.channel = g('rc_set_channel');
  c.mqttUrl = g('rc_set_mqtt_url');
  c.clientId = g('rc_set_client') || c.clientId;
  c.username = g('rc_set_user');
  c.password = g('rc_set_pass');
  c.supabaseUrl = g('rc_set_supa_url');
  c.supabaseKey = g('rc_set_supa_key');
  saveData();
  closeModal();
  showToast('连接设置已保存');
  if (connectAfter) rcConnect();
}

/* 页面切换时主动渲染（切班由 renderAll 覆盖） */
function initRemoteCallPage() {
  renderRemoteCall();
}
