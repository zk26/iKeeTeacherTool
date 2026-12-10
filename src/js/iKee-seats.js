/* 座位表：支持多张座位表；每张可选 标准网格 / 小组 / 多列对坐 / 自定义拖拽 */

var SEAT_DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
var SEAT_ARROW = { N: '↑', NE: '↗', E: '→', SE: '↘', S: '↓', SW: '↙', W: '←', NW: '↖' };
var SEAT_DIR_NAME = { N: '面朝讲台', NE: '面朝右前', E: '面朝右', SE: '面朝右后', S: '面朝后方', SW: '面朝左后', W: '面朝左', NW: '面朝左前' };
var SEAT_W = 124, SEAT_H = 98;

function emptySeatModes() {
  return {
    normal: { rows: 6, cols: 8, labels: {}, assignments: {} },
    group: { rows: 6, cols: 8, groupSize: 4, labels: {}, assignments: {} },
    facing: { rows: 6, cols: 4, facingCols: 4, labels: {}, assignments: {} },
    custom: { items: [], assignments: {}, inited: false }
  };
}

function seatMode() { return document.getElementById('seatMode').value; }

function curSeatPlan() {
  var cls = curClass();
  if (!cls.seatPlans || !cls.seatPlans.length) {
    cls.seatPlans = [{ id: uid(), name: '座位表 1', seats: { modes: emptySeatModes() } }];
    cls.seatPlanId = cls.seatPlans[0].id;
  }
  var p = cls.seatPlans.find(function(x) { return x.id === cls.seatPlanId; });
  if (!p) { p = cls.seatPlans[0]; cls.seatPlanId = p.id; }
  if (!p.seats) p.seats = {};
  if (!p.seats.modes) p.seats.modes = emptySeatModes();
  ['normal', 'group', 'facing', 'custom'].forEach(function(m) {
    if (!p.seats.modes[m]) p.seats.modes[m] = emptySeatModes()[m];
  });
  return p;
}

function renderSeatPlanSelector() {
  var sel = document.getElementById('seatPlanSelect');
  if (!sel) return;
  var cls = curClass();
  sel.innerHTML = cls.seatPlans.map(function(p) {
    return '<option value="' + p.id + '"' + (p.id === cls.seatPlanId ? ' selected' : '') + '>' + esc(p.name) + '</option>';
  }).join('');
}

function switchSeatPlan(id) {
  curClass().seatPlanId = id;
  saveData();
  onSeatModeChange();
  showToast('已切换到：' + esc(curSeatPlan().name));
}

function newSeatPlan() {
  openModal('<h3>🪑 新建座位表</h3><div class="form-group"><label>名称</label><input type="text" id="f_seatplan" placeholder="如：期中考试座位"></div><div class="modal-actions"><button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="doNewSeatPlan()">创建</button></div>');
  setTimeout(function() { var i = document.getElementById('f_seatplan'); if (i) i.focus(); }, 50);
}

function doNewSeatPlan() {
  var n = document.getElementById('f_seatplan').value.trim();
  if (!n) { showToast('请输入名称'); return; }
  var cls = curClass();
  var p = { id: uid(), name: n, seats: { modes: emptySeatModes() } };
  cls.seatPlans.push(p);
  cls.seatPlanId = p.id;
  saveData(); closeModal(); onSeatModeChange(); showToast('座位表已创建');
}

function renameSeatPlan() {
  var p = curSeatPlan();
  openModal('<h3>✏ 重命名座位表</h3><div class="form-group"><label>名称</label><input type="text" id="f_seatplan" value="' + esc(p.name) + '"></div><div class="modal-actions"><button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="doRenameSeatPlan()">保存</button></div>');
}

function doRenameSeatPlan() {
  var n = document.getElementById('f_seatplan').value.trim();
  if (!n) { showToast('请输入名称'); return; }
  curSeatPlan().name = n;
  saveData(); closeModal(); renderSeatPlanSelector(); showToast('已重命名');
}

