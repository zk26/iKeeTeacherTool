var THEMES=[
{id:"light",name:"经典浅紫",desc:"浅色 · 优雅紫",dark:false,swatch:["#f0f2ff","#6c5ce7","#ff6b9d"]},
{id:"cute",name:"草莓奶油",desc:"浅色 · 甜粉",dark:false,swatch:["#fdf2f6","#ec4899","#f472b6"]},
{id:"fire",name:"暖橙火",desc:"浅色 · 活力橙",dark:false,swatch:["#fff8f3","#ea580c","#f79255"]},
{id:"minimal",name:"雾灰简约",desc:"浅色 · 极简灰",dark:false,swatch:["#fafafa","#475569","#64748b"]},
{id:"dark",name:"经典深色",desc:"深色 · 暗夜青",dark:true,swatch:["#0a0a1a","#00f5ff","#ff6b9d"]},
{id:"deep",name:"深空蓝紫",desc:"深色 · 蓝紫",dark:true,swatch:["#0a0e27","#4f7cff","#8b5cf6"]},
{id:"tech",name:"深夜电蓝",desc:"深色 · 科技青",dark:true,swatch:["#0b0f1d","#38bdf8","#22d3ee"]},
{id:"ember",name:"暖棕夜",desc:"深色 · 炉火棕",dark:true,swatch:["#15120f","#f97316","#fb923c"]},
{id:"forest",name:"静谧森绿",desc:"深色 · 森林绿",dark:true,swatch:["#0d1a13","#22c55e","#4ade80"]},
{id:"gold",name:"黑金轻奢",desc:"深色 · 黑金",dark:true,swatch:["#12110e","#d4a017","#f0c75e"]}
];
function themeDef(id){for(var i=0;i<THEMES.length;i++){if(THEMES[i].id===id)return THEMES[i];}return null;}
function applyTheme(id,skipSave){var d=themeDef(id);if(!d){id="light";d=themeDef(id);}document.documentElement.setAttribute("data-theme",id);var t=document.getElementById("themeToggle");if(t)t.textContent=d.dark?"🌙":"☀️";if(!skipSave){try{localStorage.setItem("ctw_theme",id);localStorage.setItem(d.dark?"ctw_theme_dark":"ctw_theme_light",id);}catch(e){}}}
function setTheme(id){applyTheme(id);renderSettings();showToast("已切换主题");}
function toggleTheme(){var cur=document.documentElement.getAttribute("data-theme")||"light";var d=themeDef(cur);var wantDark=!(d&&d.dark);var saved;try{saved=localStorage.getItem(wantDark?"ctw_theme_dark":"ctw_theme_light");}catch(e){}var target=saved&&themeDef(saved)?saved:(wantDark?"dark":"light");applyTheme(target);if(document.getElementById("settingsWrap")&&document.getElementById("page-settings")&&document.getElementById("page-settings").classList.contains("active"))renderSettings();}
function loadTheme(){var t=null;try{t=localStorage.getItem("ctw_theme");}catch(e){}applyTheme(t||"light",true);}function switchPage(p){document.querySelectorAll('.page').forEach(function(x){x.classList.remove('active');});document.querySelectorAll('.nav-item').forEach(function(x){x.classList.remove('active');});document.getElementById('page-'+p).classList.add('active');var n=document.querySelector('.nav-item[data-page="'+p+'"]');if(n)n.classList.add('active');var fn={dashboard:renderDashboard,schedule:renderTimetable,classrecord:renderClassRecord,students:renderStudents,attendance:renderLeaves,homework:renderHomework,scores:renderScores,communication:renderCommunications,todos:renderTodos,projects:renderProjects,seats:renderSeats,backup:renderBackup,multiclass:renderMultiClass,push:renderPush,remotecall:renderRemoteCall,assistant:initAssistantPage,about:renderAbout,settings:renderSettings}[p];if(fn)fn();document.querySelector('.sidebar').classList.remove('open');}
function showToast(m){if(!m)return;if(typeof APP_SETTINGS!=='undefined'&&APP_SETTINGS.popup===false)return;var t=document.getElementById('toast');t.innerHTML='✓ '+m;t.classList.add('show');clearTimeout(window._tt);window._tt=setTimeout(function(){t.classList.remove('show');},2200);}
function openAuthorSite(){var url='https://ikee002.top';if(typeof hasBridge==='function'&&hasBridge()&&ikee.openExternal){ikee.openExternal(url).catch(function(){});}else{try{window.open(url,'_blank');}catch(e){}}}
function addDashTodo(){var el=document.getElementById('dashTodoInput');if(!el)return;var v=(el.value||'').trim();if(!v){showToast('请输入待办内容');return;}curTodos().push({id:uid(),title:v,dueDate:getDateStr(0),priority:'medium',location:'',notifyTime:'',done:false});saveData();el.value='';renderDashboard();showToast('已添加待办');}
function toggleDashTodo(id){var t=curTodos().find(function(x){return x.id===id;});if(!t)return;t.done=true;t.doneDate=getDateStr(0);saveData();renderDashboard();showToast('✅ 已完成：'+t.title);}
function esc(s){if(s==null)return'';var d=document.createElement('div');d.textContent=String(s);return d.innerHTML;}
function openModal(h){document.getElementById('modalContent').innerHTML=h;document.getElementById('modalOverlay').classList.add('show');}
function closeModal(){document.getElementById('modalOverlay').classList.remove('show');}
function periodTimeOf(p,axis){var dt=p.dualTime||{};if(axis==='a')return dt.a||p.time||'';if(axis==='b')return dt.b||p.time||'';return p.time||'';}
function inferAxisByContent(p){var tt=curTT();var tl=(tt.timeLabels&&tt.timeLabels.length===2)?tt.timeLabels:['时间A','时间B'];var dkMap={0:'fri',1:'mon',2:'tue',3:'wed',4:'thu',5:'fri',6:null},dk=dkMap[new Date().getDay()];var cn=dk&&p.dayTime?(p.dayTime[dk]||''):'';if(!cn)return null;if(/高|初/.test(cn)){for(var i=0;i<2;i++){if(/高|初/.test(tl[i]))return i===0?'a':'b';}return 'b';}if(/^\d/.test(cn)){for(var j=0;j<2;j++){if(/小学/.test(tl[j]))return j===0?'a':'b';}return 'a';}return null;}
function periodEffAxis(p,tt){if(!tt||tt.mode!=='dual')return null;var x=p.timeAxis;if(x!=='a'&&x!=='b'){x=(curClass()||{}).timeAxis;if(x!=='a'&&x!=='b')x=inferAxisByContent(p);}return x;}
function getCurrentPeriod(){var tt=curTT();if(!tt.periods||!tt.periods.length)return null;var now=new Date(),h=now.getHours(),m=now.getMinutes(),nm=h*60+m;var isDual=tt.mode==='dual';for(var i=0;i<tt.periods.length;i++){var p=tt.periods[i];var ax=periodEffAxis(p,tt);var cands=isDual?(ax?[(ax==='a'?'a':'b')]:['','a','b']):[''];for(var ci=0;ci<cands.length;ci++){var t=periodTimeOf(p,cands[ci]),mt=(t||'').match(/(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})/);if(mt){var s=parseInt(mt[1])*60+parseInt(mt[2]),e=parseInt(mt[3])*60+parseInt(mt[4]);if(nm>=s&&nm<e)return{period:p,index:i,matchTime:t,axis:cands[ci]||null};}}}return null;}
function curClassTimeAxis(){var a=(curClass()||{}).timeAxis||'auto';return a;}
function renderDashboard(){document.getElementById('dashDate').textContent=new Date().toLocaleDateString('zh-CN',{year:'numeric',month:'long',day:'numeric',weekday:'long'});var cls=curClass(),ts=getDateStr(0);if(!cls.leaves)cls.leaves=[];var todayLeaves=cls.leaves.filter(function(l){return l.startDate<=ts&&l.endDate>=ts;}),activeLeaves=cls.leaves.filter(function(l){return l.status!=='returned';});var total=cls.students.length,pend=curTodos().filter(function(t){return!t.done;}).length,hwp=cls.homework.filter(function(h){return h.dueDate>=ts;}).length;document.getElementById('dashStats').innerHTML=[statCard(total,'学生总数','👥','students','#page-students .card'),statCard(todayLeaves.length,'今日请假','🏖️','attendance','#leaveList'),statCard(activeLeaves.length,'请假中','📋','attendance','#leaveList'),statCard(pend,'待办事项','📌','todos','#page-todos .affairs-top .card'),statCard(hwp,'待收作业','📝','homework','#hwList'),statCard(cls.communications.length,'沟通记录','💬','communication','#commList')].join('');var cp=getCurrentPeriod(),cc=document.getElementById('currentPeriodCard');if(cp){var dn=['周日','周一','周二','周三','周四','周五','周六'],dkMap={0:'fri',1:'mon',2:'tue',3:'wed',4:'thu',5:'fri',6:null},dk=dkMap[new Date().getDay()];cc.innerHTML='<div class="current-period-card" style="cursor:pointer;" onclick="dashGo(\'schedule\',\'#timetableContainer\')"><div class="cp-info"><div class="cp-emoji">📚</div><div class="cp-text"><div class="cp-label">当前正在上课</div><div class="cp-name">'+esc(cp.period.label)+': '+(dk&&cp.period.dayTime&&cp.period.dayTime[dk]?esc(cp.period.dayTime[dk]):'未安排')+'</div></div></div><div class="cp-time"><div class="cp-day">'+dn[new Date().getDay()]+'</div>'+esc(cp.matchTime||cp.period.time)+'</div></div>';}else{var tt=curTT();cc.innerHTML=(tt.periods&&tt.periods.length)?'<div class="current-period-card" style="opacity:0.7;cursor:pointer;" onclick="dashGo(\'schedule\',\'#timetableContainer\')"><div class="cp-info"><div class="cp-emoji">🌙</div><div class="cp-text"><div class="cp-label">当前不在上课时间</div></div></div></div>':'';}var ch=document.getElementById('dashAttChart'),lb=document.getElementById('dashAttLabels'),dt=[];for(var d=6;d>=0;d--){var dt2=new Date();dt2.setDate(dt2.getDate()-d);var ds=dt2.toISOString().slice(0,10),lc=cls.leaves.filter(function(l){return l.startDate<=ds&&l.endDate>=ds;}).length;dt.push({date:(dt2.getMonth()+1)+'/'+dt2.getDate(),count:lc});}var mx=Math.max.apply(null,dt.map(function(x){return x.count;}))||1;ch.innerHTML=dt.map(function(x){var h=mx>0?Math.round(x.count/mx*100):0;if(h<4&&x.count>0)h=4;return'<div class="bar" style="height:'+h+'%"><span class="bar-val">'+x.count+'人</span></div>';}).join('');lb.innerHTML=dt.map(function(x){return'<span>'+x.date+'</span>';}).join('');var td=curTodos().filter(function(t){return!t.done;}).slice(0,8);document.getElementById('dashTodos').innerHTML=td.length?''.concat(td.map(function(t){return'<div class="todo-item dash-todo-item" onclick="event.stopPropagation();toggleDashTodo(\''+t.id+'\')" title="点击标记完成"><span class="dash-todo-check">✓</span><div class="todo-content"><div class="todo-title">'+esc(t.title)+'</div><div class="todo-meta">截止：'+t.dueDate+'</div></div><span class="tag tag-'+t.priority+'">'+(t.priority==='high'?'紧急':t.priority==='medium'?'重要':'一般')+'</span></div>';}).join('')):'<div class="empty"><div class="empty-emoji">🎉</div><p>暂无待办，太棒了！</p></div>';var smapD={};cls.students.forEach(function(s){smapD[s.id]=s;});document.getElementById('dashAttGrid').innerHTML=todayLeaves.length?todayLeaves.map(function(l){var s=smapD[l.studentId]||{};return'<div class="att-cell"><div class="att-name">'+esc(s.name||'未知')+'</div><div class="att-status leave">'+esc(l.type||'请假')+'</div></div>';}).join(''):'<div style="grid-column:1/-1;color:var(--text2);padding:14px;text-align:center;font-size:13px;">今日无人请假 ✨</div>';var tt=curTT();var todayKey=['mon','tue','wed','thu','fri'][new Date().getDay()===0?4:new Date().getDay()-1];if(todayKey){var dayCards=tt.periods.filter(function(p){return p.dayTime&&p.dayTime[todayKey];}).map(function(p){return'<div style="background:var(--card);border:1px solid var(--border);border-radius:var(--r-sm);padding:12px;"><div style="font-weight:600;font-size:13px;color:var(--accent);">'+esc(p.label)+'</div><div style="font-size:14px;font-weight:700;margin-top:4px;">'+esc(p.dayTime[todayKey])+'</div>'+(p.teacher?'<div style="font-size:11px;color:var(--text2);margin-top:2px;">👤 '+esc(p.teacher)+'</div>':'')+(p.location?'<div style="font-size:11px;color:var(--accent4);margin-top:2px;">📍 '+esc(p.location)+'</div>':'')+'<div style="font-size:10px;color:var(--text3);margin-top:4px;">'+esc(p.time)+'</div></div>';}).join('');document.getElementById('dashTodaySchedule').innerHTML=dayCards||'<div style="color:var(--text2);padding:20px;text-align:center;">今日无课程安排</div>';}}
function statCard(n,l,e,page,el){return'<div class="stat-card"'+(page?' style="cursor:pointer;" onclick="dashGo(\''+page+'\',\''+(el||'')+'\')"':'')+'><div class="stat-emoji">'+e+'</div><div class="stat-num">'+n+'</div><div class="stat-label">'+l+'</div></div>';}
function dashGo(page,sel){switchPage(page);
if(sel)flashEl(sel);
}function flashEl(sel){var el=document.querySelector(sel);
if(!el)return;
el.classList.add('hl-flash');
setTimeout(function(){el.classList.remove('hl-flash');
},2400);
}
function renderTimetable(){var tt=curTT(),md=document.getElementById('ttMode');if(md)md.value=tt.mode||'normal';
var sb=document.getElementById('ttShareBtn');
if(sb){if(globalTTOn()){sb.className='btn btn-primary';
sb.innerHTML='🌐 已全局共享';
sb.title='所有班级共用此课表，点击取消共享';
}else{sb.className='btn btn-outline';
sb.innerHTML='🌐 共享全局';
sb.title='把当前课表共享给所有班级使用';
}}var c=document.getElementById('timetableContainer');if(!tt.periods||!tt.periods.length){c.innerHTML='<div class="card empty"><div class="empty-emoji">📅</div><p>暂无课表，点击右上角"编辑课表"开始设置</p></div>';return;}var days=['mon','tue','wed','thu','fri','sat','sun'],dl=['周一','周二','周三','周四','周五','周六','周日'],now=new Date(),ti=(now.getDay()+6)%7;var cp=getCurrentPeriod(),ci=cp?cp.index:-1;var dbl={},span={};for(var mi=0;mi<tt.periods.length-1;mi++){days.forEach(function(d){var a=tt.periods[mi].dayTime?(tt.periods[mi].dayTime[d]||''):'',b=tt.periods[mi+1].dayTime?(tt.periods[mi+1].dayTime[d]||''):'';if(a&&a===b){dbl[mi+'_'+d]=true;span[(mi+1)+'_'+d]=true;}});}var tl=(tt.timeLabels&&tt.timeLabels.length===2)?tt.timeLabels:['时间A','时间B'];var cw=(tt.sizes&&tt.sizes.cols)||{},rh=(tt.sizes&&tt.sizes.rows)||{};var colw=function(key,def){var v=cw[key];return ' style="width:'+(v>0?v:def)+'px;"';};var h='<div class="tt-scroll"><div class="timetable"><table style="table-layout:fixed;"><colgroup><col id="ttcol-label"'+colw('label',90)+'>'+(tt.mode==='dual'?'<col id="ttcol-t1"'+colw('t1',120)+'><col id="ttcol-t2"'+colw('t2',120)+'>':'<col id="ttcol-t1"'+colw('t1',120)+'>')+days.map(function(d){return '<col id="ttcol-'+d+'"'+colw(d,110)+'>';}).join('')+'</colgroup><thead><tr><th><div class="th-inner">节次</div><div class="tt-col-handle" data-key="label" title="拖动调整列宽"></div></th>';if(tt.mode==='dual'){h+='<th><div class="th-inner">'+esc(tl[0])+'</div><div class="tt-col-handle" data-key="t1" title="拖动调整列宽"></div></th><th><div class="th-inner">'+esc(tl[1])+'</div><div class="tt-col-handle" data-key="t2" title="拖动调整列宽"></div></th>';}else{h+='<th><div class="th-inner">时间</div><div class="tt-col-handle" data-key="t1" title="拖动调整列宽"></div></th>';}dl.forEach(function(d,i){h+='<th'+(i===ti?' style="background:var(--accent-bg);color:var(--accent);"':'')+'><div class="th-inner">'+d+'</div><div class="tt-col-handle" data-key="'+d+'" title="拖动调整列宽"></div></th>';});h+='</tr></thead><tbody>';tt.periods.forEach(function(p,idx){var ic=(idx===ci),rowH=rh[idx]>0?' style="height:'+rh[idx]+'px;"':'';h+='<tr'+(ic&&!rh[idx]?' style="background:var(--accent-bg);"':rowH+(ic?' class="tt-row-now"':''))+'>';

h+='<td class="tt-period-label"'+(ic?' style="color:var(--accent);"':'')+'>'+esc(p.label)+'<div class="tt-row-handle" data-idx="'+idx+'" title="拖动调整行高"></div></td>';if(tt.mode==='dual'){var dt=p.dualTime||{};h+='<td class="tt-time">'+esc(dt.a||'')+'</td><td class="tt-time">'+esc(dt.b||p.time||'')+'</td>';}else{h+='<td class="tt-time">'+esc(p.time)+'</td>';}days.forEach(function(d,di){if(span[idx+'_'+d])return;var cn=p.dayTime?(p.dayTime[d]||''):'',tc=esc(p.teacher||''),isT=(di===ti),sp=dbl[idx+'_'+d]?2:1,cls='tt-cell';if(cn)cls+=' has-class';if(ic&&isT)cls+=' current-period';h+='<td class="'+cls+'"'+(sp>1?' rowspan="2"':'')+' data-period="'+idx+'" data-day="'+d+'"'+(isT?' style="background:rgba(108,92,231,0.03);"':'')+' oncontextmenu="ttCellContextMenu(event,this)">';if(cn)h+='<div'+(ic&&isT?' class="tt-now-text"':'')+'>'+esc(cn)+'</div>';if(tc)h+='<div class="tt-teacher">'+tc+'</div>';var loc=esc(p.location||'');if(loc)h+='<div class="tt-teacher" style="color:var(--accent4);">📍'+loc+'</div>';if(sp>1)h+='<div class="tt-double-badge">连堂</div>';h+='</td>';});h+='</tr>';});h+='</tbody></table></div></div><div style="font-size:12px;color:var(--text3);margin-top:10px;">💡 拖动表头竖线和行底线可调整列宽行高；右键课程格可直接编辑内容；相邻两节内容相同会自动合并为「连堂」</div>';c.innerHTML=h;initTTResize();}
function initTTResize(){var table=document.querySelector('#timetableContainer .timetable table');if(!table)return;var tt=curTT();if(!tt.sizes)tt.sizes={cols:{},rows:{}};var sizes=tt.sizes;table.querySelectorAll('.tt-col-handle').forEach(function(hd){hd.onmousedown=function(e){e.preventDefault();e.stopPropagation();var key=hd.dataset.key,col=document.getElementById('ttcol-'+key);if(!col)return;var startX=e.clientX,w0=col.getBoundingClientRect().width;var move=function(ev){var nw=Math.max(50,Math.round(w0+ev.clientX-startX));col.style.width=nw+'px';};var up=function(){document.removeEventListener('mousemove',move);document.removeEventListener('mouseup',up);sizes.cols[key]=Math.round(col.getBoundingClientRect().width);saveData();showToastOnce('列宽已保存');};document.addEventListener('mousemove',move);document.addEventListener('mouseup',up);};});table.querySelectorAll('.tt-row-handle').forEach(function(hd){hd.onmousedown=function(e){e.preventDefault();e.stopPropagation();var idx=+hd.dataset.idx,tr=hd.closest('tr'),startY=e.clientY,h0=tr.getBoundingClientRect().height;var move=function(ev){var nh=Math.max(40,Math.round(h0+ev.clientY-startY));tr.style.height=nh+'px';};var up=function(){document.removeEventListener('mousemove',move);document.removeEventListener('mouseup',up);sizes.rows[idx]=Math.round(tr.getBoundingClientRect().height);saveData();showToastOnce('行高已保存');};document.addEventListener('mousemove',move);document.addEventListener('mouseup',up);};});}
var _ttToastTimer=null;function showToastOnce(msg){if(_ttToastTimer)return;showToast(msg);_ttToastTimer=setTimeout(function(){_ttToastTimer=null;},1500);}
function ttCellContextMenu(ev,el){ev.preventDefault();var idx=parseInt(el.dataset.period,10),d=el.dataset.day;var tt=curTT();var p=tt.periods[idx];if(!p)return;var cur=p.dayTime?(p.dayTime[d]||''):'';var dl={mon:'周一',tue:'周二',wed:'周三',thu:'周四',fri:'周五',sat:'周六',sun:'周日'};var h='<h3>✏️ 编辑课程 · '+esc(p.label)+' '+dl[d]+'</h3>';
if(tt.mode==='dual'){var tl=(tt.timeLabels&&tt.timeLabels.length===2)?tt.timeLabels:['时间A','时间B'],ax=p.timeAxis||curClassTimeAxis();h+='<div class="form-group"><label>上课时间轴（本节课按哪列时间上课）</label><select id="f_ttcell_axis" onchange="setPeriodTimeAxis('+idx+',this.value)"><option value="auto"'+(ax==='auto'?' selected':'')+'>自动匹配（按课程内容识别）</option><option value="a"'+(ax==='a'?' selected':'')+'>'+esc(tl[0])+'（第1列时间）</option><option value="b"'+(ax==='b'?' selected':'')+'>'+esc(tl[1])+'（第2列时间）</option></select></div>';}
h+='<div class="form-group"><label>课程内容</label><input type="text" id="f_ttcell_course" value="'+esc(cur)+'" placeholder="如：语文 / 5.2 / 高一4" onkeydown="if(event.key===\'Enter\'){saveTtCell('+idx+',\''+d+'\');}"></div>'
+'<div class="form-group"><label>授课教师（可选）</label><input type="text" id="f_ttcell_teacher" value="'+esc(p.teacher||'')+'"></div>'
+'<div class="form-group"><label>上课地点（可选）</label><input type="text" id="f_ttcell_location" value="'+esc(p.location||'')+'"></div>'
+'<div class="modal-actions"><button class="btn btn-danger" onclick="clearTtCell('+idx+',\''+d+'\')">清空此格</button><button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="saveTtCell('+idx+',\''+d+'\')">保存</button></div>';openModal(h);}
function setPeriodTimeAxis(idx,v){var tt=curTT(),p=tt.periods[idx];if(!p)return;p.timeAxis=(v==='a'||v==='b')?v:'auto';saveData();renderTimetable();renderDashboard();var nm={auto:'自动匹配',a:'第1列时间',b:'第2列时间'};showToast('本节课已按「'+nm[p.timeAxis]+'」识别');}
function saveTtCell(idx,d){var tt=curTT(),p=tt.periods[idx];if(!p)return;var v=document.getElementById('f_ttcell_course').value.trim();p.dayTime=p.dayTime||{mon:'',tue:'',wed:'',thu:'',fri:''};p.dayTime[d]=v;p.teacher=document.getElementById('f_ttcell_teacher').value.trim();p.location=document.getElementById('f_ttcell_location').value.trim();saveData();closeModal();renderTimetable();renderDashboard();showToast('已保存');}
function clearTtCell(idx,d){var tt=curTT(),p=tt.periods[idx];if(!p)return;p.dayTime=p.dayTime||{mon:'',tue:'',wed:'',thu:'',fri:''};p.dayTime[d]='';saveData();closeModal();renderTimetable();renderDashboard();showToast('已清空');}
function openTimetableModal(){var tt=curTT();window._ttModalMode=tt.mode||'normal';openTtModalInner();}
function ttPeriodRowHtml(p,i,isDual){var tl=(curTT().timeLabels&&curTT().timeLabels.length===2)?curTT().timeLabels:['时间A','时间B'];var h='<div style="border:1px solid var(--border);border-radius:var(--r-sm);padding:12px;margin-bottom:10px;"><div class="form-row" style="margin-bottom:8px;"><div class="form-group" style="flex:0 0 80px;"><label>节次</label><input type="text" id="tt_label_'+i+'" value="'+esc(p.label||'第'+(i+1)+'节')+'"></div>';if(isDual){var dt=p.dualTime||{};h+='<div class="form-group" style="flex:1;"><label>'+esc(tl[0])+'</label><input type="text" id="tt_time_a_'+i+'" value="'+esc(dt.a||p.time||'')+'" placeholder="08:00-08:40"></div><div class="form-group" style="flex:1;"><label>'+esc(tl[1])+'</label><input type="text" id="tt_time_b_'+i+'" value="'+esc(dt.b||'')+'" placeholder="08:00-08:40"></div>';}else{h+='<div class="form-group" style="flex:1;"><label>时间</label><input type="text" id="tt_time_'+i+'" value="'+esc(p.time||'')+'" placeholder="08:00-08:40"></div>';}h+='<div class="form-group" style="flex:1;"><label>授课教师</label><input type="text" id="tt_teacher_'+i+'" value="'+esc(p.teacher||'')+'" placeholder="教师姓名"></div><div class="form-group" style="flex:1;"><label>上课地点</label><input type="text" id="tt_location_'+i+'" value="'+esc(p.location||'')+'" placeholder="如：301教室/操场"></div></div>';['mon','tue','wed','thu','fri'].forEach(function(d,di){var v=p.dayTime?(p.dayTime[d]||''):'';h+='<div class="form-group" style="margin-bottom:6px;"><label>'+['周一','周二','周三','周四','周五'][di]+'</label><input type="text" id="tt_'+d+'_'+i+'" value="'+esc(v)+'" placeholder="科目"></div>';});return h+'</div>';}
function openTtModalInner(){var tt=curTT(),ps=tt.periods||[],isDual=window._ttModalMode==='dual';var h='<h3>📅 编辑课表</h3><div class="form-row" style="margin-bottom:12px;align-items:flex-end;gap:10px;"><div class="form-group" style="margin-bottom:0;flex:0 0 240px;"><label>时间模式</label><select id="tt_edit_mode" onchange="window._ttModalMode=this.value;openTtModalInner();"><option value="normal"'+(!isDual?' selected':'')+'>单时间</option><option value="dual"'+(isDual?' selected':'')+'>双时间（两列时间对照）</option></select></div><button class="btn btn-sm btn-accent" style="margin-bottom:2px;" onclick="clickOcrTimetable()">📷 OCR识别课表</button></div><div id="tt_periods_container">';ps.forEach(function(p,i){h+=ttPeriodRowHtml(p,i,isDual);});h+='</div><button class="btn btn-sm btn-outline" onclick="addTTP()" style="margin-bottom:14px;">+ 添加节次</button><div class="modal-actions"><button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="saveTT()">保存课表</button></div>';openModal(h);}
function addTTP(){var c=document.getElementById('tt_periods_container'),i=c.children.length;var t=document.createElement('div');t.innerHTML=ttPeriodRowHtml({label:'',time:'',teacher:'',location:'',dayTime:{}},i,window._ttModalMode==='dual');c.appendChild(t.firstChild);}
function saveTT(){var mode=document.getElementById('tt_edit_mode')?document.getElementById('tt_edit_mode').value:'normal',c=document.getElementById('tt_periods_container'),ps=[];for(var i=0;i<c.children.length;i++){var lb=document.getElementById('tt_label_'+i);if(!lb)continue;var tc=document.getElementById('tt_teacher_'+i),lc=document.getElementById('tt_location_'+i);var p={label:lb.value||('第'+(i+1)+'节'),time:'',teacher:tc?tc.value:'',location:lc?lc.value:'',dayTime:{}};if(mode==='dual'){var ea=document.getElementById('tt_time_a_'+i),eb=document.getElementById('tt_time_b_'+i);var a=ea?ea.value:'',b=eb?eb.value:'';p.time=b||a;p.dualTime={a:a,b:b};}else{var tm=document.getElementById('tt_time_'+i);p.time=tm?tm.value:'';}['mon','tue','wed','thu','fri'].forEach(function(d){var e=document.getElementById('tt_'+d+'_'+i);p.dayTime[d]=e?e.value:'';});ps.push(p);}setTT({mode:mode,periods:ps,timeLabels:(curTT().timeLabels&&curTT().timeLabels.length===2)?curTT().timeLabels:['时间A','时间B']});saveData();closeModal();renderTimetable();renderDashboard();showToast('课表已保存');}
function curCrDate(){var el=document.getElementById('crDate');
return (el&&el.value)||getDateStr(0);
}function renderClassRecord(){var wrap=document.getElementById('classRecordWrap');
if(!wrap)return;
var dateEl=document.getElementById('crDate');
if(dateEl&&!dateEl.value)dateEl.value=getDateStr(0);
var students=curStudents();
if(!students.length){wrap.innerHTML='<div class="card empty"><div class="empty-emoji">📖</div><p>暂无学生，请先在「学生名册」添加</p></div>';
return;
}var rec=getClassRecord(curCrDate());
var showGender=students.some(function(s){return String(s.gender||'').trim();
});
var showGrade=students.some(function(s){return String(s.grade||'').trim();
});
var h='<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:10px;font-size:12px;color:var(--text2);"><span>快捷输入：</span>';
['✅','❌','A','B','C'].forEach(function(ch){h+='<button class="btn btn-sm btn-outline" style="min-width:32px;padding:3px 8px;font-size:14px;" onclick="crQuickInput(\''+ch+'\')">'+ch+'</button>';
});
h+='<span style="color:var(--text3);">点击单元格后，点这里快速填入；列头文字可点击，填写课程或教学内容</span></div>';
h+='<div class="card" style="padding:0;overflow:hidden;"><div class="table-wrap"><table><thead><tr><th style="width:110px;">姓名</th>'+(showGender?'<th style="width:70px;">性别</th>':'')+(showGrade?'<th style="width:100px;">班级</th>':'')+rec.cols.map(function(c){return '<th style="min-width:150px;white-space:nowrap;"><span style="cursor:pointer;border-bottom:1px dashed var(--border-hi);" onclick="startRenameClassRecordCol(\''+c.id+'\',this)" title="点击填写课程或教学内容">'+esc(c.name)+'</span> <button class="btn btn-sm btn-danger" style="padding:1px 6px;font-size:11px;" onclick="delClassRecordColUI(\''+c.id+'\')" title="删除该列">×</button></th>';
}).join('')+'</tr></thead><tbody>';
students.forEach(function(s){var cells=rec.cells[s.id]||{};
h+='<tr><td><strong>'+esc(s.name)+'</strong></td>'+(showGender?'<td>'+esc(s.gender||'')+'</td>':'')+(showGrade?'<td>'+esc(s.grade||'')+'</td>':'')+rec.cols.map(function(c){var v=cells[c.id]||'';
return '<td><input type="text" value="'+esc(v)+'" placeholder="点击填写" style="width:100%;box-sizing:border-box;padding:6px 8px;border:1px solid transparent;border-radius:6px;background:transparent;color:var(--text);font-family:inherit;font-size:13px;" onfocus="window._crActive={sid:\''+s.id+'\',colId:\''+c.id+'\',inputEl:this};" onchange="setClassRecordCell(\''+curCrDate()+'\',\''+s.id+'\',\''+c.id+'\',this.value)"></td>';
}).join('')+'</tr>';
});
h+='</tbody></table></div></div><div style="font-size:12px;color:var(--text3);margin-top:10px;">💡 姓名、性别来自花名册不可编辑，其余单元格自由填写并自动保存；顶部切换日期可查看或补记往日记录；列头点击可改名（课程/教学内容）；「＋ 添加列」不填列名时自动以当天日期命名</div>';
wrap.innerHTML=h;
window._crActive=null;
}function crQuickInput(ch){var a=window._crActive;
if(!a||!a.inputEl){showToast('请先点击要填写的单元格');
return;
}a.inputEl.value=ch;
setClassRecordCell(curCrDate(),a.sid,a.colId,ch);
showToast('已填入 '+ch);
}function startRenameClassRecordCol(colId,el){var rec=getClassRecord(curCrDate());
var col=null;
rec.cols.forEach(function(c){if(c.id===colId)col=c;
});
if(!col)return;
var inp=document.createElement('input');
inp.type='text';
inp.value=col.name;
inp.placeholder='课程 / 教学内容';
inp.style.cssText='width:100%;box-sizing:border-box;padding:4px 6px;border:1px solid var(--accent);border-radius:6px;font-family:inherit;font-size:13px;background:var(--card-solid);color:var(--text);';
var done=false;
function commit(){if(done)return;
done=true;
var v=inp.value.trim()||col.name;
renameClassRecordCol(curCrDate(),colId,v);
renderClassRecord();
}inp.onblur=commit;
inp.onkeydown=function(e){if(e.key==='Enter'){inp.blur();
}else if(e.key==='Escape'){done=true;
renderClassRecord();
}};
el.parentNode.replaceChild(inp,el);
inp.focus();
inp.select();
}
function openClassRecordColModal(){var h='<h3>＋ 添加列</h3><div class="form-group"><label>列名</label><input type="text" id="f_cr_col" placeholder="如：纪律、发言、作业" onkeydown="if(event.key===\'Enter\')saveClassRecordCol()"></div><div class="modal-actions"><button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="saveClassRecordCol()">确定</button></div>';
openModal(h);
setTimeout(function(){var el=document.getElementById('f_cr_col');
if(el)el.focus();
},60);
}function saveClassRecordCol(){var el=document.getElementById('f_cr_col');
var n=el?el.value.trim():'';
if(!n)n=getDateStr(0).replace(/-/g,'.');
addClassRecordCol(curCrDate(),n);
closeModal();
renderClassRecord();
showToast('已添加列「'+n+'」');
}
function delClassRecordColUI(id){uiConfirm('删除该列？列内已填写的内容会一并删除。',{title:'🗑 删除列',danger:true,okText:'删除'}).then(function(ok){if(!ok)return;
delClassRecordCol(curCrDate(),id);
renderClassRecord();
showToast('已删除列');
});
}function renderStudents(){var s=(document.getElementById('stuSearch').value||'').toLowerCase(),g=document.getElementById('stuGroup').value,f=curStudents().filter(function(x){return(!s||x.name.toLowerCase().indexOf(s)>=0||x.studentNo.indexOf(s)>=0)&&(!g||x.group===g);});var bs=document.getElementById('badgeStudents');if(bs)bs.textContent=curStudents().length;var tb=document.getElementById('stuTable');tb.innerHTML=f.length?''.concat(f.map(function(x){return'<tr><td><input type="checkbox" class="stu-check" value="'+x.id+'" onchange="updateSelCount()"></td><td>'+esc(x.studentNo)+'</td><td><strong>'+esc(x.name)+'</strong></td><td><span class="tag tag-'+(x.gender==='男'?'male':'female')+'">'+esc(x.gender)+'</span></td><td>'+esc(x.grade||'')+'</td><td>'+esc(x.group)+'</td><td><button class="btn btn-sm" onclick="viewStudent(\''+x.id+'\')">详情</button> <button class="btn btn-sm" onclick="editStudent(\''+x.id+'\')">编辑</button> <button class="btn btn-sm btn-danger" onclick="deleteStudent(\''+x.id+'\')">删除</button></td></tr>';}).join('')):'<tr><td colspan="7" style="text-align:center;padding:30px;color:var(--text2);">暂无匹配学生</td></tr>';updateSelCount();}
function viewStudent(id){var s=curStudents().find(function(x){return x.id===id;});if(!s)return;var h='<h3>👤 学生详情</h3><div class="form-row"><div class="form-group"><label>学号</label><div style="padding:9px 0;">'+esc(s.studentNo)+'</div></div><div class="form-group"><label>姓名</label><div style="padding:9px 0;">'+esc(s.name)+'</div></div></div><div class="form-row"><div class="form-group"><label>性别</label><div style="padding:9px 0;">'+esc(s.gender)+'</div></div><div class="form-group"><label>年级</label><div style="padding:9px 0;">'+esc(s.grade||'未填')+'</div></div></div><div class="form-row"><div class="form-group"><label>身份证号</label><div style="padding:9px 0;font-family:monospace;">'+esc(s.idCard||'未填')+'</div></div><div class="form-group"><label>联系电话</label><div style="padding:9px 0;">'+esc(s.phone||'未填')+'</div></div></div><div class="form-row"><div class="form-group"><label>父亲姓名</label><div style="padding:9px 0;">'+esc(s.fatherName||'未填')+'</div></div><div class="form-group"><label>父亲电话</label><div style="padding:9px 0;">'+esc(s.fatherPhone||'未填')+'</div></div></div><div class="form-row"><div class="form-group"><label>母亲姓名</label><div style="padding:9px 0;">'+esc(s.motherName||'未填')+'</div></div><div class="form-group"><label>母亲电话</label><div style="padding:9px 0;">'+esc(s.motherPhone||'未填')+'</div></div></div><div class="form-group"><label>家庭地址</label><div style="padding:9px 0;">'+esc(s.homeAddress||'未填')+'</div></div><div class="form-row"><div class="form-group"><label>家庭性质</label><div style="padding:9px 0;">'+esc(s.familyType||'未填')+'</div></div><div class="form-group"><label>分组</label><div style="padding:9px 0;">'+esc(s.group)+'</div></div></div><div class="form-group"><label>备注</label><div style="padding:9px 0;">'+esc(s.notes||'无')+'</div></div><div class="modal-actions"><button class="btn" onclick="closeModal()">关闭</button><button class="btn btn-primary" onclick="editStudent(\''+id+'\')">编辑</button></div>';openModal(h);}
function openStudentModal(id){var s=id?curStudents().find(function(x){return x.id===id;}):null;var h='<h3>👤 '+(id?'编辑学生':'添加学生')+'</h3><div style="margin-bottom:14px;"><button class="btn btn-sm btn-accent" onclick="clickOcrStudent()">📷 OCR识别学生信息</button></div><div class="form-row"><div class="form-group"><label>学号</label><input type="text" id="f_stu_no" value="'+esc(s?s.studentNo:'')+'"></div><div class="form-group"><label>姓名</label><input type="text" id="f_stu_name" value="'+esc(s?s.name:'')+'"></div></div><div class="form-row"><div class="form-group"><label>性别</label><select id="f_stu_gender"><option value=""'+(s&&!s.gender?' selected':'')+'>未填</option><option'+(s&&s.gender==='男'?' selected':'')+'>男</option><option'+(s&&s.gender==='女'?' selected':'')+'>女</option></select></div><div class="form-group"><label>年级</label><input type="text" id="f_stu_grade" value="'+esc(s?s.grade:'')+'" placeholder="如：2023级"></div></div><div class="form-row"><div class="form-group"><label>身份证号</label><input type="text" id="f_stu_idcard" value="'+esc(s?s.idCard:'')+'" placeholder="18位身份证号"></div><div class="form-group"><label>联系电话</label><input type="text" id="f_stu_phone" value="'+esc(s?s.phone:'')+'"></div></div><div class="form-row"><div class="form-group"><label>父亲姓名</label><input type="text" id="f_stu_fname" value="'+esc(s?s.fatherName:'')+'"></div><div class="form-group"><label>父亲电话</label><input type="text" id="f_stu_fphone" value="'+esc(s?s.fatherPhone:'')+'"></div></div><div class="form-row"><div class="form-group"><label>母亲姓名</label><input type="text" id="f_stu_mname" value="'+esc(s?s.motherName:'')+'"></div><div class="form-group"><label>母亲电话</label><input type="text" id="f_stu_mphone" value="'+esc(s?s.motherPhone:'')+'"></div></div><div class="form-group"><label>家庭地址</label><textarea id="f_stu_address" placeholder="家庭住址">'+esc(s?s.homeAddress:'')+'</textarea></div><div class="form-row"><div class="form-group"><label>家庭性质</label><select id="f_stu_family"><option'+(s&&s.familyType==='普通家庭'?' selected':'')+'>普通家庭</option><option'+(s&&s.familyType==='单亲'?' selected':'')+'>单亲</option><option'+(s&&s.familyType==='留守'?' selected':'')+'>留守</option><option'+(s&&s.familyType==='低保'?' selected':'')+'>低保</option><option'+(s&&s.familyType==='其他'?' selected':'')+'>其他</option></select></div><div class="form-group"><label>分组</label><select id="f_stu_group"><option'+(s&&s.group==='第一组'?' selected':'')+'>第一组</option><option'+(s&&s.group==='第二组'?' selected':'')+'>第二组</option><option'+(s&&s.group==='第三组'?' selected':'')+'>第三组</option><option'+(s&&s.group==='第四组'?' selected':'')+'>第四组</option><option'+(s&&s.group==='第五组'?' selected':'')+'>第五组</option><option'+(s&&s.group==='第六组'?' selected':'')+'>第六组</option></select></div></div><div class="form-group"><label>备注</label><textarea id="f_stu_notes">'+esc(s?s.notes:'')+'</textarea></div><div class="modal-actions"><button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="saveStudent('+(id?'\''+id+'\'':'null')+')">保存</button></div>';openModal(h);}
function saveStudent(id){var n=document.getElementById('f_stu_name').value.trim();if(!n){showToast('请输入姓名');return;}var d={studentNo:document.getElementById('f_stu_no').value.trim(),name:n,gender:document.getElementById('f_stu_gender').value,grade:document.getElementById('f_stu_grade').value.trim(),idCard:document.getElementById('f_stu_idcard').value.trim(),phone:document.getElementById('f_stu_phone').value.trim(),fatherName:document.getElementById('f_stu_fname').value.trim(),fatherPhone:document.getElementById('f_stu_fphone').value.trim(),motherName:document.getElementById('f_stu_mname').value.trim(),motherPhone:document.getElementById('f_stu_mphone').value.trim(),homeAddress:document.getElementById('f_stu_address').value.trim(),familyType:document.getElementById('f_stu_family').value,group:document.getElementById('f_stu_group').value,notes:document.getElementById('f_stu_notes').value};if(id){Object.assign(curStudents().find(function(x){return x.id===id;}),d);}else{d.id=uid();curClass().students.push(d);}saveData();closeModal();renderStudents();renderDashboard();showToast('保存成功');}
function editStudent(id){openStudentModal(id);}
function deleteStudent(id){var s=curStudents().find(function(x){return x.id===id;});if(!s)return;var scoreCount=0;curScores().forEach(function(ex){if(ex.entries[id]!==undefined&&ex.entries[id]!=='')scoreCount++;});var commCount=curComms().filter(function(c){return c.studentId===id;}).length;var msg='确认删除学生「'+s.name+'」？'+(scoreCount?('其 '+scoreCount+' 条考试成绩将保留在成绩记录中'):'')+(commCount?('，'+commCount+' 条沟通记录将保留学生姓名'):'');uiConfirm(msg,{title:'🗑 删除学生',danger:true,okText:'删除'}).then(function(ok){if(!ok)return;if(!curClass().removedStudents)curClass().removedStudents={};curClass().removedStudents[id]={name:s.name,studentNo:s.studentNo,gender:s.gender||''};curClass().students=curStudents().filter(function(x){return x.id!==id;});saveData();renderStudents();renderDashboard();showToast('已删除，相关成绩与沟通记录已保留');});}
function openPasteImportModal(){var h='<h3>📋 粘贴导入学生</h3><p style="color:var(--text2);font-size:13px;margin-bottom:10px;">从名单复制后粘贴到下面，每行一个学生。支持「姓名」「姓名 性别」「学号 姓名 性别」等格式，性别可选。</p><div class="form-group"><textarea id="pasteImportArea" style="min-height:200px;" placeholder="张三&#10;张三 男&#10;1001 张三 女" oninput="updatePasteImportCount()"></textarea></div><div id="pasteImportCount" style="font-size:12px;color:var(--text3);margin-bottom:8px;">识别到 0 名学生</div><div class="modal-actions"><button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="doPasteImport()">导入</button></div>';openModal(h);updatePasteImportCount();}
function parsePasteStudents(text){var out=[];String(text||'').split(/[\n\r]+/).forEach(function(line){line=line.trim().replace(/[,，、|]+/g,' ');if(!line)return;var tokens=line.split(/\s+/).filter(Boolean);if(!tokens.length)return;var gender='',no='',name='';tokens.forEach(function(t){if(t==='男'||t==='女'){if(!gender)gender=t;return;}if(/^[\u3400-\u9fff·]{2,4}$/.test(t)){if(!name||t.length>=name.length)name=t;return;}if(!no&&/^[A-Za-z0-9_-]{1,20}$/.test(t)&&/\d/.test(t)){no=t;return;}});if(!name){var joined=(tokens.join('').match(/[\u3400-\u9fff]/g)||[]).join('');if(joined.length>=2&&joined.length<=4)name=joined;}if(name)out.push({name:name,no:no,gender:gender});});return out;}
function updatePasteImportCount(){var n=parsePasteStudents(document.getElementById('pasteImportArea').value);document.getElementById('pasteImportCount').textContent='识别到 '+n.length+' 名学生'+(n.length?'：'+n.slice(0,8).map(function(x){return x.name+(x.gender?'('+x.gender+')':'');}).join('、')+(n.length>8?' 等':''):'');}
function doPasteImport(){var list=parsePasteStudents(document.getElementById('pasteImportArea').value);if(!list.length){showToast('未识别到学生姓名');return;}var exist={};curStudents().forEach(function(s){exist[s.name+'|'+(s.studentNo||'')]=1;});var added=0;list.forEach(function(p){var key=p.name+'|'+p.no;if(exist[key])return;exist[key]=1;curClass().students.push({id:uid(),studentNo:p.no,name:p.name,gender:p.gender,grade:'',idCard:'',phone:'',fatherName:'',fatherPhone:'',motherName:'',motherPhone:'',homeAddress:'',familyType:'普通家庭',group:'第一组',notes:''});added++;});saveData();closeModal();renderStudents();renderDashboard();showToast(added?('已导入 '+added+' 名学生，请核对'):'名单均已存在，未重复导入');}
function getSel(){return Array.from(document.querySelectorAll('.stu-check:checked')).map(function(c){return c.value;});}
function updateSelCount(){var n=getSel().length,b=document.getElementById('batchDelBtn');if(b)b.style.display=n>0?'':'none';var s=document.getElementById('selCount');if(s)s.textContent=n;var c=document.getElementById('stuCheckAll');if(c)c.checked=n>0&&n===document.querySelectorAll('.stu-check').length;}
function toggleAllStudents(c){document.querySelectorAll('.stu-check').forEach(function(x){x.checked=c;});updateSelCount();}
function batchDeleteStudents(){var ids=getSel();if(!ids.length)return;uiConfirm('确认删除选中的 '+ids.length+' 名学生？',{title:'🗑 批量删除',danger:true,okText:'删除'}).then(function(ok){if(!ok)return;curClass().students=curStudents().filter(function(s){return ids.indexOf(s.id)<0;});saveData();renderStudents();renderDashboard();showToast('已删除 '+ids.length+' 名学生');});}
function batchEditGroup(){var ids=getSel();if(!ids.length){showToast('请先选择学生');return;}var h='<h3>📁 批量改组</h3><div class="form-group"><label>新分组</label><select id="f_batch_group"><option>第一组</option><option>第二组</option><option>第三组</option><option>第四组</option><option>第五组</option><option>第六组</option></select></div><div class="modal-actions"><button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="doBatchEditGroup()">确认</button></div>';openModal(h);}
function doBatchEditGroup(){var g=document.getElementById('f_batch_group').value;curStudents().forEach(function(s){if(getSel().indexOf(s.id)>=0)s.group=g;});saveData();closeModal();renderStudents();showToast('已批量改组');}
function renderLeaves(){if(!curClass().leaves)curClass().leaves=[];var leaves=curLeaves(),ts=getDateStr(0);var active=leaves.filter(function(l){return l.status!=='returned';});var lb=document.getElementById('badgeLeaves');if(lb){lb.textContent=active.length;lb.style.display=active.length>0?'':'none';}var today=leaves.filter(function(l){return l.startDate<=ts&&l.endDate>=ts;});var sick=leaves.filter(function(l){return l.type==='病假';}).length,personal=leaves.filter(function(l){return l.type==='事假';}).length,returned=leaves.filter(function(l){return l.status==='returned';}).length;document.getElementById('leaveStats').innerHTML=[statCard(active.length,'请假中','🏖️'),statCard(today.length,'今日请假','📅'),statCard(sick,'病假累计','🏥'),statCard(personal,'事假累计','📄'),statCard(returned,'已销假','✅')].join('');var kw=(document.getElementById('leaveSearch').value||'').toLowerCase(),ft=document.getElementById('leaveTypeFilter').value,fs=document.getElementById('leaveStatusFilter').value;var smap={};curStudents().forEach(function(s){smap[s.id]=s;});var list=leaves.filter(function(l){var s=smap[l.studentId]||{},matchKw=!kw||(s.name||'').toLowerCase().indexOf(kw)>=0||(l.reason||'').toLowerCase().indexOf(kw)>=0;var matchT=!ft||l.type===ft;var matchS=!fs||(fs==='returned'?l.status==='returned':l.status!=='returned');return matchKw&&matchT&&matchS;}).sort(function(a,b){return a.startDate<b.startDate?1:-1;});var el=document.getElementById('leaveList');if(!list.length){el.innerHTML='<div class="card empty"><div class="empty-emoji">🏖️</div><p>'+(leaves.length?'没有匹配的请假记录':'暂无请假登记，点击右上角「新增请假」')+'</p></div>';return;}el.innerHTML=list.map(function(l){var s=smap[l.studentId]||{};var days=Math.round((new Date(l.endDate)-new Date(l.startDate))/86400000)+1;var isOn=l.startDate<=ts&&l.endDate>=ts&&l.status!=='returned';var typeCls={病:'absent',事:'low'}[l.type.charAt(0)]||'';var statusTag=l.status==='returned'?'<span class="tag tag-done">已销假</span>':(isOn?'<span class="tag tag-pending">请假中</span>':'<span class="tag">未开始/已过期</span>');return'<div class="card" style="margin-bottom:10px;"><div class="hw-item" style="margin-bottom:0;border:none;padding:0;background:transparent;"><div class="hw-info"><div class="hw-title">👤 '+esc(s.name||'未知学生')+' <span class="tag tag-'+typeCls+'">'+esc(l.type||'其他')+'</span> '+statusTag+'</div><div class="hw-meta">📅 '+esc(l.startDate)+' ~ '+esc(l.endDate)+'（'+days+'天）'+(l.reason?' · 事由：'+esc(l.reason):'')+(l.notes?' · 备注：'+esc(l.notes):'')+'</div>'+(l.returnedDate?'<div class="hw-meta" style="color:var(--text3);">销假日期：'+esc(l.returnedDate)+'</div>':'')+'</div><div style="display:flex;gap:6px;flex-shrink:0;">'+(l.status!=='returned'?'<button class="btn btn-sm btn-accent" onclick="returnLeave(\''+l.id+'\')">✔ 销假</button>':'')+'<button class="btn btn-sm" onclick="openLeaveModal(\''+l.id+'\')">编辑</button><button class="btn btn-sm btn-danger" onclick="deleteLeave(\''+l.id+'\')">删除</button></div></div></div>';}).join('');}
function openLeaveModal(id){if(!curStudents().length){showToast('请先在「学生名册」中添加学生');return;}var l=id?curLeaves().find(function(x){return x.id===id;}):null;var stuOpts=curStudents().map(function(s){return'<option value="'+s.id+'"'+(l&&l.studentId===s.id?' selected':'')+'>'+esc(s.name)+(s.studentNo?'（'+esc(s.studentNo)+'）':'')+'</option>';}).join('');var typeOpts=['病假','事假','其他'].map(function(t){return'<option'+(l&&l.type===t?' selected':'')+('>'+t+'</option>');}).join('');var h='<h3>🏖️ '+(id?'编辑请假登记':'新增请假登记')+'</h3>'
+'<div class="form-group"><label>请假学生</label><select id="f_lv_student">'+stuOpts+'</select></div>'
+'<div class="form-row"><div class="form-group"><label>开始日期</label><input type="date" id="f_lv_start" value="'+(l?l.startDate:getDateStr(0))+'"></div><div class="form-group"><label>结束日期</label><input type="date" id="f_lv_end" value="'+(l?l.endDate:getDateStr(0))+'"></div></div>'
+'<div class="form-group"><label>请假类型</label><select id="f_lv_type">'+typeOpts+'</select></div>'
+'<div class="form-group"><label>请假事由</label><textarea id="f_lv_reason" placeholder="如：发烧在家休息">'+esc(l?l.reason||'':'')+'</textarea></div>'
+'<div class="form-group"><label>备注（可选）</label><input type="text" id="f_lv_notes" value="'+esc(l?l.notes||'':'')+'" placeholder="如：家长已电话告知"></div>'
+'<div class="modal-actions"><button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="saveLeave('+(id?'\''+id+'\'':'null')+')">保存</button></div>';openModal(h);}
function saveLeave(id){var sid=document.getElementById('f_lv_student').value,start=document.getElementById('f_lv_start').value,end=document.getElementById('f_lv_end').value;if(!start||!end){showToast('请选择起止日期');return;}if(end<start){showToast('结束日期不能早于开始日期');return;}var d={studentId:sid,startDate:start,endDate:end,type:document.getElementById('f_lv_type').value,reason:document.getElementById('f_lv_reason').value.trim(),notes:document.getElementById('f_lv_notes').value.trim()};if(id){Object.assign(curLeaves().find(function(x){return x.id===id;}),d);}else{d.id=uid();d.status='active';d.createdAt=getDateStr(0);curLeaves().push(d);}saveData();closeModal();renderLeaves();renderDashboard();showToast('保存成功');}
function deleteLeave(id){uiConfirm('确认删除这条请假登记？',{title:'🗑 删除请假登记',danger:true,okText:'删除'}).then(function(ok){if(!ok)return;curClass().leaves=curLeaves().filter(function(l){return l.id!==id;});saveData();renderLeaves();renderDashboard();showToast('已删除');});}
function returnLeave(id){var l=curLeaves().find(function(x){return x.id===id;});if(!l)return;var d=getDateStr(0);if(d<l.startDate){showToast('请假尚未开始，无需销假');return;}l.status='returned';l.returnedDate=d;saveData();renderLeaves();renderDashboard();showToast('已销假');}
function editHw(id){openHwModal(id);}function deleteHw(id){uiConfirm('确认删除这份作业？',{title:'🗑 删除作业',danger:true,okText:'删除'}).then(function(ok){if(!ok)return;curClass().homework=curHw().filter(function(h){return h.id!==id;});saveData();renderHomework();showToast('已删除');});}
function renderScores(){var l=document.getElementById('scoreList');if(!curScores().length){l.innerHTML='<div class="card empty"><div class="empty-emoji">🎯</div><p>暂无考试成绩</p></div>';return;}l.innerHTML=curScores().slice().reverse().map(function(ex){var e=ex.entries,sc=Object.keys(e).map(function(k){return e[k];}).filter(function(v){return typeof v==='number';}),avg=sc.length?(sc.reduce(function(a,b){return a+b;},0)/sc.length).toFixed(1):0,mx=sc.length?Math.max.apply(null,sc):0,mn=sc.length?Math.min.apply(null,sc):0,ps=sc.filter(function(s){return s>=60;}).length,pr=sc.length?Math.round(ps/sc.length*100):0,rg={'90-100':0,'80-89':0,'70-79':0,'60-69':0,'0-59':0};sc.forEach(function(s){if(s>=90)rg['90-100']++;else if(s>=80)rg['80-89']++;else if(s>=70)rg['70-79']++;else if(s>=60)rg['60-69']++;else rg['0-59']++;});var mr=Math.max.apply(null,Object.keys(rg).map(function(k){return rg[k];}))||1;return'<div class="card"><div class="card-title"><span class="ct-left"><span class="ct-emoji">🎯</span>'+esc(ex.name)+'</span><span style="font-size:13px;color:var(--text2);font-weight:400;">'+esc(ex.date)+'</span> <button class="btn btn-sm" onclick="editScore(\''+ex.id+'\')">编辑</button> <button class="btn btn-sm btn-danger" onclick="deleteScore(\''+ex.id+'\')">删除</button></div><div class="stat-grid" style="margin-bottom:16px;"><div class="stat-card"><div class="stat-num">'+avg+'</div><div class="stat-label">平均分</div></div><div class="stat-card"><div class="stat-num">'+mx+'</div><div class="stat-label">最高分</div></div><div class="stat-card"><div class="stat-num">'+mn+'</div><div class="stat-label">最低分</div></div><div class="stat-card"><div class="stat-num">'+pr+'%</div><div class="stat-label">及格率</div></div></div><div class="card-title" style="font-size:14px;">分数段分布</div><div class="chart-row">'+Object.keys(rg).map(function(k){var h=Math.round(rg[k]/mr*100);return'<div class="bar" style="height:'+h+'%"><span class="bar-val">'+rg[k]+'</span></div>';}).join('')+'</div><div class="chart-labels">'+Object.keys(rg).map(function(k){return'<span>'+k+'</span>';}).join('')+'</div><div style="margin-top:16px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;"><button class="btn btn-sm btn-accent" onclick="showScoreDetail(\''+ex.id+'\')">查看成绩明细</button>'+(ex.paperId?'<span style="font-size:12px;color:var(--text3);">📎 已附原卷</span>':'')+'<button class="btn btn-sm btn-outline" style="margin-left:auto;" onclick="viewExamPaper(\''+ex.id+'\')">📄 查看原卷</button></div></div>';}).join('');}
function paperSectionHtml(ex){var p=ex&&ex.paperId?ex:null;
var pid=(ex&&ex.id)?ex.id:'new';
return '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:10px 12px;margin-bottom:12px;border:1px dashed var(--border-hi);border-radius:var(--r-sm);"><span style="font-size:13px;font-weight:600;">📎 原卷</span>'+(p?'<span style="font-size:12px;color:var(--text2);flex:1;min-width:120px;">'+esc(p.paperName||'原卷文件')+'</span><button class="btn btn-sm btn-outline" onclick="viewExamPaper(\''+pid+'\')">查看</button><button class="btn btn-sm btn-outline" onclick="pickExamPaper(\''+pid+'\')">替换</button><button class="btn btn-sm btn-danger" onclick="removeExamPaper(\''+pid+'\')">移除</button>':'<span style="font-size:12px;color:var(--text3);flex:1;min-width:120px;">可上传 Word / PDF 原卷，随时一键查看</span><button class="btn btn-sm btn-outline" onclick="pickExamPaper(\''+pid+'\')">上传原卷</button>')+'</div>';
}function openScoreModal(id){var ex=id?curScores().find(function(x){return x.id===id;
}):null;
window._eid=id||null;
window._pendingPaper=null;
var shown={};
var rows=curStudents().map(function(s){shown[s.id]=1;
return '<div class="form-group" style="display:flex;align-items:center;gap:8px;margin-bottom:8px;"><label style="width:80px;margin:0;flex-shrink:0;text-align:right;">'+esc(s.name)+'</label><input type="number" id="score_'+s.id+'" style="flex:1;" value="'+(ex&&ex.entries[s.id]!==undefined&&ex.entries[s.id]!==''?ex.entries[s.id]:'')+'" placeholder="分数（留空 = 未录入）"></div>';
});
if(ex)Object.keys(ex.entries).forEach(function(sid){if(shown[sid])return;
var info=removedStudentInfo(sid)||{};
rows.push('<div class="form-group" style="display:flex;align-items:center;gap:8px;margin-bottom:8px;opacity:0.65;"><label style="width:80px;margin:0;flex-shrink:0;text-align:right;">'+esc(info.name||'已删除学生')+'</label><input type="number" value="'+(ex.entries[sid]!==''?ex.entries[sid]:'')+'" style="flex:1;" disabled title="学生已删除，成绩保留展示"></div>');
});
var h='<h3>'+(id?'✏️ 编辑考试':'🎯 新建考试')+'</h3><div class="form-row"><div class="form-group"><label>考试名称</label><input type="text" id="f_exam_name" value="'+esc(ex?ex.name:'')+'" placeholder="如：通用技术一单元测试"></div><div class="form-group"><label>考试日期</label><input type="date" id="f_exam_date" value="'+esc(ex?ex.date:getDateStr(0))+'"></div></div><div id="paperBox">'+paperSectionHtml(ex||{})+'</div><div style="max-height:340px;overflow-y:auto;border:1px solid var(--border);border-radius:var(--r-sm);padding:12px;margin-bottom:4px;">'+(rows.length?rows.join(''):'<p style="color:var(--text3);text-align:center;margin:20px 0;">暂无学生，请先在「学生名册」添加</p>')+'</div><div class="modal-actions"><button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="saveScore('+(id?'\''+id+'\'':'null')+')">保存</button></div>';
openModal(h);
}
function saveScore(id){var n=document.getElementById('f_exam_name').value.trim();
if(!n){showToast('请输入考试名称');
return;
}var d=document.getElementById('f_exam_date').value||getDateStr(0);
var e={},any=0;
curStudents().forEach(function(s){var el=document.getElementById('score_'+s.id);
var v=el?el.value:'';
e[s.id]=v===''?'':Number(v);
if(v!=='')any++;
});
var ex=id?curScores().find(function(x){return x.id===id;
}):null;
if(ex){ex.name=n;
ex.date=d;
ex.entries=Object.assign({},ex.entries,e);
if(window._pendingPaper){if(ex.paperId)blobDelete(ex.paperId);
ex.paperId=window._pendingPaper.paperId;
ex.paperName=window._pendingPaper.paperName;
window._pendingPaper=null;
}}else{ex={id:uid(),name:n,date:d,entries:e};
if(window._pendingPaper){ex.paperId=window._pendingPaper.paperId;
ex.paperName=window._pendingPaper.paperName;
window._pendingPaper=null;
}curClass().scores.push(ex);
}saveData();
closeModal();
renderScores();
showToast(any?('已保存，'+any+' 人有成绩'):'已保存');
}
function pickExamPaper(id){window._paperExamId=id||'new';
var el=document.getElementById('paperFileInput');
if(el){el.value='';
el.click();
}}function onPaperFilePicked(input){var f=input&&input.files&&input.files[0];
if(!f)return;
if(!/\.(doc|docx|pdf)$/i.test(f.name)){showToast('原卷仅支持 Word(.doc/.docx) 或 PDF 文件');
input.value='';
return;
}var id=window._paperExamId||'new';
var r=new FileReader();
r.onload=function(e){var bytes=new Uint8Array(e.target.result);
var bid=newBlobId();
blobPut(bid,bytes).then(function(){applyPaper(id,bid,f.name);
}).catch(function(){showToast('原卷保存失败');
});
};
r.onerror=function(){showToast('文件读取失败');
};
r.readAsArrayBuffer(f);
input.value='';
}function applyPaper(id,bid,name){if(!id||id==='new'){window._pendingPaper={paperId:bid,paperName:name};
showToast('原卷已选择：'+name);
var box=document.getElementById('paperBox');
if(box)box.innerHTML=paperSectionHtml({paperId:bid,paperName:name});
return;
}var ex=curScores().find(function(x){return x.id===id;
});
if(!ex){blobDelete(bid);
return;
}if(ex.paperId&&ex.paperId!==bid)blobDelete(ex.paperId);
ex.paperId=bid;
ex.paperName=name;
saveData();
renderScores();
var box2=document.getElementById('paperBox');
if(box2)box2.innerHTML=paperSectionHtml(ex);
showToast('原卷已保存');
}function removeExamPaper(id){if(!id||id==='new'){window._pendingPaper=null;
var box=document.getElementById('paperBox');
if(box)box.innerHTML=paperSectionHtml({});
showToast('已移除原卷');
return;
}var ex=curScores().find(function(x){return x.id===id;
});
if(!ex||!ex.paperId)return;
blobDelete(ex.paperId);
delete ex.paperId;
delete ex.paperName;
saveData();
renderScores();
var box2=document.getElementById('paperBox');
if(box2)box2.innerHTML=paperSectionHtml(ex);
showToast('原卷已移除');
}async function zipReadEntry(buf,name){var u8=buf instanceof Uint8Array?buf:new Uint8Array(buf);
var ab=u8.buffer.slice(u8.byteOffset,u8.byteOffset+u8.byteLength);
var dv=new DataView(ab);
var eocd=-1;
for(var i=u8.length-22;i>=Math.max(0,u8.length-65558);i--){if(dv.getUint32(i,true)===0x06054b50){eocd=i;
break;
}}if(eocd<0)throw new Error('not zip');
var count=dv.getUint16(eocd+10,true),cdOff=dv.getUint32(eocd+16,true);
var p=cdOff;
for(var k=0;k<count;k++){if(dv.getUint32(p,true)!==0x02014b50)break;
var method=dv.getUint16(p+10,true);
var compSize=dv.getUint32(p+20,true);
var nameLen=dv.getUint16(p+28,true),extraLen=dv.getUint16(p+30,true),cmtLen=dv.getUint16(p+32,true);
var lho=dv.getUint32(p+42,true);
var fname=new TextDecoder().decode(u8.subarray(p+46,p+46+nameLen));
if(fname===name){var ln=dv.getUint16(lho+26,true),le=dv.getUint16(lho+28,true);
var start=lho+30+ln+le;
var comp=u8.subarray(start,start+compSize);
if(method===0)return comp;
if(method===8&&typeof DecompressionStream!=='undefined'){var ds=new DecompressionStream('deflate-raw');
var stream=new Blob([comp]).stream().pipeThrough(ds);
return new Uint8Array(await new Response(stream).arrayBuffer());
}throw new Error('unsupported zip method');
}p+=46+nameLen+extraLen+cmtLen;
}throw new Error('entry not found');
}async function docxExtractText(bytes){var xml=await zipReadEntry(bytes,'word/document.xml');
var text=new TextDecoder('utf-8').decode(xml);
text=text.replace(/<w:tab[^>]*\/>/g,'\t').replace(/<w:br[^>]*\/>/g,'\n').replace(/<\/w:p>/g,'\n');
text=text.replace(/<[^>]+>/g,'');
text=text.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,'&');
return text.replace(/[ \t]+\n/g,'\n').replace(/\n{3,}/g,'\n\n').trim();
}function openPaperPreview(fileName,bytes,paperId){window._paperOpen={name:fileName,paperId:paperId};
var name=String(fileName||'');
var isPdf=/\.pdf$/i.test(name);
var isDocx=/\.docx$/i.test(name);
var h='<h3>📄 原卷预览 · '+esc(name)+'</h3>';
if(isPdf){var url=bytesToUrl(bytes,'application/pdf');
h+='<iframe src="'+url+'" style="width:100%;height:62vh;border:1px solid var(--border);border-radius:var(--r-sm);background:#525659;"></iframe>';
h+='<div style="font-size:12px;color:var(--text3);margin-top:8px;">软件内快速预览 · 可滚动翻页</div>';
}else if(isDocx){h+='<div id="paperDocxBody" style="max-height:62vh;overflow-y:auto;border:1px solid var(--border);border-radius:var(--r-sm);padding:14px;line-height:1.9;white-space:pre-wrap;font-size:13.5px;">正在提取文档内容…</div>';
h+='<div style="font-size:12px;color:var(--text3);margin-top:8px;">软件内快速预览（纯文本）· 复杂排版请用系统程序打开原件</div>';
}else{h+='<div style="max-height:62vh;overflow-y:auto;border:1px solid var(--border);border-radius:var(--r-sm);padding:20px;color:var(--text2);font-size:13px;line-height:1.8;">该格式暂不支持软件内快速预览。<br>可点击下方「用系统程序打开」查看原件。</div>';
}h+='<div class="modal-actions"><button class="btn" onclick="closeModal()">关闭</button><button class="btn btn-outline" onclick="blobOpen(window._paperOpen.name,window._paperOpen.paperId)">用系统程序打开</button></div>';
openModal(h);
if(isDocx){docxExtractText(bytes).then(function(t){var el=document.getElementById('paperDocxBody');
if(el)el.textContent=t||'（文档没有可提取的文本内容）';
}).catch(function(){var el=document.getElementById('paperDocxBody');
if(el)el.textContent='文档解析失败，可点击下方「用系统程序打开」查看原件。';
});
}}async function viewExamPaper(id){if(!id||id==='new'){if(window._pendingPaper){var b1=await blobGet(window._pendingPaper.paperId);
if(!b1){showToast('原卷文件丢失或解密失败');
return;
}openPaperPreview(window._pendingPaper.paperName||'原卷',b1,window._pendingPaper.paperId);
}else{pickExamPaper('new');
}return;
}var ex=curScores().find(function(x){return x.id===id;
});
if(!ex)return;
if(!ex.paperId){pickExamPaper(id);
showToast('该考试还没有原卷，请在弹出的窗口选择 Word / PDF 文件');
return;
}var bytes=await blobGet(ex.paperId);
if(!bytes){showToast('原卷文件丢失或解密失败');
return;
}openPaperPreview(ex.paperName||'原卷',bytes,ex.paperId);
}
function removedStudentInfo(id){var r=curClass().removedStudents||{};return r[id]||null;}
function showScoreDetail(id){var ex=curScores().find(function(x){return x.id===id;});if(!ex)return;var rows=[],shown={};curStudents().forEach(function(s){shown[s.id]=1;var sc=ex.entries[s.id];rows.push('<tr><td>'+esc(s.studentNo)+'</td><td>'+esc(s.name)+'</td><td>'+(sc===''||sc===undefined?'<span style="color:var(--text3);">未录入</span>':'<strong>'+sc+'</strong>')+'</td></tr>');});Object.keys(ex.entries).forEach(function(sid){if(shown[sid])return;var info=removedStudentInfo(sid)||{};var sc=ex.entries[sid];rows.push('<tr style="opacity:0.65;"><td>'+esc(info.studentNo||'')+'</td><td>'+esc(info.name||'已删除学生')+'</td><td>'+(sc===''||sc===undefined?'<span style="color:var(--text3);">未录入</span>':'<strong>'+sc+'</strong>')+'</td></tr>');});openModal('<h3>📋 '+esc(ex.name)+' · 成绩明细</h3><div class="table-wrap"><table><thead><tr><th>学号</th><th>姓名</th><th>分数</th></tr></thead><tbody>'+rows.join('')+'</tbody></table></div><div class="modal-actions"><button class="btn" onclick="closeModal()">关闭</button></div>');}
function editScore(id){openScoreModal(id);}
function deleteScore(id){uiConfirm('确认删除这条成绩记录？',{title:'🗑 删除成绩',danger:true,okText:'删除'}).then(function(ok){if(!ok)return;var ex=curScores().find(function(x){return x.id===id;});if(ex&&ex.paperId)blobDelete(ex.paperId);curClass().scores=curScores().filter(function(s){return s.id!==id;});saveData();renderScores();showToast('已删除');});}
function renderCommunications(){var s=(document.getElementById('commSearch').value||'').toLowerCase(),l=document.getElementById('commList'),f=curComms().filter(function(c){var nm=c.stuName||(curStudents().find(function(x){return x.id===c.studentId;})||{}).name||'未知学生';return!s||nm.toLowerCase().indexOf(s)>=0||c.content.toLowerCase().indexOf(s)>=0;});l.innerHTML=f.length?''.concat(f.slice().reverse().map(function(c){var s2=curStudents().find(function(x){return x.id===c.studentId;});var nm=s2?s2.name:(c.stuName||'未知学生');return'<div class="comm-item"><div class="comm-head"><div class="comm-student">👤 '+esc(nm)+(s2?'':' <span class="tag" style="background:var(--card-hover);color:var(--text3);font-size:10px;">已删除</span>')+' <span class="tag tag-pending">'+esc(c.type)+'</span></div><div class="comm-date">'+esc(c.date)+'</div></div><div class="comm-content">'+esc(c.content)+'</div>'+((c.images||[]).length?'<div class="comm-imgs" id="commimgs_'+c.id+'"></div>':'')+'<div style="margin-top:8px;"><button class="btn btn-sm btn-danger" onclick="deleteComm(\''+c.id+'\')">删除</button></div></div>';}).join('')):'<div class="card empty"><div class="empty-emoji">💬</div><p>暂无沟通记录</p></div>';f.forEach(function(c){if((c.images||[]).length)ensureCommImgs(c.id);});}
function openCommModal(){window._commPasteImages=[];var h='<h3>💬 记录沟通</h3><div class="form-group"><label>学生</label><select id="f_comm_stu">'+curStudents().map(function(s){return'<option value="'+s.id+'">'+esc(s.name)+'</option>';}).join('')+'</select></div><div class="form-row"><div class="form-group"><label>沟通方式</label><select id="f_comm_type"><option>电话</option><option>面谈</option><option>微信</option><option>QQ</option></select></div><div class="form-group"><label>日期</label><input type="date" id="f_comm_date" value="'+getDateStr(0)+'"></div></div><div class="form-group"><label>内容</label><textarea id="f_comm_content" placeholder="沟通内容...（可直接 Ctrl+V 粘贴截图）" style="min-height:100px;"></textarea></div><div id="commPastePreview"></div><div class="modal-actions"><button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="saveComm()">保存</button></div>';openModal(h);}
function saveComm(){var sid=document.getElementById('f_comm_stu').value,type=document.getElementById('f_comm_type').value,date=document.getElementById('f_comm_date').value,content=document.getElementById('f_comm_content').value.trim();if(!content&&!window._commPasteImages.length){showToast('请输入内容或粘贴截图');return;}var stu=curStudents().find(function(x){return x.id===sid;});curClass().communications.push({id:uid(),studentId:sid,stuName:stu?stu.name:'',type:type,date:date,content:content,images:window._commPasteImages.slice()});window._commPasteImages=[];saveData();closeModal();renderCommunications();renderDashboard();showToast('已记录');}
var _commImgUrls = {};
document.addEventListener('paste', function(e) {
  var modal = document.getElementById('modalOverlay');
  if (!modal || !modal.classList.contains('show')) return;
  if (!document.getElementById('f_comm_content')) return;
  var items = e.clipboardData && e.clipboardData.items;
  if (!items) return;
  var handled = false;
  for (var i = 0; i < items.length; i++) {
    if (items[i].type.indexOf('image') === 0) {
      var f = items[i].getAsFile();
      if (f) { handled = true; addCommPasteImage(f); }
    }
  }
  if (handled) e.preventDefault();
});
async function addCommPasteImage(f) {
  var r = new FileReader();
  r.onerror = function() { showToast('图片读取失败'); };
  r.onload = async function(ev) {
    try {
      var bytes = new Uint8Array(ev.target.result);
      var blobId = newBlobId();
      await blobPut(blobId, bytes);
      window._commPasteImages.push({ blobId: blobId, mime: f.type || 'image/png' });
      renderCommPastePreview();
    } catch (err) { showToast('图片保存失败'); }
  };
  r.readAsArrayBuffer(f);
}
function renderCommPastePreview() {
  var el = document.getElementById('commPastePreview');
  if (!el) return;
  el.innerHTML = window._commPasteImages.length ? '<div class="comm-paste-strip">' + window._commPasteImages.map(function(im, i) { return '<span class="comm-paste-item">🖼️ 已贴截图 ' + (i + 1) + ' <a onclick="removeCommPasteImage(' + i + ')">✕</a></span>'; }).join('') + '</div>' : '';
}
function removeCommPasteImage(i) { window._commPasteImages.splice(i, 1); renderCommPastePreview(); }
function ensureCommImgs(cid) {
  var c = curComms().find(function(x) { return x.id === cid; });
  var box = document.getElementById('commimgs_' + cid);
  if (!c || !box || !(c.images || []).length) return;
  box.innerHTML = c.images.map(function(im, i) { return '<img data-blob="' + im.blobId + '" data-i="' + i + '" alt="截图" onclick="viewCommImage(\'' + cid + '\',' + i + ')">'; }).join('');
  Array.prototype.forEach.call(box.querySelectorAll('img'), function(img, i) {
    var im = c.images[i];
    var url = _commImgUrls[im.blobId];
    if (url) { img.src = url; return; }
    blobGet(im.blobId).then(function(bytes) {
      if (!bytes) return;
      url = _commImgUrls[im.blobId] = bytesToUrl(bytes, im.mime);
      var alive = document.querySelector('#commimgs_' + cid + ' img[data-blob="' + im.blobId + '"]');
      if (alive) alive.src = url;
    }).catch(function() {});
  });
}
async function viewCommImage(cid, idx) {
  var c = curComms().find(function(x) { return x.id === cid; });
  if (!c || !(c.images || [])[idx]) return;
  var im = c.images[idx];
  var url = _commImgUrls[im.blobId];
  if (!url) {
    var bytes = await blobGet(im.blobId);
    if (!bytes) { showToast('图片内容丢失'); return; }
    url = _commImgUrls[im.blobId] = bytesToUrl(bytes, im.mime);
  }
  openModal('<h3>🖼️ 沟通截图 ' + (idx + 1) + ' · ' + esc(c.stuName || '') + '</h3><div class="shot-view"><img src="' + url + '" alt=""></div><div class="modal-actions"><button class="btn" onclick="closeModal()">关闭</button></div>');
}
function deleteComm(id){uiConfirm('确认删除这条沟通记录？',{title:'🗑 删除沟通记录',danger:true,okText:'删除'}).then(function(ok){if(!ok)return;curClass().communications=curComms().filter(function(c){return c.id!==id;});saveData();renderCommunications();showToast('已删除');});}
function renderTodos(){var sb=document.getElementById('affairsShareBtn');
if(sb){if(globalAffairsOn()){sb.className='btn btn-primary';
sb.innerHTML='🌐 已全局共享';
sb.title='所有班级共用班级事务，点击取消共享';
}else{sb.className='btn btn-outline';
sb.innerHTML='🌐 共享全局';
sb.title='把班级事务共享给所有班级使用';
}}document.getElementById('badgeTodos').textContent=curTodos().filter(function(t){return!t.done;}).length;var l=document.getElementById('todoList');l.innerHTML=curTodos().length?''.concat(curTodos().map(function(t){return'<div class="todo-item'+(t.done?' done':'')+'"><input type="checkbox" class="todo-checkbox" '+(t.done?'checked':'')+' onchange="toggleTodo(\''+t.id+'\')"><div class="todo-content"><div class="todo-title">'+esc(t.title)+'</div><div class="todo-meta">截止：'+esc(t.dueDate)+(t.location?' · 📍 '+esc(t.location):'')+'</div></div><span class="tag tag-'+t.priority+'">'+(t.priority==='high'?'紧急':t.priority==='medium'?'重要':'一般')+'</span>'+(t.done?'':' <button class="btn btn-sm btn-danger" onclick="deleteTodo(\''+t.id+'\')">删除</button>')+'</div>';}).join('')):'<div class="empty"><div class="empty-emoji">🎉</div><p>暂无待办</p></div>';if(typeof renderShots==='function')renderShots();if(typeof renderFiles==='function')renderFiles();}
function toggleTodo(id){var t=curTodos().find(function(x){return x.id===id;});if(t){t.done=!t.done;saveData();renderTodos();renderDashboard();}}
function deleteTodo(id){uiConfirm('确认删除这条待办？',{title:'🗑 删除待办',danger:true,okText:'删除'}).then(function(ok){if(!ok)return;setTodos(curTodos().filter(function(t){return t.id!==id;}));saveData();renderTodos();renderDashboard();showToast('已删除');});}
function openTodoModal(){var h='<h3>📋 新增待办</h3><div class="form-group"><label>标题</label><input type="text" id="f_todo_title" placeholder="待办标题"></div><div class="form-row"><div class="form-group"><label>截止日期</label><input type="date" id="f_todo_due" value="'+getDateStr(1)+'"></div><div class="form-group"><label>优先级</label><select id="f_todo_pri"><option value="high">紧急</option><option value="medium" selected>重要</option><option value="low">一般</option></select></div></div><div class="form-group"><label>工作地点</label><input type="text" id="f_todo_location" placeholder="如：办公室/教室/线上"></div><div class="form-group"><label>提醒时间（可选，需开启设置中的系统通知）</label><input type="time" id="f_todo_notify" value=""></div><div class="modal-actions"><button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="saveTodo()">保存</button></div>';openModal(h);}
function saveTodo(){var t=document.getElementById('f_todo_title').value.trim();if(!t){showToast('请输入标题');return;}var loc=document.getElementById('f_todo_location').value.trim();curTodos().push({id:uid(),title:t,dueDate:document.getElementById('f_todo_due').value,priority:document.getElementById('f_todo_pri').value,location:loc,notifyTime:document.getElementById('f_todo_notify').value||'',done:false});saveData();closeModal();renderTodos();renderDashboard();showToast('已添加');}
function renderClassSelector(){var s=document.getElementById('classSelector');s.innerHTML=db.classes.map(function(c){return'<option value="'+c.id+'"'+(c.id===currentClassId?' selected':'')+'>'+esc(c.name)+' ('+c.students.length+'人)</option>';}).join('');}
function switchClass(id){currentClassId=id;db.currentClassId=id;saveData();renderAll();showToast('已切换到：'+esc(curClass().name));}
function openClassModal(){var h='<h3>🏫 新建班级</h3><div class="form-group"><label>班级名称</label><input type="text" id="f_class_name" placeholder="如：计科2301"></div><div class="modal-actions"><button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="saveClass()">创建</button></div>';openModal(h);}
function saveClass(){var n=document.getElementById('f_class_name').value.trim();if(!n){showToast('请输入班级名称');return;}var c=emptyClass(n);c.timetable=defaultTT();db.classes.push(c);currentClassId=c.id;db.currentClassId=c.id;saveData();closeModal();renderAll();showToast('班级已创建');}
function renderBackup(){var c=curClass();if(!c.leaves)c.leaves=[];document.getElementById('backupStats').innerHTML=[statCard(c.students.length,'学生记录','👥'),statCard(c.leaves.length,'请假人次','🏖️'),statCard(c.homework.length,'作业记录','📝'),statCard(c.scores.length,'考试记录','🎯'),statCard(c.communications.length,'沟通记录','💬'),statCard(c.todos.length,'待办事项','📋')].join('');}
function exportData(){if(!_cryptoKey){showToast('请先解锁');return;}encryptData(db,_cryptoKey).then(function(enc){var b=new Blob([enc],{type:'application/json'}),u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download='iKeeTeacherTool_数据备份_'+getDateStr(0)+'.json';a.click();URL.revokeObjectURL(u);showToast('数据已导出（加密格式）');});}
function importData(ev){var f=ev.target.files[0];if(!f)return;uiConfirm('导入将覆盖当前所有数据，确认继续？',{title:'📤 导入数据',danger:true,okText:'导入'}).then(function(ok){if(!ok)return;var r=new FileReader();r.onload=function(e){try{var raw=e.target.result.trim();if(!/^[A-Za-z0-9+/=]+$/.test(raw)||raw.length<56){showToast('文件格式不正确：需加密格式');return;}decryptData(raw,_cryptoKey).then(function(d){if(!d.classes){showToast('文件格式不正确');return;}db=d;currentClassId=db.currentClassId||(db.classes[0]&&db.classes[0].id);saveData();renderAll();showToast('数据导入成功');}).catch(function(){showToast('解密失败：密码不匹配或文件已损坏');});}catch(err){showToast('导入失败：'+err.message);}};r.readAsText(f);});ev.target.value='';}
function resetData(){uiConfirm('确认清空所有数据？此操作不可恢复！',{title:'🗑 清空数据',danger:true,okText:'继续'}).then(function(ok1){if(!ok1)return;uiConfirm('再次确认：将删除全部班级和数据，确定吗？',{title:'🗑 二次确认',danger:true,okText:'全部清空'}).then(function(ok2){if(!ok2)return;db={classes:[],currentClassId:null};saveData();db.classes.push(emptyClass('我的班级'));db.classes[0].timetable=defaultTT();db.currentClassId=db.classes[0].id;saveData();renderAll();showToast('数据已重置');});});}
/* 主题化确认弹窗：替代原生 confirm()，返回 Promise<boolean> */
function uiConfirm(msg,opts){opts=opts||{};return new Promise(function(resolve){var h='<h3>'+(opts.title||'❓ 确认操作')+'</h3><p class="ui-confirm-msg">'+esc(msg)+'</p><div class="modal-actions"><button class="btn" id="uiConfirmCancel">取消</button><button class="btn '+(opts.danger?'btn-danger':'btn-primary')+'" id="uiConfirmOk">'+(opts.okText||'确定')+'</button></div>';openModal(h);var done=false;function finish(v){if(done)return;done=true;closeModal();resolve(v);}document.getElementById('uiConfirmOk').onclick=function(){finish(true);};document.getElementById('uiConfirmCancel').onclick=function(){finish(false);};});}
