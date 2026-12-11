function showOcrProgress(show){var p=document.getElementById('ocrProgress');if(show){p.classList.add('show');document.getElementById('ocrProgressBar').style.width='0%';document.getElementById('ocrProgressText').textContent='0%';}else{p.classList.remove('show');}}
function setOcrProgress(pct){document.getElementById('ocrProgressBar').style.width=Math.round(pct*100)+'%';document.getElementById('ocrProgressText').textContent=Math.round(pct*100)+'%';}
function setOcrStatus(t){var el=document.getElementById('ocrProgressStatus');if(el)el.textContent=t;}
function loadTesseract(cb){if(typeof Tesseract!=='undefined'){cb(null);return;}var s=document.createElement('script');s.src='js/vendor/tesseract.min.js';s.onload=function(){cb(null);};s.onerror=function(){cb(new Error('OCR 引擎文件缺失，请重新安装应用'));};document.head.appendChild(s);}
var _ocrJob = null;

/* 识别前图像预处理：小字截图/照片放大到≥1600px宽（最多4倍），再灰度化+对比度拉伸。
   Tesseract 对字符高度约30px最敏感，直接识别高分屏小字截图会整页乱码（如姓名被拆成"一和/一人/一全"） */
function preprocessOcrImage(file) {
  return new Promise(function(resolve) {
    var img = new Image();
    var url = URL.createObjectURL(file);
    img.onload = function() {
      URL.revokeObjectURL(url);
      try {
        var scale = Math.max(1, Math.min(4, Math.round(1600 / img.naturalWidth)));
        var c = document.createElement('canvas');
        c.width = img.naturalWidth * scale;
        c.height = img.naturalHeight * scale;
        var ctx = c.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, c.width, c.height);
        var d = ctx.getImageData(0, 0, c.width, c.height);
        var px = d.data, min = 255, max = 0, i, g;
        for (i = 0; i < px.length; i += 4) {
          g = (px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114) | 0;
          px[i] = px[i + 1] = px[i + 2] = g;
          if (g < min) min = g;
          if (g > max) max = g;
        }
        var range = max - min;
        if (range > 0 && range < 255) {
          for (i = 0; i < px.length; i += 4) {
            g = ((px[i] - min) * 255 / range) | 0;
            px[i] = px[i + 1] = px[i + 2] = g;
          }
        }
        ctx.putImageData(d, 0, 0);
        resolve(c);
      } catch (e) {
        resolve(file);
      }
    };
    img.onerror = function() { URL.revokeObjectURL(url); resolve(file); };
    img.src = url;
  });
}

function stopOcrWorker(worker) {
  worker.terminate().catch(function(error){ console.error(error); });
}

function finishOcr(job) {
  if (_ocrJob !== job) return false;
  _ocrJob = null;
  clearTimeout(job.timer);
  if (job.worker) stopOcrWorker(job.worker);
  showOcrProgress(false);
  return true;
}

function cancelOcr() {
  if (_ocrJob && finishOcr(_ocrJob)) showToast('已取消识别');
}

