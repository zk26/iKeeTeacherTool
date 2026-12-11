/* 超级小助手：本地离线对话（主进程 ModelService 懒加载模型）
   左栏为历史会话卡片 + 新建对话，右侧为聊天区；
   AI 消息头像使用少女形象，会话保存在 localStorage。 */

var _aiStatus = null;      // { available, reason, modelReady, aiEnabled }
var _aiBusy = false;
var _chatSessions = null;  // [{ id, title, ts, messages: [{role:'user'|'ai', text, ts}] }]
var _currentChatId = null;

function aiUIStatusEl() { return document.getElementById('assistantStatus'); }

function loadChatSessions() {
  try {
    _chatSessions = JSON.parse(localStorage.getItem('ikee_chat_sessions') || '[]');
    if (!Array.isArray(_chatSessions)) _chatSessions = [];
  } catch (e) { _chatSessions = []; }
  _currentChatId = localStorage.getItem('ikee_chat_current') || null;
  if (!_chatSessions.length) createChatSession(true);
  if (!_currentChatId || !_chatSessions.find(function(s) { return s.id === _currentChatId; })) {
    _currentChatId = _chatSessions[0].id;
  }
}

function saveChatSessions() {
  try {
    localStorage.setItem('ikee_chat_sessions', JSON.stringify(_chatSessions));
    localStorage.setItem('ikee_chat_current', _currentChatId || '');
  } catch (e) { /* 存储不可用时忽略 */ }
}

function currentChat() {
  return _chatSessions.find(function(s) { return s.id === _currentChatId; }) || null;
}

function newChatSession(silent) {
  var s = { id: uid(), title: '新对话', ts: Date.now(), messages: [] };
  _chatSessions.unshift(s);
  _currentChatId = s.id;
  saveChatSessions();
  if (!silent) renderChatAll();
  return s;
}

function selectChatSession(id) {
  if (_aiBusy) { showToast('助手正在回复，请稍候'); return; }
  _currentChatId = id;
  saveChatSessions();
  renderChatAll();
}

function deleteChatSession(id, ev) {
  if (ev) ev.stopPropagation();
  if (_aiBusy) { showToast('助手正在回复，请稍候'); return; }
  var s = _chatSessions.find(function(x) { return x.id === id; });
  if (!s) return;
  uiConfirm('删除对话「' + (s.title || '新对话') + '」？', { title: '🗑 删除对话', danger: true, okText: '删除' }).then(function(ok) {
    if (!ok) return;
    _chatSessions = _chatSessions.filter(function(x) { return x.id !== id; });
    if (!_chatSessions.length) createChatSession(true);
    if (_currentChatId === id) _currentChatId = _chatSessions[0].id;
    saveChatSessions();
    renderChatAll();
  });
}

