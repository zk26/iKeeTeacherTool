/* 作业管理：科目可自定义（含「其他」）· 可与 WPS 表单联动 */

var DEFAULT_SUBJECTS = ['语文', '数学', '英语', '物理', '化学', '生物', '历史', '地理', '政治', '体育', '音乐', '美术', '信息技术', '科学', '其他'];

function subjects() {
  if (!db.subjects || !db.subjects.length) db.subjects = DEFAULT_SUBJECTS.slice();
  return db.subjects;
}

function renderHomework() {
  var l = document.getElementById('hwList');
  if (!curHw().length) {
    l.innerHTML = '<div class="card empty"><div class="empty-emoji">📝</div><p>暂无作业，点击右上角发布</p></div>';
    return;
  }
  var t = getDateStr(0), tasks = (db.tasks || []);
  l.innerHTML = curHw().slice().reverse().map(function(h) {
    var s = Object.keys(h.submissions || {}).filter(function(k) { return h.submissions[k]; }).length;
    var t2 = curStudents().length, r = t2 > 0 ? Math.round(s / t2 * 100) : 0, od = h.dueDate < t && r < 100;
    var task = h.taskId ? tasks.find(function(x) { return x.id === h.taskId; }) : null;
    var link = task
      ? '<div class="hw-link">📡 已关联表单：<b>' + esc(task.name) + '</b> · 已收 ' + (task.records || []).length + ' 条'
        + '<button class="btn btn-sm btn-outline" onclick="openHwForm(\'' + h.id + '\')">↗ 打开表单</button>'
        + '<button class="btn btn-sm btn-accent" onclick="syncHwFromTask(\'' + h.id + '\')">🔄 同步提交</button></div>'
      : '';
    return '<div class="card"><div class="hw-item"><div class="hw-info"><div class="hw-title">📄 ' + esc(h.title) + '</div>'
      + '<div class="hw-meta">' + esc(h.subject) + ' · 布置：' + esc(h.date) + ' · 截止：' + esc(h.dueDate) + (od ? ' · <span style="color:var(--accent2);">已逾期</span>' : '') + '</div>'
      + link + '</div>'
      + '<div class="hw-progress"><div class="hw-progress-bar"><div class="hw-progress-fill" style="width:' + r + '%"></div></div><span>' + s + '/' + t2 + ' (' + r + '%)</span></div>'
      + '<div style="display:flex;gap:6px;"><button class="btn btn-sm" onclick="editHw(\'' + h.id + '\')">编辑</button><button class="btn btn-sm btn-danger" onclick="deleteHw(\'' + h.id + '\')">删除</button></div></div></div>';
  }).join('');
}

