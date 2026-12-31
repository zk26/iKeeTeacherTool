const { app, BrowserWindow, Menu, protocol, net, ipcMain, shell, powerMonitor, Tray } = require('electron');
const { createUpdater } = require('./iKee-update');
const path = require('path');
const fs = require('fs');
const os = require('os');
const http = require('http');
const { spawn } = require('child_process');
const { pathToFileURL } = require('url');

// OCR 引擎资源通过自定义协议提供：file:// 页面无法 fetch 本地文件，也无法 importScripts
const OCR_ROOT = path.join(__dirname, 'src', 'js', 'vendor', 'tesseract');
const OCR_PREFIX = '/src/js/vendor/tesseract/';

protocol.registerSchemesAsPrivileged([{
  scheme: 'ocr',
  privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true }
}]);

function registerOcrProtocol() {
  protocol.handle('ocr', function(req) {
    const url = new URL(req.url);
    const pathname = decodeURIComponent(url.pathname);
    if (!pathname.startsWith(OCR_PREFIX)) {
      return new Response('Forbidden', { status: 403 });
    }
    const filePath = path.join(OCR_ROOT, pathname.slice(OCR_PREFIX.length));
    if (filePath !== OCR_ROOT && !filePath.startsWith(OCR_ROOT + path.sep)) {
      return new Response('Forbidden', { status: 403 });
    }
    return net.fetch(pathToFileURL(filePath).toString(), {
      headers: { 'Access-Control-Allow-Origin': '*' }
    }).catch(function() {
      return new Response('Not Found', { status: 404 });
    });
  });
}

/* ------------------------------------------------------------------ *
 * 数据目录：Windows 安装版使用用户数据目录，其他运行方式优先使用程序目录
 * ------------------------------------------------------------------ */

let DATA_DIR = null;

function isWritableDir(dir) {
  try {
    fs.mkdirSync(dir, { recursive: true });
    const probe = path.join(dir, '.write-test');
    fs.writeFileSync(probe, 'ok');
    fs.unlinkSync(probe);
    return true;
  } catch (e) {
    return false;
  }
}

function resolveDataDir() {
  if (DATA_DIR) return DATA_DIR;
  const base = app.isPackaged ? path.dirname(app.getPath('exe')) : __dirname;
  const legacyDir = path.join(base, 'data');
  const profileDir = path.join(app.getPath('userData'), 'data');
  const installed = process.platform === 'win32' && app.isPackaged && !process.env.PORTABLE_EXECUTABLE_DIR;
  if (installed && !fs.existsSync(profileDir) && fs.existsSync(legacyDir)) {
    fs.mkdirSync(app.getPath('userData'), { recursive: true });
    const staging = fs.mkdtempSync(path.join(app.getPath('userData'), 'data-migration-'));
    try {
      fs.cpSync(legacyDir, staging, { recursive: true });
      fs.renameSync(staging, profileDir);
    } finally {
      fs.rmSync(staging, { recursive: true, force: true });
    }
  }
  const candidates = installed ? [profileDir] : [legacyDir, profileDir];
  for (const dir of candidates) {
    if (isWritableDir(dir)) {
      DATA_DIR = dir;
      break;
    }
  }
  if (!DATA_DIR) DATA_DIR = candidates[candidates.length - 1];
  fs.mkdirSync(path.join(DATA_DIR, 'files'), { recursive: true });
  fs.mkdirSync(path.join(DATA_DIR, 'inbox'), { recursive: true });
  return DATA_DIR;
}

const DB_FILE = () => path.join(resolveDataDir(), 'db.enc');
const META_FILE = () => path.join(resolveDataDir(), 'meta.json');
const FILES_DIR = () => path.join(resolveDataDir(), 'files');
const INBOX_DIR = () => path.join(resolveDataDir(), 'inbox');
const TEMP_DIR = () => path.join(app.getPath('temp'), 'iKeeTeacherTool');

const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;

function readTextFile(file) {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch (e) {
    return null;
  }
}

function writeTextFile(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, text, 'utf8');
  fs.renameSync(tmp, file);
}

function writeMeta(obj) {
  writeTextFile(META_FILE(), JSON.stringify(obj));
}

function readMeta() {
  const raw = readTextFile(META_FILE());
  if (!raw) return {};
  try {
    const obj = JSON.parse(raw);
    return obj && typeof obj === 'object' ? obj : {};
  } catch (e) {
    return {};
  }
}

function filePathOf(id) {
  if (typeof id !== 'string' || !SAFE_ID.test(id)) throw new Error('非法的文件编号');
  return path.join(FILES_DIR(), id + '.bin');
}

function toBuffer(data) {
  if (Buffer.isBuffer(data)) return data;
  if (data instanceof ArrayBuffer) return Buffer.from(data);
  if (ArrayBuffer.isView(data)) return Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  throw new Error('不支持的数据类型');
}

/* ------------------------------------------------------------------ *
 * 本地接收服务（供 WPS 表单 / 群报数 等平台推送数据）
 * ------------------------------------------------------------------ */

let server = null;
let serverCfg = null;

function serverStatus() {
  return {
    running: !!server,
    port: serverCfg ? serverCfg.port : 0,
    host: serverCfg ? serverCfg.host : '',
    token: serverCfg ? serverCfg.token : ''
  };
}

