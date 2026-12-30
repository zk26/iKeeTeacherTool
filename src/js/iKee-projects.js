/* 项目管理器：班级项目看板 · 任务拖拽分栏 · 进度统计 · 截止提醒
   任务负责人来自学生名册；截止提醒由 iKee-notify 调度器推送；数据看板展示进行中的项目进度。 */

var PROJ_COLORS = ['#6366f1', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#3b82f6', '#ef4444', '#14b8a6'];
var PROJ_EMOJIS = ['🚀', '🎯', '📚', '🏆', '🎨', '🧪', '🛠️', '📌', '🌟', '🎉'];
var PROJ_STAGES = [
  { key: 'todo', label: '待办' },
  { key: 'doing', label: '进行中' },
  { key: 'done', label: '已完成' }
];
var PROJ_PRIORITY = {
  high: { label: '高', color: '#ef4444' },
  mid: { label: '中', color: '#f59e0b' },
  low: { label: '低', color: '#22c55e' }
};

/* ---- 全局共享模式：与班级事务一致，开启后所有班级共用一份项目看板 ---- */
function globalProjectsOn() {
  return !!(db && db.globalProjectsOn && db.globalProjects);
}

function curProjects() {
  if (globalProjectsOn()) return db.globalProjects;
  var c = curClass();
  if (!c.projects) c.projects = [];
  return c.projects;
}

function shareProjectsGlobal() {
  db.globalProjects = JSON.parse(JSON.stringify(curProjects()));
  db.globalProjectsOn = true;
}

function unshareProjectsGlobal() {
  var cp = JSON.parse(JSON.stringify(db.globalProjects || []));
  db.classes.forEach(function(c) { c.projects = JSON.parse(JSON.stringify(cp)); });
  db.globalProjects = null;
  db.globalProjectsOn = false;
}

function toggleProjectsGlobal() {
  if (globalProjectsOn()) {
    return uiConfirm('取消项目全局共享？各班将保留当前项目的副本。', { title: '🌐 取消全局共享', okText: '取消共享' }).then(function(ok) {
      if (!ok) return;
      unshareProjectsGlobal();
      saveData();
      renderProjects();
      renderProjectsDash();
      showToast('已取消全局共享');
    });
  } else {
    return uiConfirm('把项目共享给全局？之后所有班级都共用这一份项目看板（含任务与节点记录）。', { title: '🌐 共享全局', okText: '共享' }).then(function(ok) {
      if (!ok) return;
      shareProjectsGlobal();
      saveData();
      renderProjects();
      renderProjectsDash();
      showToast('已全局共享，切换班级可继续使用');
    });
  }
}

function updateProjectsShareBtn() {
  var sb = document.getElementById('projectsShareBtn');
  if (!sb) return;
  if (globalProjectsOn()) {
    sb.className = 'btn btn-primary';
    sb.innerHTML = '🌐 已全局共享';
    sb.title = '所有班级共用项目看板，点击取消共享';
  } else {
    sb.className = 'btn btn-outline';
    sb.innerHTML = '🌐 共享全局';
    sb.title = '把项目共享给所有班级使用';
  }
}

function projStudentName(id) {
  if (!id) return '';
  var s = curStudents().find(function(x) { return x.id === id; });
  return s ? s.name : '已删除学生';
}

function projProgress(prj) {
  var tasks = prj.tasks || [];
  var done = tasks.filter(function(t) { return t.stage === 'done'; }).length;
  return { total: tasks.length, done: done, pct: tasks.length ? Math.round(done * 100 / tasks.length) : 0 };
}

function projDueInfo(prj) {
  if (!prj.dueDate) return null;
  var today = getDateStr(0);
  var left = Math.round((new Date(prj.dueDate) - new Date(today)) / 86400000);
  if (prj.status === 'done') return { text: '截止 ' + prj.dueDate, cls: '' };
  if (left < 0) return { text: '已逾期 ' + (-left) + ' 天', cls: 'overdue' };
  if (left === 0) return { text: '今天截止', cls: 'soon' };
  if (left <= 3) return { text: '还剩 ' + left + ' 天', cls: 'soon' };
  return { text: '还剩 ' + left + ' 天', cls: '' };
}

/* ---- 项目节点：按日期记录关键进展（完成 / 提交 / 评审等），任务完成会自动补一条 ---- */
function projLogs(prj) {
  if (!prj.logs) prj.logs = [];
  return prj.logs;
}

function projFmtDate(d) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d || ''));
  return m ? parseInt(m[2], 10) + '月' + parseInt(m[3], 10) + '日' : d;
}