function openHwModal(id) {
  window._hwEditingId = id || null;
  var h = id ? curHw().find(function(x) { return x.id === id; }) : null;
  var subs = subjects();
  var cur = h ? h.subject : subs[0];
  var isCustom = subs.indexOf(cur) < 0;
  var opts = subs.map(function(s) { return '<option' + (s === cur ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('')
    + '<option value="__custom__"' + (isCustom ? ' selected' : '') + '>自定义…</option>';
  var tasks = db.tasks || [];
  var taskOpts = '<option value="">— 不关联 —</option>' + tasks.map(function(x) {
    return '<option value="' + x.id + '"' + (h && h.taskId === x.id ? ' selected' : '') + '>' + esc(x.name) + '（' + esc(x.source) + '）</option>';
  }).join('');
  var h2 = '<h3>📝 ' + (id ? '编辑作业' : '发布作业') + '</h3>'
    + '<div class="form-group"><label>作业标题</label><input type="text" id="f_hw_title" value="' + esc(h ? h.title : '') + '"></div>'
    + '<div class="form-row"><div class="form-group"><label>科目 <button class="btn btn-sm btn-outline" style="margin-left:6px;" onclick="openSubjectManager()">管理科目</button></label>'
    + '<select id="f_hw_subject" onchange="onHwSubjectChange()">' + opts + '</select></div>'
    + '<div class="form-group"><label>布置日期</label><input type="date" id="f_hw_date" value="' + (h ? h.date : getDateStr(0)) + '"></div></div>'
    + '<div class="form-group" id="f_hw_custom_wrap" style="display:' + (isCustom ? 'block' : 'none') + ';"><label>自定义科目名称</label><input type="text" id="f_hw_subject_custom" value="' + esc(isCustom ? cur : '') + '" placeholder="如：通用技术"></div>'
    + '<div class="form-group"><label>截止日期</label><input type="date" id="f_hw_due" value="' + (h ? h.dueDate : getDateStr(2)) + '"></div>'
    + '<div class="form-group"><label>截止提醒时间（可选，需开启设置中的系统通知）</label><input type="time" id="f_hw_notify" value="' + (h && h.notifyTime ? h.notifyTime : '') + '"></div>'
    + '<div class="form-group"><label>关联 WPS 表单 / 推送任务（可选）</label><select id="f_hw_task">' + taskOpts + '</select>'
    + '<div style="font-size:11px;color:var(--text3);margin-top:4px;">在「推送服务 → 接受」中收到的表单任务会出现在这里，关联后可一键打开表单并同步提交情况。</div></div>'
    + '<div class="modal-actions"><button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="saveHw(' + (id ? '\'' + id + '\'' : 'null') + ')">保存</button></div>';
  openModal(h2);
}

function onHwSubjectChange() {
  var v = document.getElementById('f_hw_subject').value;
  document.getElementById('f_hw_custom_wrap').style.display = v === '__custom__' ? 'block' : 'none';
}

function saveHw(id) {
  var t = document.getElementById('f_hw_title').value.trim();
  if (!t) { showToast('请输入作业标题'); return; }
  var sub = document.getElementById('f_hw_subject').value;
  if (sub === '__custom__') {
    sub = document.getElementById('f_hw_subject_custom').value.trim();
    if (!sub) { showToast('请输入自定义科目名称'); return; }
    if (subjects().indexOf(sub) < 0) { db.subjects.push(sub); }
  }
  var d = {
    title: t, subject: sub,
    date: document.getElementById('f_hw_date').value,
    dueDate: document.getElementById('f_hw_due').value,
    notifyTime: document.getElementById('f_hw_notify').value || '',
    taskId: document.getElementById('f_hw_task').value
  };
  if (id) {
    var old = curHw().find(function(x) { return x.id === id; });
    d.submissions = old.submissions;
    Object.assign(old, d);
  } else {
    d.id = uid();
    d.submissions = {};
    curStudents().forEach(function(s) { d.submissions[s.id] = false; });
    curClass().homework.push(d);
  }
  saveData(); closeModal(); renderHomework(); showToast('保存成功');
}

function openSubjectManager() {
  var h = '<h3>📚 管理科目</h3><div id="subjList" style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:14px;">'
    + subjects().map(function(s) {
      return '<span class="subj-chip">' + esc(s) + '<button onclick="removeSubject(\'' + esc(s).replace(/'/g, "\\'") + '\')">✕</button></span>';
    }).join('')
    + '</div><div class="form-row"><div class="form-group" style="flex:1;"><label>新增科目</label><input type="text" id="f_newsubj" placeholder="如：通用技术"></div>'
    + '<div class="form-group" style="flex:0 0 auto;align-self:flex-end;"><button class="btn btn-accent" onclick="addSubject()">添加</button></div></div>'
    + '<div class="modal-actions"><button class="btn btn-primary" onclick="closeModal();openHwModal(window._hwEditingId)">完成</button></div>';
  openModal(h);
}

function addSubject() {
  var n = document.getElementById('f_newsubj').value.trim();
  if (!n) { showToast('请输入科目名称'); return; }
  if (subjects().indexOf(n) >= 0) { showToast('该科目已存在'); return; }
  db.subjects.push(n);
  saveData(); openSubjectManager(); showToast('已添加');
}

function removeSubject(name) {
  if (subjects().length <= 1) { showToast('至少保留一个科目'); return; }
  db.subjects = subjects().filter(function(s) { return s !== name; });
  saveData(); openSubjectManager();
}

function openHwForm(hwId) {
  var h = curHw().find(function(x) { return x.id === hwId; });
  if (!h || !h.taskId) return;
  var task = (db.tasks || []).find(function(x) { return x.id === h.taskId; });
  if (!task || !task.formUrl) { showToast('该任务没有配置表单地址'); return; }
  openExternalUrl(task.formUrl);
}

function syncHwFromTask(hwId) {
  var h = curHw().find(function(x) { return x.id === hwId; });
  if (!h || !h.taskId) return;
  var task = (db.tasks || []).find(function(x) { return x.id === h.taskId; });
  if (!task) { showToast('找不到关联的任务'); return; }
  var students = curStudents(), hit = 0;
  (task.records || []).forEach(function(rec) {
    var vals = Object.keys(rec).map(function(k) { return String(rec[k] == null ? '' : rec[k]).trim(); });
    var st = students.find(function(s) { return vals.indexOf(s.name) >= 0; });
    if (st) { h.submissions[st.id] = true; hit++; }
  });
  saveData(); renderHomework();
  showToast('已同步，匹配到 ' + hit + ' 名学生');
}