function sendJson(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS'
  });
  res.end(body);
}

function storeInbox(rec) {
  writeTextFile(path.join(INBOX_DIR(), rec.id + '.json'), JSON.stringify(rec));
}

function startServer(cfg) {
  return new Promise(function(resolve) {
    if (server) {
      resolve({ ok: false, message: '服务已在运行' });
      return;
    }
    const port = parseInt(cfg && cfg.port, 10) || 8787;
    const host = (cfg && cfg.host) || '0.0.0.0';
    const token = (cfg && cfg.token) || '';
    if (!token) {
      resolve({ ok: false, message: '请先设置访问令牌' });
      return;
    }
    const srv = http.createServer(function(req, res) {
      if (req.method === 'OPTIONS') {
        sendJson(res, 200, { code: 0 });
        return;
      }
      let url;
      try {
        url = new URL(req.url, 'http://localhost');
      } catch (e) {
        sendJson(res, 400, { code: 1, msg: 'bad request' });
        return;
      }
      if (url.pathname !== '/hook/' + token) {
        sendJson(res, 404, { code: 1, msg: 'not found' });
        return;
      }
      if (req.method === 'GET') {
        sendJson(res, 200, { code: 0, msg: 'iKeeTeacherTool 接收服务运行中' });
        return;
      }
      const chunks = [];
      let size = 0;
      req.on('data', function(d) {
        size += d.length;
        if (size > 8 * 1024 * 1024) {
          req.destroy();
          return;
        }
        chunks.push(d);
      });
      req.on('end', function() {
        const raw = Buffer.concat(chunks).toString('utf8');
        const rec = {
          id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
          time: new Date().toISOString(),
          source: url.searchParams.get('source') || (cfg && cfg.source) || 'webhook',
          contentType: req.headers['content-type'] || '',
          body: raw
        };
        try {
          storeInbox(rec);
        } catch (e) {
          sendJson(res, 500, { code: 1, msg: 'store failed' });
          return;
        }
        sendJson(res, 200, { code: 0, msg: 'ok', id: rec.id });
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('ikee:inbox', { id: rec.id, time: rec.time, source: rec.source });
        }
      });
    });
    srv.on('error', function(err) {
      server = null;
      serverCfg = null;
      resolve({ ok: false, message: err.code === 'EADDRINUSE' ? '端口被占用，请换一个端口' : err.message });
    });
    srv.listen(port, host, function() {
      server = srv;
      serverCfg = { port: port, host: host, token: token, source: cfg && cfg.source };
      resolve({ ok: true, status: serverStatus() });
    });
  });
}

function stopServer() {
  return new Promise(function(resolve) {
    if (!server) {
      resolve({ ok: true });
      return;
    }
    const srv = server;
    server = null;
    serverCfg = null;
    srv.close(function() { resolve({ ok: true }); });
  });
}

function listInbox() {
  const dir = INBOX_DIR();
  let names = [];
  try {
    names = fs.readdirSync(dir).filter(function(n) { return /\.json$/.test(n); });
  } catch (e) {
    return [];
  }
  const out = [];
  names.forEach(function(n) {
    const raw = readTextFile(path.join(dir, n));
    if (!raw) return;
    try {
      out.push(JSON.parse(raw));
    } catch (e) { /* 忽略损坏文件 */ }
  });
  out.sort(function(a, b) { return a.time < b.time ? 1 : -1; });
  return out;
}

function clearInbox(id) {
  if (typeof id !== 'string' || !SAFE_ID.test(id)) return false;
  try {
    fs.unlinkSync(path.join(INBOX_DIR(), id + '.json'));
    return true;
  } catch (e) {
    return false;
  }
}

/* ------------------------------------------------------------------ *
 * 内网穿透：调用本机已安装的免费穿透工具，或由用户手动填写公网地址
 * ------------------------------------------------------------------ */

let tunnel = null;
let tunnelUrl = '';

const TUNNEL_PRESETS = {
  cloudflare: {
    name: 'Cloudflare Tunnel（免费）',
    cmd: 'cloudflared',
    args: ['tunnel', '--url', 'http://127.0.0.1:{port}'],
    urlRe: /https:\/\/[a-z0-9-]+\.trycloudflare\.com/i,
    download: 'https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/',
    note: '无需注册账号。下载 cloudflared 并加入系统 PATH 后点「启动穿透」，会得到一个随机的 https://xxx.trycloudflare.com 地址。'
  },
  ngrok: {
    name: 'ngrok（免费）',
    cmd: 'ngrok',
    args: ['http', '{port}'],
    urlRe: /https:\/\/[a-z0-9-]+\.ngrok(?:-free)?\.(?:app|io|dev)/i,
    download: 'https://ngrok.com/download',
    note: '需注册账号，并先执行一次 ngrok config add-authtoken <你的令牌>。免费版每次重启地址都会变化。'
  },
  cpolar: {
    name: 'cpolar（免费）',
    cmd: 'cpolar',
    args: ['http', '{port}'],
    urlRe: /https:\/\/[a-z0-9-]+\.cpolar\.(?:cn|top|com|vip)/i,
    download: 'https://www.cpolar.com/download',
    note: '需注册账号并在本机客户端登录。免费版地址每次重启都会变化。'
  },
  oray: {
    name: '花生壳（免费版）',
    manual: true,
    download: 'https://hsk.oray.com/download/',
    note: '在花生壳客户端里新增一条 HTTP 内网映射（内网端口填上面的监听端口），再把分配到的域名填到下方「公网地址」。免费版需实名认证，映射条数与流量有限。'
  },
  natfrp: {
    name: '樱花 frp（免费）',
    manual: true,
    download: 'https://www.natfrp.com/',
    note: '在樱花 frp 面板创建隧道并下载 frpc 配置文件，用 frpc 启动后把面板分配的域名填到下方「公网地址」。'
  },
  custom: {
    name: '自定义命令',
    custom: true,
    note: '任意穿透命令，{port} 会替换成上面的监听端口；启动后自动从输出里识别公网地址。'
  }
};