function projAddLog(prj, date, text, auto) {
  projLogs(prj).push({ id: uid(), date: date || getDateStr(0), text: text, createdAt: Date.now(), auto: !!auto });
  // 按日期倒序展示，同日新记录在前
  prj.logs.sort(function(a, b) {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return b.createdAt - a.createdAt;
  });
}

function projLatestLog(prj) {
  var logs = prj.logs || [];
  return logs.length ? logs[0] : null;
}

function addProjLog(prjId) {
  var prj = curProjects().find(function(x) { return x.id === prjId; });
  if (!prj) return;
  var text = document.getElementById('projLogText').value.trim();
  if (!text) { showToast('请填写节点内容'); return; }
  var date = document.getElementById('projLogDate').value || getDateStr(0);
  projAddLog(prj, date, text, false);
  saveData();
  renderProjectDetail(prj);
  showToast('已记录节点');
}

function delProjLog(prjId, logId) {
  var prj = curProjects().find(function(x) { return x.id === prjId; });
  if (!prj) return;
  prj.logs = projLogs(prj).filter(function(x) { return x.id !== logId; });
  saveData();
  renderProjectDetail(prj);
}

function renderProjects() {
  var wrap = document.getElementById('projectsBody');
  if (!wrap) return;
  updateProjectsShareBtn();
  if (window._projOpenId) {
    var prj = curProjects().find(function(x) { return x.id === window._projOpenId; });
    if (prj) { renderProjectDetail(prj); return; }
    window._projOpenId = null;
  }
  renderProjectList();
}

function renderProjectList() {
  var wrap = document.getElementById('projectsBody');
  var prjs = curProjects();
  var today = getDateStr(0);
  var active = prjs.filter(function(p) { return p.status !== 'done'; });
  var weekEnd = prjs.filter(function(p) { return p.status !== 'done' && p.dueDate && p.dueDate >= today && p.dueDate <= getDateStr(7); }).length;
  var allTasks = 0, openTasks = 0;
  prjs.forEach(function(p) {
    if (p.status === 'done') return;
    (p.tasks || []).forEach(function(t) { allTasks++; if (t.stage !== 'done') openTasks++; });
  });
  var h = '<div class="stat-grid">'
    + projStatCard('🚀', '进行中项目', active.length, 'accent')
    + projStatCard('📋', '未完成任务', openTasks, 'blue')
    + projStatCard('⏰', '7天内截止', weekEnd, 'orange')
    + projStatCard('✅', '已完成项目', prjs.length - active.length, 'green')
    + '</div>';
  if (!prjs.length) {
    h += '<div class="card empty"><div class="empty-emoji">🚀</div><p>还没有项目，点击右上角新建</p><p style="font-size:12px;color:var(--text3);">适合运动会筹备、文艺汇演、小组课题、班务分工等场景</p></div>';
  } else {
    h += '<div class="proj-grid">';
    prjs.slice().sort(function(a, b) { return (a.status === 'done') - (b.status === 'done'); }).forEach(function(prj) {
      var pg = projProgress(prj);
      var due = projDueInfo(prj);
      var latest = projLatestLog(prj);
      var counts = {};
      PROJ_STAGES.forEach(function(s) { counts[s.key] = (prj.tasks || []).filter(function(t) { return t.stage === s.key; }).length; });
      h += '<div class="card proj-card' + (prj.status === 'done' ? ' proj-done' : '') + '" onclick="openProject(\'' + prj.id + '\')">'
        + '<div class="proj-card-top"><span class="proj-emoji" style="background:' + (prj.color || PROJ_COLORS[0]) + '22;color:' + (prj.color || PROJ_COLORS[0]) + ';">' + (prj.emoji || '🚀') + '</span>'
        + '<div class="proj-card-name">' + esc(prj.name) + '</div>'
        + (prj.status === 'done' ? '<span class="tag" style="background:#22c55e22;color:#16a34a;">已完成</span>' : '')
        + '</div>'
        + (prj.desc ? '<div class="proj-card-desc">' + esc(prj.desc) + '</div>' : '')
        + '<div class="proj-progress"><div class="proj-progress-bar"><div class="proj-progress-fill" style="width:' + pg.pct + '%;background:' + (prj.color || PROJ_COLORS[0]) + ';"></div></div><span>' + pg.done + '/' + pg.total + '</span></div>'
        + (latest ? '<div class="proj-card-log">📍 ' + projFmtDate(latest.date) + ' · ' + esc(latest.text) + '</div>' : '')
        + '<div class="proj-card-foot">'
        + '<span class="proj-stage-chip">待 ' + counts.todo + '</span><span class="proj-stage-chip">进 ' + counts.doing + '</span><span class="proj-stage-chip">成 ' + counts.done + '</span>'
        + (due ? '<span class="proj-due ' + due.cls + '">' + due.text + '</span>' : '')
        + '</div></div>';
    });
    h += '</div>';
  }
  wrap.innerHTML = h;
}