function deleteSeatPlan() {
  var cls = curClass();
  if (cls.seatPlans.length <= 1) { showToast('至少保留一张座位表'); return; }
  uiConfirm('删除「' + curSeatPlan().name + '」？其中的座位安排会一并删除。', { title: '🗑 删除座位表', danger: true, okText: '删除' }).then(function(ok) {
    if (!ok) return;
    cls.seatPlans = cls.seatPlans.filter(function(x) { return x.id !== cls.seatPlanId; });
    cls.seatPlanId = cls.seatPlans[0].id;
    saveData(); onSeatModeChange(); showToast('已删除');
  });
}

function onSeatModeChange() {
  var m = seatMode();
  var show = function(id, on) { var el = document.getElementById(id); if (el) el.style.display = on ? 'flex' : 'none'; };
  show('seatRowsWrap', m === 'normal' || m === 'facing');
  show('seatColsWrap', m === 'normal');
  show('seatFacingColsWrap', m === 'facing');
  show('seatGroupSizeWrap', m === 'group');
  show('seatCustomWrap', m === 'custom');
  renderSeats();
}

function getSeatConfig() {
  var m = seatMode(), p = curSeatPlan();
  var r = parseInt(document.getElementById('seatRows').value) || 6;
  var c = parseInt(document.getElementById('seatCols').value) || 8;
  var gs = parseInt(document.getElementById('seatGroupSize').value) || 4;
  var fc = parseInt(document.getElementById('seatFacingCols').value) || 4;
  var cfg = p.seats.modes[m];
  if (!cfg.assignments) cfg.assignments = {};
  if (!cfg.labels) cfg.labels = {};
  if (m === 'custom') {
    if (!cfg.items) cfg.items = [];
    if (!cfg.inited && !cfg.items.length) { seedCustomSeats(cfg); cfg.inited = true; }
  } else {
    cfg.rows = r; cfg.cols = c;
    if (m === 'group') cfg.groupSize = gs;
    if (m === 'facing') cfg.facingCols = fc;
  }
  return cfg;
}

function seedCustomSeats(cfg) {
  cfg.items = [];
  for (var i = 0; i < 10; i++) {
    cfg.items.push({ id: 'c' + (i + 1), x: 20 + (i % 5) * (SEAT_W + 24), y: 20 + Math.floor(i / 5) * (SEAT_H + 40), dir: 'N', label: '' });
  }
}

function genLabel(m, r, c, g, s) {
  if (m === 'normal') return (r + 1) + '-' + (c + 1);
  if (m === 'group') return 'G' + (g + 1) + '-' + (s + 1);
  if (m === 'facing') return (r + 1) + '排' + (c + 1) + '列';
  return (r + 1) + '-' + (c + 1);
}

function renderSeats() {
  var m = seatMode(), cfg = getSeatConfig(), c = document.getElementById('seatsContainer');
  renderSeatPlanSelector();
  if (m === 'group') renderGroupSeats(c, cfg);
  else if (m === 'facing') renderFacingSeats(c, cfg);
  else if (m === 'custom') renderCustomSeats(c, cfg);
  else renderNormalSeats(c, cfg);
}

function makeSeatCell(s, label, lk, arrow) {
  var lh = '<span class="seat-label" contenteditable="true" onblur="saveSeatLabel(\'' + lk + '\',this.textContent)" onfocus="this.classList.add(\'editing\')" onclick="event.stopPropagation()">' + esc(label) + '</span>';
  var ar = arrow ? '<span class="seat-arrow">' + arrow + '</span>' : '';
  if (s) {
    return '<div class="seat-cell occupied" onclick="removeSeat(\'' + lk + '\')">' + lh + ar + '<div class="seat-name">' + esc(s.name) + '</div><div class="seat-no">' + esc(s.studentNo) + '</div></div>';
  }
  return '<div class="seat-cell" onclick="openSeatPicker(\'' + lk + '\')">' + lh + ar + '<div class="seat-empty">空</div></div>';
}

function saveSeatLabel(lk, t) {
  var cfg = getSeatConfig();
  if (t && t.trim()) cfg.labels[lk] = t.trim(); else delete cfg.labels[lk];
  saveData();
}

