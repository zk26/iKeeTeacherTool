/* 统一通知调度器：课表上课提醒 · 作业截止提醒 · 班级事务提醒
   全部受「设置 → 系统通知」总开关控制，开关关闭时不产生任何提醒。 */

var _notifyTimer = null;
var _notifiedKeys = null; // { '2026-12-10|key': 1 }

function notifiedToday() {
  var today = getDateStr(0);
  if (!_notifiedKeys || _notifiedKeys.date !== today) _notifiedKeys = { date: today, seen: {} };
  return _notifiedKeys.seen;
}

function notifyOnce(key, title, body) {
  if (!settingsNotifyEnabled()) return;
  var seen = notifiedToday();
  var full = getDateStr(0) + '|' + key;
  if (seen[full]) return;
  seen[full] = 1;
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

function checkTimetableRemind() {
  var tt = curTT();
  if (!tt.periods || !tt.periods.length) return;
  var dayKeys = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  var dk = dayKeys[new Date().getDay()];
  if (dk === 'sat' || dk === 'sun') return;
  var nm = nowMinutes();
  tt.periods.forEach(function(p, i) {
    var start = parsePeriodStart(p.time);
    if (start === null) return;
    var course = p.dayTime && p.dayTime[dk];
    if (!course) return;
    // 提前 5 分钟提醒上课
    if (nm === start - 5) {
      notifyOnce('tt-' + i, '📚 上课提醒', p.label + '「' + course + '」将在 5 分钟后开始（' + p.time + '）');
    }
  });
}

function checkHomeworkRemind() {
  var today = getDateStr(0);
  var nm = nowMinutes();
  curClass().homework.forEach(function(h) {
    if (h.dueDate !== today) return;
    var start = parsePeriodStart(h.notifyTime);
    if (start === null) return;
    if (nm === start) {
      notifyOnce('hw-' + h.id, '📝 作业提醒', '作业「' + h.title + '」今天截止（' + h.subject + '）');
    }
  });
}

function checkTodoRemind() {
  var today = getDateStr(0);
  var nm = nowMinutes();
  curClass().todos.forEach(function(t) {
    if (t.done) return;
    var start = null;
    if (t.notifyTime) start = parsePeriodStart(t.notifyTime);
    if (start === null && t.dueDate === today) {
      // 没有指定通知时间且今天到期：当天 8:00 提醒
      start = 8 * 60;
    }
    if (start === null) return;
    if (nm === start) {
      notifyOnce('todo-' + t.id, '📋 班级事务提醒', '待办「' + t.title + '」' + (t.dueDate === today ? '今天到期' : '需要处理'));
    }
  });
}

function notifyTick() {
  try {
    if (typeof db !== 'undefined' && db && db.classes && curClass()) {
      checkTimetableRemind();
      checkHomeworkRemind();
      checkTodoRemind();
    }
  } catch (e) { /* 数据尚未就绪时忽略 */ }
}

function startNotifyScheduler() {
  if (_notifyTimer) clearInterval(_notifyTimer);
  _notifyTimer = setInterval(notifyTick, 30000);
  setTimeout(notifyTick, 3000);
}