const URL_RE = /https?:\/\/[A-Za-z0-9._-]+(?::\d+)?[^\s"'<>]*/g;

function tunnelPresetList() {
  return Object.keys(TUNNEL_PRESETS).map(function(id) {
    const p = TUNNEL_PRESETS[id];
    return {
      id: id,
      name: p.name,
      auto: !p.manual && !p.custom,
      manual: !!p.manual,
      custom: !!p.custom,
      note: p.note || '',
      download: p.download || '',
      command: p.cmd ? [p.cmd].concat(p.args).join(' ') : ''
    };
  });
}

function tunnelStatus() {
  return {
    running: !!tunnel,
    url: tunnelUrl,
    tool: tunnel ? tunnel.tool : ''
  };
}

function startTunnel(cfg) {
  if (tunnel) return { ok: false, message: '穿透已在运行' };
  const tool = (cfg && cfg.tool) || 'cloudflare';
  const preset = TUNNEL_PRESETS[tool];
  if (!preset) return { ok: false, message: '不支持的穿透工具' };
  if (preset.manual) return { ok: false, message: '该工具需要在官方客户端里配置映射，请手动填写公网地址' };
  const port = parseInt(cfg && cfg.port, 10) || 8787;
  let cmd;
  let args;
  if (preset.custom) {
    const line = String((cfg && cfg.command) || '').trim();
    if (!line) return { ok: false, message: '请填写穿透命令' };
    const parts = line.split(/\s+/);
    cmd = parts[0];
    args = parts.slice(1);
  } else {
    cmd = preset.cmd;
    args = preset.args.slice();
  }
  args = args.map(function(a) { return a.replace('{port}', String(port)); });

  let child;
  try {
    child = spawn(cmd, args, { shell: false, windowsHide: true });
  } catch (e) {
    return { ok: false, message: '无法启动：' + e.message };
  }
  tunnel = { child: child, tool: tool };
  tunnelUrl = '';
  const emit = function(text) {
    const found = text.match(preset.urlRe || URL_RE);
    if (found) {
      const pub = found.find(function(u) { return !/localhost|127\.0\.0\.1/.test(u); });
      if (pub) {
        tunnelUrl = pub;
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('ikee:tunnel', { url: pub });
        }
      }
    }
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('ikee:tunnel-log', String(text).trim());
    }
  };
  child.stdout.on('data', function(d) { emit(d.toString()); });
  child.stderr.on('data', function(d) { emit(d.toString()); });
  child.on('error', function(err) {
    tunnel = null;
    tunnelUrl = '';
    const msg = err.code === 'ENOENT'
      ? '未找到命令 ' + cmd + '，请先安装该工具并加入系统 PATH'
      : err.message;
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('ikee:tunnel-log', '启动失败：' + msg);
      mainWindow.webContents.send('ikee:tunnel', { url: '', error: msg });
    }
  });
  child.on('close', function() {
    tunnel = null;
    tunnelUrl = '';
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('ikee:tunnel', { url: '', closed: true });
    }
  });
  return { ok: true, status: tunnelStatus() };
}

function stopTunnel() {
  if (!tunnel) return { ok: true };
  try {
    tunnel.child.kill();
  } catch (e) { /* 已退出 */ }
  tunnel = null;
  tunnelUrl = '';
  return { ok: true };
}

/* ------------------------------------------------------------------ *
 * 对外推送（主进程发请求，规避浏览器跨域限制）
 * ------------------------------------------------------------------ */

async function pushSend(channel, payload) {
  const type = channel && channel.type;
  const title = (payload && payload.title) || 'iKeeTeacherTool 通知';
  const content = (payload && payload.content) || '';
  let url = (channel && channel.url) || '';
  let body;
  let headers = { 'Content-Type': 'application/json' };

  if (type === 'wecom') {
    body = { msgtype: 'markdown', markdown: { content: '**' + title + '**\n' + content } };
  } else if (type === 'dingtalk') {
    body = { msgtype: 'markdown', markdown: { title: title, text: '**' + title + '**\n\n' + content } };
  } else if (type === 'feishu') {
    body = { msg_type: 'text', content: { text: title + '\n' + content } };
  } else if (type === 'serverchan') {
    url = 'https://sctapi.ftqq.com/' + (channel.key || '') + '.send';
    body = { title: title, desp: content };
  } else if (type === 'pushplus') {
    url = 'https://www.pushplus.plus/send';
    body = { token: channel.key || '', title: title, content: content, template: 'txt' };
  } else {
    body = { title: title, content: content, time: new Date().toISOString() };
    if (channel.headers) {
      try {
        Object.assign(headers, JSON.parse(channel.headers));
      } catch (e) { /* 保留默认头 */ }
    }
  }
  if (!url) return { ok: false, message: '缺少推送地址' };

  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers: headers,
      body: JSON.stringify(body)
    });
    const text = await resp.text();
    return { ok: resp.ok, status: resp.status, body: text.slice(0, 500) };
  } catch (e) {
    return { ok: false, message: '请求失败：' + e.message };
  }
}