async function ocrFile(input, cb) {
  var file = input.files[0];
  input.value = '';
  if (!file || _ocrJob) return;

  var job = {};
  _ocrJob = job;
  showOcrProgress(true);
  setOcrStatus('正在加载识别引擎…');
  job.timer = setTimeout(function(){
    if (finishOcr(job)) showToast('识别超时，已中止');
  }, 120000);

  var text;
  try {
    await new Promise(function(resolve, reject){
      loadTesseract(function(error){ if (error) reject(error); else resolve(); });
    });
    if (_ocrJob !== job) return;

    // 只用 chi_sim：混入 eng 会把识别失败的汉字输出成拉丁乱码行（如 der/kfest），导致解析丢行
    var worker = await Tesseract.createWorker('chi_sim', 1, {
      workerPath: 'ocr://localhost/src/js/vendor/tesseract/worker.min.js',
      corePath: 'ocr://localhost/src/js/vendor/tesseract/core',
      langPath: 'ocr://localhost/src/js/vendor/tesseract/lang',
      logger: function(message){
        if (_ocrJob !== job) return;
        if (message.status === 'recognizing text') {
          setOcrProgress(message.progress);
          setOcrStatus('正在识别文字…');
        } else if (message.status.indexOf('initializing') === 0) {
          setOcrStatus('正在初始化…');
        }
      }
    });
    if (_ocrJob !== job) {
      stopOcrWorker(worker);
      return;
    }
    job.worker = worker;
    var result = await worker.recognize(await preprocessOcrImage(file));
    text = result.data.text.trim();
  } catch (error) {
    if (finishOcr(job)) showToast('OCR识别失败：' + (error.message || error));
    return;
  }

  if (!finishOcr(job)) return;
  try {
    cb(text);
  } catch (error) {
    console.error(error);
    showToast('OCR识别结果处理失败，请手动填写');
  }
}
function ocrStudentInfo(input) {
  var formOpen = !!(document.getElementById('f_stu_name') && document.getElementById('f_stu_name').isConnected);
  ocrFile(input, function(text){
    if (!text) { showToast('未识别到文字，请换更清晰的图片'); return; }
    var normalized = text.normalize('NFKC').replace(/(?<=[\u3400-\u9fff])[ \t]+(?=[\u3400-\u9fff])/g, '');
    var records = parseRosterText(normalized);
    var formName = document.getElementById('f_stu_name');
    var stillOpen = !!(formName && formName.isConnected);
    if (stillOpen && records.length <= 1) {
      fillStudentForm(normalized, records.length ? records[0] : null);
      return;
    }
    if (records.length) {
      if (stillOpen) showToast('识别到 ' + records.length + ' 名学生，已转入批量导入');
      showRosterPreview(records);
    } else if (stillOpen) {
      fillStudentForm(normalized, null);
    } else {
      showToast('未识别到学生信息，请确认图片内容清晰');
    }
  });
}

/* 单学生模式：把识别结果填入当前打开的添加/编辑表单 */
function fillStudentForm(normalized, record) {
  var id = normalized.match(/\b\d{17}[\dXx]\b/);
  var phone = normalized.match(/\b1\d{10}\b/);
  var studentNo = normalized.match(/学号[ \t:]*([A-Za-z0-9]+(?:-[A-Za-z0-9]+)*)\b/);
  var name = normalized.match(/(?:^|[\s,;|])(?:学生)?(?:姓名|名字)[ \t:]*([\u3400-\u9fff·]{2,20}?)(?=[ \t]*(?:[\r\n,;|]|学号|身份证|手机号|电话|性别|班级|民族|住址|地址|$))/m);
  var unlabeledNo = normalized.match(/\b\d{4,}\b/g);
  var fields = {
    name: (record && record.name) || (name && name[1]),
    no: (record && record.no) || (studentNo ? studentNo[1] : (unlabeledNo || []).find(function(value){
      return !/^\d{18}$/.test(value) && !/^1\d{10}$/.test(value);
    })),
    phone: (record && record.phone) || (phone && phone[0]),
    idcard: ((record && record.idcard) || (id && id[0]) || '').toUpperCase()
  };
  var recognized = 0;
  var filled = 0;
  Object.keys(fields).forEach(function(key){
    if (!fields[key]) return;
    recognized++;
    var field = document.getElementById('f_stu_' + key);
    if (field && !field.value) {
      field.value = fields[key];
      filled++;
    }
  });
  if (filled) {
    showToast('OCR已填入 ' + filled + ' 个字段，请核对后保存');
  } else if (recognized) {
    showToast('识别到的字段已有内容，请核对后保存');
  } else {
    showToast('未识别到有效信息，请手动填写');
  }
}

