var db=null,currentClassId=null,_cryptoKey=null;
async function sha256(t){var b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t));return Array.from(new Uint8Array(b)).map(function(x){return x.toString(16).padStart(2,'0');}).join('');}
async function deriveKey(pwd,salt){var km=await crypto.subtle.importKey('raw',new TextEncoder().encode(pwd),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt:salt,iterations:600000,hash:'SHA-256'},km,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);}
async function encryptData(data,key){var salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));var ct=await crypto.subtle.encrypt({name:'AES-GCM',iv:iv},key,new TextEncoder().encode(JSON.stringify(data)));var r=new Uint8Array(16+12+ct.byteLength);r.set(salt,0);r.set(iv,16);r.set(new Uint8Array(ct),28);var s='';for(var i=0;i<r.length;i++)s+=String.fromCharCode(r[i]);return btoa(s);}
async function decryptData(b64,key){var bin=atob(b64),b=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)b[i]=bin.charCodeAt(i);var salt=b.slice(0,16),iv=b.slice(16,28),ct=b.slice(28);var pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:iv},key,ct);return JSON.parse(new TextDecoder().decode(pt));}
async function encryptBytes(u8,key){var salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));var ct=await crypto.subtle.encrypt({name:'AES-GCM',iv:iv},key,u8);var r=new Uint8Array(16+12+ct.byteLength);r.set(salt,0);r.set(iv,16);r.set(new Uint8Array(ct),28);return r;}
async function decryptBytes(u8,key){var salt=u8.slice(0,16),iv=u8.slice(16,28),ct=u8.slice(28);var pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:iv},key,ct);return new Uint8Array(pt);}
var _saveTimer=null,_savePending=false,_saveQueue=Promise.resolve(true);
function saveData(){if(!_cryptoKey)return;_savePending=true;if(_saveTimer)clearTimeout(_saveTimer);_saveTimer=setTimeout(flushData,300);}
function flushData(){void flushDataSync();}
function flushDataSync(){
  if(_saveTimer){clearTimeout(_saveTimer);_saveTimer=null;}
  _saveQueue=_saveQueue.then(async function(){
    while(_savePending&&_cryptoKey){
      _savePending=false;
      try{
        var enc=await encryptData(db,_cryptoKey);
        var saved=hasBridge()?ikee.dbWriteSync(enc):await storeDbWrite(enc);
        if(saved===false){_savePending=true;return false;}
      }catch(e){console.error(e);_savePending=true;return false;}
    }
    return true;
  });
  return _saveQueue;
}
if(typeof window.ikee!=='undefined'&&ikee.onUpdateFlush){ikee.onUpdateFlush(async function(){ikee.updateFlushed(await flushDataSync());});}
window.addEventListener('beforeunload',function(){flushData();});
if(typeof window.ikee!=='undefined'&&ikee.onFlush){ikee.onFlush(function(){flushDataSync().then(function(){ikee.flushed();});});}
async function loadData(){var raw=await storeDbRead();if(!raw){db={classes:[],currentClassId:null};return false;}try{db=await decryptData(raw,_cryptoKey);return true;}catch(e){return false;}}
async function checkPwdSetup(){return metaGet('pwdHash')!==undefined&&metaGet('pwdHash')!==null;}
function saltToHex(saltB64){return atob(saltB64).split('').map(function(c){return c.charCodeAt(0).toString(16).padStart(2,'0');}).join('');}
function saltFromB64(saltB64){return new Uint8Array(atob(saltB64).split('').map(function(c){return c.charCodeAt(0);}));}
async function setupPwd(pwd){var salt=crypto.getRandomValues(new Uint8Array(16));var saltHex=Array.from(salt).map(function(b){return b.toString(16).padStart(2,'0');}).join('');var saltB64=btoa(String.fromCharCode.apply(null,salt));metaSet('pwdHash',await sha256(pwd+saltHex));metaSet('pwdSalt',saltB64);_cryptoKey=await deriveKey(pwd,salt);}
async function verifyPwd(pwd){var saltB64=metaGet('pwdSalt');if(!saltB64)return false;return(await sha256(pwd+saltToHex(saltB64)))===metaGet('pwdHash');}
function notifyLockState(locked){try{if(typeof hasBridge==='function'&&hasBridge()&&ikee.setLockState)ikee.setLockState(locked).catch(function(){});}catch(e){}}
async function autoUnlockDefault(){_cryptoKey=await deriveKey('admin123',crypto.getRandomValues(new Uint8Array(16)));db={classes:[],currentClassId:null};document.getElementById('lockScreen').style.display='none';initApp();showForceChangePwd();}
function showLockErr(m){document.getElementById('lockMsg').textContent=m;document.getElementById('lockPassword').value='';}
async function unlock(){var p=document.getElementById('lockPassword').value;if(!p)return;if(await verifyPwd(p)){_cryptoKey=await deriveKey(p,saltFromB64(metaGet('pwdSalt')));if(await loadData()){document.getElementById('lockScreen').style.display='none';notifyLockState(false);initApp();}else{showLockErr('密码正确但数据解密失败');}}else{showLockErr('密码错误');}}
function showForceChangePwd(){var h='<h3>🔒 首次登录 · 请修改默认密码</h3><p style="color:var(--text2);font-size:13px;margin-bottom:16px;">当前默认密码为 admin123，为保护数据安全，请立即修改密码（至少8位）。</p><div class="form-group"><label>新密码</label><input type="password" id="f_newpwd" placeholder="至少8位"></div><div class="form-group"><label>确认密码</label><input type="password" id="f_newpwd2" placeholder="再次输入"></div><div class="modal-actions"><button class="btn btn-primary" onclick="doForceChangePwd()">确认修改</button></div>';openModal(h);}
async function doForceChangePwd(){var p1=document.getElementById('f_newpwd').value;var p2=document.getElementById('f_newpwd2').value;if(p1.length<8){showToast('密码至少8位');return;}if(p1!==p2){showToast('两次密码不一致');return;}if(p1==='admin123'){showToast('不能使用默认密码');return;}await setupPwd(p1);saveData();closeModal();showToast('密码已修改');}
function openChangePwdModal(){var h='<h3>🔒 修改密码</h3><div class="form-group"><label>当前密码</label><input type="password" id="f_oldpwd" placeholder="当前密码"></div><div class="form-group"><label>新密码</label><input type="password" id="f_newpwd3" placeholder="至少8位"></div><div class="form-group"><label>确认新密码</label><input type="password" id="f_newpwd4" placeholder="再次输入"></div><div class="modal-actions"><button class="btn" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="doChangePwd()">确认修改</button></div>';openModal(h);}
async function doChangePwd(){var oldp=document.getElementById('f_oldpwd').value;if(!(await verifyPwd(oldp))){showToast('当前密码错误');return;}var p1=document.getElementById('f_newpwd3').value;var p2=document.getElementById('f_newpwd4').value;if(p1.length<8){showToast('新密码至少8位');return;}if(p1!==p2){showToast('两次密码不一致');return;}if(p1==='admin123'){showToast('不能使用默认密码');return;}await setupPwd(p1);saveData();closeModal();showToast('密码已修改');}