/* ------------------------------------------------------------------ *
 * IPC
 * ------------------------------------------------------------------ */

function readAppVersion() {
  const raw = readTextFile(path.join(__dirname, 'package.json'))
    || readTextFile(path.join(app.getAppPath(), 'package.json'));
  if (raw) {
    try {
      const v = JSON.parse(raw).version;
      if (v) return v;
    } catch (e) { /* 回退到 app.getVersion() */ }
  }
  return app.getVersion();
}

let updater;
let updateState = { status: '正在检查更新…', offer: null, busy: false };
let updateFailed = false; // 上次安装/下载失败后允许重试
let lastOffer = null; // 最近一次发现的更新，下载失败后还原用
let updateCheck;
let idleUpdate;
let updateFlush;

function setUpdateState(state) {
  updateState = { ...updateState, ...state };
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('ikee:update-state', updateState);
}

function checkForUpdates() {
  if (!updateCheck && !updateState.busy && !idleUpdate) {
    setUpdateState({ status: '正在检查更新…', busy: true, offer: null });
    updateCheck = updater.check().then(offer => {
      if (offer) { lastOffer = offer; updateFailed = false; }
      setUpdateState({ status: offer ? '发现新版本 ' + offer.version : '已是最新版本 v' + app.getVersion(), offer, busy: false });
    }).catch(error => {
      setUpdateState({ status: error.message, busy: false });
    }).finally(() => { updateCheck = undefined; });
  }
  return updateCheck;
}

function isIdle() {
  return mainWindow && !mainWindow.isDestroyed() &&
    !BrowserWindow.getAllWindows().some(window => window.isFocused()) &&
    powerMonitor.getSystemIdleState(300) === 'idle';
}

function flushForUpdate() {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => updateFlush(false), 5000);
    updateFlush = saved => {
      clearTimeout(timer);
      updateFlush = undefined;
      if (saved) resolve();
      else reject(new Error('无法保存当前数据，请重试'));
    };
    mainWindow.webContents.send('ikee:update-flush');
  });
}

async function installUpdate(waitForIdle) {
  clearInterval(idleUpdate);
  idleUpdate = undefined;
  setUpdateState({ busy: true, status: '正在准备下载更新…' });
  let downloaded;
  let keepInstaller = false;
  try {    downloaded = await updater.download();
    if (waitForIdle && !isIdle()) {
      setUpdateState({ status: '下载完成，等待下次后台空闲后安装…' });
      await new Promise(resolve => {
        idleUpdate = setInterval(() => {
          if (!isIdle()) return;
          clearInterval(idleUpdate);
          idleUpdate = undefined;
          resolve();
        }, 5000);
      });
    }
    if (!mainWindow || mainWindow.isDestroyed()) return;
    setUpdateState({ status: '正在保存数据并启动安装…' });
    await flushForUpdate();
    await new Promise((resolve, reject) => {
      const args = ['--updated', '--force-run', '/S'];
      const portablePath = process.env.PORTABLE_EXECUTABLE_DIR;
      if (!portablePath) args.push('/D=' + path.dirname(process.execPath));
      const installer = spawn(downloaded.file, args, { detached: true, stdio: 'ignore', windowsHide: waitForIdle });
      installer.once('error', reject);
      installer.once('spawn', () => {
        installer.unref();
        resolve();
      });
    });
    keepInstaller = true;
    // 写更新标记：新版本首次启动时据此弹「更新成功 / 未完成」弹窗，让用户明确知晓安装结果
    try {
      fs.writeFileSync(path.join(app.getPath('userData'), 'update-flag.json'),
        JSON.stringify({ to: app.getVersion(), at: Date.now() }));
    } catch (e) {}
    destroyMain();
  } catch (error) {
    updateFailed = true;
    // 失败即还原：清掉忙碌状态并恢复“发现新版本”的 offer，用户可重试或重新选择
    const cancelled = String(error.message || '').indexOf('已取消') >= 0;
    setUpdateState({
      status: cancelled ? '已取消下载更新，可重新点击版本号检测更新' : '更新未完成：' + error.message,
      busy: false,
      offer: cancelled ? null : lastOffer
    });
  } finally {
    if (downloaded && !keepInstaller) {
      await fs.promises.rm(downloaded.folder, { recursive: true, force: true }).catch(() => {});
    }
  }
}

/* 清理更新残留的安装包：成功更新时保留的 ikee-update-* 临时目录（含约 1.2GB 安装包）
   在新版本启动后已无用途，此处统一扫掉；失败/取消场景的目录也已在此兜底 */
