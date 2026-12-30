function hideSplash(){var s=document.getElementById('splash');if(!s)return;s.classList.add('hide');setTimeout(function(){if(s.parentNode)s.parentNode.removeChild(s);},600);}
async function init(){try{await storeInit();loadTheme();if(await checkPwdSetup()){document.getElementById('lockScreen').style.display='flex';document.getElementById('lockPassword').focus();notifyLockState(true);}else{await autoUnlockDefault();}}catch(e){console.error(e);showToast('初始化失败：'+e.message);}finally{hideSplash();}}
function initApp(){if(db&&db.classes){db.classes.forEach(function(c){if(!c.timetable||!c.timetable.periods||!c.timetable.periods.length)c.timetable=defaultTT();normalizeClass(c);});if(db.classes.length===0){var c=emptyClass('我的班级');c.timetable=defaultTT();db.classes.push(c);db.currentClassId=c.id;}currentClassId=db.currentClassId||db.classes[0].id;saveData();}applySidebarConfig();loadAppTitle();renderAll();if(typeof initPushService==='function')initPushService();if(typeof loadAppSettings==='function')loadAppSettings();if(typeof startNotifyScheduler==='function')startNotifyScheduler();}
function uid(){return Date.now().toString(36)+Math.random().toString(36).substr(2,4);}
function getDateStr(o){var d=new Date();d.setDate(d.getDate()+o);return d.toISOString().slice(0,10);}
function curClass(){var c=db.classes.find(function(x){return x.id===currentClassId;});if(!c){c=db.classes[0];currentClassId=c.id;}return c;}
function curStudents(){return curClass().students;}function curHw(){return curClass().homework;}function curScores(){return curClass().scores;}function curComms(){return curClass().communications;
}function globalAffairsOn(){return !!(db&&db.globalAffairsOn&&db.globalAffairs);
}function curTodos(){if(globalAffairsOn())return db.globalAffairs.todos;
return curClass().todos;
}function curShots(){if(globalAffairsOn())return db.globalAffairs.shots;
return curClass().shots;
}function curFolders(){if(globalAffairsOn())return db.globalAffairs.folders;
return curClass().folders;
}function curFiles(){if(globalAffairsOn())return db.globalAffairs.files;
return curClass().files;
}function curNotices(){if(globalAffairsOn())return db.globalAffairs.notices;
return curClass().notices;
}function setTodos(v){if(globalAffairsOn())db.globalAffairs.todos=v;
else curClass().todos=v;
}function setShots(v){if(globalAffairsOn())db.globalAffairs.shots=v;
else curClass().shots=v;
}function setFolders(v){if(globalAffairsOn())db.globalAffairs.folders=v;
else curClass().folders=v;
}function setFiles(v){if(globalAffairsOn())db.globalAffairs.files=v;
else curClass().files=v;
}function shareAffairsGlobal(){db.globalAffairs={todos:JSON.parse(JSON.stringify(curTodos())),shots:JSON.parse(JSON.stringify(curShots())),folders:JSON.parse(JSON.stringify(curFolders())),files:JSON.parse(JSON.stringify(curFiles())),notices:JSON.parse(JSON.stringify(curNotices()))};
db.globalAffairsOn=true;
}function unshareAffairsGlobal(){var cp=JSON.parse(JSON.stringify(db.globalAffairs||{todos:[],shots:[],folders:[],files:[],notices:[]}));
db.classes.forEach(function(c){c.todos=JSON.parse(JSON.stringify(cp.todos));
c.shots=JSON.parse(JSON.stringify(cp.shots));
c.folders=JSON.parse(JSON.stringify(cp.folders));
c.files=JSON.parse(JSON.stringify(cp.files));
c.notices=JSON.parse(JSON.stringify(cp.notices));
});
db.globalAffairs=null;
db.globalAffairsOn=false;
}function toggleAffairsGlobal(){if(globalAffairsOn()){uiConfirm('取消班级事务全局共享？各班将保留当前待办、截图和文件的副本。',{title:'🌐 取消全局共享',okText:'取消共享'}).then(function(ok){if(!ok)return;
unshareAffairsGlobal();
saveData();
renderAll();
showToast('已取消全局共享');
});
}else{uiConfirm('把班级事务（待办、通知截图、文件）共享给全局？之后所有班级都共用这一份。',{title:'🌐 共享全局',okText:'共享'}).then(function(ok){if(!ok)return;
shareAffairsGlobal();
saveData();
renderAll();
showToast('已全局共享，切换班级可继续使用');
});
}}function globalTTOn(){return !!(db&&db.globalTTOn&&db.globalTT);
}function curTT(){if(globalTTOn())return db.globalTT;
return curClass().timetable||{mode:'normal',periods:[]};
}function setTT(tt){if(globalTTOn())db.globalTT=tt;
else curClass().timetable=tt;
}function shareTTGlobal(){db.globalTT=JSON.parse(JSON.stringify(curClass().timetable||defaultTT()));
db.globalTTOn=true;
}function unshareTTGlobal(){var t=JSON.parse(JSON.stringify(db.globalTT||defaultTT()));
db.classes.forEach(function(c){c.timetable=JSON.parse(JSON.stringify(t));
});
db.globalTT=null;
db.globalTTOn=false;
}function toggleGlobalTT(){if(globalTTOn()){uiConfirm('取消全局共享？各班级将保留当前这份课表的副本。',{title:'🌐 取消全局共享',okText:'取消共享'}).then(function(ok){if(!ok)return;
unshareTTGlobal();
saveData();
renderTimetable();
renderDashboard();
showToast('已取消全局共享');
});
}else{var tt=curClass().timetable;
if(!tt||!tt.periods||!tt.periods.length){showToast('当前课表为空，请先导入或编辑课表');
return;
}uiConfirm('把当前课表共享给全局？之后所有班级都显示并共用这一份课表。',{title:'🌐 共享全局',okText:'共享'}).then(function(ok){if(!ok)return;
shareTTGlobal();
saveData();
renderTimetable();
renderDashboard();
showToast('已全局共享，切换班级可继续使用');
});
}}function curLeaves(){if(!curClass().leaves)curClass().leaves=[];return curClass().leaves;}
function emptyClass(n){return{id:uid(),name:n,students:[],attendance:{},leaves:[],homework:[],scores:[],communications:[],todos:[],projects:[],shots:[],folders:[],files:[],classRecords:{},timetable:{mode:'normal',periods:[]},seatPlans:[{id:uid(),name:'座位表 1',seats:{modes:emptySeatModes()}}],seatPlanId:null};}
function normalizeClass(c){if(!c.leaves)c.leaves=[];if(!c.projects)c.projects=[];if(!c.shots)c.shots=[];if(!c.folders)c.folders=[];if(!c.files)c.files=[];if(!c.notices)c.notices=[];
if(!c.classRecords)c.classRecords={};if(!c.seatPlans||!c.seatPlans.length){var legacy=c.seats||{modes:{}};c.seatPlans=[{id:uid(),name:'座位表 1',seats:legacy}];}if(!c.seatPlans.some(function(p){return p.id===c.seatPlanId;}))c.seatPlanId=c.seatPlans[0].id;delete c.seats;}
function getClassRecord(dateKey){var c=curClass();
if(!c.classRecords)c.classRecords={};
if(!c.classRecords[dateKey])c.classRecords[dateKey]={cols:[{id:'c_perf',name:'课堂表现'},{id:'c_note',name:'备注'}],cells:{}};
return c.classRecords[dateKey];
}function setClassRecordCell(dateKey,sid,colId,v){var rec=getClassRecord(dateKey);
if(!rec.cells[sid])rec.cells[sid]={};
rec.cells[sid][colId]=v;
saveData();
}function addClassRecordCol(dateKey,name){var rec=getClassRecord(dateKey);
rec.cols.push({id:'c'+uid(),name:name});
saveData();
}function renameClassRecordCol(dateKey,colId,name){var rec=getClassRecord(dateKey);
rec.cols.forEach(function(c){if(c.id===colId)c.name=name;
});
saveData();
}function delClassRecordCol(dateKey,colId){var rec=getClassRecord(dateKey);
rec.cols=rec.cols.filter(function(x){return x.id!==colId;
});
Object.keys(rec.cells).forEach(function(sid){delete rec.cells[sid][colId];
});
saveData();
}function defaultTT(){return{mode:'normal',periods:[{label:'第1节',time:'08:00-08:40',teacher:'',location:'',dayTime:{mon:'',tue:'',wed:'',thu:'',fri:''}},{label:'第2节',time:'08:50-09:30',teacher:'',location:'',dayTime:{mon:'',tue:'',wed:'',thu:'',fri:''}},{label:'第3节',time:'10:00-10:40',teacher:'',location:'',dayTime:{mon:'',tue:'',wed:'',thu:'',fri:''}},{label:'第4节',time:'10:50-11:30',teacher:'',location:'',dayTime:{mon:'',tue:'',wed:'',thu:'',fri:''}},{label:'第5节',time:'14:00-14:40',teacher:'',location:'',dayTime:{mon:'',tue:'',wed:'',thu:'',fri:''}},{label:'第6节',time:'14:50-15:30',teacher:'',location:'',dayTime:{mon:'',tue:'',wed:'',thu:'',fri:''}},{label:'第7节',time:'16:00-16:40',teacher:'',location:'',dayTime:{mon:'',tue:'',wed:'',thu:'',fri:''}}]};}
function readFileSmart(file,cb){var reader=new FileReader();reader.onerror=function(){cb(new Error('文件读取失败'));};reader.onload=function(e){var buf=e.target.result,text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(buf);}catch(err){try{text=new TextDecoder('gbk').decode(buf);}catch(e2){text=new TextDecoder('utf-8').decode(buf);}}cb(null,text);};reader.readAsArrayBuffer(file);}
function readFileExcel(file,cb){if(typeof XLSX==='undefined'){cb(new Error('Excel 解析库未加载，请重启应用'));return;}var reader=new FileReader();reader.onerror=function(){cb(new Error('文件读取失败'));};reader.onload=function(e){try{var wb=XLSX.read(e.target.result,{type:'array'});var ws=wb.Sheets[wb.SheetNames[0]];if(!ws){cb(new Error('Excel 中没有工作表'));return;}cb(null,XLSX.utils.sheet_to_json(ws,{header:1,defval:''}));}catch(err){cb(new Error('无法解析该 Excel 文件'));}};reader.readAsArrayBuffer(file);}
var STU_FIELDS=[{key:'studentNo',label:'学号',keywords:['学号','编号','id','student']},{key:'name',label:'姓名',keywords:['姓名','名字','name']},{key:'gender',label:'性别',keywords:['性别','sex','gender']},{key:'grade',label:'年级',keywords:['年级','班级','grade']},{key:'idCard',label:'身份证号',keywords:['身份证','身份','idcard']},{key:'phone',label:'联系电话',keywords:['电话','手机','phone','联系']},{key:'fatherName',label:'父亲姓名',keywords:['父亲','爸','father']},{key:'fatherPhone',label:'父亲电话',keywords:['父亲电话','父亲手机','fatherphone']},{key:'motherName',label:'母亲姓名',keywords:['母亲','妈','mother']},{key:'motherPhone',label:'母亲电话',keywords:['母亲电话','母亲手机','motherphone']},{key:'homeAddress',label:'家庭地址',keywords:['地址','住址','address']},{key:'familyType',label:'家庭性质',keywords:['性质','family']},{key:'group',label:'分组',keywords:['组','分组','group']},{key:'notes',label:'备注',keywords:['备注','说明','notes']}];
function autoDetectFields(headers){var map={},normalized=headers.map(function(h){return String(h||'').trim().toLowerCase();});STU_FIELDS.forEach(function(f){var best=-1;for(var i=0;i<normalized.length;i++){if(!normalized[i])continue;for(var k=0;k<f.keywords.length;k++){var keyword=f.keywords[k].toLowerCase();if(normalized[i]===keyword){best=i;break;}}if(best>=0)break;}if(best<0){for(var i=0;i<normalized.length;i++){if(!normalized[i])continue;for(var k=0;k<f.keywords.length;k++){var keyword=f.keywords[k].toLowerCase();if(normalized[i].indexOf(keyword)>=0&&(f.key!=='familyType'||keyword==='性质'||keyword==='family')){best=i;break;}}if(best>=0)break;}}if(best>=0&&Object.keys(map).every(function(key){return map[key]!==best;}))map[f.key]=best;});return map;}
function showFieldMapModal(headers,autoMap,onConfirm){var h='<h3>📋 字段映射</h3><p style="color:var(--text2);font-size:13px;margin-bottom:14px;">已自动识别字段，请检查并调整对应关系。确认后导入。</p><table class="field-map-table"><thead><tr><th>目标字段</th><th>对应列</th></tr></thead><tbody>';STU_FIELDS.forEach(function(f){var opts='<option value="-1">— 不导入 —</option>';for(var i=0;i<headers.length;i++){opts+='<option value="'+i+'"'+(autoMap[f.key]===i?' selected':'')+'>'+esc(headers[i])+'</option>';}h+='<tr><td>'+f.label+'</td><td><select id="fmap_'+f.key+'">'+opts+'</select></td></tr>';});h+='</tbody></table><p id="studentImportStatus" role="status"></p><div class="modal-actions"><button class="btn" onclick="closeModal()">取消</button><button type="button" id="confirmStudentImport" class="btn btn-primary">确认导入</button></div>';openModal(h);document.getElementById('confirmStudentImport').addEventListener('click',function(){onConfirm();});}
function importStudentsFile(ev){var f=ev.target.files[0];if(!f)return;showToast('正在读取 '+f.name);var isExcel=f.name.match(/\.(xlsx|xls)$/i);if(isExcel){readFileExcel(f,function(err,data){if(err){showToast('Excel读取失败：'+err.message);return;}var headers=data[0]||[];if(!headers.some(function(h){return String(h||'').trim();})){showToast('未识别到表头，请检查文件');return;}var rows=data.slice(1);window._LastHeaders=headers;window._LastRows=rows;showFieldMapModal(headers,autoDetectFields(headers),doImportStudents);});}else{readFileSmart(f,function(err,text){if(!text){showToast('文件读取失败');return;}var lines=text.split(/\r?\n/).filter(function(l){return l.trim();});if(lines.length<2){showToast('文件格式不正确');return;}var headers=parseCSVLine(lines[0]);var rows=lines.slice(1).map(parseCSVLine);window._LastHeaders=headers;window._LastRows=rows;showFieldMapModal(headers,autoDetectFields(headers),doImportStudents);});}ev.target.value='';}
function doImportStudents(){var headers=window._LastHeaders||[];var rows=window._LastRows||[];var map={};STU_FIELDS.forEach(function(f){var sel=document.getElementById('fmap_'+f.key);if(sel)map[f.key]=parseInt(sel.value);});var cnt=0;rows.forEach(function(r){var s={id:uid()};STU_FIELDS.forEach(function(f){if(map[f.key]>=0&&r[map[f.key]]){var v=String(r[map[f.key]]).trim();if(f.key==='gender')s[f.key]=v==='女'?'女':'男';else if(f.key==='familyType'&&!s[f.key])s[f.key]=v||'普通家庭';else s[f.key]=v;}});if(s.name){curClass().students.push(s);cnt++;}});saveData();closeModal();renderStudents();renderDashboard();showToast(cnt?'已导入 '+cnt+' 名学生':'没有导入学生，请检查姓名列映射和数据');}
function importScoresFile(ev){var f=ev.target.files[0];if(!f)return;showToast('正在读取 '+f.name);var isExcel=f.name.match(/\.(xlsx|xls)$/i);if(isExcel){readFileExcel(f,function(err,data){if(err){showToast('Excel读取失败：'+err.message);return;}if(!data||!data.length){showToast('表格内容为空');return;}showScoreImportPreview(analyzeScoreSheet(data,f.name));});}else{readFileSmart(f,function(err,text){if(!text){showToast('文件读取失败');return;}var lines=text.split(/\r?\n/).filter(function(l){return l.trim();});if(lines.length<2){showToast('文件格式不正确');return;}showScoreImportPreview(analyzeScoreSheet(lines.map(parseCSVLine),f.name));});}ev.target.value='';}
function normName(n){return String(n||'').replace(/[\s　·•．.]/g,'').trim();
}function guessExamName(fn){var n=String(fn||'').replace(/\.[^.]+$/,'');
n=n.replace(/[（(][^）)]*[）)]/g,'');
n=n.replace(/[-_—–\s]*(考试)?(成绩|分数|得分|成绩表|成绩单|分数表|学生成绩|分数登记表)$/,'');
n=n.replace(/^高[一二三123]\d*班[-_—–\s]*/,'');
return n.trim()||'考试成绩';
}function parseScoreNum(v){if(v===''||v===null||v===undefined)return'';
var s=String(v).replace(/[^\d.\-]/g,'');
if(s===''||s==='-'||s==='.'||s==='-.'||s==='-.')return'';
var n=Number(s);
return isNaN(n)?'':n;
}function parseDateVal(v){var s=String(v==null?'':v).trim();
if(!s)return'';
var m=s.match(/(\d{4})[-\/年.](\d{1,2})[-\/月.](\d{1,2})/);
if(m)return m[1]+'-'+('0'+m[2]).slice(-2)+'-'+('0'+m[3]).slice(-2);
if(/^\d{5}$/.test(s)){var d=new Date(Date.UTC(1899,11,30)+parseInt(s,10)*86400000);
return d.toISOString().slice(0,10);
}if(/^\d{8}$/.test(s))return s.slice(0,4)+'-'+s.slice(4,6)+'-'+s.slice(6,8);
return'';
}function findHeaderRow(data){var best=0,bestScore=0;
for(var r=0;r<Math.min(data.length,10);r++){var row=data[r]||[],s=0;
for(var c=0;c<row.length;c++){var t=String(row[c]==null?'':row[c]).trim().toLowerCase();
if(/姓名|名字|学生|学号|考号|成绩|分数|得分|总分|考试名称|考试日期|^日期$|date|score/.test(t))s+=2;
}if(s>bestScore){bestScore=s;
best=r;
}}return bestScore>=2?best:0;
}function isIndexCol(rows,col){var vals=[];
for(var i=0;i<rows.length;i++){var v=parseScoreNum(rows[i][col]);
if(v===''||v!==Math.floor(v))return false;
vals.push(v);
}if(vals.length<3)return false;
for(var j=1;j<vals.length;j++){if(vals[j]!==vals[j-1]+1)return false;
}return true;
}function matchScoreRows(an,hN,hS){var students=curStudents();
var normStu={};
students.forEach(function(s){var k=normName(s.name);
if(k&&!normStu[k])normStu[k]=s;
});
an.matches=[];
an.unmatched=[];
an.missing=[];
an.nameCol=hN;
an.scoreCol=hS;
var seen={};
if(hN>=0&&hS>=0){an.rows.forEach(function(r){var raw=String(r[hN]==null?'':r[hN]).trim();
if(!raw)return;
var k=normName(raw);
if(!k)return;
var stu=normStu[k];
if(!stu){for(var kk in normStu){if(kk&&k.indexOf(kk)>=0){stu=normStu[kk];
break;
}}}if(!stu){for(var kk2 in normStu){if(kk2&&k.length>=2&&kk2.indexOf(k)>=0){stu=normStu[kk2];
break;
}}}if(!stu){an.unmatched.push(raw);
return;
}if(seen[stu.id])return;
seen[stu.id]=1;
an.matches.push({studentId:stu.id,name:stu.name,score:parseScoreNum(r[hS])});
});
}students.forEach(function(s){if(!seen[s.id])an.missing.push(s.name);
});
return an;
}function analyzeScoreSheet(data,fileName){var students=curStudents();
var an={mode:'manual',fileName:fileName,examName:guessExamName(fileName),date:getDateStr(0),matches:[],unmatched:[],missing:[],nameCol:-1,scoreCol:-1,dateCol:-1,examCol:-1,stuByCol:{},nameCols:[],headers:[],rows:[],note:''};
if(!data||!data.length){an.note='表格内容为空';
return an;
}if(!students.length){an.note='班级还没有学生，请先在学生名册中添加学生';
return an;
}var hr=findHeaderRow(data);
an.headers=(data[hr]||[]).map(function(h){return String(h==null?'':h).trim();
});
an.rows=data.slice(hr+1).filter(function(r){return r&&r.some(function(c){return String(c==null?'':c).trim()!=='';});
});
var colCount=an.headers.length;
an.rows.slice(0,30).forEach(function(r){if(r&&r.length>colCount)colCount=r.length;
});
an.colCount=colCount;
var normStu={};
students.forEach(function(s){var k=normName(s.name);
if(k&&!normStu[k])normStu[k]=s;
});
for(var i=0;i<hr;i++){var row=data[i]||[];
for(var j=0;j<row.length;j++){var d=parseDateVal(row[j]);
if(d&&!an.dateFromSheet)an.dateFromSheet=d;
var t=String(row[j]==null?'':row[j]).trim();
if(!an.titleFromSheet&&t.length>=4&&t.length<=40&&!/姓名|成绩|学号|分数|考试名称|日期/.test(t))an.titleFromSheet=t;
}}if(an.dateFromSheet)an.date=an.dateFromSheet;
an.headers.forEach(function(h,i2){var k=normName(h);
if(k&&normStu[k]){an.nameCols.push(i2);
an.stuByCol[i2]=normStu[k].id;
}});
if(an.nameCols.length>=2){an.mode='wide';
an.headers.forEach(function(h,i3){var t3=String(h||'');
if(an.examCol<0&&/考试名称|^考试$|^名称$|试卷|测试/.test(t3))an.examCol=i3;
if(an.dateCol<0&&/日期|考试时间|^时间$|date/i.test(t3))an.dateCol=i3;
});
return an;
}var hN=-1,hS=-1,hD=-1;
an.headers.forEach(function(h,i4){var t4=String(h||'').toLowerCase();
if(hN<0&&/姓名|名字|学生姓名|^学生$|^name$/.test(t4))hN=i4;
if(hD<0&&/日期|考试时间|^时间$|date/.test(t4))hD=i4;
if(hS<0&&/总分|总成绩|总得分|总评/.test(t4))hS=i4;
});
if(hS<0)an.headers.forEach(function(h,i5){var t5=String(h||'').toLowerCase();
if(hS<0&&i5!==hN&&/成绩|分数|得分|score|卷面|原始|折算|赋分/.test(t5))hS=i5;
});
if(hN<0){var best=-1,bestHits=0;
for(var c2=0;c2<colCount;c2++){var hits=0;
an.rows.forEach(function(r){if(normStu[normName(r[c2])])hits++;
});
if(hits>bestHits){bestHits=hits;
best=c2;
}}if(bestHits>=2)hN=best;
}if(hS<0){var b2=-1,b2n=-1;
for(var c3=0;c3<colCount;c3++){if(c3===hN)continue;
var t6=String(an.headers[c3]||'');
if(/学号|考号|编号|序号|座号|排名|姓名|日期|时间|性别|班级|名次|等级|评语|备注|组/.test(t6))continue;if(isIndexCol(an.rows,c3))continue;
var nums=0;
an.rows.forEach(function(r){if(parseScoreNum(r[c3])!=='')nums++;
});
if(nums>b2n){b2n=nums;
b2=c3;
}}if(b2n>=Math.max(2,Math.floor(an.rows.length*0.5)))hS=b2;
}an.mode='long';
an.dateCol=hD;
matchScoreRows(an,hN,hS);
if(hD>=0){for(var rr=0;rr<an.rows.length;rr++){var d2=parseDateVal(an.rows[rr][hD]);
if(d2){an.date=d2;
break;
}}}if(an.titleFromSheet&&(an.examName==='考试成绩'||/^(sheet|工作表|导出|成绩|分数|data|export|book)/i.test(an.examName)))an.examName=an.titleFromSheet;
return an;
}function scorePreviewStatsHtml(an,stuCount){var line='已按姓名自动匹配：<b>'+an.matches.length+'</b> / '+stuCount+' 人';
if(an.nameCol<0||an.scoreCol<0)line='请在上方选择姓名列和成绩列，选择后立即自动匹配';
if(an.unmatched.length)line+='；文件中未匹配 '+an.unmatched.length+' 人（'+esc(an.unmatched.slice(0,6).join('、'))+(an.unmatched.length>6?' 等':'')+'）';
if(an.matches.length&&an.missing.length)line+='；班级中 '+an.missing.length+' 人暂无成绩';
var h='<p style="color:var(--text2);font-size:13px;margin:6px 0 12px;">'+line+'</p>';
if(an.matches.length){h+='<div class="table-wrap" style="max-height:260px;overflow-y:auto;"><table><thead><tr><th>姓名</th><th>成绩</th><th>状态</th></tr></thead><tbody>';
an.matches.slice(0,50).forEach(function(m){h+='<tr><td>'+esc(m.name)+'</td><td>'+(m.score===''?'<span style="color:var(--text3);">—</span>':'<strong>'+m.score+'</strong>')+'</td><td><span style="color:#10b981;font-size:12px;">✓ 已匹配</span></td></tr>';
});
h+='</tbody></table></div>';
}return h;
}function refreshScorePreview(){var an=window._scoreImport;
if(!an)return;
var mn=document.getElementById('imp_col_name'),ms=document.getElementById('imp_col_score');
if(!mn||!ms)return;
var nc=parseInt(mn.value,10),sc=parseInt(ms.value,10);
if(!(nc>=0)||!(sc>=0)){an.matches=[];
an.unmatched=[];
an.missing=[];
}else{matchScoreRows(an,nc,sc);
}var body=document.getElementById('impPreviewBody');
if(body)body.innerHTML=scorePreviewStatsHtml(an,curStudents().length);
var btn=document.getElementById('impConfirmBtn');
if(btn)btn.textContent='确认导入'+(an.matches.length?(' '+an.matches.length+' 条成绩'):'');
}function showScoreImportPreview(an){window._scoreImport=an;
var stuCount=curStudents().length;
var h='<h3>📥 导入成绩</h3>';
if(an.note){h+='<p style="color:var(--text2);font-size:13px;">'+esc(an.note)+'</p><div class="modal-actions"><button class="btn" onclick="closeModal()">关闭</button></div>';
openModal(h);
return;
}var nameDate='<div class="form-row"><div class="form-group"><label>考试名称</label><input type="text" id="f_imp_name" value="'+esc(an.examName)+'"></div><div class="form-group"><label>考试日期</label><input type="date" id="f_imp_date" value="'+esc(an.date)+'"></div></div>';
if(an.mode==='wide'){var valid=an.rows.filter(function(r){return an.nameCols.some(function(c){return parseScoreNum(r[c])!=='';
});
});
h+=nameDate+'<p style="color:var(--text2);font-size:13px;margin:6px 0 12px;">识别为「每个学生一列」格式：表头自动匹配 <b>'+an.nameCols.length+'</b> 名学生，共 <b>'+valid.length+'</b> 行考试记录，确认后每行导入为一场考试'+(an.examCol<0?'（未找到考试名称列，将自动命名）':'')+'。</p>';
h+='<div class="modal-actions"><button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="doImportScores()">确认导入 '+valid.length+' 场考试</button></div>';
openModal(h);
return;
}
var colOpts=function(sel){var o='';
if(!(sel>=0))o='<option value="-1">— 请选择 —</option>';
for(var i=0;i<(an.colCount||an.headers.length||0);i++){o+='<option value="'+i+'"'+(sel===i?' selected':'')+'>'+(i+1)+'列 · '+esc(an.headers[i]||('第'+(i+1)+'列'))+'</option>';
}return o;
};
h+=nameDate;
h+='<div class="form-row" style="margin-bottom:8px;"><div class="form-group"><label>姓名所在列</label><select id="imp_col_name" onchange="refreshScorePreview()">'+colOpts(an.nameCol)+'</select></div><div class="form-group"><label>成绩所在列</label><select id="imp_col_score" onchange="refreshScorePreview()">'+colOpts(an.scoreCol)+'</select></div></div>';
h+='<div id="impPreviewBody">'+scorePreviewStatsHtml(an,stuCount)+'</div>';
h+='<div class="modal-actions"><button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" id="impConfirmBtn" onclick="doImportScores()">确认导入'+(an.matches.length?(' '+an.matches.length+' 条成绩'):'')+'</button></div>';
openModal(h);
}
function doImportScores(){var an=window._scoreImport;
if(!an){closeModal();
return;
}var nameIn=document.getElementById('f_imp_name'),dateIn=document.getElementById('f_imp_date');
var baseName=(nameIn&&nameIn.value.trim())||an.examName||'考试成绩';
var baseDate=(dateIn&&dateIn.value)||an.date||getDateStr(0);
var msg='';
if(an.mode==='wide'){var cnt=0;
an.rows.forEach(function(r){var hasScore=an.nameCols.some(function(c){return parseScoreNum(r[c])!=='';
});
if(!hasScore)return;
var nm=an.examCol>=0?String(r[an.examCol]==null?'':r[an.examCol]).trim():'';
if(!nm)nm=an.rows.length>1?(baseName+' '+(cnt+1)):baseName;
var d=an.dateCol>=0?(parseDateVal(r[an.dateCol])||baseDate):baseDate;
var entries={};
an.nameCols.forEach(function(c){var sid=an.stuByCol[c];
if(sid){var sc=parseScoreNum(r[c]);
entries[sid]=sc===''?'':sc;
}});
curClass().scores.push({id:uid(),name:nm,date:d,entries:entries});
cnt++;
});
msg='已导入 '+cnt+' 场考试';
}else{if(an.nameCol<0||an.scoreCol<0){showToast('请先选择姓名列和成绩列');
return;
}if(!an.matches.length){showToast('没有匹配到成绩，请检查列选择');
return;
}var entries2={};
an.matches.forEach(function(m){entries2[m.studentId]=m.score===''?'':m.score;
});
curClass().scores.push({id:uid(),name:baseName,date:baseDate,entries:entries2});
msg='已导入《'+baseName+'》：匹配 '+an.matches.length+' 人'+(an.unmatched.length?('，未匹配 '+an.unmatched.length+' 人'):'');
}window._scoreImport=null;
saveData();
closeModal();
renderScores();
showToast(msg);
}
function importTimetable(ev){var f=ev.target.files[0];if(!f)return;showToast('正在读取 '+f.name);var isExcel=f.name.match(/\.(xlsx|xls)$/i);if(isExcel){readFileExcel(f,function(err,data){if(err){showToast('Excel读取失败：'+err.message);return;}processTimetableData(data);});}else{readFileSmart(f,function(err,text){if(!text){showToast('文件读取失败');return;}var lines=text.split(/\r?\n/).filter(function(l){return l.trim();});var data=[];lines.forEach(function(l){data.push(parseCSVLine(l));});processTimetableData(data);});}ev.target.value='';}
function processTimetableData(data){if(!Array.isArray(data)||data.length<1){showToast('课表数据为空');return;}var days=[{re:/周一|星期一|礼拜一/,key:'mon'},{re:/周二|星期二|礼拜二/,key:'tue'},{re:/周三|星期三|礼拜三/,key:'wed'},{re:/周四|星期四|礼拜四/,key:'thu'},{re:/周五|星期五|礼拜五/,key:'fri'}];var dayCols={};var headerRow=-1;for(var r=0;r<Math.min(data.length,15);r++){var row=data[r]||[];for(var c=0;c<row.length;c++){var text=timetableText(row[c]);days.forEach(function(d){if(d.re.test(text)&&dayCols[d.key]===undefined)dayCols[d.key]=c;});}if(Object.keys(dayCols).length>=2){headerRow=r;break;}}if(headerRow<0){showToast('未识别到星期表头（需要 周一~周五 或 星期一~周五）');return;}var headerCells=(data[headerRow]||[]).map(timetableText);var labelCol=-1;headerCells.forEach(function(t,c){if(/^节\s*次$|^节$/.test(t))labelCol=c;});var firstDayCol=Math.min.apply(null,Object.keys(dayCols).map(function(k){return dayCols[k];}));var isTimeRe=/\d{1,2}\s*[:：.．]\s*\d{2}\s*[—~～－-]\s*\d{1,2}\s*[:：.．]\s*\d{2}/;var timeColScores=[];for(var c2=0;c2<headerCells.length;c2++){if(c2===labelCol||Object.keys(dayCols).some(function(k){return dayCols[k]===c2;}))continue;var hits=0;for(var rr=headerRow+1;rr<data.length;rr++){if(isTimeRe.test(timetableText((data[rr]||[])[c2])))hits++;}if(hits>=3)timeColScores.push({col:c2,hits:hits});}timeColScores.sort(function(a,b){return Math.abs(a.col-(labelCol>=0?labelCol:firstDayCol))-Math.abs(b.col-(labelCol>=0?labelCol:firstDayCol));});var timeColB=timeColScores.length?timeColScores[0].col:-1,timeColA=timeColScores.length>1?timeColScores[1].col:-1;var isDual=timeColA>=0;var timeLabels=[isDual?timetableText(headerCells[timeColA])||'时间A':'',timetableText(headerCells[timeColB])||'时间B'];var periods=[];for(var i=headerRow+1;i<data.length;i++){var row=data[i]||[];var cells=row.map(timetableText);if(!cells.some(Boolean))continue;var label=labelCol>=0?cells[labelCol]:'';var normT=function(v){return timetableText(v).replace(/：/g,':');};var timeB=timeColB>=0?normT(row[timeColB]):'';var timeA=timeColA>=0?normT(row[timeColA]):'';if(!timeB){for(var j=0;j<Math.min(cells.length,4);j++){if(/\d{1,2}\s*[:：]\s*\d{2}/.test(cells[j])){timeB=cells[j].replace(/：/g,':');break;}}}if(!label&&!timeA&&!timeB)continue;var dayTime={mon:'',tue:'',wed:'',thu:'',fri:''};Object.keys(dayCols).forEach(function(k){var value=timetableText(row[dayCols[k]]);if(value&&/^(周一|周二|周三|周四|周五|星期一|星期二|星期三|星期四|星期五)$/.test(value))value='';dayTime[k]=value;});var hasCourse=Object.keys(dayTime).some(function(k){return dayTime[k];});if(label||timeA||timeB||hasCourse){var p={label:label||('第'+(periods.length+1)+'节'),time:timeB||timeA,teacher:'',location:'',dayTime:dayTime};if(isDual)p.dualTime={a:timeA,b:timeB||timeA};periods.push(p);}}if(!periods.length){showToast('未识别到课程，请确认表格包含星期和课程内容');return;}showTimetablePreview(periods,isDual?'dual':'normal',timeLabels);}
function showTimetablePreview(periods,mode,timeLabels){var dayNames={mon:'周一',tue:'周二',wed:'周三',thu:'周四',fri:'周五'};window._ttPendingPeriods=periods;window._ttPendingMode=mode||'normal';window._ttPendingTimeLabels=timeLabels||[];var isDual=mode==='dual';var h='<h3>📥 课表识别预览</h3><p style="color:var(--text2);font-size:13px;margin-bottom:12px;">已识别 <b style="color:var(--accent);">'+periods.length+'</b> 个时段'+(isDual?'，检测到<b style="color:var(--accent);">双时间表</b>（'+esc(timeLabels[0]||'时间A')+' / '+esc(timeLabels[1]||'时间B')+'）':'')+'，请确认后导入：</p><div style="max-height:46vh;overflow:auto;border:1px solid var(--border);border-radius:var(--r-sm);"><table style="width:100%;border-collapse:collapse;font-size:12px;"><thead><tr><th style="padding:8px 6px;background:var(--card-hover);text-align:center;position:sticky;top:0;">节次</th>'+(isDual?'<th style="padding:8px 6px;background:var(--card-hover);text-align:center;position:sticky;top:0;">'+esc(timeLabels[0]||'时间A')+'</th><th style="padding:8px 6px;background:var(--card-hover);text-align:center;position:sticky;top:0;">'+esc(timeLabels[1]||'时间B')+'</th>':'<th style="padding:8px 6px;background:var(--card-hover);text-align:center;position:sticky;top:0;">时间</th>')+'<th style="padding:8px 6px;background:var(--card-hover);text-align:center;position:sticky;top:0;">周一</th><th style="padding:8px 6px;background:var(--card-hover);text-align:center;position:sticky;top:0;">周二</th><th style="padding:8px 6px;background:var(--card-hover);text-align:center;position:sticky;top:0;">周三</th><th style="padding:8px 6px;background:var(--card-hover);text-align:center;position:sticky;top:0;">周四</th><th style="padding:8px 6px;background:var(--card-hover);text-align:center;position:sticky;top:0;">周五</th></tr></thead><tbody>';periods.forEach(function(p){h+='<tr><td style="padding:6px;border:1px solid var(--border);text-align:center;font-weight:600;white-space:nowrap;">'+esc(p.label)+'</td>';if(isDual){var dt=p.dualTime||{};h+='<td style="padding:6px;border:1px solid var(--border);text-align:center;color:var(--text3);white-space:nowrap;">'+esc(dt.a||'—')+'</td><td style="padding:6px;border:1px solid var(--border);text-align:center;color:var(--text3);white-space:nowrap;">'+esc(dt.b||'—')+'</td>';}else{h+='<td style="padding:6px;border:1px solid var(--border);text-align:center;color:var(--text3);white-space:nowrap;">'+esc(p.time||'—')+'</td>';}['mon','tue','wed','thu','fri'].forEach(function(k){var v=p.dayTime&&p.dayTime[k];h+='<td style="padding:6px;border:1px solid var(--border);text-align:center;'+(v?'color:var(--accent);font-weight:600;':'color:var(--text3);')+'">'+(v?esc(v):'—')+'</td>';});h+='</tr>';});h+='</tbody></table></div><div class="modal-actions"><button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="applyTimetableImport()">确认导入</button></div>';openModal(h);}
function applyTimetableImport(){if(!window._ttPendingPeriods)return;setTT({mode:window._ttPendingMode||'normal',periods:window._ttPendingPeriods,timeLabels:window._ttPendingTimeLabels||[]});window._ttPendingPeriods=null;window._ttPendingMode=null;window._ttPendingTimeLabels=null;saveData();closeModal();renderTimetable();renderDashboard();showToast('课表已导入成功');}
function clearTimetable(){var g=globalTTOn();
uiConfirm(g?'当前为全局共享课表，删除后所有班级的课表都会被清空。':'确认删除当前课表吗？删除后本班课表将被清空。',{title:'🗑 删除课表',danger:true,okText:'删除'}).then(function(ok){if(!ok)return;
setTT({mode:'normal',periods:[]});
saveData();
renderTimetable();
renderDashboard();
showToast(g?'全局课表已删除':'课表已删除');
});
}function resetTimetable(){var g=globalTTOn();
uiConfirm(g?'当前为全局共享课表，恢复后所有班级都会变回初始课表。':'确认恢复为初始空课表吗？',{title:'↺ 恢复初始课表',danger:true,okText:'恢复'}).then(function(ok){if(!ok)return;
setTT(defaultTT());
saveData();
renderTimetable();
renderDashboard();
showToast('课表已恢复');
});
}
function timetableText(v){return String(v==null?'':v).replace(/\s+/g,' ').trim();}
function parseCSVLine(line){var result=[];var current='';var inQuotes=false;for(var i=0;i<line.length;i++){var c=line[i];if(c==='"'){if(inQuotes&&line[i+1]==='"'){current+='"';i++;}else{inQuotes=!inQuotes;}}else if(c===','&&!inQuotes){result.push(current);current='';}else{current+=c;}}result.push(current);return result;}
function renderAll(){renderClassSelector();renderDashboard();renderProjectsDash();renderTimetable();renderClassRecord();renderStudents();renderLeaves();renderHomework();renderScores();renderCommunications();renderTodos();renderProjects();renderRemoteCall();onSeatModeChange();renderBackup();}