function fmtChatTime(ts) {
  var d = new Date(ts);
  var pad = function(n) { return (n < 10 ? '0' : '') + n; };
  return (d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
}

function renderChatSessionList() {
  var el = document.getElementById('chatSessionList');
  if (!el) return;
  el.innerHTML = _chatSessions.map(function(s) {
    return '<div class="chat-session-card' + (s.id === _currentChatId ? ' active' : '') + '" onclick="selectChatSession(\'' + s.id + '\')">'
      + '<div class="chat-session-title">' + esc(s.title || '新对话') + '</div>'
      + '<div class="chat-session-meta">' + fmtChatTime(s.ts) + ' · ' + s.messages.length + ' 条</div>'
      + '<button class="chat-session-del" title="删除对话" onclick="deleteChatSession(\'' + s.id + '\', event)">✕</button>'
      + '</div>';
  }).join('');
}

function renderChatMessages() {
  var box = document.getElementById('assistantMessages');
  if (!box) return;
  var s = currentChat();
  if (!s || !s.messages.length) {
    var reason = (_aiStatus && !_aiStatus.available && _aiStatus.reason) ? _aiStatus.reason : '输入问题，开始和助手对话';
    box.innerHTML = '<div class="assistant-empty"><div class="assistant-empty-avatar"><img src="ai-avatar.png" alt=""></div><p>' + esc(reason) + '</p></div>';
    return;
  }
  box.innerHTML = s.messages.map(function(m) {
    if (m.role === 'user') {
      return '<div class="assistant-msg user">' + esc(m.text) + '</div>';
    }
    return '<div class="msg-row"><img class="ai-avatar" src="ai-avatar.png" alt=""><div class="assistant-msg ai">' + esc(m.text) + '</div></div>';
  }).join('');
  box.scrollTop = box.scrollHeight;
}

function renderChatAll() {
  renderChatSessionList();
  renderChatMessages();
}

function setAssistantUIEnabled(on) {
  var input = document.getElementById('assistantInput');
  var send = document.querySelector('.assistant-compose .btn');
  if (input) input.disabled = !on;
  if (send) send.disabled = !on;
}

function initAssistantPage() {
  loadChatSessions();
  renderChatAll();
  var st = aiUIStatusEl();
  if (!hasBridge() || !ikee.aiStatus || !ikee.aiChat) {
    _aiStatus = { available: false, reason: '当前运行环境（浏览器预览）不支持本地 AI，请在桌面应用中使用。' };
    if (st) { st.textContent = '不可用'; st.className = 'tag tag-pending'; }
    setAssistantUIEnabled(false);
    renderChatMessages();
    return;
  }
  ikee.aiStatus({ aiEnabled: typeof settingsAiEnabled === 'function' ? settingsAiEnabled() : false }).then(function(st2) {
    _aiStatus = st2 || { available: false, reason: '无法获取模型状态' };
    if (st) {
      st.textContent = _aiStatus.available ? '就绪' : '不可用';
      st.className = 'tag ' + (_aiStatus.available ? 'tag-done' : 'tag-pending');
    }
    setAssistantUIEnabled(_aiStatus.available);
    renderChatMessages();
  }).catch(function() {
    _aiStatus = { available: false, reason: '无法检测本机 AI 能力。' };
    if (st) { st.textContent = '不可用'; st.className = 'tag tag-pending'; }
    setAssistantUIEnabled(false);
    renderChatMessages();
  });
}

function showThinking() {
  var box = document.getElementById('assistantMessages');
  if (!box) return null;
  var div = document.createElement('div');
  div.className = 'msg-row';
  div.id = 'assistantThinking';
  div.innerHTML = '<img class="ai-avatar" src="ai-avatar.png" alt=""><div class="assistant-msg thinking">思考中…</div>';
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
  return div;
}

function removeThinking() {
  var t = document.getElementById('assistantThinking');
  if (t && t.parentNode) t.remove();
}

function sendAssistantMessage() {
  if (_aiBusy) return;
  var input = document.getElementById('assistantInput');
  var text = input ? input.value.trim() : '';
  if (!text) { showToast('请输入问题'); return; }
  if (!_aiStatus || !_aiStatus.available) {
    // 状态可能已过期（如刚在设置中开启），主动重查一次再判断
    if (hasBridge() && ikee.aiStatus) {
      showToast('正在检查助手状态…');
      ikee.aiStatus({}).then(function(st) {
        _aiStatus = st || _aiStatus;
        if (_aiStatus && _aiStatus.available) {
          setAssistantUIEnabled(true);
          renderChatMessages();
          showToast('助手已就绪，请再次点击发送');
        } else {
          showToast((_aiStatus && _aiStatus.reason) || '本地模型不可用，请先在设置中开启。');
        }
      }).catch(function() { showToast('本地模型不可用，请先在设置中开启。'); });
    } else {
      showToast('本地模型不可用，请先在设置中开启。');
    }
    return;
  }
  var s = currentChat();
  if (!s) s = newChatSession(true);
  if (!s.messages.length) {
    s.title = text.length > 14 ? text.slice(0, 14) + '…' : text;
    renderChatSessionList();
  }
  s.messages.push({ role: 'user', text: text, ts: Date.now() });
  s.ts = Date.now();
  saveChatSessions();
  input.value = '';
  renderChatMessages();
  showThinking();
  _aiBusy = true;
  setAssistantUIEnabled(false);
  var question = buildAssistantPrompt(text);
  ikee.aiChat({ prompt: question }).then(function(res) {
    _aiBusy = false;
    setAssistantUIEnabled(true);
    removeThinking();
    var reply = (res && res.ok) ? (res.text || '（无回复）') : ((res && res.error) || '模型推理失败，请稍后重试。');
    var cur = currentChat();
    if (cur) {
      cur.messages.push({ role: 'ai', text: reply, ts: Date.now() });
      cur.ts = Date.now();
      saveChatSessions();
    }
    renderChatMessages();
    renderChatSessionList();
  }).catch(function(e) {
    _aiBusy = false;
    setAssistantUIEnabled(true);
    removeThinking();
    var cur = currentChat();
    if (cur) {
      cur.messages.push({ role: 'ai', text: '助手暂时不可用：' + (e && e.message ? e.message : '未知错误'), ts: Date.now() });
      saveChatSessions();
    }
    renderChatMessages();
  });
}

/* 汇总所有班级的关键上下文注入提示词，让助手能回答任意班级的问题 */
function buildAssistantPrompt(question) {
  try {
    var today = getDateStr(0);
    var dayKeys = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
    var dk = dayKeys[new Date().getDay()];
    var parts = (db.classes || []).map(function(c) {
      var pending = (c.todos || []).filter(function(t) { return !t.done; }).length;
      var hwPending = (c.homework || []).filter(function(h) { return h.dueDate >= today; }).length;
      var leaves = (c.leaves || []).filter(function(l) { return l.startDate <= today && l.endDate >= today && l.status !== 'returned'; }).length;
      var tt = c.timetable || { periods: [] };
      var todayCourses = (tt.periods || []).filter(function(p) { return p.dayTime && p.dayTime[dk]; })
        .map(function(p) { return p.label + ' ' + p.dayTime[dk]; });
      var names = (c.students || []).slice(0, 60).map(function(s) { return s.name; }).join('、');
      return '【' + c.name + '】学生' + (c.students || []).length + '人（' + names + '），未完成待办 ' + pending + ' 条，进行中作业 ' + hwPending + ' 项，今日请假 ' + leaves + ' 人' + (todayCourses.length ? '，今日课程：' + todayCourses.join('、') : '，今日无课程');
    }).join('\n');
    return '你是教师助手，本软件管理着 ' + (db.classes || []).length + ' 个班级。当前时间：' + today + '（' + ['周日','周一','周二','周三','周四','周五','周六'][new Date().getDay()] + '）。各班级数据如下：\n' + parts + '\n用户当前选中的班级是「' + curClass().name + '」。如果用户提到某个班级，请使用对应班级的数据回答；未指明时默认回答当前班级。请用简洁的中文回答用户问题：' + question;
  } catch (e) {
    return question;
  }
}