function cleanupUpdateTemp() {
  const tmp = os.tmpdir();
  fs.promises.readdir(tmp).then(entries => {
    entries.filter(name => /^ikee-update-/.test(name)).forEach(name => {
      fs.promises.rm(path.join(tmp, name), { recursive: true, force: true }).catch(() => {});
    });
  }).catch(() => {});
}

function registerUpdateIpc() {
  const isMainFrame = event => mainWindow && !mainWindow.isDestroyed() &&
    event.sender === mainWindow.webContents && event.senderFrame === mainWindow.webContents.mainFrame;
  ipcMain.handle('ikee:update-state', event => isMainFrame(event) ? updateState : null);
  ipcMain.handle('ikee:update-check', async event => {
    if (!isMainFrame(event)) return null;
    if (updater) await checkForUpdates();
    return updateState;
  });
  ipcMain.handle('ikee:update-choice', (event, choice) => {
    if (!isMainFrame(event) || updateState.busy || idleUpdate) return;
    // offer 已被清掉时允许「重试下载」（上次更新失败后可再次触发）
    if (!updateState.offer && !(choice === 'now' && updateFailed)) return;
    updateFailed = false;
    setUpdateState({ offer: null });
    if (choice === 'cancel') {
      setUpdateState({ status: '已取消本次更新' });
    } else if (choice === 'now') {
      void installUpdate(false);
    } else if (choice === 'idle') {
      setUpdateState({ status: '等待应用处于后台且系统空闲 5 分钟…' });
      idleUpdate = setInterval(() => {
        if (isIdle()) void installUpdate(true);
      }, 5000);
    }
  });
  ipcMain.handle('ikee:update-cancel', event => {
    if (!isMainFrame(event)) return false;
    // 取消当前下载：中止请求、清理临时文件，installUpdate 会捕获“已取消”并还原状态
    return !!(updater && updater.cancelDownload());
  });
  // 更新结果反馈：站内更新为静默安装，新版本首次启动时读取标记，向用户弹窗告知安装成功与否
  ipcMain.handle('ikee:update-done', event => {
    if (!isMainFrame(event)) return { done: false };
    const flagFile = path.join(app.getPath('userData'), 'update-flag.json');
    let flag = null;
    try { flag = JSON.parse(fs.readFileSync(flagFile, 'utf8')); } catch (err) { flag = null; }
    fs.promises.rm(flagFile, { force: true }).catch(() => {});
    if (!flag || !flag.to) return { done: false };
    const ok = flag.to !== app.getVersion();
    return {
      done: true,
      ok: ok,
      status: ok
        ? '已从 v' + flag.to + ' 升级到 v' + app.getVersion()
        : '上次自动更新未完成，当前仍是 v' + app.getVersion() + '，可点击关于页版本号重新检查更新'
    };
  });
  ipcMain.on('ikee:update-flushed', (event, saved) => {
    if (isMainFrame(event) && updateFlush) updateFlush(saved === true);
  });
}