/* 花名册批量解析：以行为单位提取学生记录，相邻碎片行自动合并 */
function parseRosterText(normalized) {
  var NOISE = /(花名册|学生名册|名册|班级|序号|学号|姓名|性别|联系电话|联系方式|身份证|家庭|住址|地址|家长|父亲|母亲|备注|填表|日期|民 ?族|出生年月|编号|统计表|一览表)/;
  var lines = normalized.split(/[\n\r]+/).map(function(l){ return l.trim(); }).filter(function(l){ return l; });
  var records = [];
  var current = null;
  lines.forEach(function(line) {
    var idcard = (line.match(/\b\d{17}[\dXx]\b/) || [])[0];
    var phone = (line.match(/\b1\d{10}\b/) || [])[0];
    var noMatch = line.match(/学号[ \t:]*([A-Za-z0-9]+(?:-[A-Za-z0-9]+)*)\b/);
    var gender = line.indexOf('男') >= 0 && !/家长|父亲|母亲/.test(line) ? '男' : (line.indexOf('女') >= 0 && !/家长|父亲|母亲|女子/.test(line) ? '女' : '');
    var name = null;
    // OCR 常把性别字粘在姓名后（如"张小明男"），提取姓名时先把性别字替换成空格
    var lineForName = gender ? line.replace(gender === '男' ? /男/ : /女/, ' ') : line;
    var nameMatch = lineForName.match(/(?:姓名|名字)[ \t:]*([\u3400-\u9fff·]{2,4})/);
    if (nameMatch && !NOISE.test(nameMatch[1])) {
      name = nameMatch[1];
    } else if (!nameMatch && !NOISE.test(line)) {
      var plain = lineForName.match(/^([\u3400-\u9fff·]{2,4})(?=[\s,，;；|]|$)/) || lineForName.match(/(?:^|[\s,，;；|])([\u3400-\u9fff·]{2,4})(?=[\s,，;；|]|$)/);
      if (plain) {
        name = plain[1];
      } else {
        // OCR 偶尔把名字中某个汉字识别成拉丁字符（如"同 K 生"），按竖栏切分后取栏内汉字合并
        var segs = lineForName.split('|');
        for (var si = 0; si < segs.length; si++) {
          var seg = segs[si].trim();
          if (!seg || /\d{4,}/.test(seg)) continue;
          var cjk = (seg.match(/[\u3400-\u9fff·]/g) || []).join('');
          if (cjk.length >= 2 && cjk.length <= 4 && !NOISE.test(cjk)) { name = cjk; break; }
        }
      }
    }
    var no = noMatch ? noMatch[1] : '';
    if (!no) {
      var cands = [];
      var numRe = /\b\d{4,8}\b/g;
      var nm;
      while ((nm = numRe.exec(line))) {
        var v = nm[0];
        if (/^\d{17}[\dXx]$/.test(v) || /^1\d{10}$/.test(v)) continue;
        cands.push({ v: v, end: nm.index + v.length });
      }
      if (cands.length) {
        // 学号通常紧挨姓名左侧，优先取名字前最近的数字；否则跳过生日样式再兜底
        var nameIdx = name ? lineForName.indexOf(name) : -1;
        var before = nameIdx > 0 ? cands.filter(function(c){ return c.end <= nameIdx && nameIdx - c.end <= 3; }) : [];
        var pick = before.length ? before[before.length - 1]
          : (cands.find(function(c){ return !/^(19|20)\d{6}$/.test(c.v); }) || cands[0]);
        no = pick.v;
      }
    }

    var hasAnchor = name || idcard || no;
    if (hasAnchor) {
      current = { name: name || '', no: no || '', gender: gender, idcard: idcard || '', phone: phone || '' };
      records.push(current);
    } else if (current) {
      // 无锚点的碎片行：补充当前记录缺失的字段
      if (idcard && !current.idcard) current.idcard = idcard;
      else if (phone && !current.phone) current.phone = phone;
      else if (no && !current.no) current.no = no;
    }
  });
  // 后处理：无姓名且无身份证的记录（被拆行的学号/电话碎片行）向前合并给下一条有姓名的记录
  // 有身份证但没提取到姓名的是真实学生记录，保留到预览里人工修正
  for (var i = 0; i < records.length - 1; i++) {
    var r = records[i];
    if (r.name || r.idcard || !(r.no || r.phone)) continue;
    var next = records[i + 1];
    if (next && next.name) {
      if (!next.no && r.no) next.no = r.no;
      if (!next.idcard && r.idcard) next.idcard = r.idcard;
      if (!next.phone && r.phone) next.phone = r.phone;
      if (!next.gender && r.gender) next.gender = r.gender;
      r.drop = true;
    }
  }
  var cleaned = records.filter(function(r) { return !r.drop; });
  // 去重：同一身份证或同名同学号只保留一条
  var seen = {};
  return cleaned.filter(function(r) {
    if (!r.name && !r.idcard && !r.no) return false;
    var key = r.idcard || (r.name + '|' + r.no);
    if (seen[key]) return false;
    seen[key] = 1;
    return true;
  });
}