function renderMultiClass(){var container=document.getElementById('multiClassContainer');var classes=db.classes;if(!classes.length){container.innerHTML='<div class="card empty"><div class="empty-emoji">🏠</div><p>暂无班级，请先创建班级</p></div>';return;}var sh=multiShow();var mrow=function(key,label,val,color){if(!sh.stats[key])return'';return'<div class="mc-stat-row"><span class="mc-label">'+label+'</span><span class="mc-val"'+(color?' style="color:'+color+';"':'')+'>'+val+'</span></div>';};var h='<div class="mc-card"><div class="mc-card-title"><span class="ct-left"><span class="ct-emoji">📊</span>班级概览</span><button class="mc-edit-btn" onclick="editMultiClassCards()">✏ 编辑内容</button></div><div class="mc-grid">';classes.forEach(function(cls){var ts=getDateStr(0),att=cls.attendance[ts]||{},pr=0,lt=0,ab=0,lv=0;Object.keys(att).forEach(function(pk){var pa=att[pk];if(typeof pa!=='object')return;Object.keys(pa).forEach(function(sid){var st=pa[sid];if(st==='present'||!st)pr++;else if(st==='late')lt++;else if(st==='absent')ab++;else if(st==='leave')lv++;});});var pend=cls.todos.filter(function(t){return!t.done;}).length;var hwp=cls.homework.filter(function(hw){return hw.dueDate>=ts;}).length;h+='<div class="mc-class-card"><div class="mc-class-name">👥 '+esc(cls.name)+' ('+cls.students.length+'人)</div>';h+=mrow('total','学生总数',cls.students.length);h+=mrow('present','今日出勤',pr,'#22c55e');h+=mrow('late','今日迟到',lt,'#f59e0b');h+=mrow('leave','今日请假',lv,'#3b82f6');h+=mrow('absent','今日缺勤',ab,'#ef4444');h+=mrow('todos','待办事项',pend);h+=mrow('homework','待收作业',hwp);h+='</div>';});h+='</div></div>';if(sh.showTimetable){h+='<div class="mc-card"><div class="mc-card-title"><span class="ct-left"><span class="ct-emoji">📅</span>各班级课表速览</span><button class="mc-edit-btn" onclick="editMultiClassCards()">✏ 编辑内容</button></div><div class="mc-grid">';classes.forEach(function(cls){var tt=cls.timetable||{periods:[]};var todayKey=['mon','tue','wed','thu','fri'][new Date().getDay()===0?4:new Date().getDay()-1];var todayCourses=tt.periods.filter(function(p){return p.dayTime&&p.dayTime[todayKey];});h+='<div class="mc-class-card"><div class="mc-class-name">📅 '+esc(cls.name)+'</div>';if(todayCourses.length){todayCourses.forEach(function(p){h+='<div style="font-size:12px;padding:3px 0;border-bottom:1px solid var(--border);"><strong>'+esc(p.label)+'</strong> '+esc(p.dayTime[todayKey])+(p.teacher?' · '+esc(p.teacher):'')+(p.location?' · 📍'+esc(p.location):'')+'</div>';});}else{h+='<div style="font-size:12px;color:var(--text2);padding:8px 0;">今日无课程</div>';}h+='</div>';});h+='</div></div>';}container.innerHTML=h;}
function multiShow(){var m=db.multiShow||{};if(!m.stats)m.stats={};var d={total:true,present:true,late:true,leave:true,absent:true,todos:true,homework:true};Object.keys(d).forEach(function(k){if(m.stats[k]===false)d[k]=false;});return{stats:d,showTimetable:m.showTimetable!==false};}
function editMultiClassCards(){var sh=multiShow();var defs=[['total','学生总数'],['present','今日出勤'],['late','今日迟到'],['leave','今日请假'],['absent','今日缺勤'],['todos','待办事项'],['homework','待收作业']];var h='<h3>✏ 编辑看板内容</h3><p style="color:var(--text2);font-size:13px;margin-bottom:14px;">勾选班级概览卡片中要显示的数据项，以及是否显示课表速览。</p>';h+='<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px 18px;margin-bottom:16px;">';defs.forEach(function(d){h+='<label style="display:flex;align-items:center;gap:8px;font-size:13px;cursor:pointer;"><input type="checkbox" id="mcs_'+d[0]+'"'+(sh.stats[d[0]]?' checked':'')+'> '+d[1]+'</label>';});h+='</div>';h+='<label style="display:flex;align-items:center;gap:8px;font-size:13px;cursor:pointer;"><input type="checkbox" id="mcs_tt"'+(sh.showTimetable?' checked':'')+'> 显示「各班级课表速览」</label>';h+='<div class="modal-actions"><button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="saveMultiClassEdit()">保存</button></div>';openModal(h);}
function saveMultiClassEdit(){var stats={};['total','present','late','leave','absent','todos','homework'].forEach(function(k){var cb=document.getElementById('mcs_'+k);stats[k]=!cb||cb.checked;});var ttc=document.getElementById('mcs_tt');db.multiShow={stats:stats,showTimetable:!ttc||ttc.checked};saveData();closeModal();renderMultiClass();showToast('看板显示内容已更新');}
function exportExcel(filename,sheetName,headers,rows){if(typeof XLSX==='undefined'){showToast('Excel 组件未加载，请重启应用');return;}var aoa=[headers].concat(rows.map(function(r){return r.map(function(c){return c==null?'':c;});}));var wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(aoa),sheetName);var out=XLSX.write(wb,{bookType:'xlsx',type:'array'});var b=new Blob([out],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=filename;a.click();URL.revokeObjectURL(u);showToast(filename+' 已导出');}
function exportScoresExcel(){var cls=curClass();if(!cls.scores.length){showToast('暂无成绩记录');return;}var headers=['考试名称','考试日期'];cls.students.forEach(function(s){headers.push(s.name);});var rows=cls.scores.map(function(ex){var row=[ex.name,ex.date];cls.students.forEach(function(s){var sc=ex.entries[s.id];row.push(sc===''||sc===undefined?'':sc);});return row;});exportExcel('成绩记录_'+getDateStr(0)+'.xlsx','成绩记录',headers,rows);}
function exportStudentsExcel(){var cls=curClass();var headers=['学号','姓名','性别','年级','身份证号','联系电话','父亲姓名','父亲电话','母亲姓名','母亲电话','家庭地址','家庭性质','分组','备注'];var rows=cls.students.map(function(s){return[s.studentNo,s.name,s.gender,s.grade||'',s.idCard||'',s.phone||'',s.fatherName||'',s.fatherPhone||'',s.motherName||'',s.motherPhone||'',s.homeAddress||'',s.familyType||'',s.group,s.notes||''];});exportExcel('学生名册_'+getDateStr(0)+'.xlsx','学生名册',headers,rows);}
function exportLeaveExcel(){var cls=curClass();if(!cls.leaves||!cls.leaves.length){showToast('暂无请假记录');return;}var smap={};cls.students.forEach(function(s){smap[s.id]=s;});var rows=cls.leaves.slice().sort(function(a,b){return b.startDate<a.startDate?-1:1;}).map(function(l){var s=smap[l.studentId]||{};var days=Math.round((new Date(l.endDate)-new Date(l.startDate))/86400000)+1;return[s.name||'',s.studentNo||'',l.type||'',l.startDate,l.endDate,days,l.status==='returned'?'已销假':'请假中',l.reason||'',l.notes||''];});var headers=['学生姓名','学号','请假类型','开始日期','结束日期','天数','状态','请假事由','备注'];exportExcel('请假记录_'+getDateStr(0)+'.xlsx','请假记录',headers,rows);}
var TITLE_KEY='appTitle';
function loadAppTitle(){var t=metaGet(TITLE_KEY);if(t){var h1=document.getElementById('appTitle');if(h1)h1.textContent=t;}}
function saveAppTitle(){var h1=document.getElementById('appTitle');if(h1)metaSet(TITLE_KEY,h1.textContent.trim());}
function applySidebarConfig(){
  var config=loadSidebarConfig();if(!config)return;
  var order=config.order||[];var hidden=config.hidden||[];
  var nav=document.getElementById('sidebarNav');if(!nav)return;
  // 默认分区归属（key 与 DOM 分区标题一致，含 emoji；无已保存分组时兜底，保证新增项归位、分区永不错乱）
  var DEFAULT_SECTIONS={
    '📊 常用':['dashboard','schedule','seats'],
    '🏫 班级管理':['students','todos','attendance','classrecord','scores','homework','communication'],
    '⚙️ 系统':['remotecall','projects','assistant','multiclass','push','backup'],
    '📌 其他':['settings','about']
  };
  var byPage={};Array.from(nav.querySelectorAll('.nav-item')).forEach(function(item){byPage[item.dataset.page]=item;});
  // 分区归属：优先用保存的分组；否则用默认分区（旧配置或新增项都按默认归位，不跨区）
  var savedSec=config.sections||null;
  var rank={};order.forEach(function(p,i){if(rank[p]===undefined)rank[p]=i;});
  // 隐藏（只改 display，不移动 DOM）
  Object.keys(byPage).forEach(function(p){if(hidden.indexOf(p)>=0&&LOCKED_PAGES.indexOf(p)<0)byPage[p].style.display='none';});
  // 1) 离线计算每个分区应包含的页面
  var plan=[];var cur='';
  Array.from(nav.children).forEach(function(el){
    var cls=el.classList||{contains:function(){return false;}};
    if(cls.contains('nav-section')){cur=(el.textContent||'').trim();plan.push({title:cur,el:el,items:[]});}
    else if(cls.contains('nav-item')&&cur){plan[plan.length-1].items.push(el.dataset.page);}
  });
  var claimed={};
  var defaultOwner={};Object.keys(DEFAULT_SECTIONS).forEach(function(t){(DEFAULT_SECTIONS[t]||[]).forEach(function(p){if(defaultOwner[p]===undefined)defaultOwner[p]=t;});});
  plan.forEach(function(sec){
    // 优先用保存的分区归属，否则用默认分区（旧配置按默认归位，分区不出错）
    var base=savedSec&&savedSec[sec.title]?savedSec[sec.title].slice():(DEFAULT_SECTIONS[sec.title]||[]).slice();
    var list=[];
    base.forEach(function(p){if(byPage[p]&&!claimed[p]){list.push(p);claimed[p]=true;}});
    sec.list=list;
  });
  // 2) 兜底：仍未认领的页面（新增功能页）按默认归属补入对应分区，无默认归属则按当前 DOM 分区
  plan.forEach(function(sec){
    var extra=[];
    sec.items.forEach(function(p){
      if(byPage[p]&&!claimed[p]&&(defaultOwner[p]===undefined||defaultOwner[p]===sec.title)){extra.push(p);claimed[p]=true;}
    });
    if(extra.length)sec.list=sec.list.concat(extra);
  });
  // 3) 分区内按保存顺序排序（未记录的按原顺序）
  plan.forEach(function(sec){
    sec.list.sort(function(a,b){
      var ra=rank[a],rb=rank[b];
      if(ra===undefined&&rb===undefined)return 0;
      if(ra===undefined)return 1;
      if(rb===undefined)return -1;
      return ra-rb;
    });
  });
  // 4) 重建 DOM：按原顺序输出分区标题 + 其归属项，游离项/其他节点保持在原位
  var original=Array.from(nav.children);
  original.forEach(function(el){nav.removeChild(el);});
  var planIdx=0;
  original.forEach(function(el){
    var cls=el.classList||{contains:function(){return false;}};
    if(cls.contains('nav-section')){
      var sec=plan[planIdx++];
      nav.appendChild(el);
      if(sec)sec.list.forEach(function(p){if(byPage[p])nav.appendChild(byPage[p]);});
    } else if(cls.contains('nav-item')){
      // 游离项（理论不存在）由所属分区统一输出；这里跳过避免重复
    } else {
      nav.appendChild(el);
    }
  });
}