function registerIpc() {
  ipcMain.handle('ikee:info', function() {
    resolveDataDir();
    return {
      dataDir: DATA_DIR,
      appVersion: readAppVersion(),
      electronVersion: process.versions.electron,
      nodeVersion: process.versions.node,
      platform: process.platform,
      hostname: os.hostname(),
      user: (function() { try { return os.userInfo().username; } catch (e) { return ''; } })(),
      arch: process.arch
    };
  });

  ipcMain.handle('ikee:license', function() {
    return readTextFile(path.join(app.getAppPath(), 'LICENSE'))
      || readTextFile(path.join(__dirname, 'LICENSE'))
      || '';
  });

  ipcMain.handle('ikee:db-read', function() {
    return readTextFile(DB_FILE());
  });
  ipcMain.handle('ikee:db-write', function(e, text) {
    writeTextFile(DB_FILE(), String(text));
    return true;
  });
  ipcMain.on('ikee:db-write-sync', function(e, text) {
    try {
      writeTextFile(DB_FILE(), String(text));
      e.returnValue = true;
    } catch (err) {
      e.returnValue = false;
    }
  });

  ipcMain.handle('ikee:meta-read', function() {
    return readMeta();
  });
  ipcMain.handle('ikee:meta-write', function(e, obj) {
    writeMeta(obj || {});
    return true;
  });
  ipcMain.on('ikee:meta-write-sync', function(e, obj) {
    try {
      writeMeta(obj || {});
      e.returnValue = true;
    } catch (err) {
      e.returnValue = false;
    }
  });

  ipcMain.handle('ikee:file-write', function(e, id, data) {
    fs.mkdirSync(FILES_DIR(), { recursive: true });
    fs.writeFileSync(filePathOf(id), toBuffer(data));
    return true;
  });
  ipcMain.handle('ikee:file-read', function(e, id) {
    try {
      return new Uint8Array(fs.readFileSync(filePathOf(id)));
    } catch (err) {
      return null;
    }
  });
  ipcMain.handle('ikee:file-delete', function(e, id) {
    try {
      fs.unlinkSync(filePathOf(id));
      return true;
    } catch (err) {
      return false;
    }
  });
  ipcMain.handle('ikee:file-open', function(e, name, data) {
    const safeName = String(name || 'file').replace(/[\\/:*?"<>|]/g, '_').slice(0, 120);
    const dir = TEMP_DIR();
    fs.mkdirSync(dir, { recursive: true });
    const target = path.join(dir, safeName);
    fs.writeFileSync(target, toBuffer(data));
    return shell.openPath(target);
  });
  ipcMain.handle('ikee:open-external', function(e, url) {
    let u;
    try {
      u = new URL(String(url));
    } catch (err) {
      return false;
    }
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
    shell.openExternal(u.toString());
    return true;
  });

  ipcMain.handle('ikee:server-start', function(e, cfg) { return startServer(cfg); });
  ipcMain.handle('ikee:server-stop', function() { return stopServer(); });
  ipcMain.handle('ikee:server-status', function() { return serverStatus(); });

  ipcMain.handle('ikee:inbox-list', function() { return listInbox(); });
  ipcMain.handle('ikee:inbox-clear', function(e, id) { return clearInbox(id); });

  ipcMain.handle('ikee:tunnel-start', function(e, cfg) { return startTunnel(cfg); });
  ipcMain.handle('ikee:tunnel-stop', function() { return stopTunnel(); });
  ipcMain.handle('ikee:tunnel-status', function() { return tunnelStatus(); });
  ipcMain.handle('ikee:tunnel-presets', function() { return tunnelPresetList(); });

  ipcMain.handle('ikee:push-send', function(e, channel, payload) { return pushSend(channel, payload); });

  ipcMain.handle('ikee:settings-get', function() {
    const s = readAppSettings();
    return {
      closeAction: s.closeAction,
      aiEnabled: !!s.aiEnabled,
      openAtLogin: isLoginItemEnabled(),
      canSetLoginItem: process.platform === 'win32'
    };
  });
  ipcMain.handle('ikee:settings-set', function(e, patch) {
    if (!patch || typeof patch !== 'object') return { error: '参数无效' };
    const s = readAppSettings();
    let error = null;
    if (patch.closeAction === 'ask' || patch.closeAction === 'minimize' || patch.closeAction === 'exit') {
      s.closeAction = patch.closeAction;
    }
    if (typeof patch.aiEnabled === 'boolean') {
      s.aiEnabled = patch.aiEnabled;
    }
    if (typeof patch.openAtLogin === 'boolean') {
      try {
        app.setLoginItemSettings({ openAtLogin: patch.openAtLogin, path: process.execPath, args: [] });
      } catch (err) {
        error = err.message;
      }
    }
    writeAppSettings(s);
    return { ok: !error, error };
  });

  ipcMain.handle('ikee:ai-status', function(e, opts) {
    // 开关状态以主进程 settings.json 为准（渲染进程传递的值仅作兜底）
    const saved = readAppSettings();
    const aiEnabled = typeof saved.aiEnabled === 'boolean' ? saved.aiEnabled : !!(opts && opts.aiEnabled);
    const st = aiServiceStatus();
    st.aiEnabled = aiEnabled;
    if (!aiEnabled) {
      st.available = false;
      st.reason = '尚未开启本地模型。请在「设置 → AI → 本地模型」中打开开关。';
    }
    return st;
  });
  // AI 启动自检：逐项检查组件/模型并真正加载模型，全部通过才允许打开开关
  ipcMain.handle('ikee:ai-verify', async function() {
    const steps = [];
    const hasModule = aiLlamaInstalled();
    steps.push({ key: 'module', ok: hasModule, label: '本地推理组件（node-llama-cpp）', reason: hasModule ? '' : '未找到推理组件，请重新安装完整版' });
    const modelFile = aiModelFile();
    steps.push({ key: 'model', ok: !!modelFile, label: '模型文件（Qwen3-1.7B GGUF）', reason: modelFile ? '' : '未找到模型文件，请确认安装完整版' });
    let loadOk = false, loadReason = '';
    if (hasModule && modelFile) {
      try {
        if (!_aiModel) {
          if (!_aiIniting) _aiIniting = initAiModel(modelFile).finally(() => { _aiIniting = null; });
          await _aiIniting;
        }
        loadOk = true;
      } catch (err) {
        _aiModel = null;
        loadOk = false;
        loadReason = '模型加载失败：' + (err && err.message ? err.message : '未知错误');
      }
    } else {
      loadReason = '前置条件未满足';
    }
    steps.push({ key: 'load', ok: loadOk, label: '模型加载与自检', reason: loadOk ? '' : loadReason });
    return { steps, allOk: steps.every(s => s.ok) };
  });
  // 单项重试：自检清单中失败项可单独重新检查
  ipcMain.handle('ikee:ai-verify-step', async function(event, key) {
    if (key === 'module') {
      const ok = aiLlamaInstalled();
      return { ok, reason: ok ? '' : '未找到推理组件，请重新安装完整版' };
    }
    if (key === 'model') {
      const f = aiModelFile();
      return { ok: !!f, reason: f ? '' : '未找到模型文件，请确认安装完整版' };
    }
    if (key === 'load') {
      const f = aiModelFile();
      if (!aiLlamaInstalled()) return { ok: false, reason: '推理组件未就绪' };
      if (!f) return { ok: false, reason: '未找到模型文件，无法加载' };
      try {
        if (!_aiModel) {
          if (!_aiIniting) _aiIniting = initAiModel(f).finally(() => { _aiIniting = null; });
          await _aiIniting;
        }
        return { ok: true, reason: '' };
      } catch (err) {
        _aiModel = null;
        return { ok: false, reason: '模型加载失败：' + (err && err.message ? err.message : '未知错误') };
      }
    }
    return { ok: false, reason: '未知检查项' };
  });
  ipcMain.handle('ikee:ai-chat', async function(e, payload) {
    const prompt = payload && typeof payload.prompt === 'string' ? payload.prompt.slice(0, 16000) : '';
    if (!prompt) return { ok: false, error: '问题内容为空' };
    return await aiServiceChat(prompt);
  });
}

/* ------------------------------------------------------------------ *
 * 应用设置（settings.json）：关闭主界面行为等
 * ------------------------------------------------------------------ */

const SETTINGS_FILE = () => path.join(resolveDataDir(), 'settings.json');

function readAppSettings() {
  const raw = readTextFile(SETTINGS_FILE());
  if (raw) {
    try {
      const obj = JSON.parse(raw);
      if (obj && typeof obj === 'object') return obj;
    } catch (err) { /* 损坏的设置文件按默认处理 */ }
  }
  return { closeAction: 'ask' };
}

function writeAppSettings(obj) {
  try {
    writeTextFile(SETTINGS_FILE(), JSON.stringify(obj));
  } catch (err) { /* 写入失败时保持内存值 */ }
}

function isLoginItemEnabled() {
  try {
    return app.getLoginItemSettings({ path: process.execPath, args: [] }).openAtLogin;
  } catch (err) {
    return false;
  }
}

/* ------------------------------------------------------------------ *
 * 超级小助手 ModelService：单例 + 懒加载
 * 依赖 node-llama-cpp 与打包内置的 GGUF 模型文件，二者缺一不可；
 * 不满足时向渲染进程返回明确的禁用原因，不影响主程序。
 * ------------------------------------------------------------------ */

let _aiModel = null; // 初始化成功后的 { model, context } 句柄
let _aiIniting = null;
let _aiSeq = null; // 复用的 context sequence，避免每次对话都占用新序列槽
let _aiLlamaPromise = null;

function aiModelFile() {
  const dirCandidates = app.isPackaged
    ? [path.join(process.resourcesPath, 'models'), path.join(__dirname, 'models')]
    : [path.join(__dirname, 'models')];
  for (const dir of dirCandidates) {
    try {
      if (!fs.existsSync(dir)) continue;
      const found = fs.readdirSync(dir).filter(f => f.toLowerCase().endsWith('.gguf'));
      if (found.length) return path.join(dir, found[0]);
    } catch (err) { /* 忽略不可读目录 */ }
  }
  return null;
}

// node-llama-cpp 是 ESM 模块：打包后 node_modules 在 app.asar.unpacked 里，
// 从 asar 内用裸模块名 require.resolve/import 解析不到，必须显式定位后按文件 URL 导入
function aiLlamaRoot() {
  const candidates = app.isPackaged
    ? [path.join(process.resourcesPath, 'app.asar.unpacked', 'node_modules', 'node-llama-cpp'),
       path.join(__dirname, 'node_modules', 'node-llama-cpp')]
    : [path.join(__dirname, 'node_modules', 'node-llama-cpp')];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'package.json'))) return dir;
  }
  return null;
}