function projStatCard(emoji, label, val) {
  return '<div class="stat-card"><div class="stat-emoji">' + emoji + '</div><div class="stat-num">' + val + '</div><div class="stat-label">' + label + '</div></div>';
}

function openProject(id) {
  window._projOpenId = id;
  renderProjectDetail(curProjects().find(function(x) { return x.id === id; }));
}

function backToProjects() {
  window._projOpenId = null;
  renderProjectList();
}

function renderProjectDetail(prj) {
  var wrap = document.getElementById('projectsBody');
  var pg = projProgress(prj);
  var due = projDueInfo(prj);
  var h = '<div class="proj-detail-head">'
    + '<button class="btn btn-sm btn-outline" onclick="backToProjects()">← 返回</button>'
    + '<span class="proj-emoji" style="background:' + (prj.color || PROJ_COLORS[0]) + '22;color:' + (prj.color || PROJ_COLORS[0]) + ';">' + (prj.emoji || '🚀') + '</span>'
    + '<div class="proj-detail-title"><div class="proj-detail-name">' + esc(prj.name) + '</div>'
    + '<div class="proj-detail-meta">' + pg.done + '/' + pg.total + ' 任务完成'
    + (due ? ' · <span class="proj-due ' + due.cls + '">' + due.text + '</span>' : '')
    + (prj.desc ? ' · ' + esc(prj.desc) : '') + '</div></div>'
    + '<div style="margin-left:auto;display:flex;gap:6px;">'
    + '<button class="btn btn-sm btn-outline" onclick="openProjectModal(\'' + prj.id + '\')">✏ 编辑</button>'
    + '<button class="btn btn-sm btn-accent" onclick="toggleProjectDone(\'' + prj.id + '\')">' + (prj.status === 'done' ? '↺ 重新开启' : '✓ 标记完成') + '</button>'
    + '<button class="btn btn-sm btn-danger" onclick="deleteProject(\'' + prj.id + '\')">🗑</button>'
    + '</div></div>'
    + '<div class="kanban">';
  PROJ_STAGES.forEach(function(st) {
    var tasks = (prj.tasks || []).filter(function(t) { return (t.stage || 'todo') === st.key; });
    h += '<div class="kanban-col" data-stage="' + st.key + '" ondragover="kbDragOver(event)" ondragleave="kbDragLeave(event)" ondrop="kbDrop(event, \'' + prj.id + '\', \'' + st.key + '\')">'
      + '<div class="kanban-col-head"><span>' + st.label + '</span><span class="kanban-count">' + tasks.length + '</span>'
      + '<button class="kanban-add" onclick="openTaskModal(\'' + prj.id + '\', null, \'' + st.key + '\')">＋</button></div>';
    if (!tasks.length) {
      h += '<div class="kanban-empty">拖拽任务到这里<br>或点 ＋ 新建</div>';
    }
    tasks.forEach(function(t) {
      var pri = PROJ_PRIORITY[t.priority || 'mid'];
      var od = t.due && t.due < getDateStr(0) && t.stage !== 'done';
      h += '<div class="kanban-task" draggable="true" data-task-id="' + t.id + '" onclick="openTaskModal(\'' + prj.id + '\', \'' + t.id + '\', null)" ondragstart="kbDragStart(event)" ondragend="kbDragEnd(event)">'
        + '<div class="kb-task-pri" style="background:' + pri.color + ';" title="优先级：' + pri.label + '"></div>'
        + '<div class="kb-task-title' + (t.stage === 'done' ? ' kb-done' : '') + '">' + esc(t.title) + '</div>'
        + '<div class="kb-task-meta">'
        + (t.assignee ? '<span>👤 ' + esc(projStudentName(t.assignee)) + '</span>' : '')
        + (t.due ? '<span class="' + (od ? 'proj-due overdue' : '') + '">📅 ' + t.due + '</span>' : '')
        + '</div></div>';
    });
    h += '</div>';
  });
  h += '</div>';
  // 项目节点时间线
  var logs = projLogs(prj);
  h += '<div class="card proj-log-card"><div class="card-title"><span class="ct-left"><span class="ct-emoji">📍</span>项目节点</span><span class="card-hint">记录关键进展：完成了什么 / 提交了什么 · 任务拖入「已完成」会自动记录</span></div>'
    + '<div class="proj-log-add"><input type="date" id="projLogDate" value="' + getDateStr(0) + '"><input type="text" id="projLogText" placeholder="如：完成了节目单设计 / 提交了场地申请" onkeydown="if(event.key===\'Enter\'){addProjLog(\'' + prj.id + '\');}"><button class="btn btn-sm btn-primary" onclick="addProjLog(\'' + prj.id + '\')">＋ 记录节点</button></div>';
  if (!logs.length) {
    h += '<div class="kanban-empty" style="padding:16px;">还没有节点记录，把完成的任务拖入「已完成」，或在上方手动记录</div>';
  } else {
    h += '<div class="proj-log-list">';
    logs.forEach(function(l) {
      h += '<div class="proj-log-item"><span class="proj-log-dot" style="background:' + (prj.color || PROJ_COLORS[0]) + ';"></span>'
        + '<span class="proj-log-date">' + projFmtDate(l.date) + '</span>'
        + '<span class="proj-log-text">' + esc(l.text) + '</span>'
        + '<button class="proj-log-del" onclick="delProjLog(\'' + prj.id + '\', \'' + l.id + '\')" title="删除节点">✕</button></div>';
    });
    h += '</div>';
  }
  h += '</div>';
  wrap.innerHTML = h;
}