function renderNormalSeats(c, cfg) {
  var r = cfg.rows, co = cfg.cols, h = '';
  for (var i = 0; i < r; i++) {
    for (var j = 0; j < co; j++) {
      var k = i + '-' + j, lb = cfg.labels[k] || genLabel('normal', i, j), sid = cfg.assignments[k];
      var s = sid ? curStudents().find(function(x) { return x.id === sid; }) : null;
      h += makeSeatCell(s, lb, k, '');
    }
  }
  c.innerHTML = '<div class="seats-grid" style="grid-template-columns:repeat(' + co + ',1fr);">' + h + '</div>';
}

function renderGroupSeats(c, cfg) {
  var gs = cfg.groupSize || 4, tg = Math.ceil(curStudents().length / gs);
  if (!tg) tg = 1;
  var gpr = Math.min(Math.ceil(Math.sqrt(tg)), 4);
  if (gpr < 1) gpr = 1;
  var h = '<div class="seats-grid" style="grid-template-columns:repeat(' + gpr + ',1fr);gap:20px;">';
  for (var g = 0; g < tg; g++) {
    h += '<div class="seat-group-box"><div class="seat-group-title">第' + (g + 1) + '组 (' + gs + '人)</div>';
    h += '<div class="seats-grid" style="grid-template-columns:1fr 1fr;gap:6px;">';
    for (var i = 0; i < gs; i++) {
      var k = 'g' + g + '-' + i, lb = cfg.labels[k] || genLabel('group', 0, 0, g, i), sid = cfg.assignments[k];
      var s = sid ? curStudents().find(function(x) { return x.id === sid; }) : null;
      h += makeSeatCell(s, lb, k, '');
    }
    h += '</div></div>';
  }
  c.innerHTML = h + '</div>';
}

/* 对坐模式：若干组「面对面」的两列，两组之间留过道。默认 4 列。 */
function renderFacingSeats(c, cfg) {
  var r = cfg.rows, cols = cfg.facingCols || 4;
  if (cols < 2) cols = 2;
  if (cols % 2) cols += 1;
  var pairs = cols / 2, tpl = [], h = '';
  for (var p = 0; p < pairs; p++) {
    tpl.push('1fr', '1fr');
    if (p < pairs - 1) tpl.push('40px');
  }
  for (var i = 0; i < r; i++) {
    for (var j = 0; j < cols; j++) {
      if (j > 0 && j % 2 === 0) h += '<div class="seat-aisle">过道</div>';
      var k = 'f' + i + '-' + j, lb = cfg.labels[k] || genLabel('facing', i, j), sid = cfg.assignments[k];
      var s = sid ? curStudents().find(function(x) { return x.id === sid; }) : null;
      h += makeSeatCell(s, lb, k, j % 2 === 0 ? '→' : '←');
    }
  }
  c.innerHTML = '<div class="seats-grid seats-facing" style="grid-template-columns:' + tpl.join(' ') + ';">' + h + '</div>';
}

/* 自定义模式：自由拖拽，每个座位可单独设置朝向 */
function renderCustomSeats(c, cfg) {
  if (!cfg.items.length) {
    c.innerHTML = '<div class="empty"><div class="empty-emoji">🪑</div><p>还没有座位，点击上方「添加座位」开始摆放</p></div>';
    return;
  }
  var h = '<div class="seat-free" id="seatFree">';
  cfg.items.forEach(function(it, idx) {
    var sid = cfg.assignments[it.id];
    var s = sid ? curStudents().find(function(x) { return x.id === sid; }) : null;
    var lb = it.label || ('座位' + (idx + 1));
    h += '<div class="seat-node' + (s ? ' occupied' : '') + '" data-id="' + it.id + '" style="left:' + (it.x || 0) + 'px;top:' + (it.y || 0) + 'px;"'
      + ' onpointerdown="seatPointerDown(event)" onpointermove="seatPointerMove(event)" onpointerup="seatPointerUp(event)" onpointercancel="seatPointerUp(event)">'
      + '<div class="seat-node-head"><span class="seat-label" contenteditable="true" onblur="saveCustomLabel(\'' + it.id + '\',this.textContent)" onclick="event.stopPropagation()">' + esc(lb) + '</span>'
      + '<button class="seat-node-x" title="删除座位" onclick="event.stopPropagation();deleteCustomSeat(\'' + it.id + '\')">✕</button></div>'
      + '<div class="seat-node-body" onclick="customSeatClick(\'' + it.id + '\')">'
      + (s ? '<div class="seat-name">' + esc(s.name) + '</div><div class="seat-no">' + esc(s.studentNo) + '</div>' : '<div class="seat-empty">空 · 点击安排</div>')
      + '</div>'
      + '<div class="seat-node-foot"><button title="逆时针" onclick="event.stopPropagation();rotateCustomSeat(\'' + it.id + '\',-1)">⟲</button>'
      + '<span class="seat-dir" title="' + SEAT_DIR_NAME[it.dir] + '">' + SEAT_ARROW[it.dir] + '</span>'
      + '<button title="顺时针" onclick="event.stopPropagation();rotateCustomSeat(\'' + it.id + '\',1)">⟳</button></div>'
      + '</div>';
  });
  c.innerHTML = h + '</div>';
}

