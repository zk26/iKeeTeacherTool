const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('ikee', {
  info: function() { return ipcRenderer.invoke('ikee:info'); },
  license: function() { return ipcRenderer.invoke('ikee:license'); },
  updateState: () => ipcRenderer.invoke('ikee:update-state'),
  checkUpdates: () => ipcRenderer.invoke('ikee:update-check'),
  chooseUpdate: choice => ipcRenderer.invoke('ikee:update-choice', choice),
  cancelUpdate: () => ipcRenderer.invoke('ikee:update-cancel'),
  updateDone: () => ipcRenderer.invoke('ikee:update-done'),
  onUpdateState: cb => ipcRenderer.on('ikee:update-state', (event, state) => cb(state)),
  onUpdateFlush: cb => ipcRenderer.on('ikee:update-flush', () => cb()),
  updateFlushed: saved => ipcRenderer.send('ikee:update-flushed', saved),
  setLockState: locked => ipcRenderer.invoke('ikee:lock-state', locked),

  dbRead: function() { return ipcRenderer.invoke('ikee:db-read'); },
  dbWrite: function(text) { return ipcRenderer.invoke('ikee:db-write', text); },
  dbWriteSync: function(text) { return ipcRenderer.sendSync('ikee:db-write-sync', text); },

  metaRead: function() { return ipcRenderer.invoke('ikee:meta-read'); },
  metaWrite: function(obj) { return ipcRenderer.invoke('ikee:meta-write', obj); },
  metaWriteSync: function(obj) { return ipcRenderer.sendSync('ikee:meta-write-sync', obj); },

  fileWrite: function(id, data) { return ipcRenderer.invoke('ikee:file-write', id, data); },
  fileRead: function(id) { return ipcRenderer.invoke('ikee:file-read', id); },
  fileDelete: function(id) { return ipcRenderer.invoke('ikee:file-delete', id); },
  fileOpen: function(name, data) { return ipcRenderer.invoke('ikee:file-open', name, data); },

  openExternal: function(url) { return ipcRenderer.invoke('ikee:open-external', url); },

  serverStart: function(cfg) { return ipcRenderer.invoke('ikee:server-start', cfg); },
  serverStop: function() { return ipcRenderer.invoke('ikee:server-stop'); },
  serverStatus: function() { return ipcRenderer.invoke('ikee:server-status'); },

  inboxList: function() { return ipcRenderer.invoke('ikee:inbox-list'); },
  inboxClear: function(id) { return ipcRenderer.invoke('ikee:inbox-clear', id); },

  tunnelStart: function(cfg) { return ipcRenderer.invoke('ikee:tunnel-start', cfg); },
  tunnelStop: function() { return ipcRenderer.invoke('ikee:tunnel-stop'); },
  tunnelStatus: function() { return ipcRenderer.invoke('ikee:tunnel-status'); },
  tunnelPresets: function() { return ipcRenderer.invoke('ikee:tunnel-presets'); },

  pushSend: function(channel, payload) { return ipcRenderer.invoke('ikee:push-send', channel, payload); },

  onInbox: function(cb) { ipcRenderer.on('ikee:inbox', function(e, d) { cb(d); }); },  onTunnel: function(cb) { ipcRenderer.on('ikee:tunnel', function(e, d) { cb(d); }); },
  onTunnelLog: function(cb) { ipcRenderer.on('ikee:tunnel-log', function(e, d) { cb(d); }); },

  onFlush: function(cb) { ipcRenderer.on('ikee:flush', function() { cb(); }); },
  flushed: function() { ipcRenderer.send('ikee:flushed'); },
  onCloseAsk: function(cb) { ipcRenderer.on('ikee:close-ask', function() { cb(); }); },
  closeChoose: function(choice, remember) { ipcRenderer.send('ikee:close-choose', choice, remember); },

  settingsGet: function() { return ipcRenderer.invoke('ikee:settings-get'); },
  settingsSet: function(patch) { return ipcRenderer.invoke('ikee:settings-set', patch); },

  aiStatus: function(opts) { return ipcRenderer.invoke('ikee:ai-status', opts); },
  aiVerify: function() { return ipcRenderer.invoke('ikee:ai-verify'); },
  aiVerifyStep: function(key) { return ipcRenderer.invoke('ikee:ai-verify-step', key); },
  aiChat: function(payload) { return ipcRenderer.invoke('ikee:ai-chat', payload); }
});
