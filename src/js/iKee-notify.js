/* 统一通知调度器：课表上课提醒 · 作业截止提醒 · 班级事务提醒 · 项目截止提醒
   受「设置 → 系统通知」总开关控制，总开关关闭时不产生任何提醒；
   各类提醒还可在设置中单独开关。
   提醒按日去重，防止重复通知。 */

var _notifyTimer = null;
var _notifiedKeys = null; // { date: '2026-12-10', seen: { 'key': 1 } }
var _lastNotifyMinute = null; // 上一轮 tick 的分钟数，用于跨窗口补报（定时器被节流也不漏报）

function notifiedToday() {
  var today = getDateStr(0);
  if (!_notifiedKeys || _notifiedKeys.date !== today) _notifiedKeys = { date: today, seen: {} };
  return _notifiedKeys.seen;
}

function settingsNotifyTypeOn(type) {
  var t = APP_SETTINGS.notifyTypes;
  return !t || t[type] !== false;
}

function notifyOnce(key, title, body, type) {
  if (!settingsNotifyEnabled()) return;
  if (type && !settingsNotifyTypeOn(type)) return;
  var seen = notifiedToday();
  if (seen[key]) return;
  seen[key] = 1;
  try {
    new Notification(title, { body: body, silent: false });
  } catch (e) { /* 通知不可用时静默跳过 */ }
}

function parsePeriodStart(time) {
  if (!time) return null;
  var m = String(time).match(/(\d{1,2})\s*[:：]\s*(\d{2})/);
  if (!m) return null;
  var h = parseInt(m[1], 10), mm = parseInt(m[2], 10);
  if (h > 23 || mm > 59) return null;
  return h * 60 + mm;
}

function nowMinutes() {
  var d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}

/* 目标分钟 target 是否落在上一轮 tick 与本轮 tick 之间：
   窗口匹配替代「恰好相等」比较，应用最小化被节流或卡顿超过 1 分钟也不会漏报 */
function minuteCrossed(target, nm) {
  if (_lastNotifyMinute === null) return false;
  return target > _lastNotifyMinute && target <= nm;
}

function checkTimetableRemind(nm) {
  var tt = curTT();
  if (!tt.periods || !tt.periods.length) return;
  var dayKeys = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  var dk = dayKeys[new Date().getDay()];
  tt.periods.forEach(function(p, i) {
    var start = parsePeriodStart(p.time);
    if (start === null) return;
    var course = p.dayTime && p.dayTime[dk];
    if (!course) return;
    var label = p.label + '「' + course + '」（' + p.time + '）';
    // 提前 5 分钟提醒上课
    if (minuteCrossed(start - 5, nm)) {
      notifyOnce('tt-pre-' + i, '📚 上课提醒', label + ' 将在 5 分钟后开始', 'timetable');
    }
    // 准点开课提醒
    if (minuteCrossed(start, nm)) {
      notifyOnce('tt-go-' + i, '🔔 开始上课', label + ' 现在开始', 'timetable');
    }
  });
}

function checkHomeworkRemind(nm) {
  var today = getDateStr(0);
  curClass().homework.forEach(function(h) {
    if (h.dueDate !== today) return;
    var start = parsePeriodStart(h.notifyTime);
    if (start === null) return;
    if (minuteCrossed(start, nm)) {
      notifyOnce('hw-' + h.id, '📝 作业提醒', '作业「' + h.title + '」今天截止（' + h.subject + '）', 'homework');
    }
  });
}

function checkTodoRemind(nm) {
  var today = getDateStr(0);
  curTodos().forEach(function(t) {
    if (t.done) return;
    var start = null;
    if (t.notifyTime) start = parsePeriodStart(t.notifyTime);
    if (start === null && t.dueDate === today) {
      // 没有指定通知时间且今天到期：当天 8:00 提醒
      start = 8 * 60;
    }
    if (start === null) return;
    if (minuteCrossed(start, nm)) {
      notifyOnce('todo-' + t.id, '📋 班级事务提醒', '待办「' + t.title + '」' + (t.dueDate === today ? '今天到期' : '需要处理'), 'todo');
    }
  });
}

/* 项目提醒：任务今天截止 8:00 提醒；项目整体截止前 3 天与当天提醒 */
function checkProjectRemind(nm) {
  var cls = curClass();
  if (!cls.projects || !cls.projects.length) return;
  var today = getDateStr(0);
  var d3 = getDateStr(-3);
  cls.projects.forEach(function(prj) {
    if (prj.status === 'archived') return;
    var left = prj.dueDate ? Math.round((new Date(prj.dueDate) - new Date(today)) / 86400000) : null;
    if (left !== null && (left === 0 || left === 3) && minuteCrossed(8 * 60, nm)) {
      notifyOnce('prj-' + prj.id + '-' + left, '🚀 项目提醒',
        '项目「' + prj.name + '」' + (left === 0 ? '今天截止' : '还有 3 天截止'), 'project');
    }
    (prj.tasks || []).forEach(function(t) {
      if (t.stage === 'done' || t.due !== today) return;
      if (minuteCrossed(8 * 60, nm)) {
        notifyOnce('prjtask-' + t.id, '🚀 项目任务提醒', '「' + prj.name + '」任务「' + t.title + '」今天截止', 'project');
      }
    });
  });
}

function notifyTick() {
  try {
    if (typeof db !== 'undefined' && db && db.classes && curClass()) {
      var nm = nowMinutes();
      checkTimetableRemind(nm);
      checkHomeworkRemind(nm);
      checkTodoRemind(nm);
      checkProjectRemind(nm);
      _lastNotifyMinute = nm;
    }
  } catch (e) { /* 数据尚未就绪时忽略 */ }
}

function startNotifyScheduler() {
  if (_notifyTimer) clearInterval(_notifyTimer);
  _notifyTimer = setInterval(notifyTick, 30000);
  setTimeout(notifyTick, 3000);
}