/* ---- 看板拖拽 ---- */
var _kbDragId = null;

function kbDragStart(e) {
  _kbDragId = e.currentTarget.dataset.taskId;
  e.currentTarget.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
  try { e.dataTransfer.setData('text/plain', _kbDragId); } catch (err) {}
}

function kbDragEnd(e) {
  e.currentTarget.classList.remove('dragging');
  document.querySelectorAll('.kanban-col.drag-over').forEach(function(c) { c.classList.remove('drag-over'); });
}

function kbDragOver(e) {
  e.preventDefault();
  e.currentTarget.classList.add('drag-over');
}

function kbDragLeave(e) {
  e.currentTarget.classList.remove('drag-over');
}

function kbDrop(e, prjId, stage) {
  e.preventDefault();
  e.currentTarget.classList.remove('drag-over');
  if (!_kbDragId) return;
  var prj = curProjects().find(function(x) { return x.id === prjId; });
  if (!prj) return;
  var t = (prj.tasks || []).find(function(x) { return x.id === _kbDragId; });
  if (!t || t.stage === stage) return;
  var prev = t.stage;
  t.stage = stage;
  t.doneAt = stage === 'done' ? getDateStr(0) : '';
  if (stage === 'done' && prev !== 'done') projAddLog(prj, getDateStr(0), '完成了「' + t.title + '」', true);
  _kbDragId = null;
  saveData();
  renderProjects();
  renderProjectsDash();
  if (stage === 'done') showToast('任务完成 🎉');
}

/* ---- 项目弹窗 ---- */
function openProjectModal(id) {
  window._projEditingId = id || null;
  var p = id ? curProjects().find(function(x) { return x.id === id; }) : null;
  var emojiBtns = PROJ_EMOJIS.map(function(e) {
    return '<button type="button" class="proj-emoji-btn' + (p && p.emoji === e ? ' active' : '') + '" data-emoji="' + e + '" onclick="pickProjEmoji(this)">' + e + '</button>';
  }).join('');
  var colorBtns = PROJ_COLORS.map(function(c) {
    return '<button type="button" class="proj-color-btn' + (p && p.color === c ? ' active' : '') + '" data-color="' + c + '" style="background:' + c + ';" onclick="pickProjColor(this)"></button>';
  }).join('');
  var h = '<h3>🚀 ' + (id ? '编辑项目' : '新建项目') + '</h3>'
    + '<div class="form-group"><label>项目名称</label><input type="text" id="f_prj_name" value="' + esc(p ? p.name : '') + '" placeholder="如：元旦文艺汇演筹备"></div>'
    + '<div class="form-group"><label>项目描述（可选）</label><input type="text" id="f_prj_desc" value="' + esc(p ? p.desc : '') + '" placeholder="一句话说明目标"></div>'
    + '<div class="form-row"><div class="form-group"><label>截止日期（可选，到期会发系统通知）</label><input type="date" id="f_prj_due" value="' + (p && p.dueDate ? p.dueDate : '') + '"></div></div>'
    + '<div class="form-group"><label>图标</label><div class="proj-emoji-row" id="projEmojiRow">' + emojiBtns + '</div></div>'
    + '<div class="form-group"><label>主题色</label><div class="proj-color-row" id="projColorRow">' + colorBtns + '</div></div>'
    + '<div class="modal-actions"><button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="saveProject()">保存</button></div>';
  openModal(h);
}