/* 花名册预览弹窗：可勾选、可修正后批量导入 */
function showRosterPreview(records) {
  var existing = curStudents();
  var existIds = {};
  var existNos = {};
  existing.forEach(function(s) {
    if (s.idCard) existIds[s.idCard.toUpperCase()] = 1;
    if (s.studentNo) existNos[s.studentNo] = 1;
  });
  window._rosterRecords = records.map(function(r, i) {
    var dup = (r.idcard && existIds[r.idcard.toUpperCase()]) || (r.no && existNos[r.no]);
    return { name: r.name || '', no: r.no || '', gender: r.gender || '', idcard: r.idcard || '', phone: r.phone || '', dup: !!dup };
  });
  var h = '<h3>📷 花名册识别结果</h3>'
    + '<p style="color:var(--text2);font-size:13px;margin-bottom:12px;">识别到 <b style="color:var(--accent);">' + records.length + '</b> 名学生。灰色"已存在"的默认不导入；可修改任意内容后导入。</p>'
    + '<div style="max-height:52vh;overflow:auto;"><table style="width:100%;border-collapse:collapse;font-size:12px;"><thead><tr>'
    + '<th style="padding:6px 4px;background:var(--card-hover);position:sticky;top:0;"><input type="checkbox" id="rosterCheckAll" onchange="toggleRosterAll(this.checked)" checked></th>'
    + '<th style="padding:6px 4px;background:var(--card-hover);position:sticky;top:0;">姓名</th>'
    + '<th style="padding:6px 4px;background:var(--card-hover);position:sticky;top:0;">学号</th>'
    + '<th style="padding:6px 4px;background:var(--card-hover);position:sticky;top:0;">性别</th>'
    + '<th style="padding:6px 4px;background:var(--card-hover);position:sticky;top:0;">身份证号</th>'
    + '<th style="padding:6px 4px;background:var(--card-hover);position:sticky;top:0;">联系电话</th>'
    + '</tr></thead><tbody id="rosterBody">';
  window._rosterRecords.forEach(function(r, i) {
    var dupStyle = r.dup ? 'opacity:0.5;' : '';
    h += '<tr style="' + dupStyle + 'border-bottom:1px solid var(--border);">'
      + '<td style="padding:4px;text-align:center;"><input type="checkbox" class="roster-check" data-i="' + i + '"' + (r.dup ? '' : ' checked') + ' onchange="onRosterCheckChange(this)"></td>'
      + '<td style="padding:3px;"><input type="text" class="roster-name" data-i="' + i + '" value="' + esc(r.name) + '" style="width:70px;padding:4px 6px;border:1px solid var(--border);border-radius:6px;background:var(--card);color:var(--text);font-family:inherit;"' + (r.name ? '' : ' placeholder="待补充"') + '></td>'
      + '<td style="padding:3px;"><input type="text" class="roster-no" data-i="' + i + '" value="' + esc(r.no) + '" style="width:80px;padding:4px 6px;border:1px solid var(--border);border-radius:6px;background:var(--card);color:var(--text);font-family:inherit;"></td>'
      + '<td style="padding:3px;text-align:center;"><select class="roster-gender" data-i="' + i + '" style="padding:4px;border:1px solid var(--border);border-radius:6px;background:var(--card);color:var(--text);font-family:inherit;"><option value=""' + (r.gender !== '男' && r.gender !== '女' ? ' selected' : '') + '>未填</option><option' + (r.gender === '男' ? ' selected' : '') + '>男</option><option' + (r.gender === '女' ? ' selected' : '') + '>女</option></select></td>'
      + '<td style="padding:3px;"><input type="text" class="roster-idcard" data-i="' + i + '" value="' + esc(r.idcard) + '" style="width:150px;padding:4px 6px;border:1px solid var(--border);border-radius:6px;background:var(--card);color:var(--text);font-family:inherit;"></td>'
      + '<td style="padding:3px;"><input type="text" class="roster-phone" data-i="' + i + '" value="' + esc(r.phone) + '" style="width:110px;padding:4px 6px;border:1px solid var(--border);border-radius:6px;background:var(--card);color:var(--text);font-family:inherit;"></td>'
      + '</tr>';
  });
  h += '</tbody></table></div>'
    + '<div style="font-size:12px;color:var(--text3);margin-top:8px;">导入后分组默认为「第一组」，可在名册中批量改组。</div>'
    + '<div class="modal-actions"><button class="btn" onclick="closeModal()">取消</button>'
    + '<button class="btn btn-outline" onclick="toggleRosterAll(true)">全选</button>'
    + '<button class="btn btn-primary" onclick="importRosterStudents()">导入选中学生</button></div>';
  openModal(h);
}