function aiLlamaInstalled() {
  return !!aiLlamaRoot();
}

function loadAiLlama() {
  if (!_aiLlamaPromise) {
    const root = aiLlamaRoot();
    if (!root) return Promise.reject(new Error('未检测到 node-llama-cpp'));
    _aiLlamaPromise = import(pathToFileURL(path.join(root, 'dist', 'index.js')).href)
      .catch(err => { _aiLlamaPromise = null; throw err; });
  }
  return _aiLlamaPromise;
}

function aiServiceStatus() {
  const hasModule = aiLlamaInstalled();
  const modelFile = aiModelFile();
  if (!hasModule) {
    return { available: false, reason: '未检测到本地推理组件（node-llama-cpp），超级小助手暂不可用。' };
  }
  if (!modelFile) {
    return { available: false, reason: '未找到本地模型文件（GGUF），请确认模型已内置或放置到 models 目录。' };
  }
  return { available: true, reason: '', modelFile };
}

async function aiServiceChat(prompt) {
  const st = aiServiceStatus();
  if (!st.available) return { ok: false, error: st.reason };
  try {
    if (!_aiModel) {
      if (!_aiIniting) _aiIniting = initAiModel(st.modelFile).finally(() => { _aiIniting = null; });
      await _aiIniting;
    }
    const reply = await runAiPrompt(prompt);
    return { ok: true, text: reply };
  } catch (err) {
    _aiModel = null;
    return { ok: false, error: '模型初始化或推理失败：' + (err && err.message ? err.message : '未知错误') };
  }
}

async function initAiModel(modelFile) {
  // node-llama-cpp v3：先 getLlama() 拿到实例，才能 loadModel（v2 才是直接 llama.loadModel）
  const mod = await loadAiLlama();
  const llama = typeof mod.getLlama === 'function' ? await mod.getLlama() : mod;
  const model = await llama.loadModel({ modelPath: modelFile });
  const context = await model.createContext();
  _aiModel = { model, context };
  _aiSeq = null;
}