function pickProjEmoji(btn) {
  document.querySelectorAll('.proj-emoji-btn').forEach(function(b) { b.classList.remove('active'); });
  btn.classList.add('active');
}

function pickProjColor(btn) {
  document.querySelectorAll('.proj-color-btn').forEach(function(b) { b.classList.remove('active'); });
  btn.classList.add('active');
}

function saveProject() {
  var name = document.getElementById('f_prj_name').value.trim();
  if (!name) { showToast('请输入项目名称'); return; }
  var emoji = (document.querySelector('.proj-emoji-btn.active') || {}).dataset ? document.querySelector('.proj-emoji-btn.active').dataset.emoji : PROJ_EMOJIS[0];
  var color = (document.querySelector('.proj-color-btn.active') || {}).dataset ? document.querySelector('.proj-color-btn.active').dataset.color : PROJ_COLORS[0];
  var id = window._projEditingId;
  if (id) {
    var p = curProjects().find(function(x) { return x.id === id; });
    if (p) Object.assign(p, { name: name, desc: document.getElementById('f_prj_desc').value.trim(), dueDate: document.getElementById('f_prj_due').value, emoji: emoji, color: color });
  } else {
    curProjects().push({
      id: uid(), name: name, desc: document.getElementById('f_prj_desc').value.trim(),
      dueDate: document.getElementById('f_prj_due').value,
      emoji: emoji, color: color, status: 'active', createdAt: getDateStr(0), tasks: []
    });
  }
  window._projEditingId = null;
  saveData(); closeModal();
  renderProjects(); renderProjectsDash();
  showToast(id ? '项目已更新' : '项目已创建');
}

function toggleProjectDone(id) {
  var p = curProjects().find(function(x) { return x.id === id; });
  if (!p) return;
  p.status = p.status === 'done' ? 'active' : 'done';
  saveData(); renderProjects(); renderProjectsDash();
  showToast(p.status === 'done' ? '项目已完成 🎉' : '项目已重新开启');
}

function deleteProject(id) {
  uiConfirm('确认删除该项目？项目下的任务会一并删除。', { title: '🗑 删除项目', danger: true, okText: '删除' }).then(function(ok) {
    if (!ok) return;
    var arr = curProjects();
    var idx = arr.findIndex(function(x) { return x.id === id; });
    if (idx >= 0) arr.splice(idx, 1);
    window._projOpenId = null;
    saveData(); renderProjects(); renderProjectsDash();
    showToast('项目已删除');
  });
}

/* ---- 任务弹窗 ---- */
function openTaskModal(prjId, taskId, stage) {
  window._taskCtx = { prjId: prjId, taskId: taskId || null, stage: stage || 'todo' };
  var prj = curProjects().find(function(x) { return x.id === prjId; });
  if (!prj) return;
  var t = taskId ? (prj.tasks || []).find(function(x) { return x.id === taskId; }) : null;
  var stuOpts = '<option value="">— 不指定 —</option>' + curStudents().map(function(s) {
    return '<option value="' + s.id + '"' + (t && t.assignee === s.id ? ' selected' : '') + '>' + esc(s.name) + '</option>';
  }).join('');
  var stageOpts = PROJ_STAGES.map(function(s) {
    return '<option value="' + s.key + '"' + (t && t.stage === s.key || !t && stage === s.key ? ' selected' : '') + '>' + s.label + '</option>';
  }).join('');
  var priOpts = Object.keys(PROJ_PRIORITY).map(function(k) {
    return '<option value="' + k + '"' + ((t ? t.priority : 'mid') === k ? ' selected' : '') + '>' + PROJ_PRIORITY[k].label + '</option>';
  }).join('');
  var h = '<h3>📋 ' + (taskId ? '编辑任务' : '新建任务') + '</h3>'
    + '<div class="form-group"><label>任务内容</label><input type="text" id="f_task_title" value="' + esc(t ? t.title : '') + '" placeholder="如：设计节目单"></div>'
    + '<div class="form-row"><div class="form-group"><label>负责人（来自学生名册）</label><select id="f_task_assignee">' + stuOpts + '</select></div>'
    + '<div class="form-group"><label>截止日期</label><input type="date" id="f_task_due" value="' + (t && t.due ? t.due : '') + '"></div></div>'
    + '<div class="form-row"><div class="form-group"><label>优先级</label><select id="f_task_pri">' + priOpts + '</select></div>'
    + '<div class="form-group"><label>所在阶段</label><select id="f_task_stage">' + stageOpts + '</select></div></div>'
    + '<div class="form-group"><label>备注（可选）</label><input type="text" id="f_task_note" value="' + esc(t ? t.note : '') + '"></div>'
    + '<div class="modal-actions">'
    + (taskId ? '<button class="btn btn-danger" onclick="deleteTask()">删除</button>' : '')
    + '<button class="btn" onclick="closeModal()">取消</button>'
    + '<button class="btn btn-primary" onclick="saveTask()">保存</button></div>';
  openModal(h);
}