function toggleRosterAll(on) {
  document.querySelectorAll('.roster-check').forEach(function(c) { c.checked = on; });
  syncRosterCheckAll();
}

function onRosterCheckChange() { syncRosterCheckAll(); }

function syncRosterCheckAll() {
  var all = document.getElementById('rosterCheckAll');
  if (!all) return;
  var checks = Array.prototype.slice.call(document.querySelectorAll('.roster-check'));
  all.checked = checks.length > 0 && checks.every(function(c) { return c.checked; });
}

function importRosterStudents() {
  var records = window._rosterRecords || [];
  var imported = 0;
  document.querySelectorAll('.roster-check').forEach(function(c) {
    if (!c.checked) return;
    var i = parseInt(c.dataset.i, 10);
    var r = records[i];
    if (!r) return;
    var nameInput = document.querySelector('.roster-name[data-i="' + i + '"]');
    var noInput = document.querySelector('.roster-no[data-i="' + i + '"]');
    var genderInput = document.querySelector('.roster-gender[data-i="' + i + '"]');
    var idcardInput = document.querySelector('.roster-idcard[data-i="' + i + '"]');
    var phoneInput = document.querySelector('.roster-phone[data-i="' + i + '"]');
    var name = nameInput ? nameInput.value.trim() : '';
    if (!name) return; // 无姓名的记录跳过
    curClass().students.push({
      id: uid(),
      studentNo: noInput ? noInput.value.trim() : '',
      name: name,
      gender: genderInput ? genderInput.value : '',
      grade: '',
      idCard: idcardInput ? idcardInput.value.trim().toUpperCase() : '',
      phone: phoneInput ? phoneInput.value.trim() : '',
      fatherName: '', fatherPhone: '', motherName: '', motherPhone: '',
      homeAddress: '', familyType: '普通家庭',
      group: '第一组', notes: ''
    });
    imported++;
  });
  if (!imported) { showToast('没有可导入的记录（需至少有姓名）'); return; }
  saveData();
  window._rosterRecords = null;
  closeModal();
  renderStudents();
  renderDashboard();
  showToast('已导入 ' + imported + ' 名学生，请核对');
}
function ocrTimetable(input){ocrFile(input,function(text){var lines=text.split(/[\n\r]+/).filter(function(l){return l.trim();});var container=document.getElementById('tt_periods_container');var dayMap={'周一':'mon','周二':'tue','周三':'wed','周四':'thu','周五':'fri','星期一':'mon','星期二':'tue','星期三':'wed','星期四':'thu','星期五':'fri'};lines.forEach(function(line){var parts=line.split(/[\s,，]+/).filter(function(x){return x;});if(parts.length<2)return;var label=null,time=null,teacher=null,subjects={};for(var i=0;i<parts.length;i++){var p=parts[i];if(/^\d+$/.test(p)&&i+1<parts.length&&parts[i+1].indexOf('节')>=0){label=p+'节';}if(/^\d{1,2}:\d{2}/.test(p)){time=p;}for(var dk in dayMap){if(p.indexOf(dk)>=0||p.indexOf(dayMap[dk])>=0){subjects[dayMap[dk]]=parts[i+1]||'';break;}}}if(label||time){var idx=container.children.length;var lb=document.getElementById('tt_label_'+idx);var tm=document.getElementById('tt_time_'+idx);if(lb&&label)lb.value=label;if(tm&&time)tm.value=time;for(var d in subjects){var el=document.getElementById('tt_'+d+'_'+idx);if(el)el.value=subjects[d];}}});showToast('OCR识别完成，请检查并补充');});}
var _ocrTarget='student';
function clickOcrStudent(){_ocrTarget='student';document.getElementById('ocrFileInput').click();}
function clickOcrTimetable(){_ocrTarget='timetable';document.getElementById('ocrTTInput').click();}