async function runAiPrompt(prompt) {
  const { LlamaChatSession } = await loadAiLlama();
  // 复用同一个 context sequence：每次 getSequence() 会占用一个序列槽，
  // 反复调用会耗尽槽位并报 "No sequences left"
  if (!_aiSeq) _aiSeq = _aiModel.context.getSequence();
  const session = new LlamaChatSession({ contextSequence: _aiSeq });
  try {
    // /no_think：Qwen3 的软开关，跳过思考段，直接输出回答
    const reply = await session.prompt('/no_think ' + prompt, { maxTokens: 512 });
    return stripThinkSegments(reply);
  } catch (err) {
    // 上下文写满等情况：重置序列后重试一次
    try { _aiSeq.reset(); } catch (e) { _aiSeq = null; throw err; }
    const session2 = new LlamaChatSession({ contextSequence: _aiSeq });
    const reply = await session2.prompt('/no_think ' + prompt, { maxTokens: 512 });
    return stripThinkSegments(reply);
  }
}

function stripThinkSegments(text) {
  let out = String(text || '');
  out = out.replace(/<think>[\s\S]*?<\/think>/gi, '');
  out = out.replace(/<think>[\s\S]*$/i, '');
  return out.trim();
}

let mainWindow;
let allowClose = false;
let tray = null;

function destroyMain() {
  allowClose = true;
  if (tray) { try { tray.destroy(); } catch (e) {} tray = null; }
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.destroy();
}

function showMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function hideMainWindow() {
  // 「最小化到后台」= 隐藏窗口并保留系统托盘图标，点托盘恢复
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.hide();
}

function createTray() {
  if (tray) return;
  try {
    tray = new Tray(path.join(__dirname, 'build', 'icon.ico'));
  } catch (e) { tray = null; return; }
  tray.setToolTip('iKeeTeacherTool');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: '打开主界面', click: showMainWindow },
    { type: 'separator' },
    { label: '退出程序', click: function() {
        if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('ikee:flush');
        setTimeout(destroyMain, 1500);
      } }
  ]));
  tray.on('click', showMainWindow);
  tray.on('double-click', showMainWindow);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 600,
    title: 'iKeeTeacherTool',
    icon: path.join(__dirname, 'build', 'icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'iKee-preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true
    },
    autoHideMenuBar: true
  });

  // 加载本地 HTML 文件（桌面窗口，非浏览器）
  mainWindow.loadFile(path.join(__dirname, 'src', 'iKee-index.html'));

  // 阻止导航到外部页面
  mainWindow.webContents.on('will-navigate', function(e) { e.preventDefault(); });
  mainWindow.webContents.on('will-redirect', function(e) { e.preventDefault(); });

  // 关闭窗口前按「设置 → 点击关闭按钮时」决定行为：
  // exit=退出（先让渲染进程落盘），minimize=隐藏到系统托盘继续运行，ask=每次弹窗询问
  // 锁屏（数据尚未解锁）时点关闭直接退出，无需询问也无需落盘
  mainWindow.on('close', function(e) {
    if (allowClose) return;
    if (appLocked) { destroyMain(); return; }
    const action = readAppSettings().closeAction || 'ask';
    if (action === 'minimize') {
      e.preventDefault();
      hideMainWindow();
      return;
    }
    e.preventDefault();
    if (action === 'ask') {
      // 用渲染进程内的主题化弹窗询问（与设置页同风格），由 ikee:close-choose 回传选择
      if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('ikee:close-ask');
      return;
    }
    mainWindow.webContents.send('ikee:flush');
    setTimeout(destroyMain, 1500);
  });

  mainWindow.on('closed', function() {
    mainWindow = null;
  });
}

ipcMain.on('ikee:flushed', function() {
  destroyMain();
});

// 锁屏状态同步：锁屏（数据未解锁）时点关闭直接退出
let appLocked = false;
ipcMain.handle('ikee:lock-state', function(e, locked) {
  appLocked = !!locked;
  return appLocked;
});

// 渲染进程主题化关闭弹窗回传：choice = 'exit' | 'minimize'，remember = 勾选记住选择
ipcMain.on('ikee:close-choose', function(e, choice, remember) {
  if (choice !== 'exit' && choice !== 'minimize') return;
  if (remember) {
    const s = readAppSettings();
    s.closeAction = choice;
    writeAppSettings(s);
  }
  if (choice === 'minimize') {
    hideMainWindow();
  } else {
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('ikee:flush');
    setTimeout(destroyMain, 1500);
  }
});

// 移除默认菜单栏
Menu.setApplicationMenu(null);

app.whenReady().then(function() {
  registerOcrProtocol();
  resolveDataDir();
  if (process.platform === 'win32' && app.isPackaged && !process.env.PORTABLE_EXECUTABLE_DIR) {
    updater = createUpdater(net.fetch, readAppVersion(), status => setUpdateState({ status }));
  } else {
    updateState = { status: '自动更新适用于 Windows 安装版', offer: null, busy: false, unavailable: true };
  }
  registerIpc();
  registerUpdateIpc();
  cleanupUpdateTemp();
  createTray();
  createWindow();
  if (updater) void checkForUpdates();
});

app.on('window-all-closed', function() {
  stopTunnel();
  stopServer().then(function() {
    if (process.platform !== 'darwin') app.quit();
  });
});

app.on('activate', function() {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