function findCustomSeat(id) {
  return getSeatConfig().items.find(function(x) { return x.id === id; });
}

function addCustomSeat() {
  var cfg = getSeatConfig(), n = cfg.items.length;
  var x = 20 + (n % 5) * (SEAT_W + 24), y = 20 + Math.floor(n / 5) * (SEAT_H + 40);
  if (y > 520) y = 20 + ((n % 7) * 12);
  cfg.items.push({ id: 'c' + Date.now().toString(36) + (n + 1), x: x, y: y, dir: 'N', label: '' });
  saveData(); renderSeats(); showToast('已添加座位');
}

function resetCustomSeats() {
  uiConfirm('重置为默认的 10 个座位？当前摆放和学生安排会被清空。', { title: '↺ 重置座位', danger: true, okText: '重置' }).then(function(ok) {
    if (!ok) return;
    var cfg = getSeatConfig();
    cfg.assignments = {};
    seedCustomSeats(cfg);
    saveData(); renderSeats(); showToast('已重置为 10 个座位');
  });
}

function deleteCustomSeat(id) {
  uiConfirm('删除这个座位？', { title: '🗑 删除座位', danger: true, okText: '删除' }).then(function(ok) {
    if (!ok) return;
    var cfg = getSeatConfig();
    cfg.items = cfg.items.filter(function(x) { return x.id !== id; });
    delete cfg.assignments[id];
    saveData(); renderSeats();
  });
}

function rotateCustomSeat(id, step) {
  var it = findCustomSeat(id);
  if (!it) return;
  var i = SEAT_DIRS.indexOf(it.dir);
  if (i < 0) i = 0;
  it.dir = SEAT_DIRS[(i + step + SEAT_DIRS.length) % SEAT_DIRS.length];
  saveData(); renderSeats();
}

function saveCustomLabel(id, t) {
  var it = findCustomSeat(id);
  if (!it) return;
  it.label = (t || '').trim();
  saveData();
}

function customSeatClick(id) {
  var cfg = getSeatConfig();
  if (cfg.assignments[id]) {
    uiConfirm('移除该座位上的学生？', { title: '↺ 移除学生', danger: true, okText: '移除' }).then(function(ok) {
      if (!ok) return;
      delete cfg.assignments[id];
      saveData(); renderSeats();
    });
  } else {
    openSeatPicker(id);
  }
}

var _seatDrag = null;

function seatPointerDown(e) {
  if (e.target.closest('button,[contenteditable],.seat-node-body')) return;
  var node = e.currentTarget;
  _seatDrag = {
    id: node.dataset.id, node: node,
    sx: e.clientX, sy: e.clientY,
    ox: parseFloat(node.style.left) || 0, oy: parseFloat(node.style.top) || 0,
    moved: false
  };
  try { node.setPointerCapture(e.pointerId); } catch (err) {}
  node.classList.add('dragging');
  e.preventDefault();
}

function seatPointerMove(e) {
  if (!_seatDrag) return;
  var dx = e.clientX - _seatDrag.sx, dy = e.clientY - _seatDrag.sy;
  if (!_seatDrag.moved && Math.abs(dx) < 4 && Math.abs(dy) < 4) return;
  _seatDrag.moved = true;
  var x = Math.max(0, _seatDrag.ox + dx), y = Math.max(0, _seatDrag.oy + dy);
  _seatDrag.node.style.left = x + 'px';
  _seatDrag.node.style.top = y + 'px';
}

