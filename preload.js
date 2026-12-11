const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('mydb', {
  startServer: (port) => ipcRenderer.invoke('server:start', port),
  stopServer: () => ipcRenderer.invoke('server:stop'),
  startPhp: (port) => ipcRenderer.invoke('php:start', port),
  stopPhp: () => ipcRenderer.invoke('php:stop'),
  openHtdocs: () => ipcRenderer.invoke('php:openHtdocs'),
  listPhpProjects: () => ipcRenderer.invoke('php:listProjects'),
  openUrl: (url) => ipcRenderer.invoke('php:openUrl', url),
  listDbs: () => ipcRenderer.invoke('db:list'),
  createDb: (name) => ipcRenderer.invoke('db:create', name),
  dropDb: (name) => ipcRenderer.invoke('db:drop', name),
  listTables: (db) => ipcRenderer.invoke('table:list', db),
  dropTable: (db, table) => ipcRenderer.invoke('table:drop', db, table),
  getTableData: (db, table) => ipcRenderer.invoke('table:data', db, table),
  runSql: (db, sql) => ipcRenderer.invoke('sql:run', db, sql),
  askAi: (prompt, context) => ipcRenderer.invoke('ai:ask', prompt, context),
  winMin: () => ipcRenderer.send('win:min'),
  winMax: () => ipcRenderer.send('win:max'),
  winClose: () => ipcRenderer.send('win:close'),
});