function saveTask() {
  var ctx = window._taskCtx;
  var prj = curProjects().find(function(x) { return x.id === ctx.prjId; });
  if (!prj) return;
  var title = document.getElementById('f_task_title').value.trim();
  if (!title) { showToast('请输入任务内容'); return; }
  if (!prj.tasks) prj.tasks = [];
  var d = {
    title: title,
    assignee: document.getElementById('f_task_assignee').value,
    due: document.getElementById('f_task_due').value,
    priority: document.getElementById('f_task_pri').value,
    stage: document.getElementById('f_task_stage').value,
    note: document.getElementById('f_task_note').value.trim()
  };
  if (ctx.taskId) {
    var t = prj.tasks.find(function(x) { return x.id === ctx.taskId; });
    if (t) {
      var prevStage = t.stage;
      Object.assign(t, d, { doneAt: d.stage === 'done' ? (t.doneAt || getDateStr(0)) : '' });
      if (d.stage === 'done' && prevStage !== 'done') projAddLog(prj, getDateStr(0), '完成了「' + t.title + '」', true);
    }
  } else {
    d.id = uid();
    d.createdAt = getDateStr(0);
    d.doneAt = d.stage === 'done' ? getDateStr(0) : '';
    prj.tasks.push(d);
  }
  window._taskCtx = null;
  saveData(); closeModal();
  renderProjects(); renderProjectsDash();
}

function deleteTask() {
  var ctx = window._taskCtx;
  var prj = curProjects().find(function(x) { return x.id === ctx.prjId; });
  if (prj) prj.tasks = (prj.tasks || []).filter(function(x) { return x.id !== ctx.taskId; });
  window._taskCtx = null;
  saveData(); closeModal();
  renderProjects(); renderProjectsDash();
  showToast('任务已删除');
}

/* ---- 数据看板联动：进行中项目的进度速览 ---- */
function renderProjectsDash() {
  var el = document.getElementById('dashProjects');
  if (!el) return;
  var active = curProjects().filter(function(p) { return p.status !== 'done'; });
  if (!active.length) { el.innerHTML = ''; return; }
  var h = '<div class="card clickable" onclick="dashGo(\'projects\')"><div class="card-title"><span class="ct-left"><span class="ct-emoji">🚀</span>项目进度</span><span style="margin-left:auto;font-size:11px;color:var(--text3);">' + active.length + ' 个进行中 · 点击进入项目管理器</span></div><div class="dash-proj-grid">';
  active.slice(0, 6).forEach(function(p) {
    var pg = projProgress(p);
    var due = projDueInfo(p);
    h += '<div class="dash-proj-item"><div class="dash-proj-name">' + (p.emoji || '🚀') + ' ' + esc(p.name) + (due ? '<span class="proj-due ' + due.cls + '" style="margin-left:auto;">' + due.text + '</span>' : '') + '</div>'
      + '<div class="proj-progress"><div class="proj-progress-bar"><div class="proj-progress-fill" style="width:' + pg.pct + '%;background:' + (p.color || PROJ_COLORS[0]) + ';"></div></div><span>' + pg.pct + '%</span></div></div>';
  });
  h += '</div></div>';
  el.innerHTML = h;
}