function seatPointerUp() {
  if (!_seatDrag) return;
  var d = _seatDrag;
  _seatDrag = null;
  d.node.classList.remove('dragging');
  if (!d.moved) return;
  var it = findCustomSeat(d.id);
  if (!it) return;
  it.x = Math.round((parseFloat(d.node.style.left) || 0) / 10) * 10;
  it.y = Math.round((parseFloat(d.node.style.top) || 0) / 10) * 10;
  d.node.style.left = it.x + 'px';
  d.node.style.top = it.y + 'px';
  saveData();
}

var _st = null;

function openSeatPicker(lk) {
  _st = lk;
  var cfg = getSeatConfig(), u = {};
  Object.keys(cfg.assignments).forEach(function(k) { u[cfg.assignments[k]] = true; });
  var a = curStudents().filter(function(s) { return !u[s.id]; });
  if (!a.length) { showToast('没有可用学生'); return; }
  openModal('<h3>🪑 选择学生</h3><div style="max-height:300px;overflow-y:auto;">' + a.map(function(s) {
    return '<div class="hw-item" style="margin-bottom:6px;cursor:pointer;" onclick="assignSeat(\'' + s.id + '\')"><div class="hw-info"><div class="hw-title">' + esc(s.name) + '</div><div class="hw-meta">' + esc(s.studentNo) + ' · ' + esc(s.group) + '</div></div><span class="tag tag-' + (s.gender === '男' ? 'male' : 'female') + '">' + esc(s.gender) + '</span></div>';
  }).join('') + '</div><div class="modal-actions"><button class="btn" onclick="closeModal()">取消</button></div>');
}

function assignSeat(sid) {
  if (!_st) return;
  var cfg = getSeatConfig();
  cfg.assignments[_st] = sid;
  saveData(); closeModal(); renderSeats(); showToast('已安排座位');
}

function removeSeat(lk) {
  uiConfirm('移除该座位学生？', { title: '↺ 移除学生', danger: true, okText: '移除' }).then(function(ok) {
    if (!ok) return;
    var cfg = getSeatConfig();
    delete cfg.assignments[lk];
    saveData(); renderSeats();
  });
}

function autoSeat() {
  var cls = curClass(), m = seatMode(), cfg = getSeatConfig();
  var r = parseInt(document.getElementById('seatRows').value) || 6;
  var co = parseInt(document.getElementById('seatCols').value) || 8;
  var gs = parseInt(document.getElementById('seatGroupSize').value) || 4;
  var fc = parseInt(document.getElementById('seatFacingCols').value) || 4;
  cfg.assignments = {};
  var idx = 0;
  if (m === 'custom') {
    cfg.items.forEach(function(it) {
      if (idx < cls.students.length) cfg.assignments[it.id] = cls.students[idx++].id;
    });
  } else if (m === 'group') {
    cfg.groupSize = gs;
    var tg = Math.ceil(cls.students.length / gs);
    for (var g = 0; g < tg && idx < cls.students.length; g++) {
      for (var i = 0; i < gs && idx < cls.students.length; i++, idx++) {
        cfg.assignments['g' + g + '-' + i] = cls.students[idx].id;
      }
    }
  } else if (m === 'facing') {
    cfg.rows = r; cfg.facingCols = fc;
    if (fc % 2) fc += 1;
    for (var i2 = 0; i2 < r; i2++) {
      for (var j = 0; j < fc && idx < cls.students.length; j++) {
        cfg.assignments['f' + i2 + '-' + j] = cls.students[idx++].id;
      }
    }
  } else {
    cfg.rows = r; cfg.cols = co;
    for (var i3 = 0; i3 < r; i3++) {
      for (var j3 = 0; j3 < co; j3++) {
        if (idx < cls.students.length) { cfg.assignments[i3 + '-' + j3] = cls.students[idx].id; idx++; }
      }
    }
  }
  saveData(); renderSeats(); showToast('已自动排座');
}

function clearSeats() {
  uiConfirm('清空当前模式的座位安排？', { title: '🧹 清空座位', danger: true, okText: '清空' }).then(function(ok) {
    if (!ok) return;
    var cfg = getSeatConfig();
    cfg.assignments = {};
    saveData(); renderSeats(); showToast('已清空');
  });
}
